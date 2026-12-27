'use client'

import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, RefreshCw, Volume2 } from 'lucide-react'
import {
  useDarkMode,
  SanctuaryBrand,
  ThemeToggle,
} from '@/components/ui/sanctuary'
import QueueCallAlertModal from '@/components/patient/QueueCallAlertModal'
import {
  announceClinicCall,
  unlockClinicAudio,
  warmClinicVoices,
} from '@/lib/clinic-voice'

type Neighbour = {
  number: string
  patientNameMasked: string
  status: string
}

type BoardData = {
  queueId: number
  myQueue: {
    number: string
    position: number
    status: string
    patientName: string
    code?: string | null
    calledAt?: string | null
  }
  prevQueue: Neighbour | null
  nextQueue: Neighbour | null
  currentCalled: {
    number: string
    patientNameMasked: string
    calledAt: string | null
  } | null
  totalToday: number
}

const qDelay = (ms: number) => ({ '--q-delay': `${ms}ms` }) as CSSProperties

function formatQueueStatusLabel(status: string) {
  switch (status) {
    case 'SEDANG DILAYANI':
      return 'Sedang Dilayani'
    case 'MENUNGGU':
      return 'Menunggu'
    case 'SELESAI':
      return 'Selesai'
    case 'BATAL':
      return 'Dibatalkan'
    default:
      return status
  }
}

