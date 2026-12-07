'use client'

import React, { useRef, useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import {
  ArrowUpRight,
  Check,
  Copy,
  MessageCircle,
  Moon,
  Phone,
  Sun,
  X,
  AlertTriangle,
} from 'lucide-react'
import { useTheme } from 'next-themes'
import {
  getTheme,
  WA_DISPLAY,
  WA_LINK,
  type ThemeTokens,
} from '@/lib/ui-theme'
import { lockBodyScroll, unlockBodyScroll } from '@/lib/scroll-lock'

export function useDarkMode() {
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const darkMode = mounted && resolvedTheme === 'dark'

  const toggle = () => setTheme(darkMode ? 'light' : 'dark')

  return { darkMode, toggle, theme: getTheme(darkMode) }
}

/**
 * Calm Dusty Rose emphasis span (replaces cursor-reactive gradient shimmer).
 */
export function SanctuaryShimmerSpan({
  darkMode,
  children,
}: {
  darkMode: boolean
  children: React.ReactNode
}) {
  return (
    <span className={darkMode ? 'text-[#E5A6A6]' : 'text-[#8B4F4F]'}>
      {children}
    </span>
  )
}

/**
 * Smooth accordion panel using CSS grid-template-rows transition.
 */
export function SmoothFaqBody({
  isOpen,
  textClass,
  children,
}: {
  isOpen: boolean
  textClass: string
  children: React.ReactNode
}) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateRows: isOpen ? '1fr' : '0fr',
        opacity: isOpen ? 1 : 0,
        transition:
          'grid-template-rows 0.42s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.34s ease',
      }}
    >
      <div className="overflow-hidden">
        <p
          className={`pt-3.5 pl-9 sm:pl-12 pr-2 sm:pr-4 text-xs sm:text-sm font-light leading-[1.85] text-pretty ${textClass}`}
        >
          {children}
        </p>
      </div>
    </div>
  )
}

export function MagneticSanctuaryButton({
  onClick,
  darkMode,
  children,
}: {
  onClick: () => void
  darkMode: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group inline-flex min-h-11 items-center gap-3 px-6 sm:px-8 py-3.5 rounded-xl text-sm font-medium transition-[background-color,transform] duration-150 ease-out active:scale-[0.96] motion-reduce:active:scale-100 cursor-pointer select-none ${
        darkMode
          ? 'bg-[#E5A6A6] hover:bg-[#ECB8B8] text-[#120E0F]'
          : 'bg-[#8B4F4F] hover:bg-[#7A4343] text-white'
      }`}
    >
      <span>{children}</span>
      <span
        className={`w-6 h-6 rounded-lg flex items-center justify-center transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
          darkMode ? 'bg-[#120E0F]/10' : 'bg-white/15'
        }`}
      >
        <ArrowUpRight className="w-3.5 h-3.5" />
      </span>
    </button>
  )
}

export function SanctuaryBrand({ href = '/' }: { href?: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center group cursor-pointer text-left shrink-0 min-w-0"
    >
      <span className="font-editorial italic text-xl sm:text-2xl lg:text-[28px] font-medium tracking-[-0.015em] whitespace-nowrap">
        Salsa <span className="not-italic font-normal text-[#8B4F4F] dark:text-[#E5A6A6]">Dental</span>
      </span>
    </Link>
  )
}

export function ThemeToggle({ theme }: { theme: ThemeTokens }) {
  const { darkMode, toggle } = useDarkMode()
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={darkMode ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap'}
      title={darkMode ? 'Mode Terang' : 'Mode Gelap'}
      className={`relative w-11 h-11 sm:w-10 sm:h-10 rounded-full border inline-flex items-center justify-center transition-[border-color,transform] duration-150 active:scale-[0.96] motion-reduce:active:scale-100 hover:border-[#8B4F4F] dark:hover:border-[#E5A6A6] cursor-pointer shrink-0 ${theme.pillSurface}`}
    >
      <Sun
        aria-hidden="true"
        className={`w-4 h-4 text-[#E5A6A6] transition-[opacity,transform,filter] duration-300 [transition-timing-function:cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none ${
          darkMode ? 'opacity-100 scale-100 blur-0' : 'opacity-0 scale-[0.25] blur-[4px]'
        }`}
      />
      <Moon
        aria-hidden="true"
        className={`absolute w-4 h-4 text-[#8B4F4F] transition-[opacity,transform,filter] duration-300 [transition-timing-function:cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none ${
          darkMode ? 'opacity-0 scale-[0.25] blur-[4px]' : 'opacity-100 scale-100 blur-0'
        }`}
      />
    </button>
  )
}

export function SolidModal({
  open,
  onClose,
  theme,
  className = '',
  children,
  labelledBy,
}: {
  open: boolean
  onClose: () => void
  theme: ThemeTokens
  className?: string
  children: React.ReactNode
  labelledBy?: string
}) {
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const [mounted, setMounted] = useState(false)

  useEffect(() => setMounted(true), [])

  // Only `open` may re-trigger the effect: an inline `onClose` would otherwise
  // unlock and re-lock the body on every parent render (scroll jumps, stuck page).
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (document.querySelector('[data-photo-lightbox="true"]')) return
      onCloseRef.current()
    }
    document.addEventListener('keydown', onKey)
    lockBodyScroll()
    return () => {
      document.removeEventListener('keydown', onKey)
      unlockBodyScroll()
    }
  }, [open])

  if (!open || !mounted) return null

  // Rendered through a portal so ancestors with transforms/filters (the animated
  // dashboard tab wrapper) can never trap the fixed overlay inside the content box.
  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-end justify-center p-0 pb-[env(safe-area-inset-bottom)] sm:items-center sm:p-6 animate-view-enter"
      data-modal-root="true"
    >
      <div
        onClick={() => onCloseRef.current()}
        className="absolute inset-0 bg-black/60"
        aria-hidden="true"
        data-modal-backdrop="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className={`relative z-10 w-full min-w-0 max-h-[88dvh] overflow-y-auto overscroll-contain rounded-t-3xl border sm:max-h-[min(90dvh,900px)] sm:rounded-3xl ${theme.solidPanel} ${className}`}
        style={{
          WebkitOverflowScrolling: 'touch',
          touchAction: 'pan-y pinch-zoom',
          overscrollBehavior: 'contain',
        }}
      >
        {children}
      </div>
    </div>,
    document.body
  )
}

