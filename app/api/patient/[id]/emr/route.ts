export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { verifyAdminToken } from '@/lib/ServerAuth'
import { randomUUID } from 'crypto'
import { addAuditLog } from '@/lib/services/audit.service'
import sharp from 'sharp'
import busboy from 'busboy'
import {
  uploadFileToDriveWithAdmin,
  deleteFileFromDriveWithAdmin,
  getOrCreateEmrFolderWithAdmin,
} from '@/lib/googleDrive'
import { isValidDateOnly, parsePositiveIntParam } from '@/lib/validation'
import { getClientIp } from '@/lib/rate-limit'

// Serverless-safe payload limits to avoid process OOM on concurrent uploads.
const MAX_FILE_BYTES = 10 * 1024 * 1024 // 10 MB per photo
const MAX_FILES = 6
const MAX_BODY_BYTES = 25 * 1024 * 1024 // 25 MB total multipart payload
const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' }

const boundedOptionalText = (max: number) => z.string().trim().max(max).optional()

const emrSchema = z
  .object({
    queueId: z.coerce.number().int().positive('queueId harus berupa angka').max(2_147_483_647),
    keluhanUtama: boundedOptionalText(2000),
    diagnosa: z.string().trim().min(1, 'Diagnosa wajib diisi').max(4000),
    tindakan: z.string().trim().min(1, 'Tindakan wajib diisi').max(4000),
    resepObat: boundedOptionalText(4000),
    catatanTambahan: boundedOptionalText(8000),
    dokterPenanggungJawab: z
      .string()
      .trim()
      .min(1, 'Dokter penanggung jawab wajib diisi')
      .max(120),
    followUpDate: z
      .string()
      .refine(isValidDateOnly, 'Tanggal kontrol tidak valid')
      .transform((value) => new Date(`${value}T00:00:00.000Z`))
      .optional(),
    followUpTime: z.string().trim().max(40).optional(),
  })
  .strict('Field rekam medis tidak dikenal')

class MultipartPayloadError extends Error {
  constructor(public readonly kind: 'too_large' | 'too_many_files' | 'invalid') {
    super(kind)
  }
}

class InvalidImageError extends Error {
  constructor(message: string) {
    super(message)
  }
}

type ParsedUploadedFile = {
  fieldname: string
  originalname: string
  mimetype: string
  buffer: Buffer
}

/**
 * Streams request body directly into busboy while enforcing a strict running
 * byte ceiling so oversized bodies abort early without buffering > MAX_BODY_BYTES.
 */
async function parseMultipartForm(
  req: NextRequest
): Promise<{ fields: Record<string, string>; files: ParsedUploadedFile[] }> {
  const declaredLength = Number(req.headers.get('content-length') || 0)
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    throw new MultipartPayloadError('too_large')
  }

  return new Promise((resolve, reject) => {
    const headers = Object.fromEntries(req.headers)
    const bb = busboy({
      headers,
      limits: {
        fileSize: MAX_FILE_BYTES,
        files: MAX_FILES,
        fields: 30,
        fieldSize: 100_000,
        parts: 40,
      },
    })
    const fields: Record<string, string> = {}
    const files: ParsedUploadedFile[] = []
    let rejectedKind: 'too_large' | 'too_many_files' | null = null
    let settled = false

    const fail = (err: Error) => {
      if (settled) return
      settled = true
      reject(err)
    }

    bb.on('field', (name, value) => {
      fields[name] = value
    })

    bb.on('file', (name, file, info) => {
      const { filename, mimeType } = info
      const chunks: Buffer[] = []
      let fileTooLarge = false
      file.on('data', (chunk: Buffer) => {
        if (!fileTooLarge) chunks.push(chunk)
      })
      file.on('limit', () => {
        fileTooLarge = true
        rejectedKind = 'too_large'
        chunks.length = 0
      })
      file.on('end', () => {
        if (!fileTooLarge) {
          files.push({
            fieldname: name,
            originalname: String(filename || 'foto').slice(0, 255),
            mimetype: mimeType,
            buffer: Buffer.concat(chunks),
          })
        }
      })
    })

    bb.on('filesLimit', () => {
      rejectedKind = 'too_many_files'
    })

    bb.on('close', () => {
      if (settled) return
      settled = true
      if (rejectedKind) {
        reject(new MultipartPayloadError(rejectedKind))
        return
      }
      resolve({ fields, files })
    })

    bb.on('error', (err: Error) => fail(err))

    if (!req.body) {
      fail(new MultipartPayloadError('invalid'))
      return
    }

    const reader = req.body.getReader()
    let totalRead = 0

    const pump = async () => {
      try {
        while (true) {
          const { done, value } = await reader.read()
          if (done) {
            bb.end()
            break
          }
          totalRead += value.byteLength
          if (totalRead > MAX_BODY_BYTES) {
            await reader.cancel().catch(() => undefined)
            bb.destroy()
            fail(new MultipartPayloadError('too_large'))
            break
          }
          bb.write(Buffer.from(value.buffer, value.byteOffset, value.byteLength))
        }
      } catch (err) {
        fail(err instanceof Error ? err : new MultipartPayloadError('invalid'))
      }
    }

    void pump()
  })
}

