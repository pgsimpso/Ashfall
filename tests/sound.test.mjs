import assert from 'node:assert/strict'
import test from 'node:test'
import { Parish } from '../src/game/parish.ts'
import { Duel } from '../src/game/duel.ts'

globalThis.matchMedia ??= () => ({ matches: false })
const storage = new Map()
if (!globalThis.localStorage) {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v) },
  })
}

const { createSound } = await import('../src/audio/mix.ts')

class MockParam {
  value
  calls = []
  constructor(v = 0) { this.value = v }
  setValueAtTime(v, t) { this.value = v; this.calls.push(['set', v, t]); return this }
  linearRampToValueAtTime(v, t) { this.value = v; this.calls.push(['lin', v, t]); return this }
  exponentialRampToValueAtTime(v, t) { this.value = v; this.calls.push(['exp', v, t]); return this }
  setTargetAtTime(v, t, k) { this.value = v; this.calls.push(['target', v, t, k]); return this }
  cancelScheduledValues(t) { this.calls.push(['cancel', t]); return this }
  cancelAndHoldAtTime(t) { this.calls.push(['hold', t]); return this }
}

class MockNode {
  connections = []
  connect(dest) { this.connections.push(dest); return dest }
}

function makeHarness({ startSuspended = false, blockNonGesture = false, deferSuspend = false, decodeSample = true } = {}) {
  const win = new EventTarget()
  const doc = Object.assign(new EventTarget(), { hidden: false })
  const prefs = { muted: false, reduced: false, low: false }
  let inGesture = false
  let ctx = null
  let pendingSuspendResolve = null

  class MockAudioContext extends EventTarget {
    sampleRate = 48000
    currentTime = 0
    state = startSuspended ? 'suspended' : 'running'
    destination = new MockNode()
    gains = []
    oscillators = []
    bufferSources = []
    suspendCalls = 0
    resumeCalls = 0
    constructor() {
      super()
      ctx = this
    }
    createGain() {
      const n = Object.assign(new MockNode(), { gain: new MockParam(1) })
      this.gains.push(n)
      return n
    }
    createConvolver() { return Object.assign(new MockNode(), { buffer: null }) }
    createDynamicsCompressor() {
      return Object.assign(new MockNode(), {
        threshold: new MockParam(), knee: new MockParam(), ratio: new MockParam(),
        attack: new MockParam(), release: new MockParam(),
      })
    }
    createBiquadFilter() { return Object.assign(new MockNode(), { type: 'lowpass', frequency: new MockParam() }) }
    createStereoPanner() { return Object.assign(new MockNode(), { pan: new MockParam() }) }
    createPeriodicWave() { return {} }
    createBuffer(channels, length, sampleRate) {
      const data = Array.from({ length: channels }, () => new Float32Array(length))
      return { channels, length, sampleRate, getChannelData: i => data[i] }
    }
    createBufferSource() {
      const n = Object.assign(new MockNode(), {
        buffer: null, loop: false, playbackRate: new MockParam(1),
        starts: [],
        start(...args) { this.starts.push(args) },
      })
      this.bufferSources.push(n)
      return n
    }
    createOscillator() {
      const n = Object.assign(new MockNode(), {
        frequency: new MockParam(440), wave: null, starts: [], stops: [],
        setPeriodicWave(w) { this.wave = w },
        start(t) { this.starts.push(t) },
        stop(t) { this.stops.push(t) },
      })
      this.oscillators.push(n)
      return n
    }
    decodeAudioData() {
      return Promise.resolve(decodeSample ? { decoded: true } : null)
    }
    resume() {
      this.resumeCalls++
      if (blockNonGesture && !inGesture) {
        // Mimic Chromium autoplay block: promise stays pending without rejecting.
        return new Promise(() => {})
      }
      this.state = 'running'
      this.dispatchEvent(new Event('statechange'))
      return Promise.resolve()
    }
    suspend() {
      this.suspendCalls++
      if (deferSuspend) {
        return new Promise(resolve => {
          pendingSuspendResolve = () => {
            this.state = 'suspended'
            this.dispatchEvent(new Event('statechange'))
            resolve()
          }
        })
      }
      this.state = 'suspended'
      this.dispatchEvent(new Event('statechange'))
      return Promise.resolve()
    }
  }

  const audio = createSound(
    () => Promise.resolve(decodeSample ? new ArrayBuffer(16) : null),
    { AudioContext: MockAudioContext, window: win, document: doc, preferences: prefs },
  )

  return {
    audio, win, doc, prefs,
    get ctx() { return ctx },
    gesture(type = 'pointerdown', extra = {}) {
      inGesture = true
      try { win.dispatchEvent(Object.assign(new Event(type), extra)) }
      finally { inGesture = false }
    },
    finishSuspend() {
      const fn = pendingSuspendResolve
      pendingSuspendResolve = null
      fn?.()
    },
  }
}

