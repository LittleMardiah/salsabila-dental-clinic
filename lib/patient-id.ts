import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'

type DbClient = Prisma.TransactionClient | typeof prisma

/**
 * No. RM format shared by the Admin desk and the patient PWA: RM-YYYY-XXXX.
 * Generated at registration, at Admin walk-in registration, and by the demo seed.
 */
export function noRmPrefix(value: Date = new Date()): string {
  const year = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
  }).format(value)
  return `RM-${year}-`
}

export async function generateNoRm(db: DbClient = prisma): Promise<string> {
  const prefix = noRmPrefix()

  // Acquire transaction-scoped advisory lock when running inside a transaction
  // so concurrent registrations/walk-ins never collide on the same No. RM.
  if (db !== prisma && '$executeRaw' in db) {
    await db.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`salsa_norm:${prefix}`}))`
  }

  const existing = await db.patient.findMany({
    where: { noRm: { startsWith: prefix } },
    select: { noRm: true },
    orderBy: { id: 'desc' },
    take: 200,
  })

  let maxSequence = 0
  for (const row of existing) {
    if (!row.noRm) continue
    const num = Number.parseInt(row.noRm.slice(prefix.length), 10)
    if (Number.isFinite(num) && num > maxSequence) {
      maxSequence = num
    }
  }

  for (let sequence = maxSequence + 1; sequence <= maxSequence + 100; sequence += 1) {
    const candidate = `${prefix}${String(sequence).padStart(4, '0')}`
    const taken = await db.patient.findUnique({
      where: { noRm: candidate },
      select: { id: true },
    })
    if (!taken) return candidate
  }

  return `${prefix}${Date.now().toString().slice(-4)}`
}

export function displayNoRm(noRm: string | null | undefined): string {
  return noRm || 'RM belum diterbitkan'
}
