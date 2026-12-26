export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import jwt from 'jsonwebtoken'
import { isAdminTokenPayload } from '@/lib/admin-auth'
import { revokeAdminSessions } from '@/lib/admin-session'
import { getClientIp } from '@/lib/rate-limit'
import { addAuditLog } from '@/lib/services/audit.service'

function extractAdminTokenCookie(cookieHeader: string): string | null {
  for (const part of cookieHeader.split(';')) {
    const trimmed = part.trim()
    if (!trimmed) continue
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    if (trimmed.slice(0, eq).trim() === 'token') {
      return trimmed.slice(eq + 1).trim() || null
    }
  }
  return null
}

export async function POST(request: Request) {
  let username = 'unknown'
  let isDemoSession = false
  const token = extractAdminTokenCookie(request.headers.get('cookie') || '')
  const jwtSecret = process.env.JWT_SECRET

  if (token && jwtSecret) {
    try {
      const decoded = jwt.verify(token, jwtSecret, {
        algorithms: ['HS256'],
      })
      if (isAdminTokenPayload(decoded)) {
        username = decoded.username
        isDemoSession = Boolean(decoded.isDemo)
        if (!isDemoSession) {
          // Server-side revocation: bump sessionVersion so copied/stolen admin
          // cookies stop working immediately instead of surviving until expiry.
          await revokeAdminSessions(decoded.username, decoded.sessionVersion)
        }
      }
    } catch {
      // Invalid/expired token — still clear browser cookies below.
    }
  }

  const response = NextResponse.json(
    {
      success: true,
      message: 'Logout berhasil',
    },
    { headers: { 'Cache-Control': 'no-store' } }
  )

  response.cookies.set('token', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 0,
    expires: new Date(0),
    path: '/',
  })
  response.cookies.delete('admin_code_verified')

  if (!isDemoSession) {
    const ip = getClientIp(request)
    await addAuditLog(username, 'LOGOUT', 'admin', username, {}, ip)
  }

  return response
}
