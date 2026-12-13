'use client'

import Link from 'next/link'
import { ArrowRight, CalendarDays, FileText } from 'lucide-react'
import { usePatientPortal } from '@/components/patient/PatientPortalProvider'
import FollowUpCard from '@/components/patient/FollowUpCard'
import { formatDateID } from '@/lib/ui-theme'

function Skeleton({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-2xl bg-[var(--pp-soft)] ${className}`} />
}

export default function PasienBerandaPage() {
  const { overview, loading } = usePatientPortal()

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
            <p className="text-xs sm:text-sm leading-relaxed tabular-nums text-pretty text-[var(--pp-secondary)]">
              {queue.status === 'CALLED'
                ? 'Giliran Anda saat ini. Silakan menuju ruang pemeriksaan.'
                : `Anda berada di posisi ke-${queue.position} dari ${queue.waitingCount} antrean yang menunggu.`}
            </p>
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
