'use client'

import { type CSSProperties, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import {
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  FileText,
  Lock,
  Plus,
  ShieldCheck,
  Star,
  UserRound,
} from 'lucide-react'
import { LANDING_COPY, type LandingLang } from '@/lib/landing-copy'
import { useInertiaScroll } from '@/lib/use-inertia-scroll'
import { useWelcomeReveal } from '@/lib/use-welcome-reveal'
import {
  useDarkMode,
  SanctuaryBrand,
  SmoothFaqBody,
  ThemeToggle,
  WhatsAppHelpFab,
} from '@/components/ui/sanctuary'

type PublicStatus = {
  isOpen: boolean
  demoPortalEnabled: boolean
  servingNumber: string | null
  waitingCount: number
  totalToday: number
}

const wDelay = (ms: number) => ({ '--w-delay': `${ms}ms` }) as CSSProperties

/**
 * Interactive dual-layer per-letter wave for nav links, buttons, and CTAs.
 * Supports optional sequential per-letter navbar entrance via `navOffset`.
 */
function WaveText({
  text,
  switchKey = 0,
  navOffset,
  className = '',
}: {
  text: string
  switchKey?: number
  navOffset?: number
  className?: string
}) {
  const chars = Array.from(text)
  const useNavWave = navOffset !== undefined && switchKey === 0
  return (
    <span
      key={switchKey}
      className={`inline-flex items-baseline ${
        switchKey > 0 ? 'landing-wave-switching' : ''
      } ${className}`}
    >
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="landing-wave">
        {chars.map((char, idx) => {
          const displayChar = char === ' ' ? '\u00A0' : char
          return (
            <span
              key={`${idx}-${char}`}
              className="landing-wave-char"
              style={
                {
                  '--char-i': Math.min(idx, 16),
                  ...(useNavWave ? { '--nav-i': navOffset + idx } : {}),
                } as CSSProperties
              }
            >
              <span className={`landing-wave-top ${useNavWave ? 'welcome-nav-char' : ''}`}>
                {displayChar}
              </span>
              <span className="landing-wave-bottom">{displayChar}</span>
            </span>
          )
        })}
      </span>
    </span>
  )
}

/**
 * Per-letter animated brand wordmark for the Landing Header (identical visual
 * typography to SanctuaryBrand: no left dot, italic Salsa + Dusty Rose Dental).
 */
function LandingHeaderBrand({ atTop }: { atTop: boolean }) {
  const firstWord = Array.from('Salsa')
  const secondWord = Array.from('Dental')
  return (
    <Link
      href="/"
      className="inline-flex items-center group cursor-pointer text-left shrink-0 min-w-0"
      aria-label="Salsa Dental"
    >
      <span
        aria-hidden="true"
        className="font-editorial italic text-[19px] sm:text-2xl lg:text-[28px] font-medium tracking-[-0.015em] whitespace-nowrap inline-flex items-baseline"
      >
        {firstWord.map((ch, idx) => (
          <span key={`b1-${idx}`} className="inline-block overflow-hidden py-[0.08em] -my-[0.08em]">
            <span
              className={`welcome-nav-char ${atTop ? 'text-[#FAF7F5]' : ''}`}
              style={{ '--nav-i': idx } as CSSProperties}
            >
              {ch}
            </span>
          </span>
        ))}
        <span className="inline-block">&nbsp;</span>
        <span
          className={`not-italic font-normal inline-flex items-baseline ${
            atTop ? 'text-[#F0BABA]' : 'text-[#8B4F4F] dark:text-[#E5A6A6]'
          }`}
        >
          {secondWord.map((ch, idx) => (
            <span key={`b2-${idx}`} className="inline-block overflow-hidden py-[0.08em] -my-[0.08em]">
              <span
                className="welcome-nav-char"
                style={{ '--nav-i': firstWord.length + 1 + idx } as CSSProperties}
              >
                {ch}
              </span>
            </span>
          ))}
        </span>
      </span>
    </Link>
  )
}

/**
 * Per-letter wave for headings, eyebrows, and titles when switching ID <-> EN.
 * Renders plain text on initial load (switchKey === 0) for zero initial DOM overhead.
 */
function LangWaveChars({
  text,
  switchKey,
}: {
  text: string
  switchKey: number
}) {
  if (switchKey === 0) return <>{text}</>
  const words = text.split(' ')
  let charIndex = 0
  return (
    <span key={switchKey} className="inline">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((word, wIdx) => (
          <span key={`${wIdx}-${word}`} className="inline-block whitespace-nowrap">
            {Array.from(word).map((ch, cIdx) => {
              const i = Math.min(charIndex++, 20)
              return (
                <span key={`${cIdx}-${ch}`} className="landing-lang-char-wrap">
                  <span
                    className="landing-lang-char"
                    style={{ '--char-i': i } as CSSProperties}
                  >
                    {ch}
                  </span>
                </span>
              )
            })}
            {wIdx < words.length - 1 ? '\u00A0' : ''}
          </span>
        ))}
      </span>
    </span>
  )
}

/**
 * Per-word wave for longer subtitles, descriptions, testimonials, and Q&A answers
 * when switching ID <-> EN — keeps DOM node count lean and animations silky at 60fps.
 */
function LangWaveWords({
  text,
  switchKey,
}: {
  text: string
  switchKey: number
}) {
  if (switchKey === 0) return <>{text}</>
  const words = text.split(' ')
  return (
    <span key={switchKey} className="inline">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((word, idx) => (
          <span key={`${idx}-${word}`}>
            <span className="landing-lang-word-wrap">
              <span
                className="landing-lang-word"
                style={{ '--word-i': Math.min(idx, 18) } as CSSProperties}
              >
                {word}
              </span>
            </span>
            {idx < words.length - 1 ? ' ' : ''}
          </span>
        ))}
      </span>
    </span>
  )
}

