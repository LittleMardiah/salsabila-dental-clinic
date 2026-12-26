'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { FileText, Loader2, RefreshCw } from 'lucide-react'
import PhotoLightbox, { type LightboxPhoto } from '@/components/admin/PhotoLightbox'
import { useDarkMode } from '@/components/ui/sanctuary'
import { usePatientPortal } from '@/components/patient/PatientPortalProvider'
import FollowUpCard from '@/components/patient/FollowUpCard'
import ToothChart from '@/components/patient/ToothChart'
import AllergyAlertBanner from '@/components/patient/AllergyBadge'
import VisitRecordCard from '@/components/patient/VisitRecordCard'
import type { PortalEmrResponse, PortalVisit } from '@/types/patient-portal'

type LightboxState = { photos: LightboxPhoto[]; index: number }

export default function PasienRekamMedisPage() {
  const router = useRouter()
  const { theme } = useDarkMode()
  const { overview } = usePatientPortal()
  const [data, setData] = useState<PortalEmrResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lightbox, setLightbox] = useState<LightboxState | null>(null)

  const load = useCallback(async () => {
    setError('')
    try {
      const res = await fetch('/api/portal/emr', { cache: 'no-store' })
      if (res.status === 401) {
        router.replace('/pasien/masuk')
        return
      }
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(body.error || 'Rekam medis belum dapat dimuat.')
        return
      }
      setData(body.data)
    } catch {
      setError('Koneksi terputus. Silakan coba lagi.')
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    void load()
  }, [load])

  const openPhotos = (visit: PortalVisit, index: number) => {
    setLightbox({
      photos: visit.photos.map((photo) => ({ src: photo.url, name: photo.name })),
      index,
    })
  }

  if (loading) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 px-4 text-center">
        <Loader2 className="h-5 w-5 animate-spin text-[var(--pp-accent)]" />
        <p className="text-xs text-[var(--pp-muted)]">Memuat arsip rekam medis Anda...</p>
      </div>
    )
  }

  if (error && !data) {
    return (
      <div className="px-6 py-16 text-center md:px-0 md:py-24">
        <p className="text-sm text-[var(--pp-secondary)]">{error}</p>
        <button
          type="button"
          onClick={() => {
            setLoading(true)
            void load()
          }}
          className="pp-accent-btn mt-5 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Coba lagi
        </button>
      </div>
    )
  }

  const visits = data?.visits || []

  if (visits.length === 0) {
    return (
      <div className="px-4 sm:px-6 py-12 md:px-0 md:py-16">
        <div className="flex flex-col items-center justify-center space-y-5 text-center">
          <div className="pp-card flex h-16 w-16 items-center justify-center rounded-full text-[var(--pp-accent)]">
            <FileText className="h-6 w-6" />
          </div>
          <div className="max-w-sm space-y-2">
            <p className="text-xs font-medium text-[var(--pp-accent)]">
              Arsip Rekam Medis
            </p>
            <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-balance text-[var(--pp-text)]">
              Belum Ada Riwayat Berobat
            </h1>
            <p className="text-xs sm:text-sm leading-relaxed text-pretty text-[var(--pp-secondary)]">
              Peta kondisi gigi, diagnosa, dan dokumentasi foto akan terisi otomatis setelah kunjungan
              pertama Anda di klinik. Data ini dicatat langsung oleh dokter.
            </p>
          </div>
          <Link
            href="/pasien/jadwal"
            className="pp-accent-btn inline-flex min-h-11 items-center rounded-full px-6 py-3 text-xs font-semibold"
          >
            Lihat Jadwal &amp; Antrean
          </Link>
          <p className="text-xs text-[var(--pp-muted)]">Tunjukkan No. RM Anda di meja pendaftaran saat berkunjung.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 px-4 sm:px-6 py-5 md:px-0 md:py-8 lg:space-y-8">
      <div className="space-y-1">
        <p className="text-xs font-medium text-[var(--pp-accent)]">
          Arsip Klinis Pasien
        </p>
        <h1 className="font-editorial text-[32px] font-semibold leading-tight tracking-tight text-[var(--pp-text)] md:text-[42px]">
          Rekam <span className="font-normal italic text-[var(--pp-accent)]">Medis</span>
        </h1>
        <p className="text-xs leading-relaxed tabular-nums text-[var(--pp-muted)]">
          Catatan resmi klinik · {visits.length} kunjungan tercatat
        </p>
      </div>

      <AllergyAlertBanner allergies={overview?.patient?.allergies} compact />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,400px)_minmax(0,1fr)] xl:items-start xl:gap-6">
        <div className="space-y-5 xl:sticky xl:top-8">
          <ToothChart visits={visits} />

          <section className="space-y-2.5">
            <h2 className="text-xs font-semibold text-[var(--pp-muted)]">
              Jadwal kontrol berikutnya
            </h2>
            <FollowUpCard control={data?.nextControl || null} compact />
          </section>
        </div>

      <section className="space-y-3 pb-2">
        <h2 className="text-xs font-semibold tabular-nums text-[var(--pp-muted)]">
          Riwayat kunjungan ({visits.length})
        </h2>

        <div className="space-y-3">
          {visits.map((visit) => (
            <VisitRecordCard key={visit.id} visit={visit} onOpenPhoto={openPhotos} />
          ))}
        </div>
      </section>
      </div>

      <PhotoLightbox
        theme={theme}
        open={!!lightbox}
        photos={lightbox?.photos || []}
        index={lightbox?.index || 0}
        onIndexChange={(index) =>
          setLightbox((current) => (current ? { ...current, index } : current))
        }
        onClose={() => setLightbox(null)}
      />
    </div>
  )
}
