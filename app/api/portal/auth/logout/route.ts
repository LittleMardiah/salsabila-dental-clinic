export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import {
  clearPatientCookieOptions,
  PATIENT_SESSION_COOKIE,
  verifyPatientSessionToken,
} from '@/lib/portal-auth'

function readSessionToken(request: Request): string | null {
  const header = request.headers.get('cookie') || ''
  for (const part of header.split(';')) {
    const trimmed = part.trim()
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    if (trimmed.slice(0, eq).trim() === PATIENT_SESSION_COOKIE) {
      return trimmed.slice(eq + 1).trim() || null
    }
  }
  return null
}

export async function POST(request: Request) {
  const token = readSessionToken(request)
  const session = token ? verifyPatientSessionToken(token) : null

  // Revoke only if the presented token's sessionVersion still matches the active
  // version in DB, preventing a previously revoked token from force-logging out
  // a newer legitimate session.
  if (session) {
    await prisma.patientAccount
      .updateMany({
        where: {
          id: session.accountId,
          patientId: session.patientId,
          sessionVersion: session.sessionVersion,
        },
        data: { sessionVersion: { increment: 1 } },
      })
      .catch((error) => {
        console.error(
          '[POST /api/portal/auth/logout] gagal mencabut sesi:',
          error instanceof Error ? error.message : 'unknown error'
        )
      })
  }

  const response = NextResponse.json(
    { success: true },
    { headers: { 'Cache-Control': 'no-store' } }
  )
  response.cookies.set(PATIENT_SESSION_COOKIE, '', clearPatientCookieOptions())
  return response
}
