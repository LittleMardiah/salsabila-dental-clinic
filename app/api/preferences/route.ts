export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { verifyAdminToken } from '@/lib/middleware/auth'

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' }

const preferenceSchema = z
  .object({
    hiddenMenus: z
      .array(z.string().trim().min(1, 'Nama menu tidak boleh kosong').max(64, 'Nama menu terlalu panjang'))
      .max(50, 'Jumlah menu tersembunyi melebihi batas'),
  })
  .strict('Data preferensi tidak valid')

export async function GET(request: Request) {
  const auth = await verifyAdminToken(request)
  if (!auth.valid || !auth.username) {
    return NextResponse.json(
      { error: auth.error || 'Unauthorized' },
      { status: auth.status || 401, headers: NO_STORE_HEADERS }
    )
  }

  const adminId = auth.username

  try {
    // Atomic upsert prevents P2002 race when multiple admin tabs open at once.
    const pref = await prisma.adminPreference.upsert({
      where: { adminId },
      update: {},
      create: {
        adminId,
        hiddenMenus: [],
        googleAccessToken: null,
        googleRefreshToken: null,
        googleTokenExpiry: null,
      },
      select: {
        hiddenMenus: true,
        googleAccessToken: true,
        googleRefreshToken: true,
      },
    })

    return NextResponse.json(
      {
        success: true,
        hiddenMenus: pref.hiddenMenus,
        googleConnected: Boolean(pref.googleAccessToken && pref.googleRefreshToken),
      },
      { headers: NO_STORE_HEADERS }
    )
  } catch (error) {
    console.error(
      '[GET /api/preferences] Error:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }
}

export async function POST(request: Request) {
  const auth = await verifyAdminToken(request)
  if (!auth.valid || !auth.username) {
    return NextResponse.json(
      { error: auth.error || 'Unauthorized' },
      { status: auth.status || 401, headers: NO_STORE_HEADERS }
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const parsed = preferenceSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.errors[0]?.message || 'Input tidak valid' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const hiddenMenus = Array.from(new Set(parsed.data.hiddenMenus))
  const adminId = auth.username

  try {
    const pref = await prisma.adminPreference.upsert({
      where: { adminId },
      update: { hiddenMenus },
      create: {
        adminId,
        hiddenMenus,
        googleAccessToken: null,
        googleRefreshToken: null,
        googleTokenExpiry: null,
      },
      select: { hiddenMenus: true },
    })

    return NextResponse.json(
      {
        success: true,
        hiddenMenus: pref.hiddenMenus,
      },
      { headers: NO_STORE_HEADERS }
    )
  } catch (error) {
    console.error(
      '[POST /api/preferences] Error:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }
}
