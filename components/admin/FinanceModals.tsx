'use client'

import { useState } from 'react'
import { Banknote, CreditCard, Loader2, Upload, Wallet, X } from 'lucide-react'
import AdminModal from '@/components/admin/AdminModal'
import { formatQueueNumber, formatRupiah } from '@/lib/ui-theme'
import type { TransactionItem } from '@/lib/dashboard-types'

interface FinanceModalsProps {
  paymentTarget: TransactionItem | null
  payAmount: string
  payMethod: 'CASH' | 'TRANSFER'
  payProof: File | null
  paying: boolean
  onClosePayment: () => void
  onChangePayAmount: (digits: string) => void
  onChangePayMethod: (method: 'CASH' | 'TRANSFER') => void
  onChangePayProof: (file: File | null) => void
  onSubmitPayment: (e: React.FormEvent) => void
  reconcileConfirmOpen: boolean
  physicalTotal: number
  variance: number
  reconciling: boolean
  onCloseReconcileConfirm: () => void
  onCommitReconcile: () => void
}

function digitsOnly(value: string) {
  return value.replace(/\D/g, '')
}

function formatPlainNumber(digits: string) {
  const numeric = parseInt(digits || '0', 10)
  return Number.isNaN(numeric) ? '0' : numeric.toLocaleString('id-ID')
}

