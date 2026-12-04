export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { readClinicStatus } from '@/lib/clinic-status'
import { requirePatientSession } from '@/lib/portal-auth'
import { clinicDateOnly } from '@/lib/clinic-date'
import {
  acquireDailyQueueLock,
  generatePatientCode,
  generateQueueNumber,
} from '@/lib/utils/QueueUtils'
import { getActiveQueue, queueLabel } from '@/lib/patient-portal'
import { addAuditLog } from '@/lib/services/audit.service'
import { getClientIp } from '@/lib/rate-limit'

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' }

export async function GET(request: Request) {
  const auth = await requirePatientSession(request)
  if (!auth.valid) {
    return NextResponse.json(
      { success: false, error: auth.error },
      { status: auth.status, headers: NO_STORE_HEADERS }
    )
  }

  const today = clinicDateOnly()
  const [clinic, activeQueue, serving, waitingCount, totalToday] = await Promise.all([
    readClinicStatus(),
    getActiveQueue(auth.session.patientId),
    prisma.queue.findFirst({
      where: { date: today, status: 'CALLED' },
      orderBy: { calledAt: 'desc' },
      select: { queueNumber: true },
    }),
    prisma.queue.count({ where: { date: today, status: 'WAITING' } }),
    prisma.queue.count({ where: { date: today } }),
  ])

  return NextResponse.json(
    {
      success: true,
      data: {
        clinic,
        activeQueue,
        servingLabel: serving ? queueLabel(serving.queueNumber) : null,
        waitingCount,
        totalToday,
      },
    },
    { headers: NO_STORE_HEADERS }
  )
}

/** Self check-in: atomically creates a single active Queue row per patient/day. */
export async function POST(request: Request) {
  const auth = await requirePatientSession(request)
  if (!auth.valid) {
    return NextResponse.json(
      { success: false, error: auth.error },
      { status: auth.status, headers: NO_STORE_HEADERS }
    )
  }

  const clinic = await readClinicStatus()
  if (!clinic.isOpen) {
    return NextResponse.json(
      { success: false, error: 'Klinik sedang tutup. Silakan ambil antrean saat klinik buka.' },
      { status: 409, headers: NO_STORE_HEADERS }
    )
  }

  const today = clinicDateOnly()

  try {
    const result = await prisma.$transaction(async (tx) => {
      await acquireDailyQueueLock(tx, today)

      const patient = await tx.patient.findUnique({
        where: { id: auth.session.patientId },
        select: { id: true, name: true },
      })
      if (!patient) {
        return { kind: 'not_found' as const }
      }

      const existing = await tx.queue.findFirst({
        where: {
          patientId: auth.session.patientId,
          date: today,
          status: { in: ['WAITING', 'CALLED'] },
        },
        select: { id: true, queueNumber: true },
      })
      if (existing) {
        return { kind: 'duplicate' as const, queueNumber: existing.queueNumber }
      }

      const queueNumber = await generateQueueNumber(today, tx)
      const patientCode = await generatePatientCode(tx)
      const queue = await tx.queue.create({
        data: {
          date: today,
          queueNumber,
          patientId: auth.session.patientId,
          status: 'WAITING',
          patientCode,
          codeExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      })

      return { kind: 'created' as const, queue, patientCode }
    })

    if (result.kind === 'not_found') {
      return NextResponse.json(
        { success: false, error: 'Data pasien tidak ditemukan' },
        { status: 404, headers: NO_STORE_HEADERS }
      )
    }

    if (result.kind === 'duplicate') {
      return NextResponse.json(
        {
          success: false,
          error: `Anda sudah memiliki antrean aktif hari ini (${queueLabel(result.queueNumber)}).`,
        },
        { status: 409, headers: NO_STORE_HEADERS }
      )
    }

    await addAuditLog(
      'patient-portal',
      'CREATE_QUEUE_SELF',
      'queue',
      result.queue.id.toString(),
      { patientId: auth.session.patientId, queueNumber: result.queue.queueNumber },
      getClientIp(request)
    )

    const activeQueue = await getActiveQueue(auth.session.patientId)
    return NextResponse.json(
      {
        success: true,
        message: `Antrean ${queueLabel(result.queue.queueNumber)} berhasil diambil.`,
        data: { queue: activeQueue, patientCode: result.patientCode },
      },
      { status: 201, headers: NO_STORE_HEADERS }
    )
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return NextResponse.json(
        {
          success: false,
          error: 'Anda sudah memiliki antrean aktif hari ini atau terjadi bentrok nomor. Silakan muat ulang.',
        },
        { status: 409, headers: NO_STORE_HEADERS }
      )
    }
    console.error(
      '[POST /api/portal/queue] gagal membuat antrean:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return NextResponse.json(
      { success: false, error: 'Antrean gagal dibuat. Silakan coba lagi.' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }
}
