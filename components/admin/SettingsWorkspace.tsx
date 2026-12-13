'use client'

import {
  AlertTriangle,
  Archive,
  Cloud,
  Download,
  Eye,
  HardDrive,
  Loader2,
  Lock,
  RefreshCw,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react'
import AdminModal from '@/components/admin/AdminModal'

export interface MenuPrefsState {
  antrian: boolean
  emr: boolean
  keuangan: boolean
  audit: boolean
}

export type StorageInfoState = {
  sizeMB: number
  fileCount: number
} | null

interface SettingsWorkspaceProps {
  draftPrefs: MenuPrefsState
  onChangeDraftPrefs: (next: MenuPrefsState) => void
  savingPrefs: boolean
  onSavePreferences: () => void
  storage: StorageInfoState
  storageError: boolean
  storageLoading: boolean
  sizeMB: number
  storagePercent: number
  onRefreshStorage: () => void
  zipBusy: boolean
  onDownloadZip: () => void
  gdriveConnected: boolean
  onDisconnectDrive: () => void
  onConnectDrive: () => void
  restoreOpen: boolean
  restoreCode: string
  restoreFile: File | null
  restoreStatus: string
  restoring: boolean
  onOpenRestore: () => void
  onCloseRestore: () => void
  onChangeRestoreCode: (digits: string) => void
  onChangeRestoreFile: (file: File | null) => void
  onSubmitRestore: () => void
}

const MENU_ITEMS: { key: keyof MenuPrefsState; label: string; desc: string }[] = [
  { key: 'antrian', label: 'Antrean', desc: 'Papan antrean harian & panggilan suara' },
  { key: 'emr', label: 'EMR', desc: 'Rekam medis elektronik & odontogram FDI' },
  { key: 'keuangan', label: 'Keuangan', desc: 'Konfirmasi tagihan & rekonsiliasi kas' },
  { key: 'audit', label: 'Audit Log', desc: 'Catatan jejak aktivitas staf' },
]

export default function SettingsWorkspace({
  draftPrefs,
  onChangeDraftPrefs,
  savingPrefs,
  onSavePreferences,
  storage,
  storageError,
  storageLoading,
  sizeMB,
  storagePercent,
  onRefreshStorage,
  zipBusy,
  onDownloadZip,
  gdriveConnected,
  onDisconnectDrive,
  onConnectDrive,
  restoreOpen,
  restoreCode,
  restoreFile,
  restoreStatus,
  restoring,
  onOpenRestore,
  onCloseRestore,
  onChangeRestoreCode,
  onChangeRestoreFile,
  onSubmitRestore,
}: SettingsWorkspaceProps) {
  const isHighStorage = storagePercent >= 80
  const isRestoreSuccess = restoreStatus.toLowerCase().includes('berhasil')

  return (
    <div className="space-y-5 sm:space-y-6 adm-panel-shift">
      {/* Header */}
      <div>
        <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--adm-text-subtle)]">
          Konfigurasi Klinik
        </span>
        <h1 className="mt-0.5 text-2xl font-bold tracking-[-0.02em] text-[var(--adm-text)]">
          Pengaturan
        </h1>
      </div>

      {/* Split-Column Settings Grid (lg:grid-cols-12 gap-6) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (lg:col-span-5): Preferensi Tampilan Menu */}
        <section className="lg:col-span-5 adm-card rounded-2xl p-5 space-y-4">
          <div className="flex items-start gap-3 pb-3.5 border-b border-[var(--adm-hairline)]">
            <div className="h-9 w-9 shrink-0 rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] flex items-center justify-center text-[var(--adm-text-muted)]">
              <Eye className="w-4 h-4" strokeWidth={1.8} />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[var(--adm-text)]">
                Preferensi Tampilan Menu
              </h2>
              <p className="mt-0.5 text-xs text-[var(--adm-text-muted)]">
                Pilih modul yang tampil pada bilah navigasi sidebar admin.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            {MENU_ITEMS.map((menu) => {
              const checked = draftPrefs[menu.key]
              return (
                <label
                  key={menu.key}
                  className="adm-recessed flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl cursor-pointer transition-colors hover:bg-[var(--adm-surface-hover)] hover:border-[var(--adm-border-strong)]"
                >
                  <div className="min-w-0">
                    <span className="block text-sm font-semibold text-[var(--adm-text)]">
                      {menu.label}
                    </span>
                    <span className="block text-[11px] text-[var(--adm-text-subtle)] truncate">
                      {menu.desc}
                    </span>
                  </div>

                  <span className="relative inline-flex shrink-0 items-center">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        onChangeDraftPrefs({ ...draftPrefs, [menu.key]: e.target.checked })
                      }
                      className="sr-only peer"
                    />
                    <span
                      aria-hidden="true"
                      className={`w-10 h-6 rounded-full transition-colors duration-200 flex items-center px-0.5 border peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--adm-accent)] peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-[var(--adm-elevated)] ${
                        checked
                          ? 'bg-[var(--adm-accent)] border-transparent'
                          : 'bg-[var(--adm-elevated)] border-[var(--adm-border-strong)]'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-full transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          checked
                            ? 'translate-x-4 bg-white dark:bg-[#0E0F12]'
                            : 'translate-x-0.5 bg-[var(--adm-text-subtle)]/70'
                        }`}
                      />
                    </span>
                  </span>
                </label>
              )
            })}

            <div className="adm-recessed flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl opacity-65 select-none">
              <div className="min-w-0">
                <span className="block text-sm font-semibold text-[var(--adm-text)]">
                  Pengaturan (Terkunci)
                </span>
                <span className="block text-[11px] text-[var(--adm-text-subtle)]">
                  Selalu aktif agar konfigurasi tetap dapat diakses
                </span>
              </div>
              <Lock className="w-4 h-4 shrink-0 text-[var(--adm-text-subtle)]" strokeWidth={1.85} />
            </div>
          </div>

          <button
            type="button"
            onClick={onSavePreferences}
            disabled={savingPrefs}
            className="w-full h-11 px-5 rounded-xl bg-[var(--adm-accent)] hover:bg-[var(--adm-accent-hover)] text-white dark:text-[#0E0F12] text-sm font-semibold transition-[background-color,transform,opacity] duration-150 active:scale-[0.99] motion-reduce:active:scale-100 cursor-pointer disabled:opacity-55 inline-flex items-center justify-center gap-2"
          >
            {savingPrefs && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{savingPrefs ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
          </button>
        </section>

        {/* Right Column (lg:col-span-7): 3 Stacked Storage, Local ZIP & Drive/Restore Panels */}
        <div className="lg:col-span-7 space-y-5">
          {/* Panel 1: Penyimpanan Supabase */}
          <section className="adm-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="h-9 w-9 shrink-0 rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] flex items-center justify-center text-[var(--adm-text-muted)] mt-0.5">
                  <HardDrive className="w-4 h-4" strokeWidth={1.8} />
                </div>
                <div className="min-w-0">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--adm-text-subtle)]">
                    Penyimpanan Supabase
                  </span>
                  <h2 className="mt-0.5 text-base font-bold text-[var(--adm-text)]">
                    Bucket Foto Klinis
                  </h2>
                  <span className="font-mono-tech text-[11px] text-[var(--adm-text-subtle)]">
                    Bucket: emr-photos
                  </span>
                </div>
              </div>

              <span
                className={`font-mono-tech text-xs font-semibold tabular-nums px-2.5 py-1 rounded-lg border ${
                  storageError || isHighStorage
                    ? 'bg-amber-500/12 border-amber-500/30 text-amber-800 dark:text-amber-300'
                    : 'bg-[var(--adm-recessed)] border-[var(--adm-hairline)] text-[var(--adm-text)]'
                }`}
              >
                {storage
                  ? `${sizeMB.toFixed(2)} MB / 500 MB`
                  : storageError
                    ? 'Tidak tersedia'
                    : 'Memuat...'}
              </span>
            </div>

            <div className="bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] w-full h-2 rounded-full overflow-hidden">
              <div
                style={{ width: `${Math.max(2, storagePercent)}%` }}
                className={`h-full rounded-full transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isHighStorage ? 'bg-amber-500' : 'bg-[var(--adm-accent)]'
                }`}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[var(--adm-text-muted)]">
                {storage
                  ? `${storage.fileCount} foto tersimpan. Ruang tersedia untuk foto intraoral & rontgen.`
                  : storageError
                    ? 'Ukuran bucket tidak dapat dibaca. Periksa konfigurasi Supabase.'
                    : 'Menghitung penggunaan bucket...'}
              </p>

              <button
                type="button"
                onClick={onRefreshStorage}
                disabled={storageLoading}
                className="group inline-flex h-8 items-center gap-1.5 text-xs font-semibold text-[var(--adm-text-muted)] hover:text-[var(--adm-accent)] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 transition-colors ${
                    storageLoading
                      ? 'animate-spin text-[var(--adm-accent)]'
                      : 'text-[var(--adm-text-subtle)] group-hover:text-[var(--adm-accent)]'
                  }`}
                  strokeWidth={1.85}
                />
                <span>Segarkan ukuran penyimpanan</span>
              </button>
            </div>
          </section>

          {/* Panel 2: Arsip Lokal (ZIP) */}
          <section className="adm-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="h-9 w-9 shrink-0 rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] flex items-center justify-center text-[var(--adm-text-muted)] mt-0.5">
                <Archive className="w-4 h-4" strokeWidth={1.8} />
              </div>
              <div className="min-w-0">
                <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--adm-text-subtle)]">
                  Arsip Lokal
                </span>
                <h2 className="mt-0.5 text-base font-bold text-[var(--adm-text)]">
                  Arsip Data Klinik (ZIP)
                </h2>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--adm-text-muted)]">
                  Unduh salinan lengkap basis data pasien, rekam medis, dan laporan keuangan.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onDownloadZip}
              disabled={zipBusy}
              className="group shrink-0 inline-flex h-10 items-center justify-center gap-2 px-4 rounded-xl bg-[var(--adm-elevated)] border border-[var(--adm-hairline)] hover:border-[var(--adm-accent)] text-xs font-semibold text-[var(--adm-text)] transition-[border-color,transform] duration-150 active:scale-[0.98] motion-reduce:active:scale-100 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {zipBusy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--adm-accent)]" />
              ) : (
                <Download
                  className="w-3.5 h-3.5 text-[var(--adm-text-muted)] group-hover:text-[var(--adm-accent)] transition-colors"
                  strokeWidth={1.85}
                />
              )}
              <span>{zipBusy ? 'Mengunduh ZIP...' : 'Unduh ZIP Sekarang'}</span>
            </button>
          </section>

          {/* Panel 3: Sinkronisasi Google Drive & Restore */}
          <section className="adm-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="h-9 w-9 shrink-0 rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] flex items-center justify-center text-[var(--adm-text-muted)] mt-0.5">
                  <Cloud className="w-4 h-4" strokeWidth={1.8} />
                </div>
                <div className="min-w-0">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--adm-text-subtle)]">
                    Sinkronisasi Google Drive
                  </span>
                  <h2 className="mt-0.5 text-base font-bold text-[var(--adm-text)]">
                    Cadangan Cloud &amp; Pemulihan
                  </h2>
                  <span
                    className={`mt-1.5 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                      gdriveConnected
                        ? 'bg-emerald-500/12 border-emerald-600/20 text-emerald-700 dark:text-emerald-400'
                        : 'bg-[var(--adm-recessed)] border-[var(--adm-hairline)] text-[var(--adm-text-muted)]'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        gdriveConnected
                          ? 'bg-emerald-600 dark:bg-emerald-400'
                          : 'bg-[var(--adm-text-subtle)]'
                      }`}
                    />
                    <span>{gdriveConnected ? 'Terhubung' : 'Belum Terhubung'}</span>
                  </span>
                </div>
              </div>

              {gdriveConnected ? (
                <button
                  type="button"
                  onClick={onDisconnectDrive}
                  className="group inline-flex h-10 items-center gap-2 px-4 rounded-xl bg-[var(--adm-elevated)] border border-[var(--adm-hairline)] hover:border-rose-500/45 hover:text-rose-600 dark:hover:text-rose-400 text-xs font-semibold text-[var(--adm-text)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Cloud
                    className="w-3.5 h-3.5 text-[var(--adm-text-muted)] group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors"
                    strokeWidth={1.85}
                  />
                  <span>Putuskan Drive</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onConnectDrive}
                  className="group inline-flex h-10 items-center gap-2 px-4 rounded-xl bg-[var(--adm-elevated)] border border-[var(--adm-hairline)] hover:border-[var(--adm-accent)] text-xs font-semibold text-[var(--adm-text)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Cloud
                    className="w-3.5 h-3.5 text-[var(--adm-text-muted)] group-hover:text-[var(--adm-accent)] transition-colors"
                    strokeWidth={1.85}
                  />
                  <span>Hubungkan Google Drive</span>
                </button>
              )}
            </div>

            <div className="pt-4 border-t border-[var(--adm-hairline)] space-y-2">
              <button
                type="button"
                onClick={onOpenRestore}
                className="w-full h-11 px-5 rounded-xl border border-amber-500/35 bg-amber-500/12 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 shrink-0" strokeWidth={1.85} />
                <span>Pulihkan dari Backup</span>
              </button>
              <p className="text-[11px] text-center text-[var(--adm-text-subtle)]">
                * Memerlukan kode konfirmasi 8 digit dan file backup .zip.
              </p>
            </div>
          </section>
        </div>
      </div>

      {/* ================================================= BACKUP RESTORE MODAL */}
      <AdminModal
        open={restoreOpen}
        onClose={onCloseRestore}
        className="max-w-sm p-6 space-y-5"
        labelledBy="restore-title"
      >
        <button
          type="button"
          onClick={onCloseRestore}
          aria-label="Tutup"
          className="absolute top-4 right-4 inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] text-[var(--adm-text-muted)] hover:text-[var(--adm-text)] hover:border-[var(--adm-accent)] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" strokeWidth={1.85} />
        </button>

        <div className="text-center space-y-2 pt-1">
          <div className="w-11 h-11 mx-auto rounded-xl bg-amber-500/12 border border-amber-500/30 flex items-center justify-center text-amber-700 dark:text-amber-300">
            <AlertTriangle className="w-5 h-5" strokeWidth={1.8} />
          </div>
          <h3
            id="restore-title"
            className="text-lg font-bold tracking-[-0.015em] text-[var(--adm-text)]"
          >
            Konfirmasi Pemulihan Backup
          </h3>
          <p className="text-xs leading-relaxed text-[var(--adm-text-muted)] text-pretty">
            Masukkan kode keamanan 8 digit dan pilih file backup. Seluruh data saat ini akan
            diganti dengan isi backup.
          </p>
        </div>

        <div className="space-y-3.5">
          <div className="space-y-1.5">
            <label
              htmlFor="restore-code-input"
              className="block text-xs font-semibold text-[var(--adm-text)]"
            >
              Kode Konfirmasi (8 Digit)
            </label>
            <input
              id="restore-code-input"
              type="password"
              inputMode="numeric"
              maxLength={8}
              value={restoreCode}
              onChange={(e) => onChangeRestoreCode(e.target.value.replace(/\D/g, ''))}
              placeholder="• • • • • • • •"
              aria-label="Kode restore"
              className="adm-recessed w-full h-11 px-4 rounded-xl text-center font-mono-tech tabular-nums text-base font-semibold tracking-[0.28em] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-[var(--adm-text)]">
              File Arsip Backup (.zip)
            </span>
            <label
              className={`adm-recessed flex items-center justify-between gap-3 h-11 px-4 rounded-xl border-dashed text-xs cursor-pointer transition-colors ${
                restoreFile
                  ? '!border-[var(--adm-accent)]/50'
                  : '!border-[var(--adm-hairline)] hover:!border-[var(--adm-accent)]'
              }`}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <Upload
                  className={`w-3.5 h-3.5 shrink-0 ${
                    restoreFile ? 'text-[var(--adm-accent)]' : 'text-[var(--adm-text-muted)]'
                  }`}
                />
                <span className="truncate text-[var(--adm-text)]">
                  {restoreFile ? restoreFile.name : 'Pilih file backup (.zip)...'}
                </span>
              </span>
              <span className="text-[11px] font-semibold text-[var(--adm-accent)] shrink-0">
                {restoreFile ? 'Ganti' : 'Pilih'}
              </span>
              <input
                type="file"
                accept=".zip"
                onChange={(e) => onChangeRestoreFile(e.target.files?.[0] || null)}
                className="hidden"
                aria-label="File backup"
              />
            </label>
          </div>

          <div className="min-h-[20px] flex items-center justify-center text-center text-xs">
            {restoreStatus && (
              <p
                role="alert"
                className={`font-medium ${
                  isRestoreSuccess
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {restoreStatus}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onSubmitRestore}
            disabled={restoring}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-amber-500/35 bg-amber-500/15 hover:bg-amber-500/25 text-amber-900 dark:text-amber-200 px-5 text-sm font-semibold transition-colors cursor-pointer disabled:opacity-55"
          >
            {restoring && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{restoring ? 'Memulihkan...' : 'Verifikasi & Pulihkan'}</span>
          </button>
        </div>
      </AdminModal>
    </div>
  )
}
