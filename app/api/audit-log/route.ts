export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { verifyAdminToken } from '@/lib/middleware/auth'
import { addAuditLog } from '@/lib/services/audit.service'
import { clinicDayRangeFromInput } from '@/lib/clinic-date'
import { dateOnlyInputSchema } from '@/lib/validation'
import { getClientIp } from '@/lib/rate-limit'

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' }

const auditQuerySchema = z
  .object({
    mode: z.enum(['admin', 'developer']).default('admin'),
    from: dateOnlyInputSchema.optional(),
    to: dateOnlyInputSchema.optional(),
    action: z.string().trim().min(1).max(64).optional(),
    adminId: z.string().trim().min(1).max(128).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
    page: z.coerce.number().int().min(1).max(10_000).default(1),
  })
  .strict('Parameter query audit log tidak dikenal')

const switchOperatorSchema = z
  .object({
    operator: z
      .string()
      .trim()
      .min(2, 'Operator minimal 2 karakter')
      .max(120, 'Nama operator terlalu panjang'),
  })
  .strict('Data operator tidak valid')

const actionTranslations: Record<string, string> = {
  LOGIN: 'Login',
  LOGOUT: 'Logout',
  CREATE_QUEUE: 'Menambah Antrian',
  CREATE_QUEUE_SELF: 'Check-in Mandiri Pasien',
  CALL_QUEUE: 'Memanggil Antrian',
  COMPLETE_QUEUE: 'Menyelesaikan Antrian',
  CREATE_EMR: 'Membuat Rekam Medis',
  UPDATE_EMR: 'Mengupdate Rekam Medis',
  DELETE_EMR: 'Menghapus Rekam Medis',
  CONFIRM_TRANSACTION: 'Konfirmasi Pembayaran',
  RECONCILE: 'Rekonsiliasi Harian',
  SWITCH_OPERATOR: 'Ganti Operator',
  RESTORE_BACKUP: 'Restore Backup',
  UPDATE_CLINIC_STATUS: 'Ubah Status Klinik',
}

export async function GET(request: Request) {
  const auth = await verifyAdminToken(request)
  if (!auth.valid) {
    return NextResponse.json(
      { error: auth.error },
      { status: auth.status || 401, headers: NO_STORE_HEADERS }
    )
  }

  const url = new URL(request.url)
  const parsedQuery = auditQuerySchema.safeParse(
    Object.fromEntries(url.searchParams.entries())
  )
  if (!parsedQuery.success) {
    return NextResponse.json(
      { error: parsedQuery.error.errors[0]?.message || 'Parameter tidak valid' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const { mode, from, to, action, adminId, limit, page } = parsedQuery.data

  const where: Prisma.AuditLogWhereInput = {}
  if (from || to) {
    where.createdAt = {
      ...(from ? { gte: clinicDayRangeFromInput(from).start } : {}),
      ...(to ? { lt: clinicDayRangeFromInput(to).end } : {}),
    }
  }
  if (action) where.actionType = action
  if (adminId) where.adminId = adminId

  try {
    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.auditLog.count({ where }),
    ])

    if (mode === 'admin') {
      const describe = (log: (typeof logs)[number]) => {
        const d = (log.technicalDetails || {}) as Record<string, unknown>
        switch (log.actionType) {
          case 'CREATE_QUEUE':
            return `Menerbitkan ${d.queueNumber ? `A-${String(d.queueNumber).padStart(2, '0')}` : 'antrean'} (${String(d.patientName || '-')}) • ${String(d.mode || 'MANUAL')}${d.patientCode ? ` • Token ${String(d.patientCode)}` : ''}`
          case 'CALL_QUEUE':
            return `Memanggil ${d.queueNumber ? `A-${String(d.queueNumber).padStart(2, '0')}` : 'antrean'} (${String(d.patientName || '-')})`
          case 'COMPLETE_QUEUE':
            return `Menyelesaikan antrean ${log.recordId}`
          case 'CREATE_EMR':
          case 'UPDATE_EMR':
            return `${log.actionType === 'CREATE_EMR' ? 'Menyimpan' : 'Memperbarui'} rekam medis ${log.recordType} #${log.recordId}`
          case 'CONFIRM_TRANSACTION':
            return `Mengonfirmasi pembayaran ${d.amount ? `Rp ${Number(d.amount).toLocaleString('id-ID')}` : ''} (${String(d.paymentMethod || '-')})`
          case 'RECONCILE':
            return `Rekonsiliasi kas ${String(d.date || '')} • Rp ${Number(d.totalRecorded || 0).toLocaleString('id-ID')}`
          case 'SWITCH_OPERATOR':
            return `Operator aktif diganti ke ${String(d.operator || '-')}`
          case 'LOGIN':
          case 'LOGOUT':
            return `${log.actionType === 'LOGIN' ? 'Masuk' : 'Keluar'} dari dashboard klinik`
          default:
            return `${log.recordType} ID ${log.recordId}`
        }
      }

      const transformed = logs.map((log) => ({
        id: log.id,
        timestamp: log.createdAt,
        admin: log.adminId,
        action: actionTranslations[log.actionType] || log.actionType,
        actionType: log.actionType,
        detail: describe(log),
        status: 'Sukses',
      }))
      return NextResponse.json(
        {
          success: true,
          mode: 'admin',
          logs: transformed,
          pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
        },
        { headers: NO_STORE_HEADERS }
      )
    }

    return NextResponse.json(
      {
        success: true,
        mode: 'developer',
        logs,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      },
      { headers: NO_STORE_HEADERS }
    )
  } catch (error) {
    console.error(
      '[GET /api/audit-log] Error:',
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
  if (!auth.valid) {
    return NextResponse.json(
      { error: auth.error },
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

  const parsed = switchOperatorSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.errors[0]?.message || 'Operator wajib diisi' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  await addAuditLog(
    auth.username || 'unknown',
    'SWITCH_OPERATOR',
    'admin',
    auth.username || 'unknown',
    { operator: parsed.data.operator },
    getClientIp(request)
  )

  return NextResponse.json({ success: true }, { headers: NO_STORE_HEADERS })
}
