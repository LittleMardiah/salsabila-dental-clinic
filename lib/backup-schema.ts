import path from 'path'
import zlib from 'zlib'
import { z } from 'zod'
import type { Prisma } from '@prisma/client'

export const MAX_RESTORE_ZIP_BYTES = 100 * 1024 * 1024 // 100 MB uploaded ZIP ceiling
export const MAX_DATABASE_JSON_BYTES = 50 * 1024 * 1024 // 50 MB decompressed JSON ceiling
export const MAX_UPLOAD_ENTRY_BYTES = 15 * 1024 * 1024 // 15 MB per attachment
export const MAX_UPLOAD_TOTAL_BYTES = 150 * 1024 * 1024 // 150 MB total decompressed attachments
export const MAX_UPLOAD_ENTRIES = 500
const MAX_ROWS_PER_TABLE = 100_000

const ALLOWED_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp'])

export type BackupPatientRow = {
  id: number
  noRm?: string | null
  name: string
  phone?: string | null
  email?: string | null
  dateOfBirth?: Date | null
  allergies?: string | null
  keluhan?: string | null
  createdAt?: Date
  updatedAt?: Date
}

export type BackupPatientAccountRow = {
  id: number
  patientId: number
  email: string
  passwordHash: string
  resetTokenHash: null
  resetTokenExpiresAt: null
  resetAttempts: number
  sessionVersion: number
  lastLoginAt?: Date | null
  createdAt?: Date
  updatedAt?: Date
}

export type BackupQueueRow = {
  id: number
  date: Date
  queueNumber: number
  patientId: number
  status: 'WAITING' | 'CALLED' | 'COMPLETED'
  patientCode?: string | null
  codeExpiresAt?: Date | null
  calledAt?: Date | null
  completedAt?: Date | null
  createdAt?: Date
}

export type BackupMedicalVisitRow = {
  id: number
  patientId: number
  queueId: number
  keluhanUtama?: string | null
  diagnosa: string
  tindakan: string
  resepObat?: string | null
  catatanTambahan?: string | null
  dokterPenanggungJawab: string
  followUpDate?: Date | null
  followUpTime?: string | null
  followUpNotifiedAt?: Date | null
  createdAt?: Date
  updatedAt?: Date
}

export type BackupMedicalPhotoRow = {
  id: number
  visitId: number
  fileUrl: string
  fileName: string
  uploadedAt?: Date
  fileId?: string | null
}

export type BackupTransactionRow = {
  id: number
  queueId: number
  patientId: number
  amount?: number | null
  receiptUrl?: string | null
  createdAt?: Date
  updatedAt?: Date
  confirmedAt?: Date | null
  paymentMethod?: 'CASH' | 'TRANSFER' | null
  status?: 'PENDING' | 'CONFIRMED' | null
}

export type BackupDailyReconciliationRow = {
  id: number
  date: Date
  totalRecorded: number
  notes?: string | null
  reconciledAt?: Date
  adminId: string
}

export type BackupAuditLogRow = {
  id: number
  adminId: string
  actionType: string
  recordType: string
  recordId: string
  technicalDetails?: unknown
  ipAddress?: string | null
  createdAt?: Date
}

export type BackupAdminPreferenceRow = {
  adminId: string
  hiddenMenus: string[]
  sessionVersion?: number
  updatedAt?: Date
}

export type BackupWebPushSubscriptionRow = {
  id: number
  queueId: number
  endpoint: string
  p256dh: string
  auth: string
  createdAt?: Date
}

export type BackupClinicStatusRow = {
  id: 1
  isOpen: boolean
  updatedAt?: Date
  updatedBy?: string | null
}

