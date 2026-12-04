import { mkdir, readFile, writeFile } from 'fs/promises'
import path from 'path'
import { createClient } from '@supabase/supabase-js'
import { v4 as uuidv4 } from 'uuid'
import { prisma } from '@/lib/prisma'
import {
  getDriveClientForAdmin,
  getOrCreateFinanceFolderWithAdmin,
  uploadFileToDriveWithAdmin,
} from '@/lib/googleDrive'
import { safeImageMimeType } from '@/lib/secure-image'

const SUPABASE_RECEIPT_BUCKET = 'finance-receipts'
const DRIVE_FILE_ID_PATTERN = /^[A-Za-z0-9_-]{10,200}$/
const SUPABASE_PATH_PATTERN = /^tx-[1-9]\d{0,9}\/[a-f0-9-]{36}\.jpg$/
const LOCAL_PRIVATE_FILE_PATTERN = /^[a-f0-9-]{36}\.jpg$/

export class PrivateReceiptStorageError extends Error {
  constructor(
    public readonly status: 502 | 503,
    message: string
  ) {
    super(message)
  }
}

/**
 * Returns the authenticated admin-only proxy URL for a transaction receipt,
 * never exposing internal storage locators (gdrive/supabase/local-private) or paths.
 */
export function toAdminReceiptProxyUrl(
  transactionId: number,
  receiptRef: string | null | undefined
): string | null {
  if (!receiptRef) return null
  return `/api/finance/transactions/${transactionId}/receipt`
}

function getSupabaseAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !key) return null
  return createClient(url, key, { auth: { persistSession: false } })
}

async function ensurePrivateSupabaseBucket(
  supabase: NonNullable<ReturnType<typeof getSupabaseAdminClient>>
) {
  const { data: buckets, error: listError } = await supabase.storage.listBuckets()
  if (listError) throw new Error(listError.message)
  const existing = buckets?.find((bucket) => bucket.name === SUPABASE_RECEIPT_BUCKET)
  if (existing) return
  const { error: createError } = await supabase.storage.createBucket(SUPABASE_RECEIPT_BUCKET, {
    public: false,
    allowedMimeTypes: ['image/jpeg'],
    fileSizeLimit: 5 * 1024 * 1024,
  })
  if (createError && !createError.message.toLowerCase().includes('already exists')) {
    throw new Error(createError.message)
  }
}

/**
 * Stores a re-encoded JPEG transfer receipt in private storage (never under public/):
 * 1. Google Drive (Admin OAuth) when connected
 * 2. Supabase Storage private bucket (`finance-receipts`) when configured
 * 3. Local private directory outside `public/` ONLY in non-production, non-Vercel dev
 */
export async function storeFinanceReceipt(
  jpegBuffer: Buffer,
  transactionId: number,
  adminUsername: string
): Promise<string> {
  const fileName = `${uuidv4()}.jpg`

  // 1. Primary: Admin's connected Google Drive (private, never shared publicly)
  const pref = await prisma.adminPreference.findUnique({
    where: { adminId: adminUsername },
    select: { googleAccessToken: true, googleRefreshToken: true },
  })

  if (pref?.googleAccessToken && pref?.googleRefreshToken) {
    try {
      const folderId = await getOrCreateFinanceFolderWithAdmin(adminUsername)
      const { fileId } = await uploadFileToDriveWithAdmin(
        jpegBuffer,
        fileName,
        'image/jpeg',
        folderId,
        adminUsername
      )
      if (fileId && DRIVE_FILE_ID_PATTERN.test(fileId)) {
        return `gdrive:${fileId}`
      }
    } catch (error) {
      console.error(
        '[finance-receipt] gagal mengunggah ke Google Drive, mencoba fallback privat:',
        error instanceof Error ? error.message : 'unknown error'
      )
    }
  }

  // 2. Secondary: Supabase private bucket
  const supabase = getSupabaseAdminClient()
  if (supabase) {
    try {
      await ensurePrivateSupabaseBucket(supabase)
      const objectPath = `tx-${transactionId}/${fileName}`
      const { error } = await supabase.storage
        .from(SUPABASE_RECEIPT_BUCKET)
        .upload(objectPath, jpegBuffer, {
          contentType: 'image/jpeg',
          upsert: false,
        })
      if (error) throw new Error(error.message)
      return `supabase:${objectPath}`
    } catch (error) {
      console.error(
        '[finance-receipt] gagal mengunggah ke Supabase private storage:',
        error instanceof Error ? error.message : 'unknown error'
      )
      throw new PrivateReceiptStorageError(
        502,
        'Gagal menyimpan bukti transfer ke penyimpanan privat. Silakan coba lagi.'
      )
    }
  }

  // 3. Local dev fallback ONLY (outside public/ so never served statically without auth).
  if (process.env.NODE_ENV !== 'production' && process.env.VERCEL !== '1') {
    const privateDir = path.resolve(process.cwd(), '.private-storage', 'finance')
    await mkdir(privateDir, { recursive: true, mode: 0o700 })
    const filePath = path.resolve(privateDir, fileName)
    if (!filePath.startsWith(`${privateDir}${path.sep}`)) {
      throw new PrivateReceiptStorageError(502, 'Gagal menyimpan bukti transfer')
    }
    await writeFile(filePath, jpegBuffer, { mode: 0o600 })
    return `local-private:${fileName}`
  }

  throw new PrivateReceiptStorageError(
    503,
    'Penyimpanan privat bukti transfer belum dikonfigurasi. Hubungkan Google Drive di Pengaturan atau konfigurasi Supabase Storage.'
  )
}

