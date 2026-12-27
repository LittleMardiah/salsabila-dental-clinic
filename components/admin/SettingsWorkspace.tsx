'use client'

import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  Archive,
  BookOpen,
  Cloud,
  CloudUpload,
  Download,
  Eye,
  HardDrive,
  Info,
  Loader2,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Upload,
  Volume2,
  X,
} from 'lucide-react'
import AdminModal from '@/components/admin/AdminModal'
import {
  CLINIC_VOICE_PRESETS,
  announceClinicCall,
  getActiveVoiceLabel,
  getClinicVoicePreset,
  setClinicVoicePreset,
  warmClinicVoices,
  type ClinicVoicePresetId,
} from '@/lib/clinic-voice'

export interface MenuPrefsState {
  antrian: boolean
  emr: boolean
  keuangan: boolean
  audit: boolean
}

export type DriveStorageState = {
  connected: boolean
  reconnectRequired?: boolean
  usedBytes: number
  limitBytes: number
  accountEmail?: string | null
} | null

interface SettingsWorkspaceProps {
  draftPrefs: MenuPrefsState
  onChangeDraftPrefs: (next: MenuPrefsState) => void
  savingPrefs: boolean
  onSavePreferences: () => void
  driveStorage: DriveStorageState
  storageError: boolean
  storageLoading: boolean
  onRefreshStorage: () => void
  zipBusy: boolean
  onDownloadZip: () => void
  cloudBackupBusy: boolean
  onUploadCloudBackup: () => void
  gdriveConnected: boolean
  onDisconnectDrive: () => void
  onConnectDrive: () => void
  demoPortalEnabled: boolean
  savingDemoToggle: boolean
  onToggleDemoPortal: (next: boolean) => void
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

const BACKUP_GUIDE_STEPS = [
  {
    num: '01',
    title: 'Gunakan 1 Akun Google Drive Klinik yang Tetap',
    text: 'Hubungkan satu akun Gmail khusus klinik (kapasitas 15 GB) lewat tombol Hubungkan Google Drive. Seluruh foto EMR intraoral, bukti transfer, dan arsip cloud akan tersimpan otomatis di akun ini.',
  },
  {
    num: '02',
    title: 'Unggah Backup ke Google Drive Secara Berkala',
    text: 'Klik tombol Backup ke Google Drive Sekarang setiap akhir minggu atau setelah sesi praktik padat. Sistem akan mengemas database pasien, EMR, antrean, dan keuangan ke file .zip langsung di Drive.',
  },
  {
    num: '03',
    title: 'Simpan Salinan Offline di Laptop / Flashdisk',
    text: 'Sebulan sekali, klik Unduh ZIP Sekarang di panel Arsip Lokal lalu simpan di folder aman komputer klinik atau flashdisk sebagai cadangan ganda apabila akses cloud bermasalah.',
  },
  {
    num: '04',
    title: 'Jaga Konsistensi Email untuk Foto EMR',
    text: 'Demi keamanan rekam medis, foto EMR diakses langsung menggunakan izin OAuth akun Google yang mengunggahnya. Jika mengganti ke email Gmail lain, foto lama dari email sebelumnya tidak dapat dibuka.',
  },
] as const

const RESTORE_GUIDE_STEPS = [
  {
    num: '01',
    title: 'Siapkan File Arsip Backup (.zip)',
    text: 'Ambil file backup terbaru (backup-YYYY-MM-DD....zip) dari cadangan lokal laptop atau unduh terlebih dahulu dari Google Drive klinik.',
  },
  {
    num: '02',
    title: 'Buka Dialog Pemulihan Data',
    text: 'Pada panel Sinkronisasi Google Drive di halaman Pengaturan, klik tombol Pulihkan dari Backup.',
  },
  {
    num: '03',
    title: 'Masukkan Kode Keamanan 8 Digit & Pilih File',
    text: 'Ketik kode akses admin 8 digit (sama dengan kode Tahap 1 saat login admin), lalu unggah file .zip yang sudah disiapkan.',
  },
  {
    num: '04',
    title: 'Verifikasi & Tunggu Muat Ulang Otomatis',
    text: 'Klik Verifikasi & Pulihkan. Sistem otomatis membuat snapshot cadangan sementara sebelum memulihkan data, lalu halaman akan memuat ulang setelah selesai.',
  },
] as const

function formatStorageBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB'
  const gb = bytes / (1024 * 1024 * 1024)
  if (gb >= 1) return `${gb.toFixed(2)} GB`
  const mb = bytes / (1024 * 1024)
  return `${mb.toFixed(1)} MB`
}

