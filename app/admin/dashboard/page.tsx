'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  FileText,
  RotateCcw,
  Settings,
  ShieldAlert,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  DangerConfirmModal,
  useDarkMode,
  type DangerConfirmState,
} from '@/components/ui/sanctuary'
import AdminSidebar from '@/components/admin/AdminSidebar'
import QueueWorkspace from '@/components/admin/QueueWorkspace'
import QueueModals from '@/components/admin/QueueModals'
import EmrWorkspace from '@/components/admin/EmrWorkspace'
import FinanceWorkspace, { type ReconcileHistoryItem } from '@/components/admin/FinanceWorkspace'
import FinanceModals from '@/components/admin/FinanceModals'
import AuditLogWorkspace from '@/components/admin/AuditLogWorkspace'
import SettingsWorkspace, { type DriveStorageState } from '@/components/admin/SettingsWorkspace'
import { formatQueueNumber, formatRupiah } from '@/lib/ui-theme'
import { clinicDateString } from '@/lib/clinic-date'
import { createAdminDemoState } from '@/lib/admin-demo-data'
import {
  type AuditEntry,
  type FinanceAnalyticsPayload,
  type FinanceDemoScenario,
  type PatientItem,
  type QueueItem,
  type TransactionItem,
  type VisitItem,
} from '@/lib/dashboard-types'

const TABS = [
  { id: 'antrian', label: 'Antrean', icon: Users, pref: 'Queue' },
  { id: 'emr', label: 'EMR', icon: FileText, pref: 'EMR' },
  { id: 'keuangan', label: 'Keuangan', icon: Wallet, pref: 'Finance' },
  { id: 'audit', label: 'Audit Log', icon: ShieldAlert, pref: 'AuditLog' },
  { id: 'pengaturan', label: 'Pengaturan', icon: Settings, pref: 'Settings' },
] as const

type TabId = (typeof TABS)[number]['id']
type Operator = 'Drg. Salsabila' | 'Admin Resepsionis'

const AUDIT_ACTIONS = [
  { value: 'ALL', label: 'Semua Aksi' },
  { value: 'CREATE_QUEUE', label: 'Registrasi Antrean' },
  { value: 'CALL_QUEUE', label: 'Panggil Antrean' },
  { value: 'COMPLETE_QUEUE', label: 'Selesaikan Antrean' },
  { value: 'CREATE_EMR', label: 'Simpan Rekam Medis' },
  { value: 'UPDATE_EMR', label: 'Perbarui Rekam Medis' },
  { value: 'CONFIRM_TRANSACTION', label: 'Konfirmasi Pembayaran' },
  { value: 'RECONCILE', label: 'Rekonsiliasi Harian' },
  { value: 'SWITCH_OPERATOR', label: 'Ganti Operator' },
  { value: 'UPDATE_CLINIC_STATUS', label: 'Perbarui Status Klinik' },
  { value: 'LOGIN', label: 'Masuk' },
  { value: 'LOGOUT', label: 'Keluar' },
]

const AUDIT_ACTION_LABELS: Record<string, string> = Object.fromEntries(
  AUDIT_ACTIONS.map((item) => [item.value, item.label])
)

type PublicQueueStats = {
  servingNumber: string | null
  waitingCount: number
  totalToday: number
}

function todayInput() {
  return clinicDateString()
}

function digitsOnly(value: string) {
  return value.replace(/\D/g, '')
}

function deriveQueueStats(list: QueueItem[]): PublicQueueStats {
  const called = list.find((q) => q.status === 'CALLED')
  const waitingCount = list.filter((q) => q.status === 'WAITING').length
  return {
    servingNumber: called ? formatQueueNumber(called.queueNumber) : null,
    waitingCount,
    totalToday: list.length,
  }
}

