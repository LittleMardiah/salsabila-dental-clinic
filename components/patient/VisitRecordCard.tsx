'use client'

import { CheckCircle2, Clock, FileText, Pill, Receipt } from 'lucide-react'
import { formatDateID, formatRupiah, stripOdontogram } from '@/lib/ui-theme'
import type { PortalVisit } from '@/types/patient-portal'

interface VisitRecordCardProps {
  visit: PortalVisit
  onOpenPhoto: (visit: PortalVisit, index: number) => void
}

function paymentMethodLabel(method: 'CASH' | 'TRANSFER' | null | undefined) {
  if (method === 'TRANSFER') return 'Transfer / Digital'
  if (method === 'CASH') return 'Tunai'
  return null
}

export default function VisitRecordCard({ visit, onOpenPhoto }: VisitRecordCardProps) {
  const cleanNotes = stripOdontogram(visit.catatanTambahan)
  const toothFindings = Object.entries(visit.odontogram?.marks || {})
  const billing = visit.billing && visit.billing.amount > 0 ? visit.billing : null
  const methodLabel = paymentMethodLabel(billing?.paymentMethod)

  return (
    <article className="pp-card space-y-3.5 rounded-[26px] p-5">
      {/* Header */}
      <div>
        <span className="font-mono-tech text-xs tabular-nums text-[var(--pp-accent)]">
          {formatDateID(visit.queueDate || visit.createdAt)}
          {visit.queueLabel ? ` • ${visit.queueLabel}` : ''}
        </span>
        <h3 className="mt-0.5 text-sm font-semibold text-[var(--pp-text)]">{visit.diagnosa}</h3>
        <p className="text-xs text-[var(--pp-secondary)]">
          {visit.dokterPenanggungJawab} • Tindakan: {visit.tindakan}
        </p>
      </div>

      {/* Keluhan Utama */}
      {visit.keluhanUtama ? (
        <div className="rounded-xl border border-[var(--pp-hairline)] bg-[var(--pp-soft)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--pp-secondary)]">
          <span className="font-semibold text-[var(--pp-text)]">Keluhan:</span> {visit.keluhanUtama}
        </div>
      ) : null}

      {/* Catatan Kondisi Gigi (Odontogram Findings) */}
      {toothFindings.length > 0 ? (
        <div className="space-y-1.5">
          <p className="text-[11px] font-medium text-[var(--pp-muted)]">Catatan Kondisi Gigi</p>
          <div className="flex flex-wrap gap-1.5">
            {toothFindings.map(([toothNo, mark]) => (
              <span
                key={toothNo}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--pp-hairline)] bg-[var(--pp-soft)] px-2.5 py-1 text-[11px] font-medium text-[var(--pp-text)]"
              >
                <span
                  aria-hidden="true"
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: mark.color || 'var(--pp-accent)' }}
                />
                <span className="font-mono-tech font-semibold tabular-nums">Gigi {toothNo}</span>
                <span className="text-[var(--pp-secondary)]">· {mark.label}</span>
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {/* Separated Resep Obat & Catatan Dokter */}
      <div className="space-y-2">
        <div className="rounded-xl border border-[var(--pp-hairline)] bg-[var(--pp-soft)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--pp-secondary)]">
          <p className="mb-0.5 inline-flex items-center gap-1.5 font-semibold text-[var(--pp-text)]">
            <Pill className="h-3.5 w-3.5 text-[var(--pp-accent)]" strokeWidth={1.8} />
            <span>Resep Obat</span>
          </p>
          <p>{visit.resepObat || 'Tidak ada resep obat pada kunjungan ini.'}</p>
        </div>

        {cleanNotes ? (
          <div className="rounded-xl border border-[var(--pp-hairline)] bg-[var(--pp-elevated)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--pp-secondary)]">
            <p className="mb-0.5 inline-flex items-center gap-1.5 font-semibold text-[var(--pp-text)]">
              <FileText className="h-3.5 w-3.5 text-[var(--pp-muted)]" strokeWidth={1.8} />
              <span>Catatan Dokter</span>
            </p>
            <p className="whitespace-pre-line">{cleanNotes}</p>
          </div>
        ) : null}
      </div>

      {/* Biaya Perawatan (Synced with Admin Finance Transaction) */}
      {billing ? (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[var(--pp-hairline)] bg-[var(--pp-soft)] px-3.5 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <Receipt className="h-4 w-4 shrink-0 text-[var(--pp-accent)]" strokeWidth={1.8} />
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[var(--pp-muted)]">Biaya Perawatan</p>
              {methodLabel ? (
                <p className="text-[11px] text-[var(--pp-secondary)]">{methodLabel}</p>
              ) : null}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="font-mono-tech text-sm font-semibold tabular-nums text-[var(--pp-text)]">
              {formatRupiah(billing.amount)}
            </span>
            {billing.status === 'CONFIRMED' ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-3 w-3" strokeWidth={2} />
                <span>Lunas</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                <Clock className="h-3 w-3" strokeWidth={2} />
                <span>Menunggu</span>
              </span>
            )}
          </div>
        </div>
      ) : null}

      {/* Jadwal Kontrol */}
      {visit.followUpDate ? (
        <p className="font-mono-tech text-xs tabular-nums text-[var(--pp-accent)]">
          Kontrol: {formatDateID(visit.followUpDate)}
          {visit.followUpTime ? ` • ${visit.followUpTime}` : ''}
        </p>
      ) : null}

      {/* Dokumentasi Foto & Rontgen */}
      {visit.photos.length > 0 ? (
        <div className="space-y-2 pt-1">
          <p className="text-xs font-medium text-[var(--pp-muted)]">
            Dokumentasi Foto &amp; Rontgen (Ketuk untuk perbesar)
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {visit.photos.map((photo, index) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => onOpenPhoto(visit, index)}
                className="group relative h-24 overflow-hidden rounded-xl border border-[var(--pp-hairline)] bg-[var(--pp-soft)] text-left outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10 transition-transform duration-150 active:scale-[0.96] motion-reduce:active:scale-100 cursor-pointer"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.url}
                  alt={photo.name}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 to-transparent p-2 text-xs font-medium leading-tight text-white">
                  {photo.name}
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </article>
  )
}
