import jwt from 'jsonwebtoken'
import { NextRequest } from 'next/server'
import { isAdminTokenPayload } from '@/lib/admin-auth'
import { checkAdminSessionVersion } from '@/lib/admin-session'

export type AdminPayload = {
  username: string
  role: 'admin'
  sessionVersion: number
  iat?: number
  exp?: number
}

function parseCookies(cookieHeader: string): Record<string, string> {
  const cookies: Record<string, string> = {}
  if (!cookieHeader) return cookies
  cookieHeader.split(';').forEach((cookie) => {
    const trimmed = cookie.trim()
    if (!trimmed) return
    const firstEq = trimmed.indexOf('=')
    if (firstEq === -1) return
    const key = trimmed.substring(0, firstEq).trim()
    const value = trimmed.substring(firstEq + 1).trim()
    cookies[key] = value
  })
  return cookies
}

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
    console.error('[verifyAdminToken] JWT_SECRET belum dikonfigurasi')
    return { valid: false, error: 'Server configuration error', status: 503 }
  }

  const cookieHeader = request.headers.get('cookie') || ''
  const cookies = parseCookies(cookieHeader)
  const token = cookies.token

  if (!token) {
    return { valid: false, error: 'Unauthorized: No token provided', status: 401 }
  }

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
  } catch (error) {
    console.error(
      '[verifyAdminToken] JWT verification error:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return { valid: false, error: 'Invalid or expired token', status: 401 }
  }
}

export async function verifyPatientToken(request: Request | NextRequest): Promise<{
  valid: boolean
  queueId?: number
  error?: string
  status?: number
}> {
  const cookieHeader = request.headers.get('cookie') || ''
  const cookies = parseCookies(cookieHeader)
  const token = cookies.patient_token
  if (!token) {
    return { valid: false, error: 'Authentication required', status: 401 }
  }
  const jwtSecret = process.env.JWT_SECRET
  if (!jwtSecret) {
    return { valid: false, error: 'Server error', status: 500 }
  }
  try {
    const decoded = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] }) as {
      queueId: number
      role: string
    }
    if (decoded.role !== 'patient') {
      return { valid: false, error: 'Access denied', status: 403 }
    }
    return { valid: true, queueId: decoded.queueId }
  } catch {
    return { valid: false, error: 'Invalid or expired token', status: 401 }
  }
}
