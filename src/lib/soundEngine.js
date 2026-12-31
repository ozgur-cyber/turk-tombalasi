import { numberToTurkishWords } from './tombalaLogic'

// Harici ses dosyasına ihtiyaç duymayan Web Audio API sentezleyici + Web Speech API (tr-TR)
class TombalaSoundEngine {
  constructor() {
    this.ctx = null
    this.sfxEnabled = true
    this.speechEnabled = true
    this.trVoice = null
    this._initVoices()
  }

  _initVoices() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    const load = () => {
      const voices = window.speechSynthesis.getVoices() || []
      this.trVoice =
        voices.find((v) => v.lang && v.lang.toLowerCase() === 'tr-tr') ||
        voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('tr')) ||
        null
    }
    load()
    window.speechSynthesis.onvoiceschanged = load
  }

  _ensureContext() {
    if (typeof window === 'undefined') return null
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext
      if (!AudioCtx) return null
      this.ctx = new AudioCtx()
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {})
    }
    return this.ctx
  }

  unlock() {
    this._ensureContext()
    if (
      !this._speechPrimed &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window
    ) {
      this._speechPrimed = true
      try {
        const silent = new SpeechSynthesisUtterance('')
        silent.volume = 0
        silent.lang = 'tr-TR'
        window.speechSynthesis.speak(silent)
      } catch {
        // ignore on restricted environments
      }
    }
  }

  setSfxEnabled(enabled) {
    this.sfxEnabled = Boolean(enabled)
  }

  setSpeechEnabled(enabled) {
    this.speechEnabled = Boolean(enabled)
    if (!enabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
  }

  /**
   * Gerçekçi ahşap taş tıkırtısı (pul düşme ve kartona oturma sesi)
   */
  playChipDrop() {
    if (!this.sfxEnabled) return
    const ctx = this._ensureContext()
    if (!ctx) return

    const now = ctx.currentTime
    // Ana temas + 65ms sonra mikro sekme
    this._woodClack(ctx, now, 1.0, 920)
    this._woodClack(ctx, now + 0.068, 0.36, 1180)
  }

  _woodClack(ctx, startTime, gainScale = 1, baseFreq = 900) {
    // 1. Ahşap gövde rezonansı
    const osc = ctx.createOscillator()
    const oscGain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(baseFreq * (0.95 + Math.random() * 0.12), startTime)
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.42, startTime + 0.045)

    oscGain.gain.setValueAtTime(0.001, startTime)
    oscGain.gain.linearRampToValueAtTime(0.28 * gainScale, startTime + 0.004)
    oscGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.055)

    osc.connect(oscGain)
    oscGain.connect(ctx.destination)
    osc.start(startTime)
    osc.stop(startTime + 0.06)

    // 2. Kısa bant geçiren gürültü darbesi (karton/ahşap vurma tıkırtısı)
    const bufferSize = Math.floor(ctx.sampleRate * 0.03)
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28))
    }

    const noise = ctx.createBufferSource()
    noise.buffer = buffer

    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(1950, startTime)
    filter.Q.setValueAtTime(2.6, startTime)

    const noiseGain = ctx.createGain()
    noiseGain.gain.setValueAtTime(0.32 * gainScale, startTime)
    noiseGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.03)

    noise.connect(filter)
    filter.connect(noiseGain)
    noiseGain.connect(ctx.destination)
    noise.start(startTime)
    noise.stop(startTime + 0.032)
  }

  /**
   * Küre dönüşü + ahşap taş çekme sesi
   */
  playBallDraw() {
    if (!this.sfxEnabled) return
    const ctx = this._ensureContext()
    if (!ctx) return

    const now = ctx.currentTime
    // Küre içinde yuvarlanan taş tıkırtıları
    const rattleTimes = [0.0, 0.06, 0.13, 0.19, 0.26, 0.34]
    rattleTimes.forEach((offset, idx) => {
      this._woodClack(ctx, now + offset, 0.22 + idx * 0.06, 720 + idx * 95)
    })

    // Taşın fırlayıp açılma sıcak melodik tınısı
    const chimeTime = now + 0.38
    const freqs = [523.25, 659.25] // C5 -> E5
    freqs.forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, chimeTime + i * 0.07)

      gain.gain.setValueAtTime(0.001, chimeTime + i * 0.07)
      gain.gain.linearRampToValueAtTime(0.14, chimeTime + i * 0.07 + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.001, chimeTime + i * 0.07 + 0.32)

      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(chimeTime + i * 0.07)
      osc.stop(chimeTime + i * 0.07 + 0.35)
    })
  }

  /**
   * Hatalı / erken işaretleme uyarısı
   */
  playInvalid() {
    if (!this.sfxEnabled) return
    const ctx = this._ensureContext()
    if (!ctx) return

    const now = ctx.currentTime
    ;[0, 0.11].forEach((offset) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(195, now + offset)
      osc.frequency.exponentialRampToValueAtTime(125, now + offset + 0.08)

      gain.gain.setValueAtTime(0.001, now + offset)
      gain.gain.linearRampToValueAtTime(0.18, now + offset + 0.008)
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.095)

      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + offset)
      osc.stop(now + offset + 0.1)
    })
  }

  /**
   * 1. Çinko ve 2. Çinko kutlama fanfarı
   */
  playCinko() {
    if (!this.sfxEnabled) return
    const ctx = this._ensureContext()
    if (!ctx) return

    const now = ctx.currentTime
    const notes = [523.25, 659.25, 783.99, 1046.5] // C5 E5 G5 C6
    notes.forEach((freq, i) => {
      const t = now + i * 0.085
      const osc = ctx.createOscillator()
      const osc2 = ctx.createOscillator()
      const gain = ctx.createGain()

      osc.type = 'triangle'
      osc2.type = 'sine'
      osc.frequency.setValueAtTime(freq, t)
      osc2.frequency.setValueAtTime(freq * 2, t)

      gain.gain.setValueAtTime(0.001, t)
      gain.gain.linearRampToValueAtTime(0.18, t + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55)

      const subGain = ctx.createGain()
      subGain.gain.setValueAtTime(0.06, t)

      osc.connect(gain)
      osc2.connect(subGain)
      subGain.connect(gain)
      gain.connect(ctx.destination)

      osc.start(t)
      osc2.start(t)
      osc.stop(t + 0.58)
      osc2.stop(t + 0.58)
    })
  }

  /**
   * TOMBALA büyük yılbaşı kutlama fanfarı + konfeti patlaması
   */
  playTombala() {
    if (!this.sfxEnabled) return
    const ctx = this._ensureContext()
    if (!ctx) return

    const now = ctx.currentTime
    const melody = [
      { f: 523.25, t: 0.0, d: 0.16 },
      { f: 659.25, t: 0.11, d: 0.16 },
      { f: 783.99, t: 0.22, d: 0.16 },
      { f: 1046.5, t: 0.34, d: 0.35 },
      { f: 987.77, t: 0.56, d: 0.14 },
      { f: 1046.5, t: 0.7, d: 0.85 },
    ]

    melody.forEach(({ f, t, d }) => {
      const start = now + t
      const osc = ctx.createOscillator()
      const harm = ctx.createOscillator()
      const gain = ctx.createGain()

      osc.type = 'triangle'
      harm.type = 'sine'
      osc.frequency.setValueAtTime(f, start)
      harm.frequency.setValueAtTime(f * 1.5, start)

      gain.gain.setValueAtTime(0.001, start)
      gain.gain.linearRampToValueAtTime(0.22, start + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, start + d)

      const harmGain = ctx.createGain()
      harmGain.gain.setValueAtTime(0.07, start)

      osc.connect(gain)
      harm.connect(harmGain)
      harmGain.connect(gain)
      gain.connect(ctx.destination)

      osc.start(start)
      harm.start(start)
      osc.stop(start + d + 0.04)
      harm.stop(start + d + 0.04)
    })

    // Konfeti patlama sesi
    const popBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.18), ctx.sampleRate)
    const ch = popBuf.getChannelData(0)
    for (let i = 0; i < ch.length; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ch.length * 0.22))
    }
    const pop = ctx.createBufferSource()
    pop.buffer = popBuf
    const popFilter = ctx.createBiquadFilter()
    popFilter.type = 'highpass'
    popFilter.frequency.setValueAtTime(900, now + 0.32)
    const popGain = ctx.createGain()
    popGain.gain.setValueAtTime(0.25, now + 0.32)
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5)
    pop.connect(popFilter)
    popFilter.connect(popGain)
    popGain.connect(ctx.destination)
    pop.start(now + 0.32)
  }

  _speak(text, rate = 0.96, pitch = 1.04) {
    if (!this.speechEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return
    }
    try {
      const synth = window.speechSynthesis
      const wasBusy = synth.speaking || synth.pending
      if (wasBusy) synth.cancel()

      const run = () => {
        const utterance = new SpeechSynthesisUtterance(text)
        utterance.lang = 'tr-TR'
        if (this.trVoice) utterance.voice = this.trVoice
        utterance.rate = rate
        utterance.pitch = pitch
        utterance.volume = 1.0
        synth.speak(utterance)
      }

      if (wasBusy) {
        setTimeout(run, 40)
      } else {
        run()
      }
    } catch {
      // Bazı tarayıcılarda konuşma sentezi sessizce atlanabilir
    }
  }

  /**
   * Çekilen sayıyı Türkçe (tr-TR) sesli okur
   */
  speakNumber(num) {
    this._speak(numberToTurkishWords(num), 0.96, 1.04)
  }

  /**
   * Çinko / Tombala anonsu
   */
  speakAnnouncement(text) {
    this._speak(text, 1.0, 1.1)
  }
}

export const soundEngine = new TombalaSoundEngine()
