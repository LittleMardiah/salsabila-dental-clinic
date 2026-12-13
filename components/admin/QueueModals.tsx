'use client'

import { Check, Copy, Loader2, Ticket, UserPlus, X } from 'lucide-react'
import AdminModal from '@/components/admin/AdminModal'

export interface RegistrationFormState {
  name: string
  phone: string
  email: string
  complaint: string
}

export interface QueueTicketState {
  queueNo: string
  name: string
  code?: string | null
}

interface QueueModalsProps {
  regType: 'manual' | 'online' | null
  regForm: RegistrationFormState
  regError: string
  registering: boolean
  onCloseRegistration: () => void
  onChangeRegForm: (next: RegistrationFormState) => void
  onSubmitRegistration: (e: React.FormEvent) => void
  ticket: QueueTicketState | null
  copiedToken: boolean
  onCloseTicket: () => void
  onCopyToken: (code: string) => void
}

export default function QueueModals({
  regType,
  regForm,
  regError,
  registering,
  onCloseRegistration,
  onChangeRegForm,
  onSubmitRegistration,
  ticket,
  copiedToken,
  onCloseTicket,
  onCopyToken,
}: QueueModalsProps) {
  const isOnline = regType === 'online'

  return (
    <>
      {/* =================================================== REGISTRATION MODAL */}
      <AdminModal
        open={Boolean(regType)}
        onClose={onCloseRegistration}
        className="max-w-md p-6 sm:p-7"
        labelledBy="registration-title"
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--adm-hairline)]">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--adm-text-subtle)]">
              {isOnline ? (
                <Ticket className="w-3.5 h-3.5 shrink-0 text-[var(--adm-accent)]" strokeWidth={1.9} />
              ) : (
                <UserPlus className="w-3.5 h-3.5 shrink-0 text-[var(--adm-accent)]" strokeWidth={1.9} />
              )}
              <span>Pendaftaran · {isOnline ? 'Online' : 'Manual'}</span>
            </span>
            <h3
              id="registration-title"
              className="mt-1 text-lg font-bold tracking-[-0.015em] text-[var(--adm-text)]"
            >
              {isOnline ? 'Tambah Pasien Online' : 'Tambah Pasien Manual'}
            </h3>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--adm-text-muted)]">
              {isOnline
                ? 'Nomor antrean dan token pantau 6 karakter akan diterbitkan otomatis.'
                : 'Daftarkan pasien langsung di resepsionis untuk panggilan nomor antrean.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onCloseRegistration}
            aria-label="Tutup"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] text-[var(--adm-text-muted)] hover:text-[var(--adm-text)] hover:border-[var(--adm-accent)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.85} />
          </button>
        </div>

        <form onSubmit={onSubmitRegistration} className="mt-5 space-y-3.5">
          <div className="space-y-1.5">
            <label
              htmlFor="reg-patient-name"
              className="block text-xs font-semibold text-[var(--adm-text)]"
            >
              Nama Lengkap <span className="text-[var(--adm-accent)]">*</span>
            </label>
            <input
              id="reg-patient-name"
              type="text"
              required
              autoFocus
              value={regForm.name}
              onChange={(e) => onChangeRegForm({ ...regForm, name: e.target.value })}
              placeholder="Contoh: Siti Rahmawati"
              className="adm-recessed w-full h-11 px-4 rounded-xl text-sm focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="reg-patient-phone"
              className="block text-xs font-semibold text-[var(--adm-text)]"
            >
              No. Telepon / WhatsApp
            </label>
            <input
              id="reg-patient-phone"
              type="tel"
              inputMode="tel"
              value={regForm.phone}
              onChange={(e) => onChangeRegForm({ ...regForm, phone: e.target.value })}
              placeholder="08xxxxxxxxxx"
              className="adm-recessed w-full h-11 px-4 rounded-xl text-sm tabular-nums focus:outline-none"
            />
          </div>

          {isOnline && (
            <div className="space-y-1.5">
              <label
                htmlFor="reg-patient-email"
                className="block text-xs font-semibold text-[var(--adm-text)]"
              >
                Email Pasien
              </label>
              <input
                id="reg-patient-email"
                type="email"
                value={regForm.email}
                onChange={(e) => onChangeRegForm({ ...regForm, email: e.target.value })}
                placeholder="pasien@email.com"
                className="adm-recessed w-full h-11 px-4 rounded-xl text-sm focus:outline-none"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="reg-patient-complaint"
              className="block text-xs font-semibold text-[var(--adm-text)]"
            >
              Keluhan / Keperluan
            </label>
            <input
              id="reg-patient-complaint"
              type="text"
              value={regForm.complaint}
              onChange={(e) => onChangeRegForm({ ...regForm, complaint: e.target.value })}
              placeholder="Contoh: Scaling rutin, sakit gigi geraham"
              className="adm-recessed w-full h-11 px-4 rounded-xl text-sm focus:outline-none"
            />
          </div>

          {/* Fixed-Height Validation Slot */}
          <div className="min-h-[20px] flex items-center text-xs">
            {regError ? (
              <p role="alert" className="text-rose-600 dark:text-rose-400 font-medium">
                {regError}
              </p>
            ) : (
              <span className="text-[var(--adm-text-subtle)]">
                Kolom bertanda * wajib diisi sebelum menyimpan antrean.
              </span>
            )}
          </div>

          <button
            type="submit"
            disabled={registering}
            className="w-full h-11 px-5 rounded-xl bg-[var(--adm-accent)] hover:bg-[var(--adm-accent-hover)] text-white dark:text-[#0E0F12] text-sm font-semibold transition-[background-color,transform,opacity] duration-150 active:scale-[0.99] motion-reduce:active:scale-100 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
          >
            {registering && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{registering ? 'Menyimpan...' : 'Simpan & Buat Kode'}</span>
          </button>
        </form>
      </AdminModal>

      {/* ================================================ TICKET / CODE MODAL */}
      <AdminModal
        open={Boolean(ticket)}
        onClose={onCloseTicket}
        className="max-w-sm p-6 sm:p-7 text-center"
        labelledBy="ticket-title"
      >
        <button
          type="button"
          onClick={onCloseTicket}
          aria-label="Tutup tiket"
          className="absolute top-4 right-4 inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] text-[var(--adm-text-muted)] hover:text-[var(--adm-text)] hover:border-[var(--adm-accent)] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" strokeWidth={1.85} />
        </button>

        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[var(--adm-accent-soft)] text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--adm-accent)]">
          <Ticket className="w-3.5 h-3.5" strokeWidth={2} />
          <span>Tiket Antrean Aktif</span>
        </span>

        <h3
          id="ticket-title"
          className="mt-3 text-lg font-bold tracking-[-0.015em] text-[var(--adm-text)] break-words"
        >
          {ticket?.name}
        </h3>

        <div className="mt-3.5 font-mono-tech text-5xl sm:text-[56px] font-bold leading-none tracking-tight tabular-nums text-[var(--adm-accent)]">
          {ticket?.queueNo}
        </div>

        {ticket?.code ? (
          <div className="mt-5 space-y-3.5">
            <div className="adm-recessed py-4 px-5 rounded-xl">
              <span className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--adm-text-subtle)]">
                Token Akses 6-Karakter
              </span>
              <span className="mt-1.5 block font-mono-tech text-2xl font-bold tracking-[0.28em] tabular-nums text-[var(--adm-text)]">
                {ticket.code}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onCopyToken(ticket.code || '')}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--adm-accent)] hover:bg-[var(--adm-accent-hover)] text-white dark:text-[#0E0F12] px-5 text-sm font-semibold transition-[background-color,transform] duration-150 active:scale-[0.99] motion-reduce:active:scale-100 cursor-pointer"
            >
              {copiedToken ? (
                <>
                  <Check className="w-4 h-4" strokeWidth={2.2} />
                  <span>Token Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" strokeWidth={1.85} />
                  <span>Salin Kode Token</span>
                </>
              )}
            </button>
          </div>
        ) : (
          <p className="mt-5 py-4 px-4 rounded-xl adm-recessed text-xs leading-relaxed text-[var(--adm-text-muted)] text-pretty">
            Registrasi manual tidak menerbitkan token pantau. Pasien akan dipanggil langsung oleh
            resepsionis sesuai nomor antrean.
          </p>
        )}
      </AdminModal>
    </>
  )
}