export type ValidatedBackupData = {
  patients: BackupPatientRow[]
  patientAccounts?: BackupPatientAccountRow[]
  queues: BackupQueueRow[]
  medicalVisits: BackupMedicalVisitRow[]
  medicalPhotos: BackupMedicalPhotoRow[]
  transactions: BackupTransactionRow[]
  dailyReconciliations: BackupDailyReconciliationRow[]
  auditLogs: BackupAuditLogRow[]
  adminPreferences: BackupAdminPreferenceRow[]
  webPushSubscriptions: BackupWebPushSubscriptionRow[]
  clinicStatus?: BackupClinicStatusRow[]
}

const positiveInt = z.number().int().positive().max(2_147_483_647)
const nonNegativeInt = z.number().int().min(0).max(2_147_483_647)
const dateStr = z.string().min(4).max(64)
const nullableDateStr = dateStr.nullable().optional()

function toValidDate(value: string): Date | null {
  const time = Date.parse(value)
  return Number.isFinite(time) ? new Date(time) : null
}

function toOptionalDate(value: string | null | undefined): Date | null | undefined {
  if (value === undefined) return undefined
  if (value === null) return null
  return toValidDate(value)
}

const patientRowSchema = z
  .object({
    id: positiveInt,
    noRm: z.string().max(64).nullable().optional(),
    name: z.string().min(1).max(200),
    phone: z.string().max(40).nullable().optional(),
    email: z.string().max(254).nullable().optional(),
    dateOfBirth: nullableDateStr,
    allergies: z.string().max(500).nullable().optional(),
    keluhan: z.string().max(2000).nullable().optional(),
    createdAt: dateStr.optional(),
    updatedAt: dateStr.optional(),
  })
  .strict()

const patientAccountRowSchema = z
  .object({
    id: positiveInt,
    patientId: positiveInt,
    email: z.string().min(3).max(254),
    passwordHash: z.string().min(20).max(255),
    resetTokenHash: z.string().max(255).nullable().optional(),
    resetTokenExpiresAt: nullableDateStr,
    resetAttempts: nonNegativeInt.optional(),
    sessionVersion: nonNegativeInt.optional(),
    lastLoginAt: nullableDateStr,
    createdAt: dateStr.optional(),
    updatedAt: dateStr.optional(),
  })
  .strict()

const queueRowSchema = z
  .object({
    id: positiveInt,
    date: dateStr,
    queueNumber: positiveInt,
    patientId: positiveInt,
    status: z.enum(['WAITING', 'CALLED', 'COMPLETED']),
    patientCode: z.string().max(32).nullable().optional(),
    codeExpiresAt: nullableDateStr,
    calledAt: nullableDateStr,
    completedAt: nullableDateStr,
    createdAt: dateStr.optional(),
  })
  .strict()

const medicalVisitRowSchema = z
  .object({
    id: positiveInt,
    patientId: positiveInt,
    queueId: positiveInt,
    keluhanUtama: z.string().max(4000).nullable().optional(),
    diagnosa: z.string().max(8000),
    tindakan: z.string().max(8000),
    resepObat: z.string().max(8000).nullable().optional(),
    catatanTambahan: z.string().max(20_000).nullable().optional(),
    dokterPenanggungJawab: z.string().max(200),
    followUpDate: nullableDateStr,
    followUpTime: z.string().max(80).nullable().optional(),
    followUpNotifiedAt: nullableDateStr,
    createdAt: dateStr.optional(),
    updatedAt: dateStr.optional(),
  })
  .strict()

const medicalPhotoRowSchema = z
  .object({
    id: positiveInt,
    visitId: positiveInt,
    fileUrl: z.string().max(2000),
    fileName: z.string().max(500),
    uploadedAt: dateStr.optional(),
    fileId: z.string().max(300).nullable().optional(),
  })
  .strict()

