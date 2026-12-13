'use client'

import {
  ArrowLeft,
  Banknote,
  Calculator,
  CheckCircle2,
  Clock,
  CreditCard,
  Receipt,
  RefreshCw,
} from 'lucide-react'
import { formatQueueNumber, formatRupiah } from '@/lib/ui-theme'
import type { TransactionItem } from '@/lib/dashboard-types'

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
  onRequestReconcile: () => void
}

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
  onRequestReconcile,
}: FinanceWorkspaceProps) {
  /* ================================================================ OVERVIEW */
  if (subView === 'overview') {
    const activeRows = financeTab === 'pending' ? pendingTrx : confirmedTrx

    const hasConfirmedRevenue = confirmedRevenue > 0
    const hasPendingInvoices = pendingTrx.length > 0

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

        {/* 3-Card Financial KPI Row (Calm by default, loud only for what matters) */}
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
                {confirmedTrx.length} transaksi terkonfirmasi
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
                    <div className="flex justify-end">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border border-emerald-600/20 text-xs font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Lunas</span>
                      </span>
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
                  <th className="py-2.5 pl-3 pr-5 w-[168px] text-right whitespace-nowrap">Aksi</th>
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
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border border-emerald-600/20 text-xs font-semibold whitespace-nowrap">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Lunas</span>
                          </span>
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
