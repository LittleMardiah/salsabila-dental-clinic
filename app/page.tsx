'use client'

import { type CSSProperties, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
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
import {
  useDarkMode,
  SanctuaryBrand,
  SmoothFaqBody,
  ThemeToggle,
  WhatsAppHelpFab,
} from '@/components/ui/sanctuary'

type PublicStatus = {
  isOpen: boolean
  servingNumber: string | null
  waitingCount: number
  totalToday: number
}

function WaveText({
  text,
  switchKey = 0,
  className = '',
}: {
  text: string
  switchKey?: number
  className?: string
}) {
  const chars = Array.from(text)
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
              style={{ '--char-i': Math.min(idx, 16) } as CSSProperties}
            >
              <span className="landing-wave-top">{displayChar}</span>
              <span className="landing-wave-bottom">{displayChar}</span>
            </span>
          )
        })}
      </span>
    </span>
  )
}

export default function Home() {
  const router = useRouter()
  const { darkMode, theme } = useDarkMode()
  const [lang, setLang] = useState<LandingLang>('id')
  const [langEpoch, setLangEpoch] = useState(0)
  const [openFaqNum, setOpenFaqNum] = useState<string | null>('01')
  const [selectedTooth, setSelectedTooth] = useState<string>('11')
  const [activeServiceNum, setActiveServiceNum] = useState<string | null>(null)
  const [waOpen, setWaOpen] = useState(false)
  const [status, setStatus] = useState<PublicStatus>({
    isOpen: true,
    servingNumber: null,
    waitingCount: 0,
    totalToday: 0,
  })
  const [statusLoaded, setStatusLoaded] = useState(false)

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

  // Responsive scroll-driven Ferris-wheel ("Biang Lala") progression for #keunggulan
  useEffect(() => {
    if (typeof window === 'undefined') return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (reducedMotion.matches) {
      setWhyDrift(0)
      setCardCovers([0, 0])
      return
    }

    let frameId = 0
    const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

    const updateMotion = () => {
      frameId = 0
      const section = whySectionRef.current
      if (!section) return

      const viewportW = window.innerWidth || 1024
      const viewportH = window.innerHeight || 800
      const rect = section.getBoundingClientRect()
      const progress = clamp01((viewportH - rect.top) / (rect.height + viewportH))
      setWhyDrift(Math.round((progress - 0.5) * 76))

      // Disable sticky recede transforms on small mobile screens so layout stays crisp & compact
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
        // As card 2 rises from viewport bottom toward card 1's sticky top (~96px), card 1 recedes smoothly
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
          STICKY EDITORIAL HEADER — Compact & Clip-Free from 320px to 1440px
      ================================================================ */}
      <header
        className={`sticky top-0 z-40 w-full shrink-0 backdrop-blur-md transition-colors duration-200 ${
          darkMode
            ? 'bg-[#120E0F]/90 border-b border-[#F6EFEA]/[0.07]'
            : 'bg-[#FAF7F5]/90 border-b border-[#221A1B]/[0.07]'
        }`}
      >
        <div className={`${containerClass} py-2.5 sm:py-3.5 flex items-center justify-between gap-2 sm:gap-4 min-w-0`}>
          <div className="min-w-0 shrink">
            <SanctuaryBrand href="/" />
          </div>

          <nav
            aria-label={copy.navAria}
            className="hidden lg:flex items-center gap-7 xl:gap-9 text-xs font-medium"
          >
            {copy.nav.map((nav) => (
              <a
                key={nav.href}
                href={nav.href}
                className={`landing-wave-trigger py-1 transition-colors ${theme.textMuted} hover:text-[#8B4F4F] dark:hover:text-[#E5A6A6]`}
              >
                <WaveText text={nav.label} switchKey={langEpoch} />
              </a>
            ))}
          </nav>

          <div className="flex items-center justify-end gap-1.5 sm:gap-2 shrink-0">
            {/* Compact ID / EN Switcher */}
            <div
              role="group"
              aria-label={copy.langAria}
              className={`inline-flex items-center rounded-full border p-0.5 text-[11px] font-medium shrink-0 ${theme.pillSurface}`}
            >
              <button
                type="button"
                onClick={() => handleLangChange('id')}
                aria-pressed={lang === 'id'}
                className={`min-h-8 min-w-7 sm:min-w-8 px-1.5 sm:px-2 rounded-full transition-colors cursor-pointer ${
                  lang === 'id'
                    ? darkMode
                      ? 'bg-[#E5A6A6] text-[#120E0F] font-semibold'
                      : 'bg-[#8B4F4F] text-[#FAF7F5] font-semibold'
                    : `${theme.textMuted} hover:text-[#8B4F4F] dark:hover:text-[#E5A6A6]`
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => handleLangChange('en')}
                aria-pressed={lang === 'en'}
                className={`min-h-8 min-w-7 sm:min-w-8 px-1.5 sm:px-2 rounded-full transition-colors cursor-pointer ${
                  lang === 'en'
                    ? darkMode
                      ? 'bg-[#E5A6A6] text-[#120E0F] font-semibold'
                      : 'bg-[#8B4F4F] text-[#FAF7F5] font-semibold'
                    : `${theme.textMuted} hover:text-[#8B4F4F] dark:hover:text-[#E5A6A6]`
                }`}
              >
                EN
              </button>
            </div>

            <Link
              href="/pasien"
              className={`group inline-flex min-h-10 items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-full border text-xs font-medium transition-[border-color,background-color,transform] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] motion-reduce:active:scale-100 hover:border-[#8B4F4F] dark:hover:border-[#E5A6A6] cursor-pointer shrink-0 whitespace-nowrap ${theme.pillSurface}`}
            >
              <UserRound className={`w-3.5 h-3.5 shrink-0 ${theme.roseAccent}`} strokeWidth={1.6} />
              <span className="hidden sm:inline">
                <WaveText text={copy.header.patientPortal} switchKey={langEpoch} />
              </span>
              <span className="sm:hidden">{copy.header.patientShort}</span>
            </Link>

            <ThemeToggle theme={theme} />

            <Link
              href="/admin/login"
              aria-label={copy.header.admin}
              className={`group inline-flex min-h-10 min-w-10 sm:min-w-0 items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-full border text-xs font-medium transition-[border-color,background-color,transform] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] motion-reduce:active:scale-100 hover:border-[#8B4F4F] dark:hover:border-[#E5A6A6] cursor-pointer shrink-0 whitespace-nowrap ${theme.pillSurface}`}
            >
              <Lock className={`w-3.5 h-3.5 shrink-0 ${theme.roseAccent}`} strokeWidth={1.6} />
              <span className="hidden sm:inline">
                <WaveText text={copy.header.admin} switchKey={langEpoch} />
              </span>
            </Link>
          </div>
        </div>
      </header>

      <main id="konten-utama" className="relative z-10 flex-1 flex flex-col">
        {/* ================================================================
            SECTION 1 — EXPANSIVE HERO (Compact on Mobile, Cinematic on Desktop)
        ================================================================ */}
        <section className="relative w-full min-h-[74svh] sm:min-h-[86svh] lg:min-h-[90svh] bg-[#221719] text-[#FAF7F5] flex flex-col justify-between overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/hero-smile.jpg"
            alt={copy.hero.imgAlt}
            className="absolute inset-0 h-full w-full object-cover object-[74%_24%] sm:object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#1A1113]/92 via-[#1A1113]/68 to-[#1A1113]/18 sm:via-[#1A1113]/52 sm:to-transparent"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#1A1113]/92 via-[#1A1113]/40 to-transparent"
          />

          <div className={`relative z-10 w-full ${containerClass} pt-10 sm:pt-20 lg:pt-24 pb-8 sm:pb-12 flex-1 flex flex-col justify-center animate-view-enter`}>
            <div className="max-w-3xl space-y-5 sm:space-y-7">
              <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-[#FAF7F5]/20 bg-[#1A1113]/48 backdrop-blur-sm px-3 py-1.5 text-xs font-medium text-[#FAF7F5]">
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
                <span>{status.isOpen ? copy.hero.open : copy.hero.closed}</span>
                <span className="text-[#FAF7F5]/45" aria-hidden="true">·</span>
                <span className="text-[#E5A6A6]">drg. Salsabila</span>
              </div>

              <h1 className="text-[36px] sm:text-6xl lg:text-[78px] xl:text-[84px] font-medium leading-[1.03] tracking-[-0.03em] text-balance text-[#FAF7F5]">
                {copy.hero.line1}
                <span className="block mt-0.5 sm:mt-1">{copy.hero.line2}</span>
                <span className="block font-editorial italic font-normal text-[#F0BABA] text-[1.12em]">
                  {copy.hero.accentLine}
                </span>
              </h1>

              <div className="sm:pl-14 lg:pl-28 max-w-2xl space-y-5 pt-0.5">
                <p className="text-sm sm:text-base lg:text-lg leading-relaxed text-pretty text-[#EFE4E5]">
                  {copy.hero.subtitle}
                </p>

                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3.5">
                  <button
                    type="button"
                    onClick={() => router.push('/patient/login')}
                    className="group inline-flex min-h-12 w-full sm:w-auto items-center justify-between sm:justify-center gap-3.5 pl-5 sm:pl-6 pr-2.5 py-2 rounded-full bg-[#E5A6A6] hover:bg-[#ECB8B8] text-[#140D0E] text-sm font-medium transition-[background-color,transform] duration-200 active:scale-[0.97] motion-reduce:active:scale-100 cursor-pointer select-none"
                  >
                    <WaveText text={copy.hero.primaryCta} switchKey={langEpoch} />
                    <span
                      aria-hidden="true"
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#140D0E]/12 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none"
                    >
                      <ArrowUpRight className="w-4 h-4" strokeWidth={1.75} />
                    </span>
                  </button>

                  <Link
                    href="/pasien"
                    className="group inline-flex min-h-12 w-full sm:w-auto items-center justify-center gap-2 px-5 sm:px-6 py-3 rounded-full border border-[#FAF7F5]/30 bg-[#1A1113]/45 hover:bg-[#1A1113]/70 text-[#FAF7F5] text-sm font-medium transition-[background-color,border-color,transform] duration-200 active:scale-[0.97] motion-reduce:active:scale-100"
                  >
                    <WaveText text={copy.hero.secondaryCta} switchKey={langEpoch} />
                    <ArrowRight className="w-4 h-4 shrink-0 text-[#E5A6A6]" strokeWidth={1.6} />
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Integrated Bottom Live Queue Bar */}
          <div className="relative z-10 w-full border-t border-[#FAF7F5]/14 bg-[#1A1113]/62 backdrop-blur-md">
            <div className={`${containerClass} py-3.5 sm:py-4 grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 items-center`}>
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1.5 text-xs text-[#E5A6A6]">
                  <span
                    className={`h-1.5 w-1.5 rounded-full bg-[#E5A6A6] ${
                      isActivelyServing ? 'animate-pulse' : ''
                    }`}
                  />
                  <span>{copy.hero.serving}</span>
                </span>
                <div className="mt-0.5 font-editorial text-2xl sm:text-3xl leading-none tabular-nums text-[#FAF7F5]">
                  {status.servingNumber || '—'}
                </div>
              </div>

              <div className="min-w-0">
                <span className="block text-xs text-[#D5C3C5]">{copy.hero.waiting}</span>
                <div className="mt-0.5 font-editorial text-2xl sm:text-3xl leading-none tabular-nums text-[#FAF7F5]">
                  {String(status.waitingCount).padStart(2, '0')}
                </div>
              </div>

              <div className="min-w-0">
                <span className="block text-xs text-[#D5C3C5]">{copy.hero.totalToday}</span>
                <div className="mt-0.5 font-editorial text-2xl sm:text-3xl leading-none tabular-nums text-[#FAF7F5]">
                  {String(status.totalToday).padStart(2, '0')}
                </div>
              </div>

              <div className="min-w-0 sm:text-right">
                <Link
                  href="/patient/login"
                  className="group inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-[#E5A6A6]"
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
        ================================================================ */}
        <section id="tentang" className="scroll-mt-20 w-full py-12 sm:py-24 lg:py-32">
          <div className={`${containerClass} space-y-10 sm:space-y-16 lg:space-y-20`}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-start">
              <div className="lg:col-span-2 lg:pt-2">
                <span className={`inline-block text-xs font-medium ${theme.roseLabel}`}>
                  {copy.about.eyebrow}
                </span>
              </div>
              <div className="lg:col-span-10">
                <p className="text-xl sm:text-4xl lg:text-[46px] xl:text-[50px] font-normal leading-[1.24] sm:leading-[1.2] tracking-[-0.02em] lg:indent-28 text-pretty">
                  {copy.about.p1}{' '}
                  <span className={`font-editorial italic text-[1.12em] ${theme.roseAccent}`}>
                    {copy.about.p1Accent}
                  </span>{' '}
                  {copy.about.p2}{' '}
                  <span className={`font-editorial italic text-[1.12em] ${theme.roseAccent}`}>
                    {copy.about.p2Accent}
                  </span>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-12 items-end">
              <div className="lg:col-span-5 min-w-0">
                <div className="overflow-hidden rounded-3xl sm:rounded-[2rem] bg-[#EAE3DF] dark:bg-[#22181B] outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/clinic-sanctuary.jpg"
                    alt={copy.about.imgAlt}
                    loading="lazy"
                    className="aspect-[4/3] w-full object-cover"
                  />
                </div>
              </div>

              <div className="lg:col-span-5 lg:col-start-7 space-y-5 min-w-0">
                <div className={`inline-flex items-center gap-2 text-xs font-medium ${theme.roseLabel}`}>
                  <ShieldCheck className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                  <span>{copy.about.badge}</span>
                </div>
                <p className={`text-sm sm:text-base leading-relaxed text-pretty ${theme.textMuted}`}>
                  {copy.about.body}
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
            SECTION 3 — SERVICES (#layanan) — 3 SYNCHRONIZED ~0.5s TRANSITIONS
            1) Dark curtain sweeps UP from bottom to top (translate-y-full -> 0)
            2) Illustration shrinks & dissolves diagonally to top-left
            3) Action label (non-split!) + description glide in from (+) direction
        ================================================================ */}
        <section
          id="layanan"
          className={`scroll-mt-20 w-full py-12 sm:py-24 lg:py-32 ${
            darkMode
              ? 'bg-[linear-gradient(180deg,#120E0F_0%,#1A1517_8%,#1A1517_92%,#120E0F_100%)]'
              : 'bg-[linear-gradient(180deg,#FAF7F5_0%,#EFECE9_8%,#EFECE9_92%,#FAF7F5_100%)]'
          }`}
        >
          <div className={`${containerClass} space-y-10 sm:space-y-14 lg:space-y-16`}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
              <div className="lg:col-span-3 lg:pt-2">
                <span className={`block text-xs font-medium ${theme.roseLabel}`}>
                  {copy.services.eyebrow}
                </span>
              </div>
              <div className="lg:col-span-9 space-y-3 sm:space-y-4">
                <h2 className="text-3xl sm:text-5xl lg:text-[58px] font-medium leading-[1.06] tracking-[-0.025em] text-balance">
                  {copy.services.titleLine1}{' '}
                  <span className="block">
                    {copy.services.titlePrefix}{' '}
                    <span className={`font-editorial italic font-normal text-[1.14em] ${theme.roseAccent}`}>
                      {copy.services.titleAccent}
                    </span>
                  </span>
                </h2>
                <p className={`max-w-xl text-sm leading-relaxed text-pretty ${theme.textMuted}`}>
                  {copy.services.subtitle}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 lg:gap-6">
              {copy.services.items.map((item) => {
                const isSelected = activeServiceNum === item.num
                return (
                  <article
                    key={item.num}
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
                    className={`group relative overflow-hidden rounded-3xl min-h-[248px] sm:min-h-[300px] lg:min-h-[318px] p-5 sm:p-7 flex flex-col justify-between cursor-pointer select-none border transition-colors duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${item.gridSlot} ${
                      darkMode
                        ? 'bg-[#20191C] border-[#F6EFEA]/[0.08] text-[#F6EFEA] hover:border-[#E5A6A6]/35'
                        : 'bg-[#FFFDFC] border-[#221A1B]/[0.07] text-[#221A1B] hover:border-[#221A1B] shadow-[0_14px_32px_-24px_rgba(34,26,27,0.16)]'
                    }`}
                  >
                    {/* Transition (1): Bottom-to-Top Dark Curtain Wipe (~0.5s) */}
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-0 z-0 bg-[#221A1B] dark:bg-[#2B1F23] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                        isSelected
                          ? 'translate-y-0'
                          : 'translate-y-full group-hover:translate-y-0 group-focus-within:translate-y-0'
                      }`}
                    />

                    {/* Top Row: Transition (2) Diagonal Top-Left Shrink+Fade + Transition (3) Action from (+) */}
                    <div className="relative z-10 flex items-start justify-between gap-3">
                      <div
                        className={`w-24 h-18 sm:w-32 sm:h-24 rounded-2xl overflow-hidden shrink-0 origin-top-left transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                          isSelected
                            ? 'scale-[0.4] -translate-x-4 -translate-y-4 opacity-0'
                            : 'scale-100 translate-x-0 translate-y-0 opacity-100 group-hover:scale-[0.4] group-hover:-translate-x-4 group-hover:-translate-y-4 group-hover:opacity-0 group-focus-within:scale-[0.4] group-focus-within:-translate-x-4 group-focus-within:-translate-y-4 group-focus-within:opacity-0'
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
                        <Link
                          href="/patient/login"
                          onClick={(e) => e.stopPropagation()}
                          className={`inline-flex min-h-8 items-center gap-1 text-xs font-medium whitespace-nowrap text-[#E5A6A6] hover:text-[#F4DADA] transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                            isSelected
                              ? 'opacity-100 translate-x-0 pointer-events-auto'
                              : 'opacity-0 translate-x-5 pointer-events-none group-hover:opacity-100 group-hover:translate-x-0 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:translate-x-0 group-focus-within:pointer-events-auto'
                          }`}
                        >
                          <span>{copy.services.actionLabel}</span>
                          <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                        </Link>
                        <span
                          aria-hidden="true"
                          className={`font-mono-tech text-xs transition-colors duration-500 ${
                            isSelected
                              ? 'text-[#E5A6A6]'
                              : `${theme.textSubtle} group-hover:text-[#E5A6A6]`
                          }`}
                        >
                          ( + )
                        </span>
                      </div>
                    </div>

                    {/* Bottom Content: Title rises smoothly + Description glides in synced (~0.5s) */}
                    <div className="relative z-10 mt-auto pt-3">
                      <div
                        className={`transition-[transform,color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                          isSelected
                            ? '-translate-y-2 text-[#FAF7F5]'
                            : 'translate-y-0 group-hover:-translate-y-2 group-hover:text-[#FAF7F5] group-focus-within:-translate-y-2 group-focus-within:text-[#FAF7F5]'
                        }`}
                      >
                        <span
                          className={`block font-mono-tech text-xs font-medium tabular-nums transition-colors duration-500 ${
                            isSelected
                              ? 'text-[#E5A6A6]'
                              : `${theme.roseLabel} group-hover:text-[#E5A6A6]`
                          }`}
                        >
                          {item.num}
                        </span>
                        <h3 className="mt-1 text-lg sm:text-2xl font-medium leading-snug tracking-tight">
                          {item.lead}{' '}
                          <span
                            className={`font-editorial italic font-normal text-[1.14em] transition-colors duration-500 ${
                              isSelected
                                ? 'text-[#F0BABA]'
                                : `${theme.roseAccent} group-hover:text-[#F0BABA]`
                            }`}
                          >
                            {item.accent}
                          </span>
                        </h3>
                      </div>

                      <div
                        className={`grid transition-[grid-template-rows,opacity,transform,margin] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                          isSelected
                            ? 'grid-rows-[1fr] opacity-100 translate-y-0 mt-1.5'
                            : 'grid-rows-[0fr] opacity-0 translate-y-2 mt-0 group-hover:grid-rows-[1fr] group-hover:opacity-100 group-hover:translate-y-0 group-hover:mt-1.5 group-focus-within:grid-rows-[1fr] group-focus-within:opacity-100 group-focus-within:translate-y-0 group-focus-within:mt-1.5'
                        }`}
                      >
                        <div className="overflow-hidden">
                          <p className="text-xs sm:text-sm leading-relaxed text-pretty text-[#E5D8DA]">
                            {item.desc}
                          </p>
                        </div>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          </div>
        </section>

        {/* ================================================================
            SECTION 4 — WHY US (#keunggulan) — RESPONSIVE "BIANG LALA" STACK
            As next card rises smoothly on scroll, previous card gently sinks &
            recedes in real time without getting stuck or colliding text.
        ================================================================ */}
        <section
          ref={whySectionRef}
          id="keunggulan"
          className="scroll-mt-20 w-full py-12 sm:py-24 lg:py-32"
        >
          <div className={`${containerClass} space-y-10 sm:space-y-14 lg:space-y-16`}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
              <div className="lg:col-span-3 lg:pt-2">
                <span className={`block text-xs font-medium ${theme.roseLabel}`}>
                  {copy.why.eyebrow}
                </span>
              </div>
              <div className="lg:col-span-9 space-y-3 sm:space-y-4">
                <h2 className="text-3xl sm:text-5xl lg:text-[58px] font-medium leading-[1.06] tracking-[-0.025em] text-balance">
                  <span className={`font-editorial italic font-normal text-[1.14em] ${theme.roseAccent}`}>
                    {copy.why.titleAccent}
                  </span>{' '}
                  <span className="block">{copy.why.titleLine2}</span>
                </h2>
                <p className={`max-w-xl text-sm leading-relaxed text-pretty ${theme.textMuted}`}>
                  {copy.why.subtitle}
                </p>
              </div>
            </div>

            <div className="space-y-5 sm:space-y-8 md:space-y-14 pb-4">
              {/* Ferris-Wheel Card (01) */}
              <div ref={card1Ref} className="md:sticky md:top-24 z-10">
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
                          {copy.why.card1.tag}
                        </span>
                        <h3 className="text-xl sm:text-3xl lg:text-4xl font-medium tracking-tight">
                          {copy.why.card1.title}
                        </h3>
                        <p className={`max-w-xl text-sm sm:text-base leading-relaxed text-pretty ${theme.textMuted}`}>
                          {copy.why.card1.desc}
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
                      <div className="overflow-hidden rounded-2xl bg-[#EAE3DF] dark:bg-[#22181B] outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src="/images/clinic-sanctuary.jpg"
                          alt={copy.why.card1.imgAlt}
                          loading="lazy"
                          className="aspect-[16/10] w-full object-cover"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Ferris-Wheel Card (02) */}
              <div ref={card2Ref} className="md:sticky md:top-28 z-20">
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
                          <span>{copy.why.card2.tag}</span>
                        </span>
                        <h3 className="text-xl sm:text-3xl lg:text-4xl font-medium tracking-tight">
                          {copy.why.card2.title}
                        </h3>
                        <p className={`max-w-xl text-sm sm:text-base leading-relaxed text-pretty ${theme.textMuted}`}>
                          {copy.why.card2.desc}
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
                            {copy.why.card2.tokenLabel}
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
              <div ref={card3Ref} className="md:sticky md:top-32 z-30">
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
                          <span>{copy.why.card3.tag}</span>
                        </span>
                        <h3 className="text-xl sm:text-3xl lg:text-4xl font-medium tracking-tight">
                          {copy.why.card3.title}
                        </h3>
                        <p className={`max-w-md text-sm sm:text-base leading-relaxed text-pretty ${theme.textMuted}`}>
                          {copy.why.card3.desc}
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
                              <span className="text-sm font-medium">{activeTooth.name}</span>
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
                              {activeTooth.note}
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
        ================================================================ */}
        <section
          id="pengalaman"
          className={`scroll-mt-20 w-full py-12 sm:py-24 lg:py-28 ${
            darkMode
              ? 'bg-[linear-gradient(180deg,#120E0F_0%,#191416_10%,#191416_90%,#120E0F_100%)]'
              : 'bg-[linear-gradient(180deg,#FAF7F5_0%,#EFECE9_10%,#EFECE9_90%,#FAF7F5_100%)]'
          }`}
        >
          <div className={`${containerClass} space-y-10 sm:space-y-14`}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
              <div className="lg:col-span-3 lg:pt-2">
                <span className={`block text-xs font-medium ${theme.roseLabel}`}>
                  {copy.experience.eyebrow}
                </span>
              </div>
              <div className="lg:col-span-9 space-y-3">
                <h2 className="text-3xl sm:text-5xl lg:text-[54px] font-medium leading-[1.06] tracking-[-0.025em] text-balance">
                  {copy.experience.titleLine1}
                  <span className={`block font-editorial italic font-normal text-[1.14em] ${theme.roseAccent}`}>
                    {copy.experience.titleAccent}
                  </span>
                </h2>
                <p className={`max-w-xl text-sm leading-relaxed text-pretty ${theme.textMuted}`}>
                  {copy.experience.subtitle}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 lg:gap-6">
              <div className="overflow-hidden rounded-3xl aspect-[16/10] md:aspect-auto md:min-h-[240px] bg-[#EAE3DF] dark:bg-[#22181B] outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/clinic-sanctuary.jpg"
                  alt={copy.experience.clinicImgAlt}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </div>

              {copy.experience.notes.slice(0, 2).map((note) => (
                <article
                  key={note.name}
                  className={`rounded-3xl p-5 sm:p-7 flex flex-col justify-between gap-5 border ${
                    darkMode
                      ? 'bg-[#20191C] border-[#F6EFEA]/[0.08]'
                      : 'bg-[#FFFDFC] border-[#221A1B]/[0.06] shadow-[0_12px_28px_-20px_rgba(34,26,27,0.12)]'
                  }`}
                >
                  <div className="space-y-3.5">
                    <div className="flex items-center gap-1" aria-hidden="true">
                      {[0, 1, 2, 3, 4].map((idx) => (
                        <Star
                          key={idx}
                          className={`w-3.5 h-3.5 fill-current ${theme.roseAccent}`}
                          strokeWidth={1.5}
                        />
                      ))}
                    </div>
                    <p className={`text-sm sm:text-base leading-relaxed text-pretty ${theme.text}`}>
                      “{note.quote}”
                    </p>
                  </div>
                  <div className={`pt-3.5 border-t ${theme.hairline}`}>
                    <span className="block text-sm font-medium">{note.name}</span>
                    <span className={`block text-xs ${theme.textMuted}`}>{note.treatment}</span>
                  </div>
                </article>
              ))}

              {copy.experience.notes.slice(2, 4).map((note) => (
                <article
                  key={note.name}
                  className={`rounded-3xl p-5 sm:p-7 flex flex-col justify-between gap-5 border ${
                    darkMode
                      ? 'bg-[#20191C] border-[#F6EFEA]/[0.08]'
                      : 'bg-[#FFFDFC] border-[#221A1B]/[0.06] shadow-[0_12px_28px_-20px_rgba(34,26,27,0.12)]'
                  }`}
                >
                  <div className="space-y-3.5">
                    <div className="flex items-center gap-1" aria-hidden="true">
                      {[0, 1, 2, 3, 4].map((idx) => (
                        <Star
                          key={idx}
                          className={`w-3.5 h-3.5 fill-current ${theme.roseAccent}`}
                          strokeWidth={1.5}
                        />
                      ))}
                    </div>
                    <p className={`text-sm sm:text-base leading-relaxed text-pretty ${theme.text}`}>
                      “{note.quote}”
                    </p>
                  </div>
                  <div className={`pt-3.5 border-t ${theme.hairline}`}>
                    <span className="block text-sm font-medium">{note.name}</span>
                    <span className={`block text-xs ${theme.textMuted}`}>{note.treatment}</span>
                  </div>
                </article>
              ))}

              <div className="overflow-hidden rounded-3xl aspect-[16/10] md:aspect-auto md:min-h-[240px] bg-[#221719] outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/closing-smile.jpg"
                  alt={copy.experience.smileImgAlt}
                  loading="lazy"
                  className="h-full w-full object-cover object-[70%_25%]"
                />
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            SECTION 6 — DOCTOR SPOTLIGHT (#dokter)
        ================================================================ */}
        <section id="dokter" className="scroll-mt-20 w-full py-12 sm:py-24 lg:py-28">
          <div className={`${containerClass} space-y-10 sm:space-y-14`}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-start">
              <div className="lg:col-span-2 lg:pt-2">
                <span className={`block text-xs font-medium ${theme.roseLabel}`}>
                  {copy.doctor.eyebrow}
                </span>
              </div>
              <div className="lg:col-span-10">
                <p className="text-xl sm:text-4xl lg:text-[44px] font-normal leading-[1.24] sm:leading-[1.22] tracking-[-0.02em] text-pretty">
                  {copy.doctor.statementLead}{' '}
                  <span className={`font-editorial italic text-[1.12em] ${theme.roseAccent}`}>
                    {copy.doctor.statementAccent}
                  </span>{' '}
                  {copy.doctor.statementEnd}
                </p>
              </div>
            </div>

            <div className={`pt-8 sm:pt-12 border-t ${theme.hairline} grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-12 items-stretch`}>
              <div className="lg:col-span-4 flex flex-col justify-between gap-6 min-w-0">
                <div>
                  <span className={`block font-editorial italic text-xl sm:text-2xl ${theme.roseAccent}`}>
                    drg.
                  </span>
                  <h3 className="text-3xl sm:text-4xl lg:text-5xl font-medium tracking-tight leading-tight">
                    Salsabila
                  </h3>
                  <p className={`mt-1 text-xs sm:text-sm ${theme.textMuted}`}>
                    {copy.doctor.role}
                  </p>
                </div>

                <div className="space-y-2">
                  <span className={`block text-xs ${theme.textSubtle}`}>
                    {copy.doctor.specLabel}
                  </span>
                  <div className="flex flex-wrap gap-2 text-xs">
                    {copy.doctor.specs.map((spec) => (
                      <span
                        key={spec}
                        className={`rounded-full px-3 py-1 border ${theme.hairline} ${theme.textMuted}`}
                      >
                        {spec}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-4 min-w-0">
                <div className="overflow-hidden rounded-3xl sm:rounded-[2rem] bg-[#EAE3DF] dark:bg-[#22181B] outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10 max-w-sm lg:max-w-none mx-auto">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/doctor-salsabila.jpg"
                    alt={copy.doctor.imgAlt}
                    loading="lazy"
                    className="aspect-square w-full object-cover object-top"
                  />
                </div>
              </div>

              <div className="lg:col-span-4 flex flex-col justify-between gap-6 min-w-0">
                <div className="space-y-4 sm:space-y-5">
                  <p className={`text-sm sm:text-base leading-relaxed text-pretty ${theme.textMuted}`}>
                    {copy.doctor.bio}
                  </p>
                  <div className="space-y-2 text-xs sm:text-sm">
                    {copy.doctor.standards.map((std) => (
                      <div key={std} className={`flex items-center gap-2 ${theme.textMuted}`}>
                        <CheckCircle2 className={`w-4 h-4 shrink-0 ${theme.roseAccent}`} strokeWidth={1.6} />
                        <span>{std}</span>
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
          className={`scroll-mt-20 w-full border-t ${theme.hairline} py-12 sm:py-24`}
        >
          <div className={containerClass}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16 items-start">
              <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-3 sm:space-y-4">
                <span className={`block text-xs font-medium ${theme.roseLabel}`}>
                  {copy.faq.eyebrow}
                </span>
                <h2 className="text-2xl sm:text-4xl lg:text-[42px] font-medium leading-[1.1] tracking-[-0.02em] text-balance">
                  {copy.faq.titleLead}{' '}
                  <span className={`font-editorial italic font-normal text-[1.12em] ${theme.roseAccent}`}>
                    {copy.faq.titleAccent}
                  </span>
                </h2>
                <p className={`text-xs sm:text-sm leading-relaxed text-pretty ${theme.textMuted}`}>
                  {copy.faq.subtitle}
                </p>
              </div>

              <div className={`lg:col-span-8 border-t ${theme.hairline} divide-y ${theme.divideHairline}`}>
                {copy.faq.items.map((item) => {
                  const isOpen = openFaqNum === item.num
                  return (
                    <div key={item.num} className="py-4 sm:py-6">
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
                            {item.question}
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
                        {item.answer}
                      </SmoothFaqBody>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            SECTION 8 — CLOSING BANNER & COMPACT EDITORIAL FOOTER
        ================================================================ */}
        <section className="relative w-full min-h-[360px] sm:min-h-[480px] bg-[#221719] text-[#FAF7F5] flex items-center overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/closing-smile.jpg"
            alt={copy.closing.imgAlt}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover object-[72%_25%] sm:object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#1A1113]/92 via-[#1A1113]/68 to-[#1A1113]/20 sm:via-[#1A1113]/56 sm:to-transparent"
          />

          <div className={`relative z-10 w-full ${containerClass} py-12 sm:py-22`}>
            <div className="max-w-2xl space-y-5 sm:space-y-6">
              <span className="block text-xs font-medium text-[#E5A6A6]">
                Salsabila Dental Clinic
              </span>
              <h2 className="text-3xl sm:text-5xl lg:text-[66px] font-medium leading-[1.04] tracking-[-0.028em] text-balance text-[#FAF7F5]">
                {copy.closing.titleLine1}
                <span className="block font-editorial italic font-normal text-[#F0BABA] text-[1.12em]">
                  {copy.closing.titleAccent}
                </span>
              </h2>
              <div className="sm:pl-14 lg:pl-20 max-w-xl space-y-4 sm:space-y-5">
                <p className="text-sm sm:text-base leading-relaxed text-pretty text-[#E8DCDD]">
                  {copy.closing.subtitle}
                </p>

                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3.5">
                  <button
                    type="button"
                    onClick={() => router.push('/patient/login')}
                    className="group inline-flex min-h-12 w-full sm:w-auto items-center justify-between sm:justify-center gap-3 pl-5 sm:pl-6 pr-2.5 py-2 rounded-full bg-[#E5A6A6] hover:bg-[#ECB8B8] text-[#140D0E] text-sm font-medium transition-[background-color,transform] duration-200 active:scale-[0.97] motion-reduce:active:scale-100 cursor-pointer"
                  >
                    <WaveText text={copy.closing.primaryCta} switchKey={langEpoch} />
                    <span
                      aria-hidden="true"
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#140D0E]/12 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none"
                    >
                      <ArrowUpRight className="w-4 h-4" strokeWidth={1.75} />
                    </span>
                  </button>

                  <Link
                    href="/pasien"
                    className="group inline-flex min-h-12 w-full sm:w-auto items-center justify-center gap-2 px-5 sm:px-6 py-3 rounded-full border border-[#FAF7F5]/30 bg-[#1A1113]/45 hover:bg-[#1A1113]/70 text-[#FAF7F5] text-sm font-medium transition-[background-color,border-color,transform] duration-200 active:scale-[0.97] motion-reduce:active:scale-100"
                  >
                    <WaveText text={copy.closing.secondaryCta} switchKey={langEpoch} />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* COMPACT AIRY FOOTER — Comfortable in Light & Dark Mode */}
        <footer
          className={`mt-auto w-full border-t ${theme.hairline} ${
            darkMode ? 'bg-[#120E0F]' : 'bg-[#FAF7F5]'
          }`}
        >
          <div className={`${containerClass} py-10 sm:py-16 space-y-8 sm:space-y-10`}>
            <div className="grid grid-cols-2 md:grid-cols-12 gap-8 items-start">
              <div className="col-span-2 md:col-span-6 space-y-2.5">
                <SanctuaryBrand href="/" />
                <p className={`max-w-md text-xs sm:text-sm leading-relaxed text-pretty ${theme.textMuted}`}>
                  {copy.footer.tagline}
                </p>
              </div>

              <div className="col-span-1 md:col-span-3 space-y-2 text-xs">
                <span className={`block font-medium ${theme.textSubtle}`}>
                  {copy.footer.navTitle}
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
                  {copy.footer.accessTitle}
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
              <span>{copy.footer.copyrightRight}</span>
            </div>
          </div>
        </footer>
      </main>

      <WhatsAppHelpFab theme={theme} open={waOpen} setOpen={setWaOpen} />
    </div>
  )
}
