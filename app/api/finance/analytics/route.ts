export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyAdminToken } from '@/lib/middleware/auth'
import { CLINIC_TIMEZONE, clinicDateString } from '@/lib/clinic-date'
import type {
  FinanceAnalyticsPayload,
  FinancePeriodSummary,
  FinanceSeriesPoint,
} from '@/lib/dashboard-types'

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

function parseJakartaDateParts(value: Date): { year: number; month: number; day: number; key: string } {
  const key = clinicDateString(value)
  const [y, m, d] = key.split('-').map((n) => parseInt(n, 10))
  return { year: y, month: m, day: d, key }
}

function addDaysToYmd(ymd: string, deltaDays: number): string {
  const dt = new Date(`${ymd}T00:00:00.000Z`)
  dt.setUTCDate(dt.getUTCDate() + deltaDays)
  return dt.toISOString().slice(0, 10)
}

function dayLabelFromYmd(ymd: string, isToday: boolean): { label: string; sublabel: string } {
  const dt = new Date(`${ymd}T12:00:00+07:00`)
  const dow = SHORT_DAYS_ID[dt.getDay()] || ''
  const [, m, d] = ymd.split('-').map((n) => parseInt(n, 10))
  const monthLabel = SHORT_MONTHS_ID[(m || 1) - 1] || ''
  return {
    label: isToday ? 'Hari Ini' : dow,
    sublabel: `${d} ${monthLabel}`,
  }
}

function calcPercentChange(current: number, previous: number): number | null {
  if (previous <= 0 && current <= 0) return null
  if (previous <= 0) return 100
  return Math.round(((current - previous) / previous) * 100)
}

