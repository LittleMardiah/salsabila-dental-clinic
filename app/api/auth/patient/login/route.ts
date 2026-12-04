export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import jwt from 'jsonwebtoken'
import {
  consumeRateLimit,
  hashRateLimitKey,
  scopedIpRateLimitKey,
  tooManyRequests,
} from '@/lib/rate-limit'

const patientLoginSchema = z
  .object({
    code: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9]{6}$/, 'Invalid code format'),
  })
  .strict('Invalid request payload')

const PATIENT_LOGIN_IP_RULE = { limit: 10, windowSeconds: 10 * 60 }
const PATIENT_LOGIN_CODE_RULE = { limit: 5, windowSeconds: 10 * 60 }
const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' }

export async function POST(request: Request) {
  const ipLimit = await consumeRateLimit(
    scopedIpRateLimitKey('patient', 'queue-login', request),
    PATIENT_LOGIN_IP_RULE
  )
  if (!ipLimit.allowed) return tooManyRequests(ipLimit)

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { success: false, error: 'Invalid JSON' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }
  const parsed = patientLoginSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: 'Invalid code format' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }
  const code = parsed.data.code.toUpperCase()

  const codeLimit = await consumeRateLimit(
    `patient:queue-login:code:${hashRateLimitKey(code)}`,
    PATIENT_LOGIN_CODE_RULE
  )
  if (!codeLimit.allowed) return tooManyRequests(codeLimit)

  const jwtSecret = process.env.JWT_SECRET
  if (!jwtSecret) {
    return NextResponse.json(
      { success: false, error: 'Server error' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }

  try {
    const queue = await prisma.queue.findFirst({
      where: {
        patientCode: code,
        codeExpiresAt: { gt: new Date() },
        status: { in: ['WAITING', 'CALLED'] },
      },
    })
    if (!queue) {
      return NextResponse.json(
        { success: false, error: 'Invalid or expired code' },
        { status: 404, headers: NO_STORE_HEADERS }
      )
    }

    const [waitingCount, totalWaiting] = await Promise.all([
      prisma.queue.count({
        where: {
          date: queue.date,
          status: 'WAITING',
          queueNumber: { lt: queue.queueNumber },
        },
      }),
      prisma.queue.count({
        where: {
          date: queue.date,
          status: 'WAITING',
        },
      }),
    ])
    const position = waitingCount + 1

    const token = jwt.sign({ queueId: queue.id, role: 'patient' }, jwtSecret, {
      algorithm: 'HS256',
      expiresIn: '24h',
    })

    const response = NextResponse.json(
      {
        success: true,
        queue_position: position,
        total_queue: totalWaiting,
        queue_id: queue.id,
      },
      { headers: NO_STORE_HEADERS }
    )

    response.cookies.set('patient_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 86400,
      path: '/',
    })

    return response
  } catch (error) {
    console.error(
      '[POST /api/auth/patient/login] error:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return NextResponse.json(
      { success: false, error: 'Server error' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }
}
