export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import { addAuditLog } from '@/lib/services/audit.service'
import {
  ADMIN_AUTH_LEVEL,
  ADMIN_SESSION_EXPIRES_IN,
  ADMIN_SESSION_MAX_AGE,
  DEFAULT_ADMIN_USERNAME,
  isVaultTokenPayload,
  resolveAdminDemoPasswordHash,
  resolveAdminDemoUsername,
} from '@/lib/admin-auth'
import { getOrInitAdminSessionVersion } from '@/lib/admin-session'
import {
  consumeRateLimit,
  getClientIp,
  hashRateLimitKey,
  scopedIpRateLimitKey,
  tooManyRequests,
} from '@/lib/rate-limit'

// Local-development fallback only. Production must configure
// ADMIN_PASSWORD_HASH_BASE64 (or ADMIN_PASSWORD_HASH) and fails closed otherwise.
const DEFAULT_ADMIN_PASSWORD_HASH_BASE64 =
  'JDJiJDEwJFBwenRXS1U1cmhOTDNlRS9yaUZkd3VhQXlCUnNwdVpUSVRNa0ZVb2RITmJwNXVyejVweDc2'

const LOGIN_IP_RULE = { limit: 10, windowSeconds: 10 * 60 }
const LOGIN_USERNAME_RULE = { limit: 5, windowSeconds: 10 * 60 }
const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' }

const loginSchema = z
  .object({
    username: z.string().trim().min(3, 'Username minimal 3 karakter').max(64),
    password: z.string().min(6, 'Password minimal 6 karakter').max(128),
  })
  .strict('Data login tidak valid')

function parseCookies(cookieHeader: string): Record<string, string> {
  const cookies: Record<string, string> = {}
  for (const part of cookieHeader.split(';')) {
    const trimmed = part.trim()
    if (!trimmed) continue
    const firstEq = trimmed.indexOf('=')
    if (firstEq === -1) continue
    const key = trimmed.slice(0, firstEq).trim()
    const value = trimmed.slice(firstEq + 1).trim()
    if (key) cookies[key] = value
  }
  return cookies
}

function resolvePasswordHash(): string {
  const encoded = process.env.ADMIN_PASSWORD_HASH_BASE64?.trim()
  if (encoded) {
    const decoded = Buffer.from(encoded, 'base64').toString('utf8').trim()
    if (decoded.length !== 60 || !decoded.startsWith('$2')) {
      throw new Error('ADMIN_PASSWORD_HASH_BASE64 tidak valid')
    }
    return decoded
  }

  const raw = process.env.ADMIN_PASSWORD_HASH?.trim()
  if (raw) {
    if (raw.length !== 60 || !raw.startsWith('$2')) {
      throw new Error('ADMIN_PASSWORD_HASH tidak valid')
    }
    return raw
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('ADMIN_PASSWORD_HASH belum dikonfigurasi')
  }
  return Buffer.from(DEFAULT_ADMIN_PASSWORD_HASH_BASE64, 'base64').toString('utf8')
}

function resolveAdminUsernames(): string[] {
  const configured = process.env.ADMIN_USERNAME?.trim()
  if (!configured) return [DEFAULT_ADMIN_USERNAME]
  const usernames = configured
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
  return usernames.length > 0 ? usernames : [DEFAULT_ADMIN_USERNAME]
}

