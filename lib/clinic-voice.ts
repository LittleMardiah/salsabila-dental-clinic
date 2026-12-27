'use client'

/**
 * Shared boutique clinic chime + warm female Indonesian voice announcer.
 * Used identically across Admin Dashboard, Patient PWA (/pasien/*), and
 * Queue Tracker (/patient/queue) so clinic & patient hear the exact same voice.
 */

export type ClinicVoicePresetId = 'lembut' | 'manis' | 'formal'

export type ClinicVoicePreset = {
  id: ClinicVoicePresetId
  label: string
  description: string
  rate: number
  pitch: number
}

export const CLINIC_VOICE_PRESETS: readonly ClinicVoicePreset[] = [
  {
    id: 'lembut',
    label: 'Lembut & Hangat',
    description: 'Sapaan ramah dan santai ala resepsionis klinik estetik',
    rate: 0.95,
    pitch: 1.12,
  },
  {
    id: 'manis',
    label: 'Manis & Ringan',
    description: 'Nada perempuan lebih cerah, ringan, dan bersahabat',
    rate: 0.99,
    pitch: 1.18,
  },
  {
    id: 'formal',
    label: 'Klinik Formal',
    description: 'Pengumuman tenang dan rapi bergaya klinik standar',
    rate: 0.92,
    pitch: 1.04,
  },
] as const

const VOICE_PRESET_STORAGE_KEY = 'salsa_voice_preset'

let sharedAudioCtx: AudioContext | null = null
let cachedVoices: SpeechSynthesisVoice[] = []

const MALE_VOICE_HINTS = ['andika', 'ardi', 'male', 'laki', 'pria', 'david', 'mark', 'daniel']

const PREFERRED_FEMALE_PATTERNS: RegExp[] = [
  /gadis.*natural/i,
  /microsoft\s+gadis/i,
  /gadis/i,
  /google\s+bahasa\s+indonesia/i,
  /damayanti/i,
  /indonesian.*female|female.*indonesian/i,
]

export function getClinicVoicePreset(): ClinicVoicePresetId {
  if (typeof window === 'undefined') return 'lembut'
  const raw = window.localStorage.getItem(VOICE_PRESET_STORAGE_KEY)
  if (raw === 'lembut' || raw === 'manis' || raw === 'formal') return raw
  return 'lembut'
}

export function setClinicVoicePreset(preset: ClinicVoicePresetId): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(VOICE_PRESET_STORAGE_KEY, preset)
}

function getPresetConfig(presetId?: ClinicVoicePresetId): ClinicVoicePreset {
  const id = presetId || getClinicVoicePreset()
  return CLINIC_VOICE_PRESETS.find((p) => p.id === id) || CLINIC_VOICE_PRESETS[0]
}

function loadVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return []
  const list = window.speechSynthesis.getVoices()
  if (list.length > 0) {
    cachedVoices = list
  }
  return cachedVoices
}

export function warmClinicVoices(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  loadVoices()
  if (typeof window.speechSynthesis.addEventListener === 'function') {
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices, { once: true })
  }
}

export function selectFemaleIndonesianVoice(): SpeechSynthesisVoice | null {
  const voices = loadVoices()
  if (voices.length === 0) return null

  const idVoices = voices.filter((v) => {
    const lang = (v.lang || '').toLowerCase()
    const name = (v.name || '').toLowerCase()
    return (
      lang.startsWith('id') ||
      name.includes('indonesia') ||
      name.includes('gadis') ||
      name.includes('damayanti')
    )
  })

  if (idVoices.length === 0) return null

  for (const pattern of PREFERRED_FEMALE_PATTERNS) {
    const match = idVoices.find((v) => pattern.test(v.name))
    if (match) return match
  }

  const nonMale = idVoices.find(
    (v) => !MALE_VOICE_HINTS.some((hint) => v.name.toLowerCase().includes(hint))
  )
  return nonMale || idVoices[0] || null
}