export default function FinanceModals({
  paymentTarget,
  payAmount,
  payMethod,
  payProof,
  paying,
  onClosePayment,
  onChangePayAmount,
  onChangePayMethod,
  onChangePayProof,
  onSubmitPayment,
  reconcileConfirmOpen,
  physicalTotal,
  variance,
  reconciling,
  onCloseReconcileConfirm,
  onCommitReconcile,
}: FinanceModalsProps) {
  const [validationError, setValidationError] = useState('')
  const isBalanced = variance === 0

  const handleClosePayment = () => {
    setValidationError('')
    onClosePayment()
  }

  const handlePaymentSubmit = (e: React.FormEvent) => {
    const amount = parseInt(digitsOnly(payAmount) || '0', 10)
    if (amount <= 0) {
      e.preventDefault()
      setValidationError('Jumlah pembayaran harus lebih dari Rp 0.')
      return
    }
    if (payMethod === 'TRANSFER' && !payProof) {
      e.preventDefault()
      setValidationError('Unggah bukti transfer terlebih dahulu.')
      return
    }
    setValidationError('')
    onSubmitPayment(e)
  }

  return (
    <>
      {/* ============================================= PAYMENT CONFIRM MODAL */}
      <AdminModal
        open={Boolean(paymentTarget)}
        onClose={handleClosePayment}
        className="max-w-md p-6 sm:p-7"
        labelledBy="payment-title"
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--adm-hairline)]">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--adm-text-subtle)]">
              <Wallet className="w-3.5 h-3.5 shrink-0 text-[var(--adm-accent)]" strokeWidth={2} />
              <span>Konfirmasi Pembayaran</span>
            </span>
            <h3
              id="payment-title"
              className="mt-1 text-lg font-semibold tracking-[-0.015em] text-[var(--adm-text)] break-words"
            >
              {paymentTarget?.patient.name}
            </h3>
            {paymentTarget && (
              <span className="mt-1.5 inline-flex items-center px-2 py-0.5 rounded-md bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] font-mono-tech text-[11px] font-semibold tabular-nums text-[var(--adm-text-muted)]">
                {formatQueueNumber(paymentTarget.queue.queueNumber)}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleClosePayment}
            aria-label="Tutup"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] text-[var(--adm-text-muted)] hover:text-[var(--adm-text)] hover:border-[var(--adm-accent)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.85} />
          </button>
        </div>

        <form onSubmit={handlePaymentSubmit} className="mt-5 space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="pay-amount"
              className="block text-xs font-semibold text-[var(--adm-text)]"
            >
              Jumlah Pembayaran
            </label>
            <div className="adm-recessed flex items-center h-11 rounded-xl px-4 gap-2.5">
              <span className="font-mono-tech text-sm font-semibold text-[var(--adm-text-subtle)] select-none">
                Rp
              </span>
              <input
                id="pay-amount"
                type="text"
                inputMode="numeric"
                value={formatPlainNumber(payAmount)}
                onChange={(e) => {
                  if (validationError) setValidationError('')
                  onChangePayAmount(digitsOnly(e.target.value))
                }}
                className="w-full h-full bg-transparent text-lg font-semibold tabular-nums text-[var(--adm-text)] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-[var(--adm-text)]">
              Metode Pembayaran
            </span>
            <div className="adm-track grid grid-cols-2 gap-1 p-1 rounded-xl">
              {(['CASH', 'TRANSFER'] as const).map((method) => {
                const active = payMethod === method
                return (
                  <button
                    key={method}
                    type="button"
                    onClick={() => {
                      if (validationError) setValidationError('')
                      onChangePayMethod(method)
                    }}
                    className={`inline-flex h-9 items-center justify-center gap-1.5 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'adm-pill-active text-[var(--adm-text)]'
                        : 'border border-transparent text-[var(--adm-text-muted)] hover:text-[var(--adm-text)]'
                    }`}
                  >
                    {method === 'CASH' ? (
                      <Banknote
                        className={`w-3.5 h-3.5 ${
                          active ? 'text-[var(--adm-accent)]' : 'text-[var(--adm-text-subtle)]'
                        }`}
                        strokeWidth={1.85}
                      />
                    ) : (
                      <CreditCard
                        className={`w-3.5 h-3.5 ${
                          active ? 'text-[var(--adm-accent)]' : 'text-[var(--adm-text-subtle)]'
                        }`}
                        strokeWidth={1.85}
                      />
                    )}
                    <span>{method === 'CASH' ? 'Tunai' : 'Digital / Transfer'}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {payMethod === 'TRANSFER' && (
            <div className="space-y-1.5">
              <label
                htmlFor="pay-proof"
                className="block text-xs font-semibold text-[var(--adm-text)]"
              >
                Bukti Transfer <span className="text-[var(--adm-accent)]">*</span>
              </label>
              <label className="adm-recessed flex items-center justify-between gap-3 h-11 px-4 rounded-xl border-dashed !border-[var(--adm-hairline)] hover:!border-[var(--adm-accent)] text-xs cursor-pointer transition-colors">
                <span className="inline-flex items-center gap-2 min-w-0">
                  <Upload className="w-3.5 h-3.5 text-[var(--adm-accent)] shrink-0" />
                  <span className="truncate text-[var(--adm-text)]">
                    {payProof ? payProof.name : 'Pilih foto bukti transfer...'}
                  </span>
                </span>
                <span className="text-[11px] font-semibold text-[var(--adm-accent)] shrink-0">
                  {payProof ? 'Ganti' : 'Unggah'}
                </span>
                <input
                  id="pay-proof"
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    if (validationError) setValidationError('')
                    onChangePayProof(e.target.files?.[0] || null)
                  }}
                  className="hidden"
                />
              </label>
            </div>
          )}

          {/* Fixed-height validation feedback slot */}
          <div className="min-h-[20px] flex items-center" role="alert" aria-live="polite">
            {validationError && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                {validationError}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={paying}
            className="w-full h-11 px-5 rounded-xl bg-[var(--adm-accent)] hover:bg-[var(--adm-accent-hover)] text-white dark:text-[#0E0F12] text-sm font-semibold transition-[background-color,transform,opacity] duration-150 active:scale-[0.99] motion-reduce:active:scale-100 cursor-pointer disabled:opacity-55 inline-flex items-center justify-center gap-2"
          >
            {paying && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{paying ? 'Memproses...' : 'Konfirmasi Pembayaran'}</span>
          </button>
        </form>
      </AdminModal>

      {/* =========================================== RECONCILE CONFIRM MODAL */}
      <AdminModal
        open={reconcileConfirmOpen}
        onClose={onCloseReconcileConfirm}
        className="max-w-md p-6 sm:p-7 text-center space-y-5"
        labelledBy="reconcile-title"
      >
        <div
          className={`w-11 h-11 mx-auto rounded-xl border flex items-center justify-center ${
            isBalanced
              ? 'bg-[var(--adm-recessed)] border-[var(--adm-hairline)] text-[var(--adm-text-muted)]'
              : 'bg-amber-500/12 border-amber-500/30 text-amber-700 dark:text-amber-300'
          }`}
        >
          <Wallet className="w-5 h-5" strokeWidth={1.8} />
        </div>

        <div className="space-y-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--adm-text-subtle)]">
            Konfirmasi Tutup Kas Harian
          </span>
          <h3
            id="reconcile-title"
            className="text-lg font-semibold tracking-[-0.015em] text-[var(--adm-text)]"
          >
            Simpan rekonsiliasi hari ini?
          </h3>
          <p className="text-xs leading-relaxed text-[var(--adm-text-muted)] text-pretty">
            Data rekonsiliasi harian yang telah disimpan akan tercatat di arsip keuangan klinik.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 text-left">
          <div className="adm-recessed rounded-xl p-3.5">
            <span className="block text-[11px] text-[var(--adm-text-subtle)]">Kas Fisik</span>
            <span className="mt-0.5 block font-semibold text-sm tabular-nums text-[var(--adm-text)]">
              {formatRupiah(physicalTotal)}
            </span>
          </div>
          <div className="adm-recessed rounded-xl p-3.5">
            <span className="block text-[11px] text-[var(--adm-text-subtle)]">Status Selisih</span>
            <span
              className={`mt-0.5 block font-semibold text-sm tabular-nums ${
                isBalanced
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-700 dark:text-amber-300'
              }`}
            >
              {isBalanced
                ? 'Sesuai (Rp 0)'
                : `${variance < 0 ? '-' : '+'}${formatRupiah(Math.abs(variance))}`}
            </span>
          </div>
        </div>

        <div className="min-h-[20px] flex items-center justify-center">
          <p
            className={`text-xs ${
              isBalanced
                ? 'text-[var(--adm-text-subtle)]'
                : 'font-medium text-amber-700 dark:text-amber-300'
            }`}
          >
            {isBalanced
              ? 'Total kas fisik sesuai dengan pencatatan sistem.'
              : 'Terdapat selisih kas — pastikan catatan rekonsiliasi sudah sesuai.'}
          </p>
        </div>

        <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={onCloseReconcileConfirm}
            className="h-11 flex-1 px-4 rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] text-xs font-semibold text-[var(--adm-text)] hover:border-[var(--adm-accent)] transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onCommitReconcile}
            disabled={reconciling}
            className="h-11 flex-1 px-4 rounded-xl bg-[var(--adm-accent)] hover:bg-[var(--adm-accent-hover)] text-white dark:text-[#0E0F12] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-55 inline-flex items-center justify-center gap-2"
          >
            {reconciling && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Ya, Simpan Rekonsiliasi</span>
          </button>
        </div>
      </AdminModal>
    </>
  )
}
