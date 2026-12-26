'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  FileText,
  Settings,
  ShieldAlert,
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
import { formatQueueNumber } from '@/lib/ui-theme'
import { clinicDateString } from '@/lib/clinic-date'
import {
  type AuditEntry,
  type PatientItem,
  type QueueItem,
  type TransactionItem,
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

export default function AdminDashboardPage() {
  const router = useRouter()
  const { theme } = useDarkMode()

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
  const [financeTab, setFinanceTab] = useState<'pending' | 'confirmed'>('pending')
  const [financeSubView, setFinanceSubView] = useState<'overview' | 'reconcile'>('overview')
  const [paymentTarget, setPaymentTarget] = useState<TransactionItem | null>(null)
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
    if (params.get('connected') || params.get('error') || params.get('google_sync') || params.get('reason')) {
      const cleanUrl =
        validTab && validTab !== 'antrian'
          ? `/admin/dashboard?tab=${validTab}`
          : '/admin/dashboard'
      window.history.replaceState({}, '', cleanUrl)
    }

    const bootstrap = async () => {
      try {
        const [adminRes, prefRes, statusRes] = await Promise.all([
          fetch('/api/auth/admin/check', { cache: 'no-store' }),
          fetch('/api/preferences', { cache: 'no-store' }),
          fetch('/api/clinic/status', { cache: 'no-store' }),
        ])
        if (adminRes.status === 401) {
          router.replace('/admin/login')
          return
        }
        if (adminRes.ok) {
          const data = await adminRes.json()
          setAdminUsername(data.username || 'Admin')
        }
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
        // Individual panels surface their own errors.
      }
    }
    bootstrap()
  }, [router])

  useEffect(() => {
    if (!visibleTabs.some((tab) => tab.id === activeTab)) {
      setActiveTab(visibleTabs[0]?.id || 'pengaturan')
    }
  }, [visibleTabs, activeTab])

  /* ------------------------------------------------------------------ QUEUES */
  const fetchQueues = useCallback(
    async (silent = false) => {
      if (!silent) setLoadingQueues(true)
      try {
        const res = await fetch('/api/queue', { cache: 'no-store' })
        if (res.status === 401) {
          if (silent) {
            // Confirm genuine session revocation before kicking admin out on a background poll.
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
          // Transient DB pooler outage: fail-closed server-side without logging admin out.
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
    [handleUnauthorized]
  )

  useEffect(() => {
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
  }, [fetchQueues])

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
    setEmrSeed({
      patient: {
        id: queue.patientId,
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
  }, [handleUnauthorized])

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
    if (activeTab === 'keuangan') fetchTransactions()
  }, [activeTab, fetchTransactions])

  const fetchReconcileHistory = useCallback(async () => {
    try {
      const res = await fetch('/api/finance/reconcile?limit=30', { cache: 'no-store' })
      if (res.status === 401) return handleUnauthorized()
      const data = await res.json().catch(() => ({}))
      if (res.ok) setReconcileHistory(data.data || [])
    } catch {
      toast.error('Gagal memuat riwayat rekonsiliasi')
    }
  }, [handleUnauthorized])

  const openReconcile = () => {
    setFinanceSubView('reconcile')
    setPhysicalCash(String(systemTotal))
    setReconcileNotes('')
    fetchReconcileHistory()
  }

  const requestReconcile = () => {
    if (physicalTotal <= 0) {
      toast.error('Masukkan total pendapatan fisik terlebih dahulu')
      return
    }
    setReconcileConfirmOpen(true)
  }

  const commitReconcile = async () => {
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
    if (payMethod === 'TRANSFER' && !payProof) {
      toast.error('Unggah bukti transfer terlebih dahulu')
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
    } catch {
      toast.error('Gagal mengonfirmasi pembayaran')
    } finally {
      setPaying(false)
    }
  }

  /* -------------------------------------------------------------------- AUDIT */
  const loadAudit = useCallback(async () => {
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
  }, [auditFrom, auditTo, auditAction, handleUnauthorized])

  useEffect(() => {
    if (activeTab === 'audit') loadAudit()
  }, [activeTab, loadAudit, auditNonce])

  const filteredAudit = auditLogs.filter((log) => {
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
  }, [handleUnauthorized])

  useEffect(() => {
    fetchStorage()
  }, [fetchStorage])

  const savePreferences = async () => {
    setSavingPrefs(true)
    const hidden: string[] = []
    if (!draftPrefs.antrian) hidden.push('Queue')
    if (!draftPrefs.emr) hidden.push('EMR')
    if (!draftPrefs.keuangan) hidden.push('Finance')
    if (!draftPrefs.audit) hidden.push('AuditLog')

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
      onSwitchOperator={switchOperator}
      onLogout={handleLogout}
    >
      <div key={activeTab} className="relative z-10 adm-panel-shift space-y-6">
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
              onSaved={() => {
                fetchQueues(true)
                setAuditNonce((value) => value + 1)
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
              onRefresh={() => fetchTransactions()}
              onOpenReconcile={openReconcile}
              onOpenPayment={openPayment}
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
              onRefresh={loadAudit}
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
              onRefreshStorage={fetchStorage}
              zipBusy={zipBusy}
              onDownloadZip={downloadZip}
              cloudBackupBusy={cloudBackupBusy}
              onUploadCloudBackup={uploadCloudBackup}
              gdriveConnected={gdriveConnected}
              onDisconnectDrive={disconnectDrive}
              onConnectDrive={() => {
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

      {/* ==================================== PAYMENT & RECONCILE MODALS */}
      <FinanceModals
        paymentTarget={paymentTarget}
        payAmount={payAmount}
        payMethod={payMethod}
        payProof={payProof}
        paying={paying}
        onClosePayment={() => setPaymentTarget(null)}
        onChangePayAmount={setPayAmount}
        onChangePayMethod={setPayMethod}
        onChangePayProof={setPayProof}
        onSubmitPayment={submitPayment}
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
