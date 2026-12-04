export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyAdminToken } from '@/lib/ServerAuth'
import { parsePositiveIntParam } from '@/lib/validation'

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' }

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  const auth = await verifyAdminToken(request)
  if (!auth.valid) {
    return NextResponse.json(
      { error: auth.error },
      { status: auth.status || 401, headers: NO_STORE_HEADERS }
    )
  }

  const patientId = parsePositiveIntParam(params.id)
  if (!patientId) {
    return NextResponse.json(
      { error: 'Invalid patient ID' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  try {
    const queues = await prisma.queue.findMany({
      where: {
        patientId,
        status: 'COMPLETED',
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        queueNumber: true,
        createdAt: true,
      },
    })

    const formattedQueues = queues.map((q) => ({
      id: q.id,
      label: `A-${q.queueNumber.toString().padStart(2, '0')} - ${new Date(q.createdAt).toLocaleTimeString('id-ID')}`,
    }))

    return NextResponse.json(
      { success: true, queues: formattedQueues },
      { headers: NO_STORE_HEADERS }
    )
  } catch (error) {
    console.error(
      '[GET /api/patient/:id/completed-queues] Error:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }
}