const transactionRowSchema = z
  .object({
    id: positiveInt,
    queueId: positiveInt,
    patientId: positiveInt,
    amount: z.number().finite().min(0).max(1_000_000_000_000).nullable().optional(),
    receiptUrl: z.string().max(2000).nullable().optional(),
    createdAt: dateStr.optional(),
    updatedAt: dateStr.optional(),
    confirmedAt: nullableDateStr,
    paymentMethod: z.enum(['CASH', 'TRANSFER']).nullable().optional(),
    status: z.enum(['PENDING', 'CONFIRMED']).nullable().optional(),
  })
  .strict()

const dailyReconciliationRowSchema = z
  .object({
    id: positiveInt,
    date: dateStr,
    totalRecorded: z.number().finite().min(0).max(1_000_000_000_000),
    notes: z.string().max(2000).nullable().optional(),
    reconciledAt: dateStr.optional(),
    adminId: z.string().min(1).max(128),
  })
  .strict()

const auditLogRowSchema = z
  .object({
    id: positiveInt,
    adminId: z.string().min(1).max(128),
    actionType: z.string().min(1).max(128),
    recordType: z.string().min(1).max(128),
    recordId: z.string().max(255),
    technicalDetails: z.unknown().nullable().optional(),
    ipAddress: z.string().max(128).nullable().optional(),
    createdAt: dateStr.optional(),
  })
  .strict()

const adminPreferenceRowSchema = z
  .object({
    adminId: z.string().min(1).max(128),
    hiddenMenus: z.array(z.string().max(64)).max(50).default([]),
    sessionVersion: nonNegativeInt.optional(),
    googleAccessToken: z.unknown().optional(),
    googleRefreshToken: z.unknown().optional(),
    googleTokenExpiry: z.unknown().optional(),
    updatedAt: dateStr.optional(),
  })
  .strict()

const webPushSubscriptionRowSchema = z
  .object({
    id: positiveInt,
    queueId: positiveInt,
    endpoint: z.string().min(8).max(2048),
    p256dh: z.string().min(8).max(512),
    auth: z.string().min(8).max(512),
    createdAt: dateStr.optional(),
  })
  .strict()

const clinicStatusRowSchema = z
  .object({
    id: z.literal(1),
    isOpen: z.boolean(),
    updatedAt: dateStr.optional(),
    updatedBy: z.string().max(128).nullable().optional(),
  })
  .strict()

const ALLOWED_DATA_KEYS = new Set([
  'patients',
  'patientAccounts',
  'queues',
  'medicalVisits',
  'medicalPhotos',
  'transactions',
  'dailyReconciliations',
  'auditLogs',
  'adminPreferences',
  'webPushSubscriptions',
  'clinicStatus',
])

function requireArray(value: unknown, max: number): unknown[] | null {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.length > max) return null
  return value
}

/**
 * Validates and normalizes `database.json` strictly before any DB mutation.
 * Strips ephemeral OTP/reset tokens from `patientAccounts` and strips any
 * OAuth credentials from `adminPreferences`.
 */
