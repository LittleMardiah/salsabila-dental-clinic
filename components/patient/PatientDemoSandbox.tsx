'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  ArrowRight,
  BellRing,
  CalendarDays,
  Check,
  Clock,
  Copy,
  Eye,
  FileText,
  Home,
  Loader2,
  Plus,
  ShieldCheck,
  Smartphone,
  Stethoscope,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { PatientBrand, PatientThemeButton } from '@/components/patient/PatientBrand'
import FollowUpCard from '@/components/patient/FollowUpCard'
import ToothChart from '@/components/patient/ToothChart'
import AllergyAlertBanner from '@/components/patient/AllergyBadge'
import VisitRecordCard from '@/components/patient/VisitRecordCard'
import QueueCallAlertModal from '@/components/patient/QueueCallAlertModal'
import PhotoLightbox, { type LightboxPhoto } from '@/components/admin/PhotoLightbox'
import { useDarkMode } from '@/components/ui/sanctuary'
import {
  announceClinicCall,
  playSoftClinicChime,
  unlockClinicAudio,
  warmClinicVoices,
} from '@/lib/clinic-voice'
import { DEFAULT_LEGEND, DEFAULT_TEETH_QUADRANTS, formatDateID, formatRupiah } from '@/lib/ui-theme'
import type { PortalNextControl, PortalQueue, PortalVisit } from '@/types/patient-portal'

type DemoTab = 'beranda' | 'rekam-medis' | 'jadwal' | 'profil'
type LightboxState = { photos: LightboxPhoto[]; index: number }

const NAV_ITEMS: { id: DemoTab; label: string; icon: typeof Home }[] = [
  { id: 'beranda', label: 'Beranda', icon: Home },
  { id: 'rekam-medis', label: 'Rekam Medis', icon: FileText },
  { id: 'jadwal', label: 'Jadwal', icon: CalendarDays },
  { id: 'profil', label: 'Profil', icon: User },
]

const AFTERCARE = [
  {
    id: 'restorasi',
    category: 'Tambal Gigi',
    title: 'Panduan Pasca Tambal Gigi',
    points: [
      'Hindari menggigit makanan keras atau lengket pada sisi tambalan selama 24 jam pertama.',
      'Kurangi konsumsi kopi, teh pekat, atau minuman berwarna dalam 12 jam awal.',
      'Sensasi ngilu ringan terhadap minuman dingin selama 2–3 hari pertama tergolong wajar.',
    ],
  },
  {
    id: 'scaling',
    category: 'Pembersihan Karang',
    title: 'Panduan Pasca Pembersihan Karang Gigi',
    points: [
      'Gunakan sikat gigi berbulu lembut dan sikat secara perlahan di area batas gusi.',
      'Berkumur dengan air garam hangat bila gusi terasa sedikit sensitif di hari pertama.',
      'Jadwalkan pembersihan karang gigi rutin setiap 6 bulan sekali.',
    ],
  },
  {
    id: 'bedah',
    category: 'Pencabutan Gigi',
    title: 'Panduan Pasca Pencabutan Gigi',
    points: [
      'Gigit kasa steril selama 30–45 menit hingga perdarahan berhenti sepenuhnya.',
      'Hindari berkumur terlalu keras, meludah berulang, atau minum memakai sedotan selama 24 jam.',
      'Konsumsi makanan lunak bersuhu ruang serta obat sesuai resep dokter.',
    ],
  },
]

function isoDaysFromNow(offsetDays: number): string {
  const date = new Date()
  date.setDate(date.getDate() + offsetDays)
  return date.toISOString()
}

