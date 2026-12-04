export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// app/api/cron/followup/route.ts
import { timingSafeEqual } from 'crypto'
import { NextResponse } from 'next/server'
import { Resend } from 'resend'
import { prisma } from '@/lib/prisma'
import { addAuditLog } from '@/lib/services/audit.service'
import { clinicDayRange } from '@/lib/clinic-date'
import { getClientIp } from '@/lib/rate-limit'

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' }

function safeEqual(value: string, expected: string): boolean {
  const left = Buffer.from(value, 'utf8')
  const right = Buffer.from(expected, 'utf8')
  if (left.length !== right.length) return false
  return timingSafeEqual(left, right)
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }
    return entities[char] || char
  })
}

function extractBearerToken(request: Request): string | null {
  const authHeader = request.headers.get('authorization')?.trim()
  if (!authHeader) return null
  const match = /^Bearer\s+(.+)$/i.exec(authHeader)
  return match?.[1]?.trim() || null
}

/**
 * Sends H-1 follow-up reminder emails.
 * Authenticated exclusively via `Authorization: Bearer <CRON_SECRET_TOKEN>`
 * (never via URL query string) and guarded by `followUpNotifiedAt` idempotency.
 */
export async function GET(request: Request) {
  const expectedSecret = process.env.CRON_SECRET_TOKEN?.trim()
  if (!expectedSecret) {
    console.error('[CRON] CRON_SECRET_TOKEN belum dikonfigurasi')
    return NextResponse.json(
      { success: false, error: 'Cron service not configured' },
      { status: 503, headers: NO_STORE_HEADERS }
    )
  }

  const providedToken = extractBearerToken(request)
  if (!providedToken || !safeEqual(providedToken, expectedSecret)) {
    console.error('[CRON] Unauthorized cron attempt')
    return NextResponse.json(
      { success: false, error: 'Unauthorized' },
      { status: 401, headers: NO_STORE_HEADERS }
    )
  }

  const resendKey = process.env.RESEND_API_KEY?.trim()
  if (!resendKey) {
    console.error('[CRON] RESEND_API_KEY belum dikonfigurasi')
    return NextResponse.json(
      { success: false, error: 'Email service not configured' },
      { status: 503, headers: NO_STORE_HEADERS }
    )
  }

  try {
    const resend = new Resend(resendKey)
    const todayRange = clinicDayRange()
    const tomorrowStart = new Date(todayRange.end.getTime())
    const tomorrowEnd = new Date(tomorrowStart.getTime() + 24 * 60 * 60 * 1000)

    const visits = await prisma.medicalVisit.findMany({
      where: {
        followUpDate: {
          gte: tomorrowStart,
          lt: tomorrowEnd,
        },
        followUpNotifiedAt: null,
      },
      include: {
        patient: { select: { id: true, name: true, email: true } },
      },
      take: 200,
    })

    let sent = 0
    let failed = 0
    let skipped = 0
    const errors: string[] = []

    for (const visit of visits) {
      const patientEmail = visit.patient.email?.trim()
      if (!patientEmail) {
        failed++
        errors.push(`Visit ${visit.id}: no patient email`)
        continue
      }

      // Atomically claim this visit so concurrent cron runs cannot double-send.
      const claimed = await prisma.medicalVisit.updateMany({
        where: { id: visit.id, followUpNotifiedAt: null },
        data: { followUpNotifiedAt: new Date() },
      })
      if (claimed.count !== 1) {
        skipped++
        continue
      }

      const followUpDateFormatted = visit.followUpDate
        ? new Date(visit.followUpDate).toLocaleDateString('id-ID', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            timeZone: 'Asia/Jakarta',
          })
        : 'tanggal yang telah ditentukan'

      const safePatientName = escapeHtml(visit.patient.name)

      try {
        const { error } = await resend.emails.send({
          from: 'Salsa Dental Clinic <noreply@salsadental.com>',
          to: [patientEmail],
          subject: 'Reminder Jadwal Kontrol Gigi - Salsa Dental Clinic',
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #fdf8f6; border-radius: 12px;">
              <h2 style="color: #b8868b; text-align: center;">Pengingat Jadwal Kontrol</h2>
              <p>Halo <strong>${safePatientName}</strong>,</p>
              <p>Ini adalah pengingat bahwa besok (${escapeHtml(followUpDateFormatted)}) Anda dijadwalkan untuk kontrol ulang di <strong>Salsa Dental Clinic</strong>.</p>
              <p>Mohon datang 10-15 menit lebih awal. Jika ada perubahan jadwal, silakan hubungi klinik.</p>
              <hr style="margin: 20px 0; border-color: #e8d4d0;">
              <p style="font-size: 12px; color: #8b7370; text-align: center;">
                Salsabila Dental Clinic · 0813 8753 0407
              </p>
            </div>
          `,
        })

        if (error) throw new Error(error.message)
        sent++
      } catch (err) {
        // Release claim on failure so a subsequent retry can deliver the email.
        await prisma.medicalVisit
          .update({
            where: { id: visit.id },
            data: { followUpNotifiedAt: null },
          })
          .catch(() => undefined)
        failed++
        errors.push(`Failed for visit ${visit.id}`)
        console.error(
          `[CRON] Failed for visit ${visit.id}:`,
          err instanceof Error ? err.message : 'unknown error'
        )
      }
    }

    await addAuditLog(
      'system',
      'CRON_FOLLOWUP',
      'cron_job',
      new Date().toISOString().split('T')[0],
      { sent, failed, skipped, errors, totalVisits: visits.length },
      getClientIp(request)
    ).catch((err) =>
      console.error('[CRON] Failed to write audit log:', err instanceof Error ? err.message : 'unknown')
    )

    return NextResponse.json(
      {
        success: true,
        message: 'Follow-up emails processed',
        sent,
        failed,
        skipped,
      },
      { headers: NO_STORE_HEADERS }
    )
  } catch (error) {
    console.error(
      '[CRON] Unexpected error:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return NextResponse.json(
      { success: false, error: 'Failed to process follow-up reminders' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }
}
