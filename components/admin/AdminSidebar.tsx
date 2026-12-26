'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import type { LucideIcon } from 'lucide-react'
import {
  ArrowLeftRight,
  Calendar,
  ChevronRight,
  LogOut,
  Menu,
  Moon,
  Sun,
  UserCheck,
  X,
} from 'lucide-react'
import { useDarkMode } from '@/components/ui/sanctuary'
import { lockBodyScroll, unlockBodyScroll } from '@/lib/scroll-lock'

export interface AdminSidebarTab<T extends string = string> {
  readonly id: T
  readonly label: string
  readonly icon: LucideIcon
}

interface AdminSidebarShellProps<T extends string> {
  tabs: readonly AdminSidebarTab<T>[]
  activeTab: T
  onTabChange: (tabId: T) => void
  queueCount?: number
  clinicOpen: boolean
  savingClinicStatus: boolean
  onUpdateClinicStatus: (open: boolean) => void
  activeOperator: string
  adminUsername: string
  isDemo?: boolean
  onSwitchOperator: () => void
  onLogout: () => void
  children: React.ReactNode
}

function AdminWordmark({ onClick }: { onClick?: () => void }) {
  return (
    <Link
      href="/"
      onClick={onClick}
      className="inline-flex items-center gap-2 min-w-0 shrink-0 group cursor-pointer"
    >
      <span className="text-[18px] leading-none font-bold tracking-[-0.025em] text-[var(--adm-text)] whitespace-nowrap">
        Salsa <span className="font-semibold text-[var(--adm-accent)]">Dental</span>
      </span>
      <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] text-[10px] font-semibold tracking-[0.06em] uppercase text-[var(--adm-text-subtle)] whitespace-nowrap">
        CRM
      </span>
    </Link>
  )
}

function AdminThemeButton() {
  const { darkMode, toggle } = useDarkMode()
  return (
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
  )
}

