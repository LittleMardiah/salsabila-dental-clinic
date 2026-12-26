import { prisma } from '@/lib/prisma'

/**
 * Ensures an AdminPreference row exists for `username` and returns its current
 * server-side `sessionVersion` for embedding into a freshly issued admin JWT.
 */
export async function getOrInitAdminSessionVersion(username: string): Promise<number> {
  const pref = await prisma.adminPreference.upsert({
    where: { adminId: username },
    update: {},
    create: {
      adminId: username,
      hiddenMenus: [],
      sessionVersion: 0,
    },
    select: { sessionVersion: true },
  })
  return pref.sessionVersion
}

export type AdminSessionCheckResult = 'valid' | 'revoked' | 'unavailable'

/**
 * Checks whether the JWT's `sessionVersion` still matches the active database
 * version while distinguishing genuine revocations (`revoked`) from transient
 * database/pooler outages (`unavailable`). Callers MUST still fail closed on
 * `unavailable` (HTTP 503), without falsely issuing a 401 logout.
 */
export async function checkAdminSessionVersion(
  username: string,
  tokenSessionVersion: number
): Promise<AdminSessionCheckResult> {
  const queryOnce = async () =>
    prisma.adminPreference.findUnique({
      where: { adminId: username },
      select: { sessionVersion: true },
    })

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const pref = await queryOnce()
      return pref && pref.sessionVersion === tokenSessionVersion ? 'valid' : 'revoked'
    } catch (error) {
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 150))
        continue
      }
      console.error(
        '[admin-session] gagal memeriksa versi sesi admin (database sementara tidak terjangkau):',
        error instanceof Error ? error.message : 'unknown error'
      )
      return 'unavailable'
    }
  }

  return 'unavailable'
}

/**
 * Verifies that the JWT's `sessionVersion` still matches the active database
 * version. Fails closed on missing records or database errors so revoked admin
 * cookies cannot keep accessing clinical/financial APIs.
 */
export async function isAdminSessionVersionValid(
  username: string,
  tokenSessionVersion: number
): Promise<boolean> {
  const result = await checkAdminSessionVersion(username, tokenSessionVersion)
  return result === 'valid'
}

/**
 * Revokes issued admin JWTs by atomically incrementing `sessionVersion`.
 * When `expectedVersion` is supplied (standard logout), only a matching active
 * token can bump the counter — preventing a previously revoked token from
 * force-logging out a newer legitimate admin session.
 */
export async function revokeAdminSessions(
  username: string,
  expectedVersion?: number
): Promise<void> {
  try {
    if (typeof expectedVersion === 'number') {
      await prisma.adminPreference.updateMany({
        where: {
          adminId: username,
          sessionVersion: expectedVersion,
        },
        data: {
          sessionVersion: { increment: 1 },
        },
      })
      return
    }

    await prisma.adminPreference.upsert({
      where: { adminId: username },
      update: { sessionVersion: { increment: 1 } },
      create: {
        adminId: username,
        hiddenMenus: [],
        sessionVersion: 1,
      },
    })
  } catch (error) {
    console.error(
      '[admin-session] gagal mencabut sesi admin:',
      error instanceof Error ? error.message : 'unknown error'
    )
  }
}
