export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { verifyAdminToken } from '@/lib/middleware/auth'
import { addAuditLog } from '@/lib/services/audit.service'
import sharp from 'sharp'
import { parsePositiveIntParam } from '@/lib/validation'
import {
  PrivateReceiptStorageError,
  storeFinanceReceipt,
  toAdminReceiptProxyUrl,
} from '@/lib/finance-receipt-storage'

const MAX_PROOF_BYTES = 5 * 1024 * 1024
const STRICT_AMOUNT_PATTERN = /^\d+(?:\.\d{1,2})?$/
const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' }

const confirmSchema = z
  .object({
    amount: z.number().finite().positive('Amount harus lebih dari 0').max(1_000_000_000_000),
    paymentMethod: z.enum(['CASH', 'TRANSFER']),
  })
  .strict('Data konfirmasi tidak valid')

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await verifyAdminToken(request)
    if (!auth.valid) {
      return NextResponse.json(
        { success: false, error: auth.error },
        { status: auth.status || 401, headers: NO_STORE_HEADERS }
      )
    }
    const adminUsername = auth.username || 'unknown'

    const transactionId = parsePositiveIntParam(params.id)
    if (!transactionId) {
      return NextResponse.json(
        { success: false, error: 'Invalid transaction ID' },
        { status: 400, headers: NO_STORE_HEADERS }
      )
    }

    const formData = await request.formData()
    const amountRaw = formData.get('amount')
    const paymentMethodStr = formData.get('paymentMethod')
    const proofFile = formData.get('proof') as File | null

    if (typeof amountRaw !== 'string' || !STRICT_AMOUNT_PATTERN.test(amountRaw.trim())) {
      return NextResponse.json(
        { success: false, error: 'Nominal pembayaran tidak valid' },
        { status: 400, headers: NO_STORE_HEADERS }
      )
    }

    const amount = Number(amountRaw.trim())
    const parsed = confirmSchema.safeParse({ amount, paymentMethod: paymentMethodStr })
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.errors[0].message },
        { status: 400, headers: NO_STORE_HEADERS }
      )
    }

    const transaction = await prisma.transaction.findUnique({
      where: { id: transactionId },
      select: { id: true, status: true },
    })
    if (!transaction) {
      return NextResponse.json(
        { success: false, error: 'Transaction not found' },
        { status: 404, headers: NO_STORE_HEADERS }
      )
    }
    if (transaction.status === 'CONFIRMED') {
      return NextResponse.json(
        { success: false, error: 'Transaksi sudah pernah dikonfirmasi' },
        { status: 409, headers: NO_STORE_HEADERS }
      )
    }

    let receiptRef: string | null = null
    if (parsed.data.paymentMethod === 'TRANSFER') {
      if (!proofFile || typeof proofFile.arrayBuffer !== 'function' || proofFile.size === 0) {
        return NextResponse.json(
          { success: false, error: 'Bukti transfer wajib diupload untuk metode TRANSFER' },
          { status: 400, headers: NO_STORE_HEADERS }
        )
      }
      if (proofFile.size > MAX_PROOF_BYTES) {
        return NextResponse.json(
          { success: false, error: 'Ukuran bukti transfer maksimal 5MB' },
          { status: 413, headers: NO_STORE_HEADERS }
        )
      }

      const bytes = await proofFile.arrayBuffer()
      if (bytes.byteLength === 0 || bytes.byteLength > MAX_PROOF_BYTES) {
        return NextResponse.json(
          { success: false, error: 'Ukuran bukti transfer maksimal 5MB' },
          { status: 413, headers: NO_STORE_HEADERS }
        )
      }

      let bufferToWrite: Buffer
      try {
        // Decode with sharp to verify raster image bytes, then re-encode to JPEG.
        bufferToWrite = await sharp(Buffer.from(bytes))
          .rotate()
          .resize(1200, 1200, { fit: 'inside', withoutEnlargement: true })
          .jpeg({ quality: 75 })
          .toBuffer()
      } catch {
        return NextResponse.json(
          { success: false, error: 'Bukti transfer harus berupa gambar JPG/PNG yang valid' },
          { status: 400, headers: NO_STORE_HEADERS }
        )
      }

      // Store exclusively in private storage (Google Drive / Supabase private bucket),
      // never in public/uploads/finance/.
      receiptRef = await storeFinanceReceipt(bufferToWrite, transactionId, adminUsername)
    }

    const confirmedAt = new Date()
    const updateResult = await prisma.transaction.updateMany({
      where: {
        id: transactionId,
        OR: [{ status: 'PENDING' }, { status: null }],
      },
      data: {
        amount: parsed.data.amount,
        paymentMethod: parsed.data.paymentMethod,
        status: 'CONFIRMED',
        confirmedAt,
        receiptUrl: receiptRef ?? undefined,
      },
    })

    if (updateResult.count === 0) {
      return NextResponse.json(
        { success: false, error: 'Transaksi sudah dikonfirmasi oleh proses lain' },
        { status: 409, headers: NO_STORE_HEADERS }
      )
    }

    const proxyReceiptUrl = toAdminReceiptProxyUrl(transactionId, receiptRef)

    await addAuditLog(
      adminUsername,
      'CONFIRM_TRANSACTION',
      'transaction',
      transactionId.toString(),
      {
        amount: parsed.data.amount,
        paymentMethod: parsed.data.paymentMethod,
        receiptUrl: proxyReceiptUrl,
      },
      request.headers.get('x-forwarded-for') || 'unknown'
    )

    return NextResponse.json(
      {
        success: true,
        message: 'Transaksi berhasil dikonfirmasi',
        data: {
          id: transactionId,
          status: 'CONFIRMED',
          confirmedAt,
          receiptUrl: proxyReceiptUrl,
        },
      },
      { headers: NO_STORE_HEADERS }
    )
  } catch (error) {
    if (error instanceof PrivateReceiptStorageError) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: error.status, headers: NO_STORE_HEADERS }
      )
    }
    console.error(
      '[POST /api/finance/transactions/:id/confirm] Error:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }
}
