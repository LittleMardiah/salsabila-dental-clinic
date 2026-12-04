export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import crypto from 'crypto'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import {
  hashResetToken,
  isPortalAuthConfigured,
  RESET_TICKET_TTL_SECONDS,
  signPatientResetTicket,
} from '@/lib/portal-auth'
import { findPatientAccountByIdentifier } from '@/lib/patient-portal'
import {
  consumeRateLimit,
  identifierRateLimitKey,
  ipRateLimitKey,
  tooManyRequests,
} from '@/lib/rate-limit'

const verifySchema = z
  .object({
    identifier: z.string().trim().min(3).max(160),
    otp: z.string().regex(/^\d{6}$/, 'Kode OTP harus 6 digit'),
  })
  .strict('Data tidak valid')

const MAX_ATTEMPTS = 5
const VERIFY_IP_RULE = { limit: 20, windowSeconds: 15 * 60 }
const VERIFY_IDENTIFIER_RULE = { limit: 10, windowSeconds: 15 * 60 }
const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' }

/** Step 2 of 2: atomically verify the OTP and issue a single-use reset ticket. */
export async function POST(request: Request) {
  if (!isPortalAuthConfigured()) {
    return NextResponse.json(
      { success: false, error: 'Layanan autentikasi belum siap. Hubungi Admin klinik.' },
      { status: 503, headers: NO_STORE_HEADERS }
    )
  }

  const ipLimit = await consumeRateLimit(ipRateLimitKey('verify-otp', request), VERIFY_IP_RULE)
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

  const parsed = verifySchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: parsed.error.errors[0]?.message || 'Kode OTP tidak valid' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const identifierLimit = await consumeRateLimit(
    identifierRateLimitKey('verify-otp', parsed.data.identifier),
    VERIFY_IDENTIFIER_RULE
  )
  if (!identifierLimit.allowed) return tooManyRequests(identifierLimit)

  const account = await findPatientAccountByIdentifier(parsed.data.identifier)
  if (!account || !account.resetTokenHash || !account.resetTokenExpiresAt) {
    return NextResponse.json(
      { success: false, error: 'Kode OTP tidak ditemukan. Silakan minta kode baru.' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const now = new Date()
  if (account.resetTokenExpiresAt.getTime() < now.getTime()) {
    return NextResponse.json(
      { success: false, error: 'Kode OTP sudah kedaluwarsa. Silakan minta kode baru.' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  // Atomically reserve an attempt slot BEFORE comparing the OTP. PostgreSQL
  // serializes row-level UPDATEs so concurrent requests cannot exceed MAX_ATTEMPTS.
  const reserved = await prisma.patientAccount.updateMany({
    where: {
      id: account.id,
      resetTokenHash: { not: null },
      resetTokenExpiresAt: { gt: now },
      resetAttempts: { lt: MAX_ATTEMPTS },
    },
    data: { resetAttempts: { increment: 1 } },
  })

  if (reserved.count !== 1) {
    // Invalidate exhausted OTP atomically so no further attempts can run against it.
    const invalidated = await prisma.patientAccount.updateMany({
      where: {
        id: account.id,
        resetAttempts: { gte: MAX_ATTEMPTS },
      },
      data: { resetTokenHash: null, resetTokenExpiresAt: null, resetAttempts: 0 },
    })
    if (invalidated.count > 0 || account.resetAttempts >= MAX_ATTEMPTS) {
      return NextResponse.json(
        { success: false, error: 'Terlalu banyak percobaan. Silakan minta kode OTP baru.' },
        { status: 429, headers: NO_STORE_HEADERS }
      )
    }
    return NextResponse.json(
      { success: false, error: 'Kode OTP tidak ditemukan atau sudah kedaluwarsa. Silakan minta kode baru.' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const expectedOtpHash = account.resetTokenHash
  const actualOtpHash = hashResetToken(parsed.data.otp)
  const matches =
    expectedOtpHash.length === actualOtpHash.length &&
    crypto.timingSafeEqual(Buffer.from(expectedOtpHash), Buffer.from(actualOtpHash))

  if (!matches) {
    // If this failed attempt just hit MAX_ATTEMPTS, clear the OTP immediately.
    await prisma.patientAccount.updateMany({
      where: {
        id: account.id,
        resetTokenHash: expectedOtpHash,
        resetAttempts: { gte: MAX_ATTEMPTS },
      },
      data: { resetTokenHash: null, resetTokenExpiresAt: null, resetAttempts: 0 },
    })
    return NextResponse.json(
      { success: false, error: 'Kode OTP salah. Periksa kembali kode terbaru Anda.' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  // Atomically claim the OTP and replace it with the single-use reset ticket hash.
  // If two parallel requests supply the right OTP, only one gets `claimed.count === 1`.
  const resetTicket = signPatientResetTicket(account.id)
  const claimed = await prisma.patientAccount.updateMany({
    where: {
      id: account.id,
      resetTokenHash: actualOtpHash,
      resetTokenExpiresAt: { gt: new Date() },
    },
    data: {
      resetTokenHash: hashResetToken(resetTicket),
      resetTokenExpiresAt: new Date(Date.now() + RESET_TICKET_TTL_SECONDS * 1000),
      resetAttempts: 0,
    },
  })

  if (claimed.count !== 1) {
    return NextResponse.json(
      { success: false, error: 'Kode OTP sudah digunakan atau kedaluwarsa. Silakan minta kode baru.' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  return NextResponse.json(
    { success: true, resetTicket },
    { headers: NO_STORE_HEADERS }
  )
}
