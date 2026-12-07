'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Loader2, Volume2 } from 'lucide-react'
import { toast } from 'sonner'
import {
  useDarkMode,
  SanctuaryBrand,
  ThemeToggle,
} from '@/components/ui/sanctuary'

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

export default function PatientQueuePage() {
  const router = useRouter()
  const { theme } = useDarkMode()
  const [loading, setLoading] = useState(true)
  const [boardData, setBoardData] = useState<BoardData | null>(null)
  const [voiceActive, setVoiceActive] = useState(false)
  const [error, setError] = useState('')

  const fetchBoard = useCallback(async () => {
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
      }
    } catch {
      setError('Koneksi ke papan antrean terputus. Mencoba lagi...')
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    let active = true
    const run = async () => {
      if (active) await fetchBoard()
    }
    run()
    const interval = setInterval(run, 5000)
    return () => {
      active = false
      clearInterval(interval)
    }
  }, [fetchBoard])

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Push notifications are optional; audio calling still works.
      })
    }
  }, [])

  const playChimeAndVoice = (patient: BoardData['myQueue']) => {
    setVoiceActive(true)
    setTimeout(() => setVoiceActive(false), 2400)

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (AudioCtx) {
        const ctx = new AudioCtx()
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(587.33, ctx.currentTime)
        osc.frequency.setValueAtTime(880, ctx.currentTime + 0.16)
        gain.gain.setValueAtTime(0.1, ctx.currentTime)
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start()
        osc.stop(ctx.currentTime + 0.55)
      }
    } catch {
      // Audio is best-effort; never block the queue board.
    }

    try {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel()
        const utter = new SpeechSynthesisUtterance(
          `Nomor antrean ${patient.number}, atas nama ${patient.patientName}, silakan menuju ruang pemeriksaan.`
        )
        utter.lang = 'id-ID'
        utter.rate = 0.94
        window.speechSynthesis.speak(utter)
      }
    } catch {
      toast.info('Suara panggilan tidak didukung di perangkat ini.')
    }
  }

  if (loading) {
    return (
      <div className={`min-h-screen ${theme.bg} ${theme.text} flex items-center justify-center`}>
        <Loader2 className="w-6 h-6 animate-spin text-[#D08080]" />
      </div>
    )
  }

  if (!boardData) {
    return (
      <div className={`min-h-screen ${theme.bg} ${theme.text} font-sans-clean flex flex-col`}>
        <header className="w-full shrink-0">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between gap-3">
            <SanctuaryBrand href="/" />
            <ThemeToggle theme={theme} />
          </div>
        </header>
        <main className="flex-1 flex items-center justify-center px-4 text-center">
          <div className={`max-w-md w-full rounded-3xl border p-8 ${theme.elevatedCard}`}>
            <h1 className="text-xl font-semibold">Sesi antrean tidak ditemukan</h1>
            <p className={`mt-2 text-sm ${theme.textMuted}`}>
              {error || 'Silakan masuk kembali menggunakan kode token Anda.'}
            </p>
            <Link
              href="/patient/login"
              className="mt-6 inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#8B4F4F] hover:bg-[#7A4343] text-white dark:bg-[#E5A6A6] dark:hover:bg-[#ECB8B8] dark:text-[#120E0F] text-xs font-medium transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Masuk dengan Kode Token
            </Link>
          </div>
        </main>
      </div>
    )
  }

  const { myQueue, prevQueue, nextQueue, currentCalled, totalToday } = boardData
  const isServing = myQueue.status === 'SEDANG DILAYANI'
  const isDone = myQueue.status === 'SELESAI'

  return (
    <div
      className={`min-h-screen w-full max-w-full ${theme.bg} ${theme.text} font-sans-clean relative overflow-x-hidden transition-colors duration-200 flex flex-col`}
    >
      <header className="relative z-30 w-full shrink-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between gap-2 sm:gap-4 min-w-0">
          <SanctuaryBrand href="/" />
          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle theme={theme} />
            <Link
              href="/patient/login"
              className={`inline-flex min-h-11 sm:min-h-10 items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl border text-xs font-medium transition-[border-color,transform] duration-150 active:scale-[0.96] motion-reduce:active:scale-100 hover:border-[#8B4F4F] dark:hover:border-[#E5A6A6] ${theme.pillSurface}`}
            >
              <ArrowLeft className={`w-3.5 h-3.5 ${theme.roseAccent}`} />
              <span>Ganti Kode</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-12 animate-view-enter">
        <div className={`relative z-10 flex flex-wrap items-center justify-between gap-3 pb-5 border-b ${theme.hairline}`}>
          <span className={`text-xs font-medium ${theme.textSubtle}`}>
            Papan antrean klinik diperbarui otomatis setiap 5 detik
          </span>
          <span className={`px-3.5 py-1 rounded-full border text-xs font-medium ${theme.pillSurface}`}>
            Token Aktif:{' '}
            <strong className={`${theme.roseAccent} tracking-[0.12em]`}>
              {myQueue.code || 'TERVERIFIKASI'}
            </strong>
          </span>
        </div>

        {error && (
          <p className="mt-3 text-xs text-rose-700 dark:text-rose-300 font-medium" role="status">
            {error}
          </p>
        )}

        <div className="relative z-10 mt-6 sm:mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch">
          {/* MY TICKET */}
          <div className={`lg:col-span-6 rounded-3xl border p-6 sm:p-10 flex flex-col justify-between ${theme.elevatedCard}`}>
            <div>
              <span
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium ${
                  isServing
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : `bg-[#D08080]/15 ${theme.roseAccent}`
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${isServing ? 'bg-emerald-600 dark:bg-emerald-400 animate-pulse' : 'bg-[#8B4F4F] dark:bg-[#E5A6A6]'}`} />
                <span>{formatQueueStatusLabel(myQueue.status)}</span>
              </span>

              <div className={`mt-6 text-sm ${theme.textMuted}`}>
                Nomor Antrean Anda •{' '}
                <span className={`font-semibold ${theme.text}`}>{myQueue.patientName}</span>
              </div>

              <div className={`mt-2 text-6xl sm:text-8xl font-semibold tracking-tight tabular-nums ${theme.roseAccent}`}>
                {myQueue.number}
              </div>

              <p className={`mt-4 text-xs sm:text-sm leading-relaxed text-pretty tabular-nums ${theme.textMuted}`}>
                {isServing
                  ? 'Giliran Anda saat ini. Silakan menuju ruang pemeriksaan.'
                  : isDone
                  ? 'Kunjungan Anda telah selesai. Terima kasih telah mempercayakan perawatan Anda kepada Salsabila Dental Clinic.'
                  : prevQueue
                  ? `Posisi ke-${myQueue.position} dalam antrean (${prevQueue.number} diproses sebelum Anda).`
                  : 'Anda berada di urutan terdepan dalam antrean.'}
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => playChimeAndVoice(myQueue)}
                className={`inline-flex min-h-11 items-center gap-2 px-4 sm:px-5 py-3 rounded-xl border text-xs font-medium transition-[background-color,border-color,transform] duration-150 active:scale-[0.96] motion-reduce:active:scale-100 cursor-pointer ${
                  voiceActive
                    ? 'bg-[#8B4F4F] border-[#8B4F4F] text-white dark:bg-[#E5A6A6] dark:border-[#E5A6A6] dark:text-[#120E0F]'
                    : `${theme.pillSurface} hover:border-[#8B4F4F] dark:hover:border-[#E5A6A6]`
                }`}
              >
                <Volume2 className="w-4 h-4" />
                <span>{voiceActive ? 'Memutar Suara Panggilan...' : 'Uji Suara Panggilan'}</span>
              </button>
            </div>
          </div>

          {/* BOARD */}
          <div className={`lg:col-span-6 rounded-3xl border p-6 sm:p-10 space-y-6 ${theme.elevatedCard}`}>
            <div>
              <span className={`text-xs font-medium ${theme.roseLabel}`}>Pemantauan Langsung</span>
              <h2 className="mt-1 text-xl sm:text-2xl font-semibold tracking-tight">
                Papan Antrean Klinik
              </h2>
            </div>

            <div className={`border-y ${theme.hairline} divide-y ${theme.divideHairline}`}>
              <div className="py-4 flex items-center justify-between gap-4 px-2">
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    <span className={`w-1.5 h-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400 ${currentCalled ? 'animate-pulse' : ''}`} />
                    <span>Sedang Dilayani Saat Ini</span>
                  </span>
                  <span className="mt-1 block text-sm sm:text-base font-semibold tabular-nums truncate">
                    {currentCalled
                      ? `${currentCalled.number} — ${currentCalled.patientNameMasked}`
                      : 'Belum ada'}
                  </span>
                </div>
              </div>

              <div className="py-4 flex items-center justify-between gap-4 px-2">
                <div className="min-w-0">
                  <span className={`block text-xs ${theme.textSubtle}`}>1 Antrean Sebelum Anda</span>
                  <span className="mt-1 block text-sm sm:text-base font-medium tabular-nums truncate">
                    {prevQueue
                      ? `${prevQueue.number} — ${prevQueue.patientNameMasked}`
                      : 'Tidak ada (Anda urutan pertama)'}
                  </span>
                </div>
                {prevQueue && (
                  <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                    {formatQueueStatusLabel(prevQueue.status)}
                  </span>
                )}
              </div>

              <div className="py-4 flex items-center justify-between gap-4 rounded-xl px-2 bg-[#D08080]/[0.06]">
                <div className="min-w-0">
                  <span className={`block text-xs font-medium ${theme.roseLabel}`}>Posisi Anda</span>
                  <span className={`mt-1 block text-base sm:text-lg font-semibold tabular-nums truncate ${theme.roseAccent}`}>
                    {myQueue.number} — {myQueue.patientName}
                  </span>
                </div>
                <span className={`px-3 py-1 rounded-full bg-[#D08080]/20 text-xs font-medium shrink-0 ${theme.roseAccent}`}>
                  Anda
                </span>
              </div>

              <div className="py-4 flex items-center justify-between gap-4 px-2">
                <div className="min-w-0">
                  <span className={`block text-xs ${theme.textSubtle}`}>1 Antrean Setelah Anda</span>
                  <span className="mt-1 block text-sm sm:text-base font-medium tabular-nums truncate">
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

            <p className={`text-xs tabular-nums ${theme.textSubtle}`}>
              Total antrean hari ini: {String(totalToday).padStart(2, '0')}
            </p>
          </div>
        </div>
      </main>
    </div>
  )
}
