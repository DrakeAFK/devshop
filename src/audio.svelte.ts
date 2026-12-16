// Procedural Web Audio soundscape & tactile UI feedback.
// Zero external audio assets; stays silent until user enables or interacts.
const STORAGE_KEY = 'devshop-audio-v1'

class AudioEngine {
  enabled = $state(false)
  ambience = $state(true)
  sfx = $state(true)
  private ctx?: AudioContext
  private master?: GainNode
  private rainGain?: GainNode
  private fanGain?: GainNode
  private fanOsc?: OscillatorNode
  private ready = $state(false)
  private trainTimer?: number

  constructor() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (typeof parsed.enabled === 'boolean') this.enabled = parsed.enabled
        if (typeof parsed.ambience === 'boolean') this.ambience = parsed.ambience
        if (typeof parsed.sfx === 'boolean') this.sfx = parsed.sfx
      }
    } catch {
      /* ignore */
    }
  }

  private persist() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ enabled: this.enabled, ambience: this.ambience, sfx: this.sfx }),
      )
    } catch {
      /* ignore */
    }
  }

  private ensureContext() {
    if (typeof window === 'undefined' || !('AudioContext' in window)) return null
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext()
      } catch {
        return null
      }
      const ctx = this.ctx
      const update = () => (this.ready = ctx.state === 'running')
      ctx.onstatechange = update
      update()
      this.master = this.ctx.createGain()
      this.master.gain.value = 0.25
      this.master.connect(this.ctx.destination)
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {})
    return this.ctx
  }

  // Restoring an enabled preference still needs a fresh user gesture on reload.
  unlock() {
    if (this.enabled && !this.ready) this.ensureContext()
  }

  toggle() {
    this.enabled = !this.enabled
    this.persist()
    if (this.enabled) {
      this.ensureContext()
      this.click(true)
    } else {
      this.silenceAmbience()
    }
  }

  setAmbience(on: boolean) {
    this.ambience = on
    this.persist()
    if (!on) this.silenceAmbience()
  }

  setSfx(on: boolean) {
    this.sfx = on
    this.persist()
  }

  private silenceAmbience() {
    clearInterval(this.trainTimer)
    this.trainTimer = undefined
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.rainGain?.gain.setTargetAtTime(0, t, 0.15)
    this.fanGain?.gain.setTargetAtTime(0, t, 0.15)
  }

  syncAmbience(raining: boolean, slotsUsed: number, activeView: boolean) {
    if (!this.enabled || !this.ambience || !this.ready || !activeView || document.hidden) {
      this.silenceAmbience()
      return
    }
    const ctx = this.ctx
    if (!ctx || ctx.state !== 'running' || !this.master) return

    if (!this.rainGain) {
      const len = ctx.sampleRate * 2
      const buf = ctx.createBuffer(1, len, ctx.sampleRate)
      const data = buf.getChannelData(0)
      let last = 0
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1
        last = (last + 0.04 * w) / 1.04
        data[i] = last * 2.5
      }
      const src = ctx.createBufferSource()
      src.buffer = buf
      src.loop = true
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.value = 900
      filter.Q.value = 0.6
      this.rainGain = ctx.createGain()
      this.rainGain.gain.value = 0
      src.connect(filter).connect(this.rainGain).connect(this.master)
      src.start()
    }

    if (!this.fanGain) {
      const osc = ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.value = 72
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = 180
      this.fanGain = ctx.createGain()
      this.fanGain.gain.value = 0
      osc.connect(filter).connect(this.fanGain).connect(this.master)
      osc.start()
      this.fanOsc = osc
    }

    const t = ctx.currentTime
    this.rainGain.gain.setTargetAtTime(raining ? 0.16 : 0.015, t, 0.4)
    const fanLevel = slotsUsed > 0 ? Math.min(0.06, 0.015 + slotsUsed * 0.004) : 0.008
    this.fanGain.gain.setTargetAtTime(fanLevel, t, 0.4)
    this.fanOsc?.frequency.setTargetAtTime(68 + Math.min(24, slotsUsed * 2), t, 0.5)

    if (!this.trainTimer) {
      this.trainTimer = window.setInterval(() => {
        if (this.enabled && this.ambience && !document.hidden) this.playTrainPass()
      }, 23000)
    }
  }

  private playTrainPass() {
    const ctx = this.ctx
    if (!ctx || ctx.state !== 'running' || !this.master) return
    const t = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(52, t)
    osc.frequency.linearRampToValueAtTime(44, t + 2.4)
    gain.gain.setValueAtTime(0.001, t)
    gain.gain.linearRampToValueAtTime(0.045, t + 1.0)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 2.6)
    osc.connect(gain).connect(this.master)
    osc.start(t)
    osc.stop(t + 2.7)
  }

  click(force = false) {
    if ((!this.enabled && !force) || !this.sfx) return
    const ctx = this.ensureContext()
    if (!ctx || !this.master) return
    const t = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(240, t)
    osc.frequency.exponentialRampToValueAtTime(95, t + 0.035)
    gain.gain.setValueAtTime(0.14, t)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.04)
    osc.connect(gain).connect(this.master)
    osc.start(t)
    osc.stop(t + 0.045)
  }

  chime() {
    if (!this.enabled || !this.sfx) return
    const ctx = this.ensureContext()
    if (!ctx || !this.master) return
    const t = ctx.currentTime
    for (const [offset, freq] of [
      [0, 523.25],
      [0.09, 659.25],
      [0.18, 783.99],
    ] as const) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(freq, t + offset)
      gain.gain.setValueAtTime(0.001, t + offset)
      gain.gain.linearRampToValueAtTime(0.12, t + offset + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.28)
      osc.connect(gain).connect(this.master)
      osc.start(t + offset)
      osc.stop(t + offset + 0.3)
    }
  }

  alert() {
    if (!this.enabled || !this.sfx) return
    const ctx = this.ensureContext()
    if (!ctx || !this.master) return
    const t = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(190, t)
    osc.frequency.linearRampToValueAtTime(140, t + 0.16)
    gain.gain.setValueAtTime(0.08, t)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2)
    osc.connect(gain).connect(this.master)
    osc.start(t)
    osc.stop(t + 0.22)
  }
}

export const audio = new AudioEngine()
