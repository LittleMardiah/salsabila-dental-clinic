export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { z } from 'zod'
import { readClinicStatus, writeClinicStatus } from '@/lib/clinic-status'
import { verifyAdminToken } from '@/lib/middleware/auth'
import { addAuditLog } from '@/lib/services/audit.service'

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' }

const statusSchema = z
  .object({
    isOpen: z.boolean().optional(),
    demoPortalEnabled: z.boolean().optional(),
  })
  .refine(
    (data) => typeof data.isOpen === 'boolean' || typeof data.demoPortalEnabled === 'boolean',
    { message: 'Status yang diperbarui tidak boleh kosong' }
  )

/** Public read: used by the landing page, patient portal, and demo preview gate. */
export async function GET() {
  const status = await readClinicStatus()
  return NextResponse.json({ success: true, ...status }, { headers: NO_STORE_HEADERS })
}

/** Admin-only write: persists clinic Buka / Tutup and Demo Portal On / Off state. */
export async function POST(request: Request) {
  const auth = await verifyAdminToken(request)
  if (!auth.valid) {
    return NextResponse.json({ error: auth.error }, { status: auth.status, headers: NO_STORE_HEADERS })
  }

  let body
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { success: false, error: 'JSON tidak valid' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const parsed = statusSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: 'Status klinik tidak valid' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  try {
    const status = await writeClinicStatus(parsed.data, auth.username || 'unknown')
    await addAuditLog(
      auth.username || 'unknown',
      typeof parsed.data.demoPortalEnabled === 'boolean' && typeof parsed.data.isOpen !== 'boolean'
        ? 'UPDATE_DEMO_PORTAL_STATUS'
        : 'UPDATE_CLINIC_STATUS',
      'ClinicStatus',
      '1',
      parsed.data
    )
    return NextResponse.json(
      {
        success: true,
        isOpen: status.isOpen,
        demoPortalEnabled: status.demoPortalEnabled,
        updatedAt: status.updatedAt.toISOString(),
      },
      { headers: NO_STORE_HEADERS }
    )
  } catch (error) {
    console.error(
      '[POST /api/clinic/status] gagal menyimpan status:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return NextResponse.json(
      {
        success: false,
        error: 'Gagal menyimpan status klinik. Pastikan migrasi ClinicStatus sudah diterapkan.',
      },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }
}
