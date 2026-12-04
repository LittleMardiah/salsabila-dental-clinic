export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { hashPassword } from '@/lib/ServerAuth'
import {
  isPasswordAcceptable,
  isPortalAuthConfigured,
  normalizeEmail,
  normalizePhone,
  patientCookieOptions,
  PATIENT_SESSION_COOKIE,
  signPatientSession,
} from '@/lib/portal-auth'
import { generateNoRm } from '@/lib/patient-id'
import {
  consumeRateLimit,
  identifierRateLimitKey,
  ipRateLimitKey,
  tooManyRequests,
} from '@/lib/rate-limit'
import { emailInputSchema, phoneInputSchema } from '@/lib/validation'

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' }

const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(120),
    email: emailInputSchema,
    phone: phoneInputSchema,
    birthDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal lahir wajib diisi')
      .refine((value) => {
        const date = new Date(`${value}T00:00:00.000Z`)
        return (
          !Number.isNaN(date.getTime()) &&
          date.toISOString().slice(0, 10) === value &&
          date.getTime() < Date.now()
        )
      }, 'Tanggal lahir tidak valid'),
    password: z.string().min(8, 'Password minimal 8 karakter').max(72),
    allergies: z.string().trim().max(200).optional(),
  })
  .strict('Data pendaftaran tidak valid')

const REGISTER_IP_RULE = { limit: 10, windowSeconds: 60 * 60 }
const REGISTER_IDENTIFIER_RULE = { limit: 5, windowSeconds: 60 * 60 }

export async function POST(request: Request) {
  if (!isPortalAuthConfigured()) {
    return NextResponse.json(
      { success: false, error: 'Layanan autentikasi belum siap. Hubungi Admin klinik.' },
      { status: 503, headers: NO_STORE_HEADERS }
    )
  }

  const ipLimit = await consumeRateLimit(ipRateLimitKey('register', request), REGISTER_IP_RULE)
  if (!ipLimit.allowed) return tooManyRequests(ipLimit)

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { success: false, error: 'Format permintaan tidak valid' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const parsed = registerSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: parsed.error.errors[0]?.message || 'Data pendaftaran tidak valid' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  if (!isPasswordAcceptable(parsed.data.password)) {
    return NextResponse.json(
      {
        success: false,
        error:
          'Kata sandi belum cukup kuat. Gunakan minimal 8 karakter dengan huruf besar, huruf kecil, dan angka.',
      },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const email = normalizeEmail(parsed.data.email)
  const phone = normalizePhone(parsed.data.phone)
  const name = parsed.data.name.trim()
  const dateOfBirth = new Date(`${parsed.data.birthDate}T00:00:00.000Z`)

  const emailLimit = await consumeRateLimit(
    identifierRateLimitKey('register', email),
    REGISTER_IDENTIFIER_RULE
  )
  if (!emailLimit.allowed) return tooManyRequests(emailLimit)

  const passwordHash = await hashPassword(parsed.data.password)

  try {
    // Wrap patient link/creation and account creation in a single transaction so
    // concurrent registrations never leave orphan Patient rows on conflict.
    const txResult = await prisma.$transaction(async (tx) => {
      const existingAccount = await tx.patientAccount.findUnique({
        where: { email },
        select: { id: true },
      })
      if (existingAccount) {
        return {
          kind: 'conflict' as const,
          error: 'Email ini sudah terdaftar. Silakan masuk atau gunakan lupa kata sandi.',
        }
      }

      const existingPatient = await tx.patient.findFirst({
        where: { email: { equals: email, mode: 'insensitive' } },
        include: { account: { select: { id: true } } },
        orderBy: { createdAt: 'asc' },
      })

      if (existingPatient?.account) {
        return {
          kind: 'conflict' as const,
          error: 'Data pasien dengan email ini sudah memiliki akun portal.',
        }
      }

      let patientId: number
      let noRm: string

      if (existingPatient) {
        // Canonical phone comparison (`08...` matches `+628...` / `628...` / `08...`).
        if (!existingPatient.phone || normalizePhone(existingPatient.phone) !== phone) {
          return {
            kind: 'conflict' as const,
            error:
              'Email ini sudah tercatat sebagai pasien klinik. Gunakan nomor WhatsApp yang terdaftar atau hubungi resepsionis untuk bantuan.',
          }
        }
        noRm = existingPatient.noRm || (await generateNoRm(tx))
        await tx.patient.update({
          where: { id: existingPatient.id },
          data: {
            name,
            phone,
            email,
            dateOfBirth,
            allergies: parsed.data.allergies || null,
            noRm,
          },
        })
        patientId = existingPatient.id
      } else {
        noRm = await generateNoRm(tx)
        const patient = await tx.patient.create({
          data: {
            name,
            email,
            phone,
            dateOfBirth,
            allergies: parsed.data.allergies || null,
            noRm,
          },
          select: { id: true },
        })
        patientId = patient.id
      }

      const account = await tx.patientAccount.create({
        data: { patientId, email, passwordHash, lastLoginAt: new Date() },
        select: { id: true, sessionVersion: true },
      })

      return { kind: 'created' as const, account, patientId, noRm }
    })

    if (txResult.kind === 'conflict') {
      return NextResponse.json(
        { success: false, error: txResult.error },
        { status: 409, headers: NO_STORE_HEADERS }
      )
    }

    const response = NextResponse.json(
      {
        success: true,
        message: 'Akun pasien berhasil dibuat.',
        patient: { id: txResult.patientId, name, email, noRm: txResult.noRm },
      },
      { status: 201, headers: NO_STORE_HEADERS }
    )
    response.cookies.set(
      PATIENT_SESSION_COOKIE,
      signPatientSession(txResult.account.id, txResult.patientId, txResult.account.sessionVersion),
      patientCookieOptions()
    )
    return response
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return NextResponse.json(
        { success: false, error: 'Email ini sudah terdaftar. Silakan masuk atau gunakan lupa kata sandi.' },
        { status: 409, headers: NO_STORE_HEADERS }
      )
    }
    console.error(
      '[POST /api/portal/auth/register] gagal mendaftar:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return NextResponse.json(
      { success: false, error: 'Pendaftaran belum dapat diproses. Silakan coba lagi.' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }
}
