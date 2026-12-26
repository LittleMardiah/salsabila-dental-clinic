import {
  DEFAULT_LEGEND,
  DEFAULT_TEETH_QUADRANTS,
  embedOdontogram,
} from '@/lib/ui-theme'
import type {
  AuditEntry,
  FinanceAnalyticsPayload,
  FinanceDemoScenario,
  FinancePeriodSummary,
  FinanceSeriesPoint,
  PatientItem,
  QueueItem,
  TransactionItem,
  VisitItem,
} from '@/lib/dashboard-types'
import type { ReconcileHistoryItem } from '@/components/admin/FinanceWorkspace'
import type { DriveStorageState } from '@/components/admin/SettingsWorkspace'

export type AdminDemoState = {
  clinicOpen: boolean
  demoPortalEnabled: boolean
  queues: QueueItem[]
  patients: PatientItem[]
  visitsByPatient: Record<number, VisitItem[]>
  transactionsByScenario: Record<FinanceDemoScenario, TransactionItem[]>
  analyticsByScenario: Record<FinanceDemoScenario, FinanceAnalyticsPayload>
  reconcileHistory: ReconcileHistoryItem[]
  auditLogs: AuditEntry[]
  driveStorage: DriveStorageState
}

const SHORT_DAYS_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
const SHORT_MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
]

function isoMinutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString()
}

function isoDaysAgo(days: number, hour = 10, minute = 15): string {
  const dt = new Date()
  dt.setDate(dt.getDate() - days)
  dt.setHours(hour, minute, 0, 0)
  return dt.toISOString()
}

function isoDaysAhead(days: number): string {
  const dt = new Date()
  dt.setDate(dt.getDate() + days)
  return dt.toISOString()
}

function buildDailySeries(values: number[]): FinanceSeriesPoint[] {
  const today = new Date()
  return values.map((revenue, idx) => {
    const offset = idx - (values.length - 1)
    const dt = new Date(today)
    dt.setDate(dt.getDate() + offset)
    const dow = SHORT_DAYS_ID[dt.getDay()] || ''
    const monthName = SHORT_MONTHS_ID[dt.getMonth()] || ''
    const cash = Math.round((revenue * 0.42) / 10_000) * 10_000
    const transfer = Math.max(0, revenue - cash)
    return {
      key: dt.toISOString().slice(0, 10),
      label: offset === 0 ? 'Hari Ini' : dow,
      sublabel: `${dt.getDate()} ${monthName}`,
      revenue,
      cash,
      transfer,
      count: Math.max(1, Math.round(revenue / 380_000)),
    }
  })
}

function buildWeeklySeries(values: number[]): FinanceSeriesPoint[] {
  const today = new Date()
  return values.map((revenue, idx) => {
    const weeksAgo = values.length - 1 - idx
    const end = new Date(today)
    end.setDate(end.getDate() - weeksAgo * 7)
    const start = new Date(end)
    start.setDate(start.getDate() - 6)
    const cash = Math.round((revenue * 0.4) / 25_000) * 25_000
    const transfer = Math.max(0, revenue - cash)
    return {
      key: `w-${weeksAgo}`,
      label: weeksAgo === 0 ? 'Mg Ini' : `-${weeksAgo} Mg`,
      sublabel: `${start.getDate()} ${SHORT_MONTHS_ID[start.getMonth()]} – ${end.getDate()} ${SHORT_MONTHS_ID[end.getMonth()]}`,
      revenue,
      cash,
      transfer,
      count: Math.max(4, Math.round(revenue / 410_000)),
    }
  })
}

function buildMonthlySeries(values: number[]): FinanceSeriesPoint[] {
  const today = new Date()
  return values.map((revenue, idx) => {
    const monthsAgo = values.length - 1 - idx
    const ref = new Date(today.getFullYear(), today.getMonth() - monthsAgo, 15)
    const monthName = SHORT_MONTHS_ID[ref.getMonth()] || ''
    const cash = Math.round((revenue * 0.38) / 50_000) * 50_000
    const transfer = Math.max(0, revenue - cash)
    return {
      key: `${ref.getFullYear()}-${String(ref.getMonth() + 1).padStart(2, '0')}`,
      label: monthName,
      sublabel: `${monthName} ${ref.getFullYear()}`,
      revenue,
      cash,
      transfer,
      count: Math.max(16, Math.round(revenue / 425_000)),
    }
  })
}

