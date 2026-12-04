export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import crypto from 'crypto'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { hashPassword } from '@/lib/ServerAuth'
import {
  hashResetToken,
  isPasswordAcceptable,
  isPortalAuthConfigured,
  patientCookieOptions,
  PATIENT_SESSION_COOKIE,
  signPatientSession,
  verifyPatientResetTicket,
} from '@/lib/portal-auth'
import { consumeRateLimit, hashRateLimitKey, ipRateLimitKey, tooManyRequests } from '@/lib/rate-limit'

const resetSchema = z
  .object({
    resetTicket: z.string().min(20, 'Sesi pemulihan tidak valid').max(2000),
    password: z.string().min(8, 'Kata sandi minimal 8 karakter').max(72),
  })
  .strict('Data tidak valid')

const RESET_IP_RULE = { limit: 10, windowSeconds: 15 * 60 }
const RESET_TICKET_RULE = { limit: 5, windowSeconds: 15 * 60 }
const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' }

function hashesMatch(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b))
}

/** Final step: atomically redeem the single-use reset ticket and update the password. */
export async function POST(request: Request) {
  if (!isPortalAuthConfigured()) {
    return NextResponse.json(
      { success: false, error: 'Layanan autentikasi belum siap. Hubungi Admin klinik.' },
      { status: 503, headers: NO_STORE_HEADERS }
    )
  }

  const ipLimit = await consumeRateLimit(ipRateLimitKey('reset-password', request), RESET_IP_RULE)
  if (!ipLimit.allowed) return tooManyRequests(ipLimit)

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { success: false, error: 'Format permintaan tidak valid' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const parsed = resetSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: parsed.error.errors[0]?.message || 'Data tidak valid' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  if (!isPasswordAcceptable(parsed.data.password)) {
    return NextResponse.json(
      {
        success: false,
        error:
          'Kata sandi belum cukup kuat. Gunakan minimal 8 karakter dengan huruf besar, huruf kecil, dan angka.',
      },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const ticketLimit = await consumeRateLimit(
    `patient:reset-password:ticket:${hashRateLimitKey(parsed.data.resetTicket)}`,
    RESET_TICKET_RULE
  )
  if (!ticketLimit.allowed) return tooManyRequests(ticketLimit)

  const accountId = verifyPatientResetTicket(parsed.data.resetTicket)
  if (!accountId) {
    return NextResponse.json(
      { success: false, error: 'Sesi pemulihan sudah berakhir. Ulangi verifikasi OTP.' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const account = await prisma.patientAccount.findUnique({
    where: { id: accountId },
    select: { id: true, patientId: true, resetTokenHash: true, resetTokenExpiresAt: true },
  })
  const expectedHash = account?.resetTokenHash
  const ticketHash = hashResetToken(parsed.data.resetTicket)
  if (
    !account ||
    !expectedHash ||
    !hashesMatch(expectedHash, ticketHash) ||
    !account.resetTokenExpiresAt ||
    account.resetTokenExpiresAt.getTime() < Date.now()
  ) {
    return NextResponse.json(
      { success: false, error: 'Sesi pemulihan sudah berakhir. Ulangi verifikasi OTP.' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const newPasswordHash = await hashPassword(parsed.data.password)
  const now = new Date()

  // Atomically consume the reset ticket (`resetTokenHash: ticketHash`) inside a
  // transaction so parallel requests cannot redeem the same ticket twice.
  // Incrementing sessionVersion revokes every cookie issued before this reset.
  const updated = await prisma.$transaction(async (tx) => {
    const claimed = await tx.patientAccount.updateMany({
      where: {
        id: account.id,
        resetTokenHash: ticketHash,
        resetTokenExpiresAt: { gt: now },
      },
      data: {
        passwordHash: newPasswordHash,
        resetTokenHash: null,
        resetTokenExpiresAt: null,
        resetAttempts: 0,
        sessionVersion: { increment: 1 },
        lastLoginAt: now,
      },
    })
    if (claimed.count !== 1) return null

    return tx.patientAccount.findUnique({
      where: { id: account.id },
      select: { patientId: true, sessionVersion: true },
    })
  })

  if (!updated) {
    return NextResponse.json(
      { success: false, error: 'Sesi pemulihan sudah berakhir atau sudah digunakan. Ulangi verifikasi OTP.' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const response = NextResponse.json(
    {
      success: true,
      message: 'Kata sandi berhasil diperbarui. Anda sudah masuk kembali.',
    },
    { headers: NO_STORE_HEADERS }
  )
  response.cookies.set(
    PATIENT_SESSION_COOKIE,
    signPatientSession(account.id, updated.patientId, updated.sessionVersion),
    patientCookieOptions()
  )
  return response
}
