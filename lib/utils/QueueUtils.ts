import crypto from 'crypto'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'

type DbClient = Prisma.TransactionClient | typeof prisma

const PATIENT_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789' // tanpa I, O
const PATIENT_CODE_LENGTH = 6
const MAX_CODE_ATTEMPTS = 25

/**
 * Acquires a PostgreSQL transaction-scoped advisory lock for a clinic day so
 * concurrent queue creations compute strictly sequential `queueNumber` values
 * without racing on `@@unique([date, queueNumber])`.
 */
export async function acquireDailyQueueLock(
  tx: Prisma.TransactionClient,
  date: Date
): Promise<void> {
  const lockKey = `salsa_queue_day:${date.toISOString().slice(0, 10)}`
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`
}

/**
 * Menghasilkan nomor antrian berikutnya untuk tanggal klinik tertentu.
 */
export async function generateQueueNumber(date: Date, db: DbClient = prisma): Promise<number> {
  const lastQueue = await db.queue.findFirst({
    where: { date },
    orderBy: { queueNumber: 'desc' },
    select: { queueNumber: true },
  })
  return lastQueue ? lastQueue.queueNumber + 1 : 1
}

/**
 * Menghasilkan kode 6 karakter alfanumerik kriptografis (crypto.randomInt)
 * yang unik dengan batas percobaan maksimum.
 */
export async function generatePatientCode(db: DbClient = prisma): Promise<string> {
  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt += 1) {
    let code = ''
    for (let i = 0; i < PATIENT_CODE_LENGTH; i += 1) {
      code += PATIENT_CODE_ALPHABET.charAt(crypto.randomInt(0, PATIENT_CODE_ALPHABET.length))
    }
    const existing = await db.queue.findUnique({
      where: { patientCode: code },
      select: { id: true },
    })
    if (!existing) {
      return code
    }
  }
  throw new Error('Gagal menghasilkan kode antrean unik')
}
