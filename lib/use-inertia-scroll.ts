'use client'

import { useEffect } from 'react'

/**
 * Balanced, responsive inertia smooth scroll + unhurried navbar anchor glide.
 * - Manual wheel inertia (~0.165 base ease, frame-rate independent): lively & fluid.
 * - Clicking in-page #anchor links triggers a calm, eased glide (900ms–1350ms
 *   based on distance) instead of an abrupt snap, immediately yielding control
 *   if the user scrolls manually with wheel, touch, or keyboard.
 * - Wheel inertia activates only on fine-pointer desktop viewports; anchor glide
 *   also works smoothly on touch/mobile. Both disable under prefers-reduced-motion.
 */
export function useInertiaScroll(headerOffset = 84) {
  useEffect(() => {
    if (typeof window === 'undefined') return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (reducedMotion.matches) return

    const coarsePointer = window.matchMedia('(pointer: coarse)')
    const enableWheelInertia = !coarsePointer.matches
    const docEl = document.documentElement
    docEl.setAttribute('data-inertia-scroll', 'true')

    let currentY = window.scrollY
    let targetY = window.scrollY
    let rafId = 0
    let lastTime = 0
    const baseEase = 0.165

    // Dedicated smooth anchor glide state
    let glideActive = false
    let glideStartY = 0
    let glideTargetY = 0
    let glideStartTime = 0
    let glideDuration = 1050

    const getMaxScroll = () =>
      Math.max(0, document.documentElement.scrollHeight - window.innerHeight)

    const clampTarget = (y: number) => Math.min(getMaxScroll(), Math.max(0, y))

    // Smooth quintic ease-in-out for calm, editorial anchor transitions
    const easeInOutQuint = (t: number) =>
      t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2

    const cancelGlide = () => {
      glideActive = false
    }

    const tick = (now: number) => {
      if (glideActive) {
        const elapsed = now - glideStartTime
        const t = Math.min(1, Math.max(0, elapsed / glideDuration))
        const eased = easeInOutQuint(t)
        currentY = glideStartY + (glideTargetY - glideStartY) * eased
        targetY = currentY
        window.scrollTo(0, currentY)

        if (t >= 1) {
          glideActive = false
          currentY = glideTargetY
          targetY = glideTargetY
          window.scrollTo(0, Math.round(currentY))
          rafId = 0
          lastTime = 0
          return
        }

        rafId = window.requestAnimationFrame(tick)
        return
      }

      const dt = lastTime ? Math.min(48, Math.max(4, now - lastTime)) : 16.667
      lastTime = now

      const diff = targetY - currentY
      if (Math.abs(diff) < 0.6) {
        currentY = targetY
        window.scrollTo(0, Math.round(currentY))
        rafId = 0
        lastTime = 0
        return
      }

      const factor = 1 - Math.pow(1 - baseEase, dt / 16.667)
      currentY += diff * factor
      window.scrollTo(0, currentY)
      rafId = window.requestAnimationFrame(tick)
    }

    const startLoop = () => {
      if (!rafId) {
        lastTime = 0
        rafId = window.requestAnimationFrame(tick)
      }
    }

    const isInsideScrollableChild = (node: EventTarget | null, deltaY: number) => {
      let el = node instanceof HTMLElement ? node : null
      while (el && el !== document.body && el !== docEl) {
        const style = window.getComputedStyle(el)
        const overflowY = style.overflowY
        if ((overflowY === 'auto' || overflowY === 'scroll') && el.scrollHeight > el.clientHeight) {
          const atTop = el.scrollTop <= 0 && deltaY < 0
          const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1 && deltaY > 0
          if (!atTop && !atBottom) return true
        }
        el = el.parentElement
      }
      return false
    }

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || e.defaultPrevented) return
      if (isInsideScrollableChild(e.target, e.deltaY)) return

      cancelGlide()

      if (!enableWheelInertia) {
        if (rafId) {
          window.cancelAnimationFrame(rafId)
          rafId = 0
        }
        return
      }

      e.preventDefault()

      let delta = e.deltaY
      if (e.deltaMode === 1) delta *= 36
      else if (e.deltaMode === 2) delta *= window.innerHeight * 0.85

      if (!rafId) {
        currentY = window.scrollY
        targetY = window.scrollY
      }

      targetY = clampTarget(targetY + delta)
      startLoop()
    }

    const onTouchStart = () => {
      if (glideActive) {
        cancelGlide()
        if (rafId) {
          window.cancelAnimationFrame(rafId)
          rafId = 0
        }
      }
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        glideActive &&
        ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(e.key)
      ) {
        cancelGlide()
        if (rafId) {
          window.cancelAnimationFrame(rafId)
          rafId = 0
        }
      }
    }

    const onNativeScroll = () => {
      if (!rafId) {
        currentY = window.scrollY
        targetY = window.scrollY
      }
    }

    const onResize = () => {
      targetY = clampTarget(targetY)
      if (!rafId) {
        currentY = window.scrollY
      }
    }

    const onAnchorClick = (e: MouseEvent) => {
      const link = (e.target instanceof Element ? e.target.closest('a[href^="#"]') : null) as
        | HTMLAnchorElement
        | null
      if (!link) return
      const href = link.getAttribute('href')
      if (!href || href === '#') return

      const targetEl = document.querySelector(href)
      if (!targetEl) return

      e.preventDefault()
      const startY = window.scrollY
      const rect = targetEl.getBoundingClientRect()
      const destY = clampTarget(startY + rect.top - headerOffset)
      const distance = Math.abs(destY - startY)

      if (distance < 4) return

      glideStartY = startY
      glideTargetY = destY
      glideStartTime = performance.now()
      // Calm, unhurried glide: ~950ms for nearby sections up to ~1350ms for deep jumps
      glideDuration = Math.min(1350, Math.max(920, 780 + distance * 0.18))
      glideActive = true
      currentY = startY
      targetY = destY
      startLoop()
      window.history.replaceState(null, '', href)
    }

    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('keydown', onKeyDown, { passive: true })
    window.addEventListener('scroll', onNativeScroll, { passive: true })
    window.addEventListener('resize', onResize, { passive: true })
    document.addEventListener('click', onAnchorClick)

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      docEl.removeAttribute('data-inertia-scroll')
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('scroll', onNativeScroll)
      window.removeEventListener('resize', onResize)
      document.removeEventListener('click', onAnchorClick)
    }
  }, [headerOffset])
}
