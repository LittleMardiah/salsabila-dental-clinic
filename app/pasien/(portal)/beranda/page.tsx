'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, CalendarDays, FileText, Smartphone, Volume2, VolumeX, X } from 'lucide-react'
import { usePatientPortal } from '@/components/patient/PatientPortalProvider'
import FollowUpCard from '@/components/patient/FollowUpCard'
import AllergyAlertBanner from '@/components/patient/AllergyBadge'
import { formatDateID, formatRupiah } from '@/lib/ui-theme'

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function Skeleton({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-2xl bg-[var(--pp-soft)] ${className}`} />
}

export default function PasienBerandaPage() {
  const { overview, loading, soundEnabled, toggleSound, showNotice } = usePatientPortal()
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null)
  const [standalone, setStandalone] = useState(true)
  const [installDismissed, setInstallDismissed] = useState(false)

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
    setStandalone(isStandalone)
    if (sessionStorage.getItem('salsa_pwa_banner_dismissed') === '1') {
      setInstallDismissed(true)
    }
    const handler = (event: Event) => {
      event.preventDefault()
      setInstallEvent(event as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  const triggerInstall = async () => {
    if (!installEvent) return
    await installEvent.prompt()
    const choice = await installEvent.userChoice
    setInstallEvent(null)
    if (choice.outcome === 'accepted') {
      setStandalone(true)
      showNotice('Aplikasi siap di layar utama HP Anda')
    }
  }

  const dismissInstall = () => {
    setInstallDismissed(true)
    sessionStorage.setItem('salsa_pwa_banner_dismissed', '1')
  }

  if (loading && !overview) {
    return (
      <div className="space-y-5 px-4 sm:px-6 py-6 md:px-0 md:py-8 lg:grid lg:grid-cols-2 lg:gap-5 lg:space-y-0">
        <Skeleton className="h-24 w-full lg:col-span-2" />
        <Skeleton className="h-56 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    )
  }

  const patient = overview?.patient
  const queue = overview?.activeQueue
  const clinicOpen = overview?.clinic.isOpen
  const firstName = patient?.name?.split(' ')[0] || 'Pasien'
  const latest = overview?.lastVisit

  return (
    <div className="space-y-6 px-4 sm:px-6 py-5 md:px-0 md:py-8 lg:space-y-8">
      <div className="space-y-3 md:flex md:items-end md:justify-between md:gap-8 md:space-y-0">
        <div className="space-y-1.5">
          <p className="font-mono-tech text-xs tabular-nums text-[var(--pp-muted)]">{patient?.noRm || 'No. RM belum diterbitkan'}</p>
          <h1 className="font-editorial text-[32px] font-semibold leading-[1.12] tracking-tight text-[var(--pp-text)] md:text-[42px]">
            Halo, <span className="font-normal italic text-[var(--pp-accent)]">{firstName}</span>
          </h1>
          <p className="max-w-xl text-xs sm:text-sm leading-relaxed text-pretty text-[var(--pp-secondary)]">
            {clinicOpen
              ? 'Klinik sedang buka hari ini. Pantau giliran antrean dan jadwal kontrol Anda.'
              : 'Klinik sedang tutup. Anda tetap dapat membuka rekam medis dan jadwal kontrol.'}
          </p>
        </div>
        <div className="hidden shrink-0 rounded-2xl border border-[var(--pp-hairline)] bg-[var(--pp-elevated)] px-5 py-3.5 text-right md:block">
          <p className="text-xs font-medium text-[var(--pp-muted)]">Total kunjungan</p>
          <p className="mt-0.5 font-editorial text-3xl font-normal leading-none tabular-nums text-[var(--pp-text)]">{overview?.totalVisits ?? 0}</p>
        </div>
      </div>

      <AllergyAlertBanner allergies={patient?.allergies} compact />

      {!standalone && !installDismissed ? (
        <div className="pp-card flex items-center justify-between gap-3 rounded-2xl px-4 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--pp-accent-soft)] text-[var(--pp-accent)]">
              <Smartphone className="h-4 w-4" strokeWidth={1.8} />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[var(--pp-text)]">
                Pasang di Layar Utama HP
              </p>
              <p className="text-[11px] leading-snug text-[var(--pp-secondary)]">
                Buka antrean &amp; rekam medis lebih cepat seperti aplikasi.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {installEvent ? (
              <button
                type="button"
                onClick={triggerInstall}
                className="pp-accent-btn inline-flex min-h-9 items-center rounded-full px-3.5 text-xs font-semibold cursor-pointer"
              >
                Pasang
              </button>
            ) : (
              <Link
                href="/pasien/profil"
                className="pp-accent-btn inline-flex min-h-9 items-center rounded-full px-3.5 text-xs font-semibold"
              >
                Cara Pasang
              </Link>
            )}
            <button
              type="button"
              onClick={dismissInstall}
              aria-label="Sembunyikan banner pasang aplikasi"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--pp-muted)] hover:bg-[var(--pp-soft)] hover:text-[var(--pp-text)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
        <section className="pp-card space-y-5 rounded-[28px] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--pp-muted)]">Status antrean aktif</span>
            <span className="rounded-full bg-[var(--pp-accent-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--pp-accent)]">
              {queue ? queue.statusLabel : 'Belum ada antrean'}
            </span>
          </div>

          <div className="grid grid-cols-2">
            <div className="border-r border-[var(--pp-hairline)] pr-4">
              <p className="text-xs text-[var(--pp-secondary)]">Nomor Anda</p>
              <p className={`mt-1 font-editorial text-4xl font-normal leading-none tracking-tight tabular-nums md:text-5xl ${queue ? 'text-[var(--pp-accent)]' : 'text-[var(--pp-muted)]'}`}>
                {queue ? queue.label : '—'}
              </p>
            </div>
            <div className="pl-5">
              <p className="text-xs text-[var(--pp-secondary)]">Sedang Dilayani</p>
              <p className="mt-1 font-editorial text-4xl font-normal leading-none tracking-tight tabular-nums text-[var(--pp-text)] md:text-5xl">
                {clinicOpen ? overview?.servingLabel || '—' : 'Tutup'}
              </p>
            </div>
          </div>

          {queue ? (
            <div className="space-y-3">
              <p className="text-xs sm:text-sm leading-relaxed tabular-nums text-pretty text-[var(--pp-secondary)]">
                {queue.status === 'CALLED'
                  ? 'Giliran Anda saat ini. Silakan menuju ruang pemeriksaan.'
                  : `Anda berada di posisi ke-${queue.position} dari ${queue.waitingCount} antrean yang menunggu.`}
              </p>
              <button
                type="button"
                onClick={toggleSound}
                aria-pressed={soundEnabled}
                className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  soundEnabled
                    ? 'border-emerald-600/30 bg-emerald-500/12 text-emerald-800 dark:text-emerald-300'
                    : 'border-[var(--pp-hairline)] bg-[var(--pp-soft)] text-[var(--pp-secondary)] hover:border-[var(--pp-accent)] hover:text-[var(--pp-text)]'
                }`}
              >
                {soundEnabled ? (
                  <Volume2 className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>
                  {soundEnabled ? 'Suara Panggilan Aktif' : 'Aktifkan Suara Panggilan'}
                </span>
              </button>
            </div>
          ) : null}

          <div className="flex items-center justify-between border-t border-[var(--pp-hairline)] pt-3.5">
            <span className="text-xs text-[var(--pp-secondary)]">Diperbarui langsung dari klinik</span>
            <Link href="/pasien/jadwal" className="inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold text-[var(--pp-accent)] hover:underline">
              <span>Lihat Antrean</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>

        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-[var(--pp-muted)]">Jadwal kontrol berikutnya</h2>
            <span className="rounded-full border border-[var(--pp-hairline)] bg-[var(--pp-soft)] px-2.5 py-0.5 text-xs text-[var(--pp-secondary)]">Diatur Klinik</span>
          </div>
          <FollowUpCard control={overview?.nextControl || null} patientName={patient?.name} noRm={patient?.noRm} compact />
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr] lg:items-start">
        <section className="space-y-2.5 pb-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-[var(--pp-muted)]">Ringkasan kunjungan terakhir</h2>
            <Link href="/pasien/rekam-medis" className="text-xs font-semibold text-[var(--pp-accent)] hover:underline">
              Rekam Medis
            </Link>
          </div>

          {latest ? (
            <Link href="/pasien/rekam-medis" className="pp-card block space-y-1.5 rounded-2xl p-4 transition-colors hover:border-[var(--pp-accent)] md:p-5">
              <div className="flex items-center justify-between text-xs text-[var(--pp-secondary)]">
                <span className="tabular-nums">{formatDateID(latest.date)}</span>
                <span className="font-mono-tech tabular-nums text-[var(--pp-accent)]">{latest.queueLabel || 'Kunjungan'}</span>
              </div>
              <p className="text-xs font-semibold text-[var(--pp-text)] md:text-sm">{latest.diagnosa}</p>
              <p className="line-clamp-2 text-xs leading-relaxed text-[var(--pp-secondary)]">
                {latest.tindakan} · {latest.dokter}
              </p>
              {latest.billing && latest.billing.amount > 0 ? (
                <div className="flex items-center justify-between border-t border-[var(--pp-hairline)] pt-2 text-xs">
                  <span className="text-[var(--pp-muted)]">Biaya perawatan</span>
                  <span className="font-mono-tech font-semibold tabular-nums text-[var(--pp-text)]">
                    {formatRupiah(latest.billing.amount)}{' '}
                    <span className="font-sans text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                      {latest.billing.status === 'CONFIRMED' ? '· Lunas' : '· Menunggu'}
                    </span>
                  </span>
                </div>
              ) : null}
            </Link>
          ) : (
            <div className="pp-card space-y-2 rounded-2xl p-4 text-xs leading-relaxed text-[var(--pp-secondary)] md:p-5">
              <p className="flex items-center gap-2 font-medium text-[var(--pp-text)]">
                <FileText className="h-4 w-4 text-[var(--pp-accent)]" />
                Belum ada riwayat kunjungan
              </p>
              <p>Rekam medis akan otomatis terisi setelah pemeriksaan pertama Anda oleh dokter. Tidak perlu mengisi apa pun dari aplikasi.</p>
            </div>
          )}
        </section>

        <section className="space-y-2.5 pb-2">
          <h2 className="text-xs font-semibold text-[var(--pp-muted)]">Akses cepat</h2>
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-1">
            <Link
              href="/pasien/rekam-medis"
              className="pp-card flex min-h-12 items-center gap-2 rounded-2xl px-4 py-3 text-xs font-semibold text-[var(--pp-text)] transition-[border-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] motion-reduce:active:scale-100 hover:border-[var(--pp-accent)] lg:justify-between"
            >
              <span className="flex items-center gap-2">
                <FileText className="h-4 w-4 shrink-0 text-[var(--pp-accent)]" strokeWidth={1.6} />
                <span className="truncate">Rekam Medis</span>
              </span>
              <ArrowRight className="hidden h-3.5 w-3.5 text-[var(--pp-muted)] lg:block" />
            </Link>
            <Link
              href="/pasien/jadwal"
              className="pp-card flex min-h-12 items-center gap-2 rounded-2xl px-4 py-3 text-xs font-semibold text-[var(--pp-text)] transition-[border-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] motion-reduce:active:scale-100 hover:border-[var(--pp-accent)] lg:justify-between"
            >
              <span className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 shrink-0 text-[var(--pp-accent)]" strokeWidth={1.6} />
                <span className="truncate">Jadwal &amp; Antrean</span>
              </span>
              <ArrowRight className="hidden h-3.5 w-3.5 text-[var(--pp-muted)] lg:block" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  )
}
