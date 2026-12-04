export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyAdminToken } from '@/lib/ServerAuth'

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' }

async function refreshAccessToken(refreshToken: string): Promise<string | null> {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: process.env.GOOGLE_CLIENT_ID || '',
      client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
      grant_type: 'refresh_token',
    }),
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) return null
  const data = await response.json().catch(() => null)
  return typeof data?.access_token === 'string' ? data.access_token : null
}

export async function GET(request: Request) {
  const auth = await verifyAdminToken(request)
  if (!auth.valid || !auth.username) {
    return NextResponse.json(
      { error: auth.error || 'Unauthorized' },
      { status: auth.status || 401, headers: NO_STORE_HEADERS }
    )
  }

  try {
    const pref = await prisma.adminPreference.findUnique({
      where: { adminId: auth.username },
      select: {
        googleAccessToken: true,
        googleRefreshToken: true,
        googleTokenExpiry: true,
      },
    })

    if (!pref?.googleAccessToken) {
      return NextResponse.json(
        { error: 'Google Drive not connected' },
        { status: 400, headers: NO_STORE_HEADERS }
      )
    }

    let accessToken = pref.googleAccessToken
    if (pref.googleTokenExpiry && new Date() > pref.googleTokenExpiry) {
      if (!pref.googleRefreshToken) {
        return NextResponse.json(
          { error: 'Refresh token missing' },
          { status: 401, headers: NO_STORE_HEADERS }
        )
      }
      const newToken = await refreshAccessToken(pref.googleRefreshToken)
      if (!newToken) {
        return NextResponse.json(
          { error: 'Failed to refresh token' },
          { status: 401, headers: NO_STORE_HEADERS }
        )
      }
      accessToken = newToken
      await prisma.adminPreference.update({
        where: { adminId: auth.username },
        data: {
          googleAccessToken: newToken,
          googleTokenExpiry: new Date(Date.now() + 3600 * 1000),
        },
      })
    }

    const driveResponse = await fetch(
      'https://www.googleapis.com/drive/v3/about?fields=storageQuota',
      {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(10_000),
      }
    )
    if (!driveResponse.ok) {
      return NextResponse.json(
        { error: 'Failed to fetch from Google Drive API' },
        { status: 502, headers: NO_STORE_HEADERS }
      )
    }
    const driveData = await driveResponse.json()
    const quota = driveData?.storageQuota
    const used = Number.parseInt(String(quota?.usage ?? '0'), 10)
    const limit = Number.parseInt(String(quota?.limit ?? '0'), 10)

    return NextResponse.json(
      {
        used: Number.isFinite(used) ? used : 0,
        limit: Number.isFinite(limit) ? limit : 0,
      },
      { headers: NO_STORE_HEADERS }
    )
  } catch (error) {
    console.error(
      '[Drive Storage] Error:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return NextResponse.json(
      { error: 'Failed to check Google Drive storage' },
      { status: 502, headers: NO_STORE_HEADERS }
    )
  }
}