function formatSyncTime(date: Date) {
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

export default function PatientQueuePage() {
  const router = useRouter()
  const { darkMode, theme } = useDarkMode()
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [lastSynced, setLastSynced] = useState<string | null>(null)
  const [boardData, setBoardData] = useState<BoardData | null>(null)
  const [voiceActive, setVoiceActive] = useState(false)
  const [audioUnlocked, setAudioUnlocked] = useState(false)
  const [callAlert, setCallAlert] = useState<{ open: boolean; isRecall: boolean }>({
    open: false,
    isRecall: false,
  })
  const [error, setError] = useState('')
  const lastCallSigRef = useRef<string | null>(null)
  const seenQueueIdRef = useRef<number | null>(null)
  const hydratedRef = useRef(false)

  const fetchBoard = useCallback(
    async (isManual = false) => {
      if (isManual) setSyncing(true)
      try {
        const res = await fetch('/api/queue/board', { cache: 'no-store' })
        if (res.status === 401) {
          router.replace('/patient/login')
          return
        }
        if (!res.ok) throw new Error('Gagal memuat papan antrean')
        const data = await res.json()
        if (data.success) {
          setBoardData(data)
          setError('')
          setLastSynced(formatSyncTime(new Date()))
        }
      } catch {
        setError('Koneksi ke papan antrean terputus. Mencoba menyelaraskan ulang...')
      } finally {
        setLoading(false)
        setSyncing(false)
      }
    },
    [router],
  )

  useEffect(() => {
    let active = true
    const run = async () => {
      if (active) await fetchBoard(false)
    }
    run()
    const interval = setInterval(run, 5000)
    return () => {
      active = false
      clearInterval(interval)
    }
  }, [fetchBoard])

  useEffect(() => {
    warmClinicVoices()
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Push notifications are optional; audio calling still works.
      })
    }
  }, [])

  // Auto-open call pop-up & trigger soft female voice whenever CALLED or recalled (calledAt updated)
  useEffect(() => {
    if (!boardData) return
    const { queueId, myQueue } = boardData
    if (myQueue.status !== 'SEDANG DILAYANI') {
      hydratedRef.current = true
      return
    }
    const sig = `${queueId}:${myQueue.calledAt || 'called'}`
    if (lastCallSigRef.current === sig) {
      hydratedRef.current = true
      return
    }
    const isRecall = hydratedRef.current && seenQueueIdRef.current === queueId
    lastCallSigRef.current = sig
    seenQueueIdRef.current = queueId
    hydratedRef.current = true

    setCallAlert({ open: true, isRecall })
    announceClinicCall(myQueue.number, myQueue.patientName, { vibrate: true, isRecall })
  }, [boardData])

  const playChimeAndVoice = (patient: BoardData['myQueue']) => {
    unlockClinicAudio()
    setAudioUnlocked(true)
    setVoiceActive(true)
    setTimeout(() => setVoiceActive(false), 2600)
    announceClinicCall(patient.number, patient.patientName, { vibrate: false })
  }

  if (loading) {
    return (
      <div
        className={`min-h-[100dvh] w-full ${theme.bg} ${theme.text} font-sans-clean flex flex-col items-center justify-center px-6 text-center`}
      >
        <div className="space-y-4 max-w-xs">
          <div className="mx-auto h-10 w-10 rounded-full border border-[#D08080]/30 flex items-center justify-center">
            <RefreshCw className={`w-4 h-4 animate-spin ${theme.roseAccent}`} strokeWidth={1.6} />
          </div>
          <p className={`text-xs sm:text-sm ${theme.textMuted}`}>
            Menyelaraskan papan antrean Salsabila Dental Clinic...
          </p>
        </div>
      </div>
    )
  }

  if (!boardData) {
    return (
      <div
        className={`min-h-[100dvh] w-full ${theme.bg} ${theme.text} font-sans-clean flex flex-col`}
      >
        <header
          className={`w-full shrink-0 pt-[env(safe-area-inset-top,0px)] border-b ${theme.hairline}`}
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 sm:py-4 flex items-center justify-between gap-3">
            <SanctuaryBrand href="/" />
            <ThemeToggle theme={theme} />
          </div>
        </header>
        <main className="flex-1 flex items-center justify-center px-4 py-12 text-center">
          <div
            className={`queue-enter max-w-md w-full rounded-[2rem] border p-8 sm:p-10 space-y-4 ${
              darkMode
                ? 'bg-[#191315] border-[#F6EFEA]/[0.09]'
                : 'bg-[#FFFDFC] border-[#221A1B]/[0.08]'
            }`}
          >
            <span className={`block text-xs font-medium ${theme.roseLabel}`}>
              Sesi Tidak Aktif
            </span>
            <h1 className="text-2xl sm:text-3xl font-medium tracking-tight">
              Sesi antrean{' '}
              <span className={`font-editorial italic font-normal ${theme.roseAccent}`}>
                tidak ditemukan
              </span>
            </h1>
            <p className={`text-sm leading-relaxed text-pretty ${theme.textMuted}`}>
              {error || 'Silakan masuk kembali menggunakan kode token 6 karakter Anda.'}
            </p>
            <div className="pt-2">
              <Link
                href="/patient/login"
                className="inline-flex min-h-11 items-center gap-2 px-6 py-3 rounded-full bg-[#8B4F4F] hover:bg-[#7A4343] text-[#FAF7F5] dark:bg-[#E5A6A6] dark:hover:bg-[#ECB8B8] dark:text-[#120E0F] text-xs font-medium transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Masuk dengan Kode Token</span>
              </Link>
            </div>
          </div>
        </main>
      </div>
    )
  }

  const { myQueue, prevQueue, nextQueue, currentCalled, totalToday } = boardData
  const isServing = myQueue.status === 'SEDANG DILAYANI'
  const isDone = myQueue.status === 'SELESAI'
  const isCancelled = myQueue.status === 'BATAL'

  const statusToneClass = isServing
    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
    : isDone
      ? darkMode
        ? 'bg-[#F6EFEA]/10 text-[#E5D8DA] border-[#F6EFEA]/15'
        : 'bg-[#EFECE9] text-[#5A4C4F] border-[#221A1B]/10'
      : isCancelled
        ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25'
        : darkMode
          ? 'bg-[#E5A6A6]/15 text-[#E5A6A6] border-[#E5A6A6]/25'
          : 'bg-[#8B4F4F]/10 text-[#8B4F4F] border-[#8B4F4F]/20'

  return (
    <div
      className={`min-h-[100dvh] w-full max-w-full ${theme.bg} ${theme.text} font-sans-clean relative overflow-x-clip transition-colors duration-300 selection:bg-[#D08080]/25 flex flex-col`}
    >
      {/* Editorial Header */}
      <header
        className={`relative z-30 w-full shrink-0 pt-[env(safe-area-inset-top,0px)] border-b ${theme.hairline}`}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 sm:py-4 flex items-center justify-between gap-2 sm:gap-4 min-w-0">
          <SanctuaryBrand href="/" />
          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle theme={theme} />
            <Link
              href="/patient/login"
              className={`inline-flex min-h-10 items-center gap-1.5 px-3 sm:px-4 py-2 rounded-full border text-xs font-medium transition-[border-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] motion-reduce:active:scale-100 hover:border-[#8B4F4F] dark:hover:border-[#E5A6A6] ${theme.pillSurface}`}
            >
              <ArrowLeft className={`w-3.5 h-3.5 shrink-0 ${theme.roseAccent}`} strokeWidth={1.6} />
              <span>Ganti Kode</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 lg:py-12 pb-[calc(2.5rem+env(safe-area-inset-bottom,0px))] space-y-8 sm:space-y-12">
        {/* Live Sync Strip */}
        <div
          className={`queue-enter flex flex-wrap items-center justify-between gap-3 pb-4 border-b ${theme.hairline}`}
          style={qDelay(0)}
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-2 font-medium">
              <span className="relative flex h-2 w-2 shrink-0">
                <span
                  style={{ animation: 'pulseBeaconRing 2.6s infinite' }}
                  className="absolute inline-flex h-full w-full rounded-full bg-emerald-500/70"
                />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              <span className={theme.textMuted}>
                Pembaruan otomatis tiap 5 detik
              </span>
            </span>
            {lastSynced && (
              <span className={`font-mono-tech tabular-nums ${theme.textSubtle}`}>
                · Diselaraskan {lastSynced}
              </span>
            )}
          </div>

          <span
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs ${theme.pillSurface}`}
          >
            <span className={theme.textSubtle}>Token Aktif</span>
            <strong className={`font-mono-tech font-semibold tracking-[0.12em] tabular-nums ${theme.roseAccent}`}>
              {myQueue.code || 'TERVERIFIKASI'}
            </strong>
          </span>
        </div>

        {error && (
          <div
            role="status"
            className="rounded-2xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300"
          >
            {error}
          </div>
        )}

        {/* Primary Editorial Focal Stage */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Left: Patient's Own Queue Ticket (Open Editorial Focal Display) */}
          <div
            className="lg:col-span-7 flex flex-col justify-between gap-8 min-w-0 queue-enter"
            style={qDelay(90)}
          >
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-3">
                <span
                  key={myQueue.status}
                  className={`queue-number-shift inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-medium ${statusToneClass}`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isServing
                        ? 'bg-emerald-600 dark:bg-emerald-400 animate-pulse'
                        : isDone
                          ? 'bg-current opacity-60'
                          : 'bg-[#8B4F4F] dark:bg-[#E5A6A6]'
                    }`}
                  />
                  <span>{formatQueueStatusLabel(myQueue.status)}</span>
                </span>

                <span className={`text-xs sm:text-sm ${theme.textMuted}`}>
                  Atas nama{' '}
                  <strong className={`font-medium ${theme.text}`}>{myQueue.patientName}</strong>
                </span>
              </div>

              <div>
                <span className={`block text-xs font-medium ${theme.roseLabel}`}>
                  Nomor Antrean Anda
                </span>
                <div
                  key={myQueue.number}
                  className={`queue-number-shift mt-1 font-editorial text-7xl sm:text-8xl lg:text-[112px] font-normal leading-[0.95] tracking-[-0.03em] tabular-nums ${theme.roseAccent}`}
                >
                  {myQueue.number}
                </div>
              </div>

              <p
                key={`${myQueue.status}-${myQueue.position}-${prevQueue?.number ?? 'first'}`}
                className={`queue-number-shift max-w-lg text-sm sm:text-base leading-relaxed text-pretty tabular-nums ${theme.textMuted}`}
              >
                {isServing
                  ? 'Giliran Anda saat ini. Silakan menuju ruang pemeriksaan drg. Salsabila.'
                  : isDone
                    ? 'Kunjungan Anda telah selesai. Terima kasih telah mempercayakan perawatan Anda kepada Salsabila Dental Clinic.'
                    : isCancelled
                      ? 'Antrean ini telah dibatalkan. Hubungi resepsionis bila perlu penjadwalan ulang.'
                      : prevQueue
                        ? `Anda berada di posisi ke-${myQueue.position} dalam antrean. Nomor ${prevQueue.number} sedang diproses sebelum giliran Anda.`
                        : 'Anda berada di urutan terdepan dalam antrean. Bersiaplah menuju ruang pemeriksaan.'}
              </p>
            </div>

            {/* Thumb-Friendly Secondary Actions */}
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-2">
              <button
                type="button"
                onClick={() => playChimeAndVoice(myQueue)}
                className={`inline-flex min-h-11 items-center gap-2 px-5 py-2.5 rounded-full border text-xs font-medium transition-[background-color,border-color,color,transform] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] motion-reduce:active:scale-100 cursor-pointer ${
                  voiceActive
                    ? 'bg-[#8B4F4F] border-[#8B4F4F] text-[#FAF7F5] dark:bg-[#E5A6A6] dark:border-[#E5A6A6] dark:text-[#120E0F]'
                    : `${theme.pillSurface} hover:border-[#8B4F4F] dark:hover:border-[#E5A6A6]`
                }`}
              >
                <Volume2 className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                <span>
                  {voiceActive
                    ? 'Memutar Suara Panggilan...'
                    : audioUnlocked
                      ? 'Suara Panggilan Aktif · Uji Ulang'
                      : 'Aktifkan & Uji Suara Panggilan'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => fetchBoard(true)}
                disabled={syncing}
                className={`inline-flex min-h-11 items-center gap-2 px-4 py-2.5 rounded-full border text-xs font-medium transition-[border-color,color,transform] duration-200 active:scale-[0.97] motion-reduce:active:scale-100 cursor-pointer disabled:opacity-60 ${theme.pillSurface} hover:border-[#8B4F4F] dark:hover:border-[#E5A6A6]`}
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 shrink-0 ${theme.roseAccent} ${syncing ? 'animate-spin' : ''}`}
                  strokeWidth={1.6}
                />
                <span>{syncing ? 'Menyelaraskan...' : 'Segarkan'}</span>
              </button>
            </div>
          </div>

          {/* Right: Currently Called Spotlight & Calm Metrics */}
          <div className="lg:col-span-5 min-w-0 queue-enter" style={qDelay(180)}>
            <div
              className={`h-full rounded-[2rem] border p-6 sm:p-8 flex flex-col justify-between gap-8 transition-colors duration-300 ${
                darkMode
                  ? 'bg-[#191315] border-[#F6EFEA]/[0.09]'
                  : 'bg-[#FFFDFC] border-[#221A1B]/[0.08] shadow-[0_24px_60px_-34px_rgba(34,26,27,0.14)]'
              }`}
            >
              <div className="space-y-3">
                <span className="inline-flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  <span
                    className={`w-2 h-2 rounded-full bg-emerald-600 dark:bg-emerald-400 ${
                      currentCalled ? 'animate-pulse' : 'opacity-40'
                    }`}
                  />
                  <span>Sedang Dilayani Saat Ini</span>
                </span>

                <div
                  key={currentCalled?.number ?? 'none'}
                  className="queue-number-shift font-editorial text-5xl sm:text-6xl leading-none tabular-nums"
                >
                  {currentCalled ? currentCalled.number : '—'}
                </div>

                <p className={`text-sm ${theme.textMuted} truncate`}>
                  {currentCalled
                    ? currentCalled.patientNameMasked
                    : 'Belum ada pasien yang dipanggil'}
                </p>
              </div>

              <div className={`pt-5 border-t ${theme.hairline} grid grid-cols-2 gap-4`}>
                <div className="min-w-0">
                  <span className={`block text-xs ${theme.textSubtle}`}>Urutan Anda</span>
                  <div
                    key={myQueue.position}
                    className="queue-number-shift mt-1 font-editorial text-3xl leading-none tabular-nums"
                  >
                    #{String(myQueue.position).padStart(2, '0')}
                  </div>
                </div>
                <div className="min-w-0">
                  <span className={`block text-xs ${theme.textSubtle}`}>Total Hari Ini</span>
                  <div
                    key={totalToday}
                    className="queue-number-shift mt-1 font-editorial text-3xl leading-none tabular-nums"
                  >
                    {String(totalToday).padStart(2, '0')}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Quiet Editorial Queue Board List */}
        <section className="space-y-5 queue-enter" style={qDelay(260)}>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className={`block text-xs font-medium ${theme.roseLabel}`}>
                Pemantauan Langsung
              </span>
              <h2 className="mt-1 text-2xl sm:text-3xl font-medium tracking-tight">
                Urutan{' '}
                <span className={`font-editorial italic font-normal text-[1.1em] ${theme.roseAccent}`}>
                  Antrean Klinik
                </span>
              </h2>
            </div>
            <Link
              href="/pasien"
              className={`landing-link-underline text-xs font-medium py-1 ${theme.roseAccent}`}
            >
              Buka Portal Pasien
            </Link>
          </div>

          <div className={`border-y ${theme.hairline} divide-y ${theme.divideHairline}`}>
            {/* 1 Before You */}
            <div className="py-4 sm:py-5 px-2 sm:px-4 flex items-center justify-between gap-4 transition-colors duration-300">
              <div className="min-w-0">
                <span className={`block text-xs ${theme.textSubtle}`}>
                  1 Antrean Sebelum Anda
                </span>
                <span
                  key={prevQueue?.number ?? 'no-prev'}
                  className="queue-number-shift mt-1 block text-sm sm:text-base font-medium tabular-nums truncate"
                >
                  {prevQueue
                    ? `${prevQueue.number} — ${prevQueue.patientNameMasked}`
                    : 'Tidak ada (Anda urutan terdepan)'}
                </span>
              </div>
              {prevQueue && (
                <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                  {formatQueueStatusLabel(prevQueue.status)}
                </span>
              )}
            </div>

            {/* Your Position (Soft Dusty Rose Highlight) */}
            <div
              className={`py-4 sm:py-5 px-3 sm:px-4 flex items-center justify-between gap-4 rounded-2xl my-1 transition-colors duration-300 ${
                darkMode ? 'bg-[#E5A6A6]/[0.08]' : 'bg-[#8B4F4F]/[0.06]'
              }`}
            >
              <div className="min-w-0">
                <span className={`block text-xs font-medium ${theme.roseLabel}`}>
                  Posisi Anda
                </span>
                <span
                  className={`mt-1 block text-base sm:text-lg font-medium tabular-nums truncate ${theme.roseAccent}`}
                >
                  {myQueue.number} — {myQueue.patientName}
                </span>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-medium shrink-0 ${
                  darkMode
                    ? 'bg-[#E5A6A6]/20 text-[#E5A6A6]'
                    : 'bg-[#8B4F4F]/12 text-[#8B4F4F]'
                }`}
              >
                Anda
              </span>
            </div>

            {/* 1 After You */}
            <div className="py-4 sm:py-5 px-2 sm:px-4 flex items-center justify-between gap-4 transition-colors duration-300">
              <div className="min-w-0">
                <span className={`block text-xs ${theme.textSubtle}`}>
                  1 Antrean Setelah Anda
                </span>
                <span
                  key={nextQueue?.number ?? 'no-next'}
                  className="queue-number-shift mt-1 block text-sm sm:text-base font-medium tabular-nums truncate"
                >
                  {nextQueue
                    ? `${nextQueue.number} — ${nextQueue.patientNameMasked}`
                    : 'Belum ada antrean berikutnya'}
                </span>
              </div>
              {nextQueue && (
                <span className={`text-xs shrink-0 ${theme.textSubtle}`}>
                  {formatQueueStatusLabel(nextQueue.status)}
                </span>
              )}
            </div>
          </div>
        </section>
      </main>

      <QueueCallAlertModal
        open={callAlert.open}
        queueLabel={myQueue.number}
        patientName={myQueue.patientName}
        isRecall={callAlert.isRecall}
        onClose={() => setCallAlert((prev) => ({ ...prev, open: false }))}
      />
    </div>
  )
}