export default function PatientDemoSandbox() {
  const { theme } = useDarkMode()
  const [checkingGate, setCheckingGate] = useState(true)
  const [demoEnabled, setDemoEnabled] = useState(true)
  const [activeTab, setActiveTab] = useState<DemoTab>('beranda')
  const [notice, setNotice] = useState('')
  const [lightbox, setLightbox] = useState<LightboxState | null>(null)
  const [openGuide, setOpenGuide] = useState<string>('restorasi')
  const [installSheet, setInstallSheet] = useState(false)

  // Local-only simulated patient profile & queue state (never touches database)
  const [patient, setPatient] = useState({
    noRm: 'RM-2026-0148',
    name: 'Rina Marlina',
    birthDate: '1996-05-14',
    phone: '0812 3456 7890',
    email: 'rina.demo@contoh.id',
    allergies: 'Alergi Penisilin & Amoxicillin',
  })
  const [editingProfile, setEditingProfile] = useState(false)
  const [profileDraft, setProfileDraft] = useState(patient)
  const [activeQueue, setActiveQueue] = useState<PortalQueue | null>(null)
  const [soundEnabled, setSoundEnabled] = useState(false)
  const [callAlert, setCallAlert] = useState<{ open: boolean; isRecall: boolean }>({
    open: false,
    isRecall: false,
  })
  const [countdownSec, setCountdownSec] = useState<number | null>(null)
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    warmClinicVoices()
    return () => {
      if (countdownTimerRef.current) clearInterval(countdownTimerRef.current)
    }
  }, [])

  useEffect(() => {
    let mounted = true
    fetch('/api/clinic/status', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!mounted) return
        if (data && typeof data.demoPortalEnabled === 'boolean') {
          setDemoEnabled(data.demoPortalEnabled)
        }
      })
      .catch(() => {
        // Keep preview accessible on transient network hiccup
      })
      .finally(() => {
        if (mounted) setCheckingGate(false)
      })
    return () => {
      mounted = false
    }
  }, [])

  const switchDemoTab = (tab: DemoTab) => {
    setActiveTab(tab)
    fetch('/api/clinic/status', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.demoPortalEnabled === false) {
          setDemoEnabled(false)
        }
      })
      .catch(() => undefined)
  }

  const showNotice = (msg: string) => {
    setNotice(msg)
    window.setTimeout(() => setNotice((curr) => (curr === msg ? '' : curr)), 2800)
  }

  const demoVisits = useMemo<PortalVisit[]>(
    () => [
      {
        id: 1002,
        queueId: 502,
        queueLabel: 'A-03',
        queueDate: isoDaysFromNow(-4),
        keluhanUtama: 'Gigi geraham kanan atas terasa ngilu saat minum dingin',
        diagnosa: 'Karies Dentin Gigi 16 & Karang Gigi Ringan',
        tindakan: 'Scaling Ultrasonik & Penambalan Komposit Estetik',
        resepObat: 'Asam Mefenamat 500 mg (3×1 bila nyeri) · Obat kumur antiseptik',
        catatanTambahan:
          'Kondisi gusi membaik. Hindari makanan terlalu keras di sisi kanan selama 24 jam pertama.',
        odontogram: {
          marks: {
            '16': { color: '#EAB308', label: 'Karies' },
            '24': { color: '#3B82F6', label: 'Tambalan' },
            '46': { color: '#92400E', label: 'Root Canal' },
          } as Record<string, { color: string; label: string }>,
          quadrants: DEFAULT_TEETH_QUADRANTS,
          legend: DEFAULT_LEGEND,
        },
        dokterPenanggungJawab: 'drg. Salsabila',
        followUpDate: isoDaysFromNow(7),
        followUpTime: '16:00 – 16:30 WIB',
        createdAt: isoDaysFromNow(-4),
        billing: {
          amount: 450000,
          status: 'CONFIRMED',
          paymentMethod: 'TRANSFER',
          confirmedAt: isoDaysFromNow(-4),
        },
        photos: [
          {
            id: 901,
            name: 'Foto Intraoral — Rahang Atas.jpg',
            uploadedAt: isoDaysFromNow(-4),
            url: '/demo/emr-intraoral.jpg',
          },
          {
            id: 902,
            name: 'Rontgen Periapikal — Gigi 16.jpg',
            uploadedAt: isoDaysFromNow(-4),
            url: '/demo/emr-xray.jpg',
          },
        ],
      },
      {
        id: 1001,
        queueId: 501,
        queueLabel: 'A-01',
        queueDate: isoDaysFromNow(-38),
        keluhanUtama: 'Pemeriksaan rutin 6 bulanan & pembersihan karang gigi',
        diagnosa: 'Kalkulus Supragingiva Ringan',
        tindakan: 'Scaling & Polishing Seluruh Rahang',
        resepObat: null,
        catatanTambahan:
          'Kebersihan rongga mulut sangat baik. Dianjurkan sikat gigi lembut 2× sehari dan benang gigi malam hari.',
        odontogram: {
          marks: {
            '24': { color: '#3B82F6', label: 'Tambalan' },
          } as Record<string, { color: string; label: string }>,
          quadrants: DEFAULT_TEETH_QUADRANTS,
          legend: DEFAULT_LEGEND,
        },
        dokterPenanggungJawab: 'drg. Salsabila',
        followUpDate: null,
        followUpTime: null,
        createdAt: isoDaysFromNow(-38),
        billing: {
          amount: 300000,
          status: 'CONFIRMED',
          paymentMethod: 'CASH',
          confirmedAt: isoDaysFromNow(-38),
        },
        photos: [],
      },
    ],
    []
  )

  const nextControl: PortalNextControl = useMemo(
    () => ({
      id: 1002,
      date: isoDaysFromNow(7),
      source: 'doctor',
      label: 'Rekomendasi dokter',
      status: 'DOCTOR',
      preferredTime: '16:00 – 16:30 WIB',
      note: null,
      procedure: 'Evaluasi Tambalan & Kontrol Berkala',
      doctor: 'drg. Salsabila',
    }),
    []
  )

  const clearCallCountdown = () => {
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current)
      countdownTimerRef.current = null
    }
    setCountdownSec(null)
  }

  const sendDemoSystemNotification = async (queueLabel: string, patientName: string, isRecall: boolean) => {
    if (typeof window === 'undefined' || !('Notification' in window)) return
    if (Notification.permission !== 'granted') return
    const title = isRecall
      ? `Panggilan Ulang — Nomor ${queueLabel}`
      : `Giliran Anda — Nomor ${queueLabel}`
    const body = `${patientName}, silakan menuju ruang pemeriksaan Salsabila Dental Clinic.`
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration()
        if (reg && typeof reg.showNotification === 'function') {
          await reg.showNotification(title, {
            body,
            icon: '/icons/icon-192.png',
            badge: '/icons/icon-192.png',
            tag: 'salsa-demo-queue-call',
          })
          return
        }
      }
      new Notification(title, { body, icon: '/icons/icon-192.png' })
    } catch {
      // Fall back quietly to the in-app pop-up modal + vibration + voice.
    }
  }

  const triggerSimulatedCall = (forceRecall?: boolean) => {
    const current = activeQueue
    if (!current) return
    const isRecall = forceRecall ?? current.status === 'CALLED'
    const nowIso = new Date().toISOString()

    setActiveQueue({
      ...current,
      status: 'CALLED',
      statusLabel: 'Sedang dilayani',
      position: 0,
      servingLabel: current.label,
      calledAt: nowIso,
    })
    setCallAlert({ open: true, isRecall })
    announceClinicCall(current.label, patient.name, { vibrate: true })
    void sendDemoSystemNotification(current.label, patient.name, isRecall)
  }

  const handleSimulateCallNow = () => {
    clearCallCountdown()
    unlockClinicAudio()
    setSoundEnabled(true)
    triggerSimulatedCall()
  }

  const handleSimulateDelayedCall = async () => {
    if (!activeQueue) return
    clearCallCountdown()
    unlockClinicAudio()
    setSoundEnabled(true)

    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        try {
          const perm = await Notification.requestPermission()
          if (perm === 'granted') {
            showNotice('Izin notifikasi aktif · Panggilan masuk dalam 5 detik')
          } else {
            showNotice('Notifikasi browser ditolak · Pop-up & suara tetap berjalan 5 detik lagi')
          }
        } catch {
          showNotice('Panggilan simulasi masuk dalam 5 detik')
        }
      } else if (Notification.permission === 'granted') {
        showNotice('Panggilan masuk dalam 5 detik · Coba pindah tab/layar untuk cek notif')
      } else {
        showNotice('Pop-up & suara masuk 5 detik lagi (izin notif browser nonaktif)')
      }
    } else {
      showNotice('Panggilan simulasi masuk dalam 5 detik')
    }

    let remaining = 5
    setCountdownSec(remaining)
    countdownTimerRef.current = setInterval(() => {
      remaining -= 1
      if (remaining <= 0) {
        clearCallCountdown()
        triggerSimulatedCall()
      } else {
        setCountdownSec(remaining)
      }
    }, 1000)
  }

  const toggleDemoSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev
      if (next) {
        unlockClinicAudio()
        playSoftClinicChime()
        showNotice('Suara panggilan otomatis aktif di perangkat Anda')
      } else {
        showNotice('Suara panggilan dimatikan')
      }
      return next
    })
  }

  const takeSimulatedQueue = () => {
    clearCallCountdown()
    setActiveQueue({
      id: 999,
      number: 4,
      label: 'A-04',
      status: 'WAITING',
      statusLabel: 'Menunggu giliran',
      position: 2,
      waitingCount: 3,
      servingLabel: 'A-02',
      calledAt: null,
      date: new Date().toISOString(),
    })
    showNotice('Simulasi antrean A-04 dibuat (hanya di browser Anda)')
  }

  const copyRm = async () => {
    try {
      await navigator.clipboard.writeText(patient.noRm)
      showNotice(`No. RM contoh ${patient.noRm} disalin`)
    } catch {
      showNotice(`No. RM contoh: ${patient.noRm}`)
    }
  }

  const saveProfileDraft = (e: React.FormEvent) => {
    e.preventDefault()
    setPatient(profileDraft)
    setEditingProfile(false)
    showNotice('Perubahan profil disimulasikan (tidak mengubah database klinik)')
  }

  const openPhotos = (visit: PortalVisit, index: number) => {
    setLightbox({
      photos: visit.photos.map((photo) => ({ src: photo.url, name: photo.name })),
      index,
    })
  }

  if (checkingGate) {
    return (
      <div className="patient-portal flex min-h-[100dvh] flex-col items-center justify-center gap-3 px-4 text-center">
        <Loader2 className="h-5 w-5 animate-spin text-[var(--pp-accent)]" />
        <p className="text-xs text-[var(--pp-muted)]">Menyiapkan pratinjau portal pasien...</p>
      </div>
    )
  }

  if (!demoEnabled) {
    return (
      <div className="patient-portal flex min-h-[100dvh] flex-col items-center justify-center px-6 py-12 text-center">
        <div className="pp-card max-w-md space-y-5 rounded-[28px] p-7">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--pp-soft)] text-[var(--pp-accent)]">
            <Eye className="h-5 w-5" strokeWidth={1.8} />
          </div>
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[var(--pp-accent)]">Pratinjau Portal Pasien</p>
            <h1 className="font-editorial text-2xl font-semibold text-[var(--pp-text)]">
              Mode Pratinjau Sedang Dinonaktifkan
            </h1>
            <p className="text-xs leading-relaxed text-[var(--pp-secondary)] text-pretty">
              Admin klinik saat ini menonaktifkan mode pratinjau demo. Jika Anda sudah terdaftar
              sebagai pasien, silakan masuk menggunakan akun resmi Anda.
            </p>
          </div>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <Link
              href="/pasien/masuk"
              className="pp-accent-btn inline-flex min-h-11 flex-1 items-center justify-center rounded-full px-5 text-xs font-semibold"
            >
              Masuk Portal Pasien
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full border border-[var(--pp-hairline)] bg-[var(--pp-soft)] px-5 text-xs font-semibold text-[var(--pp-text)] hover:border-[var(--pp-accent)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Beranda</span>
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const latest = demoVisits[0]
  const firstName = patient.name.split(' ')[0] || 'Rina'

  return (
    <div className="patient-portal relative min-h-[100dvh] w-full overflow-x-clip">
      {/* Calm Demo Preview Banner (Single-Row Clean on Mobile, Full Copy on Desktop) */}
      <div className="sticky top-0 z-50 border-b border-[var(--pp-hairline)] bg-[var(--pp-elevated)]/95 backdrop-blur-md">
        <div className="mx-auto flex h-10 max-w-[1280px] items-center justify-between gap-2 px-4 sm:px-6 md:px-8 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--pp-accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--pp-accent)] shrink-0">
              <Eye className="h-3 w-3" strokeWidth={2} />
              <span>Pratinjau</span>
            </span>
            <span className="text-[11px] font-medium text-[var(--pp-secondary)] sm:hidden whitespace-nowrap">
              Data contoh
            </span>
            <span className="hidden sm:inline truncate text-xs text-[var(--pp-secondary)]">
              Data contoh interaktif · tidak memengaruhi data asli klinik
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Link
              href="/pasien/masuk"
              className="inline-flex items-center gap-1 font-semibold text-[var(--pp-accent)] hover:underline whitespace-nowrap text-[11px] sm:text-xs"
            >
              <span>Masuk Akun Asli</span>
              <ArrowRight className="h-3 w-3 sm:hidden" />
            </Link>
            <Link
              href="/"
              className="hidden sm:inline font-medium text-[var(--pp-secondary)] hover:text-[var(--pp-text)] whitespace-nowrap"
            >
              Beranda
            </Link>
          </div>
        </div>
      </div>

      {/* Mobile Header */}
      <header className="pp-glass sticky top-10 z-30 border-b border-[var(--pp-hairline)] md:hidden">
        <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-2.5 min-w-0">
          <PatientBrand />
          <div className="flex shrink-0 items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--pp-hairline)] bg-emerald-500/12 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>Klinik Buka</span>
            </span>
            <PatientThemeButton />
          </div>
        </div>
      </header>

      <div className="relative z-10 mx-auto w-full max-w-[680px] md:flex md:max-w-[1280px] md:gap-8 md:px-8 lg:gap-12 lg:px-10">
        {/* Desktop Sidebar (1:1 Mirror of PatientShell) */}
        <aside className="hidden md:flex md:w-[244px] md:shrink-0 md:flex-col md:py-8 lg:w-[272px]">
          <div className="sticky top-16 flex max-h-[calc(100dvh-5rem)] flex-col gap-8">
            <div className="space-y-1.5 px-1">
              <PatientBrand />
              <p className="text-xs font-medium text-[var(--pp-muted)]">
                Portal Pasien · Pratinjau
              </p>
            </div>

            <nav aria-label="Navigasi pratinjau pasien" className="space-y-1.5">
              {NAV_ITEMS.map((item) => {
                const active = activeTab === item.id
                const Icon = item.icon
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => switchDemoTab(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`group relative flex min-h-11 w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left text-sm transition-[background-color,color,border-color,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] motion-reduce:active:scale-100 cursor-pointer ${
                      active
                        ? 'border border-[var(--pp-hairline)] bg-[var(--pp-elevated)] font-semibold text-[var(--pp-text)] shadow-[var(--pp-shadow)]'
                        : 'border border-transparent font-medium text-[var(--pp-secondary)] hover:bg-[var(--pp-soft)] hover:text-[var(--pp-text)]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`absolute left-0 top-1/2 h-5 w-[2.5px] -translate-y-1/2 rounded-full bg-[var(--pp-accent)] transition-[transform,opacity] duration-300 ${
                        active ? 'scale-y-100 opacity-100' : 'scale-y-0 opacity-0'
                      }`}
                    />
                    <Icon
                      className={`h-[18px] w-[18px] shrink-0 transition-colors duration-200 ${
                        active
                          ? 'text-[var(--pp-accent)]'
                          : 'text-[var(--pp-muted)] group-hover:text-[var(--pp-text)]'
                      }`}
                      strokeWidth={active ? 1.9 : 1.6}
                    />
                    <span>{item.label}</span>
                  </button>
                )
              })}
            </nav>

            <div className="mt-auto space-y-4">
              <div className="rounded-3xl border border-[var(--pp-hairline)] bg-[var(--pp-elevated)] p-4 shadow-[var(--pp-shadow)]">
                <p className="text-xs font-medium text-[var(--pp-muted)]">Status klinik (contoh)</p>
                <div className="mt-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--pp-hairline)] bg-emerald-500/12 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    <span>Klinik Buka</span>
                  </span>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-pretty text-[var(--pp-muted)]">
                  Semua interaksi di halaman ini berjalan lokal sebagai simulasi.
                </p>
              </div>
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="text-xs font-medium text-[var(--pp-secondary)]">Tema tampilan</span>
                <PatientThemeButton />
              </div>
            </div>
          </div>
        </aside>

        {/* Main Stage */}
        <main className="flex-1 pb-[calc(env(safe-area-inset-bottom,0px)+7rem)] md:pb-12">
          <div key={activeTab} className="pp-tab-enter">
            {/* ======================================================= BERANDA */}
            {activeTab === 'beranda' && (
              <div className="space-y-6 px-4 sm:px-6 py-5 md:px-0 md:py-8 lg:space-y-8">
                <div className="space-y-3 md:flex md:items-end md:justify-between md:gap-8 md:space-y-0">
                  <div className="space-y-1.5">
                    <p className="font-mono-tech text-xs tabular-nums text-[var(--pp-muted)]">
                      {patient.noRm}
                    </p>
                    <h1 className="font-editorial text-[32px] font-semibold leading-[1.12] tracking-tight text-[var(--pp-text)] md:text-[42px]">
                      Halo,{' '}
                      <span className="font-normal italic text-[var(--pp-accent)]">{firstName}</span>
                    </h1>
                    <p className="max-w-xl text-xs sm:text-sm leading-relaxed text-pretty text-[var(--pp-secondary)]">
                      Klinik sedang buka hari ini. Pantau giliran antrean dan jadwal kontrol Anda.
                    </p>
                  </div>
                  <div className="hidden shrink-0 rounded-2xl border border-[var(--pp-hairline)] bg-[var(--pp-elevated)] px-5 py-3.5 text-right md:block">
                    <p className="text-xs font-medium text-[var(--pp-muted)]">Total kunjungan</p>
                    <p className="mt-0.5 font-editorial text-3xl font-normal leading-none tabular-nums text-[var(--pp-text)]">
                      {demoVisits.length}
                    </p>
                  </div>
                </div>

                <AllergyAlertBanner allergies={patient.allergies} compact />

                <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
                  <section className="pp-card space-y-5 rounded-[28px] p-5 sm:p-6">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[var(--pp-muted)]">
                        Status antrean aktif
                      </span>
                      <span className="rounded-full bg-[var(--pp-accent-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--pp-accent)]">
                        {activeQueue ? activeQueue.statusLabel : 'Belum ada antrean'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2">
                      <div className="border-r border-[var(--pp-hairline)] pr-4">
                        <p className="text-xs text-[var(--pp-secondary)]">Nomor Anda</p>
                        <p
                          className={`mt-1 font-editorial text-4xl font-normal leading-none tracking-tight tabular-nums md:text-5xl ${
                            activeQueue ? 'text-[var(--pp-accent)]' : 'text-[var(--pp-muted)]'
                          }`}
                        >
                          {activeQueue ? activeQueue.label : '—'}
                        </p>
                      </div>
                      <div className="pl-5">
                        <p className="text-xs text-[var(--pp-secondary)]">Sedang Dilayani</p>
                        <p className="mt-1 font-editorial text-4xl font-normal leading-none tracking-tight tabular-nums text-[var(--pp-text)] md:text-5xl">
                          {activeQueue?.servingLabel || 'A-02'}
                        </p>
                      </div>
                    </div>

                    {activeQueue ? (
                      <div className="space-y-3">
                        <p className="text-xs sm:text-sm leading-relaxed tabular-nums text-pretty text-[var(--pp-secondary)]">
                          {activeQueue.status === 'CALLED'
                            ? 'Giliran Anda saat ini. Silakan menuju ruang pemeriksaan.'
                            : `Anda berada di posisi ke-${activeQueue.position} dari ${activeQueue.waitingCount} antrean yang menunggu.`}
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={toggleDemoSound}
                            aria-pressed={soundEnabled}
                            className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                              soundEnabled
                                ? 'border-emerald-600/30 bg-emerald-500/12 text-emerald-800 dark:text-emerald-300'
                                : 'border-[var(--pp-hairline)] bg-[var(--pp-soft)] text-[var(--pp-secondary)] hover:border-[var(--pp-accent)] hover:text-[var(--pp-text)]'
                            }`}
                          >
                            {soundEnabled ? (
                              <Volume2 className="h-3.5 w-3.5 shrink-0" />
                            ) : (
                              <VolumeX className="h-3.5 w-3.5 shrink-0" />
                            )}
                            <span>
                              {soundEnabled ? 'Suara Panggilan Aktif' : 'Aktifkan Suara Panggilan'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={handleSimulateCallNow}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--pp-accent)]/35 bg-[var(--pp-accent-soft)] px-3.5 py-1.5 text-xs font-semibold text-[var(--pp-accent)] hover:bg-[var(--pp-accent)] hover:text-white dark:hover:text-[#120E0F] transition-colors cursor-pointer"
                          >
                            <BellRing className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              {activeQueue.status === 'CALLED'
                                ? 'Tes Panggil Ulang'
                                : 'Tes Dipanggil'}
                            </span>
                          </button>
                        </div>
                      </div>
                    ) : null}

                    <div className="flex items-center justify-between border-t border-[var(--pp-hairline)] pt-3.5">
                      <span className="text-xs text-[var(--pp-secondary)]">
                        Diperbarui langsung dari klinik
                      </span>
                      <button
                        type="button"
                        onClick={() => switchDemoTab('jadwal')}
                        className="inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold text-[var(--pp-accent)] hover:underline cursor-pointer"
                      >
                        <span>Lihat Antrean</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </section>

                  <section className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h2 className="text-xs font-semibold text-[var(--pp-muted)]">
                        Jadwal kontrol berikutnya
                      </h2>
                      <span className="rounded-full border border-[var(--pp-hairline)] bg-[var(--pp-soft)] px-2.5 py-0.5 text-xs text-[var(--pp-secondary)]">
                        Diatur Klinik
                      </span>
                    </div>
                    <FollowUpCard
                      control={nextControl}
                      patientName={patient.name}
                      noRm={patient.noRm}
                      compact
                    />
                  </section>
                </div>

                <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr] lg:items-start">
                  <section className="space-y-2.5 pb-2">
                    <div className="flex items-center justify-between">
                      <h2 className="text-xs font-semibold text-[var(--pp-muted)]">
                        Ringkasan kunjungan terakhir
                      </h2>
                      <button
                        type="button"
                        onClick={() => switchDemoTab('rekam-medis')}
                        className="text-xs font-semibold text-[var(--pp-accent)] hover:underline cursor-pointer"
                      >
                        Rekam Medis
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveTab('rekam-medis')}
                      className="pp-card block w-full space-y-1.5 rounded-2xl p-4 text-left transition-colors hover:border-[var(--pp-accent)] md:p-5 cursor-pointer"
                    >
                      <div className="flex items-center justify-between text-xs text-[var(--pp-secondary)]">
                        <span className="tabular-nums">{formatDateID(latest.createdAt)}</span>
                        <span className="font-mono-tech tabular-nums text-[var(--pp-accent)]">
                          {latest.queueLabel}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-[var(--pp-text)] md:text-sm">
                        {latest.diagnosa}
                      </p>
                      <p className="line-clamp-2 text-xs leading-relaxed text-[var(--pp-secondary)]">
                        {latest.tindakan} · {latest.dokterPenanggungJawab}
                      </p>
                      {latest.billing ? (
                        <div className="flex items-center justify-between border-t border-[var(--pp-hairline)] pt-2 text-xs">
                          <span className="text-[var(--pp-muted)]">Biaya perawatan</span>
                          <span className="font-mono-tech font-semibold tabular-nums text-[var(--pp-text)]">
                            {formatRupiah(latest.billing.amount)}{' '}
                            <span className="font-sans text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                              · Lunas
                            </span>
                          </span>
                        </div>
                      ) : null}
                    </button>
                  </section>

                  <section className="space-y-2.5 pb-2">
                    <h2 className="text-xs font-semibold text-[var(--pp-muted)]">Akses cepat</h2>
                    <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-1">
                      <button
                        type="button"
                        onClick={() => switchDemoTab('rekam-medis')}
                        className="pp-card flex min-h-12 items-center gap-2 rounded-2xl px-4 py-3 text-xs font-semibold text-[var(--pp-text)] transition-[border-color,transform] duration-200 active:scale-[0.97] hover:border-[var(--pp-accent)] lg:justify-between cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <FileText
                            className="h-4 w-4 shrink-0 text-[var(--pp-accent)]"
                            strokeWidth={1.6}
                          />
                          <span className="truncate">Rekam Medis</span>
                        </span>
                        <ArrowRight className="hidden h-3.5 w-3.5 text-[var(--pp-muted)] lg:block" />
                      </button>
                      <button
                        type="button"
                        onClick={() => switchDemoTab('jadwal')}
                        className="pp-card flex min-h-12 items-center gap-2 rounded-2xl px-4 py-3 text-xs font-semibold text-[var(--pp-text)] transition-[border-color,transform] duration-200 active:scale-[0.97] hover:border-[var(--pp-accent)] lg:justify-between cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <CalendarDays
                            className="h-4 w-4 shrink-0 text-[var(--pp-accent)]"
                            strokeWidth={1.6}
                          />
                          <span className="truncate">Jadwal &amp; Antrean</span>
                        </span>
                        <ArrowRight className="hidden h-3.5 w-3.5 text-[var(--pp-muted)] lg:block" />
                      </button>
                    </div>
                  </section>
                </div>
              </div>
            )}

            {/* =================================================== REKAM MEDIS */}
            {activeTab === 'rekam-medis' && (
              <div className="space-y-6 px-4 sm:px-6 py-5 md:px-0 md:py-8 lg:space-y-8">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-[var(--pp-accent)]">
                    Arsip Klinis Pasien
                  </p>
                  <h1 className="font-editorial text-[32px] font-semibold leading-tight tracking-tight text-[var(--pp-text)] md:text-[42px]">
                    Rekam{' '}
                    <span className="font-normal italic text-[var(--pp-accent)]">Medis</span>
                  </h1>
                  <p className="text-xs leading-relaxed tabular-nums text-[var(--pp-muted)]">
                    Catatan resmi klinik (contoh) · {demoVisits.length} kunjungan tercatat
                  </p>
                </div>

                <AllergyAlertBanner allergies={patient.allergies} compact />

                <div className="grid gap-5 xl:grid-cols-[minmax(0,400px)_minmax(0,1fr)] xl:items-start xl:gap-6">
                  <div className="space-y-5 xl:sticky xl:top-16">
                    <ToothChart visits={demoVisits} />

                    <section className="space-y-2.5">
                      <h2 className="text-xs font-semibold text-[var(--pp-muted)]">
                        Jadwal kontrol berikutnya
                      </h2>
                      <FollowUpCard
                        control={nextControl}
                        patientName={patient.name}
                        noRm={patient.noRm}
                        compact
                      />
                    </section>
                  </div>

                  <section className="space-y-3 pb-2">
                    <h2 className="text-xs font-semibold tabular-nums text-[var(--pp-muted)]">
                      Riwayat kunjungan ({demoVisits.length})
                    </h2>

                    <div className="space-y-3">
                      {demoVisits.map((visit) => (
                        <VisitRecordCard key={visit.id} visit={visit} onOpenPhoto={openPhotos} />
                      ))}
                    </div>
                  </section>
                </div>
              </div>
            )}

            {/* ======================================================== JADWAL */}
            {activeTab === 'jadwal' && (
              <div className="space-y-6 px-4 sm:px-6 py-5 md:px-0 md:py-8 lg:space-y-8">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-[var(--pp-accent)]">
                    Sinkronisasi Klinik
                  </p>
                  <h1 className="font-editorial text-[32px] font-semibold leading-tight tracking-tight text-[var(--pp-text)] md:text-[42px]">
                    Jadwal &amp;{' '}
                    <span className="font-normal italic text-[var(--pp-accent)]">Antrean</span>
                  </h1>
                </div>

                <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
                  <section className="pp-card space-y-5 rounded-[28px] p-5 sm:p-6">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-[var(--pp-muted)]">
                        Antrean hari ini (simulasi)
                      </span>
                      <span className="rounded-full bg-[var(--pp-accent-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--pp-accent)]">
                        Aktif
                      </span>
                    </div>

                    <div className="grid grid-cols-2">
                      <div className="border-r border-[var(--pp-hairline)] pr-4">
                        <p className="text-xs text-[var(--pp-secondary)]">Sedang Dilayani</p>
                        <p className="mt-1 font-editorial text-4xl font-normal leading-none tabular-nums text-[var(--pp-text)] md:text-5xl">
                          {activeQueue?.servingLabel || 'A-02'}
                        </p>
                      </div>
                      <div className="pl-5 text-right">
                        <p className="text-xs text-[var(--pp-secondary)]">Nomor Anda</p>
                        <p
                          className={`mt-1 font-editorial text-4xl font-normal leading-none tabular-nums md:text-5xl ${
                            activeQueue ? 'text-[var(--pp-accent)]' : 'text-[var(--pp-muted)]'
                          }`}
                        >
                          {activeQueue ? activeQueue.label : '—'}
                        </p>
                      </div>
                    </div>

                    {activeQueue ? (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--pp-hairline)] bg-[var(--pp-soft)] px-4 py-3 text-xs text-[var(--pp-secondary)]">
                          <span>
                            Status:{' '}
                            <strong className="font-semibold text-[var(--pp-text)]">
                              {activeQueue.statusLabel}
                            </strong>
                          </span>
                          <span className="font-mono-tech text-xs tabular-nums">
                            {activeQueue.status === 'CALLED'
                              ? 'Silakan menuju ruang periksa'
                              : `Posisi ${activeQueue.position}`}
                          </span>
                        </div>

                        {/* 1:1 Sound Toggle (Matches Real PWA) */}
                        <button
                          type="button"
                          onClick={toggleDemoSound}
                          aria-pressed={soundEnabled}
                          className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                            soundEnabled
                              ? 'border-emerald-600/30 bg-emerald-500/12 text-emerald-800 dark:text-emerald-300'
                              : 'border-[var(--pp-hairline)] bg-[var(--pp-soft)] text-[var(--pp-secondary)] hover:border-[var(--pp-accent)] hover:text-[var(--pp-text)]'
                          }`}
                        >
                          {soundEnabled ? (
                            <Volume2 className="h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <VolumeX className="h-3.5 w-3.5 shrink-0" />
                          )}
                          <span>
                            {soundEnabled ? 'Suara Panggilan Aktif' : 'Aktifkan Suara Panggilan'}
                          </span>
                        </button>

                        {/* Interactive Call Simulation Box */}
                        <div className="rounded-2xl border border-dashed border-[var(--pp-accent)]/35 bg-[var(--pp-accent-soft)]/45 p-3.5 space-y-2.5">
                          <div className="space-y-0.5">
                            <p className="text-xs font-semibold text-[var(--pp-text)]">
                              Rasakan Pengalaman Dipanggil Klinik (1:1 Asli)
                            </p>
                            <p className="text-[11px] leading-relaxed text-[var(--pp-secondary)]">
                              Uji langsung pop-up layar, getar HP, suara panggilan perempuan, serta
                              notifikasi background persis seperti saat antrean Anda dipanggil.
                            </p>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={handleSimulateCallNow}
                              className="pp-accent-btn inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-semibold cursor-pointer"
                            >
                              <BellRing className="h-3.5 w-3.5 shrink-0" />
                              <span>
                                {activeQueue.status === 'CALLED'
                                  ? 'Simulasikan Panggil Ulang'
                                  : 'Simulasikan Dipanggil'}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={
                                countdownSec !== null
                                  ? () => {
                                      clearCallCountdown()
                                      showNotice('Hitung mundur panggilan dibatalkan')
                                    }
                                  : handleSimulateDelayedCall
                              }
                              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-[var(--pp-hairline)] bg-[var(--pp-elevated)] hover:border-[var(--pp-accent)] px-4 text-xs font-semibold text-[var(--pp-text)] transition-colors cursor-pointer"
                            >
                              <Clock className="h-3.5 w-3.5 shrink-0 text-[var(--pp-accent)]" />
                              <span className="tabular-nums">
                                {countdownSec !== null
                                  ? `Batal (${countdownSec} dtk)...`
                                  : 'Tes Notif Layar (5 dtk)'}
                              </span>
                            </button>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            clearCallCountdown()
                            setCallAlert({ open: false, isRecall: false })
                            setActiveQueue(null)
                            showNotice('Simulasi antrean direset')
                          }}
                          className="w-full min-h-10 rounded-full border border-[var(--pp-hairline)] bg-[var(--pp-soft)] text-xs font-medium text-[var(--pp-secondary)] hover:text-[var(--pp-text)] cursor-pointer"
                        >
                          Reset Simulasi Antrean
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={takeSimulatedQueue}
                          className="pp-accent-btn inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full py-3 text-xs font-semibold cursor-pointer"
                        >
                          <Plus className="h-4 w-4" />
                          <span>Coba Ambil Nomor Antrean (Simulasi)</span>
                        </button>
                        <p className="text-xs leading-relaxed text-pretty text-[var(--pp-muted)]">
                          Pada mode pratinjau, tombol ini hanya mensimulasikan nomor antrean di
                          browser Anda tanpa memengaruhi papan antrean asli klinik.
                        </p>
                      </>
                    )}
                  </section>

                  <section className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h2 className="text-xs font-semibold text-[var(--pp-muted)]">
                        Jadwal kontrol dari dokter
                      </h2>
                      <span className="rounded-full border border-[var(--pp-hairline)] bg-[var(--pp-soft)] px-2.5 py-0.5 text-xs text-[var(--pp-secondary)]">
                        Diatur Klinik
                      </span>
                    </div>
                    <FollowUpCard
                      control={nextControl}
                      patientName={patient.name}
                      noRm={patient.noRm}
                    />
                  </section>
                </div>

                {/* Panduan Pasca Tindakan */}
                <section className="space-y-3 pb-2">
                  <div className="flex items-center gap-2">
                    <Stethoscope className="h-4 w-4 text-[var(--pp-accent)]" strokeWidth={1.7} />
                    <h2 className="text-xs font-semibold text-[var(--pp-muted)]">
                      Panduan Perawatan Pasca Tindakan
                    </h2>
                  </div>
                  <div className="space-y-2.5">
                    {AFTERCARE.map((item) => {
                      const open = openGuide === item.id
                      return (
                        <div
                          key={item.id}
                          className="pp-card overflow-hidden rounded-2xl transition-colors"
                        >
                          <button
                            type="button"
                            onClick={() => setOpenGuide(open ? '' : item.id)}
                            aria-expanded={open}
                            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left cursor-pointer"
                          >
                            <div>
                              <span className="text-[11px] font-medium text-[var(--pp-accent)]">
                                {item.category}
                              </span>
                              <p className="text-xs font-semibold text-[var(--pp-text)] sm:text-sm">
                                {item.title}
                              </p>
                            </div>
                            <span className="font-mono-tech text-xs text-[var(--pp-muted)]">
                              {open ? '−' : '+'}
                            </span>
                          </button>
                          {open ? (
                            <ul className="space-y-1.5 border-t border-[var(--pp-hairline)] px-4 py-3 text-xs leading-relaxed text-[var(--pp-secondary)]">
                              {item.points.map((point) => (
                                <li key={point} className="flex items-start gap-2">
                                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--pp-accent)]" />
                                  <span>{point}</span>
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </div>
                      )
                    })}
                  </div>
                </section>
              </div>
            )}

            {/* ======================================================== PROFIL */}
            {activeTab === 'profil' && (
              <div className="space-y-6 px-4 sm:px-6 py-5 md:px-0 md:py-8 lg:space-y-8">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-[var(--pp-accent)]">Identitas Pasien</p>
                  <h1 className="font-editorial text-[32px] font-semibold leading-tight tracking-tight text-[var(--pp-text)] md:text-[42px]">
                    Profil <span className="font-normal italic text-[var(--pp-accent)]">Saya</span>
                  </h1>
                </div>

                <div className="grid gap-5 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.2fr)] xl:items-start">
                  <section className="pp-card space-y-4 rounded-[28px] p-5 sm:p-6 xl:col-start-1 xl:row-start-1">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium text-[var(--pp-muted)]">
                          Identitas klinik (contoh)
                        </p>
                        <h2 className="mt-0.5 font-editorial text-2xl font-semibold text-[var(--pp-text)]">
                          {patient.name}
                        </h2>
                      </div>
                      <span className="rounded-full bg-[var(--pp-accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--pp-accent)]">
                        Pratinjau
                      </span>
                    </div>

                    <div className="space-y-2 rounded-2xl border border-[var(--pp-hairline)] bg-[var(--pp-soft)] p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-xs text-[var(--pp-secondary)]">
                            Nomor Rekam Medis (No. RM)
                          </p>
                          <p className="mt-0.5 font-mono-tech text-base font-semibold tracking-wider tabular-nums text-[var(--pp-accent)]">
                            {patient.noRm}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={copyRm}
                          className="inline-flex min-h-11 sm:min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-[var(--pp-hairline)] bg-[var(--pp-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--pp-text)] hover:border-[var(--pp-accent)] cursor-pointer"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          <span>Salin No. RM</span>
                        </button>
                      </div>
                    </div>
                  </section>

                  <section className="pp-card space-y-4 rounded-[26px] p-5 md:p-6 xl:col-start-2 xl:row-span-4 xl:row-start-1">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold text-[var(--pp-text)]">Data Pribadi</h3>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileDraft(patient)
                          setEditingProfile((v) => !v)
                        }}
                        className="min-h-10 px-2 text-xs font-semibold text-[var(--pp-accent)] hover:underline cursor-pointer"
                      >
                        {editingProfile ? 'Batal' : 'Coba Edit'}
                      </button>
                    </div>

                    {editingProfile ? (
                      <form onSubmit={saveProfileDraft} className="space-y-3">
                        <div className="space-y-1">
                          <label className="text-xs font-medium text-[var(--pp-secondary)]">
                            Nama Lengkap
                          </label>
                          <input
                            value={profileDraft.name}
                            onChange={(e) =>
                              setProfileDraft({ ...profileDraft, name: e.target.value })
                            }
                            className="pp-input w-full rounded-xl px-3.5 py-2.5 text-xs"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-medium text-[var(--pp-secondary)]">
                            Catatan Alergi Obat
                          </label>
                          <input
                            value={profileDraft.allergies}
                            onChange={(e) =>
                              setProfileDraft({ ...profileDraft, allergies: e.target.value })
                            }
                            placeholder="Contoh: Alergi Penisilin"
                            className="pp-input w-full rounded-xl px-3.5 py-2.5 text-xs"
                          />
                        </div>
                        <button
                          type="submit"
                          className="pp-accent-btn inline-flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Simpan Simulasi</span>
                        </button>
                      </form>
                    ) : (
                      <div className="divide-y divide-[var(--pp-hairline)]">
                        {[
                          ['Nama Lengkap', patient.name],
                          ['Tanggal Lahir', formatDateID(patient.birthDate)],
                          ['No. WhatsApp', patient.phone],
                          ['Email', patient.email],
                          ['Catatan Alergi', patient.allergies || 'Tidak ada catatan alergi'],
                        ].map(([label, value]) => (
                          <div key={label} className="flex justify-between gap-4 py-2.5 text-xs">
                            <span className="shrink-0 text-[var(--pp-secondary)]">{label}</span>
                            <span className="min-w-0 break-words text-right font-medium tabular-nums text-[var(--pp-text)]">
                              {value}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  <section className="pp-card flex items-center justify-between gap-3 rounded-2xl p-4 xl:col-start-1 xl:row-start-2">
                    <div>
                      <p className="text-xs font-semibold text-[var(--pp-text)]">
                        Pasang ke Layar Utama HP
                      </p>
                      <p className="text-xs text-[var(--pp-secondary)]">
                        Buka lebih cepat langsung dari layar utama
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInstallSheet(true)}
                      className="pp-accent-btn min-h-10 shrink-0 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer"
                    >
                      Cara Pasang
                    </button>
                  </section>

                  <section className="rounded-2xl border border-[var(--pp-hairline)] bg-[var(--pp-soft)] p-4 text-xs leading-relaxed text-[var(--pp-secondary)] xl:col-start-1 xl:row-start-3">
                    <p className="mb-1 flex items-center gap-1.5 font-semibold text-[var(--pp-text)]">
                      <ShieldCheck className="h-3.5 w-3.5 text-[var(--pp-accent)]" />
                      Mode Pratinjau Terisolasi
                    </p>
                    Halaman ini adalah simulasi 1:1 dari Portal Pasien. Untuk mengakses data rekam
                    medis asli Anda, silakan masuk melalui halaman Masuk Portal Pasien.
                  </section>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Nav (1:1 Mirror of PatientShell) */}
      <nav
        aria-label="Navigasi pratinjau pasien"
        className="pp-glass pp-nav-safe fixed inset-x-0 bottom-0 z-40 w-full border-t border-[var(--pp-hairline)] px-2 pt-1.5 md:hidden"
      >
        <div className="mx-auto grid max-w-[520px] grid-cols-4 gap-1">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id
            const Icon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5 transition-[color,background-color,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.95] cursor-pointer ${
                  active
                    ? 'bg-[var(--pp-accent-soft)] text-[var(--pp-accent)]'
                    : 'text-[var(--pp-muted)] hover:text-[var(--pp-text)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute -top-1.5 h-[2.5px] w-7 rounded-full bg-[var(--pp-accent)] transition-[transform,opacity] duration-300 ${
                    active ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0'
                  }`}
                />
                <Icon
                  className={`h-[19px] w-[19px] shrink-0 transition-transform duration-300 ${
                    active ? 'scale-[1.06]' : 'scale-100'
                  }`}
                  strokeWidth={active ? 2 : 1.6}
                />
                <span
                  className={`text-[11px] min-[375px]:text-xs leading-none tracking-[-0.01em] whitespace-nowrap ${
                    active ? 'font-semibold' : 'font-medium'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            )
          })}
        </div>
      </nav>

      {/* Toast Notice */}
      {notice ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-1/2 z-[220] -translate-x-1/2 rounded-full border border-[var(--pp-hairline)] bg-[var(--pp-elevated)] px-4 py-2 text-xs font-medium text-[var(--pp-text)] shadow-lg md:bottom-8 whitespace-nowrap"
        >
          {notice}
        </div>
      ) : null}

      {/* Install PWA Guide Sheet */}
      {installSheet ? (
        <div className="fixed inset-0 z-[300] flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-6">
          <button
            type="button"
            aria-label="Tutup panduan pasang"
            onClick={() => setInstallSheet(false)}
            className="absolute inset-0"
          />
          <div className="pp-sheet-safe pp-sheet-enter relative w-full max-w-[480px] space-y-4 rounded-t-[30px] border-t border-[var(--pp-hairline)] bg-[var(--pp-elevated)] p-6 shadow-2xl sm:rounded-[30px] sm:border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-[var(--pp-accent)]">Aplikasi Layar Utama</p>
                <h3 className="font-editorial text-2xl font-semibold text-[var(--pp-text)]">
                  Pasang Salsa Dental
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInstallSheet(false)}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pp-hairline)] bg-[var(--pp-soft)] text-[var(--pp-text)] cursor-pointer"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs leading-relaxed text-[var(--pp-secondary)]">
              <p>
                <strong className="text-[var(--pp-text)]">iPhone (Safari):</strong> ketuk ikon{' '}
                <em>Share</em> di bilah bawah lalu pilih <em>Add to Home Screen</em>.
              </p>
              <p>
                <strong className="text-[var(--pp-text)]">Android (Chrome):</strong> ketuk menu
                titik tiga di kanan atas lalu pilih <em>Install App / Tambahkan ke Layar Utama</em>.
              </p>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-[var(--pp-soft)] px-3 py-2 text-xs text-[var(--pp-secondary)]">
              <Smartphone className="h-3.5 w-3.5 text-[var(--pp-accent)]" />
              Akses antrean dan rekam medis lebih cepat langsung dari layar utama ponsel Anda.
            </div>
            <button
              type="button"
              onClick={() => setInstallSheet(false)}
              className="pp-accent-btn inline-flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-xs font-semibold cursor-pointer"
            >
              <Check className="h-4 w-4" />
              <span>Mengerti</span>
            </button>
          </div>
        </div>
      ) : null}

      <QueueCallAlertModal
        open={callAlert.open}
        queueLabel={activeQueue?.label || 'A-04'}
        patientName={patient.name}
        isRecall={callAlert.isRecall}
        onClose={() => setCallAlert((prev) => ({ ...prev, open: false }))}
      />

      <PhotoLightbox
        theme={theme}
        open={!!lightbox}
        photos={lightbox?.photos || []}
        index={lightbox?.index || 0}
        onIndexChange={(index) =>
          setLightbox((current) => (current ? { ...current, index } : current))
        }
        onClose={() => setLightbox(null)}
      />
    </div>
  )
}
