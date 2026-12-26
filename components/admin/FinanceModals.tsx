'use client'

import { useState } from 'react'
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  FileText,
  Loader2,
  Printer,
  Upload,
  Wallet,
  X,
} from 'lucide-react'
import AdminModal from '@/components/admin/AdminModal'
import { formatQueueNumber, formatRupiah } from '@/lib/ui-theme'
import type { TransactionItem } from '@/lib/dashboard-types'

interface FinanceModalsProps {
  paymentTarget: TransactionItem | null
  payAmount: string
  payMethod: 'CASH' | 'TRANSFER'
  payProof: File | null
  paying: boolean
  isDemo?: boolean
  onClosePayment: () => void
  onChangePayAmount: (digits: string) => void
  onChangePayMethod: (method: 'CASH' | 'TRANSFER') => void
  onChangePayProof: (file: File | null) => void
  onSubmitPayment: (e: React.FormEvent) => void
  invoiceTarget: TransactionItem | null
  onCloseInvoice: () => void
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

function formatInvoiceNumber(trx: TransactionItem): string {
  const d = new Date(trx.confirmedAt || trx.createdAt)
  const year = Number.isNaN(d.getTime()) ? new Date().getFullYear() : d.getFullYear()
  return `INV-${year}-${String(trx.id).padStart(4, '0')}`
}

function formatInvoiceDate(value: string | null | undefined): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function printInvoiceDocument(trx: TransactionItem) {
  const win = window.open('', '_blank', 'width=720,height=860')
  if (!win) {
    window.print()
    return
  }
  const invNo = formatInvoiceNumber(trx)
  const queueNo = formatQueueNumber(trx.queue.queueNumber)
  const methodLabel =
    trx.paymentMethod === 'CASH'
      ? 'Tunai'
      : trx.paymentMethod === 'TRANSFER'
        ? 'Digital / Transfer'
        : '—'
  const procedure = trx.queue.procedure || 'Layanan Perawatan Gigi'
  const dateLabel = formatInvoiceDate(trx.confirmedAt || trx.createdAt)
  const amountLabel = formatRupiah(trx.amount)

  win.document.write(`<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Kwitansi ${escapeHtml(invNo)} — Salsabila Dental Clinic</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 32px;
      font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif;
      color: #111318;
      background: #ffffff;
    }
    .sheet {
      max-width: 600px;
      margin: 0 auto;
      border: 1px solid #e4e5e9;
      border-radius: 16px;
      padding: 32px;
    }
    .top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 1px solid #e4e5e9;
      padding-bottom: 18px;
      margin-bottom: 20px;
    }
    .brand { font-size: 20px; font-weight: 700; letter-spacing: -0.02em; }
    .brand span { color: #b86b77; }
    .sub { font-size: 12px; color: #5c606a; margin-top: 4px; }
    .badge {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 8px;
      font-size: 11px;
      font-weight: 700;
      background: #ecfdf5;
      color: #047857;
      border: 1px solid #a7f3d0;
    }
    .inv-no { font-family: ui-monospace, monospace; font-size: 12px; color: #5c606a; margin-top: 6px; text-align: right; }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px 24px;
      margin-bottom: 20px;
      font-size: 13px;
    }
    .label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #717684; }
    .val { font-weight: 600; margin-top: 3px; }
    .item-box {
      border: 1px solid #e4e5e9;
      border-radius: 12px;
      padding: 16px;
      background: #f9fafb;
      margin-bottom: 20px;
    }
    .row { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; font-size: 13px; }
    .total-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-top: 14px;
      padding-top: 14px;
      border-top: 1px dashed #d1d5db;
      font-size: 16px;
      font-weight: 700;
    }
    .foot {
      margin-top: 24px;
      padding-top: 16px;
      border-top: 1px solid #e4e5e9;
      font-size: 11px;
      color: #717684;
      display: flex;
      justify-content: space-between;
    }
    @media print {
      body { padding: 0; }
      .sheet { border: none; max-width: 100%; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="top">
      <div>
        <div class="brand">Salsa <span>Dental</span></div>
        <div class="sub">Salsabila Dental Clinic · Kwitansi Pembayaran Resmi</div>
      </div>
      <div>
        <div style="text-align:right;"><span class="badge">LUNAS</span></div>
        <div class="inv-no">${escapeHtml(invNo)}</div>
      </div>
    </div>

    <div class="grid">
      <div>
        <div class="label">Nama Pasien</div>
        <div class="val">${escapeHtml(trx.patient.name)}</div>
      </div>
      <div>
        <div class="label">Nomor Antrean / RM</div>
        <div class="val">${escapeHtml(queueNo)}${trx.patient.noRm ? ` · ${escapeHtml(trx.patient.noRm)}` : ''}</div>
      </div>
      <div>
        <div class="label">Tanggal Pembayaran</div>
        <div class="val">${escapeHtml(dateLabel)} WIB</div>
      </div>
      <div>
        <div class="label">Metode Pembayaran</div>
        <div class="val">${escapeHtml(methodLabel)}</div>
      </div>
    </div>

    <div class="item-box">
      <div class="row">
        <span>${escapeHtml(procedure)}</span>
        <strong>${escapeHtml(amountLabel)}</strong>
      </div>
      <div class="total-row">
        <span>Total Dibayar</span>
        <span>${escapeHtml(amountLabel)}</span>
      </div>
    </div>

    <div class="foot">
      <span>Terima kasih telah mempercayakan kesehatan gigi Anda kepada Salsabila Dental Clinic.</span>
      <span>Dicetak otomatis oleh sistem CRM</span>
    </div>
  </div>
  <script>window.onload = function(){ window.focus(); window.print(); };</script>
</body>
</html>`)
  win.document.close()
}

export default function FinanceModals({
  paymentTarget,
  payAmount,
  payMethod,
  payProof,
  paying,
  isDemo = false,
  onClosePayment,
  onChangePayAmount,
  onChangePayMethod,
  onChangePayProof,
  onSubmitPayment,
  invoiceTarget,
  onCloseInvoice,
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
    if (!isDemo && payMethod === 'TRANSFER' && !payProof) {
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
                Bukti Transfer {!isDemo && <span className="text-[var(--adm-accent)]">*</span>}
                {isDemo && (
                  <span className="ml-1 font-normal text-[var(--adm-text-subtle)]">
                    (opsional di mode demo)
                  </span>
                )}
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

      {/* ================================================= INVOICE / KWITANSI */}
      <AdminModal
        open={Boolean(invoiceTarget)}
        onClose={onCloseInvoice}
        className="max-w-lg p-6 sm:p-7"
        labelledBy="invoice-title"
      >
        {invoiceTarget && (
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--adm-hairline)]">
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--adm-text-subtle)]">
                  <FileText className="w-3.5 h-3.5 text-[var(--adm-accent)]" strokeWidth={2} />
                  <span>Kwitansi Resmi Pembayaran</span>
                </span>
                <h3
                  id="invoice-title"
                  className="mt-1 text-lg font-bold tracking-[-0.02em] text-[var(--adm-text)]"
                >
                  Salsa <span className="text-[var(--adm-accent)]">Dental</span> Clinic
                </h3>
                <p className="mt-0.5 font-mono-tech text-xs tabular-nums text-[var(--adm-text-subtle)]">
                  {formatInvoiceNumber(invoiceTarget)}
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseInvoice}
                aria-label="Tutup kwitansi"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] text-[var(--adm-text-muted)] hover:text-[var(--adm-text)] hover:border-[var(--adm-accent)] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.85} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="adm-recessed rounded-xl p-3 space-y-0.5">
                <span className="text-[11px] text-[var(--adm-text-subtle)]">Nama Pasien</span>
                <p className="font-semibold text-[var(--adm-text)] break-words">
                  {invoiceTarget.patient.name}
                </p>
                {invoiceTarget.patient.noRm && (
                  <p className="font-mono-tech text-[11px] text-[var(--adm-text-subtle)]">
                    {invoiceTarget.patient.noRm}
                  </p>
                )}
              </div>

              <div className="adm-recessed rounded-xl p-3 space-y-0.5">
                <span className="text-[11px] text-[var(--adm-text-subtle)]">Status &amp; Antrean</span>
                <div className="flex items-center gap-1.5 pt-0.5">
                  <span className="font-mono-tech font-bold text-[var(--adm-accent)]">
                    {formatQueueNumber(invoiceTarget.queue.queueNumber)}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border border-emerald-600/20 text-[10px] font-semibold">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Lunas</span>
                  </span>
                </div>
                <p className="text-[11px] text-[var(--adm-text-subtle)]">
                  {invoiceTarget.paymentMethod === 'CASH'
                    ? 'Tunai'
                    : invoiceTarget.paymentMethod === 'TRANSFER'
                      ? 'Digital / Transfer'
                      : '—'}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--adm-hairline)] bg-[var(--adm-recessed)]/50 p-4 space-y-3 text-xs">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-[11px] uppercase tracking-[0.05em] text-[var(--adm-text-subtle)]">
                    Rincian Layanan
                  </span>
                  <p className="mt-0.5 font-semibold text-sm text-[var(--adm-text)]">
                    {invoiceTarget.queue.procedure || 'Layanan Perawatan Gigi'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--adm-text-subtle)]">
                    {formatInvoiceDate(invoiceTarget.confirmedAt || invoiceTarget.createdAt)} WIB
                  </p>
                </div>
                <span className="font-semibold text-sm tabular-nums text-[var(--adm-text)] shrink-0">
                  {formatRupiah(invoiceTarget.amount)}
                </span>
              </div>

              <div className="pt-3 border-t border-dashed border-[var(--adm-hairline)] flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--adm-text-muted)]">
                  Total Dibayar
                </span>
                <span className="text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {formatRupiah(invoiceTarget.amount)}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={onCloseInvoice}
                className="h-10 flex-1 px-4 rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] hover:border-[var(--adm-accent)] text-xs font-semibold text-[var(--adm-text)] transition-colors cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => printInvoiceDocument(invoiceTarget)}
                className="h-10 flex-1 px-4 rounded-xl bg-[var(--adm-accent)] hover:bg-[var(--adm-accent-hover)] text-white dark:text-[#0E0F12] text-xs font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak / Simpan PDF</span>
              </button>
            </div>
          </div>
        )}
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