export default function SettingsWorkspace({
  draftPrefs,
  onChangeDraftPrefs,
  savingPrefs,
  onSavePreferences,
  driveStorage,
  storageError,
  storageLoading,
  onRefreshStorage,
  zipBusy,
  onDownloadZip,
  cloudBackupBusy,
  onUploadCloudBackup,
  gdriveConnected,
  onDisconnectDrive,
  onConnectDrive,
  demoPortalEnabled,
  savingDemoToggle,
  onToggleDemoPortal,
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
  const [guideOpen, setGuideOpen] = useState(false)
  const [guideTab, setGuideTab] = useState<'backup' | 'restore'>('backup')
  const [voicePreset, setVoicePreset] = useState<ClinicVoicePresetId>('lembut')
  const [activeVoiceName, setActiveVoiceName] = useState<string>(
    'Suara Perempuan Indonesia (Bawaan Perangkat)'
  )

  useEffect(() => {
    setVoicePreset(getClinicVoicePreset())
    warmClinicVoices()
    const syncLabel = () => setActiveVoiceName(getActiveVoiceLabel())
    syncLabel()
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', syncLabel)
      return () => {
        window.speechSynthesis.removeEventListener?.('voiceschanged', syncLabel)
      }
    }
  }, [])

  const handleSelectVoicePreset = (next: ClinicVoicePresetId) => {
    setVoicePreset(next)
    setClinicVoicePreset(next)
    announceClinicCall('A-01', 'Nadia', { preset: next })
  }

  const isDriveConnected = gdriveConnected && !driveStorage?.reconnectRequired
  const reconnectRequired = Boolean(driveStorage?.reconnectRequired)

  const usedBytes = driveStorage?.usedBytes ?? 0
  const limitBytes =
    driveStorage && driveStorage.limitBytes > 0
      ? driveStorage.limitBytes
      : 15 * 1024 * 1024 * 1024
  const storagePercent =
    driveStorage?.connected && limitBytes > 0
      ? Math.min(100, (usedBytes / limitBytes) * 100)
      : 0

  const isHighStorage = storagePercent >= 80
  const isRestoreSuccess = restoreStatus.toLowerCase().includes('berhasil')

  return (
    <div className="space-y-5 sm:space-y-6 adm-panel-shift">
      {/* Header Row with Demo Preview Toggle + Calm Guide Trigger */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--adm-text-subtle)]">
            Konfigurasi Klinik
          </span>
          <h1 className="mt-0.5 text-2xl font-bold tracking-[-0.02em] text-[var(--adm-text)]">
            Pengaturan
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto shrink-0">
          {/* Demo Portal PWA Visibility Switch (Left of Panduan Backup) */}
          <button
            type="button"
            role="switch"
            aria-checked={demoPortalEnabled}
            disabled={savingDemoToggle}
            onClick={() => onToggleDemoPortal(!demoPortalEnabled)}
            title="Aktifkan atau sembunyikan halaman Pratinjau Demo Portal Pasien (/pasien/demo)"
            className="inline-flex items-center gap-2.5 h-10 px-3.5 rounded-xl border border-[var(--adm-hairline)] bg-[var(--adm-elevated)] hover:border-[var(--adm-accent)] text-xs sm:text-sm font-medium text-[var(--adm-text)] transition-[border-color,opacity] duration-150 cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <span className="inline-flex items-center gap-1.5">
              {savingDemoToggle ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--adm-accent)]" />
              ) : (
                <Eye
                  className={`w-4 h-4 ${
                    demoPortalEnabled ? 'text-[var(--adm-accent)]' : 'text-[var(--adm-text-muted)]'
                  }`}
                  strokeWidth={1.85}
                />
              )}
              <span>Demo PWA</span>
            </span>
            <span
              aria-hidden="true"
              className={`w-9 h-5 rounded-full transition-colors duration-200 flex items-center px-0.5 border ${
                demoPortalEnabled
                  ? 'bg-[var(--adm-accent)] border-transparent'
                  : 'bg-[var(--adm-recessed)] border-[var(--adm-border-strong)]'
              }`}
            >
              <span
                className={`w-3.5 h-3.5 rounded-full transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  demoPortalEnabled
                    ? 'translate-x-3.5 bg-white dark:bg-[#0E0F12]'
                    : 'translate-x-0.5 bg-[var(--adm-text-subtle)]/75'
                }`}
              />
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setGuideTab('backup')
              setGuideOpen(true)
            }}
            className="group inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl border border-[var(--adm-hairline)] bg-[var(--adm-elevated)] hover:border-[var(--adm-accent)] text-xs sm:text-sm font-medium text-[var(--adm-text)] transition-[border-color,color,transform] duration-150 active:scale-[0.98] motion-reduce:active:scale-100 cursor-pointer whitespace-nowrap"
          >
            <BookOpen
              className="w-4 h-4 text-[var(--adm-text-muted)] group-hover:text-[var(--adm-accent)] transition-colors shrink-0"
              strokeWidth={1.85}
            />
            <span>Panduan Backup &amp; Pemulihan</span>
          </button>
        </div>
      </div>

      {/* Split-Column Settings Grid (lg:grid-cols-12 gap-6) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (lg:col-span-5): Preferensi Tampilan Menu + Gaya Suara Panggilan */}
        <div className="lg:col-span-5 space-y-5">
        <section className="adm-card rounded-2xl p-5 space-y-4">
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

        {/* Panel Suara Panggilan Antrean */}
        <section className="adm-card rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-[var(--adm-hairline)]">
            <div className="flex items-start gap-3 min-w-0">
              <div className="h-9 w-9 shrink-0 rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] flex items-center justify-center text-[var(--adm-accent)]">
                <Volume2 className="w-4 h-4" strokeWidth={1.85} />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-[var(--adm-text)]">
                  Suara Panggilan Antrean
                </h2>
                <p className="mt-0.5 text-xs text-[var(--adm-text-muted)]">
                  Pilih gaya sapaan suara perempuan &amp; uji langsung di perangkat ini.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            {CLINIC_VOICE_PRESETS.map((preset) => {
              const active = voicePreset === preset.id
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectVoicePreset(preset.id)}
                  aria-pressed={active}
                  className={`w-full text-left px-3.5 py-3 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                    active
                      ? 'bg-[var(--adm-accent-soft)]/70 border-[var(--adm-accent)] text-[var(--adm-text)]'
                      : 'adm-recessed hover:border-[var(--adm-border-strong)]'
                  }`}
                >
                  <div className="min-w-0">
                    <span className="block text-sm font-semibold text-[var(--adm-text)]">
                      {preset.label}
                    </span>
                    <span className="block text-[11px] text-[var(--adm-text-subtle)]">
                      {preset.description}
                    </span>
                  </div>
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      active ? 'bg-[var(--adm-accent)]' : 'bg-[var(--adm-hairline)]'
                    }`}
                  />
                </button>
              )
            })}
          </div>

          <div className="pt-1 flex items-center justify-between gap-3 text-[11px] text-[var(--adm-text-subtle)]">
            <span className="truncate" title={activeVoiceName}>
              Suara aktif: <strong className="font-medium text-[var(--adm-text-muted)]">{activeVoiceName}</strong>
            </span>
            <button
              type="button"
              onClick={() => announceClinicCall('A-01', 'Nadia', { preset: voicePreset })}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 px-3 rounded-lg bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] hover:border-[var(--adm-accent)] text-xs font-semibold text-[var(--adm-text)] transition-colors cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5 text-[var(--adm-accent)]" />
              <span>Coba Suara</span>
            </button>
          </div>
        </section>
        </div>

        {/* Right Column (lg:col-span-7): Google Drive Quota, Local ZIP & Drive Sync/Restore */}
        <div className="lg:col-span-7 space-y-5">
          {/* Panel 1: Penyimpanan Google Drive (15 GB) */}
          <section className="adm-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="h-9 w-9 shrink-0 rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] flex items-center justify-center text-[var(--adm-text-muted)] mt-0.5">
                  <HardDrive className="w-4 h-4" strokeWidth={1.8} />
                </div>
                <div className="min-w-0">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--adm-text-subtle)]">
                    Penyimpanan Google Drive
                  </span>
                  <h2 className="mt-0.5 text-base font-bold text-[var(--adm-text)]">
                    Kuota Foto EMR &amp; Arsip Cloud
                  </h2>
                  <span className="font-mono-tech text-[11px] text-[var(--adm-text-subtle)] truncate block">
                    {driveStorage?.accountEmail
                      ? `Akun: ${driveStorage.accountEmail}`
                      : 'Folder: SalsaDental / EMR & Finance'}
                  </span>
                </div>
              </div>

              <span
                className={`font-mono-tech text-xs font-semibold tabular-nums px-2.5 py-1 rounded-lg border ${
                  storageError || reconnectRequired || isHighStorage
                    ? 'bg-amber-500/12 border-amber-500/30 text-amber-800 dark:text-amber-300'
                    : 'bg-[var(--adm-recessed)] border-[var(--adm-hairline)] text-[var(--adm-text)]'
                }`}
              >
                {storageLoading && !driveStorage
                  ? 'Memuat...'
                  : driveStorage?.connected
                    ? `${formatStorageBytes(usedBytes)} / ${formatStorageBytes(limitBytes)}`
                    : reconnectRequired
                      ? 'Perlu Hubungkan Ulang'
                      : storageError
                        ? 'Tidak tersedia'
                        : 'Belum Terhubung'}
              </span>
            </div>

            <div className="bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] w-full h-2 rounded-full overflow-hidden">
              <div
                style={{
                  width: driveStorage?.connected ? `${Math.max(2, storagePercent)}%` : '0%',
                }}
                className={`h-full rounded-full transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isHighStorage ? 'bg-amber-500' : 'bg-[var(--adm-accent)]'
                }`}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[var(--adm-text-muted)]">
                {driveStorage?.connected
                  ? 'Foto intraoral, scan rahang, bukti transfer, dan backup cloud tersimpan langsung di Google Drive klinik.'
                  : reconnectRequired
                    ? 'Sesi OAuth Google Drive telah berakhir. Klik Hubungkan Google Drive di bawah untuk menyinkronkan ulang.'
                    : storageError
                      ? 'Kuota Google Drive sementara gagal dibaca. Coba segarkan kembali.'
                      : 'Hubungkan Google Drive untuk melihat kapasitas penyimpanan 15 GB dan mengaktifkan foto EMR.'}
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
                <span>Segarkan kapasitas Drive</span>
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
                  Unduh salinan lengkap basis data pasien, rekam medis, dan laporan keuangan ke
                  komputer Anda.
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

          {/* Panel 3: Sinkronisasi Google Drive, Backup Cloud & Restore */}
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
                      isDriveConnected
                        ? 'bg-emerald-500/12 border-emerald-600/20 text-emerald-700 dark:text-emerald-400'
                        : reconnectRequired
                          ? 'bg-amber-500/12 border-amber-500/30 text-amber-800 dark:text-amber-300'
                          : 'bg-[var(--adm-recessed)] border-[var(--adm-hairline)] text-[var(--adm-text-muted)]'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isDriveConnected
                          ? 'bg-emerald-600 dark:bg-emerald-400'
                          : reconnectRequired
                            ? 'bg-amber-600 dark:bg-amber-400'
                            : 'bg-[var(--adm-text-subtle)]'
                      }`}
                    />
                    <span>
                      {isDriveConnected
                        ? 'Terhubung'
                        : reconnectRequired
                          ? 'Perlu Hubungkan Ulang'
                          : 'Belum Terhubung'}
                    </span>
                  </span>
                </div>
              </div>

              {isDriveConnected ? (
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
                  className="group inline-flex h-10 items-center gap-2 px-4 rounded-xl bg-[var(--adm-accent)] hover:bg-[var(--adm-accent-hover)] text-white dark:text-[#0E0F12] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Cloud className="w-3.5 h-3.5" strokeWidth={1.85} />
                  <span>
                    {reconnectRequired ? 'Hubungkan Ulang Drive' : 'Hubungkan Google Drive'}
                  </span>
                </button>
              )}
            </div>

            <div className="pt-4 border-t border-[var(--adm-hairline)] space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onUploadCloudBackup}
                  disabled={!isDriveConnected || cloudBackupBusy}
                  className="h-11 px-4 rounded-xl bg-[var(--adm-accent)] hover:bg-[var(--adm-accent-hover)] text-white dark:text-[#0E0F12] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-[background-color,transform,opacity] duration-150 active:scale-[0.99] motion-reduce:active:scale-100 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  {cloudBackupBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  ) : (
                    <CloudUpload className="w-4 h-4 shrink-0" strokeWidth={1.85} />
                  )}
                  <span>
                    {cloudBackupBusy ? 'Mengunggah Backup...' : 'Backup ke Google Drive'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onOpenRestore}
                  className="h-11 px-4 rounded-xl border border-amber-500/35 bg-amber-500/12 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4 shrink-0" strokeWidth={1.85} />
                  <span>Pulihkan dari Backup</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] text-[var(--adm-text-subtle)]">
                <span>* Pemulihan memerlukan kode konfirmasi 8 digit &amp; file arsip .zip.</span>
                <button
                  type="button"
                  onClick={() => {
                    setGuideTab('restore')
                    setGuideOpen(true)
                  }}
                  className="font-semibold text-[var(--adm-accent)] hover:underline underline-offset-4 cursor-pointer"
                >
                  Lihat langkah pemulihan
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* ======================================= BACKUP & RESTORE GUIDE MODAL */}
      <AdminModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        className="max-w-xl p-6 sm:p-7 space-y-5"
        labelledBy="backup-guide-title"
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--adm-hairline)]">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--adm-text-subtle)]">
              <BookOpen className="w-3.5 h-3.5 shrink-0 text-[var(--adm-accent)]" strokeWidth={2} />
              <span>Dokumentasi Operasional</span>
            </span>
            <h3
              id="backup-guide-title"
              className="mt-1 text-lg font-bold tracking-[-0.015em] text-[var(--adm-text)]"
            >
              Panduan Backup &amp; Pemulihan Data
            </h3>
            <p className="mt-0.5 text-xs text-[var(--adm-text-muted)]">
              Ringkasan langkah aman untuk mencadangkan dan memulihkan arsip Salsa Dental Clinic.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setGuideOpen(false)}
            aria-label="Tutup panduan"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] text-[var(--adm-text-muted)] hover:text-[var(--adm-text)] hover:border-[var(--adm-accent)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.85} />
          </button>
        </div>

        {/* Calm Segmented Switcher */}
        <div
          role="tablist"
          aria-label="Pilih topik panduan"
          className="adm-track grid grid-cols-2 gap-1 p-1 rounded-xl"
        >
          {(
            [
              { id: 'backup', label: 'Cara Backup Aman' },
              { id: 'restore', label: 'Cara Pemulihan (Restore)' },
            ] as const
          ).map((item) => {
            const active = guideTab === item.id
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setGuideTab(item.id)}
                className={`h-9 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'adm-pill-active text-[var(--adm-text)]'
                    : 'border border-transparent text-[var(--adm-text-muted)] hover:text-[var(--adm-text)]'
                }`}
              >
                {item.label}
              </button>
            )
          })}
        </div>

        {/* Numbered Steps */}
        <ol
          key={guideTab}
          className="adm-panel-shift divide-y divide-[var(--adm-hairline)] border-y border-[var(--adm-hairline)]"
        >
          {(guideTab === 'backup' ? BACKUP_GUIDE_STEPS : RESTORE_GUIDE_STEPS).map((step) => (
            <li key={step.num} className="py-3.5 flex items-start gap-3.5">
              <span className="font-mono-tech text-[11px] font-semibold tabular-nums px-2 py-0.5 rounded-md bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] text-[var(--adm-text-muted)] shrink-0 mt-0.5">
                {step.num}
              </span>
              <div className="min-w-0 space-y-0.5">
                <h4 className="text-xs sm:text-sm font-semibold text-[var(--adm-text)]">
                  {step.title}
                </h4>
                <p className="text-xs leading-relaxed text-[var(--adm-text-muted)] text-pretty">
                  {step.text}
                </p>
              </div>
            </li>
          ))}
        </ol>

        {/* Quiet Safety Callout */}
        <div className="adm-recessed rounded-xl p-3.5 flex items-start gap-3">
          {guideTab === 'backup' ? (
            <ShieldCheck
              className="w-4 h-4 shrink-0 text-[var(--adm-accent)] mt-0.5"
              strokeWidth={1.85}
            />
          ) : (
            <Info
              className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5"
              strokeWidth={1.85}
            />
          )}
          <p className="text-xs leading-relaxed text-[var(--adm-text-muted)] text-pretty">
            {guideTab === 'backup'
              ? 'Disarankan menyimpan file ZIP di dua tempat: Google Drive klinik dan penyimpanan lokal laptop agar operasional tetap aman saat darurat.'
              : 'Proses pemulihan mengganti data tabel dengan isi file ZIP. Pastikan Anda sudah mengunduh arsip terbaru sebelum menjalankan pemulihan.'}
          </p>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setGuideOpen(false)}
            className="inline-flex h-10 items-center justify-center px-5 rounded-xl bg-[var(--adm-accent)] hover:bg-[var(--adm-accent-hover)] text-white dark:text-[#0E0F12] text-xs font-semibold transition-colors cursor-pointer"
          >
            Mengerti, Tutup
          </button>
        </div>
      </AdminModal>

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
          className="absolute top-4 right-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] text-[var(--adm-text-muted)] hover:text-[var(--adm-text)] hover:border-[var(--adm-accent)] transition-colors cursor-pointer"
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