export function parseBackupPayload(
  raw: unknown
): { success: true; data: ValidatedBackupData } | { success: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { success: false, error: 'Format root backup tidak valid' }
  }
  const container = (raw as Record<string, unknown>).data
  if (!container || typeof container !== 'object' || Array.isArray(container)) {
    return { success: false, error: 'Field data tidak ditemukan pada backup' }
  }

  const dataObj = container as Record<string, unknown>
  for (const key of Object.keys(dataObj)) {
    if (!ALLOWED_DATA_KEYS.has(key)) {
      return { success: false, error: `Tabel backup tidak dikenal: ${key}` }
    }
  }

  const rawPatients = requireArray(dataObj.patients, MAX_ROWS_PER_TABLE)
  const rawQueues = requireArray(dataObj.queues, MAX_ROWS_PER_TABLE)
  const rawVisits = requireArray(dataObj.medicalVisits, MAX_ROWS_PER_TABLE)
  const rawPhotos = requireArray(dataObj.medicalPhotos, MAX_ROWS_PER_TABLE)
  const rawTxs = requireArray(dataObj.transactions, MAX_ROWS_PER_TABLE)
  const rawRecs = requireArray(dataObj.dailyReconciliations, MAX_ROWS_PER_TABLE)
  const rawLogs = requireArray(dataObj.auditLogs, MAX_ROWS_PER_TABLE)
  const rawPrefs = requireArray(dataObj.adminPreferences, MAX_ROWS_PER_TABLE)
  const rawPush = requireArray(dataObj.webPushSubscriptions, MAX_ROWS_PER_TABLE)

  if (
    !rawPatients ||
    !rawQueues ||
    !rawVisits ||
    !rawPhotos ||
    !rawTxs ||
    !rawRecs ||
    !rawLogs ||
    !rawPrefs ||
    !rawPush
  ) {
    return { success: false, error: 'Struktur array tabel backup tidak valid atau melebihi batas' }
  }

  const patients: BackupPatientRow[] = []
  for (const item of rawPatients) {
    const p = patientRowSchema.safeParse(item)
    if (!p.success) return { success: false, error: 'Data tabel patients tidak valid' }
    const dob = toOptionalDate(p.data.dateOfBirth)
    const createdAt = p.data.createdAt ? toValidDate(p.data.createdAt) : undefined
    const updatedAt = p.data.updatedAt ? toValidDate(p.data.updatedAt) : undefined
    if (
      (p.data.dateOfBirth != null && !dob) ||
      (p.data.createdAt && !createdAt) ||
      (p.data.updatedAt && !updatedAt)
    ) {
      return { success: false, error: 'Format tanggal pada tabel patients tidak valid' }
    }
    patients.push({
      id: p.data.id,
      noRm: p.data.noRm,
      name: p.data.name,
      phone: p.data.phone,
      email: p.data.email,
      dateOfBirth: dob,
      allergies: p.data.allergies,
      keluhan: p.data.keluhan,
      createdAt: createdAt ?? undefined,
      updatedAt: updatedAt ?? undefined,
    })
  }

  let patientAccounts: BackupPatientAccountRow[] | undefined
  if (dataObj.patientAccounts !== undefined) {
    const rawAccounts = requireArray(dataObj.patientAccounts, MAX_ROWS_PER_TABLE)
    if (!rawAccounts) return { success: false, error: 'Data tabel patientAccounts tidak valid' }
    patientAccounts = []
    for (const item of rawAccounts) {
      const p = patientAccountRowSchema.safeParse(item)
      if (!p.success) return { success: false, error: 'Data tabel patientAccounts tidak valid' }
      const lastLoginAt = toOptionalDate(p.data.lastLoginAt)
      const createdAt = p.data.createdAt ? toValidDate(p.data.createdAt) : undefined
      const updatedAt = p.data.updatedAt ? toValidDate(p.data.updatedAt) : undefined
      if (
        (p.data.lastLoginAt != null && !lastLoginAt) ||
        (p.data.createdAt && !createdAt) ||
        (p.data.updatedAt && !updatedAt)
      ) {
        return { success: false, error: 'Format tanggal pada patientAccounts tidak valid' }
      }
      patientAccounts.push({
        id: p.data.id,
        patientId: p.data.patientId,
        email: p.data.email,
        passwordHash: p.data.passwordHash,
        resetTokenHash: null,
        resetTokenExpiresAt: null,
        resetAttempts: 0,
        sessionVersion: (p.data.sessionVersion ?? 0) + 1,
        lastLoginAt,
        createdAt: createdAt ?? undefined,
        updatedAt: updatedAt ?? undefined,
      })
    }
  }

  const queues: BackupQueueRow[] = []
  for (const item of rawQueues) {
    const p = queueRowSchema.safeParse(item)
    if (!p.success) return { success: false, error: 'Data tabel queues tidak valid' }
    const date = toValidDate(p.data.date)
    const codeExpiresAt = toOptionalDate(p.data.codeExpiresAt)
    const calledAt = toOptionalDate(p.data.calledAt)
    const completedAt = toOptionalDate(p.data.completedAt)
    const createdAt = p.data.createdAt ? toValidDate(p.data.createdAt) : undefined
    if (
      !date ||
      (p.data.codeExpiresAt != null && !codeExpiresAt) ||
      (p.data.calledAt != null && !calledAt) ||
      (p.data.completedAt != null && !completedAt) ||
      (p.data.createdAt && !createdAt)
    ) {
      return { success: false, error: 'Format tanggal pada tabel queues tidak valid' }
    }
    queues.push({
      id: p.data.id,
      date,
      queueNumber: p.data.queueNumber,
      patientId: p.data.patientId,
      status: p.data.status,
      patientCode: p.data.patientCode,
      codeExpiresAt,
      calledAt,
      completedAt,
      createdAt: createdAt ?? undefined,
    })
  }

  const medicalVisits: BackupMedicalVisitRow[] = []
  for (const item of rawVisits) {
    const p = medicalVisitRowSchema.safeParse(item)
    if (!p.success) return { success: false, error: 'Data tabel medicalVisits tidak valid' }
    const followUpDate = toOptionalDate(p.data.followUpDate)
    const followUpNotifiedAt = toOptionalDate(p.data.followUpNotifiedAt)
    const createdAt = p.data.createdAt ? toValidDate(p.data.createdAt) : undefined
    const updatedAt = p.data.updatedAt ? toValidDate(p.data.updatedAt) : undefined
    if (
      (p.data.followUpDate != null && !followUpDate) ||
      (p.data.followUpNotifiedAt != null && !followUpNotifiedAt) ||
      (p.data.createdAt && !createdAt) ||
      (p.data.updatedAt && !updatedAt)
    ) {
      return { success: false, error: 'Format tanggal pada medicalVisits tidak valid' }
    }
    medicalVisits.push({
      id: p.data.id,
      patientId: p.data.patientId,
      queueId: p.data.queueId,
      keluhanUtama: p.data.keluhanUtama,
      diagnosa: p.data.diagnosa,
      tindakan: p.data.tindakan,
      resepObat: p.data.resepObat,
      catatanTambahan: p.data.catatanTambahan,
      dokterPenanggungJawab: p.data.dokterPenanggungJawab,
      followUpDate,
      followUpTime: p.data.followUpTime,
      followUpNotifiedAt,
      createdAt: createdAt ?? undefined,
      updatedAt: updatedAt ?? undefined,
    })
  }

  const medicalPhotos: BackupMedicalPhotoRow[] = []
  for (const item of rawPhotos) {
    const p = medicalPhotoRowSchema.safeParse(item)
    if (!p.success) return { success: false, error: 'Data tabel medicalPhotos tidak valid' }
    const uploadedAt = p.data.uploadedAt ? toValidDate(p.data.uploadedAt) : undefined
    if (p.data.uploadedAt && !uploadedAt) {
      return { success: false, error: 'Format tanggal pada medicalPhotos tidak valid' }
    }
    medicalPhotos.push({
      id: p.data.id,
      visitId: p.data.visitId,
      fileUrl: p.data.fileUrl,
      fileName: p.data.fileName,
      uploadedAt: uploadedAt ?? undefined,
      fileId: p.data.fileId,
    })
  }

  const transactions: BackupTransactionRow[] = []
  for (const item of rawTxs) {
    const p = transactionRowSchema.safeParse(item)
    if (!p.success) return { success: false, error: 'Data tabel transactions tidak valid' }
    const createdAt = p.data.createdAt ? toValidDate(p.data.createdAt) : undefined
    const updatedAt = p.data.updatedAt ? toValidDate(p.data.updatedAt) : undefined
    const confirmedAt = toOptionalDate(p.data.confirmedAt)
    if (
      (p.data.createdAt && !createdAt) ||
      (p.data.updatedAt && !updatedAt) ||
      (p.data.confirmedAt != null && !confirmedAt)
    ) {
      return { success: false, error: 'Format tanggal pada transactions tidak valid' }
    }
    transactions.push({
      id: p.data.id,
      queueId: p.data.queueId,
      patientId: p.data.patientId,
      amount: p.data.amount,
      receiptUrl: p.data.receiptUrl,
      createdAt: createdAt ?? undefined,
      updatedAt: updatedAt ?? undefined,
      confirmedAt,
      paymentMethod: p.data.paymentMethod,
      status: p.data.status,
    })
  }

  const dailyReconciliations: BackupDailyReconciliationRow[] = []
  for (const item of rawRecs) {
    const p = dailyReconciliationRowSchema.safeParse(item)
    if (!p.success) return { success: false, error: 'Data tabel dailyReconciliations tidak valid' }
    const date = toValidDate(p.data.date)
    const reconciledAt = p.data.reconciledAt ? toValidDate(p.data.reconciledAt) : undefined
    if (!date || (p.data.reconciledAt && !reconciledAt)) {
      return { success: false, error: 'Format tanggal pada dailyReconciliations tidak valid' }
    }
    dailyReconciliations.push({
      id: p.data.id,
      date,
      totalRecorded: p.data.totalRecorded,
      notes: p.data.notes,
      reconciledAt: reconciledAt ?? undefined,
      adminId: p.data.adminId,
    })
  }

  const auditLogs: BackupAuditLogRow[] = []
  for (const item of rawLogs) {
    const p = auditLogRowSchema.safeParse(item)
    if (!p.success) return { success: false, error: 'Data tabel auditLogs tidak valid' }
    const createdAt = p.data.createdAt ? toValidDate(p.data.createdAt) : undefined
    if (p.data.createdAt && !createdAt) {
      return { success: false, error: 'Format tanggal pada auditLogs tidak valid' }
    }
    auditLogs.push({
      id: p.data.id,
      adminId: p.data.adminId,
      actionType: p.data.actionType,
      recordType: p.data.recordType,
      recordId: p.data.recordId,
      technicalDetails: p.data.technicalDetails,
      ipAddress: p.data.ipAddress,
      createdAt: createdAt ?? undefined,
    })
  }

  const adminPreferences: BackupAdminPreferenceRow[] = []
  for (const item of rawPrefs) {
    const p = adminPreferenceRowSchema.safeParse(item)
    if (!p.success) return { success: false, error: 'Data tabel adminPreferences tidak valid' }
    const updatedAt = p.data.updatedAt ? toValidDate(p.data.updatedAt) : undefined
    if (p.data.updatedAt && !updatedAt) {
      return { success: false, error: 'Format tanggal pada adminPreferences tidak valid' }
    }
    adminPreferences.push({
      adminId: p.data.adminId,
      hiddenMenus: p.data.hiddenMenus,
      sessionVersion: p.data.sessionVersion,
      updatedAt: updatedAt ?? undefined,
    })
  }

  const webPushSubscriptions: BackupWebPushSubscriptionRow[] = []
  for (const item of rawPush) {
    const p = webPushSubscriptionRowSchema.safeParse(item)
    if (!p.success) return { success: false, error: 'Data tabel webPushSubscriptions tidak valid' }
    const createdAt = p.data.createdAt ? toValidDate(p.data.createdAt) : undefined
    if (p.data.createdAt && !createdAt) {
      return { success: false, error: 'Format tanggal pada webPushSubscriptions tidak valid' }
    }
    webPushSubscriptions.push({
      id: p.data.id,
      queueId: p.data.queueId,
      endpoint: p.data.endpoint,
      p256dh: p.data.p256dh,
      auth: p.data.auth,
      createdAt: createdAt ?? undefined,
    })
  }

  let clinicStatus: BackupClinicStatusRow[] | undefined
  if (dataObj.clinicStatus !== undefined) {
    const rawStatus = requireArray(dataObj.clinicStatus, 1)
    if (!rawStatus) return { success: false, error: 'Data tabel clinicStatus tidak valid' }
    clinicStatus = []
    for (const item of rawStatus) {
      const p = clinicStatusRowSchema.safeParse(item)
      if (!p.success) return { success: false, error: 'Data tabel clinicStatus tidak valid' }
      const updatedAt = p.data.updatedAt ? toValidDate(p.data.updatedAt) : undefined
      if (p.data.updatedAt && !updatedAt) {
        return { success: false, error: 'Format tanggal pada clinicStatus tidak valid' }
      }
      clinicStatus.push({
        id: 1,
        isOpen: p.data.isOpen,
        updatedAt: updatedAt ?? undefined,
        updatedBy: p.data.updatedBy,
      })
    }
  }

  return {
    success: true,
    data: {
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
    },
  }
}

