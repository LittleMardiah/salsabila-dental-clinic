export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { verifyPatientToken } from '@/lib/middleware/auth'
import { webPushSubscribeSchema } from '@/lib/webpush-validation'

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' }

export async function POST(request: Request) {
  const authResult = await verifyPatientToken(request)
  if (!authResult.valid) {
    return NextResponse.json(
      { success: false, error: authResult.error },
      { status: authResult.status || 401, headers: NO_STORE_HEADERS }
    )
  }
  const queueId = authResult.queueId
  if (!queueId || !Number.isInteger(queueId) || queueId <= 0) {
    return NextResponse.json(
      { success: false, error: 'Invalid token data' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { success: false, error: 'Invalid JSON' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const parsed = webPushSubscribeSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        error: parsed.error.errors[0]?.message || 'Invalid subscription',
      },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const { endpoint, keys } = parsed.data.subscription

  try {
    const queue = await prisma.queue.findUnique({
      where: { id: queueId },
      select: { id: true, status: true },
    })
    if (!queue) {
      return NextResponse.json(
        { success: false, error: 'Antrean tidak ditemukan' },
        { status: 404, headers: NO_STORE_HEADERS }
      )
    }

    const result = await prisma.$transaction(async (tx) => {
      // Prevent hijacking an endpoint currently bound to another active queue.
      const existingByEndpoint = await tx.webPushSubscription.findUnique({
        where: { endpoint },
        include: { queue: { select: { status: true } } },
      })

      if (existingByEndpoint && existingByEndpoint.queueId !== queueId) {
        if (existingByEndpoint.queue.status !== 'COMPLETED') {
          return { conflict: true as const }
        }
        // Safe to release a stale subscription belonging to an already-completed queue.
        await tx.webPushSubscription.delete({ where: { id: existingByEndpoint.id } })
      }

      // Scope upsert by queueId so switching browser/device updates this queue's
      // subscription cleanly without triggering P2002 on queueId.
      await tx.webPushSubscription.upsert({
        where: { queueId },
        update: {
          endpoint,
          p256dh: keys.p256dh,
          auth: keys.auth,
        },
        create: {
          queueId,
          endpoint,
          p256dh: keys.p256dh,
          auth: keys.auth,
        },
      })

      return { conflict: false as const }
    })

    if (result.conflict) {
      return NextResponse.json(
        {
          success: false,
          error: 'Perangkat ini sudah terhubung ke antrean aktif lain.',
        },
        { status: 409, headers: NO_STORE_HEADERS }
      )
    }

    return NextResponse.json({ success: true }, { headers: NO_STORE_HEADERS })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return NextResponse.json(
        { success: false, error: 'Subscription sudah terdaftar pada antrean lain.' },
        { status: 409, headers: NO_STORE_HEADERS }
      )
    }
    console.error(
      '[POST /api/webpush/subscribe] gagal menyimpan subscription:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return NextResponse.json(
      { success: false, error: 'Gagal menyimpan langganan notifikasi' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }
}
