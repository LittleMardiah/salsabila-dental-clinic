import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'

export type NonceConsumeResult = 'consumed' | 'replayed' | 'error'

/**
 * Records a Google OAuth `state.nonce` in PostgreSQL on first use.
 * Because `nonce` is the primary key, a replayed or concurrent callback
 * atomically fails with P2002 and is rejected before touching Google's token endpoint.
 */
export async function consumeOAuthStateNonce(
  nonce: string,
  expiresAtMs: number
): Promise<NonceConsumeResult> {
  const now = new Date()
  const expiresAt = new Date(Math.max(expiresAtMs, now.getTime() + 60_000))

  try {
    await prisma.oAuthStateNonce.create({
      data: {
        nonce,
        expiresAt,
      },
    })

    // Opportunistic cleanup of expired nonces.
    if (Math.random() < 0.1) {
      await prisma.oAuthStateNonce
        .deleteMany({ where: { expiresAt: { lt: now } } })
        .catch(() => undefined)
    }

    return 'consumed'
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return 'replayed'
    }
    console.error(
      '[oauth-state-store] gagal mencatat nonce OAuth:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return 'error'
  }
}