function validateImageMagicBytes(buffer: Buffer): boolean {
  if (buffer.length < 12) return false
  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  const isWebp =
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  return isPng || isJpeg || isWebp
}

/**
 * Strictly verifies and re-encodes clinical images via `sharp`.
 * NEVER falls back to uploading the raw original buffer if decoding fails,
 * preventing polyglot/corrupted payloads from entering Google Drive.
 */
async function sanitizeAndCompressImage(
  buffer: Buffer
): Promise<{ buffer: Buffer; mime: 'image/jpeg' }> {
  if (!validateImageMagicBytes(buffer)) {
    throw new InvalidImageError('Foto harus berupa gambar JPG, PNG, atau WEBP yang valid')
  }
  try {
    const encoded = await sharp(buffer, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(1280, 1280, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 80 })
      .toBuffer()
    return { buffer: encoded, mime: 'image/jpeg' }
  } catch {
    throw new InvalidImageError('Foto tidak dapat diproses. Pastikan file adalah gambar JPG/PNG/WEBP yang valid')
  }
}

async function prepareValidatedPhotos(
  files: ParsedUploadedFile[]
): Promise<{ originalname: string; buffer: Buffer; mime: 'image/jpeg' }[]> {
  const prepared: { originalname: string; buffer: Buffer; mime: 'image/jpeg' }[] = []
  for (const file of files) {
    if (file.buffer.length === 0) {
      throw new InvalidImageError('File foto kosong tidak diizinkan')
    }
    if (file.buffer.length > MAX_FILE_BYTES) {
      throw new MultipartPayloadError('too_large')
    }
    const sanitized = await sanitizeAndCompressImage(file.buffer)
    prepared.push({
      originalname: file.originalname,
      buffer: sanitized.buffer,
      mime: sanitized.mime,
    })
  }
  return prepared
}

async function deletePhotoFromDrive(fileId: string, adminUsername: string) {
  if (!fileId) return
  try {
    await deleteFileFromDriveWithAdmin(fileId, adminUsername)
  } catch (err) {
    console.error(
      '[EMR Upload] gagal menghapus foto dari Drive:',
      err instanceof Error ? err.message : 'unknown error'
    )
  }
}

