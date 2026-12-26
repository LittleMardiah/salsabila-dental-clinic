// lib/ServerAuth.ts
import bcrypt from 'bcrypt'
import jwt, { SignOptions } from 'jsonwebtoken'
import { isAdminTokenPayload } from '@/lib/admin-auth'
import { checkAdminSessionVersion } from '@/lib/admin-session'

/**
 * Hash password menggunakan bcrypt
 */
export async function hashPassword(password: string): Promise<string> {
  const saltRounds = 10
  return bcrypt.hash(password, saltRounds)
}

/**
 * Verifikasi password dengan hash
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash)
}

/**
 * Generate JWT token (untuk Node.js runtime)
 */
export function generateJWT(payload: object, expiresIn: string = '8h'): string {
  const secret = process.env.JWT_SECRET
  if (!secret) throw new Error('JWT_SECRET is not defined')
  return jwt.sign(payload, secret, { algorithm: 'HS256', expiresIn } as SignOptions)
}

/**
 * Verifikasi JWT token (untuk Node.js runtime)
 */
export function verifyJWT(token: string): unknown {
  const secret = process.env.JWT_SECRET
  if (!secret) throw new Error('JWT_SECRET is not defined')
  return jwt.verify(token, secret, { algorithms: ['HS256'] })
}

function parseCookies(cookieHeader: string): Record<string, string> {
  const cookies: Record<string, string> = {}
  if (!cookieHeader) return cookies
  for (const part of cookieHeader.split(';')) {
    const trimmed = part.trim()
    if (!trimmed) continue
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    const key = trimmed.slice(0, eq).trim()
    const value = trimmed.slice(eq + 1).trim()
    if (key) cookies[key] = value
  }
  return cookies
}

/**
 * Verifikasi token admin dari cookie request (untuk API routes Node.js),
 * termasuk validasi `sessionVersion` terhadap database agar sesi yang sudah
 * logout langsung ditolak.
 */
export async function verifyAdminToken(
  request: Request,
  options?: { allowDemo?: boolean }
): Promise<{
  valid: boolean
  error?: string
  status?: number
  username?: string
  isDemo?: boolean
}> {
  const jwtSecret = process.env.JWT_SECRET
  if (!jwtSecret) {
    return { valid: false, error: 'Server configuration error', status: 503 }
  }

  const cookies = parseCookies(request.headers.get('cookie') || '')
  const token = cookies.token
  if (!token) return { valid: false, error: 'No token', status: 401 }

  try {
    const decoded = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] })
    if (!isAdminTokenPayload(decoded)) {
      return { valid: false, error: 'Forbidden', status: 403 }
    }
    if (decoded.isDemo) {
      if (!options?.allowDemo) {
        return {
          valid: false,
          error: 'Mode demo bersifat simulasi dan terisolasi dari data klinik asli.',
          status: 403,
        }
      }
      return { valid: true, username: decoded.username, isDemo: true }
    }
    const sessionStatus = await checkAdminSessionVersion(
      decoded.username,
      decoded.sessionVersion
    )
    if (sessionStatus === 'unavailable') {
      return {
        valid: false,
        error: 'Layanan database sedang sibuk. Silakan coba sesaat lagi.',
        status: 503,
      }
    }
    if (sessionStatus !== 'valid') {
      return { valid: false, error: 'Session revoked or expired', status: 401 }
    }
    return { valid: true, username: decoded.username, isDemo: false }
  } catch {
    return { valid: false, error: 'Invalid token', status: 401 }
  }
}
