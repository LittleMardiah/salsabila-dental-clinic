'use client'

import { type CSSProperties, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Moon,
  ShieldCheck,
  Sun,
  UserCheck,
} from 'lucide-react'
import { toast } from 'sonner'
import { useDarkMode } from '@/components/ui/sanctuary'

const OPERATORS = ['Drg. Salsabila', 'Admin Resepsionis'] as const

const SECURITY_NOTES = [
  {
    num: '01',
    title: 'Verifikasi Kode 8 Digit',
    text: 'Lapisan keamanan pertama untuk memastikan hanya staf resmi yang dapat membuka akses kredensial.',
  },
  {
    num: '02',
    title: 'Kredensial & Operator Aktif',
    text: 'Pilih operator bertugas (Drg. Salsabila atau Admin Resepsionis) agar pencatatan operasional akurat.',
  },
  {
    num: '03',
    title: 'Tercatat di Audit Log',
    text: 'Seluruh sesi masuk, perubahan antrean, EMR, dan transaksi kasir terekam otomatis.',
  },
] as const

const admDelay = (ms: number) => ({ '--adm-delay': `${ms}ms` }) as CSSProperties

export default function AdminLoginPage() {
  const router = useRouter()
  const { darkMode, toggle } = useDarkMode()
  const vaultInputRef = useRef<HTMLInputElement | null>(null)
  const usernameInputRef = useRef<HTMLInputElement | null>(null)

  const [step, setStep] = useState<1 | 2>(1)
  const [vaultCode, setVaultCode] = useState('')
  const [showVaultCode, setShowVaultCode] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [operator, setOperator] = useState<(typeof OPERATORS)[number]>('Drg. Salsabila')
  const [loading, setLoading] = useState(false)
  const [redirecting, setRedirecting] = useState(false)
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

  useEffect(() => {
    if (step === 2) {
      usernameInputRef.current?.focus()
    }
  }, [step])

  const handleVaultSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loading || redirecting) return
    if (vaultCode.length !== 8) {
      setError('Masukkan kode akses admin 8 digit.')
      vaultInputRef.current?.focus()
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
    if (loading || redirecting) return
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
          data.error ===
          'Verification code required. Please go back and enter the 8-digit code first.'
            ? 'Sesi verifikasi telah kedaluwarsa. Ulangi Tahap 1.'
            : data.error || 'Username atau kata sandi salah.'
        setError(message)
        toast.error(message)
        if (res.status === 403) {
          setVaultCode('')
          setStep(1)
        }
        return
      }

      localStorage.setItem('salsa_operator', operator)
      setRedirecting(true)
      toast.success(`Masuk sebagai ${operator}`)
      router.replace('/admin/dashboard')
    } catch {
      setError('Terjadi kesalahan jaringan. Silakan coba lagi.')
    } finally {
      setLoading(false)
    }
  }

  const digitDots = Array.from({ length: 8 }, (_, idx) => idx < vaultCode.length)

  return (
    <div className="min-h-[100dvh] w-full max-w-full bg-[var(--adm-bg)] text-[var(--adm-text)] font-sans-clean relative overflow-x-clip flex flex-col">
      {/* Slim Utility Header */}
      <header className="sticky top-0 z-30 h-14 w-full shrink-0 adm-topbar pt-[env(safe-area-inset-top,0px)]">
        <div className="h-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 min-w-0">
          <Link
            href="/"
            className="inline-flex items-center gap-2 min-w-0 shrink-0 cursor-pointer"
          >
            <span className="text-[18px] leading-none font-bold tracking-[-0.025em] text-[var(--adm-text)] whitespace-nowrap">
              Salsa <span className="font-semibold text-[var(--adm-accent)]">Dental</span>
            </span>
            <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] text-[10px] font-semibold tracking-[0.06em] uppercase text-[var(--adm-text-subtle)] whitespace-nowrap">
              CRM
            </span>
          </Link>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/"
              className="inline-flex h-10 items-center gap-1.5 px-3 rounded-xl text-xs font-medium text-[var(--adm-text-muted)] hover:text-[var(--adm-text)] hover:bg-[var(--adm-surface-hover)] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" strokeWidth={1.85} />
              <span>Beranda</span>
            </Link>

            <button
              type="button"
              onClick={toggle}
              aria-label={darkMode ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap'}
              title={darkMode ? 'Mode Terang' : 'Mode Gelap'}
              className="relative h-10 w-10 rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] hover:border-[var(--adm-accent)] inline-flex items-center justify-center transition-[border-color,transform] duration-150 active:scale-[0.96] motion-reduce:active:scale-100 cursor-pointer shrink-0"
            >
              <Sun
                aria-hidden="true"
                className={`w-4 h-4 text-[var(--adm-accent)] transition-[opacity,transform,filter] duration-250 motion-reduce:transition-none ${
                  darkMode ? 'opacity-100 scale-100 blur-0' : 'opacity-0 scale-[0.25] blur-[4px]'
                }`}
              />
              <Moon
                aria-hidden="true"
                className={`absolute w-4 h-4 text-[var(--adm-accent)] transition-[opacity,transform,filter] duration-250 motion-reduce:transition-none ${
                  darkMode ? 'opacity-0 scale-[0.25] blur-[4px]' : 'opacity-100 scale-100 blur-0'
                }`}
              />
            </button>
          </div>
        </div>
      </header>

      {/* Main Calm Split Container */}
      <main
        className={`relative z-10 flex-1 flex items-center max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 transition-[opacity,transform] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          redirecting ? 'opacity-0 translate-y-2' : 'opacity-100 translate-y-0'
        }`}
      >
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          {/* Left Calm Context (No competing card chrome) */}
          <div className="lg:col-span-5 space-y-7 min-w-0">
            <div className="adm-enter space-y-3" style={admDelay(0)}>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--adm-text-subtle)]">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-[var(--adm-accent)]" strokeWidth={2} />
                <span>Akses Internal Klinik</span>
              </span>
              <h1 className="text-3xl sm:text-[34px] font-bold leading-[1.16] tracking-[-0.025em] text-[var(--adm-text)] text-balance">
                Portal Operasional{' '}
                <span className="text-[var(--adm-accent)]">Salsa Dental</span>
              </h1>
              <p className="text-sm leading-relaxed text-[var(--adm-text-muted)] text-pretty">
                Autentikasi dua tahap untuk mengelola papan antrean harian, rekam medis elektronik
                (EMR), keuangan, dan arsip klinik.
              </p>
            </div>

            <div
              className="adm-enter border-t border-[var(--adm-hairline)] divide-y divide-[var(--adm-hairline)]"
              style={admDelay(90)}
            >
              {SECURITY_NOTES.map((item) => (
                <div key={item.num} className="py-3.5 flex items-start gap-3.5">
                  <span className="font-mono-tech text-[11px] font-semibold tabular-nums text-[var(--adm-text-subtle)] shrink-0 mt-0.5">
                    {item.num}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[var(--adm-text)]">
                      {item.title}
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-[var(--adm-text-muted)] text-pretty">
                      {item.text}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Single Focal Auth Card */}
          <div className="lg:col-span-7 min-w-0 adm-enter" style={admDelay(140)}>
            <div className="adm-card rounded-2xl p-6 sm:p-8">
              {/* Calm Two-Stage Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-[var(--adm-hairline)]">
                <div
                  role="list"
                  aria-label="Tahapan autentikasi admin"
                  className="adm-track inline-flex items-center p-1 rounded-xl gap-1"
                >
                  <div
                    role="listitem"
                    aria-current={step === 1 ? 'step' : undefined}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      step === 1
                        ? 'adm-pill-active text-[var(--adm-text)]'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {step === 2 ? (
                      <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
                    ) : (
                      <span className="font-mono-tech text-[11px] tabular-nums text-[var(--adm-accent)]">
                        01
                      </span>
                    )}
                    <span>Kode Akses</span>
                  </div>

                  <div
                    role="listitem"
                    aria-current={step === 2 ? 'step' : undefined}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      step === 2
                        ? 'adm-pill-active text-[var(--adm-text)]'
                        : 'text-[var(--adm-text-subtle)]'
                    }`}
                  >
                    <span
                      className={`font-mono-tech text-[11px] tabular-nums ${
                        step === 2 ? 'text-[var(--adm-accent)]' : ''
                      }`}
                    >
                      02
                    </span>
                    <span>Akun Staf</span>
                  </div>
                </div>

                {step === 2 && (
                  <button
                    type="button"
                    onClick={() => {
                      setStep(1)
                      setError('')
                    }}
                    className="inline-flex h-9 items-center gap-1 px-2.5 rounded-lg text-xs font-medium text-[var(--adm-text-muted)] hover:text-[var(--adm-accent)] hover:bg-[var(--adm-surface-hover)] transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.85} />
                    <span>Ubah Kode</span>
                  </button>
                )}
              </div>

              {/* Animated Step Body */}
              <div key={`vault-step-${step}`} className="adm-panel-shift pt-6">
                <div className="space-y-1 mb-6">
                  <h2 className="text-xl font-bold tracking-[-0.015em] text-[var(--adm-text)]">
                    {step === 1 ? 'Verifikasi Kode Akses' : 'Masuk Akun Staf'}
                  </h2>
                  <p className="text-xs leading-relaxed text-[var(--adm-text-muted)]">
                    {step === 1
                      ? 'Masukkan 8 digit kode akses admin untuk melanjutkan ke tahap kredensial.'
                      : 'Pilih operator bertugas lalu masukkan username dan kata sandi staf.'}
                  </p>
                </div>

                {step === 1 ? (
                  <form onSubmit={handleVaultSubmit} className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="admin-vault-code"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--adm-text)]"
                        >
                          <KeyRound
                            className="w-3.5 h-3.5 shrink-0 text-[var(--adm-accent)]"
                            strokeWidth={1.85}
                          />
                          <span>Kode Akses (8 Digit)</span>
                        </label>
                        <span className="font-mono-tech text-xs tabular-nums text-[var(--adm-text-subtle)]">
                          {vaultCode.length}/8
                        </span>
                      </div>

                      <div className="relative">
                        <input
                          ref={vaultInputRef}
                          id="admin-vault-code"
                          type={showVaultCode ? 'text' : 'password'}
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={8}
                          autoFocus
                          value={vaultCode}
                          onChange={(e) => {
                            setVaultCode(e.target.value.replace(/\D/g, ''))
                            if (error) setError('')
                          }}
                          placeholder="• • • • • • • •"
                          aria-label="Kode akses admin 8 digit"
                          aria-invalid={Boolean(error)}
                          className={`adm-input w-full h-12 pl-5 pr-12 rounded-xl font-mono-tech tabular-nums text-center text-lg sm:text-xl font-semibold tracking-[0.28em] ${
                            error ? '!border-rose-500/80 dark:!border-rose-400/80' : ''
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowVaultCode((value) => !value)}
                          aria-label={
                            showVaultCode ? 'Sembunyikan kode akses' : 'Tampilkan kode akses'
                          }
                          className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--adm-text-subtle)] hover:text-[var(--adm-text)] hover:bg-[var(--adm-elevated)] transition-colors cursor-pointer"
                        >
                          {showVaultCode ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>

                      <div
                        aria-hidden="true"
                        className="grid grid-cols-8 gap-1.5 pt-0.5 px-0.5"
                      >
                        {digitDots.map((filled, idx) => (
                          <span
                            key={idx}
                            className={`h-1 rounded-full transition-colors duration-150 ${
                              filled
                                ? 'bg-[var(--adm-accent)]'
                                : 'bg-[var(--adm-hairline)]'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Fixed-Height Validation Slot */}
                    <div className="min-h-[22px] flex items-center text-xs">
                      {error ? (
                        <p
                          role="alert"
                          className="text-rose-600 dark:text-rose-400 font-medium"
                        >
                          {error}
                        </p>
                      ) : (
                        <span className="text-[var(--adm-text-subtle)]">
                          Masukkan angka 0–9 tanpa spasi.
                        </span>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={loading || vaultCode.length !== 8}
                      className="w-full h-11 px-5 rounded-xl bg-[var(--adm-accent)] hover:bg-[var(--adm-accent-hover)] text-white dark:text-[#0E0F12] text-sm font-semibold transition-[background-color,transform,opacity] duration-150 active:scale-[0.99] motion-reduce:active:scale-100 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
                    >
                      {loading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <ArrowRight className="w-4 h-4" strokeWidth={2} />
                      )}
                      <span>{loading ? 'Memverifikasi...' : 'Lanjut ke Tahap 2'}</span>
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleCredentialSubmit} className="space-y-4">
                    {/* Operator Selector */}
                    <div className="space-y-1.5">
                      <span className="block text-xs font-semibold text-[var(--adm-text)]">
                        Operator Aktif
                      </span>
                      <div
                        role="radiogroup"
                        aria-label="Pilih operator aktif"
                        className="adm-track grid grid-cols-1 sm:grid-cols-2 gap-1 p-1 rounded-xl"
                      >
                        {OPERATORS.map((item) => {
                          const selected = operator === item
                          return (
                            <button
                              key={item}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              onClick={() => setOperator(item)}
                              className={`inline-flex h-9 items-center justify-center gap-1.5 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                                selected
                                  ? 'adm-pill-active text-[var(--adm-text)]'
                                  : 'border border-transparent text-[var(--adm-text-muted)] hover:text-[var(--adm-text)]'
                              }`}
                            >
                              <UserCheck
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  selected
                                    ? 'text-[var(--adm-accent)]'
                                    : 'text-[var(--adm-text-subtle)]'
                                }`}
                                strokeWidth={1.85}
                              />
                              <span className="truncate">{item}</span>
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    {/* Username */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="admin-username"
                        className="block text-xs font-semibold text-[var(--adm-text)]"
                      >
                        Username Akun
                      </label>
                      <input
                        ref={usernameInputRef}
                        id="admin-username"
                        type="text"
                        value={username}
                        onChange={(e) => {
                          setUsername(e.target.value)
                          if (error) setError('')
                        }}
                        placeholder="Masukkan username staf"
                        autoComplete="username"
                        aria-invalid={Boolean(error)}
                        className="adm-input w-full h-11 px-4 rounded-xl text-sm"
                      />
                    </div>

                    {/* Password */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="admin-password"
                        className="block text-xs font-semibold text-[var(--adm-text)]"
                      >
                        Kata Sandi
                      </label>
                      <div className="relative">
                        <input
                          id="admin-password"
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value)
                            if (error) setError('')
                          }}
                          placeholder="Masukkan kata sandi"
                          autoComplete="current-password"
                          aria-invalid={Boolean(error)}
                          className="adm-input w-full h-11 pl-4 pr-11 rounded-xl text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((value) => !value)}
                          aria-label={
                            showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'
                          }
                          className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--adm-text-subtle)] hover:text-[var(--adm-text)] hover:bg-[var(--adm-elevated)] transition-colors cursor-pointer"
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Fixed-Height Validation Slot */}
                    <div className="min-h-[22px] flex items-center text-xs">
                      {error ? (
                        <p
                          role="alert"
                          className="text-rose-600 dark:text-rose-400 font-medium"
                        >
                          {error}
                        </p>
                      ) : (
                        <span className="text-[var(--adm-text-subtle)]">
                          Minimal 6 karakter untuk kata sandi akun staf.
                        </span>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={loading || redirecting || !username.trim() || password.length < 6}
                      className="w-full h-11 px-5 rounded-xl bg-[var(--adm-accent)] hover:bg-[var(--adm-accent-hover)] text-white dark:text-[#0E0F12] text-sm font-semibold transition-[background-color,transform,opacity] duration-150 active:scale-[0.99] motion-reduce:active:scale-100 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
                    >
                      {loading || redirecting ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <ArrowRight className="w-4 h-4" strokeWidth={2} />
                      )}
                      <span>
                        {redirecting
                          ? 'Membuka Dashboard...'
                          : loading
                            ? 'Memeriksa Akun...'
                            : 'Masuk Dashboard'}
                      </span>
                    </button>
                  </form>
                )}
              </div>

              {/* Footer Cross-Link */}
              <div className="mt-6 pt-4 border-t border-[var(--adm-hairline)] flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[var(--adm-text-subtle)]">Bukan staf klinik?</span>
                <Link
                  href="/patient/login"
                  className="inline-flex items-center gap-1 font-semibold text-[var(--adm-accent)] hover:underline underline-offset-4"
                >
                  <span>Masuk dengan kode antrean pasien</span>
                  <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