async function uploadPreparedPhotosWithRollback(
  preparedPhotos: { originalname: string; buffer: Buffer; mime: 'image/jpeg' }[],
  patientId: number,
  visitId: number,
  adminUsername: string
) {
  if (preparedPhotos.length === 0) return []

  const uploadedDriveFileIds: string[] = []
  const createdPhotoIds: number[] = []
  const folderId = await getOrCreateEmrFolderWithAdmin(patientId, visitId, adminUsername)

  try {
    const uploadedPhotos = []
    for (const file of preparedPhotos) {
      const fileName = `${randomUUID()}.jpg`
      const { fileId, webViewLink } = await uploadFileToDriveWithAdmin(
        file.buffer,
        fileName,
        file.mime,
        folderId,
        adminUsername
      )
      uploadedDriveFileIds.push(fileId)

      const photo = await prisma.medicalPhoto.create({
        data: {
          visitId,
          fileId,
          fileUrl: webViewLink,
          fileName: file.originalname,
        },
      })
      createdPhotoIds.push(photo.id)
      uploadedPhotos.push(photo)
    }
    return uploadedPhotos
  } catch (err) {
    // Roll back partially uploaded Drive files and DB photo rows from this request.
    if (createdPhotoIds.length > 0) {
      await prisma.medicalPhoto
        .deleteMany({ where: { id: { in: createdPhotoIds } } })
        .catch(() => undefined)
    }
    for (const fileId of uploadedDriveFileIds) {
      await deletePhotoFromDrive(fileId, adminUsername)
    }
    throw err
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const authResult = await verifyAdminToken(req)
  if (!authResult.valid) {
    return NextResponse.json(
      { success: false, error: authResult.error },
      { status: authResult.status || 401, headers: NO_STORE_HEADERS }
    )
  }
  const adminUsername = authResult.username || 'unknown'

  const patientId = parsePositiveIntParam(params.id)
  if (!patientId) {
    return NextResponse.json(
      { success: false, error: 'Invalid patient ID' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  let fields: Record<string, string>
  let files: ParsedUploadedFile[]
  try {
    const parsed = await parseMultipartForm(req)
    fields = parsed.fields
    files = parsed.files
  } catch (err) {
    if (err instanceof MultipartPayloadError && err.kind === 'too_large') {
      return NextResponse.json(
        { success: false, error: 'Ukuran unggahan melebihi batas (maks. 10MB/foto, total 25MB)' },
        { status: 413, headers: NO_STORE_HEADERS }
      )
    }
    if (err instanceof MultipartPayloadError && err.kind === 'too_many_files') {
      return NextResponse.json(
        { success: false, error: `Jumlah foto melebihi batas maksimal (${MAX_FILES} foto)` },
        { status: 400, headers: NO_STORE_HEADERS }
      )
    }
    console.error(
      '[EMR Upload] gagal membaca form:',
      err instanceof Error ? err.message : 'unknown error'
    )
    return NextResponse.json(
      { success: false, error: 'Failed to parse form data' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const parsedFields = emrSchema.safeParse(fields)
  if (!parsedFields.success) {
    return NextResponse.json(
      { success: false, error: parsedFields.error.errors[0].message },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }
  const validated = parsedFields.data

  // Validate and re-encode ALL photos BEFORE mutating the database.
  let preparedPhotos: { originalname: string; buffer: Buffer; mime: 'image/jpeg' }[]
  try {
    preparedPhotos = await prepareValidatedPhotos(files)
  } catch (err) {
    if (err instanceof MultipartPayloadError && err.kind === 'too_large') {
      return NextResponse.json(
        { success: false, error: 'Ukuran foto melebihi 10MB' },
        { status: 413, headers: NO_STORE_HEADERS }
      )
    }
    if (err instanceof InvalidImageError) {
      return NextResponse.json(
        { success: false, error: err.message },
        { status: 400, headers: NO_STORE_HEADERS }
      )
    }
    return NextResponse.json(
      { success: false, error: 'Foto tidak valid' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const patient = await prisma.patient.findUnique({ where: { id: patientId } })
  if (!patient) {
    return NextResponse.json(
      { success: false, error: 'Patient not found' },
      { status: 404, headers: NO_STORE_HEADERS }
    )
  }

  const queue = await prisma.queue.findFirst({
    where: { id: validated.queueId, patientId },
  })
  if (!queue) {
    return NextResponse.json(
      { success: false, error: 'Queue not found for this patient' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  let visit = await prisma.medicalVisit.findUnique({
    where: { queueId: validated.queueId },
  })
  const isUpdate = Boolean(visit)

  if (visit) {
    visit = await prisma.medicalVisit.update({
      where: { id: visit.id },
      data: {
        keluhanUtama: validated.keluhanUtama,
        diagnosa: validated.diagnosa,
        tindakan: validated.tindakan,
        resepObat: validated.resepObat,
        catatanTambahan: validated.catatanTambahan,
        dokterPenanggungJawab: validated.dokterPenanggungJawab,
        followUpDate: validated.followUpDate,
        followUpTime: validated.followUpTime,
      },
    })
  } else {
    visit = await prisma.medicalVisit.create({
      data: {
        patientId,
        queueId: validated.queueId,
        keluhanUtama: validated.keluhanUtama,
        diagnosa: validated.diagnosa,
        tindakan: validated.tindakan,
        resepObat: validated.resepObat,
        catatanTambahan: validated.catatanTambahan,
        dokterPenanggungJawab: validated.dokterPenanggungJawab,
        followUpDate: validated.followUpDate,
        followUpTime: validated.followUpTime,
      },
    })
  }

  await addAuditLog(
    adminUsername,
    isUpdate ? 'UPDATE_EMR' : 'CREATE_EMR',
    'medical_visit',
    visit.id.toString(),
    { patientId, queueId: validated.queueId, diagnosa: validated.diagnosa, tindakan: validated.tindakan },
    getClientIp(req)
  )

  try {
    const uploadedPhotos = await uploadPreparedPhotosWithRollback(
      preparedPhotos,
      patientId,
      visit.id,
      adminUsername
    )

    return NextResponse.json(
      {
        success: true,
        visit_id: visit.id,
        uploaded_photos_count: uploadedPhotos.length,
      },
      { status: 201, headers: NO_STORE_HEADERS }
    )
  } catch (err) {
    console.error(
      '[EMR Upload] gagal mengunggah foto:',
      err instanceof Error ? err.message : 'unknown error'
    )
    return NextResponse.json(
      {
        success: false,
        visit_id: visit.id,
        error: 'Rekam medis tersimpan, namun unggah foto ke Google Drive gagal. Silakan unggah ulang foto.',
      },
      { status: 502, headers: NO_STORE_HEADERS }
    )
  }
}

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const authResult = await verifyAdminToken(req)
  if (!authResult.valid) {
    return NextResponse.json(
      { success: false, error: authResult.error },
      { status: authResult.status || 401, headers: NO_STORE_HEADERS }
    )
  }

  const patientId = parsePositiveIntParam(params.id)
  if (!patientId) {
    return NextResponse.json(
      { success: false, error: 'Invalid patient ID' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const url = new URL(req.url)
  const visitIdParam = url.searchParams.get('visitId')

  try {
    let visits
    if (visitIdParam) {
      const visitId = parsePositiveIntParam(visitIdParam)
      if (!visitId) {
        return NextResponse.json(
          { success: false, error: 'Invalid visitId' },
          { status: 400, headers: NO_STORE_HEADERS }
        )
      }
      visits = await prisma.medicalVisit.findMany({
        where: { id: visitId, patientId },
        include: {
          photos: { orderBy: { uploadedAt: 'asc' } },
          queue: { select: { queueNumber: true, date: true } },
        },
      })
    } else {
      visits = await prisma.medicalVisit.findMany({
        where: { patientId },
        include: {
          photos: { orderBy: { uploadedAt: 'asc' } },
          queue: { select: { queueNumber: true, date: true } },
        },
        orderBy: { createdAt: 'desc' },
      })
    }

    const formattedVisits = visits.map((visit) => ({
      id: visit.id,
      queueId: visit.queueId,
      queueNumber: visit.queue?.queueNumber ?? null,
      queueDate: visit.queue?.date ?? null,
      keluhanUtama: visit.keluhanUtama,
      diagnosa: visit.diagnosa,
      tindakan: visit.tindakan,
      resepObat: visit.resepObat,
      catatanTambahan: visit.catatanTambahan,
      dokterPenanggungJawab: visit.dokterPenanggungJawab,
      followUpDate: visit.followUpDate,
      followUpTime: visit.followUpTime,
      createdAt: visit.createdAt,
      updatedAt: visit.updatedAt,
      photos: visit.photos.map((photo) => ({
        id: photo.id,
        fileId: photo.fileId,
        fileName: photo.fileName,
        uploadedAt: photo.uploadedAt,
        // Guard against null fileId (e.g. demo/seed assets) so URL never becomes /api/drive/image/null.
        url: photo.fileId ? `/api/drive/image/${photo.fileId}` : photo.fileUrl,
      })),
    }))

    return NextResponse.json(
      { success: true, data: formattedVisits },
      { headers: NO_STORE_HEADERS }
    )
  } catch (error) {
    console.error(
      '[GET /api/patient/:id/emr] gagal memuat rekam medis:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }
}

const updateEmrSchema = emrSchema.extend({
  deletePhotoIds: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .refine(
      (value) => !value || value.split(',').every((id) => /^\d{1,10}$/.test(id.trim())),
      'ID foto tidak valid'
    ),
})

export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const authResult = await verifyAdminToken(req)
  if (!authResult.valid) {
    return NextResponse.json(
      { success: false, error: authResult.error },
      { status: authResult.status || 401, headers: NO_STORE_HEADERS }
    )
  }
  const adminUsername = authResult.username || 'unknown'

  const patientId = parsePositiveIntParam(params.id)
  if (!patientId) {
    return NextResponse.json(
      { success: false, error: 'Invalid patient ID' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const url = new URL(req.url)
  const visitIdParam = url.searchParams.get('visitId')
  if (!visitIdParam) {
    return NextResponse.json(
      { success: false, error: 'Missing visitId query parameter' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }
  const visitId = parsePositiveIntParam(visitIdParam)
  if (!visitId) {
    return NextResponse.json(
      { success: false, error: 'Invalid visitId' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  let fields: Record<string, string>
  let files: ParsedUploadedFile[]
  try {
    const parsed = await parseMultipartForm(req)
    fields = parsed.fields
    files = parsed.files
  } catch (err) {
    if (err instanceof MultipartPayloadError && err.kind === 'too_large') {
      return NextResponse.json(
        { success: false, error: 'Ukuran unggahan melebihi batas (maks. 10MB/foto, total 25MB)' },
        { status: 413, headers: NO_STORE_HEADERS }
      )
    }
    if (err instanceof MultipartPayloadError && err.kind === 'too_many_files') {
      return NextResponse.json(
        { success: false, error: `Jumlah foto melebihi batas maksimal (${MAX_FILES} foto)` },
        { status: 400, headers: NO_STORE_HEADERS }
      )
    }
    console.error(
      '[EMR Upload] gagal membaca form:',
      err instanceof Error ? err.message : 'unknown error'
    )
    return NextResponse.json(
      { success: false, error: 'Failed to parse form data' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const parsedFields = updateEmrSchema.safeParse(fields)
  if (!parsedFields.success) {
    return NextResponse.json(
      { success: false, error: parsedFields.error.errors[0].message },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }
  const validated = parsedFields.data

  let preparedPhotos: { originalname: string; buffer: Buffer; mime: 'image/jpeg' }[]
  try {
    preparedPhotos = await prepareValidatedPhotos(files)
  } catch (err) {
    if (err instanceof MultipartPayloadError && err.kind === 'too_large') {
      return NextResponse.json(
        { success: false, error: 'Ukuran foto melebihi 10MB' },
        { status: 413, headers: NO_STORE_HEADERS }
      )
    }
    if (err instanceof InvalidImageError) {
      return NextResponse.json(
        { success: false, error: err.message },
        { status: 400, headers: NO_STORE_HEADERS }
      )
    }
    return NextResponse.json(
      { success: false, error: 'Foto tidak valid' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const existingVisit = await prisma.medicalVisit.findFirst({
    where: { id: visitId, patientId },
    include: { photos: true },
  })
  if (!existingVisit) {
    return NextResponse.json(
      { success: false, error: 'Visit not found or not owned by patient' },
      { status: 404, headers: NO_STORE_HEADERS }
    )
  }

  const queue = await prisma.queue.findFirst({
    where: { id: validated.queueId, patientId },
  })
  if (!queue) {
    return NextResponse.json(
      { success: false, error: 'Queue not found for this patient' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  if (validated.queueId !== existingVisit.queueId) {
    const queueAlreadyUsed = await prisma.medicalVisit.findUnique({
      where: { queueId: validated.queueId },
    })
    if (queueAlreadyUsed) {
      return NextResponse.json(
        { success: false, error: 'Referensi antrean sudah dipakai oleh rekam medis lain' },
        { status: 409, headers: NO_STORE_HEADERS }
      )
    }
  }

  const updatedVisit = await prisma.medicalVisit.update({
    where: { id: visitId },
    data: {
      queueId: validated.queueId,
      keluhanUtama: validated.keluhanUtama,
      diagnosa: validated.diagnosa,
      tindakan: validated.tindakan,
      resepObat: validated.resepObat,
      catatanTambahan: validated.catatanTambahan,
      dokterPenanggungJawab: validated.dokterPenanggungJawab,
      followUpDate: validated.followUpDate,
      followUpTime: validated.followUpTime,
    },
  })

  await addAuditLog(
    adminUsername,
    'UPDATE_EMR',
    'medical_visit',
    visitId.toString(),
    { changes: validated, deletedPhotos: validated.deletePhotoIds },
    getClientIp(req)
  )

  if (validated.deletePhotoIds) {
    const idsToDelete = validated.deletePhotoIds
      .split(',')
      .map((id: string) => parsePositiveIntParam(id.trim()))
      .filter((id): id is number => id !== null)
    for (const id of idsToDelete) {
      const photo = existingVisit.photos.find((p) => p.id === id)
      if (photo) {
        if (photo.fileId) {
          await deletePhotoFromDrive(photo.fileId, adminUsername)
        }
        await prisma.medicalPhoto.delete({ where: { id: photo.id } })
      }
    }
  }

  try {
    await uploadPreparedPhotosWithRollback(
      preparedPhotos,
      patientId,
      updatedVisit.id,
      adminUsername
    )
  } catch (err) {
    console.error(
      '[EMR Upload] gagal mengunggah foto:',
      err instanceof Error ? err.message : 'unknown error'
    )
    return NextResponse.json(
      {
        success: false,
        error: 'Rekam medis diperbarui, namun unggah foto baru ke Google Drive gagal. Silakan coba lagi.',
      },
      { status: 502, headers: NO_STORE_HEADERS }
    )
  }

  return NextResponse.json(
    {
      success: true,
      message: 'EMR berhasil diupdate',
      data: {
        id: updatedVisit.id,
        updatedAt: updatedVisit.updatedAt,
      },
    },
    { headers: NO_STORE_HEADERS }
  )
}
