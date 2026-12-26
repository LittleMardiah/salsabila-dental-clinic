'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, Eye, EyeOff, Loader2, LogIn } from 'lucide-react'
import PatientAuthShell from '@/components/patient/PatientAuthShell'

export default function PasienMasukPage() {
  const router = useRouter()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [demoPreviewEnabled, setDemoPreviewEnabled] = useState(false)

  useEffect(() => {
    let active = true
    fetch('/api/clinic/status', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return
        setDemoPreviewEnabled(data.demoPortalEnabled === true)
      })
      .catch(() => {
        if (!active) return
        setDemoPreviewEnabled(false)
      })
    return () => {
      active = false
    }
  }, [])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await fetch('/api/portal/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || 'Tidak dapat masuk. Periksa kembali data Anda.')
        return
      }
      router.replace('/pasien/beranda')
    } catch {
      setError('Koneksi terputus. Silakan coba lagi.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <PatientAuthShell
      eyebrow="Akses Pasien"
      title="Masuk Portal Pasien"
      subtitle="Masuk menggunakan email atau nomor WhatsApp yang terdaftar di klinik."
      backHref="/"
      backLabel="Beranda klinik"
      footer={
        <p className="text-xs text-[var(--pp-secondary)]">
          Belum memiliki akun pasien?{' '}
          <Link href="/pasien/daftar" className="ml-1 font-semibold text-[var(--pp-accent)] hover:underline">
            Daftar Akun
          </Link>
        </p>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="patient-identifier" className="text-xs font-medium text-[var(--pp-secondary)]">
            Email atau No. WhatsApp
          </label>
          <input
            id="patient-identifier"
            type="text"
            inputMode="email"
            autoComplete="username"
            value={identifier}
            onChange={(e) => {
              setIdentifier(e.target.value)
              setError('')
            }}
            placeholder="nama@email.com atau 0812 xxxx xxxx"
            required
            className="pp-input w-full rounded-2xl px-4 py-3 text-xs"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="patient-password" className="text-xs font-medium text-[var(--pp-secondary)]">
              Kata Sandi
            </label>
            <Link
              href="/pasien/lupa-sandi"
              className="text-xs font-medium text-[var(--pp-accent)] hover:underline"
            >
              Lupa sandi?
            </Link>
          </div>
          <div className="relative">
            <input
              id="patient-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                setError('')
              }}
              placeholder="Masukkan kata sandi"
              required
              className="pp-input w-full rounded-2xl px-4 py-3 pr-11 text-xs"
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-full text-[var(--pp-muted)] hover:text-[var(--pp-text)]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {error ? (
          <p
            role="alert"
            aria-live="polite"
            className="rounded-xl bg-rose-500/10 px-3 py-2 text-[11px] font-medium leading-relaxed text-rose-700 dark:text-rose-300"
          >
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={loading}
          className="pp-accent-btn inline-flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
          {loading ? 'Memeriksa akun...' : 'Masuk ke Portal'}
        </button>
      </form>

      {demoPreviewEnabled ? (
        <div className="mt-5 rounded-2xl border border-[var(--pp-hairline)] bg-[var(--pp-soft)] p-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[var(--pp-text)]">Ingin lihat tampilan portal?</p>
            <p className="text-[11px] text-[var(--pp-secondary)]">
              Coba pratinjau interaktif dengan data contoh tanpa login.
            </p>
          </div>
          <Link
            href="/pasien/demo"
            className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-[var(--pp-hairline)] bg-[var(--pp-elevated)] px-3.5 text-xs font-semibold text-[var(--pp-accent)] hover:border-[var(--pp-accent)] transition-colors whitespace-nowrap"
          >
            <span>Pratinjau</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : null}

      <p className="mt-5 text-center text-xs leading-relaxed text-[var(--pp-muted)]">
        Data medis Anda dilindungi dan hanya dapat diakses menggunakan akun pasien ini.
      </p>
    </PatientAuthShell>
  )
}
