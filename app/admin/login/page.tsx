'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Check, Eye, EyeOff, Loader2, Lock, UserCheck } from 'lucide-react'
import { toast } from 'sonner'
import {
  useDarkMode,
  SanctuaryBrand,
  ThemeToggle,
} from '@/components/ui/sanctuary'

const OPERATORS = ['Drg. Salsabila', 'Admin Resepsionis'] as const

export default function AdminLoginPage() {
  const router = useRouter()
  const { theme } = useDarkMode()
  const [step, setStep] = useState<1 | 2>(1)
  const [vaultCode, setVaultCode] = useState('')
  const [showVaultCode, setShowVaultCode] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [operator, setOperator] = useState<(typeof OPERATORS)[number]>('Drg. Salsabila')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const check = async () => {
      try {
        const res = await fetch('/api/auth/admin/check', { cache: 'no-store' })
        if (res.ok) router.replace('/admin/dashboard')
      } catch {
        // Not logged in.
      }
    }
    check()
  }, [router])

  const handleVaultSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (vaultCode.length !== 8) {
      setError('Masukkan kode akses admin 8 digit.')
      return
    }
    setLoading(true)
    setError('')

    try {
      const res = await fetch('/api/auth/admin/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: vaultCode }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || 'Kode akses tidak valid.')
        toast.error(data.error || 'Kode akses tidak valid')
        return
      }
      toast.success('Kode akses terverifikasi')
      setStep(2)
    } catch {
      setError('Terjadi kesalahan jaringan. Silakan coba lagi.')
    } finally {
      setLoading(false)
    }
  }

  const handleCredentialSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      const res = await fetch('/api/auth/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        const message =
          data.error === 'Verification code required. Please go back and enter the 8-digit code first.'
            ? 'Sesi verifikasi telah kedaluwarsa. Ulangi Tahap 1.'
            : data.error || 'Username atau kata sandi salah.'
        setError(message)
        toast.error(message)
        if (!res.ok && res.status === 403) {
          setVaultCode('')
          setStep(1)
        }
        return
      }

      localStorage.setItem('salsa_operator', operator)
      toast.success(`Masuk sebagai ${operator}`)
      router.replace('/admin/dashboard')
    } catch {
      setError('Terjadi kesalahan jaringan. Silakan coba lagi.')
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

      <main className="relative z-10 flex-1 flex flex-col justify-center max-w-md w-full mx-auto px-4 sm:px-6 py-10 sm:py-16 text-center animate-view-enter">
        <div
          key={`vault-step-${step}`}
          className={`relative z-10 rounded-3xl border p-6 sm:p-10 animate-view-enter ${theme.elevatedCard}`}
        >
          <button
            type="button"
            onClick={() => {
              if (step === 2) {
                setStep(1)
                setError('')
              } else {
                router.push('/')
              }
            }}
            className={`inline-flex items-center justify-center gap-2 text-xs font-medium ${theme.textSubtle} hover:text-[#8B4F4F] dark:hover:text-[#E5A6A6] transition-colors mb-6 cursor-pointer`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{step === 2 ? 'Kembali ke Tahap 1' : 'Kembali ke Beranda'}</span>
          </button>

          <div className={`w-12 h-12 mx-auto rounded-2xl bg-[#D08080]/15 border border-[#D08080]/25 flex items-center justify-center ${theme.roseAccent}`}>
            <Lock className="w-5 h-5" />
          </div>

          <div className="mt-5 flex items-center justify-center gap-2 text-xs font-medium">
            <span
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 ${
                step === 1
                  ? `bg-[#D08080]/15 ${theme.roseAccent}`
                  : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {step === 2 ? <Check className="w-3.5 h-3.5" /> : <span className="tabular-nums">1.</span>}
              <span>Kode Akses</span>
            </span>
            <span className={`h-px w-5 ${theme.hairline} border-t`} aria-hidden="true" />
            <span
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 ${
                step === 2
                  ? `bg-[#D08080]/15 ${theme.roseAccent}`
                  : `${theme.textSubtle}`
              }`}
            >
              <span className="tabular-nums">2.</span>
              <span>Akun Staf</span>
            </span>
          </div>

          <h1 className="mt-4 text-2xl sm:text-3xl font-semibold tracking-tight">
            {step === 1 ? 'Akses Admin Terbatas' : 'Masuk Akun Staf'}
          </h1>

          <p className={`mt-2 text-xs sm:text-sm leading-relaxed ${theme.textMuted}`}>
            {step === 1
              ? 'Masukkan 8 digit kode akses untuk melanjutkan ke login staf.'
              : 'Silakan masuk menggunakan akun staf klinik dan pilih operator aktif.'}
          </p>

          {step === 1 ? (
            <form onSubmit={handleVaultSubmit} className="mt-7 space-y-4">
              <div className="space-y-1.5">
                <div className="relative">
                  <input
                    type={showVaultCode ? 'text' : 'password'}
                    inputMode="numeric"
                    maxLength={8}
                    autoFocus
                    value={vaultCode}
                    onChange={(e) => {
                      setVaultCode(e.target.value.replace(/\D/g, ''))
                      setError('')
                    }}
                    placeholder="• • • • • • • •"
                    aria-label="Kode akses admin 8 digit"
                    className={`w-full px-12 py-4 rounded-2xl border font-mono-tech tabular-nums text-center text-xl font-semibold tracking-[0.3em] focus:border-[#8B4F4F] dark:focus:border-[#E5A6A6] ${theme.inputBg}`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowVaultCode((value) => !value)}
                    aria-label={showVaultCode ? 'Sembunyikan kode akses' : 'Tampilkan kode akses'}
                    className={`absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-2 cursor-pointer ${theme.textSubtle} hover:text-[#221A1B] dark:hover:text-[#F6EFEA]`}
                  >
                    {showVaultCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className={`text-xs tabular-nums ${theme.textSubtle}`}>
                  {vaultCode.length}/8 digit
                </p>
              </div>
              {error && (
                <p role="alert" className="text-xs text-rose-700 dark:text-rose-300 font-medium">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading || vaultCode.length !== 8}
                className="w-full py-4 rounded-full bg-[#8B4F4F] hover:bg-[#7A4343] text-white dark:bg-[#E5A6A6] dark:hover:bg-[#ECB8B8] dark:text-[#120E0F] text-sm font-medium transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Verifikasi Kode</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleCredentialSubmit} className="mt-7 space-y-4 text-left">
              <div>
                <span className="block text-xs font-medium mb-2">Operator Aktif</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {OPERATORS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setOperator(item)}
                      className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                        operator === item
                          ? `bg-[#D08080]/15 border-[#8B4F4F] dark:border-[#E5A6A6] ${theme.roseAccent}`
                          : theme.pillSurface
                      }`}
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span className="truncate">{item}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="admin-username" className="block text-xs font-medium mb-1">
                  Username Akun
                </label>
                <input
                  id="admin-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Masukkan username"
                  autoComplete="username"
                  className={`w-full px-4 py-3.5 rounded-2xl border text-sm focus:border-[#8B4F4F] dark:focus:border-[#E5A6A6] ${theme.inputBg}`}
                />
              </div>

              <div>
                <label htmlFor="admin-password" className="block text-xs font-medium mb-1">
                  Kata Sandi
                </label>
                <div className="relative">
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    autoComplete="current-password"
                    className={`w-full px-4 py-3.5 pr-11 rounded-2xl border text-sm focus:border-[#8B4F4F] dark:focus:border-[#E5A6A6] ${theme.inputBg}`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className={`absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-2 cursor-pointer ${theme.textSubtle} hover:text-[#221A1B] dark:hover:text-[#F6EFEA]`}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <p role="alert" className="text-xs text-rose-700 dark:text-rose-300 font-medium">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading || !username.trim() || password.length < 6}
                className="w-full py-4 rounded-full bg-[#8B4F4F] hover:bg-[#7A4343] text-white dark:bg-[#E5A6A6] dark:hover:bg-[#ECB8B8] dark:text-[#120E0F] text-sm font-medium transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Masuk Dashboard</span>
              </button>
            </form>
          )}

          <div className={`mt-6 pt-5 border-t ${theme.hairline}`}>
            <Link
              href="/patient/login"
              className={`text-xs font-medium ${theme.textSubtle} hover:text-[#8B4F4F] dark:hover:text-[#E5A6A6] transition-colors`}
            >
              Saya pasien — masuk dengan kode antrean
            </Link>
          </div>
        </div>
      </main>
    </div>
  )
}
