export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { verifyAdminToken } from '@/lib/ServerAuth'
import { addAuditLog } from '@/lib/services/audit.service'
import { parsePositiveIntParam } from '@/lib/validation'
import { getClientIp } from '@/lib/rate-limit'

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' }

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  const authResult = await verifyAdminToken(request)
  if (!authResult.valid) {
    return NextResponse.json(
      { success: false, error: authResult.error },
      { status: authResult.status || 401, headers: NO_STORE_HEADERS }
    )
  }
  const adminUsername = authResult.username || 'unknown'

  const queueId = parsePositiveIntParam(params.id)
  if (!queueId) {
    return NextResponse.json(
      { success: false, error: 'Invalid queue ID' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      // Atomic conditional transition: CALLED -> COMPLETED prevents concurrent
      // clicks from racing into duplicate Transaction creation.
      const claimed = await tx.queue.updateMany({
        where: { id: queueId, status: 'CALLED' },
        data: { status: 'COMPLETED', completedAt: new Date() },
      })

      if (claimed.count !== 1) {
        const existing = await tx.queue.findUnique({
          where: { id: queueId },
          select: { id: true, status: true },
        })
        if (!existing) return { kind: 'not_found' as const }
        if (existing.status === 'COMPLETED') return { kind: 'already_completed' as const }
        return { kind: 'invalid_status' as const }
      }

      const completedQueue = await tx.queue.findUnique({
        where: { id: queueId },
        select: { id: true, patientId: true, queueNumber: true },
      })
      if (!completedQueue) return { kind: 'not_found' as const }

      const transactionRecord = await tx.transaction.create({
        data: {
          queueId: completedQueue.id,
          patientId: completedQueue.patientId,
          status: 'PENDING',
        },
      })

      return {
        kind: 'completed' as const,
        queueNumber: completedQueue.queueNumber,
        transactionId: transactionRecord.id,
      }
    })

    if (result.kind === 'not_found') {
      return NextResponse.json(
        { success: false, error: 'Queue not found' },
        { status: 404, headers: NO_STORE_HEADERS }
      )
    }
    if (result.kind === 'already_completed') {
      return NextResponse.json(
        { success: false, error: 'Queue has already been completed' },
        { status: 409, headers: NO_STORE_HEADERS }
      )
    }
    if (result.kind === 'invalid_status') {
      return NextResponse.json(
        { success: false, error: 'Queue can only be completed if status is CALLED' },
        { status: 400, headers: NO_STORE_HEADERS }
      )
    }

    await addAuditLog(
      adminUsername,
      'COMPLETE_QUEUE',
      'queue',
      queueId.toString(),
      { queueNumber: result.queueNumber, transactionId: result.transactionId },
      getClientIp(request)
    )

    return NextResponse.json(
      {
        success: true,
        transaction_id: result.transactionId,
        message: 'Queue completed and transaction created',
      },
      { headers: NO_STORE_HEADERS }
    )
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return NextResponse.json(
        { success: false, error: 'Transaction already exists for this queue' },
        { status: 409, headers: NO_STORE_HEADERS }
      )
    }
    console.error(
      '[PATCH /api/queue/:id/complete] Error:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }
}
