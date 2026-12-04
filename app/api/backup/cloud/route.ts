export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { PassThrough } from 'stream'
import { prisma } from '@/lib/prisma'
import { verifyAdminToken } from '@/lib/middleware/auth'
import archiver from 'archiver'
import fs from 'fs'
import path from 'path'
import { sanitizeAdminPreferences, sanitizePatientAccounts } from '@/lib/backup-sanitize'
import { getDriveClientForAdmin } from '@/lib/googleDrive'

const ALLOWED_ARCHIVE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp'])
const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' }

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

export async function POST(request: Request) {
  const auth = await verifyAdminToken(request)
  if (!auth.valid || !auth.username) {
    return NextResponse.json(
      { error: auth.error || 'Unauthorized' },
      { status: auth.status || 401, headers: NO_STORE_HEADERS }
    )
  }

  try {
    const pref = await prisma.adminPreference.findUnique({
      where: { adminId: auth.username },
      select: { googleAccessToken: true, googleRefreshToken: true },
    })

    if (!pref?.googleAccessToken || !pref?.googleRefreshToken) {
      return NextResponse.json(
        { error: 'Google Drive belum terhubung. Silakan hubungkan di Pengaturan.' },
        { status: 400, headers: NO_STORE_HEADERS }
      )
    }

    const drive = await getDriveClientForAdmin(auth.username)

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

    const backupData = {
      metadata: {
        version: '1.1',
        timestamp: new Date().toISOString(),
        exportedBy: auth.username,
      },
      data: {
        patients,
        patientAccounts: sanitizePatientAccounts(patientAccounts),
        queues,
        medicalVisits,
        medicalPhotos,
        transactions,
        dailyReconciliations,
        auditLogs,
        adminPreferences: sanitizeAdminPreferences(adminPreferences),
        webPushSubscriptions,
        clinicStatus,
      },
    }

    const jsonString = JSON.stringify(backupData, null, 2)
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
    const zipFileName = `backup-${timestamp}.zip`

    // Stream the ZIP archive directly into Google Drive without buffering the
    // full ZIP or base64-encoding it in process memory.
    const passThrough = new PassThrough()
    const archive = archiver('zip', { zlib: { level: 9 } })
    archive.on('error', (err) => passThrough.destroy(err))
    archive.pipe(passThrough)

    archive.append(jsonString, { name: 'database.json' })
    const privateStorageDir = path.join(process.cwd(), '.private-storage')
    appendSafeImagesFromDir(archive, privateStorageDir, 'uploads/private')

    const finalizePromise = archive.finalize()

    const uploadPromise = drive.files.create(
      {
        requestBody: {
          name: zipFileName,
          parents: ['root'],
        },
        media: {
          mimeType: 'application/zip',
          body: passThrough,
        },
        fields: 'id',
      },
      { timeout: 45_000 }
    )

    const [uploadResponse] = await Promise.all([uploadPromise, finalizePromise])

    return NextResponse.json(
      {
        success: true,
        message: 'Backup uploaded to Google Drive',
        fileId: uploadResponse.data.id,
        fileName: zipFileName,
      },
      { headers: NO_STORE_HEADERS }
    )
  } catch (error) {
    console.error(
      '[POST /api/backup/cloud] Error:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return NextResponse.json(
      { error: 'Gagal mengunggah backup ke Google Drive' },
      { status: 502, headers: NO_STORE_HEADERS }
    )
  }
}