test('exploration starts with audible rain, multi-octave organ chord and synthesized footsteps before the first fight', () => {
  const h = makeHarness({ decodeSample: false })
  const parish = new Parish()
  h.audio.sync(false)
  assert.ok(h.ctx)
  // Master gain ramps immediately to 0.87.
  const master = h.ctx.gains[0]
  assert.equal(master.gain.calls.at(-1)[1], 0.87)

  // First exploration frame at Engine 7 with a hero footstep (and no decoded MP3 yet).
  const oscBefore = h.ctx.oscillators.length
  const srcBefore = h.ctx.bufferSources.length
  h.audio.update(parish.duel, 1, [], parish)

  // Rain gain is clearly audible (> 0.08) on the flooded street.
  const rain = h.ctx.gains[1]
  assert.ok(rain.gain.calls.some(([kind, val]) => kind === 'target' && val >= 0.08))

  // World organ plays root + audible octave + fifth immediately on frame 1 (plus fallback boot thud).
  const createdOscs = h.ctx.oscillators.slice(oscBefore)
  const freqs = createdOscs.map(o => o.frequency.calls[0][1])
  assert.ok(freqs.some(f => f > 60 && f < 70), 'includes organ root around C2')
  assert.ok(freqs.some(f => f > 125 && f < 135), 'includes audible organ octave around C3')
  assert.ok(freqs.some(f => f > 190 && f < 205), 'includes organ fifth around G3')
  assert.ok(freqs.some(f => f > 110 && f < 120), 'includes synthesized boot step fallback before MP3 decodes')
  assert.ok(h.ctx.bufferSources.length > srcBefore, 'includes wet boot splash noise')
  h.audio.dispose()
})

test('gamepad start blocked by autoplay unlocks immediately on the next pointer or key gesture anywhere', () => {
  const h = makeHarness({ startSuspended: true, blockNonGesture: true })
  const parish = new Parish()

  // Simulated gamepad move from requestAnimationFrame (no DOM user gesture).
  h.audio.sync(false)
  assert.equal(h.ctx.state, 'suspended')
  const oscBefore = h.ctx.oscillators.length
  h.audio.update(parish.duel, 1, [], parish)
  assert.equal(h.ctx.oscillators.length, oscBefore, 'no voices while suspended')

  // Clicking/dragging canvas or tapping any key immediately unlocks even though earlier resume() stayed pending.
  h.gesture('pointerdown')
  assert.equal(h.ctx.state, 'running')

  h.audio.update(parish.duel, 1, [], parish)
  assert.ok(h.ctx.oscillators.length > oscBefore, 'organ and footsteps play immediately after gesture unlock')
  h.audio.dispose()
})

