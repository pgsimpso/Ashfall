import { randomSource } from '../game/math.ts'

/** A shared room response puts the score, field recording and short transients
 * in the same space. One-shot nodes are released by Web Audio when they end. */
export class Mix {
  readonly ctx: AudioContext
  private readonly main: GainNode
  private readonly hall: ConvolverNode
  private voices: GainNode
  private readonly pipes: PeriodicWave
  private readonly noise: AudioBuffer
  private recording?: AudioBuffer
  private readonly rain: GainNode
  private rainLevel = 0

  constructor(ctx: AudioContext, source: Promise<ArrayBuffer | null>) {
    this.ctx = ctx
    this.main = ctx.createGain()
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -11
    limiter.knee.value = 10
    limiter.ratio.value = 8
    limiter.attack.value = 0.002
    limiter.release.value = 0.18
    this.main.connect(limiter).connect(ctx.destination)

    const random = randomSource(1043)
    const air = (duration: number, decay: boolean) => {
      const buffer = ctx.createBuffer(2, Math.floor(ctx.sampleRate * duration), ctx.sampleRate)
      for (let channel = 0; channel < 2; channel++) {
        const wave = buffer.getChannelData(channel)
        for (let i = 0; i < wave.length; i++) {
          const falloff = decay ? Math.exp(-6.2 * i / wave.length) : 1
          wave[i] = (random() * 2 - 1) * falloff
        }
      }
      return buffer
    }
    this.hall = ctx.createConvolver()
    this.hall.buffer = air(1.85, true)
    const wet = ctx.createGain()
    wet.gain.value = 0.46
    const tone = ctx.createBiquadFilter()
    tone.frequency.value = 3900
    this.hall.connect(tone).connect(wet).connect(this.main)
    this.voices = this.bus()
    this.pipes = ctx.createPeriodicWave(new Float32Array(9),
      new Float32Array([0, 1, 0.43, 0.23, 0.067, 0.091, 0.019, 0.045, 0.011]))

    this.noise = air(2.2, false)
    const drizzle = ctx.createBufferSource()
    drizzle.buffer = this.noise
    drizzle.loop = true
    const rolloff = ctx.createBiquadFilter()
    rolloff.frequency.value = 3210
    this.rain = ctx.createGain()
    this.rain.gain.value = 0
    drizzle.connect(rolloff).connect(this.rain).connect(this.main)
    drizzle.start()
    source.then(data => data && ctx.decodeAudioData(data))
      .then(buffer => { if (buffer) this.recording = buffer })
      .catch(() => { /* Continue with the synthesized cues if decoding is unavailable. */ })
  }

  volume(enabled: boolean) {
    this.main.gain.setTargetAtTime(enabled ? 0.87 : 0, this.ctx.currentTime, 0.012)
  }

  private bus() {
    const bus = this.ctx.createGain()
    bus.connect(this.main)
    bus.connect(this.hall)
    return bus
  }

  // Include sounds already scheduled for later. Let only the room tail remain.
  fade() {
    this.voices.gain.setTargetAtTime(0, this.ctx.currentTime, 0.045)
    this.voices = this.bus()
  }

  weather(active: boolean) {
    const level = active ? 0.029 : 0
    if (this.rainLevel === level) return
    this.rain.gain.setTargetAtTime(level, this.ctx.currentTime, active ? 0.47 : 0.18)
    this.rainLevel = level
  }

  private envelope(start: number, length: number, volume: number, attack: number, release: number, pan = 0) {
    const node = this.ctx.createGain()
    node.gain.setValueAtTime(0, start)
    node.gain.linearRampToValueAtTime(volume, start + attack)
    node.gain.setValueAtTime(volume, Math.max(start + attack, start + length - release))
    node.gain.exponentialRampToValueAtTime(0.0001, start + length)
    if (Math.abs(pan) > 0.03) {
      const panner = this.ctx.createStereoPanner()
      panner.pan.value = pan
      node.connect(panner).connect(this.voices)
    } else node.connect(this.voices)
    return node
  }

  /** In and out points are in seconds in the supplied encounter audio. */
  clip(from: number, to: number, volume: number, rate = 1, delay = 0, tail = 0.23, pan = 0) {
    if (!this.recording) return false
    const node = this.ctx.createBufferSource()
    node.buffer = this.recording
    node.playbackRate.value = rate
    const t = this.ctx.currentTime + delay
    node.connect(this.envelope(t, (to - from) / rate, volume, 0.006, tail, pan))
    node.start(t, from, to - from)
    return true
  }

  note(hz: number, volume: number, length: number, delay = 0, attack = 0.006,
    endHz = hz, pipes = false, pan = 0) {
    const voice = this.ctx.createOscillator()
    const t = this.ctx.currentTime + delay
    if (pipes) voice.setPeriodicWave(this.pipes)
    voice.frequency.setValueAtTime(hz, t)
    if (endHz !== hz) voice.frequency.exponentialRampToValueAtTime(endHz, t + length * 0.67)
    voice.connect(this.envelope(t, length, volume, attack, length * 0.82, pan))
    voice.start(t)
    voice.stop(t + length)
  }

  rustle(hz: number, volume: number, length: number, delay = 0, pan = 0) {
    const t = this.ctx.currentTime + delay
    const air = this.ctx.createBufferSource()
    air.buffer = this.noise
    const filter = this.ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(hz, t)
    filter.frequency.exponentialRampToValueAtTime(hz * 0.22, t + length)
    air.connect(filter).connect(this.envelope(t, length, volume, length * 0.11, length * 0.83, pan))
    air.start(t, 0, length)
  }

  bell(hz: number, volume: number, delay = 0) {
    for (const [i, ratio] of [1, 2.012, 2.73, 4.19, 5.58].entries()) {
      this.note(hz * ratio, volume / (i + 1), 3.9 / (i + 1), delay)
    }
  }
}
