'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useRouter } from 'next/navigation'
import { Check } from 'lucide-react'
import QueueCallAlertModal from '@/components/patient/QueueCallAlertModal'
import {
  announceClinicCall,
  playSoftClinicChime,
  unlockClinicAudio,
  warmClinicVoices,
} from '@/lib/clinic-voice'
import type { PortalOverview } from '@/types/patient-portal'

type PatientPortalContextValue = {
  overview: PortalOverview | null
  loading: boolean
  soundEnabled: boolean
  toggleSound: () => void
  refresh: () => Promise<void>
  showNotice: (message: string) => void
}

const PatientPortalContext = createContext<PatientPortalContextValue | null>(null)

export function usePatientPortal(): PatientPortalContextValue {
  const value = useContext(PatientPortalContext)
  if (!value) throw new Error('usePatientPortal must be used inside PatientPortalProvider')
  return value
}

type Notice = { id: number; message: string }

type CallAlertState = {
  open: boolean
  queueLabel: string
  patientName: string
  isRecall: boolean
}

export default function PatientPortalProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [overview, setOverview] = useState<PortalOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [soundEnabled, setSoundEnabled] = useState(false)
  const [callAlert, setCallAlert] = useState<CallAlertState>({
    open: false,
    queueLabel: '',
    patientName: '',
    isRecall: false,
  })

  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastNotice = useRef<{ message: string; at: number } | null>(null)
  const lastCallSignature = useRef<string | null>(null)
  const lastCalledQueueId = useRef<number | null>(null)
  const initializedRef = useRef(false)

  const showNotice = useCallback((message: string) => {
    const now = Date.now()
    if (
      lastNotice.current &&
      lastNotice.current.message === message &&
      now - lastNotice.current.at < 2000
    ) {
      return
    }
    lastNotice.current = { message, at: now }
    setNotice({ id: now, message })
    if (noticeTimer.current) clearTimeout(noticeTimer.current)
    noticeTimer.current = setTimeout(() => setNotice(null), 2800)
  }, [])

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('salsa_patient_sound', next ? '1' : '0')
      }
      if (next) {
        unlockClinicAudio()
        playSoftClinicChime()
        showNotice('Suara panggilan otomatis aktif di HP Anda')
      } else {
        showNotice('Suara panggilan otomatis dimatikan')
      }
      return next
    })
  }, [showNotice])

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/portal/overview', { cache: 'no-store' })
      if (res.status === 401) {
        router.replace('/pasien/masuk')
        return
      }
      if (!res.ok) return
      const data = await res.json()
      if (data.success) setOverview(data.data)
    } catch {
      // Keep the last snapshot; the portal stays usable on flaky connections.
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    warmClinicVoices()
    if (typeof window !== 'undefined' && sessionStorage.getItem('salsa_patient_sound') === '1') {
      setSoundEnabled(true)
    }
  }, [])

  // Detect live CALLED & Recall transitions (including updated calledAt from "Panggil Ulang")
  useEffect(() => {
    if (!overview) return
    const q = overview.activeQueue

    if (!q || q.status !== 'CALLED') {
      initializedRef.current = true
      if (!q) {
        lastCallSignature.current = null
        lastCalledQueueId.current = null
      }
      return
    }

    const signature = `${q.id}:${q.calledAt || 'called'}`
    if (lastCallSignature.current === signature) {
      initializedRef.current = true
      return
    }

    const isRecall = initializedRef.current && lastCalledQueueId.current === q.id
    lastCallSignature.current = signature
    lastCalledQueueId.current = q.id
    initializedRef.current = true

    const patientName = overview.patient?.name || ''
    setCallAlert({
      open: true,
      queueLabel: q.label,
      patientName,
      isRecall,
    })

    // Always vibrate & attempt soft female voice announcement (works seamlessly
    // on desktop & when patient tapped "Aktifkan Suara Panggilan" on mobile).
    announceClinicCall(q.label, patientName, { vibrate: true, isRecall })
  }, [overview])

  const hasActiveQueue = Boolean(overview?.activeQueue)

  useEffect(() => {
    let active = true
    const run = () => {
      if (active && !document.hidden) void refresh()
    }
    void refresh()
    // Poll briskly (5s) when patient has an active queue today, calmly (15s) otherwise.
    const intervalMs = hasActiveQueue ? 5000 : 15000
    const interval = setInterval(run, intervalMs)
    const onVisible = () => {
      if (!document.hidden && active) void refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      active = false
      clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
      if (noticeTimer.current) clearTimeout(noticeTimer.current)
    }
  }, [refresh, hasActiveQueue])

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    navigator.serviceWorker.register('/patient-sw.js').catch(() => {
      // Installability and push are enhancements; the portal works without them.
    })
  }, [])

  const value = useMemo(
    () => ({ overview, loading, soundEnabled, toggleSound, refresh, showNotice }),
    [overview, loading, soundEnabled, toggleSound, refresh, showNotice]
  )

  return (
    <PatientPortalContext.Provider value={value}>
      {children}

      <QueueCallAlertModal
        open={callAlert.open}
        queueLabel={callAlert.queueLabel}
        patientName={callAlert.patientName}
        isRecall={callAlert.isRecall}
        onClose={() => setCallAlert((prev) => ({ ...prev, open: false }))}
      />

      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed inset-x-0 z-[420] flex justify-center px-5"
        style={{ top: 'calc(env(safe-area-inset-top, 0px) + 0.7rem)' }}
      >
        <div
          key={notice?.id ?? 'empty'}
          className={`flex max-w-[92vw] items-center gap-2.5 rounded-full border border-white/10 bg-[#1B1517]/95 px-4 py-2.5 text-xs font-medium text-[#F6EFEA] shadow-[0_18px_40px_-14px_rgba(0,0,0,0.55)] backdrop-blur-xl transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none ${
            notice ? 'translate-y-0 scale-100 opacity-100' : '-translate-y-3 scale-95 opacity-0'
          }`}
        >
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E5A6A6]/20 text-[#E5A6A6]">
            <Check className="h-3 w-3" />
          </span>
          <span className="min-w-0 truncate">{notice?.message || ' '}</span>
        </div>
      </div>
    </PatientPortalContext.Provider>
  )
}
