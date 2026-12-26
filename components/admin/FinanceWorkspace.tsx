'use client'

import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  Banknote,
  Calculator,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Minus,
  Receipt,
  RefreshCw,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { formatQueueNumber, formatRupiah } from '@/lib/ui-theme'
import type {
  FinanceAnalyticsPayload,
  FinanceDemoScenario,
  FinancePeriod,
  TransactionItem,
} from '@/lib/dashboard-types'

export interface ReconcileHistoryItem {
  id: number
  date: string
  totalRecorded: number
  adminId: string
  notes?: string | null
  reconciledAt?: string
}

interface FinanceWorkspaceProps {
  subView: 'overview' | 'reconcile'
  onSetSubView: (view: 'overview' | 'reconcile') => void
  financeTab: 'pending' | 'confirmed'
  onSetFinanceTab: (tab: 'pending' | 'confirmed') => void
  financeLoading: boolean
  analytics: FinanceAnalyticsPayload | null
  analyticsLoading: boolean
  isDemo?: boolean
  demoScenario?: FinanceDemoScenario
  onChangeDemoScenario?: (scenario: FinanceDemoScenario) => void
  transactions: TransactionItem[]
  pendingTrx: TransactionItem[]
  confirmedTrx: TransactionItem[]
  confirmedRevenue: number
  pendingRevenue: number
  systemTotal: number
  cashSystemTotal: number
  digitalSystemTotal: number
  physicalCash: string
  onChangePhysicalCash: (digits: string) => void
  reconcileNotes: string
  onChangeReconcileNotes: (notes: string) => void
  variance: number
  reconcileHistory: ReconcileHistoryItem[]
  onRefresh: () => void
  onOpenReconcile: () => void
  onOpenPayment: (trx: TransactionItem) => void
  onOpenInvoice: (trx: TransactionItem) => void
  onRequestReconcile: () => void
}

const PERIOD_OPTIONS: { id: FinancePeriod; label: string }[] = [
  { id: 'daily', label: 'Harian' },
  { id: 'weekly', label: 'Mingguan' },
  { id: 'monthly', label: 'Bulanan' },
]

const DEMO_SCENARIOS: { id: FinanceDemoScenario; label: string; hint: string }[] = [
  { id: 'growth', label: 'Klinik Ramai', hint: '+18%' },
  { id: 'steady', label: 'Normal / Stabil', hint: '+2%' },
  { id: 'slow', label: 'Sedang Sepi', hint: '-14%' },
]

function formatDateTime(value: string | null | undefined) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return `${d.toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })} · ${d.toLocaleTimeString('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
  })}`
}

function formatDateShort(value: string | null | undefined) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function formatCompactRupiah(amount: number): string {
  if (amount <= 0) return 'Rp 0'
  if (amount >= 1_000_000) {
    const jt = amount / 1_000_000
    return `Rp ${jt % 1 === 0 ? jt.toFixed(0) : jt.toFixed(1).replace('.', ',')} jt`
  }
  if (amount >= 1_000) {
    return `Rp ${Math.round(amount / 1_000)} rb`
  }
  return formatRupiah(amount)
}

function niceChartCeiling(maxValue: number): number {
  if (maxValue <= 0) return 1_000_000
  const padded = maxValue * 1.15
  const magnitude = Math.pow(10, Math.floor(Math.log10(padded)))
  const normalized = padded / magnitude
  const step = normalized <= 1.5 ? 1.5 : normalized <= 2 ? 2 : normalized <= 3 ? 3 : normalized <= 5 ? 5 : normalized <= 8 ? 8 : 10
  return Math.ceil(step * magnitude)
}

/** Build a calm, monotone cubic Bezier SVG path through data coordinates (no overshoots). */
function buildSmoothSplinePath(coords: { x: number; y: number }[]): string {
  if (coords.length === 0) return ''
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`

  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`
  for (let i = 0; i < coords.length - 1; i += 1) {
    const p0 = coords[i === 0 ? i : i - 1]
    const p1 = coords[i]
    const p2 = coords[i + 1]
    const p3 = coords[i + 2 < coords.length ? i + 2 : i + 1]

    const tension = 0.2
    const cp1x = p1.x + (p2.x - p0.x) * tension
    const cp1y = p1.y + (p2.y - p0.y) * tension
    const cp2x = p2.x - (p3.x - p1.x) * tension
    const cp2y = p2.y - (p3.y - p1.y) * tension

    // Clamp control points vertically so the curve stays strictly within [min, max] bounds of segment.
    const minY = Math.min(p1.y, p2.y)
    const maxY = Math.max(p1.y, p2.y)
    const safeCp1y = Math.min(maxY, Math.max(minY, cp1y))
    const safeCp2y = Math.min(maxY, Math.max(minY, cp2y))

    d += ` C ${cp1x.toFixed(1)} ${safeCp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${safeCp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`
  }
  return d
}

function digitsOnly(value: string) {
  return value.replace(/\D/g, '')
}

function formatPlainNumber(digits: string) {
  const numeric = parseInt(digits || '0', 10)
  return Number.isNaN(numeric) ? '0' : numeric.toLocaleString('id-ID')
}

