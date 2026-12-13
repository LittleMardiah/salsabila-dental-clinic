'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { CalendarDays, FileText, Home, User } from 'lucide-react'
import PatientPortalProvider, { usePatientPortal } from '@/components/patient/PatientPortalProvider'
import { PatientBrand, PatientThemeButton } from '@/components/patient/PatientBrand'

const NAV_ITEMS = [
  { href: '/pasien/beranda', label: 'Beranda', icon: Home },
  { href: '/pasien/rekam-medis', label: 'Rekam Medis', icon: FileText },
  { href: '/pasien/jadwal', label: 'Jadwal', icon: CalendarDays },
  { href: '/pasien/profil', label: 'Profil', icon: User },
] as const

function ClinicStatus({ className = '' }: { className?: string }) {
  const { overview } = usePatientPortal()
  const isOpen = overview?.clinic.isOpen

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-[var(--pp-hairline)] px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors duration-300 ${
        isOpen === undefined
          ? 'bg-[var(--pp-soft)] text-[var(--pp-muted)]'
          : isOpen
            ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
            : 'bg-[var(--pp-accent-soft)] text-[var(--pp-accent)]'
      } ${className}`}
      title="Status operasional klinik hari ini"
    >
      <span
        className={`h-1.5 w-1.5 shrink-0 rounded-full ${
          isOpen === undefined
            ? 'bg-[var(--pp-muted)]'
            : isOpen
              ? 'bg-emerald-500'
              : 'bg-[var(--pp-accent)]'
        }`}
      />
      <span>{isOpen === undefined ? 'Memuat' : isOpen ? 'Klinik Buka' : 'Klinik Tutup'}</span>
    </span>
  )
}

function PortalHeader() {
  return (
    <header
      className="pp-glass sticky top-0 z-30 border-b border-[var(--pp-hairline)] md:hidden"
      style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
    >
      <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-2.5 min-w-0">
        <PatientBrand />
        <div className="flex shrink-0 items-center gap-2">
          <ClinicStatus />
          <PatientThemeButton />
        </div>
      </div>
    </header>
  )
}

function PortalSidebar() {
  const pathname = usePathname()

  return (
    <aside className="hidden md:flex md:w-[244px] md:shrink-0 md:flex-col md:py-8 lg:w-[272px]">
      <div className="sticky top-8 flex max-h-[calc(100dvh-4rem)] flex-col gap-8">
        <div className="space-y-1.5 px-1">
          <PatientBrand />
          <p className="text-xs font-medium text-[var(--pp-muted)]">Portal Pasien</p>
        </div>

        <nav aria-label="Navigasi pasien" className="space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href
            const Icon = item.icon
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`group relative flex min-h-11 items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm transition-[background-color,color,border-color,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] motion-reduce:active:scale-100 ${
                  active
                    ? 'border border-[var(--pp-hairline)] bg-[var(--pp-elevated)] font-semibold text-[var(--pp-text)] shadow-[var(--pp-shadow)]'
                    : 'border border-transparent font-medium text-[var(--pp-secondary)] hover:bg-[var(--pp-soft)] hover:text-[var(--pp-text)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute left-0 top-1/2 h-5 w-[2.5px] -translate-y-1/2 rounded-full bg-[var(--pp-accent)] transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    active ? 'scale-y-100 opacity-100' : 'scale-y-0 opacity-0'
                  }`}
                />
                <Icon
                  className={`h-[18px] w-[18px] shrink-0 transition-colors duration-200 ${
                    active ? 'text-[var(--pp-accent)]' : 'text-[var(--pp-muted)] group-hover:text-[var(--pp-text)]'
                  }`}
                  strokeWidth={active ? 1.9 : 1.6}
                />
                <span>{item.label}</span>
              </Link>
            )
          })}
        </nav>

        <div className="mt-auto space-y-4">
          <div className="rounded-3xl border border-[var(--pp-hairline)] bg-[var(--pp-elevated)] p-4 shadow-[var(--pp-shadow)]">
            <p className="text-xs font-medium text-[var(--pp-muted)]">Status klinik</p>
            <div className="mt-2">
              <ClinicStatus />
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-pretty text-[var(--pp-muted)]">
              Diperbarui langsung dari meja resepsionis klinik.
            </p>
          </div>
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-xs font-medium text-[var(--pp-secondary)]">Tema tampilan</span>
            <PatientThemeButton />
          </div>
        </div>
      </div>
    </aside>
  )
}

function PortalBottomNav() {
  const pathname = usePathname()

  return (
    <nav
      aria-label="Navigasi pasien"
      className="pp-glass pp-nav-safe fixed inset-x-0 bottom-0 z-40 w-full border-t border-[var(--pp-hairline)] px-2 pt-1.5 md:hidden"
    >
      <div className="mx-auto grid max-w-[520px] grid-cols-4 gap-1">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href
          const Icon = item.icon
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`relative flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5 transition-[color,background-color,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.95] motion-reduce:active:scale-100 ${
                active
                  ? 'bg-[var(--pp-accent-soft)] text-[var(--pp-accent)]'
                  : 'text-[var(--pp-muted)] hover:text-[var(--pp-text)]'
              }`}
            >
              <span
                aria-hidden="true"
                className={`absolute -top-1.5 h-[2.5px] w-7 rounded-full bg-[var(--pp-accent)] transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  active ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0'
                }`}
              />
              <Icon
                className={`h-[19px] w-[19px] shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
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
            </Link>
          )
        })}
      </div>
    </nav>
  )
}

function PortalMainStage({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  return (
    <main className="flex-1 pb-[calc(env(safe-area-inset-bottom,0px)+7rem)] md:pb-12">
      <div key={pathname} className="pp-tab-enter">
        {children}
      </div>
    </main>
  )
}

export default function PatientShell({ children }: { children: React.ReactNode }) {
  return (
    <PatientPortalProvider>
      <div className="patient-portal min-h-[100dvh] w-full">
        <div className="mx-auto flex min-h-[100dvh] w-full max-w-[1320px] flex-col md:flex-row md:gap-8 md:px-6 lg:gap-12 lg:px-10">
          <PortalSidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <PortalHeader />
            <PortalMainStage>{children}</PortalMainStage>
          </div>
        </div>
        <PortalBottomNav />
      </div>
    </PatientPortalProvider>
  )
}