export async function POST(request: Request) {
  const ip = getClientIp(request)
  const ipLimit = await consumeRateLimit(
    scopedIpRateLimitKey('admin', 'login', request),
    LOGIN_IP_RULE
  )
  if (!ipLimit.allowed) {
    return tooManyRequests(
      ipLimit,
      `Too many attempts. Try again in ${ipLimit.retryAfterSeconds} seconds.`
    )
  }

  const jwtSecret = process.env.JWT_SECRET
  if (!jwtSecret) {
    console.error('JWT_SECRET tidak diset di environment')
    return NextResponse.json(
      { success: false, error: 'Server config error' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }

  const cookies = parseCookies(request.headers.get('cookie') || '')
  const vaultCookie = cookies.admin_code_verified
  if (!vaultCookie) {
    return NextResponse.json(
      {
        success: false,
        error:
          'Verification code required. Please go back and enter the 8-digit code first.',
      },
      { status: 403, headers: NO_STORE_HEADERS }
    )
  }

  let vaultValid = false
  try {
    const vaultPayload = jwt.verify(vaultCookie, jwtSecret, {
      algorithms: ['HS256'],
    })
    vaultValid = isVaultTokenPayload(vaultPayload)
  } catch {
    vaultValid = false
  }

  if (!vaultValid) {
    return NextResponse.json(
      {
        success: false,
        error:
          'Verification code required. Please go back and enter the 8-digit code first.',
      },
      { status: 403, headers: NO_STORE_HEADERS }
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

  const parsed = loginSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: parsed.error.errors[0].message },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const { username, password } = parsed.data

  // Per-username throttle stops brute-forcing even when rotating X-Forwarded-For.
  const userLimit = await consumeRateLimit(
    `admin:login:user:${hashRateLimitKey(username.toLowerCase())}`,
    LOGIN_USERNAME_RULE
  )
  if (!userLimit.allowed) {
    return tooManyRequests(
      userLimit,
      `Too many attempts. Try again in ${userLimit.retryAfterSeconds} seconds.`
    )
  }

  // Dedicated isolated Admin Demo sandbox login (bcrypt-hashed, zero DB writes).
  const demoUsername = resolveAdminDemoUsername()
  if (username.toLowerCase() === demoUsername.toLowerCase()) {
    const isValidDemoPassword = await bcrypt.compare(
      password,
      resolveAdminDemoPasswordHash()
    )
    if (!isValidDemoPassword) {
      return NextResponse.json(
        { success: false, error: 'Invalid username or password' },
        { status: 401, headers: NO_STORE_HEADERS }
      )
    }

    const demoToken = jwt.sign(
      {
        username: demoUsername,
        role: 'admin',
        authLevel: ADMIN_AUTH_LEVEL,
        sessionVersion: 0,
        isDemo: true,
      },
      jwtSecret,
      { expiresIn: ADMIN_SESSION_EXPIRES_IN, algorithm: 'HS256' }
    )

    const demoResponse = NextResponse.json(
      {
        success: true,
        message: 'Login mode demo berhasil',
        redirectTo: '/admin/dashboard',
        isDemo: true,
      },
      { headers: NO_STORE_HEADERS }
    )

    demoResponse.cookies.set('token', demoToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: ADMIN_SESSION_MAX_AGE,
      path: '/',
    })
    demoResponse.cookies.delete('admin_code_verified')

    return demoResponse
  }

  if (!resolveAdminUsernames().includes(username)) {
    return NextResponse.json(
      { success: false, error: 'Invalid username or password' },
      { status: 401, headers: NO_STORE_HEADERS }
    )
  }

  let passwordHash: string
  try {
    passwordHash = resolvePasswordHash()
  } catch (error) {
    console.error('Konfigurasi password admin tidak valid:', error)
    return NextResponse.json(
      { success: false, error: 'Server config error' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }

  const isValidPassword = await bcrypt.compare(password, passwordHash)
  if (!isValidPassword) {
    return NextResponse.json(
      { success: false, error: 'Invalid username or password' },
      { status: 401, headers: NO_STORE_HEADERS }
    )
  }

  let sessionVersion: number
  try {
    sessionVersion = await getOrInitAdminSessionVersion(username)
  } catch (error) {
    console.error(
      '[POST /api/auth/admin/login] gagal membaca versi sesi admin:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return NextResponse.json(
      { success: false, error: 'Layanan autentikasi sedang sibuk. Silakan coba lagi.' },
      { status: 503, headers: NO_STORE_HEADERS }
    )
  }

  // authLevel 2 + sessionVersion ensures token is only issued after Layer 1 & 2
  // and can be immediately revoked server-side on logout.
  const token = jwt.sign(
    { username, role: 'admin', authLevel: ADMIN_AUTH_LEVEL, sessionVersion },
    jwtSecret,
    { expiresIn: ADMIN_SESSION_EXPIRES_IN, algorithm: 'HS256' }
  )

  const response = NextResponse.json(
    {
      success: true,
      message: 'Login berhasil',
      redirectTo: '/admin/dashboard',
    },
    { headers: NO_STORE_HEADERS }
  )

  response.cookies.set('token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: ADMIN_SESSION_MAX_AGE,
    path: '/',
  })

  response.cookies.delete('admin_code_verified')

  await addAuditLog(username, 'LOGIN', 'admin', username, {}, ip)

  return response
}
