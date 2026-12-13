'use client'

import { useEffect, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'
import type { AuditEntry } from '@/lib/dashboard-types'

export interface AuditActionOption {
  value: string
  label: string
}

interface AuditLogWorkspaceProps {
  logs: AuditEntry[]
  loading: boolean
  auditFrom: string
  auditTo: string
  auditAction: string
  auditAdmin: string
  actionOptions: readonly AuditActionOption[]
  actionLabels: Record<string, string>
  onChangeFrom: (value: string) => void
  onChangeTo: (value: string) => void
  onChangeAction: (value: string) => void
  onChangeAdmin: (value: string) => void
  onRefresh: () => void
}

const PAGE_SIZE = 15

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

export default function AuditLogWorkspace({
  logs,
  loading,
  auditFrom,
  auditTo,
  auditAction,
  auditAdmin,
  actionOptions,
  actionLabels,
  onChangeFrom,
  onChangeTo,
  onChangeAction,
  onChangeAdmin,
  onRefresh,
}: AuditLogWorkspaceProps) {
  const [page, setPage] = useState(1)

  useEffect(() => {
    setPage(1)
  }, [auditFrom, auditTo, auditAction, auditAdmin, logs.length])

  const totalCount = logs.length
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const startIndex = (safePage - 1) * PAGE_SIZE
  const pageRows = logs.slice(startIndex, startIndex + PAGE_SIZE)
  const rangeStart = totalCount === 0 ? 0 : startIndex + 1
  const rangeEnd = Math.min(startIndex + PAGE_SIZE, totalCount)

  const hasActiveFilters =
    Boolean(auditFrom) ||
    Boolean(auditTo) ||
    auditAction !== 'ALL' ||
    auditAdmin.trim().length > 0

  const resetAllFilters = () => {
    onChangeFrom('')
    onChangeTo('')
    onChangeAction('ALL')
    onChangeAdmin('')
  }

  return (
    <div className="space-y-5 sm:space-y-6 adm-panel-shift">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--adm-text-subtle)]">
            Jejak Aktivitas Operasional
          </span>
          <h1 className="mt-0.5 text-2xl font-bold tracking-[-0.02em] text-[var(--adm-text)]">
            Audit Log
          </h1>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto shrink-0">
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="group inline-flex h-10 items-center gap-1.5 px-4 rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] hover:border-[var(--adm-accent)] text-sm font-medium text-[var(--adm-text-muted)] hover:text-[var(--adm-text)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <X className="w-4 h-4 text-[var(--adm-text-subtle)] group-hover:text-[var(--adm-accent)] transition-colors" />
              <span>Reset Filter</span>
            </button>
          )}
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="group inline-flex h-10 items-center gap-2 px-4 rounded-xl bg-[var(--adm-elevated)] border border-[var(--adm-hairline)] hover:border-[var(--adm-accent)] text-sm font-medium text-[var(--adm-text)] transition-[border-color,transform] duration-150 active:scale-[0.98] motion-reduce:active:scale-100 cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw
              className={`w-4 h-4 transition-colors ${
                loading
                  ? 'animate-spin text-[var(--adm-accent)]'
                  : 'text-[var(--adm-text-muted)] group-hover:text-[var(--adm-accent)]'
              }`}
              strokeWidth={1.85}
            />
            <span>Muat Ulang</span>
          </button>
        </div>
      </div>

      {/* Uniform 4-Column Filter Card */}
      <section
        aria-label="Filter audit log"
        className="adm-card rounded-2xl p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
      >
        <div className="space-y-1.5">
          <label
            htmlFor="audit-from"
            className="block text-xs font-semibold text-[var(--adm-text)]"
          >
            Dari Tanggal
          </label>
          <input
            id="audit-from"
            type="date"
            value={auditFrom}
            onChange={(e) => onChangeFrom(e.target.value)}
            className="adm-recessed w-full h-10 px-3.5 rounded-xl text-xs tabular-nums focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="audit-to"
            className="block text-xs font-semibold text-[var(--adm-text)]"
          >
            Sampai Tanggal
          </label>
          <input
            id="audit-to"
            type="date"
            value={auditTo}
            onChange={(e) => onChangeTo(e.target.value)}
            className="adm-recessed w-full h-10 px-3.5 rounded-xl text-xs tabular-nums focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="audit-action"
            className="block text-xs font-semibold text-[var(--adm-text)]"
          >
            Kategori Aksi
          </label>
          <select
            id="audit-action"
            value={auditAction}
            onChange={(e) => onChangeAction(e.target.value)}
            className="adm-recessed w-full h-10 px-3.5 rounded-xl text-xs focus:outline-none"
          >
            {actionOptions.map((action) => (
              <option key={action.value} value={action.value}>
                {action.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="audit-admin"
            className="block text-xs font-semibold text-[var(--adm-text)]"
          >
            Akun Staf / Pencarian
          </label>
          <div className="adm-recessed relative flex items-center h-10 rounded-xl">
            <Search
              className="w-3.5 h-3.5 ml-3.5 shrink-0 text-[var(--adm-text-subtle)] pointer-events-none"
              strokeWidth={1.85}
            />
            <input
              id="audit-admin"
              type="text"
              value={auditAdmin}
              onChange={(e) => onChangeAdmin(e.target.value)}
              placeholder="Cari akun atau detail..."
              className="w-full h-full bg-transparent pl-2 pr-8 text-xs text-[var(--adm-text)] placeholder:text-[var(--adm-text-subtle)] focus:outline-none"
            />
            {auditAdmin.trim().length > 0 && (
              <button
                type="button"
                onClick={() => onChangeAdmin('')}
                aria-label="Hapus pencarian audit"
                className="absolute right-1.5 inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--adm-text-subtle)] hover:text-[var(--adm-text)] hover:bg-[var(--adm-elevated)] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* High-Density Audit Ledger Card */}
      <section className="adm-card rounded-2xl overflow-hidden">
        {/* Ledger Subheader */}
        <div className="px-5 py-3.5 border-b border-[var(--adm-hairline)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--adm-text-muted)]">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-[var(--adm-text)]">Riwayat Aktivitas</span>
            <span className="font-mono-tech text-[11px] font-semibold tabular-nums px-2 py-0.5 rounded-md bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] text-[var(--adm-text-muted)]">
              {totalCount === 0
                ? '0 aktivitas'
                : `${rangeStart}–${rangeEnd} dari ${totalCount}`}
            </span>
          </div>
          {totalCount > PAGE_SIZE && (
            <span className="font-mono-tech text-[11px] tabular-nums text-[var(--adm-text-subtle)]">
              Hal. {safePage} / {totalPages}
            </span>
          )}
        </div>

        {/* Mobile Cards (< md) */}
        <div className="md:hidden divide-y divide-[var(--adm-hairline)]">
          {loading ? (
            <div className="py-10 text-center text-xs text-[var(--adm-text-muted)]">
              Memuat audit log...
            </div>
          ) : pageRows.length === 0 ? (
            <div className="py-10 px-6 text-center text-xs text-[var(--adm-text-muted)]">
              Tidak ada aktivitas yang cocok dengan filter.
            </div>
          ) : (
            pageRows.map((log) => {
              const isFilteredMatch = auditAction !== 'ALL' && log.action === auditAction
              const isSensitive =
                log.action.includes('RESTORE') || log.action.includes('DELETE')
              const actionBadgeClass = isSensitive
                ? 'bg-amber-500/12 border-amber-500/30 text-amber-800 dark:text-amber-300'
                : isFilteredMatch
                  ? 'bg-[var(--adm-accent-soft)] border-[var(--adm-accent)]/20 text-[var(--adm-accent)]'
                  : 'bg-[var(--adm-recessed)] border-[var(--adm-hairline)] text-[var(--adm-text)]'

              return (
                <article key={log.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-lg border text-[11px] font-semibold ${actionBadgeClass}`}
                    >
                      {actionLabels[log.action] || log.action}
                    </span>
                    <span className="font-mono-tech text-[11px] tabular-nums text-[var(--adm-text-subtle)] shrink-0">
                      {formatDateTime(log.timestamp)}
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-[var(--adm-text)] break-words">
                    {log.detail}
                  </p>

                  <div className="flex items-center justify-between pt-2 border-t border-[var(--adm-hairline)] text-[11px] text-[var(--adm-text-muted)]">
                    <span>
                      Akun:{' '}
                      <strong className="font-semibold text-[var(--adm-text)]">{log.admin}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                      <span>Berhasil</span>
                    </span>
                  </div>
                </article>
              )
            })
          )}
        </div>

        {/* Desktop & Tablet Sticky-Header Ledger (md+) */}
        <div className="hidden md:block w-full overflow-x-auto max-h-[600px] overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead className="sticky top-0 z-10 bg-[var(--adm-recessed)] shadow-[0_1px_0_0_var(--adm-hairline)]">
              <tr className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--adm-text-subtle)]">
                <th className="py-2.5 pl-5 pr-3 w-[160px] whitespace-nowrap">Waktu</th>
                <th className="py-2.5 px-3 w-[144px] whitespace-nowrap">Akun</th>
                <th className="py-2.5 px-3 w-[188px] whitespace-nowrap">Aksi</th>
                <th className="py-2.5 px-3">Detail Aktivitas</th>
                <th className="py-2.5 pl-3 pr-5 w-[112px] text-right whitespace-nowrap">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--adm-hairline)]">
              {loading ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-12 text-center text-xs text-[var(--adm-text-muted)]"
                  >
                    Memuat audit log...
                  </td>
                </tr>
              ) : pageRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-12 text-center text-xs text-[var(--adm-text-muted)]"
                  >
                    Tidak ada aktivitas yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                pageRows.map((log) => {
                  const isFilteredMatch = auditAction !== 'ALL' && log.action === auditAction
                  const isSensitive =
                    log.action.includes('RESTORE') || log.action.includes('DELETE')
                  const actionBadgeClass = isSensitive
                    ? 'bg-amber-500/12 border-amber-500/30 text-amber-800 dark:text-amber-300'
                    : isFilteredMatch
                      ? 'bg-[var(--adm-accent-soft)] border-[var(--adm-accent)]/20 text-[var(--adm-accent)]'
                      : 'bg-[var(--adm-recessed)] border-[var(--adm-hairline)] text-[var(--adm-text)]'

                  return (
                    <tr
                      key={log.id}
                      className="transition-colors duration-150 hover:bg-[var(--adm-surface-hover)]"
                    >
                      <td className="py-2.5 pl-5 pr-3 align-middle whitespace-nowrap font-mono-tech text-xs tabular-nums text-[var(--adm-text-muted)]">
                        {formatDateTime(log.timestamp)}
                      </td>
                      <td className="py-2.5 px-3 align-middle font-semibold text-xs sm:text-sm text-[var(--adm-text)] whitespace-nowrap">
                        {log.admin}
                      </td>
                      <td className="py-2.5 px-3 align-middle whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-lg border text-[11px] font-semibold ${actionBadgeClass}`}
                        >
                          {actionLabels[log.action] || log.action}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 align-middle text-xs leading-relaxed text-[var(--adm-text-muted)] break-words">
                        {log.detail}
                      </td>
                      <td className="py-2.5 pl-3 pr-5 align-middle text-right whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-emerald-500/12 border border-emerald-600/20 text-emerald-700 dark:text-emerald-400 text-[11px] font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                          <span>Berhasil</span>
                        </span>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Client-Side Pagination Bar */}
        {totalCount > PAGE_SIZE && (
          <div className="px-4 sm:px-5 py-3 border-t border-[var(--adm-hairline)] bg-[var(--adm-recessed)]/45 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-[var(--adm-text-muted)] tabular-nums">
              Menampilkan {rangeStart}–{rangeEnd} dari {totalCount} aktivitas
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                disabled={safePage <= 1}
                className="group inline-flex h-9 items-center gap-1 px-3.5 rounded-xl bg-[var(--adm-elevated)] border border-[var(--adm-hairline)] hover:border-[var(--adm-accent)] text-xs font-semibold text-[var(--adm-text)] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-3.5 h-3.5 text-[var(--adm-text-muted)] group-hover:text-[var(--adm-accent)] transition-colors" />
                <span>Sebelumnya</span>
              </button>

              <span className="font-mono-tech text-xs tabular-nums text-[var(--adm-text-subtle)] px-1">
                {safePage} / {totalPages}
              </span>

              <button
                type="button"
                onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                disabled={safePage >= totalPages}
                className="group inline-flex h-9 items-center gap-1 px-3.5 rounded-xl bg-[var(--adm-elevated)] border border-[var(--adm-hairline)] hover:border-[var(--adm-accent)] text-xs font-semibold text-[var(--adm-text)] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <span>Berikutnya</span>
                <ChevronRight className="w-3.5 h-3.5 text-[var(--adm-text-muted)] group-hover:text-[var(--adm-accent)] transition-colors" />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