export async function GET(request: Request) {
  const auth = await verifyAdminToken(request)
  if (!auth.valid) {
    return NextResponse.json(
      { error: auth.error || 'Unauthorized' },
      { status: auth.status || 401, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  try {
    const now = new Date()
    const todayParts = parseJakartaDateParts(now)
    const todayYmd = todayParts.key

    // Pull up to 13 months of confirmed transactions for accurate 6-month vs prior 6-month comparisons.
    const lookbackStart = new Date(now.getTime() - 400 * 24 * 60 * 60 * 1000)

    const confirmed = await prisma.transaction.findMany({
      where: {
        status: 'CONFIRMED',
        createdAt: { gte: lookbackStart },
      },
      select: {
        amount: true,
        paymentMethod: true,
        createdAt: true,
        confirmedAt: true,
      },
      orderBy: { createdAt: 'asc' },
    })

    // Normalize each transaction to its Jakarta calendar day (YYYY-MM-DD) and month (YYYY-MM).
    const rows = confirmed.map((tx) => {
      const refDate = tx.confirmedAt || tx.createdAt
      const ymd = clinicDateString(refDate)
      return {
        ymd,
        ym: ymd.slice(0, 7),
        amount: Math.max(0, Number(tx.amount) || 0),
        isCash: tx.paymentMethod === 'CASH',
      }
    })

    /* ============================================================== DAILY (7D) */
    const dailyMap = new Map<string, FinanceSeriesPoint>()
    const dailyKeys: string[] = []
    for (let offset = -6; offset <= 0; offset += 1) {
      const key = addDaysToYmd(todayYmd, offset)
      const { label, sublabel } = dayLabelFromYmd(key, offset === 0)
      dailyKeys.push(key)
      dailyMap.set(key, {
        key,
        label,
        sublabel,
        revenue: 0,
        cash: 0,
        transfer: 0,
        count: 0,
      })
    }

    const prevDailyStart = addDaysToYmd(todayYmd, -13)
    const prevDailyEnd = addDaysToYmd(todayYmd, -7)
    let prevDailyTotal = 0

    for (const row of rows) {
      const bucket = dailyMap.get(row.ymd)
      if (bucket) {
        bucket.revenue += row.amount
        if (row.isCash) bucket.cash += row.amount
        else bucket.transfer += row.amount
        bucket.count += 1
      } else if (row.ymd >= prevDailyStart && row.ymd <= prevDailyEnd) {
        prevDailyTotal += row.amount
      }
    }

    const dailyPoints = dailyKeys.map((k) => dailyMap.get(k)!)
    const dailyCurrent = dailyPoints.reduce((acc, p) => acc + p.revenue, 0)
    const daily: FinancePeriodSummary = {
      period: 'daily',
      points: dailyPoints,
      currentTotal: dailyCurrent,
      previousTotal: prevDailyTotal,
      percentChange: calcPercentChange(dailyCurrent, prevDailyTotal),
      comparisonLabel: 'dibanding 7 hari sebelumnya',
      cashTotal: dailyPoints.reduce((acc, p) => acc + p.cash, 0),
      transferTotal: dailyPoints.reduce((acc, p) => acc + p.transfer, 0),
      confirmedCount: dailyPoints.reduce((acc, p) => acc + p.count, 0),
    }

    /* ============================================================ WEEKLY (6W) */
    const weeklyPoints: FinanceSeriesPoint[] = []
    for (let w = 5; w >= 0; w -= 1) {
      const endYmd = addDaysToYmd(todayYmd, -(w * 7))
      const startYmd = addDaysToYmd(endYmd, -6)
      const startMeta = dayLabelFromYmd(startYmd, false)
      const endMeta = dayLabelFromYmd(endYmd, false)
      const label = w === 0 ? 'Mg Ini' : `-${w} Mg`
      let revenue = 0
      let cash = 0
      let transfer = 0
      let count = 0
      for (const row of rows) {
        if (row.ymd >= startYmd && row.ymd <= endYmd) {
          revenue += row.amount
          if (row.isCash) cash += row.amount
          else transfer += row.amount
          count += 1
        }
      }
      weeklyPoints.push({
        key: `${startYmd}_${endYmd}`,
        label,
        sublabel: `${startMeta.sublabel} – ${endMeta.sublabel}`,
        revenue,
        cash,
        transfer,
        count,
      })
    }

    const prevWeeklyStart = addDaysToYmd(todayYmd, -83)
    const prevWeeklyEnd = addDaysToYmd(todayYmd, -42)
    let prevWeeklyTotal = 0
    for (const row of rows) {
      if (row.ymd >= prevWeeklyStart && row.ymd <= prevWeeklyEnd) {
        prevWeeklyTotal += row.amount
      }
    }

    const weeklyCurrent = weeklyPoints.reduce((acc, p) => acc + p.revenue, 0)
    const weekly: FinancePeriodSummary = {
      period: 'weekly',
      points: weeklyPoints,
      currentTotal: weeklyCurrent,
      previousTotal: prevWeeklyTotal,
      percentChange: calcPercentChange(weeklyCurrent, prevWeeklyTotal),
      comparisonLabel: 'dibanding 6 minggu sebelumnya',
      cashTotal: weeklyPoints.reduce((acc, p) => acc + p.cash, 0),
      transferTotal: weeklyPoints.reduce((acc, p) => acc + p.transfer, 0),
      confirmedCount: weeklyPoints.reduce((acc, p) => acc + p.count, 0),
    }

    /* =========================================================== MONTHLY (6M) */
    const monthlyPoints: FinanceSeriesPoint[] = []
    const prevMonthKeys = new Set<string>()
    for (let m = 11; m >= 6; m -= 1) {
      const ref = new Date(Date.UTC(todayParts.year, todayParts.month - 1 - m, 15))
      const ym = `${ref.getUTCFullYear()}-${String(ref.getUTCMonth() + 1).padStart(2, '0')}`
      prevMonthKeys.add(ym)
    }

    for (let m = 5; m >= 0; m -= 1) {
      const ref = new Date(Date.UTC(todayParts.year, todayParts.month - 1 - m, 15))
      const y = ref.getUTCFullYear()
      const mo = ref.getUTCMonth() + 1
      const ym = `${y}-${String(mo).padStart(2, '0')}`
      const monthName = SHORT_MONTHS_ID[mo - 1] || String(mo)
      let revenue = 0
      let cash = 0
      let transfer = 0
      let count = 0
      for (const row of rows) {
        if (row.ym === ym) {
          revenue += row.amount
          if (row.isCash) cash += row.amount
          else transfer += row.amount
          count += 1
        }
      }
      monthlyPoints.push({
        key: ym,
        label: monthName,
        sublabel: `${monthName} ${y}`,
        revenue,
        cash,
        transfer,
        count,
      })
    }

    let prevMonthlyTotal = 0
    for (const row of rows) {
      if (prevMonthKeys.has(row.ym)) {
        prevMonthlyTotal += row.amount
      }
    }

    const monthlyCurrent = monthlyPoints.reduce((acc, p) => acc + p.revenue, 0)
    const monthly: FinancePeriodSummary = {
      period: 'monthly',
      points: monthlyPoints,
      currentTotal: monthlyCurrent,
      previousTotal: prevMonthlyTotal,
      percentChange: calcPercentChange(monthlyCurrent, prevMonthlyTotal),
      comparisonLabel: 'dibanding 6 bulan sebelumnya',
      cashTotal: monthlyPoints.reduce((acc, p) => acc + p.cash, 0),
      transferTotal: monthlyPoints.reduce((acc, p) => acc + p.transfer, 0),
      confirmedCount: monthlyPoints.reduce((acc, p) => acc + p.count, 0),
    }

    const data: FinanceAnalyticsPayload = { daily, weekly, monthly }
    return NextResponse.json(
      { success: true, timezone: CLINIC_TIMEZONE, data },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  } catch (error) {
    console.error(
      '[GET /api/finance/analytics] Error:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return NextResponse.json(
      { error: 'Gagal memuat ringkasan perkembangan keuangan' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    )
  }
}
