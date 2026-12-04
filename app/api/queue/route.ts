export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { verifyAdminToken } from '@/lib/ServerAuth'
import { addAuditLog } from '@/lib/services/audit.service'
import {
  acquireDailyQueueLock,
  generateQueueNumber,
  generatePatientCode,
} from '@/lib/utils/QueueUtils'
import { generateNoRm } from '@/lib/patient-id'
import { clinicDateOnly, dateOnlyFromInput } from '@/lib/clinic-date'
import { dateOnlyInputSchema, emailInputSchema, phoneInputSchema } from '@/lib/validation'
import { normalizeEmail, normalizePhone } from '@/lib/portal-auth'
import { phoneVariants, queueLabel } from '@/lib/patient-portal'
import { getClientIp } from '@/lib/rate-limit'

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' }

const addPatientSchema = z
  .object({
    patientId: z.number().int().positive().max(2_147_483_647).optional(),
    name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(120, 'Nama terlalu panjang'),
    phone: phoneInputSchema.optional(),
    email: emailInputSchema.optional(),
    keluhan: z.string().trim().max(1000, 'Keluhan terlalu panjang').optional(),
    mode: z.enum(['ONLINE', 'MANUAL']),
  })
  .strict('Field tidak dikenal pada pendaftaran antrean')