function summarizePeriod(
  period: FinancePeriodSummary['period'],
  points: FinanceSeriesPoint[],
  percentChange: number,
  comparisonLabel: string
): FinancePeriodSummary {
  const currentTotal = points.reduce((acc, p) => acc + p.revenue, 0)
  const previousTotal = Math.round(currentTotal / (1 + percentChange / 100))
  return {
    period,
    points,
    currentTotal,
    previousTotal,
    percentChange,
    comparisonLabel,
    cashTotal: points.reduce((acc, p) => acc + p.cash, 0),
    transferTotal: points.reduce((acc, p) => acc + p.transfer, 0),
    confirmedCount: points.reduce((acc, p) => acc + p.count, 0),
  }
}

export function createAdminDemoState(): AdminDemoState {
  const patients: PatientItem[] = [
    {
      id: 9001,
      noRm: 'RM-2026-0041',
      name: 'Nadia Kusuma Wardhani',
      phone: '081288412210',
      email: 'nadia.kusuma@contoh.id',
      dateOfBirth: '1996-04-14',
      allergies: 'Amoxicillin & Penisilin',
    },
    {
      id: 9002,
      noRm: 'RM-2026-0042',
      name: 'Bima Pratama Putra',
      phone: '081377201189',
      email: 'bima.pratama@contoh.id',
      dateOfBirth: '1991-09-22',
      allergies: null,
    },
    {
      id: 9003,
      noRm: 'RM-2026-0043',
      name: 'Ratna Dewi Sartika',
      phone: '085691024471',
      email: 'ratna.dewi@contoh.id',
      dateOfBirth: '1988-11-03',
      allergies: 'Ibuprofen (NSAID)',
    },
    {
      id: 9004,
      noRm: 'RM-2026-0044',
      name: 'Hendra Wijaya',
      phone: '081904412287',
      email: 'hendra.wijaya@contoh.id',
      dateOfBirth: '1984-01-19',
      allergies: null,
    },
    {
      id: 9005,
      noRm: 'RM-2026-0045',
      name: 'Clara Melati Putri',
      phone: '081234098871',
      email: 'clara.melati@contoh.id',
      dateOfBirth: '1999-07-30',
      allergies: null,
    },
    {
      id: 9006,
      noRm: 'RM-2026-0046',
      name: 'Fajar Nugroho',
      phone: '081366510094',
      email: 'fajar.nugroho@contoh.id',
      dateOfBirth: '1993-03-11',
      allergies: 'Asam Mefenamat',
    },
    {
      id: 9007,
      noRm: 'RM-2026-0047',
      name: 'Siti Rahmawati',
      phone: '082112093341',
      email: 'siti.rahma@contoh.id',
      dateOfBirth: '1986-08-25',
      allergies: null,
    },
    {
      id: 9008,
      noRm: 'RM-2026-0048',
      name: 'Dimas Arya Mahendra',
      phone: '081788430112',
      email: 'dimas.arya@contoh.id',
      dateOfBirth: '1995-12-06',
      allergies: null,
    },
    {
      id: 9009,
      noRm: 'RM-2026-0049',
      name: 'Ayu Lestari Ningrum',
      phone: '081299018432',
      email: 'ayu.lestari@contoh.id',
      dateOfBirth: '1997-02-18',
      allergies: 'Sulfa / Cotrimoxazole',
    },
    {
      id: 9010,
      noRm: 'RM-2026-0050',
      name: 'Rizky Ramadhan',
      phone: '081350912344',
      email: 'rizky.ramadhan@contoh.id',
      dateOfBirth: '1992-05-09',
      allergies: null,
    },
    // Page 2 (EMR pagination showcase: 15 patients total -> 10 + 5)
    {
      id: 9011,
      noRm: 'RM-2026-0051',
      name: 'Putri Anggraini',
      phone: '085277819044',
      email: 'putri.anggraini@contoh.id',
      dateOfBirth: '1998-10-12',
      allergies: null,
    },
    {
      id: 9012,
      noRm: 'RM-2026-0052',
      name: 'Bagus Santoso',
      phone: '081211904455',
      email: 'bagus.santoso@contoh.id',
      dateOfBirth: '1982-06-28',
      allergies: null,
    },
    {
      id: 9013,
      noRm: 'RM-2026-0053',
      name: 'Maya Puspitasari',
      phone: '081845667721',
      email: 'maya.puspita@contoh.id',
      dateOfBirth: '1994-09-02',
      allergies: null,
    },
    {
      id: 9014,
      noRm: 'RM-2026-0054',
      name: 'Arif Budiman',
      phone: '081399204418',
      email: 'arif.budiman@contoh.id',
      dateOfBirth: '1989-04-07',
      allergies: null,
    },
    {
      id: 9015,
      noRm: 'RM-2026-0055',
      name: 'Dina Kartika Sari',
      phone: '082244918820',
      email: 'dina.kartika@contoh.id',
      dateOfBirth: '2000-01-21',
      allergies: null,
    },
  ]

  const queues: QueueItem[] = [
    {
      id: 8101,
      queueNumber: 1,
      patientId: 9001,
      patientName: patients[0].name,
      noRm: patients[0].noRm,
      phone: patients[0].phone,
      email: patients[0].email,
      keluhan: 'Scaling rutin & kontrol gigi geraham kanan atas',
      status: 'COMPLETED',
      patientCode: 'SD-4812',
      createdAt: isoMinutesAgo(155),
      calledAt: isoMinutesAgo(142),
      completedAt: isoMinutesAgo(105),
    },
    {
      id: 8102,
      queueNumber: 2,
      patientId: 9002,
      patientName: patients[1].name,
      noRm: patients[1].noRm,
      phone: patients[1].phone,
      email: patients[1].email,
      keluhan: 'Tambal gigi geraham kiri bawah terasa ngilu saat minum dingin',
      status: 'COMPLETED',
      patientCode: null,
      createdAt: isoMinutesAgo(128),
      calledAt: isoMinutesAgo(98),
      completedAt: isoMinutesAgo(62),
    },
    {
      id: 8103,
      queueNumber: 3,
      patientId: 9003,
      patientName: patients[2].name,
      noRm: patients[2].noRm,
      phone: patients[2].phone,
      email: patients[2].email,
      keluhan: 'Kontrol perawatan saluran akar tahap 2',
      status: 'CALLED',
      patientCode: 'SD-6390',
      createdAt: isoMinutesAgo(82),
      calledAt: isoMinutesAgo(16),
      completedAt: null,
    },
    {
      id: 8104,
      queueNumber: 4,
      patientId: 9004,
      patientName: patients[3].name,
      noRm: patients[3].noRm,
      phone: patients[3].phone,
      email: patients[3].email,
      keluhan: 'Konsultasi bleaching & pembersihan karang gigi',
      status: 'WAITING',
      patientCode: 'SD-8421',
      createdAt: isoMinutesAgo(44),
      calledAt: null,
      completedAt: null,
    },
    {
      id: 8105,
      queueNumber: 5,
      patientId: 9005,
      patientName: patients[4].name,
      noRm: patients[4].noRm,
      phone: patients[4].phone,
      email: patients[4].email,
      keluhan: 'Gigi bungsu kiri bawah mulai tumbuh dan sedikit nyeri',
      status: 'WAITING',
      patientCode: null,
      createdAt: isoMinutesAgo(27),
      calledAt: null,
      completedAt: null,
    },
    {
      id: 8106,
      queueNumber: 6,
      patientId: 9006,
      patientName: patients[5].name,
      noRm: patients[5].noRm,
      phone: patients[5].phone,
      email: patients[5].email,
      keluhan: 'Kontrol pasca tambal komposit bulan lalu',
      status: 'WAITING',
      patientCode: 'SD-9104',
      createdAt: isoMinutesAgo(12),
      calledAt: null,
      completedAt: null,
    },
  ]

  const visitsByPatient: Record<number, VisitItem[]> = {
    9001: [
      {
        id: 7101,
        queueId: 8101,
        queueNumber: 1,
        queueDate: isoMinutesAgo(155),
        keluhanUtama: 'Scaling rutin & evaluasi tambalan lama',
        diagnosa: 'Kalkulus supragingiva ringan; tambalan gigi 16 baik, karies awal gigi 26',
        tindakan: 'Scaling & Polishing + Aplikasi Fluor Topikal',
        resepObat: 'Obat kumur chlorhexidine 0.12% 2x sehari selama 5 hari (hindari golongan penisilin)',
        catatanTambahan: embedOdontogram(
          'Pasien memiliki riwayat alergi Amoxicillin. Kebersihan mulut sangat baik, disarankan kontrol rutin 6 bulan lagi.',
          {
            marks: {
              '16': { color: '#3B82F6', label: 'Tambalan' },
              '26': { color: '#EAB308', label: 'Karies' },
            },
            quadrants: DEFAULT_TEETH_QUADRANTS,
            legend: DEFAULT_LEGEND,
          }
        ),
        dokterPenanggungJawab: 'drg. Salsabila',
        followUpDate: isoDaysAhead(180),
        followUpTime: '10:00 – 10:30 WIB',
        createdAt: isoMinutesAgo(108),
        photos: [
          {
            id: 5001,
            fileId: null,
            fileName: 'Intraoral-Nadia-Post-Scaling.jpg',
            url: '/demo/emr-intraoral.jpg',
          },
        ],
      },
      {
        id: 7100,
        queueId: 7901,
        queueNumber: 4,
        queueDate: isoDaysAgo(165),
        keluhanUtama: 'Tambal gigi geraham kanan atas',
        diagnosa: 'Karies dentin gigi 16 permukaan oklusal',
        tindakan: 'Tambal Komposit Estetik (16)',
        resepObat: 'Paracetamol 500 mg bila perlu',
        catatanTambahan: embedOdontogram('Tambalan komposit warna A2 selesai dengan oklusi nyaman.', {
          marks: {
            '16': { color: '#3B82F6', label: 'Tambalan' },
          },
          quadrants: DEFAULT_TEETH_QUADRANTS,
          legend: DEFAULT_LEGEND,
        }),
        dokterPenanggungJawab: 'drg. Salsabila',
        followUpDate: null,
        followUpTime: null,
        createdAt: isoDaysAgo(165),
        photos: [
          {
            id: 5002,
            fileId: null,
            fileName: 'Rontgen-Periapikal-16.jpg',
            url: '/demo/emr-xray.jpg',
          },
        ],
      },
    ],
    9002: [
      {
        id: 7102,
        queueId: 8102,
        queueNumber: 2,
        queueDate: isoMinutesAgo(128),
        keluhanUtama: 'Ngilu saat minum dingin di sisi kiri bawah',
        diagnosa: 'Karies dentin dalam gigi 36',
        tindakan: 'Tambal Komposit + Liner Kalsium Hidroksida',
        resepObat: 'Pasta gigi desensitisasi 2x sehari',
        catatanTambahan: embedOdontogram('Evaluasi vitalitas pulpa baik, tidak ada nyeri tekan.', {
          marks: {
            '36': { color: '#3B82F6', label: 'Tambalan' },
          },
          quadrants: DEFAULT_TEETH_QUADRANTS,
          legend: DEFAULT_LEGEND,
        }),
        dokterPenanggungJawab: 'drg. Salsabila',
        followUpDate: isoDaysAhead(14),
        followUpTime: '14:00 – 14:30 WIB',
        createdAt: isoMinutesAgo(65),
        photos: [
          {
            id: 5003,
            fileId: null,
            fileName: 'Intraoral-Bima-36.jpg',
            url: '/demo/emr-intraoral.jpg',
          },
        ],
      },
    ],
    9003: [
      {
        id: 7103,
        queueId: 7903,
        queueNumber: 3,
        queueDate: isoDaysAgo(14),
        keluhanUtama: 'Nyeri berdenyut di geraham kanan bawah',
        diagnosa: 'Pulpitis ireversibel gigi 46',
        tindakan: 'Perawatan Saluran Akar (Tahap 1 — Preparasi & Medikasi)',
        resepObat: 'Paracetamol 500 mg 3x1 (hindari Ibuprofen karena alergi NSAID)',
        catatanTambahan: embedOdontogram(
          'Saluran akar bersih, diletakkan tambalan sementara. Jadwal obturasi 2 minggu lagi.',
          {
            marks: {
              '46': { color: '#92400E', label: 'Root Canal' },
              '48': { color: '#EF4444', label: 'Cabut / Hilang' },
            },
            quadrants: DEFAULT_TEETH_QUADRANTS,
            legend: DEFAULT_LEGEND,
          }
        ),
        dokterPenanggungJawab: 'drg. Salsabila',
        followUpDate: isoDaysAhead(7),
        followUpTime: '11:00 – 11:30 WIB',
        createdAt: isoDaysAgo(14),
        photos: [
          {
            id: 5004,
            fileId: null,
            fileName: 'Xray-Saluran-Akar-46.jpg',
            url: '/demo/emr-xray.jpg',
          },
        ],
      },
    ],
    9006: [
      {
        id: 7106,
        queueId: 7906,
        queueNumber: 5,
        queueDate: isoDaysAgo(32),
        keluhanUtama: 'Tambal gigi depan atas sedikit gompal',
        diagnosa: 'Fraktur email-dentin ringan gigi 11',
        tindakan: 'Restorasi Komposit Estetik Anterior (11)',
        resepObat: null,
        catatanTambahan: embedOdontogram('Warna komposit serasi, polishing halus.', {
          marks: {
            '11': { color: '#3B82F6', label: 'Tambalan' },
          },
          quadrants: DEFAULT_TEETH_QUADRANTS,
          legend: DEFAULT_LEGEND,
        }),
        dokterPenanggungJawab: 'drg. Salsabila',
        followUpDate: isoDaysAhead(30),
        followUpTime: '15:30 – 16:00 WIB',
        createdAt: isoDaysAgo(32),
        photos: [],
      },
    ],
    9009: [
      {
        id: 7109,
        queueId: 7909,
        queueNumber: 2,
        queueDate: isoDaysAgo(48),
        keluhanUtama: 'Gusi mudah berdarah saat menyikat gigi',
        diagnosa: 'Gingivitis marginalis kronis regio anterior bawah',
        tindakan: 'Scaling & Polishing Full Mouth',
        resepObat: 'Obat kumur antiseptik non-alkohol 2x sehari',
        catatanTambahan: embedOdontogram('Edukasi teknik sikat gigi Bass dan penggunaan benang gigi.', {
          marks: {
            '31': { color: '#EAB308', label: 'Karies' },
          },
          quadrants: DEFAULT_TEETH_QUADRANTS,
          legend: DEFAULT_LEGEND,
        }),
        dokterPenanggungJawab: 'drg. Salsabila',
        followUpDate: null,
        followUpTime: null,
        createdAt: isoDaysAgo(48),
        photos: [],
      },
    ],
  }

  const transactionsByScenario: Record<FinanceDemoScenario, TransactionItem[]> = {
    growth: [
      {
        id: 6101,
        queueId: 8101,
        patientId: 9001,
        amount: 450_000,
        paymentMethod: 'TRANSFER',
        status: 'CONFIRMED',
        receiptUrl: null,
        createdAt: isoMinutesAgo(102),
        confirmedAt: isoMinutesAgo(98),
        patient: { name: patients[0].name, noRm: patients[0].noRm, phone: patients[0].phone },
        queue: { queueNumber: 1, procedure: 'Scaling & Polishing + Fluor Topikal' },
      },
      {
        id: 6102,
        queueId: 8102,
        patientId: 9002,
        amount: 650_000,
        paymentMethod: 'CASH',
        status: 'CONFIRMED',
        receiptUrl: null,
        createdAt: isoMinutesAgo(60),
        confirmedAt: isoMinutesAgo(55),
        patient: { name: patients[1].name, noRm: patients[1].noRm, phone: patients[1].phone },
        queue: { queueNumber: 2, procedure: 'Tambal Komposit + Liner' },
      },
      {
        id: 6103,
        queueId: 8099,
        patientId: 9007,
        amount: 1_250_000,
        paymentMethod: 'TRANSFER',
        status: 'CONFIRMED',
        receiptUrl: null,
        createdAt: isoMinutesAgo(190),
        confirmedAt: isoMinutesAgo(182),
        patient: { name: patients[6].name, noRm: patients[6].noRm, phone: patients[6].phone },
        queue: { queueNumber: 7, procedure: 'Bleaching In-Office' },
      },
      {
        id: 6104,
        queueId: 8103,
        patientId: 9003,
        amount: 850_000,
        paymentMethod: null,
        status: 'PENDING',
        receiptUrl: null,
        createdAt: isoMinutesAgo(18),
        confirmedAt: null,
        patient: { name: patients[2].name, noRm: patients[2].noRm, phone: patients[2].phone },
        queue: { queueNumber: 3, procedure: 'Perawatan Saluran Akar Tahap 2' },
      },
      {
        id: 6105,
        queueId: 8104,
        patientId: 9004,
        amount: 350_000,
        paymentMethod: null,
        status: 'PENDING',
        receiptUrl: null,
        createdAt: isoMinutesAgo(9),
        confirmedAt: null,
        patient: { name: patients[3].name, noRm: patients[3].noRm, phone: patients[3].phone },
        queue: { queueNumber: 4, procedure: 'Konsultasi & Scaling' },
      },
    ],
    steady: [
      {
        id: 6201,
        queueId: 8101,
        patientId: 9001,
        amount: 450_000,
        paymentMethod: 'TRANSFER',
        status: 'CONFIRMED',
        receiptUrl: null,
        createdAt: isoMinutesAgo(102),
        confirmedAt: isoMinutesAgo(96),
        patient: { name: patients[0].name, noRm: patients[0].noRm, phone: patients[0].phone },
        queue: { queueNumber: 1, procedure: 'Scaling & Polishing' },
      },
      {
        id: 6202,
        queueId: 8102,
        patientId: 9002,
        amount: 550_000,
        paymentMethod: 'CASH',
        status: 'CONFIRMED',
        receiptUrl: null,
        createdAt: isoMinutesAgo(60),
        confirmedAt: isoMinutesAgo(52),
        patient: { name: patients[1].name, noRm: patients[1].noRm, phone: patients[1].phone },
        queue: { queueNumber: 2, procedure: 'Tambal Komposit' },
      },
      {
        id: 6203,
        queueId: 8103,
        patientId: 9003,
        amount: 750_000,
        paymentMethod: null,
        status: 'PENDING',
        receiptUrl: null,
        createdAt: isoMinutesAgo(18),
        confirmedAt: null,
        patient: { name: patients[2].name, noRm: patients[2].noRm, phone: patients[2].phone },
        queue: { queueNumber: 3, procedure: 'Perawatan Saluran Akar' },
      },
      {
        id: 6204,
        queueId: 8104,
        patientId: 9004,
        amount: 300_000,
        paymentMethod: null,
        status: 'PENDING',
        receiptUrl: null,
        createdAt: isoMinutesAgo(8),
        confirmedAt: null,
        patient: { name: patients[3].name, noRm: patients[3].noRm, phone: patients[3].phone },
        queue: { queueNumber: 4, procedure: 'Kontrol & Konsultasi' },
      },
    ],
    slow: [
      {
        id: 6301,
        queueId: 8101,
        patientId: 9001,
        amount: 350_000,
        paymentMethod: 'CASH',
        status: 'CONFIRMED',
        receiptUrl: null,
        createdAt: isoMinutesAgo(100),
        confirmedAt: isoMinutesAgo(92),
        patient: { name: patients[0].name, noRm: patients[0].noRm, phone: patients[0].phone },
        queue: { queueNumber: 1, procedure: 'Scaling Ringan' },
      },
      {
        id: 6302,
        queueId: 8102,
        patientId: 9002,
        amount: 400_000,
        paymentMethod: null,
        status: 'PENDING',
        receiptUrl: null,
        createdAt: isoMinutesAgo(40),
        confirmedAt: null,
        patient: { name: patients[1].name, noRm: patients[1].noRm, phone: patients[1].phone },
        queue: { queueNumber: 2, procedure: 'Tambal Sementara' },
      },
      {
        id: 6303,
        queueId: 8103,
        patientId: 9003,
        amount: 250_000,
        paymentMethod: null,
        status: 'PENDING',
        receiptUrl: null,
        createdAt: isoMinutesAgo(15),
        confirmedAt: null,
        patient: { name: patients[2].name, noRm: patients[2].noRm, phone: patients[2].phone },
        queue: { queueNumber: 3, procedure: 'Konsultasi Gigi' },
      },
    ],
  }

  const analyticsByScenario: Record<FinanceDemoScenario, FinanceAnalyticsPayload> = {
    growth: {
      daily: summarizePeriod(
        'daily',
        buildDailySeries([1_450_000, 1_820_000, 1_690_000, 2_150_000, 2_480_000, 2_760_000, 2_350_000]),
        18,
        'dibanding 7 hari sebelumnya'
      ),
      weekly: summarizePeriod(
        'weekly',
        buildWeeklySeries([8_900_000, 9_650_000, 10_400_000, 11_250_000, 12_800_000, 14_700_000]),
        21,
        'dibanding 6 minggu sebelumnya'
      ),
      monthly: summarizePeriod(
        'monthly',
        buildMonthlySeries([34_500_000, 38_200_000, 41_800_000, 45_100_000, 49_400_000, 54_200_000]),
        24,
        'dibanding 6 bulan sebelumnya'
      ),
    },
    steady: {
      daily: summarizePeriod(
        'daily',
        buildDailySeries([1_150_000, 1_280_000, 1_190_000, 1_320_000, 1_260_000, 1_390_000, 1_000_000]),
        2,
        'dibanding 7 hari sebelumnya'
      ),
      weekly: summarizePeriod(
        'weekly',
        buildWeeklySeries([8_100_000, 8_400_000, 8_250_000, 8_550_000, 8_450_000, 8_590_000]),
        3,
        'dibanding 6 minggu sebelumnya'
      ),
      monthly: summarizePeriod(
        'monthly',
        buildMonthlySeries([33_400_000, 34_100_000, 33_800_000, 34_900_000, 35_200_000, 35_600_000]),
        4,
        'dibanding 6 bulan sebelumnya'
      ),
    },
    slow: {
      daily: summarizePeriod(
        'daily',
        buildDailySeries([950_000, 820_000, 740_000, 680_000, 890_000, 620_000, 350_000]),
        -14,
        'dibanding 7 hari sebelumnya'
      ),
      weekly: summarizePeriod(
        'weekly',
        buildWeeklySeries([7_400_000, 6_850_000, 6_100_000, 5_900_000, 5_450_000, 5_050_000]),
        -16,
        'dibanding 6 minggu sebelumnya'
      ),
      monthly: summarizePeriod(
        'monthly',
        buildMonthlySeries([31_200_000, 29_500_000, 27_800_000, 26_100_000, 24_900_000, 23_400_000]),
        -15,
        'dibanding 6 bulan sebelumnya'
      ),
    },
  }

  const reconcileHistory: ReconcileHistoryItem[] = [
    {
      id: 4101,
      date: isoDaysAgo(1),
      totalRecorded: 2_760_000,
      adminId: 'Drg. Salsabila',
      notes: 'Kas fisik dan mutasi transfer sesuai.',
      reconciledAt: isoDaysAgo(1, 20, 40),
    },
    {
      id: 4102,
      date: isoDaysAgo(2),
      totalRecorded: 2_480_000,
      adminId: 'Admin Resepsionis',
      notes: 'Tutup kas tepat waktu, tanpa selisih.',
      reconciledAt: isoDaysAgo(2, 20, 35),
    },
    {
      id: 4103,
      date: isoDaysAgo(3),
      totalRecorded: 2_150_000,
      adminId: 'Drg. Salsabila',
      notes: 'Semua transaksi QRIS & transfer terverifikasi.',
      reconciledAt: isoDaysAgo(3, 20, 50),
    },
    {
      id: 4104,
      date: isoDaysAgo(4),
      totalRecorded: 1_690_000,
      adminId: 'Admin Resepsionis',
      notes: 'Sesuai catatan sistem.',
      reconciledAt: isoDaysAgo(4, 20, 25),
    },
  ]

  const auditLogs: AuditEntry[] = [
    {
      id: 3020,
      timestamp: isoMinutesAgo(12),
      admin: 'Admin Resepsionis',
      action: 'CREATE_QUEUE',
      detail: 'Mendaftarkan antrean A-06 atas nama Fajar Nugroho (Online · SD-9104).',
      status: 'Berhasil',
    },
    {
      id: 3019,
      timestamp: isoMinutesAgo(16),
      admin: 'Drg. Salsabila',
      action: 'CALL_QUEUE',
      detail: 'Memanggil antrean A-03 atas nama Ratna Dewi Sartika ke ruang pemeriksaan.',
      status: 'Berhasil',
    },
    {
      id: 3018,
      timestamp: isoMinutesAgo(27),
      admin: 'Admin Resepsionis',
      action: 'CREATE_QUEUE',
      detail: 'Mendaftarkan antrean A-05 atas nama Clara Melati Putri (Manual).',
      status: 'Berhasil',
    },
    {
      id: 3017,
      timestamp: isoMinutesAgo(44),
      admin: 'Admin Resepsionis',
      action: 'CREATE_QUEUE',
      detail: 'Mendaftarkan antrean A-04 atas nama Hendra Wijaya (Online · SD-8421).',
      status: 'Berhasil',
    },
    {
      id: 3016,
      timestamp: isoMinutesAgo(55),
      admin: 'Admin Resepsionis',
      action: 'CONFIRM_TRANSACTION',
      detail: 'Konfirmasi pembayaran Tunai Rp 650.000 untuk Bima Pratama Putra (A-02).',
      status: 'Berhasil',
    },
    {
      id: 3015,
      timestamp: isoMinutesAgo(62),
      admin: 'Drg. Salsabila',
      action: 'COMPLETE_QUEUE',
      detail: 'Menyelesaikan layanan antrean A-02 atas nama Bima Pratama Putra.',
      status: 'Berhasil',
    },
    {
      id: 3014,
      timestamp: isoMinutesAgo(65),
      admin: 'Drg. Salsabila',
      action: 'CREATE_EMR',
      detail: 'Menyimpan rekam medis baru untuk Bima Pratama Putra (RM-2026-0042).',
      status: 'Berhasil',
    },
    {
      id: 3013,
      timestamp: isoMinutesAgo(98),
      admin: 'Admin Resepsionis',
      action: 'CONFIRM_TRANSACTION',
      detail: 'Konfirmasi pembayaran Transfer Rp 450.000 untuk Nadia Kusuma Wardhani (A-01).',
      status: 'Berhasil',
    },
    {
      id: 3012,
      timestamp: isoMinutesAgo(105),
      admin: 'Drg. Salsabila',
      action: 'COMPLETE_QUEUE',
      detail: 'Menyelesaikan layanan antrean A-01 atas nama Nadia Kusuma Wardhani.',
      status: 'Berhasil',
    },
    {
      id: 3011,
      timestamp: isoMinutesAgo(108),
      admin: 'Drg. Salsabila',
      action: 'CREATE_EMR',
      detail: 'Menyimpan rekam medis & foto intraoral untuk Nadia Kusuma Wardhani.',
      status: 'Berhasil',
    },
    {
      id: 3010,
      timestamp: isoMinutesAgo(142),
      admin: 'Drg. Salsabila',
      action: 'CALL_QUEUE',
      detail: 'Memanggil antrean A-01 atas nama Nadia Kusuma Wardhani.',
      status: 'Berhasil',
    },
    {
      id: 3009,
      timestamp: isoMinutesAgo(160),
      admin: 'Drg. Salsabila',
      action: 'UPDATE_CLINIC_STATUS',
      detail: 'Membuka operasional klinik untuk sesi praktik hari ini.',
      status: 'Berhasil',
    },
    {
      id: 3008,
      timestamp: isoMinutesAgo(165),
      admin: 'Drg. Salsabila',
      action: 'LOGIN',
      detail: 'Masuk ke panel CRM Salsa Dental (Mode Simulasi Demo).',
      status: 'Berhasil',
    },
    {
      id: 3007,
      timestamp: isoDaysAgo(1, 20, 40),
      admin: 'Drg. Salsabila',
      action: 'RECONCILE',
      detail: 'Menyimpan rekonsiliasi harian Rp 2.760.000 (selisih Rp 0).',
      status: 'Berhasil',
    },
    {
      id: 3006,
      timestamp: isoDaysAgo(1, 20, 15),
      admin: 'Admin Resepsionis',
      action: 'UPDATE_CLINIC_STATUS',
      detail: 'Menutup operasional klinik setelah seluruh antrean selesai.',
      status: 'Berhasil',
    },
    // Page 2 of Audit Log (15 per page -> 20 entries total)
    {
      id: 3005,
      timestamp: isoDaysAgo(1, 18, 20),
      admin: 'Drg. Salsabila',
      action: 'UPDATE_EMR',
      detail: 'Memperbarui jadwal kontrol untuk Siti Rahmawati (RM-2026-0047).',
      status: 'Berhasil',
    },
    {
      id: 3004,
      timestamp: isoDaysAgo(2, 20, 35),
      admin: 'Admin Resepsionis',
      action: 'RECONCILE',
      detail: 'Menyimpan rekonsiliasi harian Rp 2.480.000 (selisih Rp 0).',
      status: 'Berhasil',
    },
    {
      id: 3003,
      timestamp: isoDaysAgo(2, 16, 10),
      admin: 'Drg. Salsabila',
      action: 'SWITCH_OPERATOR',
      detail: 'Mengganti operator aktif menjadi Drg. Salsabila.',
      status: 'Berhasil',
    },
    {
      id: 3002,
      timestamp: isoDaysAgo(3, 20, 50),
      admin: 'Drg. Salsabila',
      action: 'RECONCILE',
      detail: 'Menyimpan rekonsiliasi harian Rp 2.150.000 (selisih Rp 0).',
      status: 'Berhasil',
    },
    {
      id: 3001,
      timestamp: isoDaysAgo(4, 20, 25),
      admin: 'Admin Resepsionis',
      action: 'RECONCILE',
      detail: 'Menyimpan rekonsiliasi harian Rp 1.690.000 (selisih Rp 0).',
      status: 'Berhasil',
    },
  ]

  const driveStorage: DriveStorageState = {
    connected: true,
    reconnectRequired: false,
    usedBytes: Math.round(1.84 * 1024 * 1024 * 1024),
    limitBytes: 15 * 1024 * 1024 * 1024,
    accountEmail: 'klinik.demo@salsadental.id',
  }

  return {
    clinicOpen: true,
    demoPortalEnabled: true,
    queues,
    patients,
    visitsByPatient,
    transactionsByScenario,
    analyticsByScenario,
    reconcileHistory,
    auditLogs,
    driveStorage,
  }
}
