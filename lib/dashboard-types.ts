export type QueueItem = {
  id: number
  queueNumber: number
  patientId: number
  patientName: string
  noRm?: string | null
  phone: string | null
  email: string | null
  keluhan: string | null
  status: 'WAITING' | 'CALLED' | 'COMPLETED'
  patientCode: string | null
  createdAt: string
  calledAt?: string | null
  completedAt?: string | null
}

export type PatientItem = {
  id: number
  noRm?: string | null
  name: string
  phone: string | null
  email: string | null
  dateOfBirth?: string | null
  allergies?: string | null
}

export type VisitPhoto = {
  id: number
  fileId: string | null
  fileName: string
  url: string
}

export type VisitItem = {
  id: number
  queueId: number
  queueNumber: number | null
  queueDate: string | null
  keluhanUtama: string | null
  diagnosa: string
  tindakan: string
  resepObat: string | null
  catatanTambahan: string | null
  dokterPenanggungJawab: string
  followUpDate: string | null
  followUpTime?: string | null
  createdAt: string
  photos: VisitPhoto[]
}

export type TransactionItem = {
  id: number
  queueId: number
  patientId: number
  amount: number | null
  paymentMethod: 'CASH' | 'TRANSFER' | null
  status: 'PENDING' | 'CONFIRMED' | null
  receiptUrl: string | null
  createdAt: string
  confirmedAt: string | null
  patient: { name: string; noRm?: string | null; phone?: string | null }
  queue: { queueNumber: number; procedure?: string | null }
}

export type FinancePeriod = 'daily' | 'weekly' | 'monthly'
export type FinanceDemoScenario = 'growth' | 'steady' | 'slow'

export type FinanceSeriesPoint = {
  key: string
  label: string
  sublabel: string
  revenue: number
  cash: number
  transfer: number
  count: number
}

export type FinancePeriodSummary = {
  period: FinancePeriod
  points: FinanceSeriesPoint[]
  currentTotal: number
  previousTotal: number
  percentChange: number | null
  comparisonLabel: string
  cashTotal: number
  transferTotal: number
  confirmedCount: number
}

export type FinanceAnalyticsPayload = {
  daily: FinancePeriodSummary
  weekly: FinancePeriodSummary
  monthly: FinancePeriodSummary
}

export type AuditEntry = {
  id: number
  timestamp: string
  admin: string
  action: string
  actionType?: string
  detail: string
  status: string
}

export const QUEUE_STATUS_LABEL: Record<string, string> = {
  WAITING: 'MENUNGGU',
  CALLED: 'SEDANG DILAYANI',
  COMPLETED: 'SELESAI',
}
