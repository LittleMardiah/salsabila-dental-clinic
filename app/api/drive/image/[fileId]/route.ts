// Endpoint proxy untuk menampilkan gambar dari Google Drive tanpa CORS
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { verifyAdminToken } from '@/lib/ServerAuth'
import { getDriveClientForAdmin } from '@/lib/googleDrive'
import {
  detectImageMimeFromMagicBytes,
  safeImageMimeType,
  secureImageHeaders,
} from '@/lib/secure-image'

const MAX_PROXY_IMAGE_BYTES = 20 * 1024 * 1024 // 20 MB ceiling

export async function GET(
  req: NextRequest,
  { params }: { params: { fileId: string } }
) {
  try {
    // Verifikasi admin
    const auth = await verifyAdminToken(req)
    if (!auth.valid) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: auth.status || 401 })
    }

    const adminUsername = auth.username || 'unknown'
    const { fileId } = await params

    if (!fileId || !/^[A-Za-z0-9_-]{10,200}$/.test(fileId)) {
      return NextResponse.json({ error: 'File ID tidak valid' }, { status: 400 })
    }

    // Dapatkan drive client untuk admin (auto-refresh & fallback ke token klinik)
    const drive = await getDriveClientForAdmin(adminUsername)

    // Download file sebagai arraybuffer agar tidak bermasalah dengan Node stream di App Router
    const response = await drive.files.get(
      { fileId, alt: 'media' },
      { responseType: 'arraybuffer', maxContentLength: MAX_PROXY_IMAGE_BYTES }
    )

    const bytes = new Uint8Array(response.data as ArrayBuffer)
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_PROXY_IMAGE_BYTES) {
      console.error('[Drive Image Proxy] ukuran file gambar tidak valid:', bytes.byteLength)
      return NextResponse.json({ error: 'Gagal memuat gambar' }, { status: 502 })
    }

    // Prioritaskan deteksi magic bytes asli agar tidak gagal saat Drive mengirim application/octet-stream
    const contentType =
      detectImageMimeFromMagicBytes(bytes) ||
      safeImageMimeType(response.headers?.['content-type'])

    if (!contentType) {
      console.error('[Drive Image Proxy] upstream mengembalikan tipe konten yang tidak diizinkan')
      return NextResponse.json({ error: 'Gagal memuat gambar' }, { status: 502 })
    }

    return new NextResponse(Buffer.from(bytes), {
      headers: secureImageHeaders(contentType),
    })
  } catch (error) {
    // Never echo upstream/OAuth messages to the client.
    const message = error instanceof Error ? error.message : 'unknown error'
    console.error('[Drive Image Proxy] Error:', message)
    return NextResponse.json({ error: 'Gagal memuat gambar' }, { status: 502 })
  }
}