export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyAdminToken } from '@/lib/middleware/auth'
import { parsePositiveIntParam } from '@/lib/validation'
import { safeImageMimeType, secureImageHeaders } from '@/lib/secure-image'
import {
  PrivateReceiptStorageError,
  readFinanceReceipt,
} from '@/lib/finance-receipt-storage'

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' }

/**
 * Authenticated admin-only proxy for private financial transfer receipts.
 * Serves images with `Cache-Control: private, no-store` and `nosniff` without
 * exposing internal storage locators or server filesystem paths.
 */
export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  const auth = await verifyAdminToken(request)
  if (!auth.valid || !auth.username) {
    return NextResponse.json(
      { error: auth.error || 'Unauthorized' },
      { status: auth.status || 401, headers: NO_STORE_HEADERS }
    )
  }

  const transactionId = parsePositiveIntParam(params.id)
  if (!transactionId) {
    return NextResponse.json(
      { error: 'Invalid transaction ID' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  try {
    const transaction = await prisma.transaction.findUnique({
      where: { id: transactionId },
      select: { receiptUrl: true },
    })
    if (!transaction?.receiptUrl) {
      return NextResponse.json(
        { error: 'Bukti transfer tidak ditemukan' },
        { status: 404, headers: NO_STORE_HEADERS }
      )
    }

    const receipt = await readFinanceReceipt(transaction.receiptUrl, auth.username)
    if (!receipt) {
      return NextResponse.json(
        { error: 'Bukti transfer tidak ditemukan' },
        { status: 404, headers: NO_STORE_HEADERS }
      )
    }

    const safeMime = safeImageMimeType(receipt.contentType)
    if (!safeMime) {
      return NextResponse.json(
        { error: 'Format bukti transfer tidak valid' },
        { status: 502, headers: NO_STORE_HEADERS }
      )
    }

    return new NextResponse(receipt.body as never, {
      status: 200,
      headers: secureImageHeaders(safeMime),
    })
  } catch (error) {
    if (error instanceof PrivateReceiptStorageError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status, headers: NO_STORE_HEADERS }
      )
    }
    console.error(
      '[GET /api/finance/transactions/:id/receipt] Error:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return NextResponse.json(
      { error: 'Gagal memuat bukti transfer' },
      { status: 502, headers: NO_STORE_HEADERS }
    )
  }
}
