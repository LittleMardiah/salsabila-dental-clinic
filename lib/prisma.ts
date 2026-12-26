// lib/prisma.ts
import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

/**
 * Ensures Vercel serverless functions connect to Supabase through Transaction
 * Mode Pooler (port 6543 + pgbouncer=true + connection_limit=1) rather than
 * Session Mode (port 5432, hard-capped at 15 total clients across all lambdas
 * which triggers FATAL: EMAXCONNSESSION).
 */
function resolveServerlessDatabaseUrl(rawUrl: string | undefined): string | undefined {
  if (!rawUrl) return undefined
  try {
    const parsed = new URL(rawUrl)
    if (parsed.hostname.endsWith('.pooler.supabase.com')) {
      if (!parsed.port || parsed.port === '5432') {
        parsed.port = '6543'
      }
      if (!parsed.searchParams.has('pgbouncer')) {
        parsed.searchParams.set('pgbouncer', 'true')
      }
      if (!parsed.searchParams.has('connection_limit')) {
        parsed.searchParams.set('connection_limit', '3')
      }
      if (!parsed.searchParams.has('pool_timeout')) {
        parsed.searchParams.set('pool_timeout', '20')
      }
      return parsed.toString()
    }
  } catch {
    // Fall back to original URL if non-standard format
  }
  return rawUrl
}

const resolvedUrl = resolveServerlessDatabaseUrl(process.env.DATABASE_URL)

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient(
    resolvedUrl
      ? {
          datasources: {
            db: { url: resolvedUrl },
          },
        }
      : undefined
  )

globalForPrisma.prisma = prisma