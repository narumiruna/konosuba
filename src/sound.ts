import type { chantTiming } from "./game"
import type { DebrisKind } from "./vfx/debris"

type Timing = ReturnType<typeof chantTiming>

// Every cue uses the same audio clock, including sources scheduled after the opening chant.
function score(
  ctx: AudioContext,
  noise: AudioBuffer,
  voice: AudioBuffer | undefined,
  timing: Timing,
  distance: number,
) {
  const start = ctx.currentTime
  const sources: AudioScheduledSourceNode[] = []
  const volume = ctx.createGain()
  volume.gain.value = 0
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -10
  limiter.knee.value = 6
  limiter.ratio.value = 8
  limiter.attack.value = 0.003
  limiter.release.value = 0.18
  limiter.connect(volume).connect(ctx.destination)
  const { finalAt, releaseAt, impactAt } = timing
  const distanceMix = Math.min(1, distance / 90)
  // The episode recordings already contain music and an explosion.
  const effects = ctx.createGain()
  effects.gain.value = timing.includesBlast ? 0.3 : 1
  effects.connect(limiter)
  const magic = voice ? 0.35 : 1

  function envelope(at: number, length: number, level: number, attack: number, pan: number) {
    const gain = ctx.createGain()
    const panner = ctx.createStereoPanner()
    panner.pan.value = pan
    gain.gain.setValueAtTime(0, start + at)
    gain.gain.linearRampToValueAtTime(level, start + at + attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + at + length)
    gain.connect(panner).connect(effects)
    return gain
  }
  function tone(
    at: number,
    length: number,
    from: number,
    to: number,
    level: number,
    pan = 0,
    attack = 0.009,
  ) {
    const oscillator = ctx.createOscillator()
    oscillator.frequency.setValueAtTime(from, start + at)
    oscillator.frequency.exponentialRampToValueAtTime(to, start + at + length)
    oscillator.connect(envelope(at, length, level, attack, pan))
    oscillator.start(start + at)
    oscillator.stop(start + at + length)
    sources.push(oscillator)
  }
  function rush(
    at: number,
    length: number,
    from: number,
    to: number,
    level: number,
    pan = 0,
    attack = 0.01,
  ) {
    const source = ctx.createBufferSource()
    source.buffer = noise
    source.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = "lowpass"
    filter.frequency.setValueAtTime(from, start + at)
    filter.frequency.exponentialRampToValueAtTime(to, start + at + length)
    source.connect(filter).connect(envelope(at, length, level, attack, pan))
    source.start(start + at, Math.random() * noise.duration)
    source.stop(start + at + length)
    sources.push(source)
  }

  if (voice) {
    const source = ctx.createBufferSource()
    source.buffer = voice
    source.connect(limiter)
    source.start(start + timing.voiceAt)
    sources.push(source)
  }

  // A low swell and alternating glass harmonics fall away for the final shout.
  tone(0, finalAt, 55, 110, 0.15 * magic, 0, finalAt * 0.82)
  rush(0, finalAt, 130, 2600, 0.22 * magic, 0, finalAt * 0.88)
  for (const [i, pitch] of [440, 659, 880, 1046, 1318, 1760].entries()) {
    const at = 0.06 + finalAt * (1 - (1 - i / 7) ** 1.35) * 0.9
    const pan = i % 2 ? 0.52 : -0.52
    tone(at, 1.05, pitch, pitch * 1.003, 0.068 * magic, pan)
    tone(at + 0.06, 0.74, pitch * 2.01, pitch * 2, 0.022 * magic, -pan)
  }
  // Tight air rush on release, then the crack, expanding pressure wave and valley echoes.
  rush(releaseAt - 0.1, 0.55, 4900, 310, 0.37 * magic, 0, 0.1)
  tone(releaseAt, 0.45, 780, 64, 0.18 * magic)
  rush(impactAt, 0.46, 9600 - distanceMix * 4300, 470, 0.72, 0, 0.003)
  tone(impactAt, 0.83, 148, 36, 0.53, 0, 0.004)
  tone(impactAt + 0.06, 2.65, 74, 29, 0.43, 0, 0.085)
  rush(impactAt, 3.9, 1900, 65, 1.34, 0, 0.11)
  for (const [i, delay] of [0.24, 0.47, 0.85, 1.36].entries()) {
    const pan = i % 2 ? -0.73 : 0.73
    rush(
      impactAt + delay,
      2.85,
      680 - i * 100,
      72,
      (1.05 + distanceMix * 0.32) / (1 + i * 0.42),
      pan,
      0.13,
    )
  }

  function breakApart(kind: DebrisKind) {
    const wood = kind === "wood"
    const at = Math.max(impactAt, ctx.currentTime - start)
    if (kind === "masonry") rush(at + 0.58, 3.2, 1150, 105, 0.96, -0.3, 0.34)
    for (let i = 0; i < (wood ? 9 : 14); i++) {
      const t = at + 0.38 + i * 0.095 + Math.random() * 0.16 + i * i * 0.008
      const pan = Math.random() * 1.6 - 0.8
      const pitch = (wood ? 380 : 145) * (0.66 + Math.random())
      const level = 0.21 / (1 + i * 0.09)
      rush(t, wood ? 0.18 : 0.33, wood ? 6400 : 2900, 180, level, pan, 0.002)
      tone(t, 0.17, pitch, pitch * 0.47, level * 0.5, pan, 0.002)
    }
  }
  return {
    breakApart,
    mute(muted: boolean) {
      volume.gain.setTargetAtTime(muted ? 0 : 0.85, ctx.currentTime, 0.008)
    },
    stop() {
      volume.disconnect()
      for (const source of sources) source.stop()
    },
  }
}