export default function AdminSidebar<T extends string>({
  tabs,
  activeTab,
  onTabChange,
  queueCount = 0,
  clinicOpen,
  savingClinicStatus,
  onUpdateClinicStatus,
  activeOperator,
  adminUsername,
  isDemo = false,
  onSwitchOperator,
  onLogout,
  children,
}: AdminSidebarShellProps<T>) {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [todayLabel, setTodayLabel] = useState('')

  useEffect(() => {
    const formatted = new Date().toLocaleDateString('id-ID', {
      timeZone: 'Asia/Jakarta',
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
    setTodayLabel(formatted)
  }, [])

  useEffect(() => {
    if (!drawerOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false)
    }
    document.addEventListener('keydown', onKey)
    lockBodyScroll()
    return () => {
      document.removeEventListener('keydown', onKey)
      unlockBodyScroll()
    }
  }, [drawerOpen])

  const activeTabLabel = tabs.find((tab) => tab.id === activeTab)?.label || 'Dashboard'

  const renderSidebarBody = (isMobileDrawer: boolean) => (
    <div className="flex flex-col h-full min-h-0">
      {/* Brand Header */}
      <div className="h-14 px-5 border-b border-[var(--adm-hairline)] flex items-center justify-between gap-2 shrink-0">
        <AdminWordmark onClick={isMobileDrawer ? () => setDrawerOpen(false) : undefined} />
        {isMobileDrawer && (
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Tutup menu navigasi"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] text-[var(--adm-text-muted)] hover:text-[var(--adm-text)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Primary Vertical Navigation */}
      <nav
        aria-label={isMobileDrawer ? 'Navigasi Modul Admin Mobile' : 'Navigasi Modul Admin'}
        className="flex-1 overflow-y-auto px-3 py-5 space-y-1"
      >
        <div className="px-3.5 pb-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--adm-text-subtle)] select-none">
          Operasional
        </div>
        {tabs.map((tab) => {
          const Icon = tab.icon
          const active = activeTab === tab.id
          const showBadge = tab.id === 'antrian' && queueCount > 0
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                onTabChange(tab.id)
                if (isMobileDrawer) setDrawerOpen(false)
              }}
              aria-current={active ? 'page' : undefined}
              className={`relative w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-sm transition-[background-color,color] duration-150 cursor-pointer text-left ${
                active
                  ? 'bg-[var(--adm-accent-soft)] text-[var(--adm-accent)] font-semibold'
                  : 'text-[var(--adm-text-muted)] hover:text-[var(--adm-text)] hover:bg-[var(--adm-surface-hover)] font-medium'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-r-full bg-[var(--adm-accent)]"
                />
              )}
              <span className="inline-flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    active ? 'text-[var(--adm-accent)]' : 'text-[var(--adm-text-subtle)]'
                  }`}
                  strokeWidth={active ? 2 : 1.7}
                />
                <span className="truncate">{tab.label}</span>
              </span>
              {showBadge && (
                <span
                  className={`font-mono-tech text-[11px] font-semibold tabular-nums px-2 py-0.5 rounded-md shrink-0 ${
                    active
                      ? 'bg-[var(--adm-accent)] text-white dark:text-[#0E0F12]'
                      : 'bg-[var(--adm-recessed)] text-[var(--adm-text-muted)]'
                  }`}
                >
                  {queueCount}
                </span>
              )}
            </button>
          )
        })}
      </nav>

      {/* Single Authoritative Bottom Operational Control Panel */}
      <div className="p-3.5 border-t border-[var(--adm-hairline)] space-y-3 shrink-0 bg-[var(--adm-elevated)]">
        {/* Clinic Status Segmented Control */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-1 text-[11px] text-[var(--adm-text-subtle)]">
            <span className="font-medium">Status Klinik</span>
            <span
              className={`inline-flex items-center gap-1.5 font-semibold ${
                clinicOpen
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-[var(--adm-text-muted)]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  clinicOpen
                    ? 'bg-emerald-600 dark:bg-emerald-400'
                    : 'bg-rose-500 dark:bg-rose-400'
                }`}
              />
              <span>{clinicOpen ? 'Buka' : 'Tutup'}</span>
            </span>
          </div>
          <div
            role="group"
            aria-label="Status operasional klinik"
            className="adm-track grid grid-cols-2 gap-1 p-1 rounded-xl"
          >
            <button
              type="button"
              onClick={() => onUpdateClinicStatus(true)}
              disabled={savingClinicStatus}
              aria-pressed={clinicOpen}
              className={`h-8 rounded-lg text-xs font-semibold transition-[background-color,color,box-shadow] duration-150 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                clinicOpen
                  ? 'adm-pill-active text-emerald-700 dark:text-emerald-400'
                  : 'border border-transparent text-[var(--adm-text-subtle)] hover:text-[var(--adm-text)]'
              }`}
            >
              Buka
            </button>
            <button
              type="button"
              onClick={() => onUpdateClinicStatus(false)}
              disabled={savingClinicStatus}
              aria-pressed={!clinicOpen}
              className={`h-8 rounded-lg text-xs font-semibold transition-[background-color,color,box-shadow] duration-150 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                !clinicOpen
                  ? 'adm-pill-active text-rose-600 dark:text-rose-400'
                  : 'border border-transparent text-[var(--adm-text-subtle)] hover:text-[var(--adm-text)]'
              }`}
            >
              Tutup
            </button>
          </div>
        </div>

        {/* Active Operator Switcher */}
        <button
          type="button"
          onClick={onSwitchOperator}
          title={`Login sebagai ${adminUsername}. Klik untuk ganti operator aktif.`}
          className="w-full flex items-center gap-2.5 p-2.5 rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] hover:border-[var(--adm-border-strong)] transition-colors text-left cursor-pointer group"
        >
          <span className="h-8 w-8 rounded-lg bg-[var(--adm-elevated)] border border-[var(--adm-hairline)] flex items-center justify-center text-[var(--adm-accent)] shrink-0">
            <UserCheck className="w-4 h-4" strokeWidth={1.85} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-[var(--adm-text)] truncate">
              {activeOperator}
            </span>
            <span className="block text-[11px] text-[var(--adm-text-subtle)] truncate">
              {adminUsername}
            </span>
          </span>
          <ArrowLeftRight
            className="w-3.5 h-3.5 text-[var(--adm-text-subtle)] group-hover:text-[var(--adm-accent)] transition-colors shrink-0"
            strokeWidth={1.75}
          />
        </button>

        {/* Quiet Sign-Out Action */}
        <button
          type="button"
          onClick={onLogout}
          className="w-full h-9 flex items-center justify-center gap-2 px-3 rounded-xl text-xs font-medium text-[var(--adm-text-muted)] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/8 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" strokeWidth={1.8} />
          <span>Keluar</span>
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-[100dvh] w-full max-w-full bg-[var(--adm-bg)] text-[var(--adm-text)] font-sans-clean flex overflow-x-clip">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 sticky top-0 h-[100dvh] bg-[var(--adm-elevated)] border-r border-[var(--adm-hairline)] z-30">
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile & Tablet Slide-Over Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-[150] lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Menu Navigasi Admin"
        >
          <div
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-[#0E0F12]/45 backdrop-blur-xs"
            aria-hidden="true"
          />
          <aside className="adm-drawer-enter relative z-10 w-[276px] max-w-[84vw] h-[100dvh] bg-[var(--adm-elevated)] border-r border-[var(--adm-hairline)] shadow-2xl pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]">
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}

      {/* Right Main Workspace Column */}
      <div className="flex-1 min-w-0 flex flex-col min-h-[100dvh]">
        {/* Slim Uncluttered Utility Header (Zero Duplicate Sidebar Controls) */}
        <header className="sticky top-0 z-20 h-14 shrink-0 adm-topbar pt-[env(safe-area-inset-top,0px)]">
          <div className="h-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 min-w-0">
            {/* Left: Mobile Drawer Trigger + Wordmark OR Desktop Calm Breadcrumb */}
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Buka menu navigasi"
                className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] text-[var(--adm-text)] hover:border-[var(--adm-accent)] transition-colors cursor-pointer shrink-0"
              >
                <Menu className="w-4 h-4" strokeWidth={1.85} />
              </button>

              <div className="lg:hidden min-w-0">
                <AdminWordmark />
              </div>

              <div className="hidden lg:flex items-center gap-2 text-xs min-w-0">
                <span className="text-[var(--adm-text-subtle)] font-medium">
                  Salsa Dental
                </span>
                <ChevronRight
                  className="w-3.5 h-3.5 text-[var(--adm-text-subtle)] shrink-0"
                  strokeWidth={1.75}
                />
                <span className="font-semibold text-[var(--adm-text)] truncate">
                  {activeTabLabel}
                </span>
              </div>
            </div>

            {/* Right: Quiet Date Context (Desktop), Compact Status Indicator (Mobile) & Theme Toggle */}
            <div className="flex items-center gap-2.5 shrink-0">
              {isDemo && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--adm-accent-soft)] border border-[var(--adm-accent)]/25 text-[11px] font-semibold text-[var(--adm-accent)] whitespace-nowrap">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--adm-accent)]" />
                  <span>Mode Demo</span>
                </span>
              )}
              {todayLabel && (
                <div className="hidden lg:inline-flex items-center gap-1.5 text-xs text-[var(--adm-text-muted)] tabular-nums select-none">
                  <Calendar
                    className="w-3.5 h-3.5 text-[var(--adm-text-subtle)] shrink-0"
                    strokeWidth={1.75}
                  />
                  <span>{todayLabel}</span>
                </div>
              )}

              <span
                className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] text-[11px] font-medium text-[var(--adm-text-muted)]"
                aria-label={`Klinik sedang ${clinicOpen ? 'buka' : 'tutup'}`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    clinicOpen
                      ? 'bg-emerald-600 dark:bg-emerald-400'
                      : 'bg-rose-500 dark:bg-rose-400'
                  }`}
                />
                <span>{clinicOpen ? 'Buka' : 'Tutup'}</span>
              </span>

              <AdminThemeButton />
            </div>
          </div>
        </header>

        <main className="relative z-10 flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-7 min-w-0">
          {children}
        </main>
      </div>
    </div>
  )
}
