'use client'

import { useState } from 'react'
import { Loader2, Plus, Stethoscope, Volume2, VolumeX } from 'lucide-react'
import { usePatientPortal } from '@/components/patient/PatientPortalProvider'
import FollowUpCard from '@/components/patient/FollowUpCard'

const AFTERCARE = [
  {
    id: 'restorasi',
    category: 'Tambal Gigi',
    title: 'Panduan Pasca Tambal Gigi',
    points: [
      'Hindari menggigit makanan keras atau lengket pada sisi tambalan selama 24 jam pertama.',
      'Kurangi konsumsi kopi, teh pekat, atau minuman berwarna dalam 12 jam awal.',
      'Sensasi ngilu ringan terhadap minuman dingin selama 2–3 hari pertama tergolong wajar.',
    ],
  },
  {
    id: 'scaling',
    category: 'Pembersihan Karang',
    title: 'Panduan Pasca Pembersihan Karang Gigi',
    points: [
      'Gunakan sikat gigi berbulu lembut dan sikat secara perlahan di area batas gusi.',
      'Berkumur dengan air garam hangat bila gusi terasa sedikit sensitif di hari pertama.',
      'Jadwalkan pembersihan karang gigi rutin setiap 6 bulan sekali.',
    ],
  },
  {
    id: 'bedah',
    category: 'Pencabutan Gigi',
    title: 'Panduan Pasca Pencabutan Gigi',
    points: [
      'Gigit kasa steril selama 30–45 menit hingga perdarahan berhenti sepenuhnya.',
      'Hindari berkumur terlalu keras, meludah berulang, atau minum memakai sedotan selama 24 jam.',
      'Konsumsi makanan lunak bersuhu ruang serta obat sesuai resep dokter.',
    ],
  },
]

