/**
 * Legacy synchronous helper retained solely for compatibility; auth routes
 * now use the PostgreSQL-backed `consumeRateLimit` in `@/lib/rate-limit`.
 * No top-level `setInterval` is registered so tests and serverless workers
 * never hang on an open timer handle.
 */
type RateLimitEntry = {
  count: number
  resetTime: number
}

const store = new Map<string, RateLimitEntry>()
const WINDOW_MS = 10 * 60 * 1000 // 10 menit
const MAX_ATTEMPTS = 5
const MAX_STORE_SIZE = 2_000

export function RateLimit(ip: string): {
  allowed: boolean
  remaining: number
  resetAfterSeconds: number
} {
  const now = Date.now()

  if (store.size > MAX_STORE_SIZE) {
    for (const [key, entry] of store) {
      if (now > entry.resetTime) {
        store.delete(key)
      }
    }
  }

  const record = store.get(ip)
  if (!record || now > record.resetTime) {
    store.set(ip, {
      count: 1,
      resetTime: now + WINDOW_MS,
    })
    return {
      allowed: true,
      remaining: MAX_ATTEMPTS - 1,
      resetAfterSeconds: Math.ceil(WINDOW_MS / 1000),
    }
  }

  record.count += 1
  const remaining = Math.max(0, MAX_ATTEMPTS - record.count)
  const allowed = record.count <= MAX_ATTEMPTS
  const resetAfterSeconds = Math.max(1, Math.ceil((record.resetTime - now) / 1000))

  return { allowed, remaining, resetAfterSeconds }
}
