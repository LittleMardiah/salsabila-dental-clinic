export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { verifyAdminToken } from '@/lib/ServerAuth'
import { sendNotification } from '@/lib/services/WebpushService'
import { addAuditLog } from '@/lib/services/audit.service'
import { clinicDateOnly } from '@/lib/clinic-date'
import { getClientIp } from '@/lib/rate-limit'

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' }
const MAX_CLAIM_RETRIES = 3

const callQueueSchema = z
  .object({
    queueId: z.number().int().positive().max(2_147_483_647),
  })
  .strict()

export async function POST(request: Request) {
  const authResult = await verifyAdminToken(request)
  if (!authResult.valid) {
    return NextResponse.json(
      { success: false, error: authResult.error },
      { status: authResult.status || 401, headers: NO_STORE_HEADERS }
    )
  }
  const adminUsername = authResult.username || 'unknown'
  const today = clinicDateOnly()

  let requestedQueueId: number | null = null
  const rawBody = await request.text()
  if (rawBody.trim().length > 0) {
    let body: unknown
    try {
      body = JSON.parse(rawBody)
    } catch {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON' },
        { status: 400, headers: NO_STORE_HEADERS }
      )
    }
    const parsed = callQueueSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'queueId tidak valid' },
        { status: 400, headers: NO_STORE_HEADERS }
      )
    }
    requestedQueueId = parsed.data.queueId
  }

  try {
    let claimedQueue: {
      id: number
      queueNumber: number
      patient: { name: string }
      webPushSubscription: { id: number } | null
    } | null = null
    let isRecall = false
    const calledAtNow = new Date()

    for (let attempt = 0; attempt < MAX_CLAIM_RETRIES; attempt += 1) {
      const candidate = await prisma.queue.findFirst({
        where: requestedQueueId
          ? { date: today, id: requestedQueueId, status: { in: ['WAITING', 'CALLED'] } }
          : { date: today, status: 'WAITING' },
        orderBy: { queueNumber: 'asc' },
        select: {
          id: true,
          status: true,
          queueNumber: true,
          patient: { select: { name: true } },
          webPushSubscription: { select: { id: true } },
        },
      })

      if (!candidate) {
        if (requestedQueueId) {
          return NextResponse.json(
            { success: false, error: 'Antrean tidak tersedia atau sudah selesai.' },
            { status: 400, headers: NO_STORE_HEADERS }
          )
        }
        return NextResponse.json(
          { success: false, error: 'Tidak ada antrean menunggu saat ini.' },
          { status: 400, headers: NO_STORE_HEADERS }
        )
      }

      if (candidate.status === 'CALLED' && requestedQueueId) {
        // Explicit recall: refresh calledAt so patient PWA / board detects the recall
        // and triggers pop-up + voice announcement again.
        const recalled = await prisma.queue.updateMany({
          where: { id: candidate.id, status: 'CALLED' },
          data: { calledAt: calledAtNow },
        })
        if (recalled.count === 1) {
          claimedQueue = candidate
          isRecall = true
          break
        }
        continue
      }

      // Atomic conditional transition: WAITING -> CALLED prevents duplicate
      // simultaneous first-time calls from two operators.
      const claimed = await prisma.queue.updateMany({
        where: { id: candidate.id, status: 'WAITING' },
        data: { status: 'CALLED', calledAt: calledAtNow },
      })

      if (claimed.count === 1) {
        claimedQueue = candidate
        break
      }

      if (requestedQueueId) {
        continue
      }
    }

    if (!claimedQueue) {
      return NextResponse.json(
        { success: false, error: 'Antrean sedang diproses. Silakan coba lagi.' },
        { status: 409, headers: NO_STORE_HEADERS }
      )
    }

    let notificationSent = false
    if (claimedQueue.webPushSubscription) {
      try {
        notificationSent = await sendNotification(
          claimedQueue.id,
          claimedQueue.patient.name,
          claimedQueue.queueNumber
        )
      } catch (pushError) {
        console.error(
          '[POST /api/queue/call] Web push failed:',
          pushError instanceof Error ? pushError.message : 'unknown error'
        )
      }
    }

    await addAuditLog(
      adminUsername,
      'CALL_QUEUE',
      'queue',
      claimedQueue.id.toString(),
      {
        queueNumber: claimedQueue.queueNumber,
        patientName: claimedQueue.patient.name,
        isRecall,
      },
      getClientIp(request)
    )

    return NextResponse.json(
      {
        success: true,
        is_recall: isRecall,
        called_queue: {
          id: claimedQueue.id,
          queueNumber: claimedQueue.queueNumber,
          patientName: claimedQueue.patient.name,
          calledAt: calledAtNow.toISOString(),
        },
        notification_sent: notificationSent,
      },
      { headers: NO_STORE_HEADERS }
    )
  } catch (error) {
    console.error(
      '[POST /api/queue/call] Error calling queue:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return NextResponse.json(
      { success: false, error: 'Database error' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }
}