export class BackupZipError extends Error {
  constructor(
    public readonly status: 400 | 413,
    message: string
  ) {
    super(message)
  }
}

type AdmZipEntryLike = {
  entryName: string
  isDirectory: boolean
  header: {
    size?: number
    compressedSize?: number
    method?: number
    attr?: number
  }
  getData: () => Buffer
  getCompressedData?: () => Buffer
}

/**
 * Decompresses a ZIP entry while enforcing a hard ceiling on actual output bytes
 * so a spoofed header size (ZIP bomb) cannot exhaust process memory.
 */
export function safeReadZipEntry(entry: AdmZipEntryLike, maxBytes: number): Buffer {
  const declaredSize = Number(entry.header?.size || 0)
  if (!Number.isFinite(declaredSize) || declaredSize < 0 || declaredSize > maxBytes) {
    throw new BackupZipError(413, 'Ukuran isi arsip backup melebihi batas yang diizinkan')
  }

  const method = entry.header?.method
  let buffer: Buffer

  if (method === 8 && typeof entry.getCompressedData === 'function') {
    const compressed = entry.getCompressedData()
    try {
      buffer = zlib.inflateRawSync(compressed, { maxOutputLength: maxBytes })
    } catch (err: unknown) {
      const code = (err as NodeJS.ErrnoException | null)?.code
      if (code === 'ERR_BUFFER_TOO_LARGE') {
        throw new BackupZipError(
          413,
          'Ukuran aktual file hasil ekstraksi melebihi batas (ZIP bomb terdeteksi)'
        )
      }
      throw new BackupZipError(400, 'Arsip backup rusak atau tidak dapat didekompresi')
    }
  } else {
    const compressedSize = Number(entry.header?.compressedSize || 0)
    if (compressedSize > maxBytes) {
      throw new BackupZipError(413, 'Ukuran file dalam arsip backup melebihi batas')
    }
    buffer = entry.getData()
  }

  if (buffer.length > maxBytes) {
    throw new BackupZipError(413, 'Ukuran aktual file hasil ekstraksi melebihi batas')
  }

  return buffer
}

