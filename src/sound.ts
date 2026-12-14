import { impact, release } from "./game"

export class SpellSound {
  private ctx?: AudioContext
  private volume?: GainNode
  enabled = true

  toggle() {
    this.enabled = !this.enabled
    if (this.volume) this.volume.gain.value = this.enabled ? 1 : 0
  }
  pause(paused: boolean) {
    if (paused) void this.ctx?.suspend()
    else void this.ctx?.resume()
  }
  stop() {
    this.volume?.disconnect()
  }
  play() {
    if (!this.enabled || !window.AudioContext) return
    this.stop()
    this.ctx ??= new AudioContext()
    const ctx = this.ctx
    void ctx.resume()
    const start = ctx.currentTime
    const volume = ctx.createGain()
    this.volume = volume
    volume.connect(ctx.destination)
    function envelope(at: number, duration: number, level: number, attack: number) {
      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0.0001, start + at)
      gain.gain.exponentialRampToValueAtTime(level, start + at + attack)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + at + duration)
      gain.connect(volume)
      return gain
    }
    function note(
      from: number,
      to: number,
      at: number,
      duration: number,
      level: number,
      attack = 0.018,
    ) {
      const voice = ctx.createOscillator()
      voice.frequency.setValueAtTime(from, start + at)
      voice.frequency.exponentialRampToValueAtTime(to, start + at + duration)
      voice.connect(envelope(at, duration, level, attack))
      voice.start(start + at)
      voice.stop(start + at + duration)
    }
    note(110, 330, 0, impact, 0.13, release)
    for (const [i, pitch] of [440, 659, 880, 1046, 1318, 1760].entries())
      note(pitch, pitch * 1.01, 0.28 + i * 0.41, 1.5, 0.075)
    note(1640, 55, release, 0.57, 0.2)
    note(110, 23, impact, 3.2, 0.65)
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const noise = ctx.createBufferSource()
    noise.buffer = buffer
    const filter = ctx.createBiquadFilter()
    filter.frequency.setValueAtTime(5500, start + impact)
    filter.frequency.exponentialRampToValueAtTime(95, start + impact + 1.7)
    noise.connect(filter).connect(envelope(impact, 4, 0.94, 0.015))
    noise.start(start + impact)
  }
}
