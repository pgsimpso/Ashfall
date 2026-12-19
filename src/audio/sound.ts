import encounter from '../assets/encounter.mp3?url'
import type { Cue, Duel } from '../game/duel.ts'
import { actions, isRing, isSweep } from '../game/moves.ts'
import { preferences } from '../ui/preferences.ts'
import { Mix } from './mix.ts'

// C minor matches the sustained voices behind the impacts in the clip.
const chords = [[0, 7, 12, 15], [-4, 3, 8, 12], [-7, 0, 5, 8], [-5, 2, 7, 11]]
function score(m: Mix, beat: number, rage: boolean, period: number) {
  const n = beat % 4
  const chord = chords[Math.floor(beat / 4) % chords.length]
  if (!n) {
    chord.forEach((key, i) => {
      const hz = 65.406 * 2 ** (key / 12)
      m.note(hz, i ? 0.037 : 0.076, period * 6.2, 0, period, hz, true)
      m.note(hz * 2.008, 0.021, period * 5.4, 0, period * 1.1)
    })
    m.clip(5.86, 6.57, 0.31, 2 ** (chord[0] / 12), 0.09, 0.6)
  }
  if (n === 0 || n === 2 || rage) {
    m.note(88, n ? 0.087 : 0.147, 0.55, 0, 0.008, 34)
    m.rustle(144, 0.28, 0.4)
  }
  if (rage) {
    m.note(130.812 * 2 ** (chord[n] / 12), 0.037, period, period * 0.5, 0.056, undefined, true)
    m.rustle(381, 0.16, 0.2, period * 0.48)
  }
}

function cue(m: Mix, event: Cue) {
  switch (event.kind) {
    case 'action': {
      const a = event.action
      if (a === 'roll') {
        m.clip(3.21, 3.68, 0.29, 1.09, 0, 0.1)
        m.rustle(1560, 0.38, 0.51, 0.09)
        m.clip(0.216, 0.79, 0.39, 1.33, 0.342)
      } else if (a === 'heal') {
        m.bell(523, 0.028)
      } else if (a === 'burst') {
        m.note(150, 0.074, 0.42, 0, 0.275, 795)
        m.clip(6.50, 6.82, 0.63, 1, 0, 0.035)
      } else {
        const delay = Math.max(0, actions[a].contact - 0.166)
        m.clip(4.96, 5.178, 0.53, a === 'heavy' ? 0.92 : 1.06, delay, 0.026)
        m.rustle(936, 0.25, 0.27, delay)
      }
      break
    }
    case 'warning':
      m.clip(3.258, 3.68, 0.66, 1.4, 0, 0.045)
      m.rustle(460, 0.56, 0.351)
      break
    case 'impact':
      if (isSweep(event.attack)) {
        m.rustle(674, 0.49, 0.45)
      } else {
        const wave = isRing(event.attack)
        if (event.attack === 'knell') m.bell(130.8, 0.21)
        m.clip(3.683, 4.57, 0.77, wave ? 0.71 : event.attack === 'leap' ? 0.84 : 1, 0, 0.47)
        m.note(100, 0.26, 0.75, 0, 0.004, 27)
        m.rustle(245, 0.71, wave ? 1.52 : 0.61)
      }
      break
    case 'strike':
      if (event.action !== 'burst') {
        const heavy = event.action === 'heavy' || event.action === 'cleave'
        m.clip(5.176, 5.98, heavy ? 0.82 : 0.58, heavy ? 0.91 : event.action === 'return' ? 1.12 : 1.02)
        m.note(143, heavy ? 0.19 : 0.128, 0.34, 0, 0.005, 53)
        m.bell(heavy ? 297 : 466, 0.034)
      }
      break
    case 'burst':
      m.clip(6.819, 8.85, 0.73, 1, 0, 1.09)
      m.rustle(870, 0.36, 1.44)
      m.bell(392, 0.073)
      break
    case 'damage':
      m.clip(5.178, 5.72, 0.48, 0.58)
      m.note(136, 0.28, 0.45, 0, 0.003, 40)
      break
    case 'heal':
      m.bell(784, 0.053)
      m.bell(1046, 0.031, 0.15)
      break
    case 'evade': m.bell(1318, 0.039); break
    case 'stagger': m.note(75, 0.103, 0.82, 0, 0.06, 37, true); break
    case 'rage':
      m.clip(7.88, 9.2, 0.42, 0.68)
      m.note(48, 0.17, 1.92, 0, 1.4, 123, true)
      break
    case 'win':
      m.clip(7.24, 9.93, 0.5, 0.83)
      m.bell(196, 0.13, 0.46)
      m.bell(261.63, 0.1, 1)
      m.bell(392, 0.053, 1.54)
      break
    case 'lose':
      m.note(83, 0.119, 3.4, 0, 0.27, 34, true)
      m.bell(82, 0.087, 0.64)
      break
  }
}

export function sound() {
  const source = fetch(encounter).then(r => r.arrayBuffer()).catch(() => null)
  let mix: Mix | undefined
  let available = !!window.AudioContext
  let last: Duel | undefined
  let beat = 0, next = 0, intro = true

  // Browsers can require a key or tap even after connecting a gamepad.
  function enable() {
    if (preferences.muted || !available) return
    try {
      mix ??= new Mix(new AudioContext(), source)
      if (mix.ctx.state !== 'running') void mix.ctx.resume().catch(() => {})
    } catch {
      available = false
    }
  }

  function sync(paused: boolean) {
    if (paused) {
      if (mix) void mix.ctx.suspend().catch(() => {})
      return
    }
    enable()
    mix?.volume(!preferences.muted)
  }

  function update(duel: Duel, heroStep: number, fiendStep: number) {
    mix?.weather(!duel.result)
    if (!mix || preferences.muted || mix.ctx.state !== 'running') return
    const m = mix
    if (last !== duel) {
      last = duel
      beat = 0
      next = m.ctx.currentTime
    }
    if (!duel.result && m.ctx.currentTime >= next) {
      const rage = duel.fiend.phase === 2
      const period = rage ? 0.56 : 0.795
      score(m, beat++, rage, period)
      next = Math.max(next + period, m.ctx.currentTime + 0.1)
    }
    if (intro && duel.elapsed > 0.22 && (duel.elapsed > 1.4 || m.clip(1.62, 3.193, 0.86))) intro = false
    if (fiendStep) {
      const from = fiendStep > 0 ? 0.203 : 0.928
      m.clip(from, from + 0.559, 0.53, 0.91)
      m.note(71, 0.105, 0.29, 0, 0.043, 42)
    }
    if (heroStep) {
      m.clip(0.935, 1.418, 0.33, heroStep > 0 ? 1.45 : 1.59)
      m.rustle(1760, 0.17, 0.24, 0.029)
    }
    for (const event of duel.events) cue(m, event)
  }
  return { sync, update }
}
