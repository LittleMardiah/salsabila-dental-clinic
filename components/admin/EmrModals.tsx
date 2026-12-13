'use client'

import { Calendar, Edit3, FileText, X } from 'lucide-react'
import { toast } from 'sonner'
import AdminModal from '@/components/admin/AdminModal'
import ClinicalPhotoThumb from '@/components/admin/ClinicalPhotoThumb'
import { formatDateID, formatQueueNumber } from '@/lib/ui-theme'
import type { PatientItem, VisitItem } from '@/lib/dashboard-types'

export interface LegendDraftState {
  label: string
  color: string
}

interface EmrModalsProps {
  historyOpen: boolean
  onCloseHistory: () => void
  selectedPatient: PatientItem | null
  visits: VisitItem[]
  photoSrc: (photo: VisitItem['photos'][number] | undefined) => string
  onOpenPhotoViewer: (photos: VisitItem['photos'], index: number) => void
  onEditVisit: (visit: VisitItem) => void
  editingLegendLabel: string | null
  legendDraft: LegendDraftState
  onChangeLegendDraft: (next: LegendDraftState) => void
  onCloseLegendEditor: () => void
  onSaveLegendEdit: () => void
}

export default function EmrModals({
  historyOpen,
  onCloseHistory,
  selectedPatient,
  visits,
  photoSrc,
  onOpenPhotoViewer,
  onEditVisit,
  editingLegendLabel,
  legendDraft,
  onChangeLegendDraft,
  onCloseLegendEditor,
  onSaveLegendEdit,
}: EmrModalsProps) {
  return (
    <>
      {/* =============================================== RIWAYAT KUNJUNGAN MODAL */}
      <AdminModal
        open={historyOpen}
        onClose={onCloseHistory}
        className="max-w-xl overflow-hidden flex flex-col"
        labelledBy="emr-history-title"
      >
        {/* Unified Surface Sticky Header */}
        <div className="sticky top-0 z-20 flex items-start justify-between gap-4 border-b border-[var(--adm-hairline)] bg-[var(--adm-elevated)] px-5 py-4 sm:px-6 sm:py-5 shrink-0">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--adm-text-subtle)]">
              <FileText className="w-3.5 h-3.5 shrink-0 text-[var(--adm-accent)]" strokeWidth={1.85} />
              <span>Arsip Rekam Medis</span>
            </span>
            <h3
              id="emr-history-title"
              className="mt-1 text-lg sm:text-xl font-bold tracking-[-0.015em] text-[var(--adm-text)] break-words"
            >
              Riwayat Kunjungan —{' '}
              <span className="text-[var(--adm-accent)]">{selectedPatient?.name}</span>
            </h3>
            <p className="mt-0.5 font-mono-tech text-[11px] tabular-nums text-[var(--adm-text-subtle)]">
              {selectedPatient?.noRm || 'No. RM belum terbit'} · {visits.length} kunjungan tercatat
            </p>
          </div>
          <button
            type="button"
            onClick={onCloseHistory}
            aria-label="Tutup Riwayat"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] text-[var(--adm-text-muted)] hover:text-[var(--adm-text)] hover:border-[var(--adm-accent)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.85} />
          </button>
        </div>

        {/* Scrollable Timeline Body */}
        <div className="px-5 py-5 sm:px-6 overflow-y-auto overscroll-contain bg-[var(--adm-bg)]/45">
          {visits.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <div className="w-10 h-10 mx-auto rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] flex items-center justify-center text-[var(--adm-accent)]">
                <Calendar className="w-4 h-4" strokeWidth={1.8} />
              </div>
              <p className="text-xs sm:text-sm text-[var(--adm-text-muted)]">
                Belum ada riwayat kunjungan untuk pasien ini.
              </p>
            </div>
          ) : (
            <div className="relative pl-6 space-y-3.5">
              <div
                aria-hidden="true"
                className="absolute left-[7px] top-3 bottom-3 w-px bg-[var(--adm-hairline)]"
              />

              {visits.map((visit) => (
                <article
                  key={visit.id}
                  className="relative rounded-2xl border border-[var(--adm-hairline)] bg-[var(--adm-elevated)] p-4 space-y-3 transition-colors hover:border-[var(--adm-accent)]/50"
                >
                  <span
                    aria-hidden="true"
                    className="absolute -left-[22px] top-5 h-2.5 w-2.5 rounded-full bg-[var(--adm-accent)] ring-4 ring-[var(--adm-elevated)]"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--adm-text)]">
                        <Calendar
                          className="w-3.5 h-3.5 text-[var(--adm-accent)] shrink-0"
                          strokeWidth={1.85}
                        />
                        <span className="tabular-nums">{formatDateID(visit.createdAt)}</span>
                      </span>
                      {visit.queueNumber && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[var(--adm-accent-soft)] text-[11px] font-mono-tech font-semibold tabular-nums text-[var(--adm-accent)]">
                          {formatQueueNumber(visit.queueNumber)}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onEditVisit(visit)}
                      className="inline-flex h-8 items-center gap-1.5 px-3 rounded-lg bg-[var(--adm-accent)] hover:bg-[var(--adm-accent-hover)] text-white dark:text-[#0E0F12] text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" strokeWidth={1.85} />
                      <span>Edit</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div className="bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] px-3 py-2.5 rounded-xl">
                      <span className="block text-[11px] font-medium text-[var(--adm-text-subtle)]">
                        Diagnosa
                      </span>
                      <span className="mt-0.5 block font-semibold text-[var(--adm-text)] break-words">
                        {visit.diagnosa}
                      </span>
                    </div>
                    <div className="bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] px-3 py-2.5 rounded-xl">
                      <span className="block text-[11px] font-medium text-[var(--adm-text-subtle)]">
                        Tindakan
                      </span>
                      <span className="mt-0.5 block font-semibold text-[var(--adm-text)] break-words">
                        {visit.tindakan}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--adm-text-muted)] pt-0.5">
                    <span>
                      Dokter:{' '}
                      <strong className="font-semibold text-[var(--adm-text)]">
                        {visit.dokterPenanggungJawab}
                      </strong>
                    </span>
                    {visit.resepObat && (
                      <span
                        className="truncate max-w-full sm:max-w-[240px]"
                        title={visit.resepObat}
                      >
                        Resep: {visit.resepObat}
                      </span>
                    )}
                  </div>

                  {visit.photos.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {visit.photos.map((photo, photoIdx) => (
                        <ClinicalPhotoThumb
                          key={`history-${photo.id}`}
                          src={photoSrc(photo)}
                          name={photo.fileName || `Foto ${photoIdx + 1}`}
                          size="sm"
                          onOpen={() => onOpenPhotoViewer(visit.photos, photoIdx)}
                          onUnavailable={() =>
                            toast.info('Pratinjau foto tidak tersedia saat ini.')
                          }
                        />
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      </AdminModal>

      {/* ============================================== EDIT LEGEND TEMPLATE MODAL */}
      <AdminModal
        open={Boolean(editingLegendLabel)}
        onClose={onCloseLegendEditor}
        className="max-w-sm p-6 space-y-5"
        labelledBy="emr-legend-title"
      >
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-[var(--adm-hairline)]">
          <div className="min-w-0">
            <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--adm-text-subtle)]">
              Edit Template Tanda
            </span>
            <h3
              id="emr-legend-title"
              className="mt-0.5 text-lg font-bold tracking-[-0.015em] text-[var(--adm-text)] truncate"
            >
              {editingLegendLabel || 'Template'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCloseLegendEditor}
            aria-label="Tutup"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] text-[var(--adm-text-muted)] hover:text-[var(--adm-text)] hover:border-[var(--adm-accent)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.85} />
          </button>
        </div>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="legend-label"
              className="block text-xs font-semibold text-[var(--adm-text)]"
            >
              Nama Template
            </label>
            <input
              id="legend-label"
              type="text"
              value={legendDraft.label}
              onChange={(e) =>
                onChangeLegendDraft({ ...legendDraft, label: e.target.value })
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter') onSaveLegendEdit()
              }}
              className="adm-recessed w-full h-11 px-4 rounded-xl text-sm focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="legend-color"
              className="block text-xs font-semibold text-[var(--adm-text)]"
            >
              Warna Tanda
            </label>
            <div className="flex items-center gap-3">
              <input
                id="legend-color"
                type="color"
                value={legendDraft.color}
                onChange={(e) =>
                  onChangeLegendDraft({ ...legendDraft, color: e.target.value })
                }
                className="h-10 w-10 rounded-xl border border-[var(--adm-hairline)] bg-transparent cursor-pointer"
              />
              <span className="font-mono-tech text-xs tabular-nums text-[var(--adm-text-muted)]">
                {legendDraft.color.toUpperCase()}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
          <button
            type="button"
            onClick={onCloseLegendEditor}
            className="h-10 flex-1 px-4 rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] text-xs font-semibold text-[var(--adm-text)] hover:border-[var(--adm-accent)] transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onSaveLegendEdit}
            className="h-10 flex-1 px-4 rounded-xl bg-[var(--adm-accent)] hover:bg-[var(--adm-accent-hover)] text-white dark:text-[#0E0F12] text-xs font-semibold transition-colors cursor-pointer"
          >
            Simpan Perubahan
          </button>
        </div>
      </AdminModal>
    </>
  )
}
