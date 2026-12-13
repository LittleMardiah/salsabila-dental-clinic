'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { PatientBrand, PatientThemeButton } from '@/components/patient/PatientBrand'

export default function PasienSplashPage() {
  const router = useRouter()
  const [target, setTarget] = useState('/pasien/masuk')

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/patient-sw.js').catch(() => {
        // Optional enhancement only.
      })
    }

    let active = true

    const boot = async () => {
      let nextTarget = '/pasien/masuk'
      try {
        const res = await fetch('/api/portal/auth/session', { cache: 'no-store' })
        if (res.ok) {
          const data = await res.json()
          if (data?.authenticated) nextTarget = '/pasien/beranda'
        }
      } catch {
        nextTarget = '/pasien/masuk'
      }

      if (!active) return
      setTarget(nextTarget)
      router.replace(nextTarget)
    }

    void boot()
    return () => {
      active = false
    }
  }, [router])

  return (
    <div className="patient-portal flex min-h-[100dvh] w-full flex-col">
      <div
        className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col px-6 sm:px-8 lg:px-10"
        style={{
          paddingTop: 'calc(env(safe-area-inset-top, 0px) + 1rem)',
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 2rem)',
        }}
      >
        <div className="flex justify-end">
          <PatientThemeButton />
        </div>

        <div className="my-auto grid w-full gap-10 py-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:gap-16">
          <div className="pp-reveal space-y-5 lg:space-y-6">
            <div className="h-[1.5px] w-10 bg-[var(--pp-accent)]" />
            <div className="space-y-2">
              <p className="text-xs font-medium text-[var(--pp-accent)]">
                Portal Pasien
              </p>
              <PatientBrand href="/pasien" />
            </div>
            <p className="max-w-[360px] text-xs leading-relaxed text-[var(--pp-secondary)] lg:text-sm">
              Pantau antrean klinik, lihat rekam medis gigi, dan cek jadwal kontrol Anda di satu tempat.
            </p>
          </div>

          <div className="space-y-4 rounded-[28px] border border-[var(--pp-hairline)] bg-[var(--pp-elevated)] p-6 shadow-[var(--pp-shadow)] lg:p-8">
            <div className="h-[2px] w-full overflow-hidden rounded-full bg-[var(--pp-soft)]">
              <div className="pp-splash-bar h-full w-2/3 rounded-full bg-[var(--pp-accent)]" />
            </div>
            <button
              type="button"
              onClick={() => router.replace(target)}
              className="pp-accent-btn min-h-12 w-full rounded-full py-3.5 text-xs font-semibold cursor-pointer"
            >
              Masuk ke Portal
            </button>
            <p className="text-center text-xs text-[var(--pp-muted)]">
              Salsabila Dental Clinic · Data klinis terlindungi
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
