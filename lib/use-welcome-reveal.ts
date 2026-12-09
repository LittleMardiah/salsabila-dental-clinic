'use client'

import { useEffect } from 'react'

const PHOTO_REVEAL_KINDS = new Set(['photo-zoom', 'photo-bl', 'photo-br'])

/**
 * Per-refresh Reading-Zone Scroll Reveal & Zero-Flash Photo Motion manager.
 * - Never calls window.scrollTo(0, 0) (preserves mid-page browser scroll restoration).
 * - Elements already above the viewport on load/refresh are marked 'settled' (expired)
 *   so scrolling back up never replays their welcome animations.
 * - Text lines & cards ([data-reveal="line" | "rise"]) trigger only after entering the
 *   comfortable reading zone (rootMargin: '0px 0px -14% 0px', ~100px above bottom edge).
 * - Photos ([data-reveal="photo-zoom" | "photo-bl" | "photo-br"]) stay opacity: 1 at all
 *   times (zero black flash) and trigger their 1.4s scale transition at >= 45% visibility.
 * - Hero elements ([data-reveal="hero-line" | "hero-rise" | "hero-photo"]) enter
 *   immediately on load if the Hero is visible, or settle if refreshed below Hero.
 * - React 18 Strict Mode & prefers-reduced-motion safe; zero React re-renders on scroll.
 */
export function useWelcomeReveal() {
  useEffect(() => {
    if (typeof window === 'undefined') return

    const elements = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'))
    if (elements.length === 0) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (reducedMotion.matches) {
      for (const el of elements) {
        el.setAttribute('data-reveal-state', 'settled')
      }
      return
    }

    let textObserver: IntersectionObserver | null = null
    let photoObserver: IntersectionObserver | null = null

    const rafId = window.requestAnimationFrame(() => {
      const viewportH = window.innerHeight || 800
      const readingCutoff = viewportH * 0.86
      const textTargets: HTMLElement[] = []
      const photoTargets: HTMLElement[] = []

      for (const el of elements) {
        const kind = el.getAttribute('data-reveal') ?? ''
        const rect = el.getBoundingClientRect()

        // Already scrolled above the viewport on refresh -> expired / settled
        if (rect.bottom <= 24) {
          el.setAttribute('data-reveal-state', 'settled')
          continue
        }

        if (kind === 'hero-line' || kind === 'hero-rise' || kind === 'hero-photo') {
          if (rect.top < viewportH) {
            el.setAttribute('data-reveal-state', 'enter')
          } else {
            el.setAttribute('data-reveal-state', 'pending')
            textTargets.push(el)
          }
          continue
        }

        if (PHOTO_REVEAL_KINDS.has(kind)) {
          const visiblePx = Math.max(0, Math.min(rect.bottom, viewportH) - Math.max(rect.top, 0))
          const ratio = rect.height > 0 ? visiblePx / rect.height : 0
          if (ratio >= 0.45) {
            el.setAttribute('data-reveal-state', 'enter')
          } else {
            el.setAttribute('data-reveal-state', 'pending')
            photoTargets.push(el)
          }
          continue
        }

        // Standard text lines, headings, cards, FAQ rows
        if (rect.top < readingCutoff) {
          el.setAttribute('data-reveal-state', 'enter')
        } else {
          el.setAttribute('data-reveal-state', 'pending')
          textTargets.push(el)
        }
      }

      if ('IntersectionObserver' in window) {
        if (textTargets.length > 0) {
          textObserver = new IntersectionObserver(
            (entries) => {
              for (const entry of entries) {
                if (entry.isIntersecting) {
                  entry.target.setAttribute('data-reveal-state', 'enter')
                  textObserver?.unobserve(entry.target)
                }
              }
            },
            { threshold: 0.05, rootMargin: '0px 0px -14% 0px' },
          )
          for (const el of textTargets) textObserver.observe(el)
        }

        if (photoTargets.length > 0) {
          photoObserver = new IntersectionObserver(
            (entries) => {
              for (const entry of entries) {
                if (entry.isIntersecting && entry.intersectionRatio >= 0.45) {
                  entry.target.setAttribute('data-reveal-state', 'enter')
                  photoObserver?.unobserve(entry.target)
                }
              }
            },
            { threshold: [0.45, 0.55, 0.7] },
          )
          for (const el of photoTargets) photoObserver.observe(el)
        }
      } else {
        for (const el of [...textTargets, ...photoTargets]) {
          el.setAttribute('data-reveal-state', 'enter')
        }
      }
    })

    return () => {
      window.cancelAnimationFrame(rafId)
      textObserver?.disconnect()
      photoObserver?.disconnect()
    }
  }, [])
}