test('pre-warming on an opening screen gesture keeps audio silent until gameplay begins, then plays on gamepad start', () => {
  const h = makeHarness({ startSuspended: true, blockNonGesture: true })
  const parish = new Parish()

  // Player clicks to focus the tab on the opening screen before starting.
  h.gesture('pointerdown')
  assert.equal(h.ctx.state, 'running')
  const master = h.ctx.gains[0]
  assert.equal(master.gain.value, 0, 'remains silent on title screen before gameplay starts')

  // Player then pushes the gamepad stick (non-gesture): AudioContext is already unlocked and unmutes immediately.
  h.audio.sync(false)
  assert.equal(h.ctx.state, 'running')
  assert.equal(master.gain.calls.at(-1)[1], 0.87)
  h.audio.update(parish.duel, 0, [], parish)
  assert.ok(h.ctx.oscillators.length >= 3)
  h.audio.dispose()
})

test('in-game pause and unpause keep AudioContext warm and immediately re-enter the score without waiting a full bar', () => {
  const h = makeHarness()
  const parish = new Parish()
  h.audio.sync(false)
  h.audio.update(parish.duel, 0, [], parish)
  const master = h.ctx.gains[0]

  // Advance two beats into the 8-beat bar (where previously unpausing waited ~5+ seconds for beat 8).
  h.ctx.currentTime = 1.7
  h.audio.update(parish.duel, 0, [], parish)
  h.ctx.currentTime = 2.5
  h.audio.update(parish.duel, 0, [], parish)

  // Pause in-tab: mutes master cleanly without tearing down AudioContext via suspend().
  h.audio.sync(true)
  assert.equal(h.ctx.suspendCalls, 0)
  assert.equal(h.ctx.state, 'running')
  assert.equal(master.gain.calls.at(-1)[1], 0)

  // Stay paused for 15 seconds, then unpause.
  h.ctx.currentTime = 17.5
  const oscBeforeResume = h.ctx.oscillators.length
  h.audio.sync(false)
  assert.equal(master.gain.calls.at(-1)[1], 0.87)

  // First frame after unpause immediately re-enters the organ chord.
  h.audio.update(parish.duel, 0, [], parish)
  assert.ok(h.ctx.oscillators.length >= oscBeforeResume + 3, 'organ chord blooms immediately on first unpaused frame')
  h.audio.dispose()
})

test('unpausing during a boss duel after a long pause does not burst catch-up beats', () => {
  const h = makeHarness()
  const duel = new Duel(1, 'fiend')
  h.audio.sync(false)
  h.audio.update(duel, 0, [])

  h.audio.sync(true)
  h.ctx.currentTime = 40
  h.audio.sync(false)
  h.audio.update(duel, 0, [])
  const afterResume = h.ctx.oscillators.length

  // Advancing 0.2s should NOT trigger rapid 0.1s catch-up beats (period is 0.795s).
  h.ctx.currentTime = 40.2
  h.audio.update(duel, 0, [])
  assert.equal(h.ctx.oscillators.length, afterResume)
  h.audio.dispose()
})

test('returning from a hidden tab while suspend() is still in flight still resumes AudioContext', async () => {
  const h = makeHarness({ deferSuspend: true })
  const parish = new Parish()
  h.audio.sync(false)
  assert.equal(h.ctx.state, 'running')

  // Tab hides -> async suspend() starts (ctx.state is still 'running' while in flight).
  h.doc.hidden = true
  h.doc.dispatchEvent(new Event('visibilitychange'))
  h.audio.sync(true)
  assert.equal(h.ctx.suspendCalls, 1)
  assert.equal(h.ctx.state, 'running')

  // Tab becomes visible and user unpauses BEFORE suspend() resolves.
  h.doc.hidden = false
  h.doc.dispatchEvent(new Event('visibilitychange'))
  h.audio.sync(false)

  // Now the earlier suspend() resolves -> chained recovery must immediately call resume().
  h.finishSuspend()
  await Promise.resolve()
  await Promise.resolve()
  assert.equal(h.ctx.state, 'running')
  assert.ok(h.ctx.resumeCalls >= 1)

  const oscBefore = h.ctx.oscillators.length
  h.audio.update(parish.duel, 0, [], parish)
  assert.ok(h.ctx.oscillators.length > oscBefore)
  h.audio.dispose()
})