export function isValidRasterImageBuffer(buffer: Buffer, ext: string): boolean {
  if (buffer.length < 12) return false
  const lowerExt = ext.toLowerCase()
  if (lowerExt === '.jpg' || lowerExt === '.jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  }
  if (lowerExt === '.png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    )
  }
  if (lowerExt === '.webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    )
  }
  return false
}

export type ValidatedAttachment = {
  relativePath: string
  buffer: Buffer
}

const IGNORED_OS_FILENAMES = new Set(['.ds_store', 'thumbs.db', 'desktop.ini'])

function isUnixSymlink(entry: AdmZipEntryLike): boolean {
  const attr = Number(entry.header?.attr || 0)
  const unixMode = (attr >>> 16) & 0o170000
  return unixMode === 0o120000
}

/**
 * Validates every non-database entry in a backup archive BEFORE touching the DB:
 * - rejects path traversal, drive letters, null bytes, symlinks
 * - allows only raster image extensions (.jpg, .jpeg, .png, .webp) with matching magic bytes
 * - enforces per-entry, total-bytes, and file-count limits using ACTUAL decompressed byte length
 */
export function extractValidatedAttachments(entries: AdmZipEntryLike[]): ValidatedAttachment[] {
  const attachments: ValidatedAttachment[] = []
  let totalBytes = 0

  for (const entry of entries) {
    const rawName = String(entry.entryName || '')
    const normalized = rawName.replace(/\\/g, '/')

    if (normalized.includes('\0')) {
      throw new BackupZipError(400, 'Arsip backup mengandung path tidak valid')
    }

    if (normalized.startsWith('__MACOSX/')) continue

    const segments = normalized.split('/')
    if (
      normalized.startsWith('/') ||
      /^[A-Za-z]:/.test(normalized) ||
      segments.some((segment) => segment === '..')
    ) {
      throw new BackupZipError(400, 'Arsip backup mengandung path traversal yang tidak diizinkan')
    }

    if (isUnixSymlink(entry)) {
      throw new BackupZipError(400, 'Arsip backup mengandung symlink yang tidak diizinkan')
    }

    if (entry.isDirectory || normalized === 'database.json') continue

    if (!normalized.startsWith('uploads/')) {
      throw new BackupZipError(400, 'Arsip backup mengandung file di luar struktur yang diizinkan')
    }

    const relativePath = normalized.slice('uploads/'.length)
    if (!relativePath || relativePath.endsWith('/')) continue

    const baseName = path.posix.basename(relativePath).toLowerCase()
    if (IGNORED_OS_FILENAMES.has(baseName)) continue

    if (attachments.length >= MAX_UPLOAD_ENTRIES) {
      throw new BackupZipError(413, 'Jumlah lampiran dalam arsip backup melebihi batas')
    }

    const ext = path.posix.extname(relativePath).toLowerCase()
    if (!ALLOWED_IMAGE_EXTENSIONS.has(ext)) {
      throw new BackupZipError(
        400,
        `Tipe file lampiran tidak diizinkan (${ext || 'tanpa ekstensi'}). Hanya JPG, PNG, dan WEBP yang diterima.`
      )
    }

    const remainingBytes = MAX_UPLOAD_TOTAL_BYTES - totalBytes
    if (remainingBytes <= 0) {
      throw new BackupZipError(413, 'Total ukuran lampiran dalam backup melebihi batas')
    }

    const entryCeiling = Math.min(MAX_UPLOAD_ENTRY_BYTES, remainingBytes)
    const buffer = safeReadZipEntry(entry, entryCeiling)

    if (!isValidRasterImageBuffer(buffer, ext)) {
      throw new BackupZipError(400, 'File lampiran dalam arsip bukan gambar raster yang valid')
    }

    totalBytes += buffer.length
    attachments.push({ relativePath, buffer })
  }

  return attachments
}

const AUTOPK_TABLES = [
  'Patient',
  'PatientAccount',
  'Queue',
  'webPushSubscription',
  'MedicalVisit',
  'MedicalPhoto',
  'Transaction',
  'DailyReconciliation',
  'AuditLog',
] as const

/**
 * Resynchronizes PostgreSQL sequences after explicit-ID `createMany` inserts so
 * subsequent `create` operations never fail with P2002 on primary key `id`.
 */
export async function syncPostgresSequences(tx: Prisma.TransactionClient): Promise<void> {
  for (const table of AUTOPK_TABLES) {
    await tx.$executeRawUnsafe(
      `SELECT setval(
        pg_get_serial_sequence('"${table}"', 'id'),
        COALESCE((SELECT MAX("id") FROM "${table}"), 1),
        (SELECT COUNT(*) > 0 FROM "${table}")
      )`
    )
  }
}
