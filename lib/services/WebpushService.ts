import webpush from 'web-push'
import { prisma } from '@/lib/prisma'
import { isAllowedPushEndpoint } from '@/lib/webpush-validation'

const WEBPUSH_TIMEOUT_MS = 5_000
let vapidConfigured = false

function ensureVapidConfigured(): boolean {
  if (vapidConfigured) return true
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim()
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim()
  if (!publicKey || !privateKey) {
    console.error('[WebPush] VAPID keys missing! Web push tidak akan berfungsi.')
    return false
  }
  try {
    webpush.setVapidDetails('mailto:admin@salsadental.com', publicKey, privateKey)
    vapidConfigured = true
    return true
  } catch (error) {
    console.error(
      '[WebPush] Gagal mengonfigurasi VAPID:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return false
  }
}

export async function sendNotification(
  queueId: number,
  patientName: string,
  queueNumber: number
): Promise<boolean> {
  if (!ensureVapidConfigured()) {
    return false
  }

  try {
    const subscription = await prisma.webPushSubscription.findUnique({
      where: { queueId },
    })
    if (!subscription) {
      return false
    }

    // Defense-in-depth anti-SSRF check before issuing an outbound push request.
    if (!isAllowedPushEndpoint(subscription.endpoint)) {
      console.error(`[sendNotification] Menolak endpoint push tidak diizinkan untuk queue ${queueId}`)
      return false
    }

    const payload = JSON.stringify({
      title: 'Giliran Anda!',
      body: `Pasien ${patientName} dengan antrian #${queueNumber} dipanggil. Silakan masuk.`,
      icon: '/logo.png',
      badge: '/badge.png',
      vibrate: [200, 100, 200],
    })

    await webpush.sendNotification(
      {
        endpoint: subscription.endpoint,
        keys: {
          p256dh: subscription.p256dh,
          auth: subscription.auth,
        },
      },
      payload,
      { timeout: WEBPUSH_TIMEOUT_MS }
    )
    return true
  } catch (err: unknown) {
    const pushErr = err as { message?: string; statusCode?: number } | null
    console.error(
      `[sendNotification] Gagal untuk queue ${queueId}:`,
      pushErr?.message || 'unknown error'
    )
    if (pushErr?.statusCode === 404 || pushErr?.statusCode === 410) {
      await prisma.webPushSubscription
        .delete({ where: { queueId } })
        .catch((error) =>
          console.error(
            '[sendNotification] gagal menghapus subscription:',
            error instanceof Error ? error.message : 'unknown error'
          )
        )
    }
    return false
  }
}
