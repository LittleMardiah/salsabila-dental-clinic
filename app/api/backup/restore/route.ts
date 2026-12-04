export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// app/api/backup/restore/route.ts
import crypto, { randomUUID, timingSafeEqual } from 'crypto'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import AdmZip from 'adm-zip'
import { prisma } from '@/lib/prisma'
import { verifyAdminToken } from '@/lib/middleware/auth'
import { resolveAdminAccessCode } from '@/lib/admin-auth'
import { sanitizeAdminPreferences, sanitizePatientAccounts } from '@/lib/backup-sanitize'
import {
  BackupZipError,
  extractValidatedAttachments,
  MAX_DATABASE_JSON_BYTES,
  MAX_RESTORE_ZIP_BYTES,
  parseBackupPayload,
  safeReadZipEntry,
  syncPostgresSequences,
  type ValidatedAttachment,
} from '@/lib/backup-schema'
import {
  consumeRateLimit,
  getClientIp,
  hashRateLimitKey,
  tooManyRequests,
} from '@/lib/rate-limit'
import { addAuditLog } from '@/lib/services/audit.service'

const RESTORE_IP_RULE = { limit: 5, windowSeconds: 15 * 60 }
const RESTORE_ADMIN_RULE = { limit: 5, windowSeconds: 15 * 60 }
const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' }

function safeEqual(value: string, expected: string): boolean {
  const valueBuffer = Buffer.from(value, 'utf8')
  const expectedBuffer = Buffer.from(expected, 'utf8')
  if (valueBuffer.length !== expectedBuffer.length) return false
  return timingSafeEqual(valueBuffer, expectedBuffer)
}

function isReadOnlyFsError(error: unknown): boolean {
  const code = (error as NodeJS.ErrnoException | null)?.code
  return code === 'EROFS' || code === 'EACCES' || code === 'EPERM'
}

/**
 * Snapshot current state into os.tmpdir() (writable locally and on serverless,
 * never inside public/) before destructive restore.
 */
