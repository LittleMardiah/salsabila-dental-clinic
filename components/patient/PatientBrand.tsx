'use client'

import Link from 'next/link'
import { Moon, Sun } from 'lucide-react'
import { useDarkMode } from '@/components/ui/sanctuary'

/** Brand wordmark without the dot, accent-colored in both themes. */
export function PatientBrand({ href = '/pasien/beranda' }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex min-w-0 items-center" aria-label="Salsa Dental">
      <span className="font-editorial text-[24px] font-semibold leading-none tracking-tight text-[var(--pp-accent)]">
        Salsa <span className="font-normal italic">Dental</span>
      </span>
    </Link>
  )
}

/** Icon-only theme toggle (Bulan / Matahari), no text label. */
export function PatientThemeButton({ className = '' }: { className?: string }) {
  const { darkMode, toggle } = useDarkMode()
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={darkMode ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
      title={darkMode ? 'Mode Terang' : 'Mode Gelap'}
      className={`relative inline-flex h-11 w-11 md:h-10 md:w-10 shrink-0 items-center justify-center rounded-full border border-[var(--pp-hairline)] bg-[var(--pp-elevated)] text-[var(--pp-text)] transition-[border-color,transform] duration-150 active:scale-[0.96] motion-reduce:active:scale-100 hover:border-[var(--pp-accent)] ${className}`}
    >
      <Sun
        aria-hidden="true"
        className={`h-4 w-4 text-[var(--pp-accent)] transition-[opacity,transform,filter] duration-300 [transition-timing-function:cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none ${
          darkMode ? 'opacity-100 scale-100 blur-0' : 'opacity-0 scale-[0.25] blur-[4px]'
        }`}
      />
      <Moon
        aria-hidden="true"
        className={`absolute h-4 w-4 text-[var(--pp-accent-strong)] transition-[opacity,transform,filter] duration-300 [transition-timing-function:cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none ${
          darkMode ? 'opacity-0 scale-[0.25] blur-[4px]' : 'opacity-100 scale-100 blur-0'
        }`}
      />
    </button>
  )
}
