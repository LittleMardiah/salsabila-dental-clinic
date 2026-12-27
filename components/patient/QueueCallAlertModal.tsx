'use client'

import { useEffect } from 'react'
import { BellRing, CheckCircle2, Volume2, X } from 'lucide-react'
import { announceClinicCall } from '@/lib/clinic-voice'

interface QueueCallAlertModalProps {
  open: boolean
  queueLabel: string
  patientName: string
  isRecall?: boolean
  onClose: () => void
}

export default function QueueCallAlertModal({
  open,
  queueLabel,
  patientName,
  isRecall = false,
  onClose,
}: QueueCallAlertModalProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="queue-call-alert-title"
      className="fixed inset-0 z-[450] flex items-center justify-center p-4 sm:p-6 bg-black/55 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-sm rounded-[28px] border border-[#221A1B]/12 dark:border-[#F6EFEA]/12 bg-[#FFFDFC] dark:bg-[#191315] text-[#221A1B] dark:text-[#F6EFEA] p-6 sm:p-7 shadow-[0_28px_70px_-20px_rgba(0,0,0,0.45)] space-y-5 text-center">
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup pemberitahuan panggilan"
          className="absolute top-4 right-4 inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#F5EFEA] dark:bg-white/10 text-[#6B5D5F] dark:text-[#C9B9BC] hover:text-[#221A1B] dark:hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/12 border border-emerald-600/25 text-emerald-700 dark:text-emerald-300">
          <BellRing className="w-7 h-7" strokeWidth={1.85} />
        </div>

        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/12 border border-emerald-600/25 text-[11px] font-semibold uppercase tracking-[0.06em] text-emerald-800 dark:text-emerald-300">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400 animate-pulse" />
            <span>{isRecall ? 'Panggilan Ulang dari Klinik' : 'Giliran Anda Sekarang'}</span>
          </span>

          <h2
            id="queue-call-alert-title"
            className="pt-1 font-editorial text-5xl font-normal tracking-tight tabular-nums text-[#8B4F4F] dark:text-[#E5A6A6]"
          >
            {queueLabel}
          </h2>

          {patientName && (
            <p className="text-sm font-semibold text-[#221A1B] dark:text-[#F6EFEA]">
              {patientName}
            </p>
          )}

          <p className="text-xs sm:text-sm leading-relaxed text-[#6B5D5F] dark:text-[#C9B9BC] text-pretty pt-1">
            Silakan segera menuju ruang pemeriksaan{' '}
            <strong className="font-semibold text-[#221A1B] dark:text-[#F6EFEA]">
              Salsabila Dental Clinic
            </strong>
            .
          </p>
        </div>

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-11 inline-flex items-center justify-center gap-2 rounded-full bg-[#8B4F4F] hover:bg-[#7A4343] dark:bg-[#E5A6A6] dark:hover:bg-[#ECB8B8] text-[#FAF7F5] dark:text-[#120E0F] text-xs font-semibold transition-colors cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Saya Menuju Ruangan</span>
          </button>

          <button
            type="button"
            onClick={() => announceClinicCall(queueLabel, patientName, { vibrate: false, isRecall })}
            className="w-full min-h-10 inline-flex items-center justify-center gap-2 rounded-full border border-[#221A1B]/12 dark:border-[#F6EFEA]/15 bg-[#F5EFEA]/70 dark:bg-white/5 hover:border-[#8B4F4F] dark:hover:border-[#E5A6A6] text-xs font-medium text-[#221A1B] dark:text-[#F6EFEA] transition-colors cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5 text-[#8B4F4F] dark:text-[#E5A6A6]" />
            <span>Putar Ulang Suara Panggilan</span>
          </button>
        </div>
      </div>
    </div>
  )
}
