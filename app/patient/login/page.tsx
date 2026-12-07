'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import {
  useDarkMode,
  SanctuaryBrand,
  ThemeToggle,
} from '@/components/ui/sanctuary'

export default function PatientLogin() {
  const router = useRouter()
  const { theme } = useDarkMode()
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleaned = code.trim().toUpperCase().replace(/\s+/g, '')

    if (cleaned.length !== 6) {
      setError('Masukkan 6 karakter kode token dari klinik.')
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

      toast.success('Kode terverifikasi. Membuka papan antrean...')
      router.push('/patient/queue')
    } catch {
      setError('Terjadi kesalahan jaringan. Silakan coba lagi.')
      toast.error('Terjadi kesalahan jaringan')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className={`min-h-screen w-full max-w-full ${theme.bg} ${theme.text} font-sans-clean relative overflow-x-hidden transition-colors duration-200 flex flex-col`}
    >
      <header className="relative z-30 w-full shrink-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between gap-2 sm:gap-4 min-w-0">
          <SanctuaryBrand href="/" />
          <ThemeToggle theme={theme} />
        </div>
      </header>

      <main className="relative z-10 flex-1 flex flex-col justify-center max-w-xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-16 text-center animate-view-enter">
        <div
          className={`relative z-10 rounded-3xl border p-6 sm:p-10 md:p-12 ${theme.elevatedCard}`}
        >
          <div className="flex flex-col items-center gap-4">
            <Link
              href="/"
              className={`inline-flex items-center justify-center gap-2 text-xs font-medium ${theme.textSubtle} hover:text-[#8B4F4F] dark:hover:text-[#E5A6A6] transition-colors cursor-pointer`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Beranda</span>
            </Link>

            <span
              className={`inline-block px-3.5 py-1 rounded-full bg-[#D08080]/15 text-xs font-medium ${theme.roseLabel}`}
            >
              Pantau Antrean Pasien
            </span>
          </div>

          <h1 className="mt-4 text-2xl sm:text-4xl font-semibold tracking-tight text-balance">
            Masukkan <span className={theme.roseAccent}>Kode Antrean</span>
          </h1>

          <p className={`mt-2.5 text-xs sm:text-sm font-normal leading-relaxed text-pretty ${theme.textMuted}`}>
            Gunakan 6 karakter token yang Anda terima dari staf klinik saat pendaftaran.
          </p>

          <form onSubmit={handleSubmit} className="mt-7 sm:mt-8 space-y-6">
            <input
              type="text"
              inputMode="text"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                setError('')
              }}
              placeholder="E4ZEQW"
              aria-label="Kode antrean 6 karakter"
              className={`w-full px-4 sm:px-6 py-4 rounded-2xl border font-mono-tech tabular-nums text-center text-2xl sm:text-3xl font-semibold tracking-[0.25em] uppercase focus:border-[#8B4F4F] dark:focus:border-[#E5A6A6] transition-colors ${theme.inputBg}`}
            />

            {error && (
              <p role="alert" className="text-xs text-rose-700 dark:text-rose-300 font-medium">
                {error}
              </p>
            )}

            <div className={`text-xs leading-relaxed ${theme.textSubtle}`}>
              Belum menerima kode? Hubungi resepsionis klinik.
            </div>

            <button
              type="submit"
              disabled={loading || code.length !== 6}
              className="w-full min-h-11 py-4 rounded-xl bg-[#8B4F4F] hover:bg-[#7A4343] text-white dark:bg-[#E5A6A6] dark:hover:bg-[#ECB8B8] dark:text-[#120E0F] text-sm font-medium inline-flex items-center justify-center gap-2.5 transition-[background-color,transform] duration-150 active:scale-[0.96] motion-reduce:active:scale-100 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed disabled:active:scale-100"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memverifikasi...</span>
                </>
              ) : (
                <>
                  <span>Lihat Antrean</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className={`mt-7 pt-5 border-t ${theme.hairline} flex items-center justify-center gap-2 text-xs ${theme.textSubtle}`}>
            Koneksi aman dengan kode kunjungan hari ini
          </div>
        </div>
      </main>
    </div>
  )
}
