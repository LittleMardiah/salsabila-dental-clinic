export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyAdminToken } from '@/lib/middleware/auth'
import { clinicDateOnly, clinicDayRange } from '@/lib/clinic-date'

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' }

export async function GET(request: Request) {
  const auth = await verifyAdminToken(request)
  if (!auth.valid) {
    return NextResponse.json(
      { error: auth.error },
      { status: auth.status || 401, headers: NO_STORE_HEADERS }
    )
  }

  const today = clinicDateOnly()
  const { start: dayStart, end: dayEnd } = clinicDayRange()

  try {
    const [todayPatients, revenueResult, activeQueues] = await Promise.all([
      prisma.queue.count({
        where: { date: today },
      }),
      prisma.transaction.aggregate({
        where: {
          status: 'CONFIRMED',
          confirmedAt: {
            gte: dayStart,
            lt: dayEnd,
          },
        },
        _sum: {
          amount: true,
        },
      }),
      // Scope activeQueues to `today` so uncompleted queues from previous days
      // do not permanently inflate today's operational KPI.
      prisma.queue.count({
        where: {
          date: today,
          status: {
            in: ['WAITING', 'CALLED'],
          },
        },
      }),
    ])

    const todayRevenue = revenueResult._sum.amount || 0

    return NextResponse.json(
      {
        success: true,
        data: {
          todayPatients,
          todayRevenue,
          activeQueues,
        },
      },
      { headers: NO_STORE_HEADERS }
    )
  } catch (error) {
    console.error(
      '[GET /api/dashboard] Error:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }
}