const querySchema = z
  .object({
    date: dateOnlyInputSchema.optional(),
    status: z.enum(['WAITING', 'CALLED', 'COMPLETED']).optional(),
    page: z.coerce.number().int().min(1).max(10_000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict('Parameter query tidak dikenal')

async function findExistingPatientForQueue(
  tx: Prisma.TransactionClient,
  input: { patientId?: number; email: string | null; canonicalPhone: string | null }
) {
  if (input.patientId) {
    return tx.patient.findUnique({
      where: { id: input.patientId },
      select: { id: true, noRm: true, name: true, phone: true, email: true },
    })
  }

  if (input.email) {
    // Prefer a patient linked to a Patient Portal account so EMR & queues stay in sync.
    const accountMatch = await tx.patientAccount.findUnique({
      where: { email: input.email },
      select: {
        patient: {
          select: { id: true, noRm: true, name: true, phone: true, email: true },
        },
      },
    })
    if (accountMatch?.patient) return accountMatch.patient

    const byEmail = await tx.patient.findFirst({
      where: { email: { equals: input.email, mode: 'insensitive' } },
      orderBy: { createdAt: 'asc' },
      select: { id: true, noRm: true, name: true, phone: true, email: true },
    })
    if (byEmail) return byEmail
  }

  if (input.canonicalPhone) {
    const variants = phoneVariants(input.canonicalPhone)
    const portalPhoneMatch = await tx.patient.findFirst({
      where: {
        account: { isNot: null },
        OR: variants.map((phone) => ({ phone })),
      },
      orderBy: { createdAt: 'asc' },
      select: { id: true, noRm: true, name: true, phone: true, email: true },
    })
    if (portalPhoneMatch) return portalPhoneMatch

    return tx.patient.findFirst({
      where: { OR: variants.map((phone) => ({ phone })) },
      orderBy: { createdAt: 'asc' },
      select: { id: true, noRm: true, name: true, phone: true, email: true },
    })
  }

  return null
}

export async function POST(request: Request) {
  const authResult = await verifyAdminToken(request)
  if (!authResult.valid) {
    return NextResponse.json(
      { success: false, error: authResult.error },
      { status: authResult.status || 401, headers: NO_STORE_HEADERS }
    )
  }
  const adminUsername = authResult.username || 'unknown'

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { success: false, error: 'Invalid JSON' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const parsed = addPatientSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: parsed.error.errors[0].message },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const { patientId: explicitPatientId, name, keluhan, mode } = parsed.data
  const normalizedEmail = parsed.data.email ? normalizeEmail(parsed.data.email) : null
  const canonicalPhone = parsed.data.phone ? normalizePhone(parsed.data.phone) || null : null
  const today = clinicDateOnly()

  try {
    const txResult = await prisma.$transaction(async (tx) => {
      await acquireDailyQueueLock(tx, today)

      const matchedPatient = await findExistingPatientForQueue(tx, {
        patientId: explicitPatientId,
        email: normalizedEmail,
        canonicalPhone,
      })

      if (explicitPatientId && !matchedPatient) {
        return { kind: 'patient_not_found' as const }
      }

      let resolvedPatientId: number
      if (matchedPatient) {
        // Prevent duplicate active queue for the same patient on the same day.
        const activeQueue = await tx.queue.findFirst({
          where: {
            patientId: matchedPatient.id,
            date: today,
            status: { in: ['WAITING', 'CALLED'] },
          },
          select: { id: true, queueNumber: true },
        })
        if (activeQueue) {
          return {
            kind: 'already_queued' as const,
            queueNumber: activeQueue.queueNumber,
          }
        }

        const updates: Prisma.PatientUpdateInput = {}
        if (!matchedPatient.noRm) updates.noRm = await generateNoRm(tx)
        if (!matchedPatient.phone && canonicalPhone) updates.phone = canonicalPhone
        if (!matchedPatient.email && normalizedEmail) updates.email = normalizedEmail
        if (keluhan) updates.keluhan = keluhan

        if (Object.keys(updates).length > 0) {
          await tx.patient.update({
            where: { id: matchedPatient.id },
            data: updates,
          })
        }
        resolvedPatientId = matchedPatient.id
      } else {
        const createdPatient = await tx.patient.create({
          data: {
            noRm: await generateNoRm(tx),
            name,
            phone: canonicalPhone,
            email: normalizedEmail,
            keluhan: keluhan || null,
          },
          select: { id: true },
        })
        resolvedPatientId = createdPatient.id
      }

      const queueNumber = await generateQueueNumber(today, tx)
      const patientCode = mode === 'ONLINE' ? await generatePatientCode(tx) : null
      const codeExpiresAt =
        mode === 'ONLINE' ? new Date(Date.now() + 24 * 60 * 60 * 1000) : null

      const queue = await tx.queue.create({
        data: {
          date: today,
          queueNumber,
          patientId: resolvedPatientId,
          status: 'WAITING',
          patientCode,
          codeExpiresAt,
        },
      })

      return {
        kind: 'created' as const,
        queue,
        patientCode,
        linkedExistingPatient: Boolean(matchedPatient),
      }
    })

    if (txResult.kind === 'patient_not_found') {
      return NextResponse.json(
        { success: false, error: 'Data pasien tidak ditemukan' },
        { status: 404, headers: NO_STORE_HEADERS }
      )
    }

    if (txResult.kind === 'already_queued') {
      return NextResponse.json(
        {
          success: false,
          error: `Pasien sudah memiliki antrean aktif hari ini (${queueLabel(txResult.queueNumber)}).`,
        },
        { status: 409, headers: NO_STORE_HEADERS }
      )
    }

    await addAuditLog(
      adminUsername,
      'CREATE_QUEUE',
      'queue',
      txResult.queue.id.toString(),
      {
        mode,
        patientId: txResult.queue.patientId,
        patientName: name,
        queueNumber: txResult.queue.queueNumber,
        patientCode: txResult.patientCode || '',
        linkedExistingPatient: txResult.linkedExistingPatient,
      },
      getClientIp(request)
    )

    return NextResponse.json(
      {
        success: true,
        queue_id: txResult.queue.id,
        queue_number: txResult.queue.queueNumber,
        patient_id: txResult.queue.patientId,
        patient_code: txResult.patientCode,
        linked_existing_patient: txResult.linkedExistingPatient,
        message:
          mode === 'ONLINE'
            ? 'Pasien online berhasil ditambahkan'
            : 'Pasien manual berhasil ditambahkan',
      },
      { status: 201, headers: NO_STORE_HEADERS }
    )
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return NextResponse.json(
        { success: false, error: 'Konflik antrean terdeteksi. Silakan coba lagi.' },
        { status: 409, headers: NO_STORE_HEADERS }
      )
    }
    console.error(
      '[POST /api/queue] Error adding patient to queue:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return NextResponse.json(
      { success: false, error: 'Database error' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }
}

export async function GET(request: NextRequest) {
  const authResult = await verifyAdminToken(request)
  if (!authResult.valid) {
    return NextResponse.json(
      { success: false, error: authResult.error },
      { status: authResult.status || 401, headers: NO_STORE_HEADERS }
    )
  }

  const parsedQuery = querySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams.entries())
  )
  if (!parsedQuery.success) {
    return NextResponse.json(
      { success: false, error: parsedQuery.error.errors[0]?.message || 'Parameter tidak valid' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const { date, status, page, limit } = parsedQuery.data
  const filterDate = date ? dateOnlyFromInput(date) : clinicDateOnly()

  const where: Prisma.QueueWhereInput = { date: filterDate }
  if (status) {
    where.status = status
  }

  try {
    const [total, queues] = await Promise.all([
      prisma.queue.count({ where }),
      prisma.queue.findMany({
        where,
        include: {
          patient: {
            select: { id: true, noRm: true, name: true, phone: true, email: true, keluhan: true },
          },
        },
        orderBy: { queueNumber: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ])

    const formattedQueues = queues.map((q) => ({
      id: q.id,
      queueNumber: q.queueNumber,
      patientId: q.patientId,
      patientName: q.patient.name,
      noRm: q.patient.noRm,
      phone: q.patient.phone,
      email: q.patient.email,
      keluhan: q.patient.keluhan,
      status: q.status,
      patientCode: q.patientCode,
      createdAt: q.createdAt,
      calledAt: q.calledAt,
      completedAt: q.completedAt,
    }))

    return NextResponse.json(
      {
        success: true,
        data: formattedQueues,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
      { headers: NO_STORE_HEADERS }
    )
  } catch (error) {
    console.error(
      '[GET /api/queue] error:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }
}