export type DangerConfirmState = {
  title: string
  message: string
  confirmLabel?: string
  onConfirm: () => void
} | null

export function DangerConfirmModal({
  state,
  onClose,
  theme,
}: {
  state: DangerConfirmState
  onClose: () => void
  theme: ThemeTokens
}) {
  return (
    <SolidModal open={!!state} onClose={onClose} theme={theme} className="max-w-sm p-5 sm:p-7 text-center space-y-4">
      <div className="w-12 h-12 mx-auto rounded-full bg-rose-500/15 border border-rose-500/35 flex items-center justify-center text-rose-500">
        <AlertTriangle className="w-5 h-5" />
      </div>
      <h3 className="text-base sm:text-lg font-semibold text-balance break-words">{state?.title}</h3>
      <p className={`text-xs leading-relaxed text-pretty ${theme.textMuted}`}>{state?.message}</p>
      <div className="pt-2 flex flex-col sm:flex-row items-stretch gap-2.5">
        <button
          type="button"
          onClick={onClose}
          className={`flex-1 min-h-11 py-3 rounded-xl border text-xs font-medium transition-transform duration-150 active:scale-[0.96] motion-reduce:active:scale-100 cursor-pointer ${theme.pillSurface}`}
        >
          Batal
        </button>
        <button
          type="button"
          onClick={() => state?.onConfirm()}
          className="flex-1 min-h-11 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium transition-[background-color,transform] duration-150 active:scale-[0.96] motion-reduce:active:scale-100 cursor-pointer"
        >
          {state?.confirmLabel || 'Hapus'}
        </button>
      </div>
    </SolidModal>
  )
}

export function WhatsAppHelpFab({
  theme,
  open,
  setOpen,
}: {
  theme: ThemeTokens
  open: boolean
  setOpen: (value: boolean) => void
}) {
  const [copiedWa, setCopiedWa] = useState(false)

  return (
    <div className="fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-30 flex flex-col items-end">
      {open && (
        <div className={`mb-3 w-[min(20rem,calc(100vw-2.5rem))] sm:w-80 rounded-3xl border p-5 ${theme.solidPanel}`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-medium text-[#8B4F4F] dark:text-[#E5A6A6]">WhatsApp Klinik</span>
              <h3 className="mt-0.5 text-lg font-semibold">Bantuan Resepsionis</h3>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#8B4F4F]/10 text-[#8B4F4F] hover:bg-[#8B4F4F] hover:text-white dark:bg-[#E5A6A6]/15 dark:text-[#E5A6A6] dark:hover:bg-[#E5A6A6] dark:hover:text-[#120E0F] transition-[background-color,color,transform] duration-150 active:scale-[0.96] motion-reduce:active:scale-100 cursor-pointer"
              aria-label="Tutup bantuan"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className={`mt-2 text-xs font-light leading-relaxed text-pretty ${theme.textMuted}`}>
            Hubungi nomor resmi Salsabila Dental Clinic untuk bantuan kode token antrean
            atau jadwal kunjungan:
          </p>

          <div className={`mt-3.5 px-3.5 py-2.5 rounded-2xl border flex items-center justify-between ${theme.inputBg}`}>
            <div className="flex items-center gap-2 text-xs font-medium tabular-nums">
              <Phone className="w-3.5 h-3.5 text-[#8B4F4F] dark:text-[#E5A6A6]" />
              <span>{WA_DISPLAY}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                if (navigator.clipboard) navigator.clipboard.writeText('081387530407')
                setCopiedWa(true)
                setTimeout(() => setCopiedWa(false), 1800)
              }}
              className="min-h-11 px-2 text-xs font-medium text-[#8B4F4F] dark:text-[#E5A6A6] inline-flex items-center gap-1 cursor-pointer"
            >
              {copiedWa ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                  <span>Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Salin</span>
                </>
              )}
            </button>
          </div>

          <a
            href={WA_LINK}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3.5 w-full min-h-11 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#8B4F4F] hover:bg-[#7A4343] text-white dark:bg-[#E5A6A6] dark:hover:bg-[#ECB8B8] dark:text-[#120E0F] text-xs font-medium transition-[background-color,transform] duration-150 active:scale-[0.96] motion-reduce:active:scale-100"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>Chat WhatsApp Sekarang</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className={`inline-flex min-h-11 items-center gap-2.5 px-4 sm:px-5 py-3 rounded-full border text-xs font-medium tracking-[0.02em] transition-[border-color,transform] duration-150 active:scale-[0.96] motion-reduce:active:scale-100 hover:border-[#8B4F4F] dark:hover:border-[#E5A6A6] cursor-pointer ${theme.pillSurface}`}
      >
        <MessageCircle className="w-4 h-4 text-[#8B4F4F] dark:text-[#E5A6A6]" />
        <span>Butuh Bantuan?</span>
      </button>
    </div>
  )
}