async function resolveDriveAdminUsername(preferredAdmin: string): Promise<string | null> {
  const preferred = await prisma.adminPreference.findUnique({
    where: { adminId: preferredAdmin },
    select: { adminId: true, googleRefreshToken: true },
  })
  if (preferred?.googleRefreshToken) return preferred.adminId

  const fallback = await prisma.adminPreference.findFirst({
    where: { googleRefreshToken: { not: null } },
    orderBy: { updatedAt: 'desc' },
    select: { adminId: true },
  })
  return fallback?.adminId ?? null
}

export async function readFinanceReceipt(
  receiptRef: string,
  adminUsername: string
): Promise<{ body: unknown; contentType: string } | null> {
  if (receiptRef.startsWith('gdrive:')) {
    const fileId = receiptRef.slice('gdrive:'.length)
    if (!DRIVE_FILE_ID_PATTERN.test(fileId)) return null

    const driveAdmin = await resolveDriveAdminUsername(adminUsername)
    if (!driveAdmin) {
      throw new PrivateReceiptStorageError(
        503,
        'Google Drive belum terhubung untuk memuat bukti transfer'
      )
    }

    const drive = await getDriveClientForAdmin(driveAdmin)
    const response = await drive.files.get(
      { fileId, alt: 'media' },
      { responseType: 'stream' }
    )
    const contentType = safeImageMimeType(response.headers?.['content-type'])
    if (!contentType) {
      const stream = response.data as { destroy?: () => void } | undefined
      stream?.destroy?.()
      throw new PrivateReceiptStorageError(502, 'Tipe konten bukti transfer tidak valid')
    }
    return { body: response.data, contentType }
  }

  if (receiptRef.startsWith('supabase:')) {
    const objectPath = receiptRef.slice('supabase:'.length)
    if (!SUPABASE_PATH_PATTERN.test(objectPath)) return null

    const supabase = getSupabaseAdminClient()
    if (!supabase) {
      throw new PrivateReceiptStorageError(
        503,
        'Penyimpanan Supabase tidak terkonfigurasi untuk memuat bukti transfer'
      )
    }

    const { data, error } = await supabase.storage
      .from(SUPABASE_RECEIPT_BUCKET)
      .download(objectPath)
    if (error || !data) return null
    const contentType = safeImageMimeType(data.type || 'image/jpeg') || 'image/jpeg'
    const arrayBuffer = await data.arrayBuffer()
    return { body: Buffer.from(arrayBuffer), contentType }
  }

  if (receiptRef.startsWith('local-private:')) {
    const fileName = receiptRef.slice('local-private:'.length)
    if (!LOCAL_PRIVATE_FILE_PATTERN.test(fileName)) return null
    const privateDir = path.resolve(process.cwd(), '.private-storage', 'finance')
    const filePath = path.resolve(privateDir, fileName)
    if (!filePath.startsWith(`${privateDir}${path.sep}`)) return null
    try {
      const data = await readFile(filePath)
      return { body: data, contentType: 'image/jpeg' }
    } catch {
      return null
    }
  }

  return null
}
