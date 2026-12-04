export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { timingSafeEqual } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { verifyAdminToken } from '@/lib/ServerAuth'

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' }

function safeEqual(value: string, expected: string): boolean {
  const left = Buffer.from(value, 'utf8')
  const right = Buffer.from(expected, 'utf8')
  if (left.length !== right.length) return false
  return timingSafeEqual(left, right)
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdminToken(req)
  if (!auth.valid) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: auth.status || 401, headers: NO_STORE_HEADERS }
    )
  }

  const expectedToken = process.env.BACKUP_TRIGGER_TOKEN?.trim()
  if (!expectedToken) {
    console.error('[POST /api/backup/trigger] BACKUP_TRIGGER_TOKEN belum dikonfigurasi')
    return NextResponse.json(
      { error: 'Backup trigger not configured' },
      { status: 503, headers: NO_STORE_HEADERS }
    )
  }

  const backupToken = req.headers.get('x-backup-token')?.trim() || ''
  if (!backupToken || !safeEqual(backupToken, expectedToken)) {
    return NextResponse.json(
      { error: 'Invalid backup token' },
      { status: 403, headers: NO_STORE_HEADERS }
    )
  }

  const ghPat = process.env.GH_PAT?.trim()
  const repo = process.env.GITHUB_REPOSITORY?.trim()
  if (!ghPat || !repo || !repo.includes('/')) {
    console.error('[POST /api/backup/trigger] Missing GitHub configuration')
    return NextResponse.json(
      { error: 'Missing GitHub configuration' },
      { status: 503, headers: NO_STORE_HEADERS }
    )
  }

  const [owner, repoName] = repo.split('/')
  const workflowId = 'backup-supabase.yml'

  try {
    const response = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/actions/workflows/${workflowId}/dispatches`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${ghPat}`,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ref: 'main' }),
        signal: AbortSignal.timeout(15_000),
      }
    )

    if (!response.ok) {
      console.error('[POST /api/backup/trigger] GitHub API error:', response.status)
      return NextResponse.json(
        { error: 'Failed to trigger backup workflow' },
        { status: 502, headers: NO_STORE_HEADERS }
      )
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Backup workflow triggered successfully',
      },
      { headers: NO_STORE_HEADERS }
    )
  } catch (error) {
    console.error(
      '[POST /api/backup/trigger] Error:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return NextResponse.json(
      { error: 'Failed to reach GitHub workflow service' },
      { status: 502, headers: NO_STORE_HEADERS }
    )
  }
}