async function createPreRestoreBackup(adminId: string): Promise<string | null> {
  try {
    const backupDir = path.join(os.tmpdir(), 'salsa-pre-restore')
    fs.mkdirSync(backupDir, { recursive: true, mode: 0o700 })
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
    const fileName = `pre-restore-${timestamp}-${crypto.randomBytes(4).toString('hex')}.json`
    const filePath = path.join(backupDir, fileName)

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
        exportedBy: adminId,
        type: 'pre-restore-auto',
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

    fs.writeFileSync(filePath, JSON.stringify(backupData, null, 2), { mode: 0o600 })
    return filePath
  } catch (error) {
    console.error(
      '[Restore] gagal menulis pre-restore backup:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return null
  }
}

/**
 * Stages validated raster attachments into a private directory OUTSIDE public/.
 * Runs BEFORE DB mutation so any non-EROFS failure aborts cleanly without
 * leaving a partially committed restore. On read-only serverless (Vercel),
 * skips local disk writes cleanly instead of failing with EROFS.
 */
function stagePrivateAttachments(attachments: ValidatedAttachment[]): {
  stagingDir: string | null
  targetDir: string | null
  skippedForServerless: boolean
} {
  if (attachments.length === 0) {
    return { stagingDir: null, targetDir: null, skippedForServerless: false }
  }

  if (process.env.VERCEL === '1') {
    return { stagingDir: null, targetDir: null, skippedForServerless: true }
  }

  const privateRoot = path.resolve(process.cwd(), '.private-storage')
  const targetDir = path.resolve(privateRoot, 'restored-uploads')
  const stagingDir = path.resolve(privateRoot, `.restored-staging-${randomUUID()}`)

  try {
    fs.mkdirSync(stagingDir, { recursive: true, mode: 0o700 })
    for (const attachment of attachments) {
      const destPath = path.resolve(stagingDir, attachment.relativePath)
      if (!destPath.startsWith(`${stagingDir}${path.sep}`)) {
        throw new BackupZipError(400, 'Path lampiran tidak valid')
      }
      fs.mkdirSync(path.dirname(destPath), { recursive: true, mode: 0o700 })
      fs.writeFileSync(destPath, attachment.buffer, { mode: 0o600 })
    }
    return { stagingDir, targetDir, skippedForServerless: false }
  } catch (error) {
    fs.rmSync(stagingDir, { recursive: true, force: true })
    if (isReadOnlyFsError(error)) {
      return { stagingDir: null, targetDir: null, skippedForServerless: true }
    }
    throw error
  }
}

function commitStagedAttachments(stagingDir: string | null, targetDir: string | null) {
  if (!stagingDir || !targetDir) return
  if (fs.existsSync(targetDir)) {
    fs.rmSync(targetDir, { recursive: true, force: true })
  }
  fs.renameSync(stagingDir, targetDir)
}

export async function POST(request: Request) {
  let stagingDir: string | null = null

  try {
    const auth = await verifyAdminToken(request)
    if (!auth.valid || !auth.username) {
      return NextResponse.json(
        { success: false, error: auth.error || 'Unauthorized' },
        { status: auth.status || 401, headers: NO_STORE_HEADERS }
      )
    }
    const adminUsername = auth.username

    const clientIp = getClientIp(request)
    const ipLimit = await consumeRateLimit(
      `admin:backup-restore:ip:${hashRateLimitKey(clientIp)}`,
      RESTORE_IP_RULE
    )
    if (!ipLimit.allowed) return tooManyRequests(ipLimit)

    const adminLimit = await consumeRateLimit(
      `admin:backup-restore:admin:${hashRateLimitKey(adminUsername)}`,
      RESTORE_ADMIN_RULE
    )
    if (!adminLimit.allowed) return tooManyRequests(adminLimit)

    const formData = await request.formData()
    const code = formData.get('code')
    const backupFile = formData.get('backupFile')

    if (typeof code !== 'string' || !/^\d{8}$/.test(code)) {
      return NextResponse.json(
        { success: false, error: 'Kode restore harus 8 digit angka' },
        { status: 400, headers: NO_STORE_HEADERS }
      )
    }
    if (!backupFile || typeof (backupFile as File).arrayBuffer !== 'function') {
      return NextResponse.json(
        { success: false, error: 'File backup tidak ditemukan' },
        { status: 400, headers: NO_STORE_HEADERS }
      )
    }
    if ((backupFile as File).size === 0 || (backupFile as File).size > MAX_RESTORE_ZIP_BYTES) {
      return NextResponse.json(
        { success: false, error: 'Ukuran file backup tidak valid' },
        { status: 413, headers: NO_STORE_HEADERS }
      )
    }

    // Constant-time comparison (or bcrypt when hashed) against ADMIN_ACCESS_CODE.
    const adminAccessCode = resolveAdminAccessCode()
    if (!adminAccessCode) {
      return NextResponse.json(
        { success: false, error: 'Konfigurasi server error' },
        { status: 503, headers: NO_STORE_HEADERS }
      )
    }

    let isValidCode = false
    if (
      adminAccessCode.startsWith('$2a$') ||
      adminAccessCode.startsWith('$2b$') ||
      adminAccessCode.startsWith('$2y$')
    ) {
      const bcrypt = await import('bcrypt')
      isValidCode = await bcrypt.compare(code, adminAccessCode)
    } else {
      isValidCode = safeEqual(code, adminAccessCode)
    }

    if (!isValidCode) {
      return NextResponse.json(
        { success: false, error: 'Kode restore tidak valid' },
        { status: 403, headers: NO_STORE_HEADERS }
      )
    }

    // Read ZIP buffer and verify actual byte length & ZIP signature (PK).
    const bytes = await (backupFile as File).arrayBuffer()
    const buffer = Buffer.from(bytes)
    if (buffer.length === 0 || buffer.length > MAX_RESTORE_ZIP_BYTES) {
      return NextResponse.json(
        { success: false, error: 'Ukuran file backup melebihi batas' },
        { status: 413, headers: NO_STORE_HEADERS }
      )
    }
    if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
      return NextResponse.json(
        { success: false, error: 'File backup bukan ZIP yang valid' },
        { status: 400, headers: NO_STORE_HEADERS }
      )
    }

    let zip: AdmZip
    try {
      zip = new AdmZip(buffer)
    } catch {
      return NextResponse.json(
        { success: false, error: 'Arsip ZIP rusak atau tidak dapat dibaca' },
        { status: 400, headers: NO_STORE_HEADERS }
      )
    }

    const databaseEntry = zip.getEntry('database.json')
    if (!databaseEntry || databaseEntry.isDirectory) {
      return NextResponse.json(
        { success: false, error: 'File database.json tidak ditemukan dalam backup' },
        { status: 400, headers: NO_STORE_HEADERS }
      )
    }

    // Decompress with actual-byte ceiling (protects against spoofed ZIP header size).
    const databaseBuffer = safeReadZipEntry(databaseEntry, MAX_DATABASE_JSON_BYTES)

    let rawJson: unknown
    try {
      rawJson = JSON.parse(databaseBuffer.toString('utf-8'))
    } catch {
      return NextResponse.json(
        { success: false, error: 'Format JSON backup tidak valid' },
        { status: 400, headers: NO_STORE_HEADERS }
      )
    }

    const parsedBackup = parseBackupPayload(rawJson)
    if (!parsedBackup.success) {
      return NextResponse.json(
        { success: false, error: 'Struktur data backup tidak valid atau tidak sesuai skema' },
        { status: 400, headers: NO_STORE_HEADERS }
      )
    }

    // Validate & decompress attachments strictly BEFORE mutating the database.
    const attachments = extractValidatedAttachments(zip.getEntries())
    const staged = stagePrivateAttachments(attachments)
    stagingDir = staged.stagingDir

    // Snapshot current database into private tmpdir before destructive restore.
    await createPreRestoreBackup(adminUsername)

    const {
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
    } = parsedBackup.data

    const restoredPatientIds = new Set(patients.map((p) => p.id))

    await prisma.$transaction(
      async (tx) => {
        // Preserve active Google OAuth tokens & sessionVersion so sanitized backups
        // don't disconnect Drive or break the currently active restoring admin session.
        const existingPrefs = await tx.adminPreference.findMany({
          select: {
            adminId: true,
            sessionVersion: true,
            googleAccessToken: true,
            googleRefreshToken: true,
            googleTokenExpiry: true,
          },
        })
        const existingPrefByAdmin = new Map(existingPrefs.map((pref) => [pref.adminId, pref]))

        // If restoring a legacy v1.0 backup that predates PatientAccount export,
        // preserve existing accounts for patients that still exist in the restored set
        // instead of silently wiping them via ON DELETE CASCADE.
        const preservedAccounts =
          patientAccounts === undefined
            ? (await tx.patientAccount.findMany()).filter((acc) =>
                restoredPatientIds.has(acc.patientId)
              )
            : []

        // Delete child-to-parent.
        await tx.webPushSubscription.deleteMany()
        await tx.medicalPhoto.deleteMany()
        await tx.medicalVisit.deleteMany()
        await tx.transaction.deleteMany()
        await tx.dailyReconciliation.deleteMany()
        await tx.auditLog.deleteMany()
        await tx.queue.deleteMany()
        await tx.patientAccount.deleteMany()
        await tx.patient.deleteMany()
        await tx.adminPreference.deleteMany()
        if (clinicStatus !== undefined) {
          await tx.clinicStatus.deleteMany()
        }

        // Insert parent-to-child.
        if (patients.length) {
          await tx.patient.createMany({ data: patients })
        }

        const accountsToRestore =
          patientAccounts !== undefined
            ? patientAccounts
            : preservedAccounts.map((acc) => ({
                id: acc.id,
                patientId: acc.patientId,
                email: acc.email,
                passwordHash: acc.passwordHash,
                resetTokenHash: null,
                resetTokenExpiresAt: null,
                resetAttempts: 0,
                sessionVersion: acc.sessionVersion + 1,
                lastLoginAt: acc.lastLoginAt,
                createdAt: acc.createdAt,
                updatedAt: acc.updatedAt,
              }))

        if (accountsToRestore.length) {
          await tx.patientAccount.createMany({ data: accountsToRestore })
        }

        if (queues.length) {
          await tx.queue.createMany({ data: queues })
        }
        if (medicalVisits.length) {
          await tx.medicalVisit.createMany({ data: medicalVisits })
        }
        if (medicalPhotos.length) {
          await tx.medicalPhoto.createMany({ data: medicalPhotos })
        }
        if (transactions.length) {
          await tx.transaction.createMany({ data: transactions })
        }
        if (dailyReconciliations.length) {
          await tx.dailyReconciliation.createMany({ data: dailyReconciliations })
        }
        if (auditLogs.length) {
          await tx.auditLog.createMany({
            data: auditLogs.map((log) => ({
              ...log,
              technicalDetails:
                log.technicalDetails === null
                  ? Prisma.JsonNull
                  : (log.technicalDetails as Prisma.InputJsonValue | undefined),
            })),
          })
        }

        const restoredAdminIds = new Set(adminPreferences.map((p) => p.adminId))
        const prefsToCreate = [
          ...adminPreferences.map((pref) => {
            const existing = existingPrefByAdmin.get(pref.adminId)
            return {
              adminId: pref.adminId,
              hiddenMenus: pref.hiddenMenus,
              sessionVersion: existing?.sessionVersion ?? pref.sessionVersion ?? 0,
              updatedAt: pref.updatedAt,
              googleAccessToken: existing?.googleAccessToken ?? null,
              googleRefreshToken: existing?.googleRefreshToken ?? null,
              googleTokenExpiry: existing?.googleTokenExpiry ?? null,
            }
          }),
          ...existingPrefs
            .filter((existing) => !restoredAdminIds.has(existing.adminId))
            .map((existing) => ({
              adminId: existing.adminId,
              hiddenMenus: [] as string[],
              sessionVersion: existing.sessionVersion,
              googleAccessToken: existing.googleAccessToken,
              googleRefreshToken: existing.googleRefreshToken,
              googleTokenExpiry: existing.googleTokenExpiry,
            })),
        ]
        if (prefsToCreate.length) {
          await tx.adminPreference.createMany({ data: prefsToCreate })
        }

        if (webPushSubscriptions.length) {
          await tx.webPushSubscription.createMany({ data: webPushSubscriptions })
        }

        if (clinicStatus && clinicStatus.length) {
          await tx.clinicStatus.createMany({ data: clinicStatus })
        }

        // Resync all PostgreSQL autoincrement sequences to avoid future P2002 collisions.
        await syncPostgresSequences(tx)
      },
      { timeout: 60_000 }
    )

    // Atomically finalize staged private attachments only after DB transaction commits.
    commitStagedAttachments(staged.stagingDir, staged.targetDir)
    stagingDir = null

    await addAuditLog(
      adminUsername,
      'RESTORE_BACKUP',
      'backup',
      'database',
      {
        patients: patients.length,
        patientAccountsMode: patientAccounts !== undefined ? 'restored' : 'preserved_legacy',
        attachmentsCount: staged.skippedForServerless ? 0 : attachments.length,
        attachmentsSkippedServerless: staged.skippedForServerless,
      },
      clientIp
    )

    console.log(`[Restore] Admin ${adminUsername} berhasil restore dari backup`)

    return NextResponse.json(
      {
        success: true,
        message: staged.skippedForServerless
          ? 'Database berhasil direstore. Lampiran file dikelola di penyimpanan privat cloud pada lingkungan serverless.'
          : 'Database berhasil direstore dari backup.',
      },
      { headers: NO_STORE_HEADERS }
    )
  } catch (error) {
    if (stagingDir) {
      fs.rmSync(stagingDir, { recursive: true, force: true })
    }
    if (error instanceof BackupZipError) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: error.status, headers: NO_STORE_HEADERS }
      )
    }
    console.error(
      '[POST /api/backup/restore] Restore error:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return NextResponse.json(
      { success: false, error: 'Gagal melakukan restore backup' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }
}
