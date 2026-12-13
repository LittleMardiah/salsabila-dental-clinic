'use client'

import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { lockBodyScroll, unlockBodyScroll } from '@/lib/scroll-lock'

interface AdminModalProps {
  open: boolean
  onClose: () => void
  className?: string
  labelledBy?: string
  children: React.ReactNode
}

export default function AdminModal({
  open,
  onClose,
  className = '',
  labelledBy,
  children,
}: AdminModalProps) {
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const [mounted, setMounted] = useState(false)

  useEffect(() => setMounted(true), [])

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

  return createPortal(
    <div
      className="admin-shell !bg-transparent fixed inset-0 z-[200] flex items-end justify-center p-0 pb-[env(safe-area-inset-bottom,0px)] sm:items-center sm:p-6 font-sans-clean"
      data-modal-root="true"
    >
      <div
        onClick={() => onCloseRef.current()}
        className="absolute inset-0 bg-[#0E0F12]/50 backdrop-blur-sm transition-opacity duration-200"
        aria-hidden="true"
        data-modal-backdrop="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className={`adm-card adm-panel-shift relative z-10 w-full min-w-0 max-h-[88dvh] overflow-y-auto overscroll-contain rounded-t-2xl sm:max-h-[min(90dvh,900px)] sm:rounded-2xl text-[var(--adm-text)] ${className}`}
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