export default function Home() {
  const router = useRouter()
  const { darkMode, theme } = useDarkMode()
  const [lang, setLang] = useState<LandingLang>('id')
  const [langEpoch, setLangEpoch] = useState(0)
  const [atTop, setAtTop] = useState(true)
  const [openFaqNum, setOpenFaqNum] = useState<string | null>('01')
  const [selectedTooth, setSelectedTooth] = useState<string>('11')
  const [activeServiceNum, setActiveServiceNum] = useState<string | null>(null)
  const [waOpen, setWaOpen] = useState(false)
  const [status, setStatus] = useState<PublicStatus>({
    isOpen: true,
    demoPortalEnabled: false,
    servingNumber: null,
    waitingCount: 0,
    totalToday: 0,
  })
  const [statusLoaded, setStatusLoaded] = useState(false)

  // Smooth inertia scroll (baseEase = 0.23) + calm quintic navbar anchor glide
  useInertiaScroll(84)

  // Per-element reading-zone scroll reveal (-14% bottom margin) & 65%+ photo zoom-out
  useWelcomeReveal()

  // Scroll-driven "Biang Lala" (Ferris-wheel) state for #keunggulan
  const whySectionRef = useRef<HTMLElement | null>(null)
  const card1Ref = useRef<HTMLDivElement | null>(null)
  const card2Ref = useRef<HTMLDivElement | null>(null)
  const card3Ref = useRef<HTMLDivElement | null>(null)
  const [whyDrift, setWhyDrift] = useState(0)
  const [cardCovers, setCardCovers] = useState<[number, number]>([0, 0])

  const copy = LANDING_COPY[lang]

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('salsa_landing_lang')
      if (saved === 'id' || saved === 'en') {
        setLang(saved)
      }
    } catch {
      // Ignore storage errors in private browsing modes.
    }
  }, [])

  const handleLangChange = (nextLang: LandingLang) => {
    if (nextLang === lang) return
    setLang(nextLang)
    setLangEpoch((prev) => prev + 1)
    try {
      window.localStorage.setItem('salsa_landing_lang', nextLang)
    } catch {
      // Ignore storage errors.
    }
  }

  useEffect(() => {
    let active = true

    const loadStatus = async () => {
      try {
        const res = await fetch('/api/queue/public', { cache: 'no-store' })
        if (!res.ok) return
        const data = await res.json()
        if (active && data.success) {
          setStatus({
            isOpen: data.isOpen !== false,
            demoPortalEnabled: data.demoPortalEnabled === true,
            servingNumber: data.servingNumber,
            waitingCount: data.waitingCount || 0,
            totalToday: data.totalToday || 0,
          })
        }
      } catch {
        // Keep the last known status; the landing page stays usable offline.
      } finally {
        if (active) setStatusLoaded(true)
      }
    }

    loadStatus()
    const interval = setInterval(loadStatus, 15000)
    return () => {
      active = false
      clearInterval(interval)
    }
  }, [])

  // Track top-of-page transparency + Ferris-wheel ("Biang Lala") progression for #keunggulan
  useEffect(() => {
    if (typeof window === 'undefined') return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

    let frameId = 0
    const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

    const updateMotion = () => {
      frameId = 0
      setAtTop(window.scrollY < 32)

      if (reducedMotion.matches) {
        setWhyDrift(0)
        setCardCovers([0, 0])
        return
      }

      const section = whySectionRef.current
      if (!section) return

      const viewportW = window.innerWidth || 1024
      const viewportH = window.innerHeight || 800
      const rect = section.getBoundingClientRect()
      const progress = clamp01((viewportH - rect.top) / (rect.height + viewportH))
      setWhyDrift(Math.round((progress - 0.5) * 76))

      if (viewportW < 768) {
        setCardCovers([0, 0])
        return
      }

      const r1 = card1Ref.current?.getBoundingClientRect()
      const r2 = card2Ref.current?.getBoundingClientRect()
      const r3 = card3Ref.current?.getBoundingClientRect()

      let c1 = 0
      let c2 = 0

      if (r1 && r2) {
        const span = Math.max(240, viewportH * 0.65)
        c1 = clamp01((r1.top + span - r2.top) / span)
      }
      if (r2 && r3) {
        const span = Math.max(240, viewportH * 0.65)
        c2 = clamp01((r2.top + span - r3.top) / span)
      }

      setCardCovers([Number(c1.toFixed(3)), Number(c2.toFixed(3))])
    }

    const onScroll = () => {
      if (!frameId) {
        frameId = window.requestAnimationFrame(updateMotion)
      }
    }

    updateMotion()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      if (frameId) window.cancelAnimationFrame(frameId)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  const isActivelyServing = status.isOpen && Boolean(status.servingNumber)
  const activeTooth =
    copy.why.teeth.find((t) => t.code === selectedTooth) ?? copy.why.teeth[3]

  // Compute cumulative per-letter offsets across the navbar (left -> right)
  let navCursor = 13
  const navItemsWithOffset = copy.nav.map((item) => {
    const start = navCursor
    navCursor += item.label.length + 1
    return { ...item, offset: start }
  })
  const langOffset = navCursor
  const portalOffset = langOffset + 5
  const themeDelayMs = (portalOffset + 12) * 16
  const adminOffset = portalOffset + 14

  const containerClass = 'max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-12'

  return (
    <div
      lang={lang}
      className={`min-h-[100dvh] w-full max-w-full ${theme.bg} ${theme.text} font-sans-clean relative overflow-x-clip transition-colors duration-200 selection:bg-[#D08080]/25 flex flex-col`}
    >
      <a
        href="#konten-utama"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-xl focus:bg-[#8B4F4F] focus:px-4 focus:py-2 focus:text-xs focus:font-medium focus:text-white dark:focus:bg-[#E5A6A6] dark:focus:text-[#120E0F]"
      >
        {copy.skipLink}
      </a>

      {/* ================================================================
          FIXED EDITORIAL HEADER — Per-Letter Left-to-Right Welcome Sequence
      ================================================================ */}
      <header
        className={`fixed top-0 inset-x-0 z-40 w-full pt-[env(safe-area-inset-top,0px)] transition-[background-color,border-color,backdrop-filter] duration-300 ${
          atTop
            ? 'landing-hero-header-top bg-transparent border-b border-transparent'
            : darkMode
              ? 'bg-[#120E0F]/90 backdrop-blur-md border-b border-[#F6EFEA]/[0.07]'
              : 'bg-[#FAF7F5]/90 backdrop-blur-md border-b border-[#221A1B]/[0.07]'
        }`}
      >
        <div className={`${containerClass} py-2.5 sm:py-4 flex items-center justify-between gap-2 sm:gap-4 min-w-0`}>
          <div className="min-w-0 shrink">
            <LandingHeaderBrand atTop={atTop} />
          </div>

          <nav
            aria-label={copy.navAria}
            className="hidden lg:flex items-center gap-7 xl:gap-9 text-xs font-medium"
          >
            {navItemsWithOffset.map((nav) => (
              <a
                key={nav.href}
                href={nav.href}
                className={`landing-wave-trigger py-1 transition-colors ${
                  atTop
                    ? 'text-[#EFE4E5] hover:text-[#F0BABA]'
                    : `${theme.textMuted} hover:text-[#8B4F4F] dark:hover:text-[#E5A6A6]`
                }`}
              >
                <WaveText text={nav.label} switchKey={langEpoch} navOffset={nav.offset} />
              </a>
            ))}
          </nav>

          <div className="flex items-center justify-end gap-1.5 min-[390px]:gap-2 sm:gap-2.5 shrink-0">
            {/* Compact ID / EN Switcher */}
            <div
              role="group"
              aria-label={copy.langAria}
              className={`inline-flex items-center rounded-full border p-0.5 text-[11px] font-medium shrink-0 transition-colors ${
                atTop
                  ? 'bg-[#140D0E]/35 border-[#FAF7F5]/25 text-[#FAF7F5]'
                  : theme.pillSurface
              }`}
            >
              <button
                type="button"
                onClick={() => handleLangChange('id')}
                aria-pressed={lang === 'id'}
                className={`min-h-8 min-w-7 sm:min-w-8 px-1.5 sm:px-2 rounded-full transition-colors cursor-pointer ${
                  lang === 'id'
                    ? atTop
                      ? 'bg-[#E5A6A6] text-[#140D0E] font-semibold'
                      : darkMode
                        ? 'bg-[#E5A6A6] text-[#120E0F] font-semibold'
                        : 'bg-[#8B4F4F] text-[#FAF7F5] font-semibold'
                    : atTop
                      ? 'text-[#EFE4E5] hover:text-[#F0BABA]'
                      : `${theme.textMuted} hover:text-[#8B4F4F] dark:hover:text-[#E5A6A6]`
                }`}
              >
                <WaveText text="ID" navOffset={langOffset} />
              </button>
              <button
                type="button"
                onClick={() => handleLangChange('en')}
                aria-pressed={lang === 'en'}
                className={`min-h-8 min-w-7 sm:min-w-8 px-1.5 sm:px-2 rounded-full transition-colors cursor-pointer ${
                  lang === 'en'
                    ? atTop
                      ? 'bg-[#E5A6A6] text-[#140D0E] font-semibold'
                      : darkMode
                        ? 'bg-[#E5A6A6] text-[#120E0F] font-semibold'
                        : 'bg-[#8B4F4F] text-[#FAF7F5] font-semibold'
                    : atTop
                      ? 'text-[#EFE4E5] hover:text-[#F0BABA]'
                      : `${theme.textMuted} hover:text-[#8B4F4F] dark:hover:text-[#E5A6A6]`
                }`}
              >
                <WaveText text="EN" navOffset={langOffset + 2} />
              </button>
            </div>

            <Link
              href="/pasien"
              aria-label={copy.header.patientPortal}
              className={`group inline-flex min-h-10 min-w-10 min-[400px]:min-w-0 items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-full border text-xs font-medium transition-[border-color,background-color,color,transform] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] motion-reduce:active:scale-100 cursor-pointer shrink-0 whitespace-nowrap ${
                atTop
                  ? 'bg-[#140D0E]/35 border-[#FAF7F5]/25 text-[#FAF7F5] hover:border-[#F0BABA]'
                  : `${theme.pillSurface} hover:border-[#8B4F4F] dark:hover:border-[#E5A6A6]`
              }`}
            >
              <UserRound
                className={`w-3.5 h-3.5 shrink-0 ${atTop ? 'text-[#F0BABA]' : theme.roseAccent}`}
                strokeWidth={1.6}
              />
              <span className="hidden sm:inline">
                <WaveText
                  text={copy.header.patientPortal}
                  switchKey={langEpoch}
                  navOffset={portalOffset}
                />
              </span>
              <span className="hidden min-[400px]:inline sm:hidden">
                <WaveText text={copy.header.patientShort} navOffset={portalOffset} />
              </span>
            </Link>

            <div className="welcome-nav-item landing-theme-slot shrink-0" style={wDelay(themeDelayMs)}>
              <ThemeToggle theme={theme} />
            </div>

            <Link
              href="/admin/login"
              aria-label={copy.header.admin}
              className={`group inline-flex min-h-10 min-w-10 sm:min-w-0 items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-full border text-xs font-medium transition-[border-color,background-color,color,transform] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] motion-reduce:active:scale-100 cursor-pointer shrink-0 whitespace-nowrap ${
                atTop
                  ? 'bg-[#140D0E]/35 border-[#FAF7F5]/25 text-[#FAF7F5] hover:border-[#F0BABA]'
                  : `${theme.pillSurface} hover:border-[#8B4F4F] dark:hover:border-[#E5A6A6]`
              }`}
            >
              <Lock
                className={`w-3.5 h-3.5 shrink-0 ${atTop ? 'text-[#F0BABA]' : theme.roseAccent}`}
                strokeWidth={1.6}
              />
              <span className="hidden sm:inline">
                <WaveText text={copy.header.admin} switchKey={langEpoch} navOffset={adminOffset} />
              </span>
            </Link>
          </div>
        </div>
      </header>

      <main id="konten-utama" className="relative z-10 flex-1 flex flex-col">
        {/* ================================================================
            SECTION 1 — OVERSIZED FULL-BLEED 108svh HERO + 1.0s ZOOM-OUT
        ================================================================ */}
        <section className="relative w-full min-h-[108svh] bg-[#221719] text-[#FAF7F5] flex flex-col justify-between overflow-hidden">
          <div className="absolute inset-0" data-reveal="hero-photo" style={wDelay(0)}>
            <Image
              src="/images/hero-smile.jpg"
              alt={copy.hero.imgAlt}
              fill
              priority
              quality={95}
              sizes="100vw"
              className="object-cover object-[74%_24%] sm:object-center"
            />
          </div>
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#140C0E]/72 via-[#140C0E]/28 to-transparent"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#1A1113]/90 via-[#1A1113]/62 to-[#1A1113]/14 sm:via-[#1A1113]/48 sm:to-transparent"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-[#1A1113]/92 via-[#1A1113]/40 to-transparent"
          />

          <div
            className={`relative z-10 w-full ${containerClass} pt-28 sm:pt-36 lg:pt-40 pb-12 sm:pb-16 flex-1 flex flex-col justify-center`}
          >
            <div className="max-w-3xl space-y-6 sm:space-y-8">
              <div
                data-reveal="hero-rise"
                className="inline-flex flex-wrap items-center gap-2 text-xs font-medium text-[#FAF7F5]"
                style={wDelay(80)}
              >
                <span className="relative flex h-2 w-2 shrink-0">
                  {status.isOpen && (
                    <span
                      style={{ animation: 'pulseBeaconRing 2.4s infinite' }}
                      className="absolute inline-flex h-full w-full rounded-full bg-emerald-400"
                    />
                  )}
                  <span
                    className={`relative inline-flex rounded-full h-2 w-2 ${
                      status.isOpen ? 'bg-emerald-400' : 'bg-[#E5A6A6]'
                    }`}
                  />
                </span>
                <span>
                  <LangWaveChars
                    text={status.isOpen ? copy.hero.open : copy.hero.closed}
                    switchKey={langEpoch}
                  />
                </span>
                <span className="text-[#FAF7F5]/45" aria-hidden="true">·</span>
                <span className="text-[#F0BABA]">drg. Salsabila</span>
              </div>

              <h1 className="text-[38px] sm:text-6xl lg:text-[78px] xl:text-[84px] font-medium leading-[1.08] tracking-[-0.03em] text-balance text-[#FAF7F5]">
                <span className="welcome-line-mask">
                  <span data-reveal="hero-line" style={wDelay(160)}>
                    <LangWaveChars text={copy.hero.line1} switchKey={langEpoch} />
                  </span>
                </span>
                <span className="welcome-line-mask mt-0.5">
                  <span data-reveal="hero-line" style={wDelay(300)}>
                    <LangWaveChars text={copy.hero.line2} switchKey={langEpoch} />
                  </span>
                </span>
                <span className="welcome-line-mask font-editorial italic font-normal text-[#F0BABA] text-[1.12em]">
                  <span data-reveal="hero-line" style={wDelay(440)}>
                    <LangWaveChars text={copy.hero.accentLine1} switchKey={langEpoch} />
                  </span>
                </span>
                <span className="welcome-line-mask font-editorial italic font-normal text-[#F0BABA] text-[1.12em]">
                  <span data-reveal="hero-line" style={wDelay(580)}>
                    <LangWaveChars text={copy.hero.accentLine2} switchKey={langEpoch} />
                  </span>
                </span>
              </h1>

              <div className="sm:pl-14 lg:pl-28 max-w-2xl space-y-6 pt-1">
                <p
                  data-reveal="hero-rise"
                  className="text-sm sm:text-base lg:text-lg leading-relaxed text-pretty text-[#EFE4E5]"
                  style={wDelay(700)}
                >
                  <LangWaveWords text={copy.hero.subtitle} switchKey={langEpoch} />
                </p>

                <div
                  data-reveal="hero-rise"
                  className="flex flex-wrap items-center gap-x-7 gap-y-3 pt-1"
                  style={wDelay(820)}
                >
                  <button
                    type="button"
                    onClick={() => router.push('/patient/login')}
                    className="group inline-flex min-h-11 items-center gap-2 py-1 text-sm sm:text-base font-medium text-[#F0BABA] hover:text-[#FAF7F5] transition-colors duration-200 cursor-pointer select-none"
                  >
                    <span aria-hidden="true" className="font-mono-tech text-xs opacity-70">
                      (
                    </span>
                    <span className="landing-link-underline inline-flex items-center gap-1.5">
                      <WaveText text={copy.hero.primaryCta} switchKey={langEpoch} />
                      <ArrowUpRight className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none" />
                    </span>
                    <span aria-hidden="true" className="font-mono-tech text-xs opacity-70">
                      )
                    </span>
                  </button>

                  <Link
                    href="/pasien"
                    className="group inline-flex min-h-11 items-center gap-2 py-1 text-sm sm:text-base font-medium text-[#FAF7F5]/90 hover:text-[#F0BABA] transition-colors duration-200"
                  >
                    <span aria-hidden="true" className="font-mono-tech text-xs opacity-60">
                      (
                    </span>
                    <span className="landing-link-underline inline-flex items-center gap-1.5">
                      <WaveText text={copy.hero.secondaryCta} switchKey={langEpoch} />
                      <ArrowRight className="w-4 h-4 shrink-0 text-[#F0BABA] transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none" />
                    </span>
                    <span aria-hidden="true" className="font-mono-tech text-xs opacity-60">
                      )
                    </span>
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Integrated Bottom Live Queue Bar */}
          <div
            data-reveal="hero-rise"
            className="relative z-10 w-full border-t border-[#FAF7F5]/14 bg-[#1A1113]/56 backdrop-blur-md"
            style={wDelay(900)}
          >
            <div className={`${containerClass} py-4 grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 items-center`}>
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1.5 text-xs text-[#E5A6A6]">
                  <span
                    className={`h-1.5 w-1.5 rounded-full bg-[#E5A6A6] ${
                      isActivelyServing ? 'animate-pulse' : ''
                    }`}
                  />
                  <span>
                    <LangWaveChars text={copy.hero.serving} switchKey={langEpoch} />
                  </span>
                </span>
                <div className="mt-0.5 font-editorial text-2xl sm:text-3xl leading-none tabular-nums text-[#FAF7F5]">
                  {status.servingNumber || '—'}
                </div>
              </div>

              <div className="min-w-0">
                <span className="block text-xs text-[#D5C3C5]">
                  <LangWaveChars text={copy.hero.waiting} switchKey={langEpoch} />
                </span>
                <div className="mt-0.5 font-editorial text-2xl sm:text-3xl leading-none tabular-nums text-[#FAF7F5]">
                  {String(status.waitingCount).padStart(2, '0')}
                </div>
              </div>

              <div className="min-w-0">
                <span className="block text-xs text-[#D5C3C5]">
                  <LangWaveChars text={copy.hero.totalToday} switchKey={langEpoch} />
                </span>
                <div className="mt-0.5 font-editorial text-2xl sm:text-3xl leading-none tabular-nums text-[#FAF7F5]">
                  {String(status.totalToday).padStart(2, '0')}
                </div>
              </div>

              <div className="min-w-0 sm:text-right">
                <Link
                  href="/patient/login"
                  className="group inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-[#F0BABA]"
                >
                  <WaveText
                    text={statusLoaded ? copy.hero.checkToken : copy.hero.syncing}
                    switchKey={langEpoch}
                  />
                  <ArrowRight className="w-3.5 h-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:group-hover:translate-x-0" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            SECTION 2 — EDITORIAL STATEMENT & CLINIC ROOM (#tentang)
            Reading-zone text reveal (~0.95s) + 65%+ photo zoom-out (1.0s)
        ================================================================ */}
        <section id="tentang" className="scroll-mt-20 w-full py-16 sm:py-24 lg:py-32">
          <div className={`${containerClass} space-y-10 sm:space-y-16 lg:space-y-20`}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-start">
              <div className="lg:col-span-2 lg:pt-2" data-reveal="rise" style={wDelay(0)}>
                <span className={`inline-block text-xs font-medium ${theme.roseLabel}`}>
                  <LangWaveChars text={copy.about.eyebrow} switchKey={langEpoch} />
                </span>
              </div>
              <div className="lg:col-span-10" data-reveal="rise" style={wDelay(140)}>
                <p
                  key={langEpoch}
                  className="text-xl sm:text-4xl lg:text-[46px] xl:text-[50px] font-normal leading-[1.32] sm:leading-[1.26] tracking-[-0.02em] lg:indent-28 text-pretty animate-view-enter"
                >
                  {copy.about.p1}{' '}
                  <span className={`font-editorial italic text-[1.1em] ${theme.roseAccent}`}>
                    {copy.about.p1Accent}
                  </span>{' '}
                  {copy.about.p2}{' '}
                  <span className={`font-editorial italic text-[1.1em] ${theme.roseAccent}`}>
                    {copy.about.p2Accent}
                  </span>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-12 items-end">
              <div className="lg:col-span-5 min-w-0">
                <div
                  data-reveal="photo-bl"
                  style={wDelay(0)}
                  className="relative aspect-[4/3] overflow-hidden rounded-3xl sm:rounded-[2rem] bg-[#EAE3DF] dark:bg-[#22181B] outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10"
                >
                  <Image
                    src="/images/clinic-sanctuary.jpg"
                    alt={copy.about.imgAlt}
                    fill
                    quality={95}
                    sizes="(max-width: 1024px) 100vw, 42vw"
                    className="object-cover"
                  />
                </div>
              </div>

              <div
                className="lg:col-span-5 lg:col-start-7 space-y-5 min-w-0"
                data-reveal="rise"
                style={wDelay(120)}
              >
                <div className={`inline-flex items-center gap-2 text-xs font-medium ${theme.roseLabel}`}>
                  <ShieldCheck className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                  <span>
                    <LangWaveChars text={copy.about.badge} switchKey={langEpoch} />
                  </span>
                </div>
                <p className={`text-sm sm:text-base leading-relaxed text-pretty ${theme.textMuted}`}>
                  <LangWaveWords text={copy.about.body} switchKey={langEpoch} />
                </p>
                <div className={`pt-4 border-t ${theme.hairline} flex flex-wrap items-center gap-5 sm:gap-6 text-xs`}>
                  <Link
                    href="/pasien"
                    className={`group inline-flex min-h-11 items-center gap-2 font-medium ${theme.roseAccent}`}
                  >
                    <WaveText text={copy.about.linkPortal} switchKey={langEpoch} />
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:group-hover:translate-x-0" />
                  </Link>
                  <Link
                    href="/patient/login"
                    className={`group inline-flex min-h-11 items-center font-medium ${theme.textMuted} hover:text-[#8B4F4F] dark:hover:text-[#E5A6A6]`}
                  >
                    <WaveText text={copy.about.linkQueue} switchKey={langEpoch} />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            SECTION 3 — SERVICES (#layanan) — 2-STAGE CHOREOGRAPHY
            Stage 1 (850ms): Curtain sweeps bottom->top + visual shrinks diagonally top-left
            Stage 2 (+780ms delay, 950ms): Enlarged "Pantau Antrean" + aligned "( + )"
            & description glide in smoothly.
        ================================================================ */}
        <section
          id="layanan"
          className={`scroll-mt-20 w-full py-16 sm:py-24 lg:py-32 ${
            darkMode
              ? 'bg-[linear-gradient(180deg,#120E0F_0%,#191315_8%,#191315_92%,#120E0F_100%)]'
              : 'bg-[linear-gradient(180deg,#FAF7F5_0%,#EFECE9_8%,#EFECE9_92%,#FAF7F5_100%)]'
          }`}
        >
          <div className={`${containerClass} space-y-10 sm:space-y-14 lg:space-y-16`}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
              <div className="lg:col-span-3 lg:pt-2" data-reveal="rise" style={wDelay(0)}>
                <span className={`block text-xs font-medium ${theme.roseLabel}`}>
                  <LangWaveChars text={copy.services.eyebrow} switchKey={langEpoch} />
                </span>
              </div>
              <div className="lg:col-span-9 space-y-3 sm:space-y-4">
                <h2 className="text-3xl sm:text-5xl lg:text-[56px] font-medium leading-[1.16] tracking-[-0.025em] text-balance">
                  <span className="welcome-line-mask">
                    <span data-reveal="line" style={wDelay(0)}>
                      <LangWaveChars text={copy.services.titleLine1} switchKey={langEpoch} />
                    </span>
                  </span>
                  <span className="welcome-line-mask">
                    <span data-reveal="line" style={wDelay(160)}>
                      <LangWaveChars text={copy.services.titlePrefix} switchKey={langEpoch} />{' '}
                      <span className={`font-editorial italic font-normal text-[1.12em] ${theme.roseAccent}`}>
                        <LangWaveChars text={copy.services.titleAccent} switchKey={langEpoch} />
                      </span>
                    </span>
                  </span>
                </h2>
                <p
                  data-reveal="rise"
                  className={`max-w-xl text-sm leading-relaxed text-pretty ${theme.textMuted}`}
                  style={wDelay(120)}
                >
                  <LangWaveWords text={copy.services.subtitle} switchKey={langEpoch} />
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 lg:gap-6">
              {copy.services.items.map((item, idx) => {
                const isSelected = activeServiceNum === item.num
                return (
                  <article
                    key={item.num}
                    data-reveal="rise"
                    data-active={isSelected ? 'true' : undefined}
                    style={wDelay((idx % 3) * 140)}
                    onClick={() => setActiveServiceNum(isSelected ? null : item.num)}
                    role="button"
                    tabIndex={0}
                    aria-expanded={isSelected}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setActiveServiceNum(isSelected ? null : item.num)
                      }
                    }}
                    className={`svc-card group relative overflow-hidden rounded-3xl min-h-[272px] sm:min-h-[312px] lg:min-h-[328px] p-5 sm:p-7 flex flex-col justify-between cursor-pointer select-none border transition-[border-color] duration-[1200ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${item.gridSlot} ${
                      darkMode
                        ? 'bg-[#1B1417] border-[#F6EFEA]/[0.09] text-[#F6EFEA] hover:border-[#E5A6A6]/55'
                        : 'bg-[#FFFDFC] border-[#221A1B]/[0.07] text-[#221A1B] hover:border-[#221A1B] shadow-[0_14px_32px_-24px_rgba(34,26,27,0.16)]'
                    }`}
                  >
                    {/* STAGE 1 (850ms): GPU Bottom-to-Top Curtain Wipe */}
                    <div
                      aria-hidden="true"
                      className={`svc-stage1 pointer-events-none absolute inset-0 z-0 bg-[#221A1B] dark:bg-[#8B4F4F] will-change-transform transition-transform motion-reduce:transition-none ${
                        isSelected
                          ? 'translate-y-0'
                          : 'translate-y-full group-hover:translate-y-0 group-focus-within:translate-y-0'
                      }`}
                    />

                    {/* Top Row: STAGE 1 Illustration Diagonal Top-Left + STAGE 2 Enlarged Action & ( + ) */}
                    <div className="relative z-10 flex items-start justify-between gap-3">
                      <div
                        className={`svc-stage1 w-24 h-18 sm:w-32 sm:h-24 rounded-2xl overflow-hidden shrink-0 origin-top-left will-change-transform transition-[transform,opacity] motion-reduce:transition-none ${
                          isSelected
                            ? 'scale-[0.4] -translate-x-5 -translate-y-5 opacity-0'
                            : 'scale-100 translate-x-0 translate-y-0 opacity-100 group-hover:scale-[0.4] group-hover:-translate-x-5 group-hover:-translate-y-5 group-hover:opacity-0 group-focus-within:scale-[0.4] group-focus-within:-translate-x-5 group-focus-within:-translate-y-5 group-focus-within:opacity-0'
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.image}
                          alt={item.imageAlt}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </div>

                      <div className="flex items-center gap-2 pt-1 shrink-0">
                        <span
                          aria-hidden="true"
                          className={`svc-stage1 inline-flex items-center font-mono-tech text-sm sm:text-[15px] leading-none transition-colors ${
                            isSelected
                              ? 'text-[#F0BABA] dark:text-[#FFFDFC]'
                              : `${theme.textSubtle} group-hover:text-[#F0BABA] dark:group-hover:text-[#FFFDFC]`
                          }`}
                        >
                          ( + )
                        </span>
                        <Link
                          href="/patient/login"
                          onClick={(e) => e.stopPropagation()}
                          className={`svc-worm inline-flex min-h-9 items-center gap-1.5 text-sm sm:text-[15px] font-medium tracking-[-0.01em] whitespace-nowrap text-[#F0BABA] dark:text-[#FFFDFC] hover:text-[#FAF7F5] motion-reduce:transition-none ${
                            isSelected
                              ? 'pointer-events-auto'
                              : 'pointer-events-none group-hover:pointer-events-auto group-focus-within:pointer-events-auto'
                          }`}
                        >
                          <span>{copy.services.actionLabel}</span>
                          <ArrowUpRight className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                        </Link>
                      </div>
                    </div>

                    {/* Bottom Content: Title & Description BOTH run in Stage 1 (750ms) */}
                    <div className="relative z-10 mt-auto pt-4">
                      <div
                        className={`svc-stage1 will-change-transform transition-[transform,color] motion-reduce:transition-none ${
                          isSelected
                            ? '-translate-y-14 sm:-translate-y-16 text-[#FAF7F5]'
                            : 'translate-y-0 group-hover:-translate-y-14 sm:group-hover:-translate-y-16 group-hover:text-[#FAF7F5] group-focus-within:-translate-y-14 sm:group-focus-within:-translate-y-16 group-focus-within:text-[#FAF7F5]'
                        }`}
                      >
                        <span
                          className={`svc-stage1 block font-mono-tech text-xs font-medium tabular-nums transition-colors ${
                            isSelected
                              ? 'text-[#F0BABA] dark:text-[#FDECEB]'
                              : `${theme.roseLabel} group-hover:text-[#F0BABA] dark:group-hover:text-[#FDECEB]`
                          }`}
                        >
                          {item.num}
                        </span>
                        <h3 className="mt-1 text-lg sm:text-2xl font-medium leading-[1.22] tracking-tight">
                          {item.lead}{' '}
                          <span
                            className={`svc-stage1 font-editorial italic font-normal text-[1.12em] transition-colors ${
                              isSelected
                                ? 'text-[#F0BABA] dark:text-[#FFFDFC]'
                                : `${theme.roseAccent} group-hover:text-[#F0BABA] dark:group-hover:text-[#FFFDFC]`
                            }`}
                          >
                            {item.accent}
                          </span>
                        </h3>
                      </div>

                      <p
                        className={`svc-stage1 absolute inset-x-0 bottom-0 text-xs sm:text-sm leading-relaxed text-pretty text-[#EFE4E5] dark:text-[#FDECEB] line-clamp-2 will-change-transform transition-[opacity,transform] motion-reduce:transition-none ${
                          isSelected
                            ? 'opacity-100 translate-y-0'
                            : 'opacity-0 translate-y-4 pointer-events-none group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0'
                        }`}
                      >
                        {item.desc}
                      </p>
                    </div>
                  </article>
                )
              })}
            </div>
          </div>
        </section>

        {/* ================================================================
            SECTION 4 — WHY US (#keunggulan) — RESPONSIVE "BIANG LALA" STACK
        ================================================================ */}
        <section
          ref={whySectionRef}
          id="keunggulan"
          className="scroll-mt-20 w-full py-16 sm:py-24 lg:py-32"
        >
          <div className={`${containerClass} space-y-10 sm:space-y-14 lg:space-y-16`}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
              <div className="lg:col-span-3 lg:pt-2" data-reveal="rise" style={wDelay(0)}>
                <span className={`block text-xs font-medium ${theme.roseLabel}`}>
                  <LangWaveChars text={copy.why.eyebrow} switchKey={langEpoch} />
                </span>
              </div>
              <div className="lg:col-span-9 space-y-3 sm:space-y-4">
                <h2 className="text-3xl sm:text-5xl lg:text-[56px] font-medium leading-[1.18] tracking-[-0.025em] text-balance">
                  <span className="welcome-line-mask">
                    <span
                      data-reveal="line"
                      className={`font-editorial italic font-normal text-[1.12em] ${theme.roseAccent}`}
                      style={wDelay(0)}
                    >
                      <LangWaveChars text={copy.why.titleAccent} switchKey={langEpoch} />
                    </span>
                  </span>
                  <span className="welcome-line-mask">
                    <span data-reveal="line" style={wDelay(160)}>
                      <LangWaveChars text={copy.why.titleLine2} switchKey={langEpoch} />
                    </span>
                  </span>
                </h2>
                <p
                  data-reveal="rise"
                  className={`max-w-xl text-sm leading-relaxed text-pretty ${theme.textMuted}`}
                  style={wDelay(120)}
                >
                  <LangWaveWords text={copy.why.subtitle} switchKey={langEpoch} />
                </p>
              </div>
            </div>

            <div className="space-y-5 sm:space-y-8 md:space-y-14 pb-4">
              {/* Ferris-Wheel Card (01) */}
              <div ref={card1Ref} className="md:sticky md:top-24 z-10" data-reveal="rise" style={wDelay(0)}>
                <div
                  style={{
                    transform:
                      cardCovers[0] > 0
                        ? `translate3d(0, ${Math.round(cardCovers[0] * 14)}px, 0) scale(${(
                            1 -
                            cardCovers[0] * 0.045
                          ).toFixed(4)})`
                        : undefined,
                    opacity: cardCovers[0] > 0 ? Number((1 - cardCovers[0] * 0.22).toFixed(3)) : 1,
                  }}
                  className={`relative overflow-hidden rounded-3xl sm:rounded-[2rem] p-5 sm:p-9 lg:p-12 border origin-top will-change-transform motion-reduce:transform-none motion-reduce:opacity-100 ${
                    darkMode
                      ? 'bg-[#191416] border-[#F6EFEA]/[0.09] shadow-[0_28px_60px_-28px_rgba(0,0,0,0.8)]'
                      : 'bg-[#FFFDFC] border-[#221A1B]/[0.08] shadow-[0_28px_60px_-30px_rgba(34,26,27,0.16)]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    style={{ transform: `translate3d(${whyDrift}px, 0, 0)` }}
                    className={`pointer-events-none select-none hidden md:block absolute top-2 left-8 text-6xl lg:text-[92px] font-medium tracking-tight whitespace-nowrap motion-reduce:transform-none ${
                      darkMode ? 'text-[#F6EFEA]/[0.045]' : 'text-[#221A1B]/[0.045]'
                    }`}
                  >
                    {copy.why.card1.watermark}
                  </span>

                  <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-end pt-1 sm:pt-8">
                    <div className="lg:col-span-7 flex flex-col justify-between gap-5 sm:gap-8 min-w-0">
                      <div className="space-y-2.5 sm:space-y-3">
                        <span className={`block text-xs font-medium ${theme.roseLabel}`}>
                          <LangWaveChars text={copy.why.card1.tag} switchKey={langEpoch} />
                        </span>
                        <h3 className="text-xl sm:text-3xl lg:text-4xl font-medium tracking-tight">
                          <LangWaveChars text={copy.why.card1.title} switchKey={langEpoch} />
                        </h3>
                        <p className={`max-w-xl text-sm sm:text-base leading-relaxed text-pretty ${theme.textMuted}`}>
                          <LangWaveWords text={copy.why.card1.desc} switchKey={langEpoch} />
                        </p>
                      </div>
                      <span
                        aria-hidden="true"
                        className={`font-editorial text-5xl sm:text-7xl leading-none tabular-nums opacity-20 select-none ${theme.roseAccent}`}
                      >
                        (01)
                      </span>
                    </div>

                    <div className="lg:col-span-5 min-w-0">
                      <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-[#EAE3DF] dark:bg-[#22181B] outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10">
                        <Image
                          src="/images/clinic-sanctuary.jpg"
                          alt={copy.why.card1.imgAlt}
                          fill
                          quality={95}
                          sizes="(max-width: 1024px) 100vw, 40vw"
                          className="object-cover"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Ferris-Wheel Card (02) */}
              <div ref={card2Ref} className="md:sticky md:top-28 z-20" data-reveal="rise" style={wDelay(0)}>
                <div
                  style={{
                    transform:
                      cardCovers[1] > 0
                        ? `translate3d(0, ${Math.round(cardCovers[1] * 14)}px, 0) scale(${(
                            1 -
                            cardCovers[1] * 0.045
                          ).toFixed(4)})`
                        : undefined,
                    opacity: cardCovers[1] > 0 ? Number((1 - cardCovers[1] * 0.22).toFixed(3)) : 1,
                  }}
                  className={`relative overflow-hidden rounded-3xl sm:rounded-[2rem] p-5 sm:p-9 lg:p-12 border origin-top will-change-transform motion-reduce:transform-none motion-reduce:opacity-100 ${
                    darkMode
                      ? 'bg-[#1D1619] border-[#F6EFEA]/[0.1] shadow-[0_28px_60px_-28px_rgba(0,0,0,0.85)]'
                      : 'bg-[#F8F5F3] border-[#221A1B]/[0.09] shadow-[0_28px_60px_-30px_rgba(34,26,27,0.18)]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    style={{ transform: `translate3d(${-whyDrift}px, 0, 0)` }}
                    className={`pointer-events-none select-none hidden md:block absolute top-2 left-8 text-6xl lg:text-[92px] font-medium tracking-tight whitespace-nowrap motion-reduce:transform-none ${
                      darkMode ? 'text-[#F6EFEA]/[0.045]' : 'text-[#221A1B]/[0.045]'
                    }`}
                  >
                    {copy.why.card2.watermark}
                  </span>

                  <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-end pt-1 sm:pt-8">
                    <div className="lg:col-span-6 flex flex-col justify-between gap-5 sm:gap-8 min-w-0">
                      <div className="space-y-2.5 sm:space-y-3">
                        <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${theme.roseLabel}`}>
                          <CalendarClock className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
                          <span>
                            <LangWaveChars text={copy.why.card2.tag} switchKey={langEpoch} />
                          </span>
                        </span>
                        <h3 className="text-xl sm:text-3xl lg:text-4xl font-medium tracking-tight">
                          <LangWaveChars text={copy.why.card2.title} switchKey={langEpoch} />
                        </h3>
                        <p className={`max-w-xl text-sm sm:text-base leading-relaxed text-pretty ${theme.textMuted}`}>
                          <LangWaveWords text={copy.why.card2.desc} switchKey={langEpoch} />
                        </p>
                      </div>
                      <span
                        aria-hidden="true"
                        className={`font-editorial text-5xl sm:text-7xl leading-none tabular-nums opacity-20 select-none ${theme.roseAccent}`}
                      >
                        (02)
                      </span>
                    </div>

                    <div className="lg:col-span-6 min-w-0">
                      <div
                        className={`rounded-2xl p-4 sm:p-6 space-y-4 sm:space-y-5 border ${
                          darkMode
                            ? 'bg-[#140F11] border-[#E5A6A6]/18'
                            : 'bg-[#FFFDFC] border-[#8B4F4F]/16'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className={`font-medium ${theme.roseLabel}`}>
                            <LangWaveChars text={copy.why.card2.tokenLabel} switchKey={langEpoch} />
                          </span>
                          <span className={`tabular-nums ${theme.textMuted}`}>
                            {copy.why.card2.servingShort}:{' '}
                            <strong className={theme.text}>{status.servingNumber || '—'}</strong> ·{' '}
                            {copy.why.card2.waitingShort}:{' '}
                            <strong className={theme.text}>
                              {String(status.waitingCount).padStart(2, '0')}
                            </strong>
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-1.5 sm:gap-2" aria-hidden="true">
                          {['E', '4', 'Z', 'E', 'Q', 'W'].map((ch, idx) => (
                            <span
                              key={`${ch}-${idx}`}
                              className={`inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border font-mono-tech text-xs font-semibold tabular-nums ${
                                darkMode
                                  ? 'border-[#E5A6A6]/22 bg-[#1E1619] text-[#E5A6A6]'
                                  : 'border-[#8B4F4F]/22 bg-[#FAF5F3] text-[#8B4F4F]'
                              }`}
                            >
                              {ch}
                            </span>
                          ))}
                        </div>

                        <Link
                          href="/patient/login"
                          className={`group inline-flex min-h-11 items-center gap-2 rounded-full px-5 py-2.5 text-xs font-medium transition-[background-color,transform] duration-200 active:scale-[0.97] motion-reduce:active:scale-100 ${
                            darkMode
                              ? 'bg-[#E5A6A6] hover:bg-[#ECB8B8] text-[#120E0F]'
                              : 'bg-[#8B4F4F] hover:bg-[#7A4343] text-[#FAF7F5]'
                          }`}
                        >
                          <WaveText text={copy.why.card2.cta} switchKey={langEpoch} />
                          <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:group-hover:translate-x-0" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Ferris-Wheel Card (03) — Interactive 32-Tooth Arch & Patient Portal */}
              <div ref={card3Ref} className="md:sticky md:top-32 z-30" data-reveal="rise" style={wDelay(0)}>
                <div
                  className={`relative overflow-hidden rounded-3xl sm:rounded-[2rem] p-5 sm:p-9 lg:p-12 border ${
                    darkMode
                      ? 'bg-[#21181B] border-[#E5A6A6]/20 shadow-[0_28px_60px_-28px_rgba(0,0,0,0.88)]'
                      : 'bg-[#FFFDFC] border-[#8B4F4F]/20 shadow-[0_28px_60px_-30px_rgba(68,38,42,0.2)]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    style={{ transform: `translate3d(${whyDrift}px, 0, 0)` }}
                    className={`pointer-events-none select-none hidden md:block absolute top-2 left-8 text-6xl lg:text-[92px] font-medium tracking-tight whitespace-nowrap motion-reduce:transform-none ${
                      darkMode ? 'text-[#E5A6A6]/[0.05]' : 'text-[#8B4F4F]/[0.06]'
                    }`}
                  >
                    {copy.why.card3.watermark}
                  </span>

                  <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-end pt-1 sm:pt-8">
                    <div className="lg:col-span-5 flex flex-col justify-between gap-5 sm:gap-8 min-w-0">
                      <div className="space-y-2.5 sm:space-y-3">
                        <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${theme.roseLabel}`}>
                          <FileText className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
                          <span>
                            <LangWaveChars text={copy.why.card3.tag} switchKey={langEpoch} />
                          </span>
                        </span>
                        <h3 className="text-xl sm:text-3xl lg:text-4xl font-medium tracking-tight">
                          <LangWaveChars text={copy.why.card3.title} switchKey={langEpoch} />
                        </h3>
                        <p className={`max-w-md text-sm sm:text-base leading-relaxed text-pretty ${theme.textMuted}`}>
                          <LangWaveWords text={copy.why.card3.desc} switchKey={langEpoch} />
                        </p>
                      </div>
                      <span
                        aria-hidden="true"
                        className={`font-editorial text-5xl sm:text-7xl leading-none tabular-nums opacity-20 select-none ${theme.roseAccent}`}
                      >
                        (03)
                      </span>
                    </div>

                    <div className="lg:col-span-7 min-w-0">
                      <div
                        className={`rounded-2xl p-4 sm:p-6 space-y-4 sm:space-y-5 border ${
                          darkMode
                            ? 'bg-[#161012] border-[#E5A6A6]/18'
                            : 'bg-[#FAF6F4] border-[#8B4F4F]/16'
                        }`}
                      >
                        <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 sm:gap-2">
                          {copy.why.teeth.map((tooth) => {
                            const active = tooth.code === selectedTooth
                            return (
                              <button
                                key={tooth.code}
                                type="button"
                                onClick={() => setSelectedTooth(tooth.code)}
                                aria-pressed={active}
                                aria-label={`${copy.why.card3.toothAriaPrefix} ${tooth.code} ${tooth.name}`}
                                className={`min-h-11 sm:min-h-12 rounded-xl font-mono-tech text-xs font-medium tabular-nums border transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.96] motion-reduce:active:scale-100 cursor-pointer flex flex-col items-center justify-center gap-1 ${
                                  active
                                    ? darkMode
                                      ? 'bg-[#E5A6A6] border-[#E5A6A6] text-[#120E0F] font-semibold'
                                      : 'bg-[#8B4F4F] border-[#8B4F4F] text-[#FAF7F5] font-semibold'
                                    : darkMode
                                      ? 'bg-[#20171A] border-[#F6EFEA]/10 text-[#F6EFEA]/85 hover:border-[#E5A6A6]/45'
                                      : 'bg-[#FFFDFC] border-[#221A1B]/10 text-[#221A1B] hover:border-[#8B4F4F]/45'
                                }`}
                              >
                                <span>{tooth.code}</span>
                                <span
                                  className={`h-1 w-3 rounded-full ${
                                    active
                                      ? darkMode
                                        ? 'bg-[#120E0F]/40'
                                        : 'bg-[#FAF7F5]/60'
                                      : darkMode
                                        ? 'bg-[#E5A6A6]/35'
                                        : 'bg-[#8B4F4F]/30'
                                  }`}
                                />
                              </button>
                            )
                          })}
                        </div>

                        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t ${theme.hairline}`}>
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`font-mono-tech text-xs font-medium tabular-nums ${theme.roseLabel}`}>
                                {copy.why.card3.toothPrefix} #{activeTooth.code}
                              </span>
                              <span className="text-sm font-medium">
                                <LangWaveChars text={activeTooth.name} switchKey={langEpoch} />
                              </span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                  darkMode
                                    ? 'bg-[#E5A6A6]/15 text-[#E5A6A6]'
                                    : 'bg-[#8B4F4F]/10 text-[#8B4F4F]'
                                }`}
                              >
                                {activeTooth.status}
                              </span>
                            </div>
                            <p className={`text-xs leading-relaxed text-pretty ${theme.textMuted}`}>
                              <LangWaveWords text={activeTooth.note} switchKey={langEpoch} />
                            </p>
                          </div>

                          <Link
                            href="/pasien"
                            className={`group inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-medium transition-[background-color,transform] duration-200 active:scale-[0.97] motion-reduce:active:scale-100 ${
                              darkMode
                                ? 'bg-[#E5A6A6] hover:bg-[#ECB8B8] text-[#120E0F]'
                                : 'bg-[#8B4F4F] hover:bg-[#7A4343] text-[#FAF7F5]'
                            }`}
                          >
                            <WaveText text={copy.why.card3.cta} switchKey={langEpoch} />
                            <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            SECTION 5 — BENTO PATIENT EXPERIENCE NOTES (#pengalaman)
            Row-by-row Left -> Center -> Right (~950ms) + 65%+ Photo Zoom-Out
        ================================================================ */}
        <section
          id="pengalaman"
          className={`scroll-mt-20 w-full py-16 sm:py-24 lg:py-28 ${
            darkMode
              ? 'bg-[linear-gradient(180deg,#120E0F_0%,#191416_10%,#191416_90%,#120E0F_100%)]'
              : 'bg-[linear-gradient(180deg,#FAF7F5_0%,#EFECE9_10%,#EFECE9_90%,#FAF7F5_100%)]'
          }`}
        >
          <div className={`${containerClass} space-y-10 sm:space-y-14`}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
              <div className="lg:col-span-3 lg:pt-2" data-reveal="rise" style={wDelay(0)}>
                <span className={`block text-xs font-medium ${theme.roseLabel}`}>
                  <LangWaveChars text={copy.experience.eyebrow} switchKey={langEpoch} />
                </span>
              </div>
              <div className="lg:col-span-9 space-y-3">
                <h2 className="text-3xl sm:text-5xl lg:text-[54px] font-medium leading-[1.16] tracking-[-0.025em] text-balance">
                  <span className="welcome-line-mask">
                    <span data-reveal="line" style={wDelay(0)}>
                      <LangWaveChars text={copy.experience.titleLine1} switchKey={langEpoch} />
                    </span>
                  </span>
                  <span className="welcome-line-mask">
                    <span
                      data-reveal="line"
                      className={`font-editorial italic font-normal text-[1.14em] ${theme.roseAccent}`}
                      style={wDelay(160)}
                    >
                      <LangWaveChars text={copy.experience.titleAccent} switchKey={langEpoch} />
                    </span>
                  </span>
                </h2>
                <p
                  data-reveal="rise"
                  className={`max-w-xl text-sm leading-relaxed text-pretty ${theme.textMuted}`}
                  style={wDelay(120)}
                >
                  <LangWaveWords text={copy.experience.subtitle} switchKey={langEpoch} />
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 lg:gap-6">
              {/* Row 1, Left: Clinic Photo Frame + Image Expand Together (Bottom-Left 1.4s) */}
              <div
                data-reveal="photo-bl"
                style={wDelay(0)}
                className="relative overflow-hidden rounded-3xl aspect-[16/10] md:aspect-auto md:min-h-[250px] bg-[#EAE3DF] dark:bg-[#22181B] outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10"
              >
                <Image
                  src="/images/clinic-sanctuary.jpg"
                  alt={copy.experience.clinicImgAlt}
                  fill
                  quality={95}
                  sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  className="object-cover"
                />
              </div>

              {/* Row 1, Center & Right: Strict Left -> Center -> Right */}
              {copy.experience.notes.slice(0, 2).map((note, idx) => (
                <article
                  key={note.name}
                  data-reveal="rise"
                  style={wDelay((idx + 1) * 200)}
                  className={`rounded-3xl p-5 sm:p-7 flex flex-col justify-between gap-5 border ${
                    darkMode
                      ? 'bg-[#20191C] border-[#F6EFEA]/[0.08]'
                      : 'bg-[#FFFDFC] border-[#221A1B]/[0.06] shadow-[0_12px_28px_-20px_rgba(34,26,27,0.12)]'
                  }`}
                >
                  <div className="space-y-3.5">
                    <div className="flex items-center gap-1" aria-hidden="true">
                      {[0, 1, 2, 3, 4].map((starIdx) => (
                        <Star
                          key={starIdx}
                          className={`w-3.5 h-3.5 fill-current ${theme.roseAccent}`}
                          strokeWidth={1.5}
                        />
                      ))}
                    </div>
                    <p className={`text-sm sm:text-base leading-relaxed text-pretty ${theme.text}`}>
                      “<LangWaveWords text={note.quote} switchKey={langEpoch} />”
                    </p>
                  </div>
                  <div className={`pt-3.5 border-t ${theme.hairline}`}>
                    <span className="block text-sm font-medium">{note.name}</span>
                    <span className={`block text-xs ${theme.textMuted}`}>
                      <LangWaveChars text={note.treatment} switchKey={langEpoch} />
                    </span>
                  </div>
                </article>
              ))}

              {/* Row 2, Left & Center: Strict Left -> Center -> Right */}
              {copy.experience.notes.slice(2, 4).map((note, idx) => (
                <article
                  key={note.name}
                  data-reveal="rise"
                  style={wDelay(idx * 200)}
                  className={`rounded-3xl p-5 sm:p-7 flex flex-col justify-between gap-5 border ${
                    darkMode
                      ? 'bg-[#20191C] border-[#F6EFEA]/[0.08]'
                      : 'bg-[#FFFDFC] border-[#221A1B]/[0.06] shadow-[0_12px_28px_-20px_rgba(34,26,27,0.12)]'
                  }`}
                >
                  <div className="space-y-3.5">
                    <div className="flex items-center gap-1" aria-hidden="true">
                      {[0, 1, 2, 3, 4].map((starIdx) => (
                        <Star
                          key={starIdx}
                          className={`w-3.5 h-3.5 fill-current ${theme.roseAccent}`}
                          strokeWidth={1.5}
                        />
                      ))}
                    </div>
                    <p className={`text-sm sm:text-base leading-relaxed text-pretty ${theme.text}`}>
                      “<LangWaveWords text={note.quote} switchKey={langEpoch} />”
                    </p>
                  </div>
                  <div className={`pt-3.5 border-t ${theme.hairline}`}>
                    <span className="block text-sm font-medium">{note.name}</span>
                    <span className={`block text-xs ${theme.textMuted}`}>
                      <LangWaveChars text={note.treatment} switchKey={langEpoch} />
                    </span>
                  </div>
                </article>
              ))}

              {/* Row 2, Right: Smile Photo Frame + Image Expand Together (Bottom-Right 1.4s) */}
              <div
                data-reveal="photo-br"
                style={wDelay(0)}
                className="relative overflow-hidden rounded-3xl aspect-[16/10] md:aspect-auto md:min-h-[250px] bg-[#221719] outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10"
              >
                <Image
                  src="/images/closing-smile.jpg"
                  alt={copy.experience.smileImgAlt}
                  fill
                  quality={95}
                  sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  className="object-cover object-[70%_25%]"
                />
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            SECTION 6 — DOCTOR SPOTLIGHT (#dokter)
        ================================================================ */}
        <section id="dokter" className="scroll-mt-20 w-full py-16 sm:py-24 lg:py-28">
          <div className={`${containerClass} space-y-10 sm:space-y-14`}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-start">
              <div className="lg:col-span-2 lg:pt-2" data-reveal="rise" style={wDelay(0)}>
                <span className={`block text-xs font-medium ${theme.roseLabel}`}>
                  <LangWaveChars text={copy.doctor.eyebrow} switchKey={langEpoch} />
                </span>
              </div>
              <div className="lg:col-span-10" data-reveal="rise" style={wDelay(140)}>
                <p className="text-xl sm:text-4xl lg:text-[44px] font-normal leading-[1.24] sm:leading-[1.22] tracking-[-0.02em] text-pretty">
                  <LangWaveWords text={copy.doctor.statementLead} switchKey={langEpoch} />{' '}
                  <span className={`font-editorial italic text-[1.12em] ${theme.roseAccent}`}>
                    <LangWaveWords text={copy.doctor.statementAccent} switchKey={langEpoch} />
                  </span>{' '}
                  <LangWaveWords text={copy.doctor.statementEnd} switchKey={langEpoch} />
                </p>
              </div>
            </div>

            <div className={`pt-8 sm:pt-12 border-t ${theme.hairline} grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-12 items-stretch`}>
              <div
                className="lg:col-span-4 flex flex-col justify-between gap-6 min-w-0"
                data-reveal="rise"
                style={wDelay(0)}
              >
                <div>
                  <span className={`block font-editorial italic text-xl sm:text-2xl ${theme.roseAccent}`}>
                    drg.
                  </span>
                  <h3 className="text-3xl sm:text-4xl lg:text-5xl font-medium tracking-tight leading-tight">
                    Salsabila
                  </h3>
                  <p className={`mt-1 text-xs sm:text-sm ${theme.textMuted}`}>
                    <LangWaveChars text={copy.doctor.role} switchKey={langEpoch} />
                  </p>
                </div>

                <div className="space-y-2">
                  <span className={`block text-xs ${theme.textSubtle}`}>
                    <LangWaveChars text={copy.doctor.specLabel} switchKey={langEpoch} />
                  </span>
                  <div className="flex flex-wrap gap-2 text-xs">
                    {copy.doctor.specs.map((spec) => (
                      <span
                        key={spec}
                        className={`rounded-full px-3 py-1 border ${theme.hairline} ${theme.textMuted}`}
                      >
                        <LangWaveChars text={spec} switchKey={langEpoch} />
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-4 min-w-0">
                <div
                  data-reveal="photo-bl"
                  style={wDelay(0)}
                  className="relative aspect-square overflow-hidden rounded-3xl sm:rounded-[2rem] bg-[#EAE3DF] dark:bg-[#22181B] outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10 max-w-sm lg:max-w-none mx-auto"
                >
                  <Image
                    src="/images/doctor-salsabila.jpg"
                    alt={copy.doctor.imgAlt}
                    fill
                    quality={95}
                    sizes="(max-width: 1024px) 90vw, 34vw"
                    className="object-cover object-top"
                  />
                </div>
              </div>

              <div
                className="lg:col-span-4 flex flex-col justify-between gap-6 min-w-0"
                data-reveal="rise"
                style={wDelay(180)}
              >
                <div className="space-y-4 sm:space-y-5">
                  <p className={`text-sm sm:text-base leading-relaxed text-pretty ${theme.textMuted}`}>
                    <LangWaveWords text={copy.doctor.bio} switchKey={langEpoch} />
                  </p>
                  <div className="space-y-2 text-xs sm:text-sm">
                    {copy.doctor.standards.map((std) => (
                      <div key={std} className={`flex items-center gap-2 ${theme.textMuted}`}>
                        <CheckCircle2 className={`w-4 h-4 shrink-0 ${theme.roseAccent}`} strokeWidth={1.6} />
                        <span>
                          <LangWaveWords text={std} switchKey={langEpoch} />
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 pt-2">
                  <span className={`font-mono-tech text-xs tabular-nums ${theme.textSubtle}`}>
                    Salsabila Dental · 01
                  </span>
                  <Link
                    href="/pasien"
                    aria-label={copy.doctor.portalAria}
                    className={`group inline-flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full border transition-[border-color,background-color,transform] duration-200 active:scale-[0.95] motion-reduce:active:scale-100 ${
                      darkMode
                        ? 'border-[#E5A6A6]/35 hover:bg-[#E5A6A6] hover:text-[#120E0F] text-[#E5A6A6]'
                        : 'border-[#8B4F4F]/35 hover:bg-[#8B4F4F] hover:text-[#FAF7F5] text-[#8B4F4F]'
                    }`}
                  >
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:group-hover:translate-x-0" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            SECTION 7 — CALM STICKY-SPLIT Q&A (#pertanyaan-umum)
        ================================================================ */}
        <section
          id="pertanyaan-umum"
          className={`scroll-mt-20 w-full border-t ${theme.hairline} py-16 sm:py-24`}
        >
          <div className={containerClass}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16 items-start">
              <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-3 sm:space-y-4">
                <span
                  data-reveal="rise"
                  className={`block text-xs font-medium ${theme.roseLabel}`}
                  style={wDelay(0)}
                >
                  <LangWaveChars text={copy.faq.eyebrow} switchKey={langEpoch} />
                </span>
                <h2 className="text-2xl sm:text-4xl lg:text-[42px] font-medium leading-[1.18] tracking-[-0.02em] text-balance">
                  <span className="welcome-line-mask">
                    <span data-reveal="line" style={wDelay(0)}>
                      <LangWaveChars text={copy.faq.titleLead} switchKey={langEpoch} />{' '}
                      <span className={`font-editorial italic font-normal text-[1.12em] ${theme.roseAccent}`}>
                        <LangWaveChars text={copy.faq.titleAccent} switchKey={langEpoch} />
                      </span>
                    </span>
                  </span>
                </h2>
                <p
                  data-reveal="rise"
                  className={`text-xs sm:text-sm leading-relaxed text-pretty ${theme.textMuted}`}
                  style={wDelay(120)}
                >
                  <LangWaveWords text={copy.faq.subtitle} switchKey={langEpoch} />
                </p>
              </div>

              <div className={`lg:col-span-8 border-t ${theme.hairline} divide-y ${theme.divideHairline}`}>
                {copy.faq.items.map((item, idx) => {
                  const isOpen = openFaqNum === item.num
                  return (
                    <div
                      key={item.num}
                      data-reveal="rise"
                      className="py-4 sm:py-6"
                      style={wDelay(idx * 90)}
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaqNum(isOpen ? null : item.num)}
                        aria-expanded={isOpen}
                        className="w-full min-h-11 flex items-start justify-between gap-4 sm:gap-6 text-left group cursor-pointer"
                      >
                        <div className="flex items-baseline gap-3 sm:gap-5 min-w-0">
                          <span
                            className={`font-mono-tech text-xs tabular-nums transition-colors duration-200 shrink-0 ${
                              isOpen ? theme.roseAccent : theme.textSubtle
                            }`}
                          >
                            ({item.num})
                          </span>
                          <span className="text-sm sm:text-base md:text-lg font-medium leading-snug group-hover:text-[#8B4F4F] dark:group-hover:text-[#E5A6A6] transition-colors duration-200">
                            <LangWaveWords text={item.question} switchKey={langEpoch} />
                          </span>
                        </div>
                        <span
                          aria-hidden="true"
                          className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors duration-200 ${
                            isOpen
                              ? 'border-[#8B4F4F]/35 bg-[#D08080]/15 dark:border-[#E5A6A6]/35'
                              : theme.hairline
                          }`}
                        >
                          <Plus
                            className={`w-4 h-4 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none ${theme.roseAccent} ${
                              isOpen ? 'rotate-45' : ''
                            }`}
                            strokeWidth={1.6}
                          />
                        </span>
                      </button>

                      <SmoothFaqBody isOpen={isOpen} textClass={theme.textMuted}>
                        <LangWaveWords text={item.answer} switchKey={langEpoch} />
                      </SmoothFaqBody>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            SECTION 8 — OVERSIZED FULL-BLEED 96svh CLOSING + 1.4s ZOOM-OUT
        ================================================================ */}
        <section className="relative w-full min-h-[96svh] bg-[#221719] text-[#FAF7F5] flex items-center overflow-hidden">
          <div className="absolute inset-0" data-reveal="photo-zoom" style={wDelay(0)}>
            <Image
              src="/images/closing-smile.jpg"
              alt={copy.closing.imgAlt}
              fill
              quality={95}
              sizes="100vw"
              className="object-cover object-[72%_25%] sm:object-center"
            />
          </div>
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#1A1113]/90 via-[#1A1113]/62 to-[#1A1113]/15 sm:via-[#1A1113]/48 sm:to-transparent"
          />

          <div className={`relative z-10 w-full ${containerClass} py-20 sm:py-28`}>
            <div className="max-w-2xl space-y-6 sm:space-y-8">
              <span
                data-reveal="rise"
                className="block text-xs font-medium text-[#F0BABA]"
                style={wDelay(0)}
              >
                Salsabila Dental Clinic
              </span>
              <h2 className="text-4xl sm:text-6xl lg:text-[74px] font-medium leading-[1.1] tracking-[-0.03em] text-balance text-[#FAF7F5]">
                <span className="welcome-line-mask">
                  <span data-reveal="line" style={wDelay(0)}>
                    <LangWaveChars text={copy.closing.titleLine1} switchKey={langEpoch} />
                  </span>
                </span>
                <span className="welcome-line-mask font-editorial italic font-normal text-[#F0BABA] text-[1.12em]">
                  <span data-reveal="line" style={wDelay(160)}>
                    <LangWaveChars text={copy.closing.titleAccent} switchKey={langEpoch} />
                  </span>
                </span>
              </h2>
              <div
                data-reveal="rise"
                className="sm:pl-14 lg:pl-24 max-w-xl space-y-6"
                style={wDelay(140)}
              >
                <p className="text-sm sm:text-base lg:text-lg leading-relaxed text-pretty text-[#E8DCDD]">
                  <LangWaveWords text={copy.closing.subtitle} switchKey={langEpoch} />
                </p>

                <div className="flex flex-wrap items-center gap-x-7 gap-y-3 pt-1">
                  <button
                    type="button"
                    onClick={() => router.push('/patient/login')}
                    className="group inline-flex min-h-11 items-center gap-2 py-1 text-sm sm:text-base font-medium text-[#F0BABA] hover:text-[#FAF7F5] transition-colors duration-200 cursor-pointer"
                  >
                    <span aria-hidden="true" className="font-mono-tech text-xs opacity-70">
                      (
                    </span>
                    <span className="landing-link-underline inline-flex items-center gap-1.5">
                      <WaveText text={copy.closing.primaryCta} switchKey={langEpoch} />
                      <ArrowUpRight className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none" />
                    </span>
                    <span aria-hidden="true" className="font-mono-tech text-xs opacity-70">
                      )
                    </span>
                  </button>

                  <Link
                    href="/pasien"
                    className="group inline-flex min-h-11 items-center gap-2 py-1 text-sm sm:text-base font-medium text-[#FAF7F5]/90 hover:text-[#F0BABA] transition-colors duration-200"
                  >
                    <span aria-hidden="true" className="font-mono-tech text-xs opacity-60">
                      (
                    </span>
                    <span className="landing-link-underline inline-flex items-center gap-1.5">
                      <WaveText text={copy.closing.secondaryCta} switchKey={langEpoch} />
                      <ArrowRight className="w-4 h-4 shrink-0 text-[#F0BABA] transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none" />
                    </span>
                    <span aria-hidden="true" className="font-mono-tech text-xs opacity-60">
                      )
                    </span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* COMPACT AIRY FOOTER — Comfortable in Light & Dark Mode */}
        <footer
          className={`mt-auto w-full border-t pb-[env(safe-area-inset-bottom,0px)] ${theme.hairline} ${
            darkMode ? 'bg-[#120E0F]' : 'bg-[#FAF7F5]'
          }`}
        >
          <div className={`${containerClass} py-10 sm:py-16 space-y-8 sm:space-y-10`}>
            <div className="grid grid-cols-2 md:grid-cols-12 gap-8 items-start">
              <div className="col-span-2 md:col-span-6 space-y-2.5">
                <SanctuaryBrand href="/" />
                <p className={`max-w-md text-xs sm:text-sm leading-relaxed text-pretty ${theme.textMuted}`}>
                  <LangWaveWords text={copy.footer.tagline} switchKey={langEpoch} />
                </p>
              </div>

              <div className="col-span-1 md:col-span-3 space-y-2 text-xs">
                <span className={`block font-medium ${theme.textSubtle}`}>
                  <LangWaveChars text={copy.footer.navTitle} switchKey={langEpoch} />
                </span>
                <div className="flex flex-col gap-1">
                  {copy.footer.navLinks.map((item) => (
                    <a
                      key={item.href}
                      href={item.href}
                      className={`landing-wave-trigger w-fit py-1 ${theme.textMuted} hover:text-[#8B4F4F] dark:hover:text-[#E5A6A6]`}
                    >
                      <WaveText text={item.label} switchKey={langEpoch} />
                    </a>
                  ))}
                </div>
              </div>

              <div className="col-span-1 md:col-span-3 space-y-2 text-xs">
                <span className={`block font-medium ${theme.textSubtle}`}>
                  <LangWaveChars text={copy.footer.accessTitle} switchKey={langEpoch} />
                </span>
                <div className="flex flex-col gap-1">
                  <Link
                    href="/patient/login"
                    className={`landing-wave-trigger w-fit py-1 font-medium ${theme.roseAccent}`}
                  >
                    <WaveText text={copy.footer.accessQueue} switchKey={langEpoch} />
                  </Link>
                  <Link
                    href="/pasien"
                    className={`landing-wave-trigger w-fit py-1 ${theme.textMuted} hover:text-[#8B4F4F] dark:hover:text-[#E5A6A6]`}
                  >
                    <WaveText text={copy.footer.accessPortal} switchKey={langEpoch} />
                  </Link>
                  {status.demoPortalEnabled ? (
                    <Link
                      href="/pasien/demo"
                      className={`landing-wave-trigger w-fit py-1 ${theme.textMuted} hover:text-[#8B4F4F] dark:hover:text-[#E5A6A6]`}
                    >
                      <WaveText
                        text={lang === 'en' ? 'Portal Preview (Demo)' : 'Pratinjau Portal (Demo)'}
                        switchKey={langEpoch}
                      />
                    </Link>
                  ) : null}
                  <Link
                    href="/admin/login"
                    className={`landing-wave-trigger w-fit py-1 ${theme.textMuted} hover:text-[#8B4F4F] dark:hover:text-[#E5A6A6]`}
                  >
                    <WaveText text={copy.footer.accessAdmin} switchKey={langEpoch} />
                  </Link>
                </div>
              </div>
            </div>

            <div
              className={`pt-5 border-t ${theme.hairline} flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs ${theme.textSubtle}`}
            >
              <span>© 2026 Salsabila Dental Clinic</span>
              <span>
                <LangWaveChars text={copy.footer.copyrightRight} switchKey={langEpoch} />
              </span>
            </div>
          </div>
        </footer>
      </main>

      <WhatsAppHelpFab theme={theme} open={waOpen} setOpen={setWaOpen} />
    </div>
  )
}
