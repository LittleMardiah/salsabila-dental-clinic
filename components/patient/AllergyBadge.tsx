'use client'

import { AlertTriangle, ShieldCheck } from 'lucide-react'

const EMPTY_ALLERGY_PATTERNS = [
  /^(-|—|none|nil|n\/a|tidak|tdk)$/i,
  /^(tidak\s+ada|belum\s+ada|tanpa)\s*(catatan\s*)?(alergi(\s+obat)?)?\.?$/i,
]

export function hasClinicalAllergy(allergies: string | null | undefined): boolean {
  const value = (allergies || '').trim()
  if (!value) return false
  return !EMPTY_ALLERGY_PATTERNS.some((pattern) => pattern.test(value))
}

interface AllergyAlertBannerProps {
  allergies: string | null | undefined
  showEmpty?: boolean
  compact?: boolean
}

export default function AllergyAlertBanner({
  allergies,
  showEmpty = false,
  compact = false,
}: AllergyAlertBannerProps) {
  const hasAllergy = hasClinicalAllergy(allergies)
  const text = (allergies || '').trim()

  if (!hasAllergy && !showEmpty) return null

  if (!hasAllergy) {
    return (
      <div className="flex items-center gap-2.5 rounded-2xl border border-[var(--pp-hairline)] bg-[var(--pp-soft)] px-3.5 py-2.5 text-xs text-[var(--pp-secondary)]">
        <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" strokeWidth={1.8} />
        <span>
          <strong className="font-semibold text-[var(--pp-text)]">Alergi Obat:</strong>{' '}
          {text || 'Tidak ada catatan alergi obat'}
        </span>
      </div>
    )
  }

  return (
    <div
      role="status"
      className={`flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50/90 text-amber-950 dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-50 ${
        compact ? 'px-3.5 py-2.5' : 'px-4 py-3'
      }`}
    >
      <AlertTriangle
        className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300"
        strokeWidth={2}
      />
      <div className="min-w-0 space-y-0.5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-amber-800 dark:text-amber-300">
          Alergi Obat Tercatat
        </p>
        <p className="text-xs font-semibold leading-relaxed break-words text-amber-950 dark:text-amber-50">
          {text}
        </p>
      </div>
    </div>
  )
}
