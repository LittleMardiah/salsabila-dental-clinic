export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { verifyAdminToken } from '@/lib/ServerAuth'
import { DriveAuthError, getDriveClientForAdmin } from '@/lib/googleDrive'

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' }

export async function GET(request: Request) {
  const auth = await verifyAdminToken(request)
  if (!auth.valid || !auth.username) {
    return NextResponse.json(
      { error: auth.error || 'Unauthorized' },
      { status: auth.status || 401, headers: NO_STORE_HEADERS }
    )
  }

  try {
    const drive = await getDriveClientForAdmin(auth.username)
    const aboutRes = await drive.about.get({
      fields: 'storageQuota, user(emailAddress)',
    })

    const quota = aboutRes.data.storageQuota
    const used = Number.parseInt(String(quota?.usage ?? '0'), 10)
    const limit = Number.parseInt(String(quota?.limit ?? '0'), 10)
    const usageInDrive = Number.parseInt(String(quota?.usageInDrive ?? '0'), 10)
    const accountEmail =
      typeof aboutRes.data.user?.emailAddress === 'string'
        ? aboutRes.data.user.emailAddress
        : null

    return NextResponse.json(
      {
        connected: true,
        reconnectRequired: false,
        used: Number.isFinite(used) ? used : 0,
        limit: Number.isFinite(limit) ? limit : 0,
        usageInDrive: Number.isFinite(usageInDrive) ? usageInDrive : 0,
        accountEmail,
      },
      { headers: NO_STORE_HEADERS }
    )
  } catch (error) {
    // IMPORTANT: Never return HTTP 401 for Google Drive OAuth issues here,
    // because HTTP 401 is reserved strictly for invalid admin sessions.
    if (error instanceof DriveAuthError) {
      return NextResponse.json(
        {
          connected: false,
          reconnectRequired: error.code === 'reconnect_required',
          used: 0,
          limit: 0,
          usageInDrive: 0,
          accountEmail: null,
        },
        { status: 200, headers: NO_STORE_HEADERS }
      )
    }

    console.error(
      '[Drive Storage] Error:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return NextResponse.json(
      { error: 'Gagal membaca kuota penyimpanan Google Drive' },
      { status: 502, headers: NO_STORE_HEADERS }
    )
  }
}