// Band-limited wind on a slow swell. Both sources live on the same audio clock as the spell.
function startWind(ctx: AudioContext, noise: AudioBuffer, destination: AudioNode) {
  const wind = ctx.createBufferSource()
  wind.buffer = noise
  wind.loop = true
  const filter = ctx.createBiquadFilter()
  filter.type = "bandpass"
  filter.frequency.value = 330
  filter.Q.value = 0.55
  const level = ctx.createGain()
  level.gain.value = 0.095
  const breeze = ctx.createOscillator()
  breeze.frequency.value = 0.19
  const depth = ctx.createGain()
  depth.gain.value = 0.045
  breeze.connect(depth).connect(level.gain)
  wind.connect(filter).connect(level).connect(destination)
  wind.start()
  breeze.start()
}

function insects(ctx: AudioContext, destination: AudioNode) {
  const start = ctx.currentTime
  const pitch = 2550 + Math.random() * 680
  for (let i = 0; i < 3; i++) {
    const at = start + 0.07 * i
    const chirp = ctx.createOscillator()
    const envelope = ctx.createGain()
    chirp.frequency.setValueAtTime(pitch, at)
    chirp.frequency.linearRampToValueAtTime(pitch * 1.13, at + 0.036)
    envelope.gain.setValueAtTime(0, at)
    envelope.gain.linearRampToValueAtTime(0.012, at + 0.006)
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + 0.039)
    chirp.connect(envelope).connect(destination)
    chirp.start(at)
    chirp.stop(at + 0.04)
  }
}

export class GameSound {
  private ctx?: AudioContext
  private noise?: AudioBuffer
  private effects?: GainNode
  private forest?: GainNode
  private cast?: ReturnType<typeof score>
  private paused = false
  private ducked = false
  private nextChirp = 2.5
  enabled = true

  unlock() {
    if (this.paused || !window.AudioContext) return
    if (!this.ctx) {
      const ctx = new AudioContext()
      this.ctx = ctx
      this.noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
      const data = this.noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      this.effects = ctx.createGain()
      this.effects.gain.value = Number(this.enabled)
      this.effects.connect(ctx.destination)
      this.forest = ctx.createGain()
      this.forest.gain.value = 0
      this.forest.gain.setTargetAtTime(1, ctx.currentTime, 0.35)
      this.forest.connect(this.effects)
      startWind(ctx, this.noise, this.forest)
    }
    if (this.ctx.state !== "running") void this.ctx.resume().catch(() => {})
  }

  toggle() {
    this.enabled = !this.enabled
    this.cast?.mute(!this.enabled)
    if (this.ctx && this.effects) {
      this.effects.gain.setTargetAtTime(Number(this.enabled), this.ctx.currentTime, 0.02)
    }
    if (this.enabled) this.unlock()
  }

  pause(paused: boolean) {
    this.paused = paused
    const ctx = this.ctx
    if (!ctx) return
    void (paused ? ctx.suspend() : ctx.resume()).catch(() => {})
  }

  stop() {
    this.cast?.stop()
    this.cast = undefined
  }

  play(timing: Timing, distance: number, voice?: AudioBuffer) {
    this.unlock()
    if (!this.ctx || !this.noise) return
    this.stop()
    this.cast = score(this.ctx, this.noise, voice, timing, distance)
    this.cast.mute(!this.enabled)
  }

  footstep(running: boolean, grass: boolean) {
    const { ctx, noise, effects } = this
    if (!ctx || !noise || !effects || !this.enabled || this.paused || ctx.state !== "running") {
      return
    }
    const now = ctx.currentTime
    const length = grass ? 0.12 : 0.095
    const source = ctx.createBufferSource()
    source.buffer = noise
    const filter = ctx.createBiquadFilter()
    filter.type = "lowpass"
    filter.frequency.setValueAtTime((grass ? 950 : 1850) * (0.85 + Math.random() * 0.3), now)
    filter.frequency.exponentialRampToValueAtTime(grass ? 165 : 230, now + length)
    const envelope = ctx.createGain()
    envelope.gain.setValueAtTime(0, now)
    envelope.gain.linearRampToValueAtTime(running ? 0.35 : 0.23, now + 0.006)
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + length)
    source.connect(filter).connect(envelope).connect(effects)
    source.start(now, Math.random() * (noise.duration - length), length)
  }

  update(casting: boolean) {
    const { ctx, forest } = this
    if (!ctx || !forest || this.paused || ctx.state !== "running") return
    const now = ctx.currentTime
    if (this.ducked !== casting) {
      forest.gain.setTargetAtTime(casting ? 0.18 : 1, now, casting ? 0.09 : 0.35)
      this.ducked = casting
    }
    if (now < this.nextChirp) return
    if (!casting && this.enabled) insects(ctx, forest)
    this.nextChirp = now + 4 + Math.random() * 6
  }

  breakApart(kind: DebrisKind) {
    this.cast?.breakApart(kind)
  }
}