export default function PasienJadwalPage() {
  const { overview, loading, soundEnabled, toggleSound, refresh, showNotice } = usePatientPortal()
  const [taking, setTaking] = useState(false)
  const [error, setError] = useState('')
  const [openGuide, setOpenGuide] = useState<string>('restorasi')

  const queue = overview?.activeQueue
  const clinicOpen = overview?.clinic.isOpen
  const patient = overview?.patient

  const takeQueue = async () => {
    setError('')
    setTaking(true)
    try {
      const res = await fetch('/api/portal/queue', { method: 'POST' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || 'Antrean belum dapat diambil.')
        return
      }
      await refresh()
      showNotice(data.message || 'Antrean berhasil diambil')
    } catch {
      setError('Koneksi terputus. Silakan coba lagi.')
    } finally {
      setTaking(false)
    }
  }

  if (loading && !overview) {
    return (
      <div className="space-y-5 px-4 sm:px-6 py-6 md:px-0 md:py-8 lg:grid lg:grid-cols-2 lg:gap-5 lg:space-y-0">
        <div className="h-24 animate-pulse rounded-2xl bg-[var(--pp-soft)] lg:col-span-2" />
        <div className="h-56 animate-pulse rounded-2xl bg-[var(--pp-soft)]" />
        <div className="h-56 animate-pulse rounded-2xl bg-[var(--pp-soft)]" />
      </div>
    )
  }

  return (
    <div className="space-y-6 px-4 sm:px-6 py-5 md:px-0 md:py-8 lg:space-y-8">
      <div className="space-y-1">
        <p className="text-xs font-medium text-[var(--pp-accent)]">
          Sinkronisasi Klinik
        </p>
        <h1 className="font-editorial text-[32px] font-semibold leading-tight tracking-tight text-[var(--pp-text)] md:text-[42px]">
          Jadwal &amp; <span className="font-normal italic text-[var(--pp-accent)]">Antrean</span>
        </h1>
      </div>

      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
      <section className="pp-card space-y-5 rounded-[28px] p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-[var(--pp-muted)]">
            Antrean hari ini
          </span>
          <span className="rounded-full bg-[var(--pp-accent-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--pp-accent)]">
            {clinicOpen ? 'Aktif' : 'Klinik Tutup'}
          </span>
        </div>

        <div className="grid grid-cols-2">
          <div className="border-r border-[var(--pp-hairline)] pr-4">
            <p className="text-xs text-[var(--pp-secondary)]">Sedang Dilayani</p>
            <p className="mt-1 font-editorial text-4xl font-normal leading-none tabular-nums text-[var(--pp-text)] md:text-5xl">
              {clinicOpen ? overview?.servingLabel || '—' : 'Tutup'}
            </p>
          </div>
          <div className="pl-5 text-right">
            <p className="text-xs text-[var(--pp-secondary)]">Nomor Anda</p>
            <p
              className={`mt-1 font-editorial text-4xl font-normal leading-none tabular-nums md:text-5xl ${
                queue ? 'text-[var(--pp-accent)]' : 'text-[var(--pp-muted)]'
              }`}
            >
              {queue ? queue.label : '—'}
            </p>
          </div>
        </div>

        {queue ? (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--pp-hairline)] bg-[var(--pp-soft)] px-4 py-3 text-xs text-[var(--pp-secondary)]">
              <span>
                Status: <strong className="font-semibold text-[var(--pp-text)]">{queue.statusLabel}</strong>
              </span>
              <span className="font-mono-tech text-xs tabular-nums">
                {queue.status === 'CALLED' ? 'Silakan menuju ruang periksa' : `Posisi ${queue.position}`}
              </span>
            </div>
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
        ) : (
          <>
            <button
              type="button"
              onClick={takeQueue}
              disabled={taking || !clinicOpen}
              className="pp-accent-btn inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full py-3 text-xs font-semibold cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              {taking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              {taking
                ? 'Mengambil antrean...'
                : clinicOpen
                  ? 'Ambil Nomor Antrean Hari Ini'
                  : 'Klinik Tutup · Antrean Dibuka Saat Buka'}
            </button>
            <p className="text-xs leading-relaxed text-pretty text-[var(--pp-muted)]">
              Nomor yang Anda ambil langsung tercatat di meja pendaftaran klinik. Pantau pergerakan
              nomor yang sedang dilayani secara langsung dari halaman ini.
            </p>
          </>
        )}

        {error ? (
          <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300">
            {error}
          </p>
        ) : null}
      </section>

      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-[var(--pp-muted)]">
            Jadwal kontrol berikutnya
          </h2>
          <span className="text-xs font-medium text-[var(--pp-accent)]">Diatur Klinik</span>
        </div>
        <FollowUpCard
          control={overview?.nextControl || null}
          patientName={patient?.name}
          noRm={patient?.noRm}
        />
      </section>
      </div>

      <section className="space-y-2.5 pb-2">
        <h2 className="flex items-center gap-2 text-xs font-semibold text-[var(--pp-muted)]">
          <Stethoscope className="h-3.5 w-3.5" />
          Panduan perawatan pasca-tindakan
        </h2>
        <div className="grid gap-2 lg:grid-cols-3 lg:items-start">
          {AFTERCARE.map((guide) => {
            const isOpen = openGuide === guide.id
            return (
              <div key={guide.id} className="overflow-hidden rounded-2xl border border-[var(--pp-hairline)] bg-[var(--pp-elevated)]">
                <button
                  type="button"
                  onClick={() => setOpenGuide(isOpen ? '' : guide.id)}
                  aria-expanded={isOpen}
                  className="flex min-h-12 w-full items-center justify-between gap-2 px-4 py-3.5 text-left cursor-pointer"
                >
                  <div>
                    <span className="text-xs font-medium text-[var(--pp-accent)]">
                      {guide.category}
                    </span>
                    <p className="text-xs font-semibold text-[var(--pp-text)]">{guide.title}</p>
                  </div>
                  <span className="font-mono-tech text-sm text-[var(--pp-secondary)]">{isOpen ? '−' : '+'}</span>
                </button>
                <div
                  className="grid transition-[grid-template-rows] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ gridTemplateRows: isOpen ? '1fr' : '0fr' }}
                >
                  <div className="overflow-hidden">
                    <div className="space-y-1.5 border-t border-[var(--pp-hairline)] px-4 pb-3.5 pt-2 text-xs leading-relaxed text-[var(--pp-secondary)]">
                      {guide.points.map((point) => (
                        <p key={point}>• {point}</p>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
