export const WA_DISPLAY = '0813 8753 0407'
export const WA_LINK = 'https://wa.me/6281387530407'

export const FAQ_ITEMS = [
  {
    num: '01',
    question: 'Bagaimana cara mendapatkan kode token untuk memantau antrean?',
    answer:
      'Setelah pendaftaran Anda dicatat oleh staf klinik, sistem menerbitkan kode akses unik 6 karakter (contoh: E4ZEQW). Klik "Pantau Antrean Anda" lalu masukkan kode tersebut untuk memantau posisi antrean secara langsung.',
  },
  {
    num: '02',
    question: 'Apakah saya harus menunggu di ruang tunggu klinik sejak awal sesi?',
    answer:
      'Tidak perlu. Pantau pergerakan nomor antrean melalui ponsel Anda dan hadir menjelang giliran Anda dipanggil sehingga kenyamanan dan privasi Anda tetap terjaga.',
  },
  {
    num: '03',
    question: 'Bagaimana jika kode token belum diterima atau perlu bantuan penjadwalan?',
    answer:
      'Klik tombol "Butuh Bantuan?" di pojok kanan bawah atau hubungi WhatsApp resmi klinik di 0813 8753 0407 untuk terhubung langsung dengan resepsionis.',
  },
  {
    num: '04',
    question: 'Seperti apa standar sterilisasi dan kenyamanan di Salsabila Dental Clinic?',
    answer:
      'Setiap instrumen melalui protokol sterilisasi klinis penuh antar-pasien, dipadukan tata ruang yang tenang dan nyaman sebelum perawatan.',
  },
]

export type ThemeTokens = ReturnType<typeof getTheme>

export function getTheme(darkMode: boolean) {
  return darkMode
    ? {
        bg: 'bg-[#120E0F]',
        text: 'text-[#F6EFEA]',
        textMuted: 'text-[#C2AEB0]',
        textSubtle: 'text-[#A69092]',
        hairline: 'border-[#F6EFEA]/[0.09]',
        divideHairline: 'divide-[#F6EFEA]/[0.09]',
        roseAccent: 'text-[#E5A6A6]',
        roseLabel: 'text-[#E09898]',
        elevatedCard: 'bg-[#1A1416] border-[#F6EFEA]/[0.1] shadow-none',
        pillSurface: 'bg-[#1D1618] border-[#F6EFEA]/[0.12] text-[#F6EFEA]',
        solidPanel:
          'bg-[#1C1517] border-[#F6EFEA]/[0.12] text-[#F6EFEA] shadow-[0_24px_48px_-12px_rgba(0,0,0,0.7)]',
        inputBg: 'bg-[#151012] border-[#F6EFEA]/[0.16] text-[#F6EFEA]',
        isDark: true,
      }
    : {
        bg: 'bg-[#FAF7F5]',
        text: 'text-[#221A1B]',
        textMuted: 'text-[#6A5557]',
        textSubtle: 'text-[#756163]',
        hairline: 'border-[#221A1B]/[0.08]',
        divideHairline: 'divide-[#221A1B]/[0.08]',
        roseAccent: 'text-[#8B4F4F]',
        roseLabel: 'text-[#9A5555]',
        elevatedCard:
          'bg-[#FFFDFC] border-[#221A1B]/[0.09] shadow-[0_2px_10px_-4px_rgba(34,26,27,0.06)]',
        pillSurface:
          'bg-white border-[#221A1B]/[0.12] text-[#221A1B] shadow-[0_1px_2px_rgba(34,26,27,0.05)]',
        solidPanel:
          'bg-[#FFFDFC] border-[#221A1B]/[0.12] text-[#221A1B] shadow-[0_16px_40px_-12px_rgba(34,26,27,0.16)]',
        inputBg: 'bg-[#FFFDFC] border-[#221A1B]/[0.16] text-[#221A1B]',
        isDark: false,
      }
}

export function formatRupiah(value: number | string | null | undefined) {
  const num =
    typeof value === 'string'
      ? parseInt(value.replace(/\D/g, '') || '0', 10)
      : Math.round(Number(value) || 0)
  return `Rp ${num.toLocaleString('id-ID')}`
}

export function formatDateID(value: string | Date | null | undefined) {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  return date.toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
}

export function formatQueueNumber(num: number | string | null | undefined) {
  const parsed = typeof num === 'string' ? parseInt(num, 10) : Number(num)
  if (!parsed || Number.isNaN(parsed)) return 'A-00'
  return `A-${parsed.toString().padStart(2, '0')}`
}

/* ----------------------------------------------------------------------------
   Odontogram persistence
   MedicalVisit has no dedicated odontogram column, so the chart is embedded in
   `catatanTambahan` behind a unique marker. It survives backups/restores and
   round-trips through the real EMR API without altering the database schema.
---------------------------------------------------------------------------- */
export const ODONTO_TAG = '[[ODONTOGRAM:v1]]'
export const ODONTO_MARKER = `\n\n${ODONTO_TAG}`

export type ToothMark = { color: string; label: string }
export type TeethQuadrants = {
  ur: string[]
  ul: string[]
  lr: string[]
  ll: string[]
}

export type OdontogramPayload = {
  marks: Record<string, ToothMark>
  quadrants: TeethQuadrants
  legend: { id: string; label: string; color: string }[]
}

export const DEFAULT_TEETH_QUADRANTS: TeethQuadrants = {
  ur: ['18', '17', '16', '15', '14', '13', '12', '11'],
  ul: ['21', '22', '23', '24', '25', '26', '27', '28'],
  lr: ['48', '47', '46', '45', '44', '43', '42', '41'],
  ll: ['31', '32', '33', '34', '35', '36', '37', '38'],
}

export const DEFAULT_LEGEND = [
  { id: 'caries', label: 'Karies', color: '#EAB308' },
  { id: 'filling', label: 'Tambalan', color: '#3B82F6' },
  { id: 'rct', label: 'Root Canal', color: '#92400E' },
  { id: 'extract', label: 'Cabut / Hilang', color: '#EF4444' },
]

export function embedOdontogram(notes: string, payload: OdontogramPayload) {
  const clean = stripOdontogram(notes).trimEnd()
  const serialized = `${ODONTO_TAG}${JSON.stringify(payload)}`
  return clean ? `${clean}\n\n${serialized}` : serialized
}

export function stripOdontogram(notes: string | null | undefined): string {
  if (!notes) return ''
  const index = notes.indexOf(ODONTO_TAG)
  return (index === -1 ? notes : notes.slice(0, index)).trim()
}

export function parseOdontogram(notes: string | null | undefined): OdontogramPayload | null {
  if (!notes) return null
  const index = notes.indexOf(ODONTO_TAG)
  if (index === -1) return null
  try {
    const parsed = JSON.parse(notes.slice(index + ODONTO_TAG.length))
    if (!parsed || typeof parsed !== 'object') return null
    return {
      marks: parsed.marks && typeof parsed.marks === 'object' ? parsed.marks : {},
      quadrants:
        parsed.quadrants && typeof parsed.quadrants === 'object'
          ? parsed.quadrants
          : DEFAULT_TEETH_QUADRANTS,
      // An intentionally empty legend (all templates removed) must stay empty.
      legend: Array.isArray(parsed.legend) ? parsed.legend : DEFAULT_LEGEND,
    }
  } catch {
    return null
  }
}
