/**
 * Kontrak autentikasi admin dua lapis.
 *
 * Token admin hanya boleh dianggap valid jika diterbitkan setelah Layer 1
 * (vault) dan Layer 2 (kredensial) sama-sama berhasil diverifikasi, serta
 * membawa `sessionVersion` yang cocok dengan versi aktif di database.
 */

export const ADMIN_AUTH_LEVEL = 2

/** Shortened from 24h to 8h (one clinic shift) to reduce exposure window. */
export const ADMIN_SESSION_MAX_AGE = 60 * 60 * 8 // 8 hours
export const ADMIN_SESSION_EXPIRES_IN = '8h'

export const DEFAULT_ADMIN_USERNAME = 'admin'
export const DEFAULT_ADMIN_DEMO_USERNAME = 'demo'

// Bcrypt hash (cost 10) for the isolated Admin Demo sandbox account.
// Can be overridden via ADMIN_DEMO_PASSWORD_HASH_BASE64 or ADMIN_DEMO_PASSWORD_HASH.
const DEFAULT_ADMIN_DEMO_PASSWORD_HASH_BASE64 =
  'JDJiJDEwJGtGWHBscDV2SDJLcGFlaUMxRnlNck82dHVKREYwblRKNHF3ZWl2UXl3b2J0RWw5bzZXd3ND'

// Local-development convenience only. Production must provide
// ADMIN_ACCESS_CODE explicitly; a missing secret fails closed.
export const DEFAULT_ADMIN_ACCESS_CODE = '18052506'

export function resolveAdminAccessCode(): string | null {
  const configured = process.env.ADMIN_ACCESS_CODE?.trim()
  if (configured) return configured
  return process.env.NODE_ENV === 'production' ? null : DEFAULT_ADMIN_ACCESS_CODE
}

export function resolveAdminDemoUsername(): string {
  return process.env.ADMIN_DEMO_USERNAME?.trim() || DEFAULT_ADMIN_DEMO_USERNAME
}

export function resolveAdminDemoPasswordHash(): string {
  const encoded = process.env.ADMIN_DEMO_PASSWORD_HASH_BASE64?.trim()
  if (encoded) {
    const decoded = Buffer.from(encoded, 'base64').toString('utf8').trim()
    if (decoded.length === 60 && decoded.startsWith('$2')) return decoded
  }

  const raw = process.env.ADMIN_DEMO_PASSWORD_HASH?.trim()
  if (raw && raw.length === 60 && raw.startsWith('$2')) {
    return raw
  }

  return Buffer.from(DEFAULT_ADMIN_DEMO_PASSWORD_HASH_BASE64, 'base64').toString('utf8')
}

export type AdminTokenPayload = {
  username: string
  role: 'admin'
  authLevel: typeof ADMIN_AUTH_LEVEL
  sessionVersion: number
  isDemo?: boolean
  iat?: number
  exp?: number
}

export type VaultTokenPayload = {
  role: 'admin_vault'
  scope: 'admin_vault'
  iat?: number
  exp?: number
}

export function isAdminTokenPayload(value: unknown): value is AdminTokenPayload {
  if (!value || typeof value !== 'object') return false
  const payload = value as Record<string, unknown>
  return (
    payload.role === 'admin' &&
    payload.authLevel === ADMIN_AUTH_LEVEL &&
    typeof payload.username === 'string' &&
    payload.username.length > 0 &&
    typeof payload.sessionVersion === 'number' &&
    Number.isInteger(payload.sessionVersion) &&
    payload.sessionVersion >= 0 &&
    (payload.isDemo === undefined || typeof payload.isDemo === 'boolean')
  )
}

export function isVaultTokenPayload(value: unknown): value is VaultTokenPayload {
  if (!value || typeof value !== 'object') return false
  const payload = value as Record<string, unknown>
  return payload.role === 'admin_vault' && payload.scope === 'admin_vault'
}