export function getActiveVoiceLabel(): string {
  const voice = selectFemaleIndonesianVoice()
  if (!voice) return 'Suara Perempuan Indonesia (Bawaan Perangkat)'
  return voice.name
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioCtx) return null
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx()
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {
      // Autoplay policies may keep context suspended until user interaction.
    })
  }
  return sharedAudioCtx
}

/**
 * Unlocks Web Audio & SpeechSynthesis inside a user gesture (tap/click) so
 * mobile Chrome & iOS Safari allow automatic playback when the clinic calls.
 */
export function unlockClinicAudio(): boolean {
  let unlocked = false
  try {
    const ctx = getAudioContext()
    if (ctx) {
      if (ctx.state === 'suspended') {
        void ctx.resume()
      }
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0.0001, ctx.currentTime)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start()
      osc.stop(ctx.currentTime + 0.03)
      unlocked = true
    }
  } catch {
    // Ignore audio context errors.
  }

  try {
    warmClinicVoices()
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
      const silent = new SpeechSynthesisUtterance(' ')
      silent.lang = 'id-ID'
      silent.volume = 0
      window.speechSynthesis.speak(silent)
      unlocked = true
    }
  } catch {
    // Ignore speech synthesis errors.
  }

  return unlocked
}

/**
 * Warm, airy 3-note sanctuary chime (E5 -> G#5 -> B5 gentle triad) instead of
 * an airport PA ding-dong.
 */
export function playSoftClinicChime(): void {
  try {
    const ctx = getAudioContext()
    if (!ctx) return
    const now = ctx.currentTime

    const notes = [
      { freq: 659.25, start: now, duration: 0.55, peak: 0.055 }, // E5
      { freq: 830.61, start: now + 0.13, duration: 0.6, peak: 0.06 }, // G#5
      { freq: 987.77, start: now + 0.27, duration: 0.85, peak: 0.068 }, // B5
    ]

    for (const note of notes) {
      const osc = ctx.createOscillator()
      const overtone = ctx.createOscillator()
      const gain = ctx.createGain()
      const overtoneGain = ctx.createGain()

      osc.type = 'sine'
      osc.frequency.setValueAtTime(note.freq, note.start)

      overtone.type = 'sine'
      overtone.frequency.setValueAtTime(note.freq * 2, note.start)

      gain.gain.setValueAtTime(0.0001, note.start)
      gain.gain.linearRampToValueAtTime(note.peak, note.start + 0.03)
      gain.gain.exponentialRampToValueAtTime(0.0006, note.start + note.duration)

      overtoneGain.gain.setValueAtTime(0.0001, note.start)
      overtoneGain.gain.linearRampToValueAtTime(note.peak * 0.12, note.start + 0.025)
      overtoneGain.gain.exponentialRampToValueAtTime(0.0004, note.start + note.duration * 0.65)

      osc.connect(gain)
      overtone.connect(overtoneGain)
      overtoneGain.connect(gain)
      gain.connect(ctx.destination)

      osc.start(note.start)
      overtone.start(note.start)
      osc.stop(note.start + note.duration + 0.03)
      overtone.stop(note.start + note.duration + 0.03)
    }
  } catch {
    // Silent fallback.
  }
}

const DIGIT_WORDS_ID = [
  'kosong',
  'satu',
  'dua',
  'tiga',
  'empat',
  'lima',
  'enam',
  'tujuh',
  'delapan',
  'sembilan',
]

function formatSpokenQueueNumber(queueNo: string): string {
  const match = queueNo.trim().match(/^([A-Za-z]+)[\s-]*(\d+)$/)
  if (!match) return queueNo.replace(/-/g, ' ')
  const prefix = match[1].toUpperCase()
  const rawDigits = match[2]
  const numeric = parseInt(rawDigits, 10)
  // "A-01" -> "A kosong satu", "A-12" -> "A 12" (natural Indonesian speech)
  if (rawDigits.length === 2 && rawDigits.startsWith('0') && numeric >= 1 && numeric <= 9) {
    return `${prefix} kosong ${DIGIT_WORDS_ID[numeric]}`
  }
  return `${prefix} ${numeric}`
}

