export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// app/api/backup/local/route.ts
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyAdminToken } from '@/lib/middleware/auth'
import archiver from 'archiver'
import fs from 'fs'
import path from 'path'
import { sanitizeAdminPreferences, sanitizePatientAccounts } from '@/lib/backup-sanitize'

const ALLOWED_ARCHIVE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp'])

function appendSafeImagesFromDir(
  archive: archiver.Archiver,
  sourceDir: string,
  archivePrefix: string
) {
  if (!fs.existsSync(sourceDir)) return
  const entries = fs.readdirSync(sourceDir, { withFileTypes: true })
  for (const entry of entries) {
    if (entry.isSymbolicLink()) continue
    const fullPath = path.join(sourceDir, entry.name)
    const archivePath = `${archivePrefix}/${entry.name}`
    if (entry.isDirectory()) {
      appendSafeImagesFromDir(archive, fullPath, archivePath)
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase()
      if (ALLOWED_ARCHIVE_EXTENSIONS.has(ext)) {
        archive.file(fullPath, { name: archivePath })
      }
    }
  }
}

export async function GET(request: Request) {
  const auth = await verifyAdminToken(request)
  if (!auth.valid) {
    return NextResponse.json({ error: auth.error }, { status: auth.status || 401 })
  }

  try {
    const [
      patients,
      patientAccounts,
      queues,
      medicalVisits,
      medicalPhotos,
      transactions,
      dailyReconciliations,
      auditLogs,
      adminPreferences,
      webPushSubscriptions,
      clinicStatus,
    ] = await Promise.all([
      prisma.patient.findMany(),
      prisma.patientAccount.findMany(),
      prisma.queue.findMany(),
      prisma.medicalVisit.findMany(),
      prisma.medicalPhoto.findMany(),
      prisma.transaction.findMany(),
      prisma.dailyReconciliation.findMany(),
      prisma.auditLog.findMany(),
      prisma.adminPreference.findMany(),
      prisma.webPushSubscription.findMany(),
      prisma.clinicStatus.findMany(),
    ])

    const sanitizedAccounts = sanitizePatientAccounts(patientAccounts)
    const sanitizedPreferences = sanitizeAdminPreferences(adminPreferences)

    const backupData = {
      metadata: {
        version: '1.1',
        timestamp: new Date().toISOString(),
        exportedBy: auth.username,
        totalRecords: {
          patients: patients.length,
          patientAccounts: sanitizedAccounts.length,
          queues: queues.length,
          medicalVisits: medicalVisits.length,
          medicalPhotos: medicalPhotos.length,
          transactions: transactions.length,
          dailyReconciliations: dailyReconciliations.length,
          auditLogs: auditLogs.length,
          adminPreferences: sanitizedPreferences.length,
          webPushSubscriptions: webPushSubscriptions.length,
          clinicStatus: clinicStatus.length,
        },
      },
      data: {
        patients,
        patientAccounts: sanitizedAccounts,
        queues,
        medicalVisits,
        medicalPhotos,
        transactions,
        dailyReconciliations,
        auditLogs,
        adminPreferences: sanitizedPreferences,
        webPushSubscriptions,
        clinicStatus,
      },
    }

    const jsonString = JSON.stringify(backupData, null, 2)
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
    const zipFileName = `backup-${timestamp}.zip`

    const archive = archiver('zip', { zlib: { level: 9 } })
    archive.append(jsonString, { name: 'database.json' })

    // Archive private local attachments (raster images only) when present.
    const privateStorageDir = path.join(process.cwd(), '.private-storage')
    appendSafeImagesFromDir(archive, privateStorageDir, 'uploads/private')

    const headers = new Headers()
    headers.set('Content-Type', 'application/zip')
    headers.set('Content-Disposition', `attachment; filename="${zipFileName}"`)
    headers.set('Cache-Control', 'private, no-store')
    headers.set('X-Content-Type-Options', 'nosniff')

    const stream = new ReadableStream({
      start(controller) {
        archive.on('data', (chunk: Buffer) => controller.enqueue(chunk))
        archive.on('end', () => controller.close())
        archive.on('error', (err: Error) => controller.error(err))
        archive.finalize()
      },
    })

    return new NextResponse(stream, {
      status: 200,
      headers,
    })
  } catch (error) {
    console.error(
      '[GET /api/backup/local] gagal membuat backup:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return NextResponse.json(
      { success: false, error: 'Gagal membuat arsip backup' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    )
  }
}
