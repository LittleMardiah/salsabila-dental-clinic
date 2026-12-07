'use client'

import { useMemo, useState } from 'react'
import type { PortalVisit } from '@/types/patient-portal'

const QUADRANTS = [
  {
    jaw: 'Rahang Atas',
    sides: [
      { id: 'ur', label: 'Kanan Atas', codes: ['18', '17', '16', '15', '14', '13', '12', '11'] },
      { id: 'ul', label: 'Kiri Atas', codes: ['21', '22', '23', '24', '25', '26', '27', '28'] },
    ],
  },
  {
    jaw: 'Rahang Bawah',
    sides: [
      { id: 'lr', label: 'Kanan Bawah', codes: ['48', '47', '46', '45', '44', '43', '42', '41'] },
      { id: 'll', label: 'Kiri Bawah', codes: ['31', '32', '33', '34', '35', '36', '37', '38'] },
    ],
  },
] as const

const POSITION_LABEL: Record<string, string> = {
  '1': 'Gigi Seri Tengah',
  '2': 'Gigi Seri Samping',
  '3': 'Gigi Taring',
  '4': 'Geraham Kecil Pertama',
  '5': 'Geraham Kecil Kedua',
  '6': 'Geraham Pertama',
  '7': 'Geraham Kedua',
  '8': 'Geraham Bungsu',
}

const QUADRANT_LABEL: Record<string, string> = {
  '1': 'Kanan Atas',
  '2': 'Kiri Atas',
  '3': 'Kiri Bawah',
  '4': 'Kanan Bawah',
}

function toothName(code: string) {
  return `${POSITION_LABEL[code[1]] || 'Gigi'} ${QUADRANT_LABEL[code[0]] || ''}`.trim()
}

function shortDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  return date.toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

type MarkedTooth = {
  label: string
  color: string
  visit: PortalVisit
}

/**
 * Read-only FDI 32-tooth chart. Selecting a tooth only updates local state, so
 * the detail panel changes in place without refetching or flickering.
 */
export default function ToothChart({ visits }: { visits: PortalVisit[] }) {
  const merged = useMemo(() => {
    const map = new Map<string, MarkedTooth>()
    for (const visit of visits) {
      const odontogram = visit.odontogram
      if (!odontogram) continue
      for (const [code, mark] of Object.entries(odontogram.marks)) {
        if (!map.has(code)) {
          map.set(code, { label: mark.label, color: mark.color, visit })
        }
      }
    }
    return map
  }, [visits])

  const [selected, setSelected] = useState<string>(() => {
    const first = merged.keys().next()
    return first.done ? '11' : first.value
  })
  const active = merged.get(selected)

  const renderTooth = (code: string) => {
    const isSelected = selected === code
    const mark = merged.get(code)
    return (
      <button
        key={code}
        type="button"
        onClick={() => setSelected(code)}
        aria-pressed={isSelected}
        aria-label={`Gigi ${code} — ${toothName(code)}${mark ? `, ${mark.label}` : ', sehat'}`}
        className={`flex h-11 min-h-[44px] sm:h-10 sm:min-h-[40px] w-full flex-col items-center justify-center rounded-xl font-mono-tech text-xs tabular-nums transition-[background-color,transform] duration-150 active:scale-[0.96] motion-reduce:active:scale-100 ${
          isSelected
            ? 'bg-[var(--pp-accent)] font-semibold text-[var(--pp-accent-ink)] shadow-sm'
            : mark
              ? 'border border-[var(--pp-hairline)] bg-[var(--pp-elevated)] font-medium text-[var(--pp-text)]'
              : 'bg-[var(--pp-soft)] font-medium text-[var(--pp-secondary)] hover:opacity-85'
        }`}
      >
        <span>{code}</span>
        {mark ? (
          <span
            className="mt-0.5 h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: isSelected ? 'currentColor' : mark.color }}
          />
        ) : null}
      </button>
    )
  }

  return (
    <section className="pp-card space-y-3.5 rounded-[26px] p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-[var(--pp-text)]">Peta Kondisi Gigi (32 Gigi)</span>
        <span className="text-xs text-[var(--pp-muted)]">Ketuk nomor gigi</span>
      </div>

      <div className="space-y-3">
        {QUADRANTS.map((row, rowIndex) => (
          <div
            key={row.jaw}
            className={rowIndex > 0 ? 'border-t border-[var(--pp-hairline)] pt-3 space-y-2' : 'space-y-2'}
          >
            <p className="text-xs font-semibold text-[var(--pp-text)]">{row.jaw}</p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {row.sides.map((side, sideIndex) => (
                <div
                  key={side.id}
                  className={`rounded-2xl border border-[var(--pp-hairline)] bg-[var(--pp-bg)] p-2.5 ${
                    sideIndex === 1 ? 'sm:border-l-[var(--pp-hairline)]' : ''
                  }`}
                >
                  <p className="mb-2 text-xs font-medium text-[var(--pp-muted)]">{side.label}</p>
                  <div className="grid grid-cols-4 gap-1.5">{side.codes.map(renderTooth)}</div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="min-h-[74px] rounded-2xl border border-[var(--pp-hairline)] bg-[var(--pp-soft)] p-3.5 transition-opacity duration-200">
        <div className="flex items-start justify-between gap-2">
          <span className="text-xs font-semibold tabular-nums text-[var(--pp-text)]">
            Gigi #{selected} • {toothName(selected)}
          </span>
          {active ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--pp-hairline)] bg-[var(--pp-elevated)] px-2.5 py-0.5 text-xs font-semibold text-[var(--pp-text)]">
              <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: active.color }} />
              {active.label}
            </span>
          ) : (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-400 shrink-0" />
              Sehat
            </span>
          )}
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-pretty text-[var(--pp-secondary)]">
          {active
            ? `${active.visit.diagnosa} — ${active.visit.tindakan} (${shortDate(active.visit.createdAt)}). Catatan dokter tersimpan pada riwayat kunjungan di bawah.`
            : 'Tidak ditemukan karies maupun riwayat tindakan klinis pada gigi ini.'}
        </p>
      </div>

      {merged.size > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {Array.from(new Map(Array.from(merged.values()).map((item) => [item.label, item])).values()).map(
            (item) => (
              <span
                key={item.label}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--pp-hairline)] px-2.5 py-0.5 text-xs text-[var(--pp-secondary)]"
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: item.color }} />
                {item.label}
              </span>
            )
          )}
        </div>
      ) : null}
    </section>
  )
}