export default function AdminDashboardPage() {
  const router = useRouter()
  const { theme } = useDarkMode()

  const [authChecked, setAuthChecked] = useState(false)
  const [isDemo, setIsDemo] = useState(false)
  const [adminUsername, setAdminUsername] = useState('Admin')
  const [clinicOpen, setClinicOpen] = useState(true)
  const [savingClinicStatus, setSavingClinicStatus] = useState(false)
  const [activeOperator, setActiveOperator] = useState<Operator>('Drg. Salsabila')
  const [activeTab, setActiveTab] = useState<TabId>('antrian')
  const [hiddenMenus, setHiddenMenus] = useState<string[]>([])

  // Queues
  const [queues, setQueues] = useState<QueueItem[]>([])
  const [publicStats, setPublicStats] = useState<PublicQueueStats>({
    servingNumber: null,
    waitingCount: 0,
    totalToday: 0,
  })
  const [loadingQueues, setLoadingQueues] = useState(true)
  const [queueError, setQueueError] = useState('')
  const [queueSearch, setQueueSearch] = useState('')

  // Demo-only local EMR & Finance stores
  const [demoPatients, setDemoPatients] = useState<PatientItem[]>([])
  const [demoVisitsByPatient, setDemoVisitsByPatient] = useState<Record<number, VisitItem[]>>({})
  const [demoScenario, setDemoScenario] = useState<FinanceDemoScenario>('growth')
  const [demoTrxByScenario, setDemoTrxByScenario] = useState<
    Record<FinanceDemoScenario, TransactionItem[]> | null
  >(null)
  const [demoAnalyticsByScenario, setDemoAnalyticsByScenario] = useState<
    Record<FinanceDemoScenario, FinanceAnalyticsPayload> | null
  >(null)

  // Registration
  const [regType, setRegType] = useState<'manual' | 'online' | null>(null)
  const [regForm, setRegForm] = useState({ name: '', phone: '', email: '', complaint: '' })
  const [regError, setRegError] = useState('')
  const [registering, setRegistering] = useState(false)
  const [ticket, setTicket] = useState<{ queueNo: string; name: string; code?: string | null } | null>(null)
  const [copiedToken, setCopiedToken] = useState(false)

  // EMR
  const [emrSeed, setEmrSeed] = useState<{
    patient: PatientItem
    queueId: number
    nonce: number
  } | null>(null)

  // Finance
  const [transactions, setTransactions] = useState<TransactionItem[]>([])
  const [financeLoading, setFinanceLoading] = useState(false)
  const [financeAnalytics, setFinanceAnalytics] = useState<FinanceAnalyticsPayload | null>(null)
  const [analyticsLoading, setAnalyticsLoading] = useState(false)
  const [financeTab, setFinanceTab] = useState<'pending' | 'confirmed'>('pending')
  const [financeSubView, setFinanceSubView] = useState<'overview' | 'reconcile'>('overview')
  const [paymentTarget, setPaymentTarget] = useState<TransactionItem | null>(null)
  const [invoiceTarget, setInvoiceTarget] = useState<TransactionItem | null>(null)
  const [payAmount, setPayAmount] = useState('')
  const [payMethod, setPayMethod] = useState<'CASH' | 'TRANSFER'>('CASH')
  const [payProof, setPayProof] = useState<File | null>(null)
  const [paying, setPaying] = useState(false)
  const [physicalCash, setPhysicalCash] = useState('')
  const [reconcileNotes, setReconcileNotes] = useState('')
  const [reconcileHistory, setReconcileHistory] = useState<ReconcileHistoryItem[]>([])
  const [reconcileConfirmOpen, setReconcileConfirmOpen] = useState(false)
  const [reconciling, setReconciling] = useState(false)

  // Audit
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([])
  const [auditLoading, setAuditLoading] = useState(false)
  const [auditFrom, setAuditFrom] = useState('')
  const [auditTo, setAuditTo] = useState('')
  const [auditAction, setAuditAction] = useState('ALL')
  const [auditAdmin, setAuditAdmin] = useState('')
  const [auditNonce, setAuditNonce] = useState(0)

  // Settings
  const [draftPrefs, setDraftPrefs] = useState({
    antrian: true,
    emr: true,
    keuangan: true,
    audit: true,
  })
  const [savingPrefs, setSavingPrefs] = useState(false)
  const [driveStorage, setDriveStorage] = useState<DriveStorageState>(null)
  const [storageError, setStorageError] = useState(false)
  const [storageLoading, setStorageLoading] = useState(false)
  const [gdriveConnected, setGdriveConnected] = useState(false)
  const [demoPortalEnabled, setDemoPortalEnabled] = useState(true)
  const [savingDemoToggle, setSavingDemoToggle] = useState(false)
  const [zipBusy, setZipBusy] = useState(false)
  const [cloudBackupBusy, setCloudBackupBusy] = useState(false)
  const [restoreOpen, setRestoreOpen] = useState(false)
  const [restoreCode, setRestoreCode] = useState('')
  const [restoreFile, setRestoreFile] = useState<File | null>(null)
  const [restoreStatus, setRestoreStatus] = useState('')
  const [restoring, setRestoring] = useState(false)

  const [dangerConfirm, setDangerConfirm] = useState<DangerConfirmState>(null)
  const audioRef = useRef<AudioContext | null>(null)

  const visibleTabs = useMemo(
    () => TABS.filter((tab) => tab.id === 'pengaturan' || !hiddenMenus.includes(tab.pref)),
    [hiddenMenus]
  )

  const handleUnauthorized = useCallback(() => {
    router.replace('/admin/login')
  }, [router])

  const handleTabChange = useCallback((nextTab: TabId) => {
    setActiveTab(nextTab)
    if (typeof window !== 'undefined') {
      const nextUrl =
        nextTab === 'antrian' ? '/admin/dashboard' : `/admin/dashboard?tab=${nextTab}`
      window.history.replaceState({}, '', nextUrl)
    }
  }, [])

  const pushDemoAudit = useCallback(
    (action: string, detail: string) => {
      setAuditLogs((prev) => [
        {
          id: Date.now() + Math.floor(Math.random() * 1000),
          timestamp: new Date().toISOString(),
          admin: activeOperator,
          action,
          detail,
          status: 'Berhasil',
        },
        ...prev,
      ])
    },
    [activeOperator]
  )

  const hydrateDemoSandbox = useCallback((showToast = false) => {
    const demo = createAdminDemoState()
    setClinicOpen(demo.clinicOpen)
    setDemoPortalEnabled(demo.demoPortalEnabled)
    setQueues(demo.queues)
    setPublicStats(deriveQueueStats(demo.queues))
    setLoadingQueues(false)
    setQueueError('')
    setDemoPatients(demo.patients)
    setDemoVisitsByPatient(demo.visitsByPatient)
    setDemoScenario('growth')
    setDemoTrxByScenario(demo.transactionsByScenario)
    setDemoAnalyticsByScenario(demo.analyticsByScenario)
    setTransactions(demo.transactionsByScenario.growth)
    setFinanceAnalytics(demo.analyticsByScenario.growth)
    setFinanceLoading(false)
    setAnalyticsLoading(false)
    setReconcileHistory(demo.reconcileHistory)
    setAuditLogs(demo.auditLogs)
    setAuditLoading(false)
    setDriveStorage(demo.driveStorage)
    setGdriveConnected(true)
    setStorageLoading(false)
    setStorageError(false)
    setHiddenMenus([])
    setDraftPrefs({ antrian: true, emr: true, keuangan: true, audit: true })
    setEmrSeed(null)
    if (showToast) {
      toast.success('Data simulasi demo dikembalikan ke kondisi awal')
    }
  }, [])

  /* --------------------------------------------------------------- BOOTSTRAP */
  useEffect(() => {
    const stored = localStorage.getItem('salsa_operator')
    if (stored === 'Drg. Salsabila' || stored === 'Admin Resepsionis') {
      setActiveOperator(stored)
    }

    const params = new URLSearchParams(window.location.search)
    const tab = params.get('tab')
    const validTab = tab && TABS.some((t) => t.id === tab) ? (tab as TabId) : null
    if (validTab) {
      setActiveTab(validTab)
    }
    if (params.get('connected') === 'true') {
      toast.success('Google Drive berhasil terhubung')
    } else if (params.get('error')) {
      toast.error('Gagal menghubungkan Google Drive')
    }
    if (
      params.get('connected') ||
      params.get('error') ||
      params.get('google_sync') ||
      params.get('reason')
    ) {
      const cleanUrl =
        validTab && validTab !== 'antrian'
          ? `/admin/dashboard?tab=${validTab}`
          : '/admin/dashboard'
      window.history.replaceState({}, '', cleanUrl)
    }

    const bootstrap = async () => {
      try {
        const adminRes = await fetch('/api/auth/admin/check', { cache: 'no-store' })
        if (adminRes.status === 401) {
          router.replace('/admin/login')
          return
        }
        const adminData = adminRes.ok ? await adminRes.json() : {}
        setAdminUsername(adminData.username || 'Admin')

        if (adminData.isDemo === true) {
          setIsDemo(true)
          hydrateDemoSandbox(false)
          setAuthChecked(true)
          return
        }

        setIsDemo(false)
        setAuthChecked(true)

        const [prefRes, statusRes] = await Promise.all([
          fetch('/api/preferences', { cache: 'no-store' }),
          fetch('/api/clinic/status', { cache: 'no-store' }),
        ])
        if (prefRes.ok) {
          const data = await prefRes.json()
          setHiddenMenus(data.hiddenMenus || [])
          setDraftPrefs({
            antrian: !(data.hiddenMenus || []).includes('Queue'),
            emr: !(data.hiddenMenus || []).includes('EMR'),
            keuangan: !(data.hiddenMenus || []).includes('Finance'),
            audit: !(data.hiddenMenus || []).includes('AuditLog'),
          })
          setGdriveConnected(!!data.googleConnected)
        }
        if (statusRes.ok) {
          const data = await statusRes.json().catch(() => ({}))
          setClinicOpen(data.isOpen !== false)
          if (typeof data.demoPortalEnabled === 'boolean') {
            setDemoPortalEnabled(data.demoPortalEnabled)
          }
        }
      } catch {
        setAuthChecked(true)
      }
    }
    bootstrap()
  }, [router, hydrateDemoSandbox])

  useEffect(() => {
    if (!visibleTabs.some((tab) => tab.id === activeTab)) {
      setActiveTab(visibleTabs[0]?.id || 'pengaturan')
    }
  }, [visibleTabs, activeTab])

  /* ------------------------------------------------------------------ QUEUES */
  const fetchQueues = useCallback(
    async (silent = false) => {
      if (isDemo) return
      if (!silent) setLoadingQueues(true)
      try {
        const res = await fetch('/api/queue', { cache: 'no-store' })
        if (res.status === 401) {
          if (silent) {
            try {
              const verifyRes = await fetch('/api/auth/admin/check', { cache: 'no-store' })
              if (verifyRes.status === 401) return handleUnauthorized()
            } catch {
              // Network hiccup — keep session and retry on next cycle.
            }
            return
          }
          return handleUnauthorized()
        }
        if (res.status === 503) {
          if (!silent) setQueueError('Server database sedang sibuk. Mencoba kembali...')
          return
        }
        const data = await res.json().catch(() => ({}))
        if (!res.ok) {
          if (!silent) setQueueError(data.error || 'Gagal memuat antrean')
          return
        }
        setQueues(data.data || [])
        setQueueError('')
        try {
          const publicRes = await fetch('/api/queue/public', { cache: 'no-store' })
          if (publicRes.ok) {
            const publicData = await publicRes.json().catch(() => ({}))
            if (publicData.success) {
              setPublicStats({
                servingNumber: publicData.servingNumber,
                waitingCount: publicData.waitingCount || 0,
                totalToday: publicData.totalToday || 0,
              })
              setClinicOpen(publicData.isOpen !== false)
            }
          }
        } catch {
          // The queue table above remains available when the aggregate call fails.
        }
      } catch {
        if (!silent) setQueueError('Gagal memuat antrean. Periksa koneksi Anda.')
      } finally {
        setLoadingQueues(false)
      }
    },
    [isDemo, handleUnauthorized]
  )

  useEffect(() => {
    if (!authChecked || isDemo) return
    fetchQueues()
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return
      fetchQueues(true)
    }, 12000)
    const onVisibility = () => {
      if (!document.hidden) fetchQueues(true)
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [authChecked, isDemo, fetchQueues])

  const visibleQueues = useMemo(() => {
    const term = queueSearch.trim().toLowerCase()
    if (!term) return queues
    return queues.filter(
      (item) =>
        item.patientName.toLowerCase().includes(term) ||
        (item.noRm || '').toLowerCase().includes(term) ||
        formatQueueNumber(item.queueNumber).toLowerCase().includes(term)
    )
  }, [queues, queueSearch])

  const playChimeAndVoice = (queueNo: string, name: string) => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (AudioCtx) {
        audioRef.current = audioRef.current || new AudioCtx()
        const ctx = audioRef.current
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(587.33, ctx.currentTime)
        osc.frequency.setValueAtTime(880, ctx.currentTime + 0.16)
        gain.gain.setValueAtTime(0.08, ctx.currentTime)
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start()
        osc.stop(ctx.currentTime + 0.55)
      }
    } catch {
      // Silent fallback.
    }
    try {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel()
        const utter = new SpeechSynthesisUtterance(
          `Nomor antrian ${queueNo}, atas nama ${name}, silakan menuju ruang pemeriksaan.`
        )
        utter.lang = 'id-ID'
        utter.rate = 0.94
        window.speechSynthesis.speak(utter)
      }
    } catch {
      // Silent fallback.
    }
  }

  const callQueue = async (queue: QueueItem) => {
    if (isDemo) {
      const nowIso = new Date().toISOString()
      setQueues((prev) => {
        const next = prev.map((q) => {
          if (q.id === queue.id) return { ...q, status: 'CALLED' as const, calledAt: nowIso }
          if (q.status === 'CALLED') return { ...q, status: 'WAITING' as const }
          return q
        })
        setPublicStats(deriveQueueStats(next))
        return next
      })
      const qNo = formatQueueNumber(queue.queueNumber)
      toast.success(`${qNo} dipanggil (Simulasi)`)
      playChimeAndVoice(qNo, queue.patientName)
      pushDemoAudit('CALL_QUEUE', `Memanggil antrean ${qNo} atas nama ${queue.patientName}.`)
      return
    }

    try {
      const res = await fetch('/api/queue/call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ queueId: queue.id }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.status === 401) return handleUnauthorized()
      if (!res.ok) {
        toast.error(data.error || 'Gagal memanggil antrean')
        return
      }
      toast.success(`${formatQueueNumber(queue.queueNumber)} dipanggil`)
      playChimeAndVoice(formatQueueNumber(queue.queueNumber), queue.patientName)
      fetchQueues(true)
    } catch {
      toast.error('Gagal memanggil antrean')
    }
  }

  const completeQueue = async (queue: QueueItem) => {
    if (isDemo) {
      const nowIso = new Date().toISOString()
      setQueues((prev) => {
        const next = prev.map((q) =>
          q.id === queue.id ? { ...q, status: 'COMPLETED' as const, completedAt: nowIso } : q
        )
        setPublicStats(deriveQueueStats(next))
        return next
      })
      const matchedPatient = demoPatients.find((p) => p.id === queue.patientId)
      const existsTrx = transactions.some((t) => t.queueId === queue.id)
      if (!existsTrx) {
        const newTrx: TransactionItem = {
          id: Date.now(),
          queueId: queue.id,
          patientId: queue.patientId,
          amount: 450_000,
          paymentMethod: null,
          status: 'PENDING',
          receiptUrl: null,
          createdAt: nowIso,
          confirmedAt: null,
          patient: {
            name: queue.patientName,
            noRm: matchedPatient?.noRm ?? queue.noRm ?? null,
            phone: queue.phone,
          },
          queue: { queueNumber: queue.queueNumber, procedure: queue.keluhan || 'Perawatan Gigi' },
        }
        setTransactions((prev) => [newTrx, ...prev])
        setDemoTrxByScenario((prev) =>
          prev ? { ...prev, [demoScenario]: [newTrx, ...prev[demoScenario]] } : prev
        )
      }
      const qNo = formatQueueNumber(queue.queueNumber)
      toast.success(`Antrean ${qNo} selesai · Tagihan masuk ke Keuangan (Simulasi)`)
      pushDemoAudit('COMPLETE_QUEUE', `Menyelesaikan layanan antrean ${qNo} atas nama ${queue.patientName}.`)
      return
    }

    try {
      const res = await fetch(`/api/queue/${queue.id}/complete`, { method: 'PATCH' })
      const data = await res.json().catch(() => ({}))
      if (res.status === 401) return handleUnauthorized()
      if (!res.ok) {
        toast.error(data.error || 'Gagal menyelesaikan antrean')
        return
      }
      toast.success(`Antrean ${formatQueueNumber(queue.queueNumber)} selesai`)
      fetchQueues(true)
    } catch {
      toast.error('Gagal menyelesaikan antrean')
    }
  }

  const handleCreateRegistration = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!regForm.name.trim()) {
      setRegError('Nama pasien wajib diisi.')
      toast.error('Nama pasien wajib diisi')
      return
    }
    setRegError('')
    setRegistering(true)

    if (isDemo) {
      const nextNum = queues.reduce((max, q) => Math.max(max, q.queueNumber), 0) + 1
      const newPatientId = Date.now()
      const newNoRm = `RM-2026-${String(demoPatients.length + 41).padStart(4, '0')}`
      const code =
        regType === 'online' ? `SD-${Math.floor(1000 + Math.random() * 9000)}` : null
      const nowIso = new Date().toISOString()

      const newPatient: PatientItem = {
        id: newPatientId,
        noRm: newNoRm,
        name: regForm.name.trim(),
        phone: regForm.phone.trim() || null,
        email: regForm.email.trim() || null,
        allergies: null,
      }
      const newQueue: QueueItem = {
        id: Date.now() + 1,
        queueNumber: nextNum,
        patientId: newPatientId,
        patientName: newPatient.name,
        noRm: newNoRm,
        phone: newPatient.phone,
        email: newPatient.email,
        keluhan: regForm.complaint.trim() || null,
        status: 'WAITING',
        patientCode: code,
        createdAt: nowIso,
      }
      setDemoPatients((prev) => [newPatient, ...prev])
      setQueues((prev) => {
        const next = [...prev, newQueue]
        setPublicStats(deriveQueueStats(next))
        return next
      })
      const queueNo = formatQueueNumber(nextNum)
      setTicket({ queueNo, name: newPatient.name, code })
      setRegType(null)
      setRegError('')
      setRegForm({ name: '', phone: '', email: '', complaint: '' })
      toast.success(`Antrean ${queueNo} berhasil dibuat (Simulasi)`)
      pushDemoAudit(
        'CREATE_QUEUE',
        `Mendaftarkan antrean ${queueNo} atas nama ${newPatient.name} (${regType === 'online' ? 'Online' : 'Manual'}).`
      )
      setRegistering(false)
      return
    }

    try {
      const res = await fetch('/api/queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: regForm.name.trim(),
          phone: regForm.phone.trim() || undefined,
          email: regForm.email.trim() || undefined,
          keluhan: regForm.complaint.trim() || undefined,
          mode: regType === 'online' ? 'ONLINE' : 'MANUAL',
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.status === 401) return handleUnauthorized()
      if (!res.ok) {
        const message = data.error || 'Gagal menambahkan antrean'
        setRegError(message)
        toast.error(message)
        return
      }

      const queueNo = formatQueueNumber(data.queue_number)
      setTicket({
        queueNo,
        name: regForm.name.trim(),
        code: data.patient_code || null,
      })
      setRegType(null)
      setRegError('')
      setRegForm({ name: '', phone: '', email: '', complaint: '' })
      toast.success(`Antrean ${queueNo} berhasil dibuat`)
      fetchQueues(true)
    } catch {
      setRegError('Terjadi kesalahan jaringan saat menambahkan antrean.')
      toast.error('Gagal menambahkan antrean')
    } finally {
      setRegistering(false)
    }
  }

  const openEmrForQueue = (queue: QueueItem) => {
    const matchedDemo = isDemo ? demoPatients.find((p) => p.id === queue.patientId) : undefined
    setEmrSeed({
      patient: matchedDemo || {
        id: queue.patientId,
        noRm: queue.noRm ?? null,
        name: queue.patientName,
        phone: queue.phone,
        email: queue.email,
      },
      queueId: queue.id,
      nonce: Date.now(),
    })
    handleTabChange('emr')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const updateClinicStatus = async (isOpen: boolean) => {
    if (clinicOpen === isOpen || savingClinicStatus) return
    if (isDemo) {
      setClinicOpen(isOpen)
      toast.success(isOpen ? 'Klinik dibuka (Simulasi)' : 'Klinik ditutup (Simulasi)')
      pushDemoAudit(
        'UPDATE_CLINIC_STATUS',
        isOpen ? 'Membuka operasional klinik (Simulasi).' : 'Menutup operasional klinik (Simulasi).'
      )
      return
    }
    setSavingClinicStatus(true)
    try {
      const res = await fetch('/api/clinic/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isOpen }),
      })
      if (res.status === 401) return handleUnauthorized()
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data.error || 'Gagal memperbarui status klinik')
        return
      }
      setClinicOpen(data.isOpen !== false)
      toast.success(data.isOpen === false ? 'Klinik ditutup' : 'Klinik dibuka')
    } catch {
      toast.error('Gagal memperbarui status klinik')
    } finally {
      setSavingClinicStatus(false)
    }
  }

  /* --------------------------------------------------------------- OPERATOR */
  const switchOperator = async () => {
    const next: Operator =
      activeOperator === 'Drg. Salsabila' ? 'Admin Resepsionis' : 'Drg. Salsabila'
    setActiveOperator(next)
    localStorage.setItem('salsa_operator', next)
    if (isDemo) {
      toast.success(`Operator aktif: ${next}`)
      pushDemoAudit('SWITCH_OPERATOR', `Mengganti operator aktif menjadi ${next}.`)
      return
    }
    try {
      await fetch('/api/audit-log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ operator: next }),
      })
      toast.success(`Operator aktif: ${next}`)
      setAuditNonce((value) => value + 1)
    } catch {
      toast.error('Operator diganti, tetapi log audit gagal dicatat')
    }
  }

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/admin/logout', { method: 'POST' })
    } catch {
      // Redirect regardless; the cookie is expired server-side when possible.
    }
    router.push('/')
  }

  /* ------------------------------------------------------------------ FINANCE */
  const fetchTransactions = useCallback(async () => {
    if (isDemo) return
    setFinanceLoading(true)
    try {
      const res = await fetch(`/api/finance/transactions?date=${todayInput()}`, {
        cache: 'no-store',
      })
      if (res.status === 401) return handleUnauthorized()
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data.error || 'Gagal memuat transaksi')
        return
      }
      setTransactions(data.data || [])
    } catch {
      toast.error('Gagal memuat transaksi')
    } finally {
      setFinanceLoading(false)
    }
  }, [isDemo, handleUnauthorized])

  const fetchFinanceAnalytics = useCallback(async () => {
    if (isDemo) return
    setAnalyticsLoading(true)
    try {
      const res = await fetch('/api/finance/analytics', { cache: 'no-store' })
      if (res.status === 401) return handleUnauthorized()
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.data) {
        setFinanceAnalytics(data.data)
      }
    } catch {
      // Keep chart calm if analytics temporarily fails.
    } finally {
      setAnalyticsLoading(false)
    }
  }, [isDemo, handleUnauthorized])

  const handleChangeDemoScenario = (nextScenario: FinanceDemoScenario) => {
    setDemoScenario(nextScenario)
    if (demoTrxByScenario) setTransactions(demoTrxByScenario[nextScenario])
    if (demoAnalyticsByScenario) setFinanceAnalytics(demoAnalyticsByScenario[nextScenario])
  }

  const confirmedTrx = transactions.filter((t) => t.status === 'CONFIRMED')
  const pendingTrx = transactions.filter((t) => t.status === 'PENDING')
  const confirmedRevenue = confirmedTrx.reduce((acc, t) => acc + (t.amount || 0), 0)
  const pendingRevenue = pendingTrx.reduce((acc, t) => acc + (t.amount || 0), 0)
  const cashSystemTotal = confirmedTrx
    .filter((t) => t.paymentMethod === 'CASH')
    .reduce((acc, t) => acc + (t.amount || 0), 0)
  const digitalSystemTotal = confirmedTrx
    .filter((t) => t.paymentMethod !== 'CASH')
    .reduce((acc, t) => acc + (t.amount || 0), 0)
  const systemTotal = cashSystemTotal + digitalSystemTotal
  const physicalTotal = parseInt(digitsOnly(physicalCash) || '0', 10)
  const variance = physicalTotal - systemTotal

  useEffect(() => {
    if (!authChecked || isDemo) return
    if (activeTab === 'keuangan') {
      fetchTransactions()
      fetchFinanceAnalytics()
    }
  }, [authChecked, isDemo, activeTab, fetchTransactions, fetchFinanceAnalytics])

  const fetchReconcileHistory = useCallback(async () => {
    if (isDemo) return
    try {
      const res = await fetch('/api/finance/reconcile?limit=30', { cache: 'no-store' })
      if (res.status === 401) return handleUnauthorized()
      const data = await res.json().catch(() => ({}))
      if (res.ok) setReconcileHistory(data.data || [])
    } catch {
      toast.error('Gagal memuat riwayat rekonsiliasi')
    }
  }, [isDemo, handleUnauthorized])

  const openReconcile = () => {
    setFinanceSubView('reconcile')
    setPhysicalCash(String(systemTotal))
    setReconcileNotes('')
    if (!isDemo) fetchReconcileHistory()
  }

  const requestReconcile = () => {
    if (physicalTotal <= 0) {
      toast.error('Masukkan total pendapatan fisik terlebih dahulu')
      return
    }
    setReconcileConfirmOpen(true)
  }

  const commitReconcile = async () => {
    if (isDemo) {
      const nowIso = new Date().toISOString()
      setReconcileHistory((prev) => [
        {
          id: Date.now(),
          date: nowIso,
          totalRecorded: physicalTotal,
          adminId: activeOperator,
          notes: reconcileNotes.trim() || 'Simulasi tutup kas harian.',
          reconciledAt: nowIso,
        },
        ...prev,
      ])
      setReconcileConfirmOpen(false)
      toast.success('Rekonsiliasi harian tersimpan (Simulasi)')
      pushDemoAudit(
        'RECONCILE',
        `Menyimpan rekonsiliasi harian ${formatRupiah(physicalTotal)} (Simulasi).`
      )
      return
    }

    setReconciling(true)
    try {
      const res = await fetch('/api/finance/reconcile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: todayInput(),
          totalRecorded: physicalTotal,
          notes: reconcileNotes.trim() || undefined,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.status === 401) return handleUnauthorized()
      if (!res.ok) {
        toast.error(
          res.status === 409
            ? 'Rekonsiliasi hari ini sudah tersimpan.'
            : data.error || 'Gagal menyimpan rekonsiliasi'
        )
        setReconcileConfirmOpen(false)
        return
      }
      toast.success('Rekonsiliasi harian tersimpan')
      setReconcileConfirmOpen(false)
      fetchReconcileHistory()
      fetchTransactions()
    } catch {
      toast.error('Gagal menyimpan rekonsiliasi')
    } finally {
      setReconciling(false)
    }
  }

  const openPayment = (trx: TransactionItem) => {
    setPaymentTarget(trx)
    setPayAmount(String(trx.amount || 0))
    setPayMethod(trx.paymentMethod || 'CASH')
    setPayProof(null)
  }

  const submitPayment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!paymentTarget) return
    const amount = parseInt(digitsOnly(payAmount) || '0', 10)
    if (amount <= 0) {
      toast.error('Jumlah pembayaran harus lebih dari 0')
      return
    }
    if (!isDemo && payMethod === 'TRANSFER' && !payProof) {
      toast.error('Unggah bukti transfer terlebih dahulu')
      return
    }

    if (isDemo) {
      const nowIso = new Date().toISOString()
      const updatedList = transactions.map((trx) =>
        trx.id === paymentTarget.id
          ? {
              ...trx,
              amount,
              paymentMethod: payMethod,
              status: 'CONFIRMED' as const,
              confirmedAt: nowIso,
            }
          : trx
      )
      setTransactions(updatedList)
      setDemoTrxByScenario((prev) => (prev ? { ...prev, [demoScenario]: updatedList } : prev))

      // Reflect the newly confirmed payment live in today's bar on the demo chart.
      if (financeAnalytics) {
        const bumpLastPoint = (
          summary: FinanceAnalyticsPayload['daily']
        ): FinanceAnalyticsPayload['daily'] => {
          const nextPoints = summary.points.map((pt, idx) =>
            idx === summary.points.length - 1
              ? {
                  ...pt,
                  revenue: pt.revenue + amount,
                  cash: pt.cash + (payMethod === 'CASH' ? amount : 0),
                  transfer: pt.transfer + (payMethod === 'TRANSFER' ? amount : 0),
                  count: pt.count + 1,
                }
              : pt
          )
          return {
            ...summary,
            points: nextPoints,
            currentTotal: summary.currentTotal + amount,
            cashTotal: summary.cashTotal + (payMethod === 'CASH' ? amount : 0),
            transferTotal: summary.transferTotal + (payMethod === 'TRANSFER' ? amount : 0),
            confirmedCount: summary.confirmedCount + 1,
          }
        }
        const nextAnalytics: FinanceAnalyticsPayload = {
          daily: bumpLastPoint(financeAnalytics.daily),
          weekly: bumpLastPoint(financeAnalytics.weekly),
          monthly: bumpLastPoint(financeAnalytics.monthly),
        }
        setFinanceAnalytics(nextAnalytics)
        setDemoAnalyticsByScenario((prev) =>
          prev ? { ...prev, [demoScenario]: nextAnalytics } : prev
        )
      }

      toast.success('Pembayaran berhasil dikonfirmasi · Kwitansi siap dicetak (Simulasi)')
      pushDemoAudit(
        'CONFIRM_TRANSACTION',
        `Konfirmasi pembayaran ${payMethod === 'CASH' ? 'Tunai' : 'Transfer'} ${formatRupiah(amount)} untuk ${paymentTarget.patient.name}.`
      )
      setPaymentTarget(null)
      setFinanceTab('confirmed')
      return
    }

    setPaying(true)
    try {
      const body = new FormData()
      body.append('amount', String(amount))
      body.append('paymentMethod', payMethod)
      if (payMethod === 'TRANSFER' && payProof) body.append('proof', payProof)

      const res = await fetch(`/api/finance/transactions/${paymentTarget.id}/confirm`, {
        method: 'POST',
        body,
      })
      const data = await res.json().catch(() => ({}))
      if (res.status === 401) return handleUnauthorized()
      if (!res.ok) {
        toast.error(data.error || 'Gagal mengonfirmasi pembayaran')
        return
      }
      toast.success('Pembayaran berhasil dikonfirmasi')
      setPaymentTarget(null)
      fetchTransactions()
      fetchFinanceAnalytics()
    } catch {
      toast.error('Gagal mengonfirmasi pembayaran')
    } finally {
      setPaying(false)
    }
  }

  /* -------------------------------------------------------------------- AUDIT */
  const loadAudit = useCallback(async () => {
    if (isDemo) return
    setAuditLoading(true)
    try {
      const params = new URLSearchParams()
      if (auditFrom) params.set('from', auditFrom)
      if (auditTo) params.set('to', auditTo)
      if (auditAction !== 'ALL') params.set('action', auditAction)
      params.set('limit', '100')
      const res = await fetch(`/api/audit-log?${params.toString()}`, { cache: 'no-store' })
      if (res.status === 401) return handleUnauthorized()
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data.error || 'Gagal memuat audit log')
        return
      }
      setAuditLogs(data.logs || [])
    } catch {
      toast.error('Gagal memuat audit log')
    } finally {
      setAuditLoading(false)
    }
  }, [isDemo, auditFrom, auditTo, auditAction, handleUnauthorized])

  useEffect(() => {
    if (!authChecked || isDemo) return
    if (activeTab === 'audit') loadAudit()
  }, [authChecked, isDemo, activeTab, loadAudit, auditNonce])

  const filteredAudit = auditLogs.filter((log) => {
    if (isDemo) {
      if (auditAction !== 'ALL' && log.action !== auditAction) return false
      const logYmd = log.timestamp.slice(0, 10)
      if (auditFrom && logYmd < auditFrom) return false
      if (auditTo && logYmd > auditTo) return false
    }
    const term = auditAdmin.trim().toLowerCase()
    if (!term) return true
    return (
      log.admin.toLowerCase().includes(term) ||
      log.detail.toLowerCase().includes(term) ||
      (AUDIT_ACTION_LABELS[log.action] || log.action).toLowerCase().includes(term)
    )
  })

  /* ----------------------------------------------------------------- SETTINGS */
  const fetchStorage = useCallback(async () => {
    if (isDemo) return
    setStorageError(false)
    setStorageLoading(true)
    try {
      const res = await fetch('/api/drive/storage', { cache: 'no-store' })
      if (res.status === 401) return handleUnauthorized()
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setStorageError(true)
        return
      }
      const nextState: DriveStorageState = {
        connected: Boolean(data.connected),
        reconnectRequired: Boolean(data.reconnectRequired),
        usedBytes: Number(data.used) || 0,
        limitBytes: Number(data.limit) || 0,
        accountEmail: typeof data.accountEmail === 'string' ? data.accountEmail : null,
      }
      setDriveStorage(nextState)
      setGdriveConnected(Boolean(nextState.connected))
    } catch {
      setStorageError(true)
    } finally {
      setStorageLoading(false)
    }
  }, [isDemo, handleUnauthorized])

  useEffect(() => {
    if (!authChecked || isDemo) return
    fetchStorage()
  }, [authChecked, isDemo, fetchStorage])

  const savePreferences = async () => {
    const hidden: string[] = []
    if (!draftPrefs.antrian) hidden.push('Queue')
    if (!draftPrefs.emr) hidden.push('EMR')
    if (!draftPrefs.keuangan) hidden.push('Finance')
    if (!draftPrefs.audit) hidden.push('AuditLog')

    if (isDemo) {
      setHiddenMenus(hidden)
      toast.success('Preferensi navigasi menu diperbarui (Simulasi)')
      return
    }

    setSavingPrefs(true)
    try {
      const res = await fetch('/api/preferences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hiddenMenus: hidden }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.status === 401) return handleUnauthorized()
      if (!res.ok) {
        toast.error(data.error || 'Gagal menyimpan preferensi')
        return
      }
      setHiddenMenus(data.hiddenMenus || hidden)
      toast.success('Preferensi navigasi menu berhasil diperbarui')
    } catch {
      toast.error('Gagal menyimpan preferensi')
    } finally {
      setSavingPrefs(false)
    }
  }

  const downloadZip = async () => {
    if (isDemo) {
      toast.info('Di mode demo, unduh arsip ZIP hanya simulasi dan tidak mengakses data asli.')
      return
    }
    setZipBusy(true)
    try {
      const res = await fetch('/api/backup/local')
      if (res.status === 401) return handleUnauthorized()
      if (!res.ok) throw new Error('Gagal membuat arsip ZIP')
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `arsip-salsa-dental-${todayInput()}.zip`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      toast.success('Arsip ZIP berhasil diunduh')
    } catch {
      toast.error('Gagal membuat arsip ZIP')
    } finally {
      setZipBusy(false)
    }
  }

  const toggleDemoPortal = async (next: boolean) => {
    if (isDemo) {
      setDemoPortalEnabled(next)
      toast.success(
        next ? 'Pratinjau Demo PWA diaktifkan (Simulasi)' : 'Pratinjau Demo PWA disembunyikan (Simulasi)'
      )
      return
    }
    setSavingDemoToggle(true)
    try {
      const res = await fetch('/api/clinic/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ demoPortalEnabled: next }),
      })
      if (res.status === 401) return handleUnauthorized()
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data.error || 'Gagal memperbarui status pratinjau demo')
        return
      }
      setDemoPortalEnabled(Boolean(data.demoPortalEnabled))
      setAuditNonce((v) => v + 1)
      toast.success(
        data.demoPortalEnabled
          ? 'Pratinjau Demo PWA diaktifkan'
          : 'Pratinjau Demo PWA disembunyikan'
      )
    } catch {
      toast.error('Gagal memperbarui status pratinjau demo')
    } finally {
      setSavingDemoToggle(false)
    }
  }

  const uploadCloudBackup = async () => {
    if (isDemo) {
      toast.success('Simulasi backup ke Google Drive selesai (tidak mengubah Drive asli)')
      return
    }
    setCloudBackupBusy(true)
    try {
      const res = await fetch('/api/backup/cloud', { method: 'POST' })
      if (res.status === 401) return handleUnauthorized()
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data.error || 'Gagal mengunggah backup ke Google Drive')
        return
      }
      toast.success(
        data.fileName
          ? `Backup berhasil diunggah ke Google Drive (${data.fileName})`
          : 'Backup berhasil diunggah ke Google Drive'
      )
      fetchStorage()
    } catch {
      toast.error('Gagal mengunggah backup ke Google Drive')
    } finally {
      setCloudBackupBusy(false)
    }
  }

  const disconnectDrive = () => {
    if (isDemo) {
      toast.info('Di mode demo, koneksi Google Drive hanya simulasi.')
      return
    }
    setDangerConfirm({
      title: 'Putuskan Google Drive?',
      message:
        'Sinkronisasi dan pencadangan ke Google Drive akan berhenti sampai Anda menghubungkannya kembali.',
      confirmLabel: 'Putuskan Drive',
      onConfirm: async () => {
        setDangerConfirm(null)
        try {
          const res = await fetch('/api/backup/disconnect', { method: 'POST' })
          if (!res.ok) {
            toast.error('Gagal memutuskan Google Drive')
            return
          }
          setGdriveConnected(false)
          setDriveStorage({
            connected: false,
            reconnectRequired: false,
            usedBytes: 0,
            limitBytes: 0,
            accountEmail: null,
          })
          toast.success('Akses Google Drive dicabut')
        } catch {
          toast.error('Gagal memutuskan Google Drive')
        }
      },
    })
  }

  const submitRestore = async () => {
    if (isDemo) {
      setRestoreStatus('Mode demo terisolasi — pemulihan database dinonaktifkan agar data asli aman.')
      return
    }
    if (!restoreFile) {
      setRestoreStatus('Pilih file backup (.zip) terlebih dahulu.')
      return
    }
    if (restoreCode.length !== 8) {
      setRestoreStatus('Masukkan kode konfirmasi 8 digit.')
      return
    }
    setRestoring(true)
    setRestoreStatus('')
    try {
      const body = new FormData()
      body.append('code', restoreCode)
      body.append('backupFile', restoreFile)
      const res = await fetch('/api/backup/restore', { method: 'POST', body })
      const data = await res.json().catch(() => ({}))
      if (res.status === 401) return handleUnauthorized()
      if (!res.ok) {
        setRestoreStatus(data.error || 'Restore gagal.')
        return
      }
      setRestoreStatus('Basis data berhasil dipulihkan. Memuat ulang...')
      toast.success('Restore berhasil')
      setTimeout(() => window.location.reload(), 1500)
    } catch {
      setRestoreStatus('Terjadi kesalahan saat restore.')
    } finally {
      setRestoring(false)
    }
  }

  const activeQueueBadgeCount = queues.filter((q) => q.status !== 'COMPLETED').length

  return (
    <AdminSidebar
      tabs={visibleTabs}
      activeTab={activeTab}
      onTabChange={handleTabChange}
      queueCount={activeQueueBadgeCount}
      clinicOpen={clinicOpen}
      savingClinicStatus={savingClinicStatus}
      onUpdateClinicStatus={updateClinicStatus}
      activeOperator={activeOperator}
      adminUsername={adminUsername}
      isDemo={isDemo}
      onSwitchOperator={switchOperator}
      onLogout={handleLogout}
    >
      <div key={activeTab} className="relative z-10 adm-panel-shift space-y-5 sm:space-y-6">
        {/* Calm Isolated Demo Banner (Only visible for demo account) */}
        {isDemo && (
          <div className="adm-card rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-[var(--adm-accent)]/30 bg-[var(--adm-accent-soft)]/55">
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              <Sparkles
                className="w-4 h-4 text-[var(--adm-accent)] shrink-0 mt-0.5 sm:mt-0"
                strokeWidth={2}
              />
              <p className="text-xs leading-relaxed text-[var(--adm-text)]">
                <strong className="font-semibold">Mode Demo Admin (Terisolasi)</strong> — Silakan
                coba seluruh alur antrean, EMR, keuangan, dan kwitansi. Perubahan hanya bersifat
                simulasi lokal &amp; otomatis kembali awal saat halaman di-refresh.
              </p>
            </div>
            <button
              type="button"
              onClick={() => hydrateDemoSandbox(true)}
              className="inline-flex h-8 items-center gap-1.5 px-3 rounded-xl bg-[var(--adm-elevated)] border border-[var(--adm-hairline)] hover:border-[var(--adm-accent)] text-xs font-semibold text-[var(--adm-text)] transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[var(--adm-accent)]" />
              <span>Reset Simulasi</span>
            </button>
          </div>
        )}

        {/* ============================================================ ANTRIAN */}
        {activeTab === 'antrian' && (
          <QueueWorkspace
            activeOperator={activeOperator}
            clinicOpen={clinicOpen}
            queues={queues}
            visibleQueues={visibleQueues}
            publicStats={publicStats}
            loadingQueues={loadingQueues}
            queueError={queueError}
            queueSearch={queueSearch}
            onSearchChange={setQueueSearch}
            onOpenRegistration={(mode) => {
              setRegError('')
              setRegType(mode)
            }}
            onRetryFetch={() => fetchQueues()}
            onCallQueue={callQueue}
            onCompleteQueue={completeQueue}
            onOpenEmr={openEmrForQueue}
            onOpenTicket={setTicket}
          />
        )}

        {/* ================================================================= EMR */}
        {activeTab === 'emr' && (
          <EmrWorkspace
            key={emrSeed ? `emr-${emrSeed.nonce}` : 'emr-list'}
            theme={theme}
            queues={queues}
            initialPatient={emrSeed?.patient}
            initialQueueId={emrSeed?.queueId}
            activeOperator={activeOperator}
            demoMode={isDemo}
            demoPatients={isDemo ? demoPatients : undefined}
            demoVisitsByPatient={isDemo ? demoVisitsByPatient : undefined}
            onDemoSaveVisit={
              isDemo
                ? (patientId, visit, isEdit) => {
                    setDemoVisitsByPatient((prev) => {
                      const current = prev[patientId] || []
                      const nextList = isEdit
                        ? current.map((v) => (v.id === visit.id ? visit : v))
                        : [visit, ...current]
                      return { ...prev, [patientId]: nextList }
                    })
                    const patientName =
                      demoPatients.find((p) => p.id === patientId)?.name || 'Pasien'
                    pushDemoAudit(
                      isEdit ? 'UPDATE_EMR' : 'CREATE_EMR',
                      `${isEdit ? 'Memperbarui' : 'Menyimpan'} rekam medis untuk ${patientName} (${visit.tindakan}).`
                    )
                  }
                : undefined
            }
            onSaved={() => {
              if (!isDemo) {
                fetchQueues(true)
                setAuditNonce((value) => value + 1)
              }
            }}
            onUnauthorized={handleUnauthorized}
          />
        )}

        {/* ============================================================= KEUANGAN */}
        {activeTab === 'keuangan' && (
          <FinanceWorkspace
            subView={financeSubView}
            onSetSubView={setFinanceSubView}
            financeTab={financeTab}
            onSetFinanceTab={setFinanceTab}
            financeLoading={financeLoading}
            analytics={financeAnalytics}
            analyticsLoading={analyticsLoading}
            isDemo={isDemo}
            demoScenario={demoScenario}
            onChangeDemoScenario={handleChangeDemoScenario}
            transactions={transactions}
            pendingTrx={pendingTrx}
            confirmedTrx={confirmedTrx}
            confirmedRevenue={confirmedRevenue}
            pendingRevenue={pendingRevenue}
            systemTotal={systemTotal}
            cashSystemTotal={cashSystemTotal}
            digitalSystemTotal={digitalSystemTotal}
            physicalCash={physicalCash}
            onChangePhysicalCash={setPhysicalCash}
            reconcileNotes={reconcileNotes}
            onChangeReconcileNotes={setReconcileNotes}
            variance={variance}
            reconcileHistory={reconcileHistory}
            onRefresh={() => {
              if (isDemo) {
                toast.success('Data keuangan simulasi sudah terbaru')
              } else {
                fetchTransactions()
                fetchFinanceAnalytics()
              }
            }}
            onOpenReconcile={openReconcile}
            onOpenPayment={openPayment}
            onOpenInvoice={setInvoiceTarget}
            onRequestReconcile={requestReconcile}
          />
        )}

        {/* =============================================================== AUDIT */}
        {activeTab === 'audit' && (
          <AuditLogWorkspace
            logs={filteredAudit}
            loading={auditLoading}
            auditFrom={auditFrom}
            auditTo={auditTo}
            auditAction={auditAction}
            auditAdmin={auditAdmin}
            actionOptions={AUDIT_ACTIONS}
            actionLabels={AUDIT_ACTION_LABELS}
            onChangeFrom={setAuditFrom}
            onChangeTo={setAuditTo}
            onChangeAction={setAuditAction}
            onChangeAdmin={setAuditAdmin}
            onRefresh={() => {
              if (isDemo) toast.success('Audit log simulasi sudah terbaru')
              else loadAudit()
            }}
          />
        )}

        {/* =========================================================== PENGATURAN */}
        {activeTab === 'pengaturan' && (
          <SettingsWorkspace
            draftPrefs={draftPrefs}
            onChangeDraftPrefs={setDraftPrefs}
            savingPrefs={savingPrefs}
            onSavePreferences={savePreferences}
            driveStorage={driveStorage}
            storageError={storageError}
            storageLoading={storageLoading}
            onRefreshStorage={() => {
              if (isDemo) toast.success('Kuota Google Drive simulasi sudah terbaru')
              else fetchStorage()
            }}
            zipBusy={zipBusy}
            onDownloadZip={downloadZip}
            cloudBackupBusy={cloudBackupBusy}
            onUploadCloudBackup={uploadCloudBackup}
            gdriveConnected={gdriveConnected}
            onDisconnectDrive={disconnectDrive}
            onConnectDrive={() => {
              if (isDemo) {
                toast.info('Di mode demo, Google Drive sudah terhubung dalam mode simulasi.')
                return
              }
              window.location.href = '/api/backup/google-auth'
            }}
            demoPortalEnabled={demoPortalEnabled}
            savingDemoToggle={savingDemoToggle}
            onToggleDemoPortal={toggleDemoPortal}
            restoreOpen={restoreOpen}
            restoreCode={restoreCode}
            restoreFile={restoreFile}
            restoreStatus={restoreStatus}
            restoring={restoring}
            onOpenRestore={() => {
              setRestoreCode('')
              setRestoreFile(null)
              setRestoreStatus('')
              setRestoreOpen(true)
            }}
            onCloseRestore={() => setRestoreOpen(false)}
            onChangeRestoreCode={setRestoreCode}
            onChangeRestoreFile={setRestoreFile}
            onSubmitRestore={submitRestore}
          />
        )}
      </div>

      {/* ==================================== REGISTRATION & TICKET MODALS */}
      <QueueModals
        regType={regType}
        regForm={regForm}
        regError={regError}
        registering={registering}
        onCloseRegistration={() => {
          setRegType(null)
          setRegError('')
        }}
        onChangeRegForm={(next) => {
          setRegForm(next)
          if (regError) setRegError('')
        }}
        onSubmitRegistration={handleCreateRegistration}
        ticket={ticket}
        copiedToken={copiedToken}
        onCloseTicket={() => setTicket(null)}
        onCopyToken={(code) => {
          if (navigator.clipboard) navigator.clipboard.writeText(code)
          setCopiedToken(true)
          setTimeout(() => setCopiedToken(false), 1800)
        }}
      />

      {/* ==================================== PAYMENT, INVOICE & RECONCILE MODALS */}
      <FinanceModals
        paymentTarget={paymentTarget}
        payAmount={payAmount}
        payMethod={payMethod}
        payProof={payProof}
        paying={paying}
        isDemo={isDemo}
        onClosePayment={() => setPaymentTarget(null)}
        onChangePayAmount={setPayAmount}
        onChangePayMethod={setPayMethod}
        onChangePayProof={setPayProof}
        onSubmitPayment={submitPayment}
        invoiceTarget={invoiceTarget}
        onCloseInvoice={() => setInvoiceTarget(null)}
        reconcileConfirmOpen={reconcileConfirmOpen}
        physicalTotal={physicalTotal}
        variance={variance}
        reconciling={reconciling}
        onCloseReconcileConfirm={() => setReconcileConfirmOpen(false)}
        onCommitReconcile={commitReconcile}
      />

      <DangerConfirmModal
        state={dangerConfirm}
        onClose={() => setDangerConfirm(null)}
        theme={theme}
      />
    </AdminSidebar>
  )
}
