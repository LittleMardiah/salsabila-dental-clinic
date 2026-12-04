import net from 'net'
import { z } from 'zod'

/**
 * Standard Web Push service hostnames operated by major browser vendors.
 * Restricting outbound WebPush requests to this allow-list prevents SSRF
 * against internal network addresses, cloud metadata endpoints, or arbitrary hosts.
 */
const ALLOWED_EXACT_PUSH_HOSTS = new Set([
  'fcm.googleapis.com',
  'android.googleapis.com',
  'updates.push.services.mozilla.com',
  'web.push.apple.com',
])

const ALLOWED_PUSH_HOST_SUFFIXES = [
  '.push.apple.com',
  '.notify.windows.com',
  '.push.services.mozilla.com',
]

function isPrivateOrLocalHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '')
  if (
    lower === 'localhost' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower === 'metadata.google.internal'
  ) {
    return true
  }

  // Reject any raw IPv4 / IPv6 literal (including 127.0.0.1, 169.254.169.254, ::1, etc.).
  if (net.isIP(lower) !== 0) {
    return true
  }

  // Reject numeric-only / hex IPv4 encodings (e.g., 2130706433 or 0x7f000001).
  if (/^(0x[0-9a-f]+|\d+)$/i.test(lower)) {
    return true
  }

  return false
}

export function isAllowedPushEndpoint(rawUrl: string): boolean {
  if (typeof rawUrl !== 'string' || rawUrl.length < 16 || rawUrl.length > 2048) {
    return false
  }

  let parsed: URL
  try {
    parsed = new URL(rawUrl)
  } catch {
    return false
  }

  if (parsed.protocol !== 'https:') return false
  if (parsed.username || parsed.password) return false
  if (parsed.port && parsed.port !== '443') return false

  const hostname = parsed.hostname.toLowerCase()
  if (!hostname || isPrivateOrLocalHostname(hostname)) return false

  if (ALLOWED_EXACT_PUSH_HOSTS.has(hostname)) return true
  return ALLOWED_PUSH_HOST_SUFFIXES.some(
    (suffix) => hostname.length > suffix.length && hostname.endsWith(suffix)
  )
}

export const webPushSubscribeSchema = z
  .object({
    subscription: z
      .object({
        endpoint: z
          .string()
          .trim()
          .min(16, 'Endpoint push tidak valid')
          .max(2048, 'Endpoint push terlalu panjang')
          .refine(isAllowedPushEndpoint, 'Endpoint push tidak diizinkan'),
        expirationTime: z.number().nullable().optional(),
        keys: z
          .object({
            p256dh: z
              .string()
              .trim()
              .min(16, 'Kunci p256dh tidak valid')
              .max(512, 'Kunci p256dh terlalu panjang')
              .regex(/^[A-Za-z0-9+/_=-]+$/, 'Format kunci p256dh tidak valid'),
            auth: z
              .string()
              .trim()
              .min(8, 'Kunci auth tidak valid')
              .max(256, 'Kunci auth terlalu panjang')
              .regex(/^[A-Za-z0-9+/_=-]+$/, 'Format kunci auth tidak valid'),
          })
          .strict('Field keys subscription tidak dikenal'),
      })
      .strict('Field subscription tidak dikenal'),
  })
  .strict('Payload subscription tidak valid')
