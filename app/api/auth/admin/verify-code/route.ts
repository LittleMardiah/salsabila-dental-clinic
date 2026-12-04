export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { timingSafeEqual } from 'crypto'
import {
  resolveAdminAccessCode,
  type VaultTokenPayload,
} from '@/lib/admin-auth'
import {
  consumeRateLimit,
  scopedIpRateLimitKey,
  tooManyRequests,
} from '@/lib/rate-limit'

const verifyCodeSchema = z
  .object({
    code: z
      .string()
      .regex(/^\d{8}$/, { message: 'Kode vault harus 8 digit angka' }),
  })
  .strict('Data verifikasi tidak valid')

const VERIFY_IP_RULE = { limit: 5, windowSeconds: 10 * 60 }
const VERIFY_GLOBAL_RULE = { limit: 25, windowSeconds: 15 * 60 }
const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' }

function safeEqual(value: string, expected: string): boolean {
  const valueBuffer = Buffer.from(value)
  const expectedBuffer = Buffer.from(expected)
  if (valueBuffer.length !== expectedBuffer.length) return false
  return timingSafeEqual(valueBuffer, expectedBuffer)
}

export async function POST(request: NextRequest) {
  try {
    const ipLimit = await consumeRateLimit(
      scopedIpRateLimitKey('admin', 'verify-code', request),
      VERIFY_IP_RULE
    )
    if (!ipLimit.allowed) {
      return tooManyRequests(
        ipLimit,
        `Too many attempts. Please try again in ${ipLimit.retryAfterSeconds} seconds.`
      )
    }

    // Global cap stops distributed brute-force attempts via rotated/spoofed IPs.
    const globalLimit = await consumeRateLimit(
      'admin:verify-code:global:vault',
      VERIFY_GLOBAL_RULE
    )
    if (!globalLimit.allowed) {
      return tooManyRequests(
        globalLimit,
        `Too many attempts. Please try again in ${globalLimit.retryAfterSeconds} seconds.`
      )
    }

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON' },
        { status: 400, headers: NO_STORE_HEADERS }
      )
    }

    const parsed = verifyCodeSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Kode vault harus 8 digit angka', details: parsed.error.issues },
        { status: 400, headers: NO_STORE_HEADERS }
      )
    }

    const { code } = parsed.data
    const adminAccessCode = resolveAdminAccessCode()
    if (!adminAccessCode) {
      console.error('[admin verify-code] ADMIN_ACCESS_CODE belum dikonfigurasi')
      return NextResponse.json(
        { success: false, error: 'Konfigurasi server error' },
        { status: 503, headers: NO_STORE_HEADERS }
      )
    }

    let isValid = false
    if (
      adminAccessCode.startsWith('$2a$') ||
      adminAccessCode.startsWith('$2b$') ||
      adminAccessCode.startsWith('$2y$')
    ) {
      isValid = await bcrypt.compare(code, adminAccessCode)
    } else {
      isValid = safeEqual(code, adminAccessCode)
    }

    if (!isValid) {
      return NextResponse.json(
        { success: false, error: 'Invalid access code' },
        { status: 401, headers: NO_STORE_HEADERS }
      )
    }

    const jwtSecret = process.env.JWT_SECRET
    if (!jwtSecret) {
      console.error('JWT_SECRET tidak diset di environment')
      return NextResponse.json(
        { success: false, error: 'Konfigurasi server error' },
        { status: 500, headers: NO_STORE_HEADERS }
      )
    }

    const vaultToken = jwt.sign(
      { role: 'admin_vault', scope: 'admin_vault' } satisfies Omit<VaultTokenPayload, 'iat' | 'exp'>,
      jwtSecret,
      { algorithm: 'HS256', expiresIn: '5m' }
    )

    const response = NextResponse.json(
      {
        success: true,
        message: 'Kode valid, silakan login',
      },
      { headers: NO_STORE_HEADERS }
    )

    response.cookies.set('admin_code_verified', vaultToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 300,
      path: '/',
    })

    return response
  } catch (error) {
    console.error(
      'Error in verify-code:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }
}
