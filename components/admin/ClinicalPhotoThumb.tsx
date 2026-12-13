'use client'

import { useEffect, useState } from 'react'
import { ImageOff, ZoomIn } from 'lucide-react'

interface ClinicalPhotoThumbProps {
  src: string
  name: string
  size?: 'sm' | 'md' | 'scan'
  onOpen?: () => void
  onUnavailable?: () => void
}

export default function ClinicalPhotoThumb({
  src,
  name,
  size = 'md',
  onOpen,
  onUnavailable,
}: ClinicalPhotoThumbProps) {
  const [failed, setFailed] = useState(!src)

  useEffect(() => {
    setFailed(!src)
  }, [src])

  const dimensionClass =
    size === 'sm'
      ? 'h-16 w-16 rounded-xl'
      : size === 'scan'
        ? 'min-h-36 max-h-56 w-full max-w-sm rounded-xl'
        : 'h-20 w-20 rounded-xl'

  if (failed || !src) {
    return (
      <button
        type="button"
        onClick={onUnavailable}
        title={name}
        aria-label={`Foto tidak tersedia: ${name}`}
        className={`adm-recessed ${dimensionClass} flex flex-col items-center justify-center gap-1 p-2 text-center text-[var(--adm-text-subtle)] select-none ${
          onUnavailable ? 'cursor-pointer hover:border-[var(--adm-accent)]' : 'cursor-default'
        }`}
      >
        <ImageOff
          className={size === 'sm' ? 'h-4 w-4 shrink-0 opacity-75' : 'h-5 w-5 shrink-0 opacity-75'}
          strokeWidth={1.65}
        />
        <span className="w-full truncate text-[10px] leading-tight font-medium">
          {name || 'Foto'}
        </span>
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Perbesar ${name}`}
      title={name}
      className={`group relative block overflow-hidden border border-[var(--adm-hairline)] bg-[var(--adm-recessed)] ${dimensionClass} cursor-zoom-in transition-[border-color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[var(--adm-accent)] hover:shadow-md active:scale-[0.98] motion-reduce:active:scale-100 touch-manipulation`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={name}
        onError={() => setFailed(true)}
        className={
          size === 'scan'
            ? 'max-h-56 w-full object-contain bg-[var(--adm-recessed)]'
            : 'h-full w-full object-cover'
        }
      />
      <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#0E0F12]/50 text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
        <ZoomIn className="h-4 w-4" strokeWidth={1.85} />
      </span>
    </button>
  )
}
