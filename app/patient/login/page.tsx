'use client'

import { type CSSProperties, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import {
  useDarkMode,
  SanctuaryBrand,
  ThemeToggle,
} from '@/components/ui/sanctuary'

const qDelay = (ms: number) => ({ '--q-delay': `${ms}ms` }) as CSSProperties

const ENTRY_NOTES = [
  {
    num: '01',
    text: 'Kode token 6 karakter diberikan oleh resepsionis setelah pendaftaran.',
  },
  {
    num: '02',
    text: 'Posisi antrean dan nomor yang sedang dilayani diperbarui otomatis tiap 5 detik.',
  },
  {
    num: '03',
    text: 'Pantau giliran dengan tenang dari ponsel sebelum menuju ruang pemeriksaan.',
  },
] as const

export default function PatientLogin() {
  const router = useRouter()
  const { darkMode, theme } = useDarkMode()
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [code, setCode] = useState('')
  const [focused, setFocused] = useState(false)
  const [loading, setLoading] = useState(false)
  const [verified, setVerified] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loading || verified) return

    const cleaned = code.trim().toUpperCase().replace(/\s+/g, '')

    if (cleaned.length !== 6) {
      setError('Masukkan 6 karakter kode token dari klinik.')
      inputRef.current?.focus()
      return
    }

    setLoading(true)
    setError('')

    try {
      const res = await fetch('/api/auth/patient/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: cleaned }),
      })
      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        const message =
          data.error === 'Invalid or expired code'
            ? 'Kode tidak ditemukan atau sudah kedaluwarsa. Hubungi resepsionis klinik.'
            : data.error || 'Kode antrean tidak valid.'
        setError(message)
        toast.error(message)
        return
      }

      setVerified(true)
      toast.success('Kode terverifikasi. Membuka papan antrean...')
      window.setTimeout(() => {
        router.push('/patient/queue')
      }, 280)
    } catch {
      setError('Terjadi kesalahan jaringan. Silakan coba lagi.')
      toast.error('Terjadi kesalahan jaringan')
    } finally {
      setLoading(false)
    }
  }

  const slots = Array.from({ length: 6 }, (_, i) => code[i] || '')
  const activeSlotIndex = Math.min(code.length, 5)

  return (
    <div
      className={`min-h-[100dvh] w-full max-w-full ${theme.bg} ${theme.text} font-sans-clean relative overflow-x-clip transition-colors duration-300 selection:bg-[#D08080]/25 flex flex-col`}
    >
      {/* Editorial Header */}
      <header
        className={`relative z-30 w-full shrink-0 pt-[env(safe-area-inset-top,0px)] border-b ${theme.hairline}`}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 sm:py-4 flex items-center justify-between gap-3 min-w-0">
          <SanctuaryBrand href="/" />
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <Link
              href="/"
              className={`inline-flex min-h-10 items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-full border text-xs font-medium transition-[border-color,color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] motion-reduce:active:scale-100 hover:border-[#8B4F4F] dark:hover:border-[#E5A6A6] ${theme.pillSurface}`}
            >
              <ArrowLeft className={`w-3.5 h-3.5 shrink-0 ${theme.roseAccent}`} strokeWidth={1.6} />
              <span>Beranda</span>
            </Link>
            <ThemeToggle theme={theme} />
          </div>
        </div>
      </header>

      {/* Main Editorial Split */}
      <main
        className={`relative z-10 flex-1 flex items-center max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 lg:py-20 transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          verified ? 'opacity-0 translate-y-2' : 'opacity-100 translate-y-0'
        }`}
      >
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          {/* Left Editorial Narrative */}
          <div className="lg:col-span-6 space-y-6 sm:space-y-8 min-w-0">
            <div className="queue-enter space-y-3" style={qDelay(0)}>
              <span className={`inline-block text-xs font-medium ${theme.roseLabel}`}>
                Pantau Antrean Pasien
              </span>
              <h1 className="text-3xl sm:text-5xl lg:text-[54px] font-medium leading-[1.12] tracking-[-0.025em] text-balance">
                Masukkan{' '}
                <span className={`font-editorial italic font-normal text-[1.12em] ${theme.roseAccent}`}>
                  Kode Antrean
                </span>{' '}
                Anda
              </h1>
              <p className={`max-w-md text-sm sm:text-base leading-relaxed text-pretty ${theme.textMuted}`}>
                Gunakan kode token 6 karakter dari staf klinik untuk memantau nomor yang sedang
                dipanggil dan giliran Anda secara langsung.
              </p>
            </div>

            {/* Quiet Hairline Guidance Strip */}
            <div
              className={`queue-enter border-t ${theme.hairline} divide-y ${theme.divideHairline} max-w-md`}
              style={qDelay(140)}
            >
              {ENTRY_NOTES.map((item) => (
                <div key={item.num} className="py-3.5 flex items-baseline gap-4">
                  <span className={`font-mono-tech text-xs tabular-nums shrink-0 ${theme.roseLabel}`}>
                    ({item.num})
                  </span>
                  <p className={`text-xs sm:text-sm leading-relaxed text-pretty ${theme.textMuted}`}>
                    {item.text}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Right Token Entry Surface */}
          <div className="lg:col-span-6 min-w-0 queue-enter" style={qDelay(220)}>
            <div
              className={`rounded-[2rem] border p-6 sm:p-9 lg:p-10 transition-colors duration-300 ${
                darkMode
                  ? 'bg-[#191315] border-[#F6EFEA]/[0.09]'
                  : 'bg-[#FFFDFC] border-[#221A1B]/[0.08] shadow-[0_24px_60px_-34px_rgba(34,26,27,0.16)]'
              }`}
            >
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="queue-token-input"
                    className={`text-xs font-medium ${theme.roseLabel}`}
                  >
                    Token Kunjungan (6 Karakter)
                  </label>
                  <span className={`font-mono-tech text-xs tabular-nums ${theme.textSubtle}`}>
                    {code.length}/6
                  </span>
                </div>

                {/* Tactile 6-Slot Visual Input with Native Single Accessible Input */}
                <div
                  onClick={() => inputRef.current?.focus()}
                  className="relative cursor-text"
                >
                  <input
                    ref={inputRef}
                    id="queue-token-input"
                    type="text"
                    inputMode="text"
                    autoComplete="one-time-code"
                    autoCapitalize="characters"
                    spellCheck={false}
                    maxLength={6}
                    value={code}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    onChange={(e) => {
                      setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                      if (error) setError('')
                    }}
                    placeholder="E4ZEQW"
                    aria-label="Kode antrean 6 karakter"
                    aria-invalid={Boolean(error)}
                    className="sr-only"
                  />

                  <div
                    className={`grid grid-cols-6 gap-2 sm:gap-2.5 p-2 rounded-2xl border transition-[border-color,box-shadow] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      error
                        ? 'border-rose-500/70 dark:border-rose-400/70'
                        : focused
                          ? darkMode
                            ? 'border-[#E5A6A6] shadow-[0_0_0_3px_rgba(229,166,166,0.16)]'
                            : 'border-[#8B4F4F] shadow-[0_0_0_3px_rgba(139,79,79,0.14)]'
                          : darkMode
                            ? 'border-[#F6EFEA]/12 bg-[#140F11]'
                            : 'border-[#221A1B]/10 bg-[#FAF6F4]'
                    }`}
                  >
                    {slots.map((ch, idx) => {
                      const isCurrent = focused && idx === activeSlotIndex && !verified
                      const isFilled = Boolean(ch)
                      return (
                        <div
                          key={idx}
                          aria-hidden="true"
                          className={`aspect-square min-h-12 sm:min-h-14 rounded-xl border flex items-center justify-center font-mono-tech text-xl sm:text-2xl font-semibold tabular-nums transition-[border-color,background-color,color,transform] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                            verified
                              ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                              : isCurrent
                                ? darkMode
                                  ? 'border-[#E5A6A6] bg-[#24191D] text-[#FAF7F5] scale-[1.03]'
                                  : 'border-[#8B4F4F] bg-[#FFFDFC] text-[#221A1B] scale-[1.03]'
                                : isFilled
                                  ? darkMode
                                    ? 'border-[#E5A6A6]/35 bg-[#20161A] text-[#E5A6A6]'
                                    : 'border-[#8B4F4F]/30 bg-[#FFFDFC] text-[#8B4F4F]'
                                  : darkMode
                                    ? 'border-[#F6EFEA]/[0.08] bg-[#181214] text-[#F6EFEA]/25'
                                    : 'border-[#221A1B]/[0.08] bg-[#FFFDFC]/75 text-[#221A1B]/20'
                          }`}
                        >
                          {ch || (idx === 0 && !focused ? 'E' : '·')}
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Reserved Feedback Slot (Zero Layout Shift) */}
                <div className="min-h-[22px] flex items-center justify-between gap-2 text-xs">
                  {verified ? (
                    <p
                      role="status"
                      className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-300"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Kode terverifikasi. Membuka papan antrean...</span>
                    </p>
                  ) : error ? (
                    <p role="alert" className="font-medium text-rose-700 dark:text-rose-300">
                      {error}
                    </p>
                  ) : (
                    <span className={theme.textSubtle}>
                      Contoh format token: <strong className="font-mono-tech font-medium">E4ZEQW</strong>
                    </span>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading || verified || code.length !== 6}
                  className="group w-full min-h-12 py-3.5 px-6 rounded-full bg-[#8B4F4F] hover:bg-[#7A4343] text-[#FAF7F5] dark:bg-[#E5A6A6] dark:hover:bg-[#ECB8B8] dark:text-[#120E0F] text-sm font-medium inline-flex items-center justify-center gap-2.5 transition-[background-color,opacity,transform] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] motion-reduce:active:scale-100 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed disabled:active:scale-100"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Memverifikasi kode...</span>
                    </>
                  ) : verified ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Membuka Papan Antrean</span>
                    </>
                  ) : (
                    <>
                      <span>Lihat Papan Antrean</span>
                      <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:group-hover:translate-x-0" />
                    </>
                  )}
                </button>
              </form>

              <div
                className={`mt-7 pt-5 border-t ${theme.hairline} flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${theme.textSubtle}`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className={`w-3.5 h-3.5 shrink-0 ${theme.roseAccent}`} strokeWidth={1.6} />
                  <span>Terhubung dengan antrean hari ini</span>
                </span>
                <Link
                  href="/pasien"
                  className={`landing-link-underline w-fit font-medium ${theme.roseAccent}`}
                >
                  Buka Portal Pasien
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