export default function FinanceWorkspace({
  subView,
  onSetSubView,
  financeTab,
  onSetFinanceTab,
  financeLoading,
  analytics,
  analyticsLoading,
  isDemo = false,
  demoScenario = 'growth',
  onChangeDemoScenario,
  transactions,
  pendingTrx,
  confirmedTrx,
  confirmedRevenue,
  pendingRevenue,
  systemTotal,
  cashSystemTotal,
  digitalSystemTotal,
  physicalCash,
  onChangePhysicalCash,
  reconcileNotes,
  onChangeReconcileNotes,
  variance,
  reconcileHistory,
  onRefresh,
  onOpenReconcile,
  onOpenPayment,
  onOpenInvoice,
  onRequestReconcile,
}: FinanceWorkspaceProps) {
  const [period, setPeriod] = useState<FinancePeriod>('daily')
  const [selectedPointKey, setSelectedPointKey] = useState<string | null>(null)

  const activeSummary = analytics ? analytics[period] : null

  useEffect(() => {
    if (!activeSummary || activeSummary.points.length === 0) {
      setSelectedPointKey(null)
      return
    }
    setSelectedPointKey(activeSummary.points[activeSummary.points.length - 1].key)
  }, [activeSummary])

  /* ================================================================ OVERVIEW */
  if (subView === 'overview') {
    const activeRows = financeTab === 'pending' ? pendingTrx : confirmedTrx
    const hasConfirmedRevenue = confirmedRevenue > 0
    const hasPendingInvoices = pendingTrx.length > 0

    const points = activeSummary?.points || []
    const rawMax = Math.max(...points.map((p) => p.revenue), 0)
    const chartMax = niceChartCeiling(rawMax)
    const activeIndex = Math.max(
      0,
      points.findIndex((p) => p.key === selectedPointKey)
    )
    const activePoint = points[activeIndex] || points[points.length - 1] || null

    // Smooth SVG Area Chart geometry
    const svgW = 680
    const svgH = 208
    const padLeft = 12
    const padRight = 14
    const padTop = 18
    const padBottom = 16
    const plotW = svgW - padLeft - padRight
    const plotH = svgH - padTop - padBottom

    const coords = points.map((pt, idx) => {
      const x =
        points.length <= 1
          ? padLeft + plotW / 2
          : padLeft + (idx / (points.length - 1)) * plotW
      const ratio = chartMax > 0 ? Math.min(1, Math.max(0, pt.revenue / chartMax)) : 0
      const y = padTop + plotH - ratio * plotH
      return { x, y, pt }
    })

    const linePath = buildSmoothSplinePath(coords)
    const areaPath =
      coords.length > 0
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
        : ''
    const activeCoord = coords[activeIndex] || coords[coords.length - 1] || null
    const yTicks = [1, 0.66, 0.33, 0].map((frac) => ({
      value: Math.round(chartMax * frac),
      y: padTop + plotH - frac * plotH,
    }))

    const totalSplit = (activeSummary?.cashTotal || 0) + (activeSummary?.transferTotal || 0)
    const cashSharePct =
      totalSplit > 0 ? Math.round(((activeSummary?.cashTotal || 0) / totalSplit) * 100) : 0
    const transferSharePct = totalSplit > 0 ? 100 - cashSharePct : 0

    const renderEmptyLedger = () => (
      <div className="py-10 px-6 text-center max-w-md mx-auto">
        <div className="w-10 h-10 mx-auto rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] flex items-center justify-center text-[var(--adm-text-subtle)]">
          <Receipt className="w-5 h-5" strokeWidth={1.75} />
        </div>
        <h3 className="mt-3 text-base font-semibold text-[var(--adm-text)]">
          {financeTab === 'pending'
            ? 'Tidak ada tagihan menunggu'
            : 'Belum ada transaksi lunas'}
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-[var(--adm-text-muted)] text-pretty">
          {financeTab === 'pending'
            ? 'Tidak ada transaksi menunggu pembayaran hari ini.'
            : 'Tidak ada transaksi lunas hari ini.'}
        </p>
      </div>
    )

    return (
      <div className="space-y-5 sm:space-y-6 adm-panel-shift">
        {/* Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--adm-text-subtle)]">
              Manajemen Finansial
            </span>
            <h1 className="mt-0.5 text-2xl font-bold tracking-[-0.02em] text-[var(--adm-text)]">
              Keuangan Klinik
            </h1>
          </div>

          <button
            type="button"
            onClick={onOpenReconcile}
            className="group inline-flex items-center justify-center gap-2 h-10 px-4 sm:px-5 rounded-xl border border-[var(--adm-hairline)] bg-[var(--adm-elevated)] hover:border-[var(--adm-accent)] text-sm font-medium text-[var(--adm-text)] transition-[border-color,color,transform] duration-150 active:scale-[0.98] motion-reduce:active:scale-100 cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Calculator
              className="w-4 h-4 text-[var(--adm-text-muted)] group-hover:text-[var(--adm-accent)] transition-colors shrink-0"
              strokeWidth={1.85}
            />
            <span>Rekonsiliasi Hari Ini</span>
          </button>
        </div>

        {/* Demo-Only Scenario Switcher ("Demo dalam Demo") */}
        {isDemo && onChangeDemoScenario && (
          <div className="adm-card rounded-2xl px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 border-dashed">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[var(--adm-text)]">
                Simulasi Kondisi Klinik (Khusus Demo)
              </p>
              <p className="text-[11px] text-[var(--adm-text-muted)]">
                Ubah skenario untuk melihat tampilan grafik &amp; rekap saat klinik ramai, normal,
                atau sedang sepi.
              </p>
            </div>
            <div
              role="group"
              aria-label="Pilih skenario simulasi keuangan"
              className="adm-track inline-flex flex-wrap items-center p-1 rounded-xl gap-1 shrink-0"
            >
              {DEMO_SCENARIOS.map((item) => {
                const active = demoScenario === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onChangeDemoScenario(item.id)}
                    aria-pressed={active}
                    className={`inline-flex h-8 items-center gap-1.5 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'adm-pill-active text-[var(--adm-text)]'
                        : 'border border-transparent text-[var(--adm-text-muted)] hover:text-[var(--adm-text)]'
                    }`}
                  >
                    <span>{item.label}</span>
                    <span
                      className={`font-mono-tech text-[11px] tabular-nums ${
                        item.id === 'growth'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : item.id === 'slow'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-[var(--adm-text-subtle)]'
                      }`}
                    >
                      {item.hint}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* 3-Card Financial KPI Row */}
        <section
          aria-label="Ringkasan keuangan hari ini"
          className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4"
        >
          {/* Card 1: Total Pendapatan Lunas */}
          <div className="adm-card rounded-2xl p-4 flex flex-col justify-between gap-2.5 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--adm-text-muted)] truncate">
                Total Pendapatan Lunas
              </span>
              <span
                className={`inline-flex h-8 w-8 shrink-0 rounded-xl border items-center justify-center ${
                  hasConfirmedRevenue
                    ? 'bg-emerald-500/10 border-emerald-600/20 text-emerald-600 dark:text-emerald-400'
                    : 'bg-[var(--adm-recessed)] border-[var(--adm-hairline)] text-[var(--adm-text-muted)]'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" strokeWidth={1.8} />
              </span>
            </div>
            <div className="min-w-0">
              <div
                className={`text-2xl font-semibold tabular-nums leading-tight truncate ${
                  hasConfirmedRevenue
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-[var(--adm-text)]'
                }`}
              >
                {formatRupiah(confirmedRevenue)}
              </div>
              <p className="mt-1 text-xs text-[var(--adm-text-subtle)] tabular-nums truncate">
                {confirmedTrx.length} transaksi terkonfirmasi hari ini
              </p>
            </div>
          </div>

          {/* Card 2: Menunggu Pembayaran */}
          <div className="adm-card rounded-2xl p-4 flex flex-col justify-between gap-2.5 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--adm-text-muted)] truncate">
                Menunggu Pembayaran
              </span>
              <span
                className={`inline-flex h-8 w-8 shrink-0 rounded-xl border items-center justify-center ${
                  hasPendingInvoices
                    ? 'bg-[var(--adm-accent-soft)] border-[var(--adm-accent)]/20 text-[var(--adm-accent)]'
                    : 'bg-[var(--adm-recessed)] border-[var(--adm-hairline)] text-[var(--adm-text-muted)]'
                }`}
              >
                <Clock className="w-4 h-4" strokeWidth={1.8} />
              </span>
            </div>
            <div className="min-w-0">
              <div
                className={`text-2xl font-semibold tabular-nums leading-tight truncate ${
                  hasPendingInvoices ? 'text-[var(--adm-accent)]' : 'text-[var(--adm-text)]'
                }`}
              >
                {formatRupiah(pendingRevenue)}
              </div>
              <p className="mt-1 text-xs text-[var(--adm-text-subtle)] tabular-nums truncate">
                {pendingTrx.length} tagihan belum dibayar
              </p>
            </div>
          </div>

          {/* Card 3: Total Transaksi Hari Ini */}
          <div className="adm-card rounded-2xl p-4 flex flex-col justify-between gap-2.5 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--adm-text-muted)] truncate">
                Total Transaksi Hari Ini
              </span>
              <span className="inline-flex h-8 w-8 shrink-0 rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] items-center justify-center text-[var(--adm-text-muted)]">
                <Receipt className="w-4 h-4" strokeWidth={1.8} />
              </span>
            </div>
            <div className="min-w-0">
              <div className="text-2xl font-semibold tabular-nums leading-tight text-[var(--adm-text)]">
                {String(transactions.length).padStart(2, '0')}
              </div>
              <p className="mt-1 text-xs text-[var(--adm-text-subtle)] tabular-nums truncate">
                {confirmedTrx.length} lunas · {pendingTrx.length} menunggu
              </p>
            </div>
          </div>
        </section>

        {/* Calm Revenue Progress Chart Card (Harian · Mingguan · Bulanan) */}
        <section
          aria-label="Perkembangan pendapatan klinik"
          className="adm-card rounded-2xl p-4 sm:p-5 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--adm-text-subtle)]">
                Perkembangan Pendapatan Lunas
              </span>
              <div className="flex flex-wrap items-baseline gap-2.5">
                <h2 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] tabular-nums text-[var(--adm-text)]">
                  {analyticsLoading && !activeSummary
                    ? 'Memuat...'
                    : formatRupiah(activeSummary?.currentTotal || 0)}
                </h2>

                {activeSummary && activeSummary.percentChange !== null ? (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-semibold tabular-nums border ${
                      activeSummary.percentChange > 0
                        ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border-emerald-600/20'
                        : activeSummary.percentChange < 0
                          ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-600/20'
                          : 'bg-[var(--adm-recessed)] text-[var(--adm-text-muted)] border-[var(--adm-hairline)]'
                    }`}
                  >
                    {activeSummary.percentChange > 0 ? (
                      <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                    ) : activeSummary.percentChange < 0 ? (
                      <TrendingDown className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Minus className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>
                      {activeSummary.percentChange > 0
                        ? `Naik +${activeSummary.percentChange}%`
                        : activeSummary.percentChange < 0
                          ? `Turun ${Math.abs(activeSummary.percentChange)}%`
                          : 'Stabil 0%'}
                    </span>
                  </span>
                ) : (
                  <span className="text-xs text-[var(--adm-text-subtle)]">
                    Belum ada periode pembanding
                  </span>
                )}
              </div>
              {activeSummary && (
                <p className="text-xs text-[var(--adm-text-muted)] tabular-nums">
                  {activeSummary.confirmedCount} transaksi lunas · {activeSummary.comparisonLabel}
                </p>
              )}
            </div>

            {/* Period Switcher */}
            <div
              role="tablist"
              aria-label="Rentang waktu grafik pendapatan"
              className="adm-track inline-flex items-center p-1 rounded-xl gap-1 self-start shrink-0"
            >
              {PERIOD_OPTIONS.map((opt) => {
                const active = period === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setPeriod(opt.id)}
                    className={`h-8 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'adm-pill-active text-[var(--adm-text)]'
                        : 'border border-transparent text-[var(--adm-text-muted)] hover:text-[var(--adm-text)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Calm Smooth Area / Spline Chart */}
          {analyticsLoading && points.length === 0 ? (
            <div className="h-52 rounded-xl bg-[var(--adm-recessed)]/50 flex items-center justify-center text-xs text-[var(--adm-text-muted)]">
              Memuat grafik perkembangan...
            </div>
          ) : (
            <div className="space-y-3.5">
              {/* Single Calm Inline Readout for Active Point */}
              {activePoint && (
                <div className="adm-recessed rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2 h-2 rounded-full bg-[var(--adm-accent)] shrink-0" />
                    <span className="font-semibold text-[var(--adm-text)]">
                      {activePoint.sublabel}
                    </span>
                    <span className="text-[var(--adm-text-subtle)] tabular-nums">
                      · {activePoint.count} transaksi lunas
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 tabular-nums">
                    <span className="font-semibold text-sm text-[var(--adm-text)]">
                      {formatRupiah(activePoint.revenue)}
                    </span>
                    <span className="hidden sm:inline text-[var(--adm-text-subtle)]">
                      Tunai {formatCompactRupiah(activePoint.cash)} · Transfer{' '}
                      {formatCompactRupiah(activePoint.transfer)}
                    </span>
                  </div>
                </div>
              )}

              {/* Smooth Area Chart Canvas */}
              <div className="flex items-stretch gap-2.5 sm:gap-3 pt-1">
                {/* Quiet Left Y-Axis Scale */}
                <div
                  aria-hidden="true"
                  className="hidden sm:flex flex-col justify-between py-3 text-right shrink-0 w-16 font-mono-tech text-[10px] tabular-nums text-[var(--adm-text-subtle)] select-none"
                >
                  {yTicks.map((tick) => (
                    <span key={tick.y} className="leading-none">
                      {formatCompactRupiah(tick.value)}
                    </span>
                  ))}
                </div>

                {/* Responsive Spline SVG + X-Axis Labels */}
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="relative w-full h-44 sm:h-52">
                    <svg
                      viewBox={`0 0 ${svgW} ${svgH}`}
                      preserveAspectRatio="none"
                      className="w-full h-full overflow-visible"
                      role="img"
                      aria-label="Grafik perkembangan pendapatan klinik"
                    >
                      <defs>
                        <linearGradient id="salsa-rev-area" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="var(--adm-accent)" stopOpacity="0.22" />
                          <stop offset="78%" stopColor="var(--adm-accent)" stopOpacity="0.04" />
                          <stop offset="100%" stopColor="var(--adm-accent)" stopOpacity="0" />
                        </linearGradient>
                      </defs>

                      {/* Soft Horizontal Hairline Grid */}
                      {yTicks.map((tick, idx) => (
                        <line
                          key={tick.y}
                          x1={padLeft}
                          x2={svgW - padRight}
                          y1={tick.y}
                          y2={tick.y}
                          stroke="var(--adm-hairline)"
                          strokeWidth="1"
                          strokeDasharray={idx === yTicks.length - 1 ? undefined : '3 5'}
                        />
                      ))}

                      {/* Smooth Area Fill */}
                      {areaPath && (
                        <path
                          d={areaPath}
                          fill="url(#salsa-rev-area)"
                          className="transition-[d] duration-300 motion-reduce:transition-none"
                        />
                      )}

                      {/* Smooth Curve Stroke */}
                      {linePath && (
                        <path
                          d={linePath}
                          fill="none"
                          stroke="var(--adm-accent)"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          vectorEffect="non-scaling-stroke"
                        />
                      )}

                      {/* Active Point Vertical Hairline Guide */}
                      {activeCoord && (
                        <line
                          x1={activeCoord.x}
                          x2={activeCoord.x}
                          y1={padTop}
                          y2={padTop + plotH}
                          stroke="var(--adm-accent)"
                          strokeOpacity="0.32"
                          strokeWidth="1"
                          strokeDasharray="3 4"
                          vectorEffect="non-scaling-stroke"
                        />
                      )}

                      {/* Wide Invisible Hover/Tap Columns for Effortless Scrubbing */}
                      {coords.map(({ x, pt }, idx) => {
                        const prevX = idx > 0 ? coords[idx - 1].x : padLeft
                        const nextX = idx < coords.length - 1 ? coords[idx + 1].x : svgW - padRight
                        const left = idx === 0 ? 0 : (prevX + x) / 2
                        const right = idx === coords.length - 1 ? svgW : (x + nextX) / 2
                        return (
                          <rect
                            key={`hit-${pt.key}`}
                            x={left}
                            y={0}
                            width={Math.max(12, right - left)}
                            height={svgH}
                            fill="transparent"
                            className="cursor-pointer"
                            onMouseEnter={() => setSelectedPointKey(pt.key)}
                            onClick={() => setSelectedPointKey(pt.key)}
                          />
                        )
                      })}
                    </svg>

                    {/* Crisp Aspect-Safe Circular Dots Overlay */}
                    <div className="pointer-events-none absolute inset-0">
                      {coords.map(({ x, y, pt }) => {
                        const isSelected = activePoint?.key === pt.key
                        const leftPct = (x / svgW) * 100
                        const topPct = (y / svgH) * 100
                        return (
                          <span
                            key={`dot-${pt.key}`}
                            style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                            className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-200 motion-reduce:transition-none ${
                              isSelected
                                ? 'h-3 w-3 bg-[var(--adm-elevated)] ring-[2.5px] ring-[var(--adm-accent)] shadow-[0_0_0_5px_rgba(184,107,119,0.16)]'
                                : 'h-1.5 w-1.5 bg-[var(--adm-accent)]/55'
                            }`}
                          />
                        )
                      })}
                    </div>
                  </div>

                  {/* Clean X-Axis Interactive Period Labels */}
                  <div
                    className="grid gap-1"
                    style={{
                      gridTemplateColumns: `repeat(${Math.max(points.length, 1)}, minmax(0, 1fr))`,
                    }}
                  >
                    {points.map((point) => {
                      const isSelected = activePoint?.key === point.key
                      return (
                        <button
                          key={`lbl-${point.key}`}
                          type="button"
                          onClick={() => setSelectedPointKey(point.key)}
                          onMouseEnter={() => setSelectedPointKey(point.key)}
                          aria-label={`${point.sublabel}: ${formatRupiah(point.revenue)}`}
                          className={`py-1 rounded-lg text-[11px] truncate text-center transition-colors cursor-pointer ${
                            isSelected
                              ? 'font-semibold text-[var(--adm-accent)] bg-[var(--adm-accent-soft)]/70'
                              : 'font-medium text-[var(--adm-text-muted)] hover:text-[var(--adm-text)]'
                          }`}
                        >
                          {point.label}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>

              {/* Payment Method Split Strip */}
              <div className="pt-3 border-t border-[var(--adm-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-4 tabular-nums">
                  <span className="inline-flex items-center gap-1.5 text-[var(--adm-text-muted)]">
                    <Banknote className="w-3.5 h-3.5 text-[var(--adm-accent)]" strokeWidth={1.85} />
                    <span>Tunai:</span>
                    <strong className="font-semibold text-[var(--adm-text)]">
                      {formatRupiah(activeSummary?.cashTotal || 0)}
                    </strong>
                    {totalSplit > 0 && (
                      <span className="text-[var(--adm-text-subtle)]">({cashSharePct}%)</span>
                    )}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[var(--adm-text-muted)]">
                    <CreditCard
                      className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400"
                      strokeWidth={1.85}
                    />
                    <span>Digital / Transfer:</span>
                    <strong className="font-semibold text-[var(--adm-text)]">
                      {formatRupiah(activeSummary?.transferTotal || 0)}
                    </strong>
                    {totalSplit > 0 && (
                      <span className="text-[var(--adm-text-subtle)]">({transferSharePct}%)</span>
                    )}
                  </span>
                </div>

                {totalSplit > 0 && (
                  <div className="w-full sm:w-44 h-2 rounded-full bg-[var(--adm-recessed)] overflow-hidden flex shrink-0">
                    <div
                      className="h-full bg-[var(--adm-accent)] transition-[width] duration-300"
                      style={{ width: `${cashSharePct}%` }}
                    />
                    <div
                      className="h-full bg-emerald-500/75 transition-[width] duration-300"
                      style={{ width: `${transferSharePct}%` }}
                    />
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Integrated Transaction Ledger Card */}
        <section className="adm-card rounded-2xl overflow-hidden">
          {/* Header Filter Bar */}
          <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--adm-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--adm-text-subtle)]">
                Buku Kas Harian
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5">
              <div
                role="tablist"
                aria-label="Filter status transaksi"
                className="bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] inline-flex items-center p-1 rounded-xl gap-1"
              >
                {[
                  { id: 'pending' as const, label: 'Menunggu', count: pendingTrx.length },
                  { id: 'confirmed' as const, label: 'Lunas', count: confirmedTrx.length },
                ].map((tab) => {
                  const active = financeTab === tab.id
                  const highlightCount =
                    tab.count > 0 && (tab.id === 'pending' || active)
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => onSetFinanceTab(tab.id)}
                      className={`inline-flex h-8 items-center gap-1.5 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'adm-pill-active text-[var(--adm-text)]'
                          : 'border border-transparent text-[var(--adm-text-muted)] hover:text-[var(--adm-text)]'
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span
                        className={`font-mono-tech text-[11px] tabular-nums px-1.5 py-0.5 rounded-md ${
                          highlightCount
                            ? tab.id === 'pending'
                              ? 'bg-[var(--adm-accent-soft)] text-[var(--adm-accent)]'
                              : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400'
                            : 'bg-[var(--adm-elevated)]/70 text-[var(--adm-text-subtle)]'
                        }`}
                      >
                        {tab.count}
                      </span>
                    </button>
                  )
                })}
              </div>

              <button
                type="button"
                onClick={onRefresh}
                disabled={financeLoading}
                className="group inline-flex h-9 items-center gap-1.5 px-3.5 rounded-xl bg-[var(--adm-elevated)] border border-[var(--adm-hairline)] hover:border-[var(--adm-accent)] text-xs font-semibold text-[var(--adm-text)] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 transition-colors ${
                    financeLoading
                      ? 'animate-spin text-[var(--adm-accent)]'
                      : 'text-[var(--adm-text-muted)] group-hover:text-[var(--adm-accent)]'
                  }`}
                  strokeWidth={1.85}
                />
                <span>Muat Ulang</span>
              </button>
            </div>
          </div>

          {/* Mobile Transaction Cards (< md) */}
          <div className="md:hidden divide-y divide-[var(--adm-hairline)]">
            {financeLoading ? (
              <div className="py-10 text-center text-xs text-[var(--adm-text-muted)]">
                Memuat transaksi...
              </div>
            ) : activeRows.length === 0 ? (
              renderEmptyLedger()
            ) : (
              activeRows.map((trx) => (
                <article key={trx.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="font-mono-tech text-xs font-bold tabular-nums text-[var(--adm-accent)]">
                        {formatQueueNumber(trx.queue.queueNumber)}
                      </span>
                      <h3 className="mt-0.5 text-sm font-semibold text-[var(--adm-text)] break-words">
                        {trx.patient.name}
                      </h3>
                      <p className="text-[11px] text-[var(--adm-text-subtle)]">
                        {trx.paymentMethod === 'CASH'
                          ? 'Tunai'
                          : trx.paymentMethod === 'TRANSFER'
                            ? 'Digital / Transfer'
                            : 'Metode belum dipilih'}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-semibold text-sm tabular-nums whitespace-nowrap text-[var(--adm-text)]">
                        {formatRupiah(trx.amount)}
                      </div>
                      <div className="mt-0.5 text-[11px] font-mono-tech tabular-nums text-[var(--adm-text-subtle)]">
                        {formatDateTime(trx.createdAt)}
                      </div>
                    </div>
                  </div>

                  {trx.status === 'PENDING' ? (
                    <button
                      type="button"
                      onClick={() => onOpenPayment(trx)}
                      className="h-9 w-full rounded-xl bg-[var(--adm-accent)] hover:bg-[var(--adm-accent-hover)] text-white dark:text-[#0E0F12] text-xs font-semibold transition-[background-color,transform] duration-150 active:scale-[0.98] motion-reduce:active:scale-100 cursor-pointer"
                    >
                      Konfirmasi Bayar
                    </button>
                  ) : (
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border border-emerald-600/20 text-xs font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Lunas</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenInvoice(trx)}
                        className="inline-flex h-9 items-center gap-1.5 px-3.5 rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] hover:border-[var(--adm-accent)] text-xs font-semibold text-[var(--adm-text)] transition-colors cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5 text-[var(--adm-accent)]" />
                        <span>Kwitansi</span>
                      </button>
                    </div>
                  )}
                </article>
              ))
            )}
          </div>

          {/* Desktop & Tablet Transaction Ledger (md+) */}
          <div className="hidden md:block w-full overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[var(--adm-recessed)] border-b border-[var(--adm-hairline)] text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--adm-text-subtle)]">
                  <th className="py-2.5 pl-5 pr-3 w-[112px] whitespace-nowrap">No. Antrean</th>
                  <th className="py-2.5 px-3">Nama Pasien</th>
                  <th className="py-2.5 px-3 w-[176px] whitespace-nowrap">Tanggal</th>
                  <th className="py-2.5 px-3 w-[160px] text-right whitespace-nowrap">
                    Total Tagihan
                  </th>
                  <th className="py-2.5 pl-3 pr-5 w-[204px] text-right whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--adm-hairline)]">
                {financeLoading ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-12 text-center text-xs text-[var(--adm-text-muted)]"
                    >
                      Memuat transaksi...
                    </td>
                  </tr>
                ) : activeRows.length === 0 ? (
                  <tr>
                    <td colSpan={5}>{renderEmptyLedger()}</td>
                  </tr>
                ) : (
                  activeRows.map((trx) => (
                    <tr
                      key={trx.id}
                      className="transition-colors duration-150 hover:bg-[var(--adm-surface-hover)]"
                    >
                      <td className="py-3 pl-5 pr-3 align-middle whitespace-nowrap font-mono-tech text-xs font-bold tabular-nums text-[var(--adm-accent)]">
                        {formatQueueNumber(trx.queue.queueNumber)}
                      </td>
                      <td className="py-3 px-3 align-middle min-w-[200px]">
                        <div className="font-semibold text-sm text-[var(--adm-text)]">
                          {trx.patient.name}
                        </div>
                        <div className="mt-0.5 text-xs text-[var(--adm-text-subtle)]">
                          {trx.paymentMethod === 'CASH'
                            ? 'Tunai'
                            : trx.paymentMethod === 'TRANSFER'
                              ? 'Digital / Transfer'
                              : 'Metode belum dipilih'}
                          {trx.queue.procedure ? ` · ${trx.queue.procedure}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-3 align-middle whitespace-nowrap font-mono-tech text-xs tabular-nums text-[var(--adm-text-muted)]">
                        {formatDateTime(trx.createdAt)}
                      </td>
                      <td className="py-3 px-3 align-middle text-right whitespace-nowrap font-semibold tabular-nums text-[var(--adm-text)]">
                        {formatRupiah(trx.amount)}
                      </td>
                      <td className="py-3 pl-3 pr-5 align-middle text-right whitespace-nowrap">
                        {trx.status === 'PENDING' ? (
                          <button
                            type="button"
                            onClick={() => onOpenPayment(trx)}
                            className="inline-flex h-8 items-center justify-center px-3.5 rounded-lg bg-[var(--adm-accent)] hover:bg-[var(--adm-accent-hover)] text-white dark:text-[#0E0F12] text-xs font-semibold transition-[background-color,transform] duration-150 active:scale-[0.98] motion-reduce:active:scale-100 cursor-pointer whitespace-nowrap"
                          >
                            Konfirmasi Bayar
                          </button>
                        ) : (
                          <div className="inline-flex items-center justify-end gap-2">
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border border-emerald-600/20 text-[11px] font-semibold whitespace-nowrap">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Lunas</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => onOpenInvoice(trx)}
                              className="inline-flex h-8 items-center gap-1.5 px-3 rounded-lg bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] hover:border-[var(--adm-accent)] text-xs font-semibold text-[var(--adm-text)] transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <FileText className="w-3.5 h-3.5 text-[var(--adm-accent)]" />
                              <span>Kwitansi</span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Subtle Operational Footnote */}
          {transactions.length === 0 && !financeLoading && (
            <div className="px-5 py-3 border-t border-[var(--adm-hairline)] bg-[var(--adm-recessed)]/50 text-xs text-[var(--adm-text-muted)]">
              Transaksi dibuat otomatis saat antrean pasien diselesaikan. Selesaikan antrean pada
              modul Antrean untuk memunculkan tagihan.
            </div>
          )}
        </section>
      </div>
    )
  }

  /* ============================================================== RECONCILE */
  const isBalanced = variance === 0

  return (
    <div className="space-y-5 sm:space-y-6 adm-panel-shift">
      {/* Back Link & Page Header */}
      <div className="space-y-1">
        <button
          type="button"
          onClick={() => onSetSubView('overview')}
          className="inline-flex min-h-8 items-center gap-1.5 text-xs font-medium text-[var(--adm-text-muted)] hover:text-[var(--adm-accent)] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5 shrink-0" strokeWidth={1.85} />
          <span>Kembali ke Keuangan</span>
        </button>

        <div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--adm-text-subtle)]">
            Ringkasan Kas
          </span>
          <h1 className="mt-0.5 text-2xl font-bold tracking-[-0.02em] text-[var(--adm-text)]">
            Rekonsiliasi Harian
          </h1>
        </div>
      </div>

      {/* Symmetrical Split-Column Reconciliation (lg:col-span-6 / lg:col-span-6) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Column (lg:col-span-6): Cashier Physical Count Card */}
        <section className="lg:col-span-6 adm-card rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="pb-3 border-b border-[var(--adm-hairline)]">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--adm-text-subtle)]">
                Input Kasir
              </span>
              <h2 className="mt-0.5 text-base font-bold text-[var(--adm-text)]">
                Laporan Pendapatan Fisik
              </h2>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="physical-cash"
                  className="text-xs font-semibold text-[var(--adm-text)]"
                >
                  Total Kas &amp; Penerimaan Tercatat
                </label>
                {!isBalanced && systemTotal > 0 && (
                  <button
                    type="button"
                    onClick={() => onChangePhysicalCash(String(systemTotal))}
                    className="text-xs font-semibold text-[var(--adm-accent)] hover:underline underline-offset-4 cursor-pointer"
                  >
                    Samakan dengan sistem
                  </button>
                )}
              </div>

              <div className="adm-recessed flex items-center h-11 rounded-xl px-4 gap-2.5">
                <span className="font-mono-tech text-sm font-semibold text-[var(--adm-text-subtle)] select-none shrink-0">
                  Rp
                </span>
                <input
                  id="physical-cash"
                  type="text"
                  inputMode="numeric"
                  value={formatPlainNumber(physicalCash)}
                  onChange={(e) => onChangePhysicalCash(digitsOnly(e.target.value))}
                  className="w-full h-full bg-transparent text-lg font-semibold tabular-nums text-[var(--adm-text)] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="reconcile-notes"
                className="block text-xs font-semibold text-[var(--adm-text)]"
              >
                Catatan Rekonsiliasi
              </label>
              <textarea
                id="reconcile-notes"
                rows={3}
                value={reconcileNotes}
                onChange={(e) => onChangeReconcileNotes(e.target.value)}
                placeholder="Masukkan catatan tutup kas atau keterangan selisih hari ini..."
                className="adm-recessed w-full px-3.5 py-2.5 rounded-xl text-sm focus:outline-none"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={onRequestReconcile}
            className="w-full h-11 px-5 rounded-xl bg-[var(--adm-accent)] hover:bg-[var(--adm-accent-hover)] text-white dark:text-[#0E0F12] text-sm font-semibold transition-[background-color,transform] duration-150 active:scale-[0.99] motion-reduce:active:scale-100 cursor-pointer"
          >
            Simpan Rekonsiliasi
          </button>
        </section>

        {/* Right Column (lg:col-span-6): System Cash Summary Card */}
        <section className="lg:col-span-6 adm-card rounded-2xl p-5 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="pb-3 border-b border-[var(--adm-hairline)]">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--adm-text-subtle)]">
                Ringkasan Sistem
              </span>
              <h2 className="mt-0.5 text-base font-bold text-[var(--adm-text)]">
                Total Uang Diterima Sistem
              </h2>
            </div>

            <div>
              <div className="text-2xl sm:text-3xl font-semibold leading-tight tabular-nums text-[var(--adm-text)]">
                {formatRupiah(systemTotal)}
              </div>

              <div className="mt-3">
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold tabular-nums border ${
                    !isBalanced
                      ? 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/30'
                      : systemTotal > 0
                        ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border-emerald-600/20'
                        : 'bg-[var(--adm-recessed)] text-[var(--adm-text-muted)] border-[var(--adm-hairline)]'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      !isBalanced
                        ? 'bg-amber-600 dark:bg-amber-400'
                        : systemTotal > 0
                          ? 'bg-emerald-600 dark:bg-emerald-400'
                          : 'bg-[var(--adm-text-subtle)]'
                    }`}
                  />
                  <span>
                    Selisih: {variance < 0 ? '-' : variance > 0 ? '+' : ''}
                    {formatRupiah(Math.abs(variance))}
                    {isBalanced ? ' · Sesuai' : ''}
                  </span>
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-4 border-t border-[var(--adm-hairline)]">
            <div className="adm-recessed rounded-xl p-4 space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--adm-text-muted)]">
                <Banknote
                  className={`w-3.5 h-3.5 ${
                    cashSystemTotal > 0
                      ? 'text-[var(--adm-accent)]'
                      : 'text-[var(--adm-text-subtle)]'
                  }`}
                  strokeWidth={1.85}
                />
                <span>Tunai</span>
              </span>
              <div className="font-semibold text-base tabular-nums text-[var(--adm-text)] truncate">
                {formatRupiah(cashSystemTotal)}
              </div>
            </div>

            <div className="adm-recessed rounded-xl p-4 space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--adm-text-muted)]">
                <CreditCard
                  className={`w-3.5 h-3.5 ${
                    digitalSystemTotal > 0
                      ? 'text-[var(--adm-accent)]'
                      : 'text-[var(--adm-text-subtle)]'
                  }`}
                  strokeWidth={1.85}
                />
                <span>Digital / Transfer</span>
              </span>
              <div className="font-semibold text-base tabular-nums text-[var(--adm-text)] truncate">
                {formatRupiah(digitalSystemTotal)}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Reconciliation History Ledger */}
      <section className="adm-card rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--adm-hairline)] flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[var(--adm-text)]">Riwayat Rekonsiliasi</h2>
          <span className="font-mono-tech text-[11px] font-semibold tabular-nums px-2 py-0.5 rounded-md bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] text-[var(--adm-text-muted)]">
            {reconcileHistory.length} catatan
          </span>
        </div>

        {/* Mobile History Cards (< md) */}
        <div className="md:hidden divide-y divide-[var(--adm-hairline)]">
          {reconcileHistory.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--adm-text-muted)]">
              Belum ada riwayat rekonsiliasi.
            </div>
          ) : (
            reconcileHistory.map((rec) => (
              <article key={rec.id} className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-mono-tech text-xs tabular-nums text-[var(--adm-text-subtle)]">
                    {formatDateShort(rec.date)}
                  </div>
                  <div className="mt-0.5 font-semibold text-sm tabular-nums text-[var(--adm-text)]">
                    {formatRupiah(rec.totalRecorded)}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--adm-text-muted)] truncate">
                    Petugas: {rec.adminId}
                  </div>
                </div>
                <span className="shrink-0 inline-flex items-center px-2.5 py-1 rounded-lg bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border border-emerald-600/20 text-xs font-semibold">
                  Tersimpan
                </span>
              </article>
            ))
          )}
        </div>

        {/* Desktop History Table (md+) */}
        <div className="hidden md:block w-full overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[var(--adm-recessed)] border-b border-[var(--adm-hairline)] text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--adm-text-subtle)]">
                <th className="py-2.5 pl-5 pr-3 w-[160px] whitespace-nowrap">Tanggal</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Jumlah Rekonsiliasi</th>
                <th className="py-2.5 px-3 w-[220px] whitespace-nowrap">Petugas</th>
                <th className="py-2.5 pl-3 pr-5 w-[136px] text-right whitespace-nowrap">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--adm-hairline)]">
              {reconcileHistory.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-xs text-[var(--adm-text-muted)]">
                    Belum ada riwayat rekonsiliasi.
                  </td>
                </tr>
              ) : (
                reconcileHistory.map((rec) => (
                  <tr
                    key={rec.id}
                    className="transition-colors duration-150 hover:bg-[var(--adm-surface-hover)]"
                  >
                    <td className="py-3 pl-5 pr-3 align-middle whitespace-nowrap font-mono-tech text-xs tabular-nums text-[var(--adm-text-muted)]">
                      {formatDateShort(rec.date)}
                    </td>
                    <td className="py-3 px-3 align-middle whitespace-nowrap font-semibold tabular-nums text-[var(--adm-text)]">
                      {formatRupiah(rec.totalRecorded)}
                    </td>
                    <td className="py-3 px-3 align-middle text-xs text-[var(--adm-text-muted)] max-w-[220px] truncate">
                      {rec.adminId}
                    </td>
                    <td className="py-3 pl-3 pr-5 align-middle text-right whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border border-emerald-600/20 text-xs font-semibold">
                        Tersimpan
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