function friendlyFirstName(fullName: string): string {
  const cleaned = fullName.trim().replace(/\s+/g, ' ')
  if (!cleaned) return ''
  const parts = cleaned.split(' ')
  // Keep 1st name (or 1st+2nd if first token is an initial like "M.")
  if (parts.length >= 2 && parts[0].replace('.', '').length <= 2) {
    return `${parts[0]} ${parts[1]}`
  }
  return parts[0]
}

function buildAnnouncementScript(
  queueNo: string,
  patientName: string,
  presetId: ClinicVoicePresetId,
  isRecall: boolean
): string {
  const spokenQueue = formatSpokenQueueNumber(queueNo)
  const firstName = friendlyFirstName(patientName)
  const fullName = patientName.trim()

  if (presetId === 'formal') {
    if (isRecall) {
      return fullName
        ? `Panggilan ulang, nomor antrean ${spokenQueue}, atas nama ${fullName}, silakan menuju ruang pemeriksaan.`
        : `Panggilan ulang, nomor antrean ${spokenQueue}, silakan menuju ruang pemeriksaan.`
    }
    return fullName
      ? `Nomor antrean ${spokenQueue}, atas nama ${fullName}, silakan menuju ruang pemeriksaan.`
      : `Nomor antrean ${spokenQueue}, silakan menuju ruang pemeriksaan.`
  }

  if (presetId === 'manis') {
    if (isRecall) {
      return firstName
        ? `Halo, Kak ${firstName}. Panggilan ulang untuk antrean ${spokenQueue} ya. Ruang pemeriksaan sudah siap, silakan masuk.`
        : `Halo. Panggilan ulang untuk antrean ${spokenQueue} ya. Silakan masuk ke ruang pemeriksaan.`
    }
    return firstName
      ? `Permisi, Kak ${firstName}. Giliran antrean ${spokenQueue} sudah siap ya. Silakan masuk ke ruang pemeriksaan.`
      : `Permisi. Giliran antrean ${spokenQueue} sudah siap ya. Silakan masuk ke ruang pemeriksaan.`
  }

  // Default: 'lembut' (Lembut & Hangat)
  if (isRecall) {
    return firstName
      ? `Halo, Kak ${firstName}. Panggilan ulang untuk nomor antrean ${spokenQueue} ya. Silakan menuju ruang pemeriksaan.`
      : `Halo. Panggilan ulang untuk nomor antrean ${spokenQueue} ya. Silakan menuju ruang pemeriksaan.`
  }
  return firstName
    ? `Halo, Kak ${firstName}. Nomor antrean ${spokenQueue} ya. Silakan masuk ke ruang pemeriksaan.`
    : `Halo. Nomor antrean ${spokenQueue} ya. Silakan masuk ke ruang pemeriksaan.`
}

export function vibratePatientAlert(): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([200, 100, 200, 100, 260])
    }
  } catch {
    // Vibration not supported (e.g. desktop / iOS Safari).
  }
}

export function announceClinicCall(
  queueNo: string,
  patientName: string,
  options?: { vibrate?: boolean; isRecall?: boolean; preset?: ClinicVoicePresetId }
): void {
  if (options?.vibrate) {
    vibratePatientAlert()
  }

  playSoftClinicChime()

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return

  const preset = getPresetConfig(options?.preset)
  const text = buildAnnouncementScript(
    queueNo,
    patientName,
    preset.id,
    Boolean(options?.isRecall)
  )

  const speakNow = () => {
    try {
      window.speechSynthesis.cancel()
      const utter = new SpeechSynthesisUtterance(text)
      const voice = selectFemaleIndonesianVoice()
      if (voice) {
        utter.voice = voice
        utter.lang = voice.lang || 'id-ID'
      } else {
        utter.lang = 'id-ID'
      }
      utter.rate = preset.rate
      utter.pitch = preset.pitch
      utter.volume = 1
      window.speechSynthesis.speak(utter)
    } catch {
      // Silent fallback.
    }
  }

  // Slight pause so the warm 3-note chime blooms cleanly before the voice greets.
  setTimeout(speakNow, 460)
}
