'use client'

import {
  Activity,
  CheckCircle2,
  Clock,
  FileText,
  Phone,
  Search,
  Ticket,
  UserPlus,
  Users,
  Volume2,
  X,
} from 'lucide-react'
import { formatQueueNumber } from '@/lib/ui-theme'
import { QUEUE_STATUS_LABEL, type QueueItem } from '@/lib/dashboard-types'

export interface PublicQueueStats {
  servingNumber: string | null
  waitingCount: number
  totalToday: number
}

interface QueueWorkspaceProps {
  activeOperator: string
  clinicOpen: boolean
  queues: QueueItem[]
  visibleQueues: QueueItem[]
  publicStats: PublicQueueStats
  loadingQueues: boolean
  queueError: string
  queueSearch: string
  onSearchChange: (value: string) => void
  onOpenRegistration: (mode: 'manual' | 'online') => void
  onRetryFetch: () => void
  onCallQueue: (item: QueueItem) => void
  onCompleteQueue: (item: QueueItem) => void
  onOpenEmr: (item: QueueItem) => void
  onOpenTicket: (ticket: { queueNo: string; name: string; code?: string | null }) => void
}

function formatTime(value: string | null | undefined) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleTimeString('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function QueueWorkspace({
  activeOperator,
  clinicOpen,
  queues,
  visibleQueues,
  publicStats,
  loadingQueues,
  queueError,
  queueSearch,
  onSearchChange,
  onOpenRegistration,
  onRetryFetch,
  onCallQueue,
  onCompleteQueue,
  onOpenEmr,
  onOpenTicket,
}: QueueWorkspaceProps) {
  const completedCount = queues.filter((q) => q.status === 'COMPLETED').length
  const waitingList = queues.filter((q) => q.status === 'WAITING')
  const nextWaiting = waitingList[0] || null
  const activeServing = queues.find((q) => q.status === 'CALLED') || null
  const isFiltering = queueSearch.trim().length > 0

  const renderStatusBadge = (status: QueueItem['status']) => {
    if (status === 'CALLED') {
      return (
        <span className="inline-flex shrink-0 items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border border-emerald-600/20">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400 animate-pulse" />
          <span>{QUEUE_STATUS_LABEL[status]}</span>
        </span>
      )
    }
    if (status === 'COMPLETED') {
      return (
        <span className="inline-flex shrink-0 items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap bg-[var(--adm-recessed)] text-[var(--adm-text-subtle)] border border-[var(--adm-hairline)]">
          <span>{QUEUE_STATUS_LABEL[status]}</span>
        </span>
      )
    }
    return (
      <span className="inline-flex shrink-0 items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap bg-[var(--adm-accent-soft)] text-[var(--adm-accent)] border border-[var(--adm-accent)]/20">
        <span className="w-1.5 h-1.5 rounded-full bg-[var(--adm-accent)]" />
        <span>{QUEUE_STATUS_LABEL[status]}</span>
      </span>
    )
  }

  const renderEmptyState = () => (
    <div className="py-12 px-6 text-center max-w-sm mx-auto">
      <div className="w-10 h-10 mx-auto rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] flex items-center justify-center text-[var(--adm-text-subtle)]">
        <Users className="w-5 h-5" strokeWidth={1.65} />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-[var(--adm-text)]">
        {isFiltering ? 'Antrean tidak ditemukan' : 'Belum ada antrean hari ini'}
      </h3>
      <p className="mt-1 text-xs leading-relaxed text-[var(--adm-text-muted)] text-pretty">
        {isFiltering
          ? `Tidak ada pasien yang cocok dengan pencarian “${queueSearch.trim()}”.`
          : 'Gunakan tombol Registrasi Manual atau Registrasi Online di bilah atas untuk mendaftarkan pasien.'}
      </p>
      {isFiltering && (
        <div className="mt-4">
          <button
            type="button"
            onClick={() => onSearchChange('')}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-xl bg-[var(--adm-elevated)] border border-[var(--adm-hairline)] hover:border-[var(--adm-accent)] text-xs font-medium text-[var(--adm-text)] transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5 text-[var(--adm-accent)]" />
            <span>Reset Pencarian</span>
          </button>
        </div>
      )}
    </div>
  )

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header & Unified Action Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-[-0.02em] text-[var(--adm-text)]">
              Antrean Pasien Hari Ini
            </h1>
            {!clinicOpen && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 dark:bg-rose-400" />
                <span>Klinik Tutup</span>
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-[var(--adm-text-muted)]">
            Pantau urutan panggilan dan status ruang pemeriksaan · Operator aktif{' '}
            <span className="font-medium text-[var(--adm-text)]">{activeOperator}</span>
          </p>
        </div>

        {/* Unified Height (h-10) & Radius (rounded-xl) Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 shrink-0 w-full xl:w-auto">
          <div className="adm-recessed relative flex items-center h-10 rounded-xl w-full sm:flex-1 xl:w-64">
            <Search
              className="w-4 h-4 ml-3.5 shrink-0 text-[var(--adm-text-subtle)] pointer-events-none"
              strokeWidth={1.85}
            />
            <input
              type="text"
              value={queueSearch}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari No. RM / nama pasien..."
              aria-label="Cari antrean berdasarkan No. RM atau nama"
              className="w-full h-full bg-transparent pl-2.5 pr-9 text-sm text-[var(--adm-text)] placeholder:text-[var(--adm-text-subtle)] focus:outline-none"
            />
            {isFiltering && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Hapus pencarian"
                className="absolute right-1.5 inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--adm-text-subtle)] hover:text-[var(--adm-text)] hover:bg-[var(--adm-elevated)] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 w-full sm:w-auto shrink-0">
            <button
              type="button"
              onClick={() => onOpenRegistration('manual')}
              className="inline-flex items-center justify-center gap-2 h-10 px-4 sm:px-5 rounded-xl bg-[var(--adm-elevated)] border border-[var(--adm-hairline)] hover:border-[var(--adm-accent)] text-sm font-medium text-[var(--adm-text)] transition-[border-color,color,transform] duration-150 active:scale-[0.98] motion-reduce:active:scale-100 cursor-pointer whitespace-nowrap shrink-0"
            >
              <UserPlus
                className="w-4 h-4 text-[var(--adm-accent)] shrink-0"
                strokeWidth={1.85}
              />
              <span>Registrasi Manual</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenRegistration('online')}
              className="inline-flex items-center justify-center gap-2 h-10 px-4 sm:px-5 rounded-xl bg-[var(--adm-accent)] hover:bg-[var(--adm-accent-hover)] text-white dark:text-[#0E0F12] text-sm font-medium transition-[background-color,transform] duration-150 active:scale-[0.98] motion-reduce:active:scale-100 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Ticket className="w-4 h-4 shrink-0" strokeWidth={1.85} />
              <span>Registrasi Online</span>
            </button>
          </div>
        </div>
      </div>

      {/* Split-Column Medical CRM Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (lg:col-span-8): 3-Card Metric Row + Queue Ledger */}
        <div className="lg:col-span-8 space-y-5 min-w-0">
          {/* Compact 3-Card Metric Row */}
          <section
            aria-label="Ringkasan metrik antrean hari ini"
            className="grid grid-cols-3 gap-3 sm:gap-4"
          >
            {/* Card 1: Total Antrean */}
            <div className="adm-card rounded-2xl p-3.5 sm:p-4 flex flex-col justify-between gap-2 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] sm:text-xs font-medium text-[var(--adm-text-muted)] truncate">
                  Total Antrean
                </span>
                <span className="hidden sm:inline-flex h-8 w-8 shrink-0 rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] items-center justify-center text-[var(--adm-accent)]">
                  <Users className="w-4 h-4" strokeWidth={1.8} />
                </span>
              </div>
              <div className="min-w-0">
                <div className="text-2xl font-semibold tabular-nums leading-tight text-[var(--adm-text)]">
                  {String(publicStats.totalToday).padStart(2, '0')}
                </div>
                <p className="mt-0.5 text-[11px] text-[var(--adm-text-subtle)] tabular-nums truncate">
                  {queues.length} terdaftar
                </p>
              </div>
            </div>

            {/* Card 2: Menunggu */}
            <div className="adm-card rounded-2xl p-3.5 sm:p-4 flex flex-col justify-between gap-2 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] sm:text-xs font-medium text-[var(--adm-text-muted)] truncate">
                  Menunggu
                </span>
                <span
                  className={`hidden sm:inline-flex h-8 w-8 shrink-0 rounded-xl border items-center justify-center ${
                    publicStats.waitingCount > 0
                      ? 'bg-[var(--adm-accent-soft)] border-[var(--adm-accent)]/15 text-[var(--adm-accent)]'
                      : 'bg-[var(--adm-recessed)] border-[var(--adm-hairline)] text-[var(--adm-text-subtle)]'
                  }`}
                >
                  <Clock className="w-4 h-4" strokeWidth={1.8} />
                </span>
              </div>
              <div className="min-w-0">
                <div
                  className={`text-2xl font-semibold tabular-nums leading-tight ${
                    publicStats.waitingCount > 0
                      ? 'text-[var(--adm-accent)]'
                      : 'text-[var(--adm-text)]'
                  }`}
                >
                  {String(publicStats.waitingCount).padStart(2, '0')}
                </div>
                <p className="mt-0.5 text-[11px] text-[var(--adm-text-subtle)] tabular-nums truncate">
                  {nextWaiting
                    ? `Berikutnya ${formatQueueNumber(nextWaiting.queueNumber)}`
                    : 'Tidak ada tunggu'}
                </p>
              </div>
            </div>

            {/* Card 3: Selesai */}
            <div className="adm-card rounded-2xl p-3.5 sm:p-4 flex flex-col justify-between gap-2 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] sm:text-xs font-medium text-[var(--adm-text-muted)] truncate">
                  Selesai
                </span>
                <span
                  className={`hidden sm:inline-flex h-8 w-8 shrink-0 rounded-xl border items-center justify-center ${
                    completedCount > 0
                      ? 'bg-emerald-500/10 border-emerald-600/20 text-emerald-600 dark:text-emerald-400'
                      : 'bg-[var(--adm-recessed)] border-[var(--adm-hairline)] text-[var(--adm-text-subtle)]'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" strokeWidth={1.8} />
                </span>
              </div>
              <div className="min-w-0">
                <div
                  className={`text-2xl font-semibold tabular-nums leading-tight ${
                    completedCount > 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-[var(--adm-text)]'
                  }`}
                >
                  {String(completedCount).padStart(2, '0')}
                </div>
                <p className="mt-0.5 text-[11px] text-[var(--adm-text-subtle)] tabular-nums truncate">
                  {publicStats.servingNumber
                    ? `Aktif ${publicStats.servingNumber}`
                    : 'Ruang periksa siap'}
                </p>
              </div>
            </div>
          </section>

          {/* Queue Ledger Card */}
          <section className="adm-card rounded-2xl overflow-hidden">
            {/* Ledger Header */}
            <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--adm-hairline)] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <h2 className="text-sm font-semibold text-[var(--adm-text)] truncate">
                  Daftar Antrean Hari Ini
                </h2>
                <span className="font-mono-tech text-[11px] font-semibold tabular-nums px-2 py-0.5 rounded-md bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] text-[var(--adm-text-muted)]">
                  {isFiltering ? `${visibleQueues.length}/${queues.length}` : queues.length}
                </span>
              </div>

              {isFiltering && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--adm-accent)] hover:underline underline-offset-4 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Hapus filter</span>
                </button>
              )}
            </div>

            {/* Mobile Card List (< md) */}
            <div className="md:hidden divide-y divide-[var(--adm-hairline)]">
              {loadingQueues && queues.length === 0 ? (
                <div className="py-10 text-center text-xs text-[var(--adm-text-muted)]">
                  Memuat antrean hari ini...
                </div>
              ) : queueError ? (
                <div className="p-6 text-center text-xs text-rose-600 dark:text-rose-400 space-y-2">
                  <p>{queueError}</p>
                  <button
                    type="button"
                    onClick={onRetryFetch}
                    className="inline-flex h-9 items-center px-3.5 rounded-lg bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] text-xs font-medium text-[var(--adm-text)] cursor-pointer"
                  >
                    Coba lagi
                  </button>
                </div>
              ) : visibleQueues.length === 0 ? (
                renderEmptyState()
              ) : (
                visibleQueues.map((item) => {
                  const isServing = item.status === 'CALLED'
                  const isDone = item.status === 'COMPLETED'
                  return (
                    <article
                      key={item.id}
                      className={`p-4 space-y-3 transition-colors ${
                        isServing
                          ? 'bg-emerald-500/[0.05] dark:bg-emerald-400/[0.07] shadow-[inset_3px_0_0_0_#059669]'
                          : isDone
                            ? 'opacity-70'
                            : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                onOpenTicket({
                                  queueNo: formatQueueNumber(item.queueNumber),
                                  name: item.patientName,
                                  code: item.patientCode,
                                })
                              }
                              className="inline-flex items-center gap-1 font-mono-tech text-sm font-bold tabular-nums text-[var(--adm-accent)] hover:underline underline-offset-4 cursor-pointer"
                            >
                              <span>{formatQueueNumber(item.queueNumber)}</span>
                              <Ticket className="w-3 h-3 opacity-70" />
                            </button>
                            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[var(--adm-recessed)] text-[var(--adm-text-subtle)]">
                              {item.patientCode ? 'Online' : 'Manual'}
                            </span>
                          </div>
                          <h3 className="mt-0.5 text-sm font-semibold text-[var(--adm-text)] break-words">
                            {item.patientName}
                          </h3>
                          <p className="font-mono-tech text-[11px] tabular-nums text-[var(--adm-text-subtle)]">
                            {item.noRm || 'No. RM belum terbit'}
                          </p>
                        </div>
                        {renderStatusBadge(item.status)}
                      </div>

                      <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--adm-hairline)] text-xs">
                        <div className="min-w-0">
                          <span className="block text-[11px] text-[var(--adm-text-subtle)]">
                            Keluhan
                          </span>
                          <span className="font-medium text-[var(--adm-text)] break-words">
                            {item.keluhan || 'Konsultasi umum'}
                          </span>
                        </div>
                        <div className="text-right min-w-0">
                          <span className="block text-[11px] text-[var(--adm-text-subtle)]">
                            Kontak &amp; Waktu
                          </span>
                          <span className="tabular-nums text-[var(--adm-text-muted)] block truncate">
                            {item.phone || '—'} · {formatTime(item.createdAt)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-0.5">
                        {item.status === 'WAITING' && (
                          <button
                            type="button"
                            onClick={() => onCallQueue(item)}
                            className="flex-1 inline-flex h-9 items-center justify-center gap-1.5 px-3 rounded-lg bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] hover:border-[var(--adm-accent)] text-xs font-medium text-[var(--adm-text)] transition-colors cursor-pointer"
                          >
                            <Volume2
                              className="w-3.5 h-3.5 text-[var(--adm-accent)]"
                              strokeWidth={1.85}
                            />
                            <span>Panggil</span>
                          </button>
                        )}
                        {item.status === 'CALLED' && (
                          <button
                            type="button"
                            onClick={() => onCompleteQueue(item)}
                            className="flex-1 inline-flex h-9 items-center justify-center gap-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition-colors cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.85} />
                            <span>Selesai</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenEmr(item)}
                          className="flex-1 inline-flex h-9 items-center justify-center gap-1.5 px-3 rounded-lg bg-[var(--adm-accent-soft)] hover:bg-[var(--adm-accent)] hover:text-white dark:hover:text-[#0E0F12] text-xs font-semibold text-[var(--adm-accent)] transition-colors cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" strokeWidth={1.85} />
                          <span>EMR</span>
                        </button>
                      </div>
                    </article>
                  )
                })
              )}
            </div>

            {/* Desktop Ledger Table (md+) */}
            <div className="hidden md:block w-full overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[var(--adm-recessed)] border-b border-[var(--adm-hairline)] text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--adm-text-subtle)]">
                    <th className="py-2.5 pl-5 pr-3 w-[104px] whitespace-nowrap">No. Antrean</th>
                    <th className="py-2.5 px-3">Pasien</th>
                    <th className="py-2.5 px-3 w-[144px] whitespace-nowrap">Kontak</th>
                    <th className="py-2.5 px-3 w-[84px] whitespace-nowrap">Waktu</th>
                    <th className="py-2.5 px-3 w-[142px] whitespace-nowrap">Status</th>
                    <th className="py-2.5 pl-3 pr-5 w-[172px] text-right whitespace-nowrap">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--adm-hairline)]">
                  {loadingQueues && queues.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-12 text-center text-xs text-[var(--adm-text-muted)]"
                      >
                        Memuat antrean hari ini...
                      </td>
                    </tr>
                  ) : queueError ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-10 text-center text-xs text-rose-600 dark:text-rose-400"
                      >
                        {queueError}{' '}
                        <button
                          type="button"
                          onClick={onRetryFetch}
                          className="underline underline-offset-4 font-semibold cursor-pointer"
                        >
                          Coba lagi
                        </button>
                      </td>
                    </tr>
                  ) : visibleQueues.length === 0 ? (
                    <tr>
                      <td colSpan={6}>{renderEmptyState()}</td>
                    </tr>
                  ) : (
                    visibleQueues.map((item) => {
                      const isServing = item.status === 'CALLED'
                      const isDone = item.status === 'COMPLETED'
                      return (
                        <tr
                          key={item.id}
                          className={`transition-colors duration-150 ${
                            isServing
                              ? 'bg-emerald-500/[0.05] dark:bg-emerald-400/[0.08] shadow-[inset_3px_0_0_0_#059669] dark:shadow-[inset_3px_0_0_0_#34d399]'
                              : isDone
                                ? 'opacity-65 hover:opacity-100 hover:bg-[var(--adm-surface-hover)]'
                                : 'hover:bg-[var(--adm-surface-hover)]'
                          }`}
                        >
                          <td className="py-3 pl-5 pr-3 align-middle whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() =>
                                onOpenTicket({
                                  queueNo: formatQueueNumber(item.queueNumber),
                                  name: item.patientName,
                                  code: item.patientCode,
                                })
                              }
                              title="Buka tiket antrean"
                              className="group inline-flex items-center gap-1.5 font-mono-tech text-sm font-bold tabular-nums text-[var(--adm-accent)] hover:underline underline-offset-4 cursor-pointer"
                            >
                              <span>{formatQueueNumber(item.queueNumber)}</span>
                              <Ticket className="w-3.5 h-3.5 opacity-0 group-hover:opacity-80 transition-opacity" />
                            </button>
                          </td>

                          <td className="py-3 px-3 align-middle min-w-[180px]">
                            <div className="font-semibold text-sm text-[var(--adm-text)] leading-snug">
                              {item.patientName}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--adm-text-subtle)]">
                              <span className="font-mono-tech tabular-nums">
                                {item.noRm || 'No. RM belum terbit'}
                              </span>
                              <span aria-hidden="true" className="opacity-45">
                                ·
                              </span>
                              <span className="text-[var(--adm-text-muted)] truncate max-w-[220px]">
                                {item.keluhan || 'Konsultasi umum'}
                              </span>
                            </div>
                          </td>

                          <td className="py-3 px-3 align-middle whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5 font-mono-tech text-xs tabular-nums text-[var(--adm-text-muted)]">
                              {item.phone ? (
                                <>
                                  <Phone className="w-3 h-3 opacity-55 shrink-0" />
                                  <span>{item.phone}</span>
                                </>
                              ) : (
                                <span className="text-[var(--adm-text-subtle)]">—</span>
                              )}
                            </span>
                          </td>

                          <td className="py-3 px-3 align-middle whitespace-nowrap font-mono-tech text-xs tabular-nums text-[var(--adm-text-subtle)]">
                            {formatTime(item.createdAt)}
                          </td>

                          <td className="py-3 px-3 align-middle whitespace-nowrap">
                            {renderStatusBadge(item.status)}
                          </td>

                          <td className="py-3 pl-3 pr-5 align-middle whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5 flex-nowrap">
                              {item.status === 'WAITING' && (
                                <button
                                  type="button"
                                  onClick={() => onCallQueue(item)}
                                  className="inline-flex h-8 items-center gap-1.5 px-3 rounded-lg bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] hover:border-[var(--adm-accent)] text-xs font-medium text-[var(--adm-text)] transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  <Volume2
                                    className="w-3.5 h-3.5 text-[var(--adm-accent)]"
                                    strokeWidth={1.85}
                                  />
                                  <span>Panggil</span>
                                </button>
                              )}
                              {item.status === 'CALLED' && (
                                <button
                                  type="button"
                                  onClick={() => onCompleteQueue(item)}
                                  className="inline-flex h-8 items-center gap-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.85} />
                                  <span>Selesai</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onOpenEmr(item)}
                                className="inline-flex h-8 items-center gap-1.5 px-3 rounded-lg bg-[var(--adm-accent-soft)] hover:bg-[var(--adm-accent)] hover:text-white dark:hover:text-[#0E0F12] text-xs font-semibold text-[var(--adm-accent)] transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <FileText className="w-3.5 h-3.5" strokeWidth={1.85} />
                                <span>EMR</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN (lg:col-span-4): Sticky "Sedang Dilayani" Spotlight Panel */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20 space-y-4 min-w-0">
          <section className="adm-card rounded-2xl p-5 space-y-4">
            {/* Spotlight Header */}
            <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-[var(--adm-hairline)]">
              <div className="inline-flex items-center gap-2">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    activeServing
                      ? 'bg-emerald-600 dark:bg-emerald-400 animate-pulse'
                      : 'bg-[var(--adm-text-subtle)]/60'
                  }`}
                />
                <span className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--adm-text)]">
                  {activeServing ? 'Sedang Dilayani' : 'Ruang Periksa Siap'}
                </span>
              </div>
              {activeServing && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] text-[11px] font-medium text-[var(--adm-text-muted)]">
                  {activeServing.patientCode ? 'Online' : 'Manual'}
                </span>
              )}
            </div>

            {activeServing ? (
              <div className="space-y-4">
                {/* Active Patient Identity */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-mono-tech text-4xl font-bold leading-none tracking-tight tabular-nums text-[var(--adm-accent)]">
                      {formatQueueNumber(activeServing.queueNumber)}
                    </div>
                    <h2 className="mt-2 text-lg font-bold text-[var(--adm-text)] leading-snug break-words">
                      {activeServing.patientName}
                    </h2>
                    <p className="mt-0.5 font-mono-tech text-xs tabular-nums text-[var(--adm-text-subtle)]">
                      {activeServing.noRm || 'No. RM belum terbit'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onOpenTicket({
                        queueNo: formatQueueNumber(activeServing.queueNumber),
                        name: activeServing.patientName,
                        code: activeServing.patientCode,
                      })
                    }
                    title="Lihat tiket & kode pasien"
                    aria-label="Lihat tiket pasien"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] hover:border-[var(--adm-accent)] text-[var(--adm-accent)] transition-colors cursor-pointer"
                  >
                    <Ticket className="w-4 h-4" strokeWidth={1.85} />
                  </button>
                </div>

                {/* Patient Metadata Strip */}
                <div className="rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] p-3.5 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-[var(--adm-text-subtle)] shrink-0">Keluhan</span>
                    <span className="font-medium text-[var(--adm-text)] text-right break-words">
                      {activeServing.keluhan || 'Konsultasi umum'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--adm-hairline)]">
                    <span className="text-[var(--adm-text-subtle)]">Kontak</span>
                    <span className="font-mono-tech tabular-nums text-[var(--adm-text)]">
                      {activeServing.phone || '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--adm-hairline)]">
                    <span className="text-[var(--adm-text-subtle)]">Waktu Daftar</span>
                    <span className="font-mono-tech tabular-nums text-[var(--adm-text)]">
                      {formatTime(activeServing.createdAt)} WIB
                    </span>
                  </div>
                </div>

                {/* Quick Operational Actions */}
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onCallQueue(activeServing)}
                      className="inline-flex h-10 items-center justify-center gap-1.5 px-3 rounded-xl bg-[var(--adm-elevated)] border border-[var(--adm-hairline)] hover:border-[var(--adm-accent)] text-xs font-semibold text-[var(--adm-text)] transition-colors cursor-pointer"
                    >
                      <Volume2
                        className="w-3.5 h-3.5 text-[var(--adm-accent)] shrink-0"
                        strokeWidth={1.85}
                      />
                      <span>Panggil Ulang</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenEmr(activeServing)}
                      className="inline-flex h-10 items-center justify-center gap-1.5 px-3 rounded-xl bg-[var(--adm-accent-soft)] hover:bg-[var(--adm-accent)] hover:text-white dark:hover:text-[#0E0F12] text-xs font-semibold text-[var(--adm-accent)] transition-colors cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5 shrink-0" strokeWidth={1.85} />
                      <span>Buka EMR</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onCompleteQueue(activeServing)}
                    className="w-full inline-flex h-10 items-center justify-center gap-2 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={2} />
                    <span>Selesai Layanan</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl bg-[var(--adm-recessed)]/65 border border-dashed border-[var(--adm-border-strong)] p-5 text-center space-y-2">
                  <div className="w-10 h-10 mx-auto rounded-xl bg-[var(--adm-elevated)] border border-[var(--adm-hairline)] flex items-center justify-center text-[var(--adm-text-subtle)]">
                    <Activity className="w-5 h-5" strokeWidth={1.65} />
                  </div>
                  <h2 className="text-sm font-semibold text-[var(--adm-text)]">
                    Belum ada pasien dipanggil
                  </h2>
                  <p className="text-xs leading-relaxed text-[var(--adm-text-muted)] text-pretty">
                    {nextWaiting
                      ? `Antrean berikutnya (${formatQueueNumber(nextWaiting.queueNumber)} · ${nextWaiting.patientName}) siap dipanggil ke ruang pemeriksaan.`
                      : 'Ruang pemeriksaan dalam kondisi siap. Pasien yang baru didaftarkan akan muncul di daftar antrean.'}
                  </p>
                </div>

                {nextWaiting && (
                  <button
                    type="button"
                    onClick={() => onCallQueue(nextWaiting)}
                    className="w-full inline-flex h-10 items-center justify-center gap-2 px-4 rounded-xl bg-[var(--adm-accent)] hover:bg-[var(--adm-accent-hover)] text-white dark:text-[#0E0F12] text-sm font-semibold transition-[background-color,transform] duration-150 active:scale-[0.99] motion-reduce:active:scale-100 cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4 shrink-0" strokeWidth={2} />
                    <span className="truncate">
                      Panggil Antrean Berikutnya — {formatQueueNumber(nextWaiting.queueNumber)}
                    </span>
                  </button>
                )}
              </div>
            )}

            {/* Next Waiting Queue Peek */}
            {waitingList.length > 0 && (
              <div className="pt-3.5 border-t border-[var(--adm-hairline)] space-y-2">
                <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--adm-text-subtle)]">
                  <span>Antrean Berikutnya</span>
                  <span className="font-mono-tech tabular-nums">{waitingList.length} menunggu</span>
                </div>
                <div className="space-y-1.5">
                  {waitingList.slice(0, 3).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono-tech font-bold tabular-nums text-[var(--adm-accent)] shrink-0">
                          {formatQueueNumber(item.queueNumber)}
                        </span>
                        <span className="font-medium text-[var(--adm-text)] truncate">
                          {item.patientName}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onCallQueue(item)}
                        className="shrink-0 text-[11px] font-semibold text-[var(--adm-accent)] hover:underline underline-offset-4 cursor-pointer"
                      >
                        Panggil
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  )
}
