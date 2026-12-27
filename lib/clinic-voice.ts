'use client'

/**
 * Shared boutique clinic chime + soft female Indonesian voice announcer.
 * Used identically across Admin Dashboard, Patient PWA (/pasien/*), and
 * Queue Tracker (/patient/queue) so clinic & patient hear the exact same voice.
 */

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
    return lang.startsWith('id') || name.includes('indonesia') || name.includes('gadis') || name.includes('damayanti')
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

/** Soft, warm 2-note boutique clinic chime (E5 -> A5 with gentle harmonic decay). */
export function playSoftClinicChime(): void {
  try {
    const ctx = getAudioContext()
    if (!ctx) return
    const now = ctx.currentTime

    const notes = [
      { freq: 659.25, start: now, duration: 0.45, peak: 0.075 }, // E5
      { freq: 880.0, start: now + 0.19, duration: 0.65, peak: 0.085 }, // A5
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
      gain.gain.linearRampToValueAtTime(note.peak, note.start + 0.025)
      gain.gain.exponentialRampToValueAtTime(0.0008, note.start + note.duration)

      overtoneGain.gain.setValueAtTime(0.0001, note.start)
      overtoneGain.gain.linearRampToValueAtTime(note.peak * 0.18, note.start + 0.02)
      overtoneGain.gain.exponentialRampToValueAtTime(0.0005, note.start + note.duration * 0.7)

      osc.connect(gain)
      overtone.connect(overtoneGain)
      overtoneGain.connect(gain)
      gain.connect(ctx.destination)

      osc.start(note.start)
      overtone.start(note.start)
      osc.stop(note.start + note.duration + 0.02)
      overtone.stop(note.start + note.duration + 0.02)
    }
  } catch {
    // Silent fallback.
  }
}

function formatSpokenQueueNumber(queueNo: string): string {
  // Replace hyphen so Indonesian TTS reads "A 01" naturally instead of saying "strip".
  return queueNo.replace(/-/g, ' ')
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
  options?: { vibrate?: boolean }
): void {
  if (options?.vibrate) {
    vibratePatientAlert()
  }

  playSoftClinicChime()

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return

  const speak = () => {
    try {
      window.speechSynthesis.cancel()
      const spokenQueue = formatSpokenQueueNumber(queueNo)
      const cleanName = patientName.trim()
      const text = cleanName
        ? `Nomor antrean ${spokenQueue}, atas nama ${cleanName}, silakan menuju ruang pemeriksaan.`
        : `Nomor antrean ${spokenQueue}, silakan menuju ruang pemeriksaan.`

      const utter = new SpeechSynthesisUtterance(text)
      const voice = selectFemaleIndonesianVoice()
      if (voice) {
        utter.voice = voice
        utter.lang = voice.lang || 'id-ID'
      } else {
        utter.lang = 'id-ID'
      }
      // Smooth, calm female cadence
      utter.rate = 0.9
      utter.pitch = 1.05
      utter.volume = 1
      window.speechSynthesis.speak(utter)
    } catch {
      // Silent fallback.
    }
  }

  // Slight pause so the soft chime finishes its first interval before speech begins.
  setTimeout(speak, 340)
}
