'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  History,
  Mail,
  Phone,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import PhotoLightbox, { type LightboxPhoto } from '@/components/admin/PhotoLightbox'
import ClinicalPhotoThumb from '@/components/admin/ClinicalPhotoThumb'
import EmrModals from '@/components/admin/EmrModals'
import { hasClinicalAllergy } from '@/components/patient/AllergyBadge'
import {
  DangerConfirmModal,
  type DangerConfirmState,
} from '@/components/ui/sanctuary'
import {
  DEFAULT_LEGEND,
  DEFAULT_TEETH_QUADRANTS,
  embedOdontogram,
  formatDateID,
  formatQueueNumber,
  parseOdontogram,
  stripOdontogram,
  type ThemeTokens,
  type ToothMark,
} from '@/lib/ui-theme'
import {
  QUEUE_STATUS_LABEL,
  type PatientItem,
  type QueueItem,
  type VisitItem,
} from '@/lib/dashboard-types'

const PROCEDURE_CHIPS = [
  'Scaling & Polishing',
  'Tambal Komposit',
  'Perawatan Saluran Akar',
  'Pencabutan Gigi',
  'Bleaching',
]

const EMR_PAGE_SIZE = 10

type LegendItem = { id: string; label: string; color: string }
type QueueOption = { id: number; label: string }

type EmrWorkspaceProps = {
  theme: ThemeTokens
  queues: QueueItem[]
  initialPatient?: PatientItem | null
  initialQueueId?: number | null
  activeOperator: string
  demoMode?: boolean
  demoPatients?: PatientItem[]
  demoVisitsByPatient?: Record<number, VisitItem[]>
  onDemoSaveVisit?: (patientId: number, visit: VisitItem, isEdit: boolean) => void
  onSaved?: () => void
  onUnauthorized?: () => void
}

function emptyForm(doctor = 'drg. Salsabila') {
  return {
    queueId: 0,
    followUp: '',
    followUpTime: '',
    complaint: '',
    diagnosis: '',
    procedure: 'Scaling & Polishing',
    doctor,
    prescription: '',
    notes: '',
  }
}

