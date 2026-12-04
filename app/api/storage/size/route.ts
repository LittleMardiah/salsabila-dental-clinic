export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { verifyAdminToken } from '@/lib/ServerAuth'

const BUCKET_NAME = 'emr-photos'
const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' }

function getSupabaseAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !key) return null
  return createClient(url, key, { auth: { persistSession: false } })
}

export async function GET(req: Request) {
  const auth = await verifyAdminToken(req)
  if (!auth.valid) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: auth.status || 401, headers: NO_STORE_HEADERS }
    )
  }

  const supabase = getSupabaseAdminClient()
  if (!supabase) {
    return NextResponse.json(
      { error: 'Storage service not configured' },
      { status: 503, headers: NO_STORE_HEADERS }
    )
  }

  try {
    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .list('', { limit: 1000 })

    if (error) throw error

    const totalSize = (data || []).reduce((acc, file) => acc + (file.metadata?.size || 0), 0)
    const totalSizeMB = totalSize / (1024 * 1024)

    return NextResponse.json(
      { sizeMB: totalSizeMB, fileCount: (data || []).length },
      { headers: NO_STORE_HEADERS }
    )
  } catch (error) {
    console.error(
      '[Storage Size] Error:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }
}