export default function EmrWorkspace({
  theme,
  queues,
  initialPatient,
  initialQueueId,
  activeOperator,
  demoMode = false,
  demoPatients,
  demoVisitsByPatient,
  onDemoSaveVisit,
  onSaved,
  onUnauthorized,
}: EmrWorkspaceProps) {
  const router = useRouter()
  const [viewMode, setViewMode] = useState<'list' | 'form'>(initialPatient ? 'form' : 'list')
  const [patients, setPatients] = useState<PatientItem[]>(demoMode && demoPatients ? demoPatients : [])
  const [loadingPatients, setLoadingPatients] = useState(false)
  const [search, setSearch] = useState('')
  const [patientPage, setPatientPage] = useState(1)
  const [selectedPatient, setSelectedPatient] = useState<PatientItem | null>(initialPatient || null)
  const [queueOptions, setQueueOptions] = useState<QueueOption[]>([])
  const [form, setForm] = useState(emptyForm())
  const [visits, setVisits] = useState<VisitItem[]>([])
  const [historyOpen, setHistoryOpen] = useState(false)
  const [editingVisitId, setEditingVisitId] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [savedToast, setSavedToast] = useState('')
  const [loadingContext, setLoadingContext] = useState(false)

  // Odontogram
  const [odontoMode, setOdontoMode] = useState<'blank' | 'interactive' | 'scan'>('interactive')
  const [editTeethStructure, setEditTeethStructure] = useState(false)
  const [teethQuadrants, setTeethQuadrants] = useState(DEFAULT_TEETH_QUADRANTS)
  const [toothMarks, setToothMarks] = useState<Record<string, ToothMark>>({})
  const [legendItems, setLegendItems] = useState<LegendItem[]>(DEFAULT_LEGEND)
  const [activeBrush, setActiveBrush] = useState<LegendItem | null>(DEFAULT_LEGEND[0])
  const [editingLegend, setEditingLegend] = useState<LegendItem | null>(null)
  const [legendDraft, setLegendDraft] = useState({ label: '', color: '#D08080' })
  const [newToothInput, setNewToothInput] = useState('')
  const [newToothQuadrant, setNewToothQuadrant] = useState<'ur' | 'ul' | 'lr' | 'll'>('ur')
  const [newTagLabel, setNewTagLabel] = useState('')
  const [newTagColor, setNewTagColor] = useState('#D08080')

  // Documentation
  const [existingPhotos, setExistingPhotos] = useState<VisitItem['photos']>([])
  const [deletedPhotoIds, setDeletedPhotoIds] = useState<number[]>([])
  const [newPhotoFiles, setNewPhotoFiles] = useState<File[]>([])
  const [newPhotoPreviews, setNewPhotoPreviews] = useState<string[]>([])
  const [jawScanFile, setJawScanFile] = useState<File | null>(null)
  const [jawScanPreview, setJawScanPreview] = useState<string | null>(null)
  const [dangerConfirm, setDangerConfirm] = useState<DangerConfirmState>(null)
  const [photoViewer, setPhotoViewer] = useState<{ photos: LightboxPhoto[]; index: number } | null>(null)

  const topRef = useRef<HTMLDivElement | null>(null)
  const initialApplied = useRef(false)

  const handleAuthFailure = useCallback(() => {
    if (onUnauthorized) onUnauthorized()
    else router.replace('/admin/login')
  }, [onUnauthorized, router])

  const fetchPatients = useCallback(async () => {
    if (demoMode) {
      setPatients(demoPatients || [])
      setLoadingPatients(false)
      return
    }
    setLoadingPatients(true)
    try {
      const res = await fetch('/api/patients?limit=100')
      if (res.status === 401) return handleAuthFailure()
      const data = await res.json()
      if (res.ok) setPatients(data.patients || [])
    } catch {
      toast.error('Gagal memuat daftar pasien')
    } finally {
      setLoadingPatients(false)
    }
  }, [demoMode, demoPatients, handleAuthFailure])

  const loadHistory = useCallback(
    async (patientId: number): Promise<VisitItem[]> => {
      if (demoMode) {
        const list = (demoVisitsByPatient?.[patientId] || []) as VisitItem[]
        setVisits(list)
        return list
      }
      try {
        const res = await fetch(`/api/patient/${patientId}/emr`)
        if (res.status === 401) {
          handleAuthFailure()
          return []
        }
        const data = await res.json()
        if (res.ok) {
          const list = (data.data || []) as VisitItem[]
          setVisits(list)
          return list
        }
      } catch {
        toast.error('Gagal memuat riwayat kunjungan')
      }
      return []
    },
    [demoMode, demoVisitsByPatient, handleAuthFailure]
  )

  const loadQueueOptions = useCallback(
    async (patientId: number) => {
      const options = new Map<number, string>()

      queues
        .filter((q) => q.patientId === patientId)
        .forEach((q) => {
          options.set(
            q.id,
            `${formatQueueNumber(q.queueNumber)} — ${QUEUE_STATUS_LABEL[q.status] || q.status}`
          )
        })

      if (demoMode) {
        if (options.size === 0) {
          options.set(
            99_000 + patientId,
            `Kunjungan Simulasi — ${formatDateID(new Date().toISOString())}`
          )
        }
        return Array.from(options.entries()).map(([id, label]) => ({ id, label }))
      }

      try {
        const res = await fetch(`/api/patient/${patientId}/completed-queues`)
        if (res.status === 401) {
          handleAuthFailure()
        } else {
          const data = await res.json()
          if (res.ok && Array.isArray(data.queues)) {
            data.queues.forEach((q: { id: number; label: string }) => {
              if (!options.has(q.id)) options.set(q.id, q.label)
            })
          }
        }
      } catch {
        // Today's queues above remain available.
      }

      return Array.from(options.entries()).map(([id, label]) => ({ id, label }))
    },
    [demoMode, queues, handleAuthFailure]
  )

  const resetOdontogram = () => {
    setOdontoMode('interactive')
    setEditTeethStructure(false)
    setTeethQuadrants(DEFAULT_TEETH_QUADRANTS)
    setToothMarks({})
    setLegendItems(DEFAULT_LEGEND)
    setActiveBrush(DEFAULT_LEGEND[0])
    setEditingLegend(null)
    setNewToothInput('')
    setNewToothQuadrant('ur')
    setNewTagLabel('')
    setNewTagColor('#D08080')
    setJawScanFile(null)
    setJawScanPreview(null)
  }

  const photoSrc = (photo: VisitItem['photos'][number] | undefined) =>
    photo?.url || (photo?.fileId ? `/api/drive/image/${photo.fileId}` : '')

  const toLightboxPhotos = (photos: VisitItem['photos']): LightboxPhoto[] =>
    photos
      .map((photo, idx) => ({
        src: photoSrc(photo),
        name: photo.fileName || `Foto ${idx + 1}`,
      }))
      .filter((photo) => photo.src.length > 0)

  const openPhotoViewer = (photos: VisitItem['photos'], index: number) => {
    const selected = photos[index]
    const selectedSrc = photoSrc(selected)
    const list = toLightboxPhotos(photos)
    if (list.length === 0) {
      toast.warning('Tidak ada foto yang bisa ditampilkan')
      return
    }
    const selectedIndex = Math.max(
      0,
      list.findIndex((photo) => photo.src === selectedSrc)
    )
    setPhotoViewer({ photos: list, index: selectedIndex })
  }

  const openSinglePhotoViewer = (src: string, name: string) => {
    if (!src) return
    setPhotoViewer({ photos: [{ src, name }], index: 0 })
  }

  const openPatient = useCallback(
    async (patient: PatientItem, queueId?: number | null, editVisit?: VisitItem) => {
      setSelectedPatient(patient)
      setViewMode('form')
      setDeletedPhotoIds([])
      setNewPhotoFiles([])
      setNewPhotoPreviews([])
      setPhotoViewer(null)
      setSavedToast('')

      if (editVisit) {
        // Hydrate Edit EMR state immediately (0ms) from the already-loaded visit
        // so clicking "Edit" in Visit History feels instantaneous instead of waiting
        // on round-trip network fetches.
        const parsed = parseOdontogram(editVisit.catatanTambahan)
        setEditingVisitId(editVisit.id)
        setForm({
          queueId: editVisit.queueId,
          followUp: editVisit.followUpDate ? editVisit.followUpDate.slice(0, 10) : '',
          followUpTime: editVisit.followUpTime || '',
          complaint: editVisit.keluhanUtama || '',
          diagnosis: editVisit.diagnosa || '',
          procedure: editVisit.tindakan || '',
          doctor: editVisit.dokterPenanggungJawab || 'drg. Salsabila',
          prescription: editVisit.resepObat || '',
          notes: stripOdontogram(editVisit.catatanTambahan),
        })
        if (parsed) {
          setToothMarks(parsed.marks)
          setTeethQuadrants(parsed.quadrants)
          setLegendItems(parsed.legend)
          setActiveBrush(parsed.legend[0] || null)
        } else {
          resetOdontogram()
        }
        setExistingPhotos(editVisit.photos || [])

        const fallbackOption = {
          id: editVisit.queueId,
          label: editVisit.queueNumber
            ? `${formatQueueNumber(editVisit.queueNumber)} — ${formatDateID(editVisit.queueDate)}`
            : `Kunjungan #${editVisit.queueId}`,
        }
        setQueueOptions((prev) =>
          prev.some((o) => o.id === editVisit.queueId) ? prev : [...prev, fallbackOption]
        )

        requestAnimationFrame(() =>
          topRef.current?.scrollIntoView({
            behavior: window.matchMedia('(max-width: 639px)').matches ? 'auto' : 'smooth',
            block: 'start',
          })
        )

        // Refresh queue dropdown options silently in the background without blocking editing.
        try {
          const options = await loadQueueOptions(patient.id)
          const merged = options.some((o) => o.id === editVisit.queueId)
            ? options
            : [...options, fallbackOption]
          setQueueOptions(merged)
        } catch {
          // Existing fallback option remains selectable.
        }
        return
      }

      setLoadingContext(true)
      setEditingVisitId(null)
      setExistingPhotos([])
      resetOdontogram()

      const currentQueue = queueId ? queues.find((q) => q.id === queueId) : undefined
      setForm({
        ...emptyForm('drg. Salsabila'),
        queueId: 0,
        complaint: currentQueue?.keluhan || '',
      })

      try {
        const [options, history] = await Promise.all([
          loadQueueOptions(patient.id),
          loadHistory(patient.id),
        ])

        // A queue can only own one EMR record (unique constraint in the API).
        const usedQueueIds = new Set(history.map((visit) => visit.queueId))
        const finalOptions = options.filter((option) => !usedQueueIds.has(option.id))
        setQueueOptions(finalOptions)

        const target =
          finalOptions.find((o) => o.id === queueId)?.id ||
          finalOptions[0]?.id ||
          0
        setForm((prev) => ({ ...prev, queueId: target }))
      } catch {
        toast.error('Gagal memuat data rekam medis pasien')
      } finally {
        setLoadingContext(false)
        requestAnimationFrame(() =>
          topRef.current?.scrollIntoView({
            behavior: window.matchMedia('(max-width: 639px)').matches ? 'auto' : 'smooth',
            block: 'start',
          })
        )
      }
    },
    [queues, loadQueueOptions, loadHistory]
  )

  useEffect(() => {
    fetchPatients()
  }, [fetchPatients])

  useEffect(() => {
    if (initialPatient && !initialApplied.current) {
      initialApplied.current = true
      openPatient(initialPatient, initialQueueId ?? null)
    }
  }, [initialPatient, initialQueueId, openPatient])

  const handleToothClick = (toothId: string) => {
    if (!activeBrush) {
      toast.info('Tambahkan template tanda terlebih dahulu sebelum memetakan gigi.')
      return
    }
    const existing = toothMarks[toothId]
    if (existing && existing.label === activeBrush.label && existing.color === activeBrush.color) {
      setDangerConfirm({
        title: `Hapus Tanda Gigi ${toothId}?`,
        message: `Tanda "${existing.label}" pada nomor gigi ${toothId} akan dihapus dari peta odontogram.`,
        confirmLabel: 'Hapus Tanda',
        onConfirm: () => {
          setToothMarks((prev) => {
            const next = { ...prev }
            delete next[toothId]
            return next
          })
          setDangerConfirm(null)
        },
      })
      return
    }
    setToothMarks((prev) => ({
      ...prev,
      [toothId]: { color: activeBrush.color, label: activeBrush.label },
    }))
  }

  const handleAddToothNumber = () => {
    const cleaned = newToothInput.trim().replace(/\D/g, '')
    if (!cleaned) return
    const allExisting = [
      ...teethQuadrants.ur,
      ...teethQuadrants.ul,
      ...teethQuadrants.lr,
      ...teethQuadrants.ll,
    ]
    if (allExisting.includes(cleaned)) {
      toast.info(`Nomor gigi ${cleaned} sudah ada pada susunan.`)
      setNewToothInput('')
      return
    }
    setTeethQuadrants((prev) => {
      const updated = [...prev[newToothQuadrant], cleaned]
      updated.sort((a, b) => {
        const na = parseInt(a, 10)
        const nb = parseInt(b, 10)
        return newToothQuadrant === 'ur' || newToothQuadrant === 'lr' ? nb - na : na - nb
      })
      return { ...prev, [newToothQuadrant]: updated }
    })
    setNewToothInput('')
  }

  const requestRemoveToothNumber = (quadrantKey: 'ur' | 'ul' | 'lr' | 'll', toothId: string) => {
    setDangerConfirm({
      title: `Hapus Nomor Gigi ${toothId}?`,
      message: `Nomor gigi ${toothId} beserta penanda kondisinya akan dihapus dari susunan odontogram ini.`,
      confirmLabel: 'Hapus Nomor Gigi',
      onConfirm: () => {
        setTeethQuadrants((prev) => ({
          ...prev,
          [quadrantKey]: prev[quadrantKey].filter((t) => t !== toothId),
        }))
        setToothMarks((prev) => {
          const next = { ...prev }
          delete next[toothId]
          return next
        })
        setDangerConfirm(null)
      },
    })
  }

  const handleAddCustomLegend = () => {
    if (!newTagLabel.trim()) {
      toast.error('Nama template tanda wajib diisi.')
      return
    }
    const item = { id: `tag-${Date.now()}`, label: newTagLabel.trim(), color: newTagColor }
    setLegendItems((prev) => [...prev, item])
    setActiveBrush(item)
    setNewTagLabel('')
  }

  const openLegendEditor = (item: LegendItem) => {
    setEditingLegend(item)
    setLegendDraft({ label: item.label, color: item.color })
  }

  const saveLegendEdit = () => {
    if (!editingLegend) return
    const label = legendDraft.label.trim()
    if (!label) {
      toast.error('Nama template tanda wajib diisi.')
      return
    }
    const updated: LegendItem = { ...editingLegend, label, color: legendDraft.color }
    setLegendItems((prev) => prev.map((item) => (item.id === updated.id ? updated : item)))
    setActiveBrush((prev) => (prev?.id === updated.id ? updated : prev))
    setToothMarks((prev) => {
      const next = { ...prev }
      Object.entries(next).forEach(([tooth, mark]) => {
        if (mark.label === editingLegend.label && mark.color === editingLegend.color) {
          next[tooth] = { label: updated.label, color: updated.color }
        }
      })
      return next
    })
    setEditingLegend(null)
    toast.success('Template tanda diperbarui')
  }

  const requestRemoveLegend = (item: LegendItem) => {
    setDangerConfirm({
      title: `Hapus Template "${item.label}"?`,
      message:
        'Template ini akan dihapus dari daftar. Tanda gigi yang memakai template ini juga akan dibersihkan.',
      confirmLabel: 'Hapus Template',
      onConfirm: () => {
        const remaining = legendItems.filter((legend) => legend.id !== item.id)
        setLegendItems(remaining)
        setToothMarks((prev) => {
          const next = { ...prev }
          Object.entries(next).forEach(([tooth, mark]) => {
            if (mark.label === item.label && mark.color === item.color) delete next[tooth]
          })
          return next
        })
        setActiveBrush((prev) => (prev?.id === item.id ? remaining[0] || null : prev))
        if (editingLegend?.id === item.id) setEditingLegend(null)
        setDangerConfirm(null)
      },
    })
  }

  const requestClearLegends = () => {
    setDangerConfirm({
      title: 'Hapus Semua Template Tanda?',
      message:
        'Semua template odontogram akan dihapus dan peta gigi dikosongkan. Anda bisa menambahkan template baru sesuai kebutuhan dokter.',
      confirmLabel: 'Hapus Semua',
      onConfirm: () => {
        setLegendItems([])
        setToothMarks({})
        setActiveBrush(null)
        setEditingLegend(null)
        setDangerConfirm(null)
        toast.success('Semua template tanda dihapus')
      },
    })
  }

  const copyFindingsToDiagnosis = () => {
    const entries = Object.entries(toothMarks)
    if (entries.length === 0) {
      toast.info('Belum ada temuan gigi untuk disalin.')
      return
    }
    const summary = entries.map(([tooth, info]) => `Gigi ${tooth} (${info.label})`).join(', ')
    setForm((prev) => ({
      ...prev,
      diagnosis: prev.diagnosis ? `${prev.diagnosis}; ${summary}` : summary,
    }))
  }

  const handleSaveEmr = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedPatient) return
    if (!form.queueId) {
      toast.error('Pilih referensi antrean terlebih dahulu.')
      return
    }
    if (!form.diagnosis.trim() || !form.procedure.trim() || !form.doctor.trim()) {
      toast.error('Diagnosa, tindakan, dan dokter penanggung jawab wajib diisi.')
      return
    }

    setSaving(true)

    if (demoMode) {
      const embeddedNotes = embedOdontogram(form.notes, {
        marks: toothMarks,
        quadrants: teethQuadrants,
        legend: legendItems,
      })
      const keptPhotos = existingPhotos.filter((p) => !deletedPhotoIds.includes(p.id))
      const uploadedLocalPhotos: VisitItem['photos'] = [
        ...newPhotoFiles.map((file, idx) => ({
          id: Date.now() + idx,
          fileId: null,
          fileName: file.name,
          url: URL.createObjectURL(file),
        })),
        ...(jawScanFile
          ? [
              {
                id: Date.now() + 999,
                fileId: null,
                fileName: jawScanFile.name,
                url: URL.createObjectURL(jawScanFile),
              },
            ]
          : []),
      ]
      const matchedQueue = queues.find((q) => q.id === form.queueId)
      const nowIso = new Date().toISOString()
      const nextVisitId = editingVisitId || Date.now()
      const nextVisit: VisitItem = {
        id: nextVisitId,
        queueId: form.queueId,
        queueNumber: matchedQueue?.queueNumber ?? null,
        queueDate: matchedQueue?.createdAt ?? nowIso,
        keluhanUtama: form.complaint || null,
        diagnosa: form.diagnosis.trim(),
        tindakan: form.procedure.trim(),
        resepObat: form.prescription || null,
        catatanTambahan: embeddedNotes,
        dokterPenanggungJawab: form.doctor.trim(),
        followUpDate: form.followUp ? `${form.followUp}T00:00:00.000Z` : null,
        followUpTime: form.followUpTime.trim() || null,
        createdAt: nowIso,
        photos: [...keptPhotos, ...uploadedLocalPhotos],
      }

      onDemoSaveVisit?.(selectedPatient.id, nextVisit, Boolean(editingVisitId))
      setVisits((prev) =>
        editingVisitId
          ? prev.map((v) => (v.id === editingVisitId ? nextVisit : v))
          : [nextVisit, ...prev]
      )
      setEditingVisitId(nextVisitId)
      setExistingPhotos(nextVisit.photos)
      setDeletedPhotoIds([])
      setNewPhotoFiles([])
      setNewPhotoPreviews([])
      setJawScanFile(null)
      setJawScanPreview(null)
      const message = editingVisitId
        ? 'Rekam medis simulasi berhasil diperbarui (hanya lokal).'
        : 'EMR simulasi tersimpan ke riwayat kunjungan (reset saat refresh).'
      setSavedToast(message)
      toast.success(message)
      if (onSaved) onSaved()
      setSaving(false)
      setTimeout(() => setSavedToast(''), 3600)
      return
    }

    const body = new FormData()
    body.append('queueId', String(form.queueId))
    body.append('keluhanUtama', form.complaint)
    body.append('diagnosa', form.diagnosis.trim())
    body.append('tindakan', form.procedure.trim())
    body.append('resepObat', form.prescription)
    body.append(
      'catatanTambahan',
      embedOdontogram(form.notes, {
        marks: toothMarks,
        quadrants: teethQuadrants,
        legend: legendItems,
      })
    )
    body.append('dokterPenanggungJawab', form.doctor.trim())
    if (form.followUp) body.append('followUpDate', form.followUp)
    if (form.followUpTime.trim()) body.append('followUpTime', form.followUpTime.trim())
    if (deletedPhotoIds.length > 0) body.append('deletePhotoIds', deletedPhotoIds.join(','))
    newPhotoFiles.forEach((file) => body.append('photos', file))
    if (jawScanFile) body.append('photos', jawScanFile)

    const url = editingVisitId
      ? `/api/patient/${selectedPatient.id}/emr?visitId=${editingVisitId}`
      : `/api/patient/${selectedPatient.id}/emr`

    try {
      const res = await fetch(url, { method: editingVisitId ? 'PUT' : 'POST', body })
      const data = await res.json().catch(() => ({}))
      if (res.status === 401) return handleAuthFailure()
      if (!res.ok) {
        toast.error(data.error || 'Gagal menyimpan rekam medis')
        return
      }

      const message = editingVisitId
        ? 'Rekam medis kunjungan berhasil diperbarui.'
        : 'EMR baru tersimpan ke riwayat kunjungan pasien.'
      setSavedToast(message)
      toast.success(message)
      if (onSaved) onSaved()

      if (!editingVisitId && data.visit_id) {
        setEditingVisitId(Number(data.visit_id))
      }

      const [refreshedHistory] = await Promise.all([
        loadHistory(selectedPatient.id),
        loadQueueOptions(selectedPatient.id),
      ])

      const savedVisitId = editingVisitId || Number(data.visit_id)
      const savedVisit = refreshedHistory.find((visit) => visit.id === savedVisitId)
      setExistingPhotos(savedVisit?.photos || [])
      setDeletedPhotoIds([])
      setNewPhotoFiles([])
      setNewPhotoPreviews([])
      setJawScanFile(null)
      setJawScanPreview(null)
      setTimeout(() => setSavedToast(''), 3600)
    } catch {
      toast.error('Terjadi kesalahan saat menyimpan EMR')
    } finally {
      setSaving(false)
    }
  }

  const filteredPatients = patients.filter((p) => {
    const term = search.trim().toLowerCase()
    if (!term) return true
    return (
      p.name.toLowerCase().includes(term) ||
      (p.noRm || '').toLowerCase().includes(term) ||
      (p.phone || '').toLowerCase().includes(term) ||
      (p.email || '').toLowerCase().includes(term)
    )
  })

  useEffect(() => {
    setPatientPage(1)
  }, [search, patients.length])

  const totalPatientsCount = filteredPatients.length
  const totalPatientPages = Math.max(1, Math.ceil(totalPatientsCount / EMR_PAGE_SIZE))
  const safePatientPage = Math.min(patientPage, totalPatientPages)
  const patientStartIndex = (safePatientPage - 1) * EMR_PAGE_SIZE
  const paginatedPatients = filteredPatients.slice(
    patientStartIndex,
    patientStartIndex + EMR_PAGE_SIZE
  )
  const patientRangeStart = totalPatientsCount === 0 ? 0 : patientStartIndex + 1
  const patientRangeEnd = Math.min(patientStartIndex + EMR_PAGE_SIZE, totalPatientsCount)

  /* ------------------------------------------------------------------ LIST */
  if (viewMode === 'list') {
    const isFiltering = search.trim().length > 0

    const renderPaginationBar = () => {
      if (totalPatientsCount <= EMR_PAGE_SIZE) return null
      return (
        <div className="px-4 sm:px-5 py-3 border-t border-[var(--adm-hairline)] bg-[var(--adm-recessed)]/45 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-[var(--adm-text-muted)] tabular-nums">
            Menampilkan {patientRangeStart}–{patientRangeEnd} dari {totalPatientsCount} pasien
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPatientPage((prev) => Math.max(1, prev - 1))}
              disabled={safePatientPage <= 1}
              className="group inline-flex h-9 items-center gap-1 px-3.5 rounded-xl bg-[var(--adm-elevated)] border border-[var(--adm-hairline)] hover:border-[var(--adm-accent)] text-xs font-semibold text-[var(--adm-text)] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-3.5 h-3.5 text-[var(--adm-text-muted)] group-hover:text-[var(--adm-accent)] transition-colors" />
              <span>Sebelumnya</span>
            </button>
            <span className="font-mono-tech text-xs tabular-nums text-[var(--adm-text-subtle)] px-1">
              {safePatientPage} / {totalPatientPages}
            </span>
            <button
              type="button"
              onClick={() => setPatientPage((prev) => Math.min(totalPatientPages, prev + 1))}
              disabled={safePatientPage >= totalPatientPages}
              className="group inline-flex h-9 items-center gap-1 px-3.5 rounded-xl bg-[var(--adm-elevated)] border border-[var(--adm-hairline)] hover:border-[var(--adm-accent)] text-xs font-semibold text-[var(--adm-text)] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <span>Berikutnya</span>
              <ChevronRight className="w-3.5 h-3.5 text-[var(--adm-text-muted)] group-hover:text-[var(--adm-accent)] transition-colors" />
            </button>
          </div>
        </div>
      )
    }

    return (
      <div className="space-y-5 sm:space-y-6">
        {/* Directory Header & Unified Search Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-[-0.02em] text-[var(--adm-text)]">
              Pilih Pasien untuk EMR
            </h1>
            <p className="mt-1 text-xs text-[var(--adm-text-muted)]">
              Rekam Medis Elektronik · Pilih pasien untuk membuka odontogram FDI dan riwayat klinis
            </p>
          </div>

          <div className="adm-recessed relative flex items-center h-10 rounded-xl w-full lg:w-96 shrink-0">
            <Search
              className="w-4 h-4 ml-3.5 shrink-0 text-[var(--adm-text-subtle)] pointer-events-none"
              strokeWidth={1.85}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, No. RM, nomor HP, atau email..."
              aria-label="Cari pasien EMR"
              className="w-full h-full bg-transparent pl-2.5 pr-9 text-sm text-[var(--adm-text)] placeholder:text-[var(--adm-text-subtle)] focus:outline-none"
            />
            {isFiltering && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Hapus pencarian pasien"
                className="absolute right-1.5 inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--adm-text-subtle)] hover:text-[var(--adm-text)] hover:bg-[var(--adm-elevated)] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Desktop & Tablet Patient Ledger (md+) */}
        <div className="hidden md:block adm-card rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--adm-hairline)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm font-semibold text-[var(--adm-text)]">
              <span>Direktori Pasien</span>
              <span className="font-mono-tech text-[11px] font-semibold tabular-nums px-2 py-0.5 rounded-md bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] text-[var(--adm-text-muted)]">
                {isFiltering ? `${filteredPatients.length}/${patients.length}` : patients.length}
              </span>
            </div>
            {isFiltering && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--adm-accent)] hover:underline underline-offset-4 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Hapus filter</span>
              </button>
            )}
          </div>

          <div className="w-full overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[var(--adm-recessed)] border-b border-[var(--adm-hairline)] text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--adm-text-subtle)]">
                  <th className="py-2.5 pl-5 pr-3 w-14 whitespace-nowrap">No</th>
                  <th className="py-2.5 px-3">Pasien &amp; No. RM</th>
                  <th className="py-2.5 px-3 w-[176px] whitespace-nowrap">Kontak HP</th>
                  <th className="hidden lg:table-cell py-2.5 px-3 w-[250px] whitespace-nowrap">
                    Email
                  </th>
                  <th className="py-2.5 pl-3 pr-5 w-[144px] text-right whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--adm-hairline)]">
                {loadingPatients ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-12 text-center text-xs text-[var(--adm-text-muted)]"
                    >
                      Memuat data pasien...
                    </td>
                  </tr>
                ) : filteredPatients.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center space-y-2">
                      <p className="text-xs sm:text-sm text-[var(--adm-text-muted)]">
                        {isFiltering
                          ? `Tidak ada pasien yang cocok dengan “${search.trim()}”.`
                          : 'Belum ada data pasien terdaftar.'}
                      </p>
                      {isFiltering && (
                        <button
                          type="button"
                          onClick={() => setSearch('')}
                          className="inline-flex h-9 items-center gap-1.5 px-3.5 rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] text-xs font-medium text-[var(--adm-text)] hover:border-[var(--adm-accent)] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5 text-[var(--adm-accent)]" />
                          <span>Reset Pencarian</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  paginatedPatients.map((patient, index) => {
                    const rowNumber = patientStartIndex + index + 1
                    const patientHasAllergy = hasClinicalAllergy(patient.allergies)
                    return (
                    <tr
                      key={patient.id}
                      className="transition-colors duration-150 hover:bg-[var(--adm-surface-hover)]"
                    >
                      <td className="py-3 pl-5 pr-3 align-middle whitespace-nowrap font-mono-tech text-xs font-semibold tabular-nums text-[var(--adm-text-subtle)]">
                        {String(rowNumber).padStart(2, '0')}
                      </td>
                      <td className="py-3 px-3 align-middle min-w-[200px]">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm text-[var(--adm-text)] leading-snug">
                            {patient.name}
                          </span>
                          {patientHasAllergy && (
                            <span
                              title={`Alergi Obat: ${patient.allergies}`}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-50 border border-amber-300 text-amber-900 dark:bg-amber-500/15 dark:border-amber-400/35 dark:text-amber-200 text-[10px] font-semibold"
                            >
                              <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                              <span>Alergi</span>
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 font-mono-tech text-[11px] tabular-nums text-[var(--adm-text-subtle)]">
                          {patient.noRm || 'No. RM belum terbit'}
                        </div>
                      </td>
                      <td className="py-3 px-3 align-middle whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 font-mono-tech text-xs tabular-nums text-[var(--adm-text-muted)]">
                          {patient.phone ? (
                            <>
                              <Phone className="w-3 h-3 opacity-55 shrink-0" />
                              <span>{patient.phone}</span>
                            </>
                          ) : (
                            <span className="text-[var(--adm-text-subtle)]">—</span>
                          )}
                        </div>
                        {patient.email && (
                          <div
                            title={patient.email}
                            className="lg:hidden mt-0.5 max-w-[190px] truncate text-[11px] text-[var(--adm-text-subtle)]"
                          >
                            {patient.email}
                          </div>
                        )}
                      </td>
                      <td className="hidden lg:table-cell py-3 px-3 align-middle max-w-[250px]">
                        {patient.email ? (
                          <div
                            title={patient.email}
                            className="flex items-center gap-1.5 text-xs text-[var(--adm-text-muted)] min-w-0"
                          >
                            <Mail className="w-3 h-3 opacity-55 shrink-0" />
                            <span className="truncate">{patient.email}</span>
                          </div>
                        ) : (
                          <span className="text-xs text-[var(--adm-text-subtle)]">—</span>
                        )}
                      </td>
                      <td className="py-3 pl-3 pr-5 align-middle text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openPatient(patient)}
                          className="inline-flex h-9 items-center justify-center gap-1.5 px-4 rounded-xl bg-[var(--adm-accent-soft)] hover:bg-[var(--adm-accent)] hover:text-white dark:hover:text-[#0E0F12] text-xs font-semibold text-[var(--adm-accent)] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <span>Kelola EMR</span>
                        </button>
                      </td>
                    </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
          {renderPaginationBar()}
        </div>

        {/* Mobile Patient Cards (< md) */}
        <div className="md:hidden adm-card rounded-2xl overflow-hidden divide-y divide-[var(--adm-hairline)]">
          {loadingPatients ? (
            <div className="p-8 text-center text-xs text-[var(--adm-text-muted)]">
              Memuat data pasien...
            </div>
          ) : filteredPatients.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <p className="text-xs text-[var(--adm-text-muted)]">
                {isFiltering
                  ? `Tidak ada pasien cocok untuk “${search.trim()}”.`
                  : 'Belum ada data pasien terdaftar.'}
              </p>
              {isFiltering && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="inline-flex h-9 items-center gap-1.5 px-3.5 rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] text-xs font-medium text-[var(--adm-text)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5 text-[var(--adm-accent)]" />
                  <span>Reset Pencarian</span>
                </button>
              )}
            </div>
          ) : (
            paginatedPatients.map((patient, index) => {
              const rowNumber = patientStartIndex + index + 1
              const patientHasAllergy = hasClinicalAllergy(patient.allergies)
              return (
              <article key={patient.id} className="p-4 space-y-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-tech text-[11px] font-semibold tabular-nums text-[var(--adm-text-subtle)] shrink-0">
                      {String(rowNumber).padStart(2, '0')}
                    </span>
                    <h3 className="text-sm font-semibold text-[var(--adm-text)] break-words">
                      {patient.name}
                    </h3>
                    {patientHasAllergy && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-50 border border-amber-300 text-amber-900 dark:bg-amber-500/15 dark:border-amber-400/35 dark:text-amber-200 text-[10px] font-semibold">
                        <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                        <span>Alergi</span>
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 pl-6 font-mono-tech text-[11px] tabular-nums text-[var(--adm-text-subtle)]">
                    {patient.noRm || 'No. RM belum terbit'}
                  </p>
                </div>

                <div className="pl-6 space-y-1 text-xs border-t border-[var(--adm-hairline)] pt-2.5">
                  <div className="flex items-center gap-1.5 font-mono-tech tabular-nums text-[var(--adm-text-muted)]">
                    <Phone className="w-3 h-3 opacity-55 shrink-0" />
                    <span className="whitespace-nowrap">{patient.phone || '—'}</span>
                  </div>
                  {patient.email && (
                    <div
                      title={patient.email}
                      className="flex items-center gap-1.5 text-[var(--adm-text-subtle)] min-w-0"
                    >
                      <Mail className="w-3 h-3 opacity-55 shrink-0" />
                      <span className="truncate">{patient.email}</span>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => openPatient(patient)}
                  className="h-10 w-full touch-manipulation rounded-xl bg-[var(--adm-accent-soft)] hover:bg-[var(--adm-accent)] hover:text-white dark:hover:text-[#0E0F12] px-4 text-xs font-semibold text-[var(--adm-accent)] transition-colors cursor-pointer"
                >
                  Kelola EMR
                </button>
              </article>
              )
            })
          )}
          {renderPaginationBar()}
        </div>
      </div>
    )
  }

  /* ------------------------------------------------------------------ FORM */
  const quadrantCards: { key: 'ur' | 'ul' | 'lr' | 'll'; title: string; code: string }[] = [
    { key: 'ur', title: 'Rahang Atas Kanan', code: 'Q1' },
    { key: 'ul', title: 'Rahang Atas Kiri', code: 'Q2' },
    { key: 'lr', title: 'Rahang Bawah Kanan', code: 'Q4' },
    { key: 'll', title: 'Rahang Bawah Kiri', code: 'Q3' },
  ]

  const totalTeethMapped =
    teethQuadrants.ur.length +
    teethQuadrants.ul.length +
    teethQuadrants.lr.length +
    teethQuadrants.ll.length
  const activeFindingsCount = Object.keys(toothMarks).length

  return (
    <div ref={topRef} className="min-w-0 space-y-5 adm-panel-shift">
      <form onSubmit={handleSaveEmr} className="min-w-0 space-y-5">
        {/* Top Workspace Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <button
              type="button"
              onClick={() => {
                setViewMode('list')
                setEditingVisitId(null)
              }}
              className="inline-flex min-h-8 items-center gap-1.5 text-xs font-medium text-[var(--adm-text-muted)] hover:text-[var(--adm-accent)] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" strokeWidth={1.85} />
              <span>Kembali ke Daftar Pasien EMR</span>
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[var(--adm-text)] break-words">
                {editingVisitId ? 'Edit EMR' : 'EMR'} —{' '}
                <span className="text-[var(--adm-accent)]">{selectedPatient?.name}</span>
              </h1>
              <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] font-mono-tech text-[11px] font-semibold tracking-[0.04em] tabular-nums text-[var(--adm-text-muted)]">
                {(patients.find((p) => p.id === selectedPatient?.id)?.noRm ??
                  selectedPatient?.noRm) ||
                  'No. RM belum terbit'}
              </span>
              {(() => {
                const resolvedAllergies =
                  patients.find((p) => p.id === selectedPatient?.id)?.allergies ??
                  selectedPatient?.allergies
                if (!hasClinicalAllergy(resolvedAllergies)) return null
                return (
                  <span
                    role="status"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 dark:bg-amber-500/15 dark:border-amber-400/35 dark:text-amber-100 text-xs font-semibold"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300 shrink-0" />
                    <span>Alergi Obat: {resolvedAllergies}</span>
                  </span>
                )
              })()}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {editingVisitId && (
              <button
                type="button"
                onClick={() => {
                  setEditingVisitId(null)
                  setExistingPhotos([])
                  setDeletedPhotoIds([])
                  resetOdontogram()
                  setForm({ ...emptyForm('drg. Salsabila'), queueId: queueOptions[0]?.id || 0 })
                }}
                className="inline-flex h-10 items-center gap-1.5 px-4 rounded-xl bg-[var(--adm-elevated)] border border-[var(--adm-hairline)] hover:border-[var(--adm-accent)] text-xs font-semibold text-[var(--adm-text)] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5 text-[var(--adm-accent)]" />
                <span>Batal Edit</span>
              </button>
            )}
          </div>
        </div>

        {/* ================================== SPLIT-COLUMN CLINICAL WORKSPACE */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN (lg:col-span-7): Interactive Odontogram FDI / Jaw Scan */}
          <section className="lg:col-span-7 lg:sticky lg:top-20 adm-card min-w-0 rounded-2xl p-5 space-y-4">
            {/* Panel Header + Mode Controls */}
            <div className="flex flex-col gap-3 pb-4 border-b border-[var(--adm-hairline)]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--adm-text-subtle)]">
                    Standar FDI · 32 Gigi Dewasa
                  </span>
                  <h2 className="mt-0.5 text-base font-bold text-[var(--adm-text)]">
                    Peta Gigi Interaktif / Unggah Scan Rahang
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => setEditTeethStructure((prev) => !prev)}
                  className={`inline-flex h-9 items-center gap-1.5 px-3.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    editTeethStructure
                      ? 'bg-[var(--adm-accent)] text-white dark:text-[#0E0F12]'
                      : 'bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] text-[var(--adm-text)] hover:border-[var(--adm-accent)]'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                  <span>{editTeethStructure ? 'Selesai Edit Gigi' : 'Edit Susunan Gigi'}</span>
                </button>
              </div>

              <div className="adm-track inline-flex flex-wrap items-center p-1 rounded-xl gap-1 self-start">
                {[
                  { id: 'blank', label: 'Kosongkan' },
                  { id: 'interactive', label: 'Odontogram FDI' },
                  { id: 'scan', label: 'Unggah Scan Rahang' },
                ].map((mode) => {
                  const active = odontoMode === mode.id
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => {
                        if (mode.id === 'blank') {
                          if (Object.keys(toothMarks).length > 0) {
                            setDangerConfirm({
                              title: 'Kosongkan Semua Tanda Gigi?',
                              message:
                                'Seluruh penanda kondisi pada peta odontogram saat ini akan dibersihkan.',
                              confirmLabel: 'Ya, Kosongkan',
                              onConfirm: () => {
                                setToothMarks({})
                                setOdontoMode('blank')
                                setDangerConfirm(null)
                              },
                            })
                          } else {
                            setOdontoMode('blank')
                          }
                        } else {
                          setOdontoMode(mode.id as 'interactive' | 'scan')
                        }
                      }}
                      className={`h-8 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'adm-pill-active text-[var(--adm-accent)]'
                          : 'border border-transparent text-[var(--adm-text-muted)] hover:text-[var(--adm-text)]'
                      }`}
                    >
                      {mode.label}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Edit Structure Helper Strip */}
            {editTeethStructure && (
              <div className="bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] rounded-xl p-3.5 space-y-3">
                <p className="text-xs leading-relaxed text-[var(--adm-text-muted)]">
                  <span className="font-semibold text-[var(--adm-accent)]">
                    Mode Edit Susunan Gigi Aktif:
                  </span>{' '}
                  Tambah nomor gigi baru (misal: 19, 29, atau gigi susu 51–85) atau klik tanda{' '}
                  <strong className="text-[var(--adm-text)]">×</strong> pada kotak gigi untuk
                  menghapus.
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={newToothQuadrant}
                    onChange={(e) => setNewToothQuadrant(e.target.value as typeof newToothQuadrant)}
                    className="bg-[var(--adm-elevated)] border border-[var(--adm-hairline)] h-9 flex-1 min-w-[160px] px-3 rounded-lg text-xs text-[var(--adm-text)] focus:outline-none focus:border-[var(--adm-accent)]"
                    aria-label="Pilih kuadran gigi"
                  >
                    <option value="ur">Rahang Atas Kanan (11–18)</option>
                    <option value="ul">Rahang Atas Kiri (21–28)</option>
                    <option value="lr">Rahang Bawah Kanan (41–48)</option>
                    <option value="ll">Rahang Bawah Kiri (31–38)</option>
                  </select>
                  <input
                    type="text"
                    maxLength={2}
                    value={newToothInput}
                    onChange={(e) => setNewToothInput(e.target.value)}
                    placeholder="No. Gigi"
                    className="bg-[var(--adm-elevated)] border border-[var(--adm-hairline)] h-9 w-24 px-3 rounded-lg text-xs font-mono-tech tabular-nums text-[var(--adm-text)] focus:outline-none focus:border-[var(--adm-accent)]"
                  />
                  <button
                    type="button"
                    onClick={handleAddToothNumber}
                    className="h-9 px-3.5 rounded-lg bg-[var(--adm-accent)] hover:bg-[var(--adm-accent-hover)] text-white dark:text-[#0E0F12] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    + Tambah Gigi
                  </button>
                </div>
              </div>
            )}

            {/* Jaw Scan Mode */}
            {odontoMode === 'scan' && (
              <div className="space-y-3">
                <label className="adm-recessed flex min-h-28 flex-col items-center justify-center py-6 px-5 rounded-xl border-dashed !border-[var(--adm-accent)]/45 cursor-pointer hover:border-[var(--adm-accent)] transition-colors">
                  <Upload className="w-5 h-5 text-[var(--adm-accent)]" strokeWidth={1.85} />
                  <span className="mt-2 text-xs font-semibold text-[var(--adm-text)]">
                    Unggah Foto Intraoral / Scan Rontgen Rahang
                  </span>
                  <span className="mt-0.5 text-[11px] text-[var(--adm-text-subtle)]">
                    Format JPG atau PNG
                  </span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) {
                        setJawScanFile(file)
                        setJawScanPreview(URL.createObjectURL(file))
                      }
                    }}
                  />
                </label>

                {jawScanPreview && (
                  <div className="relative inline-block">
                    <ClinicalPhotoThumb
                      src={jawScanPreview}
                      name={jawScanFile?.name || 'Scan Rahang'}
                      size="scan"
                      onOpen={() => openSinglePhotoViewer(jawScanPreview, 'Scan Rahang')}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDangerConfirm({
                          title: 'Hapus Foto Scan Rahang?',
                          message:
                            'Gambar scan rontgen/rahang yang diunggah akan dihapus dari lembar EMR ini.',
                          confirmLabel: 'Hapus Gambar',
                          onConfirm: () => {
                            setJawScanFile(null)
                            setJawScanPreview(null)
                            setDangerConfirm(null)
                          },
                        })
                      }
                      className="absolute top-2 right-2 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-rose-600 hover:bg-rose-700 text-white shadow cursor-pointer transition-colors"
                      aria-label="Hapus scan rahang"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Custom Marker Templates */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[var(--adm-text)]">
                    Template Tanda Odontogram
                  </span>
                  <span className="font-mono-tech text-[11px] tabular-nums px-2 py-0.5 rounded-md bg-[var(--adm-recessed)] text-[var(--adm-text-subtle)]">
                    {legendItems.length} aktif
                  </span>
                </div>
                {legendItems.length > 0 && (
                  <button
                    type="button"
                    onClick={requestClearLegends}
                    className="inline-flex h-8 items-center gap-1.5 px-2.5 rounded-lg border border-rose-500/30 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus Semua</span>
                  </button>
                )}
              </div>

              {legendItems.length === 0 ? (
                <p className="text-xs py-1 text-[var(--adm-text-subtle)]">
                  Belum ada template. Tambahkan tanda baru untuk mulai memetakan kondisi gigi.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {legendItems.map((leg) => {
                    const isActive = activeBrush?.id === leg.id
                    return (
                      <div
                        key={leg.id}
                        className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 transition-colors ${
                          isActive
                            ? 'bg-[var(--adm-elevated)] border-[var(--adm-accent)] shadow-xs'
                            : 'bg-[var(--adm-recessed)] border-[var(--adm-hairline)] hover:border-[var(--adm-border-strong)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setActiveBrush(leg)}
                          aria-pressed={isActive}
                          className="flex-1 min-w-0 inline-flex items-center gap-2 text-left text-xs cursor-pointer"
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0 ring-2 ring-black/5 dark:ring-white/10"
                            style={{ backgroundColor: leg.color }}
                          />
                          <span className="truncate font-semibold text-[var(--adm-text)]">
                            {leg.label}
                          </span>
                          {isActive && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[var(--adm-accent-soft)] text-[var(--adm-accent)] shrink-0">
                              Aktif
                            </span>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => openLegendEditor(leg)}
                          aria-label={`Edit template ${leg.label}`}
                          title={`Edit nama/warna ${leg.label}`}
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--adm-text-subtle)] hover:text-[var(--adm-accent)] hover:bg-[var(--adm-accent-soft)] transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => requestRemoveLegend(leg)}
                          aria-label={`Hapus template ${leg.label}`}
                          title={`Hapus ${leg.label}`}
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--adm-text-subtle)] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}

              {/* Add Custom Marker Bar */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="adm-recessed inline-flex items-center justify-center h-10 w-10 rounded-xl overflow-hidden shrink-0">
                  <input
                    type="color"
                    value={newTagColor}
                    onChange={(e) => setNewTagColor(e.target.value)}
                    className="h-7 w-7 border-0 bg-transparent cursor-pointer"
                    aria-label="Warna tanda baru"
                  />
                </div>
                <input
                  type="text"
                  value={newTagLabel}
                  onChange={(e) => setNewTagLabel(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      handleAddCustomLegend()
                    }
                  }}
                  placeholder="Nama template tanda baru..."
                  className="adm-recessed h-10 min-w-0 flex-1 px-3.5 rounded-xl text-xs focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddCustomLegend}
                  className="h-10 px-4 rounded-xl bg-[var(--adm-accent)] hover:bg-[var(--adm-accent-hover)] text-white dark:text-[#0E0F12] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  + Tambah Tanda
                </button>
              </div>
            </div>

            {/* 4-Quadrant FDI 32-Tooth Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {quadrantCards.map((quadrant) => (
                <div
                  key={quadrant.key}
                  className="bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] min-w-0 rounded-xl p-3 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[var(--adm-text-muted)]">
                      {quadrant.title}
                    </span>
                    <span className="font-mono-tech text-[10px] font-semibold text-[var(--adm-text-subtle)]">
                      {quadrant.code}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 justify-items-center gap-1.5">
                    {teethQuadrants[quadrant.key].map((t) => {
                      const mark = toothMarks[t]
                      return (
                        <div key={t} className="relative">
                          <button
                            type="button"
                            onClick={() => handleToothClick(t)}
                            style={
                              mark
                                ? {
                                    backgroundColor: `${mark.color}20`,
                                    borderColor: mark.color,
                                  }
                                : undefined
                            }
                            className={`flex h-10 w-9 sm:h-11 sm:w-10 flex-col items-center justify-center rounded-xl border text-xs tabular-nums transition-[border-color,background-color,transform] duration-150 active:scale-[0.95] motion-reduce:active:scale-100 cursor-pointer ${
                              mark
                                ? 'font-bold text-[var(--adm-text)] shadow-xs'
                                : 'bg-[var(--adm-elevated)] border-[var(--adm-hairline)] text-[var(--adm-text)] hover:border-[var(--adm-accent)] font-semibold'
                            }`}
                            aria-label={`Gigi ${t}${mark ? `, ${mark.label}` : ''}`}
                            title={mark ? `Gigi ${t}: ${mark.label}` : `Gigi ${t}`}
                          >
                            <span>{t}</span>
                            {mark && (
                              <span
                                className="mt-0.5 h-1.5 w-1.5 rounded-full"
                                style={{ backgroundColor: mark.color }}
                              />
                            )}
                          </button>
                          {editTeethStructure && (
                            <button
                              type="button"
                              onClick={() => requestRemoveToothNumber(quadrant.key, t)}
                              className="absolute -right-1.5 -top-1.5 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-rose-600 hover:bg-rose-700 text-[11px] text-white shadow cursor-pointer"
                              aria-label={`Hapus gigi ${t}`}
                            >
                              ×
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Bottom Odontogram Summary Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3.5 border-t border-[var(--adm-hairline)] text-xs">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[var(--adm-text-muted)] tabular-nums">
                <span>
                  Total gigi dipetakan:{' '}
                  <strong className="font-semibold text-[var(--adm-text)]">
                    {totalTeethMapped}
                  </strong>
                </span>
                <span aria-hidden="true" className="opacity-40">
                  ·
                </span>
                <span>
                  Temuan aktif:{' '}
                  <strong
                    className={`font-semibold ${
                      activeFindingsCount > 0
                        ? 'text-[var(--adm-accent)]'
                        : 'text-[var(--adm-text)]'
                    }`}
                  >
                    {activeFindingsCount} gigi
                  </strong>
                </span>
              </div>
              <button
                type="button"
                onClick={copyFindingsToDiagnosis}
                className={`inline-flex h-9 items-center gap-1.5 px-3.5 rounded-xl font-semibold transition-colors cursor-pointer ${
                  activeFindingsCount > 0
                    ? 'bg-[var(--adm-accent-soft)] hover:bg-[var(--adm-accent)] hover:text-white dark:hover:text-[#0E0F12] text-[var(--adm-accent)]'
                    : 'bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] text-[var(--adm-text-muted)] hover:text-[var(--adm-text)]'
                }`}
              >
                <Copy className="w-3.5 h-3.5" strokeWidth={1.85} />
                <span>Salin Temuan ke Diagnosa</span>
              </button>
            </div>
          </section>

          {/* RIGHT COLUMN (lg:col-span-5): Clinical Documentation Stack */}
          <div className="lg:col-span-5 space-y-5 min-w-0">
            {/* Card 1: Informasi Kunjungan */}
            <section className="adm-card min-w-0 rounded-2xl p-5 space-y-3.5">
              <div className="pb-3 border-b border-[var(--adm-hairline)]">
                <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--adm-text-subtle)]">
                  Detail Kunjungan
                </span>
                <h2 className="mt-0.5 text-base font-bold text-[var(--adm-text)]">
                  Informasi Kunjungan
                </h2>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="emr-queue"
                  className="block text-xs font-semibold text-[var(--adm-text)]"
                >
                  Referensi Antrean <span className="text-[var(--adm-accent)]">*</span>
                </label>
                <select
                  id="emr-queue"
                  value={form.queueId || ''}
                  onChange={(e) => setForm({ ...form, queueId: Number(e.target.value) })}
                  disabled={!!editingVisitId}
                  className="adm-recessed w-full h-10 px-3.5 rounded-xl text-sm focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed"
                  required
                >
                  <option value="">Pilih antrean pasien</option>
                  {queueOptions.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.label}
                    </option>
                  ))}
                </select>
                {editingVisitId ? (
                  <p className="text-[11px] text-[var(--adm-text-subtle)]">
                    Referensi antrean dikunci saat memperbarui EMR agar riwayat tetap utuh.
                  </p>
                ) : queueOptions.length === 0 ? (
                  <p className="text-[11px] text-[var(--adm-text-subtle)]">
                    Pasien ini belum memiliki antrean. Daftarkan antrean terlebih dahulu pada modul
                    Antrean.
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="emr-followup"
                  className="block text-xs font-semibold text-[var(--adm-text)]"
                >
                  Jadwal Kontrol Berikutnya (tanggal &amp; jam)
                </label>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    id="emr-followup"
                    type="date"
                    value={form.followUp}
                    onChange={(e) => setForm({ ...form, followUp: e.target.value })}
                    className="adm-recessed w-full h-10 px-3.5 rounded-xl text-sm tabular-nums focus:outline-none"
                  />
                  <input
                    id="emr-followup-time"
                    type="text"
                    value={form.followUpTime}
                    onChange={(e) => setForm({ ...form, followUpTime: e.target.value })}
                    placeholder="16:00 – 16:30 WIB"
                    className="adm-recessed w-full h-10 px-3.5 rounded-xl text-sm tabular-nums focus:outline-none"
                  />
                </div>
                <p className="text-[11px] text-[var(--adm-text-subtle)]">
                  Jadwal ini langsung tampil di tab Beranda &amp; Jadwal pada portal pasien.
                </p>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="emr-complaint"
                  className="block text-xs font-semibold text-[var(--adm-text)]"
                >
                  Keluhan Utama
                </label>
                <textarea
                  id="emr-complaint"
                  rows={2}
                  value={form.complaint}
                  onChange={(e) => setForm({ ...form, complaint: e.target.value })}
                  placeholder="Deskripsikan keluhan utama pasien..."
                  className="adm-recessed w-full px-3.5 py-2.5 rounded-xl text-sm focus:outline-none"
                />
              </div>
            </section>

            {/* Card 2: Diagnosa, Tindakan & Dokter */}
            <section className="adm-card min-w-0 rounded-2xl p-5 space-y-3.5">
              <div className="pb-3 border-b border-[var(--adm-hairline)]">
                <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--adm-text-subtle)]">
                  Penilaian Klinis
                </span>
                <h2 className="mt-0.5 text-base font-bold text-[var(--adm-text)]">
                  Diagnosa, Tindakan &amp; Dokter
                </h2>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="emr-diagnosis"
                  className="block text-xs font-semibold text-[var(--adm-text)]"
                >
                  Diagnosa <span className="text-[var(--adm-accent)]">*</span>
                </label>
                <input
                  id="emr-diagnosis"
                  type="text"
                  required
                  value={form.diagnosis}
                  onChange={(e) => setForm({ ...form, diagnosis: e.target.value })}
                  placeholder="Contoh: Pulpitis Irreversibel"
                  className="adm-recessed w-full h-10 px-3.5 rounded-xl text-sm focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="emr-procedure"
                  className="block text-xs font-semibold text-[var(--adm-text)]"
                >
                  Tindakan <span className="text-[var(--adm-accent)]">*</span>
                </label>
                <input
                  id="emr-procedure"
                  type="text"
                  required
                  value={form.procedure}
                  onChange={(e) => setForm({ ...form, procedure: e.target.value })}
                  placeholder="Contoh: Root Canal Treatment"
                  className="adm-recessed w-full h-10 px-3.5 rounded-xl text-sm focus:outline-none"
                />
                <div className="flex flex-wrap gap-1.5">
                  {PROCEDURE_CHIPS.map((chip) => {
                    const selected = form.procedure.trim().toLowerCase() === chip.toLowerCase()
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setForm({ ...form, procedure: chip })}
                        className={`h-8 px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[var(--adm-accent-soft)] border border-[var(--adm-accent)]/50 text-[var(--adm-accent)] font-semibold'
                            : 'bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] text-[var(--adm-text-muted)] hover:text-[var(--adm-text)] hover:border-[var(--adm-accent)]'
                        }`}
                      >
                        {chip}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="emr-doctor"
                  className="block text-xs font-semibold text-[var(--adm-text)]"
                >
                  Dokter Penanggung Jawab <span className="text-[var(--adm-accent)]">*</span>
                </label>
                <input
                  id="emr-doctor"
                  type="text"
                  value={form.doctor}
                  onChange={(e) => setForm({ ...form, doctor: e.target.value })}
                  placeholder="Nama dokter"
                  className="adm-recessed w-full h-10 px-3.5 rounded-xl text-sm focus:outline-none"
                />
              </div>
            </section>

            {/* Card 3: Resep, Catatan & Dokumentasi Foto */}
            <section className="adm-card min-w-0 rounded-2xl p-5 space-y-4">
              <div className="pb-3 border-b border-[var(--adm-hairline)]">
                <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--adm-text-subtle)]">
                  Tindak Lanjut &amp; Media
                </span>
                <h2 className="mt-0.5 text-base font-bold text-[var(--adm-text)]">
                  Resep, Catatan &amp; Dokumentasi Foto
                </h2>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="emr-prescription"
                  className="block text-xs font-semibold text-[var(--adm-text)]"
                >
                  Resep Obat
                </label>
                <textarea
                  id="emr-prescription"
                  rows={2}
                  value={form.prescription}
                  onChange={(e) => setForm({ ...form, prescription: e.target.value })}
                  placeholder="Tuliskan detail resep obat..."
                  className="adm-recessed w-full px-3.5 py-2.5 rounded-xl text-sm focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="emr-notes"
                  className="block text-xs font-semibold text-[var(--adm-text)]"
                >
                  Catatan Tambahan
                </label>
                <textarea
                  id="emr-notes"
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Catatan internal atau instruksi khusus..."
                  className="adm-recessed w-full px-3.5 py-2.5 rounded-xl text-sm focus:outline-none"
                />
              </div>

              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--adm-text)]">
                    Dokumentasi Foto
                  </span>
                  {(existingPhotos.length > 0 || newPhotoPreviews.length > 0) && (
                    <span className="font-mono-tech text-[11px] tabular-nums text-[var(--adm-text-subtle)]">
                      {existingPhotos.length + newPhotoPreviews.length} foto
                    </span>
                  )}
                </div>

                <label className="adm-recessed flex min-h-20 flex-col items-center justify-center py-3.5 px-3 rounded-xl border-dashed !border-[var(--adm-accent)]/45 text-xs cursor-pointer hover:border-[var(--adm-accent)] transition-colors">
                  <Upload className="w-4 h-4 text-[var(--adm-accent)]" strokeWidth={1.85} />
                  <span className="mt-1 font-semibold text-[var(--adm-text)]">
                    Unggah Foto Klinis
                  </span>
                  <input
                    type="file"
                    multiple
                    accept="image/png,image/jpeg"
                    className="hidden"
                    onChange={(e) => {
                      const files = Array.from(e.target.files || [])
                      if (files.length === 0) return
                      setNewPhotoFiles((prev) => [...prev, ...files])
                      setNewPhotoPreviews((prev) => [
                        ...prev,
                        ...files.map((file) => URL.createObjectURL(file)),
                      ])
                    }}
                  />
                </label>

                {(existingPhotos.length > 0 || newPhotoPreviews.length > 0) && (
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    {existingPhotos.map((photo, idx) => (
                      <div key={`existing-${photo.id}`} className="relative">
                        <ClinicalPhotoThumb
                          src={photoSrc(photo)}
                          name={photo.fileName || `Foto ${idx + 1}`}
                          size="md"
                          onOpen={() => openPhotoViewer(existingPhotos, idx)}
                          onUnavailable={() =>
                            toast.info('Pratinjau foto tidak tersedia saat ini.')
                          }
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setDangerConfirm({
                              title: `Hapus Dokumentasi Foto #${idx + 1}?`,
                              message:
                                'Foto klinis ini akan dihapus dari dokumentasi kunjungan saat EMR disimpan.',
                              confirmLabel: 'Hapus Foto',
                              onConfirm: () => {
                                setExistingPhotos((prev) => prev.filter((p) => p.id !== photo.id))
                                setDeletedPhotoIds((prev) => [...prev, photo.id])
                                setDangerConfirm(null)
                              },
                            })
                          }
                          className="absolute -top-2 -right-2 z-10 flex h-6 w-6 touch-manipulation items-center justify-center rounded-full bg-rose-600 hover:bg-rose-700 text-white shadow cursor-pointer transition-colors"
                          aria-label="Hapus foto"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                    {newPhotoPreviews.map((src, idx) => (
                      <div key={`new-${src}`} className="relative">
                        <ClinicalPhotoThumb
                          src={src}
                          name={newPhotoFiles[idx]?.name || `Foto baru ${idx + 1}`}
                          size="md"
                          onOpen={() =>
                            openSinglePhotoViewer(
                              src,
                              newPhotoFiles[idx]?.name || `Foto baru ${idx + 1}`
                            )
                          }
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setDangerConfirm({
                              title: `Hapus Foto Baru #${idx + 1}?`,
                              message:
                                'Foto yang belum diunggah akan dihapus dari daftar unggahan.',
                              confirmLabel: 'Hapus Foto',
                              onConfirm: () => {
                                setNewPhotoFiles((prev) => prev.filter((_, i) => i !== idx))
                                setNewPhotoPreviews((prev) => prev.filter((_, i) => i !== idx))
                                setDangerConfirm(null)
                              },
                            })
                          }
                          className="absolute -top-2 -right-2 z-10 flex h-6 w-6 touch-manipulation items-center justify-center rounded-full bg-rose-600 hover:bg-rose-700 text-white shadow cursor-pointer transition-colors"
                          aria-label="Hapus foto baru"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {deletedPhotoIds.length > 0 && (
                  <p className="text-[11px] text-[var(--adm-text-subtle)] tabular-nums">
                    {deletedPhotoIds.length} foto akan dihapus saat EMR disimpan.
                  </p>
                )}
              </div>
            </section>
          </div>
        </div>

        {/* ================================================ FOOTER ACTION BAR */}
        <div className="adm-card rounded-2xl px-5 py-4 flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center sm:gap-4">
          {savedToast ? (
            <span className="inline-flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{savedToast}</span>
            </span>
          ) : (
            <div className="flex items-center gap-2 text-xs text-[var(--adm-text-muted)]">
              <Calendar className="w-3.5 h-3.5 text-[var(--adm-accent)] shrink-0" strokeWidth={1.85} />
              <span>
                Operator:{' '}
                <strong className="font-semibold text-[var(--adm-text)]">{activeOperator}</strong>
              </span>
            </div>
          )}

          <div className="flex flex-col items-stretch gap-2.5 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              disabled={loadingContext}
              className="inline-flex h-11 w-full items-center justify-center gap-2 px-4 rounded-xl bg-[var(--adm-recessed)] border border-[var(--adm-hairline)] hover:border-[var(--adm-accent)] text-sm font-medium text-[var(--adm-text)] transition-colors cursor-pointer disabled:opacity-65 sm:w-auto"
            >
              <History className="w-4 h-4 text-[var(--adm-accent)]" strokeWidth={1.85} />
              <span>Riwayat Kunjungan</span>
              <span className="font-mono-tech text-[11px] font-semibold tabular-nums px-2 py-0.5 rounded-md bg-[var(--adm-elevated)] border border-[var(--adm-hairline)] text-[var(--adm-accent)]">
                {loadingContext ? '...' : visits.length}
              </span>
            </button>
            <button
              type="submit"
              disabled={saving || loadingContext || !form.queueId}
              className="inline-flex h-11 w-full items-center justify-center gap-2 px-6 rounded-xl bg-[var(--adm-accent)] hover:bg-[var(--adm-accent-hover)] text-white dark:text-[#0E0F12] text-sm font-semibold transition-[background-color,transform,opacity] duration-150 active:scale-[0.99] motion-reduce:active:scale-100 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed sm:w-auto"
            >
              <span>{saving ? 'Menyimpan...' : editingVisitId ? 'Perbarui EMR' : 'Simpan EMR'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* UNIFIED EMR MODALS (RIWAYAT KUNJUNGAN & EDIT TEMPLATE) */}
      <EmrModals
        historyOpen={historyOpen}
        onCloseHistory={() => setHistoryOpen(false)}
        selectedPatient={selectedPatient}
        visits={visits}
        photoSrc={photoSrc}
        onOpenPhotoViewer={openPhotoViewer}
        onEditVisit={(visit) => {
          setHistoryOpen(false)
          openPatient(selectedPatient as PatientItem, visit.queueId, visit)
        }}
        editingLegendLabel={editingLegend?.label ?? null}
        legendDraft={legendDraft}
        onChangeLegendDraft={setLegendDraft}
        onCloseLegendEditor={() => setEditingLegend(null)}
        onSaveLegendEdit={saveLegendEdit}
      />

      <DangerConfirmModal
        state={dangerConfirm}
        onClose={() => setDangerConfirm(null)}
        theme={theme}
      />

      <PhotoLightbox
        open={!!photoViewer}
        photos={photoViewer?.photos || []}
        index={photoViewer?.index || 0}
        onIndexChange={(index) =>
          setPhotoViewer((prev) => (prev ? { ...prev, index } : prev))
        }
        onClose={() => setPhotoViewer(null)}
        theme={theme}
      />
    </div>
  )
}
