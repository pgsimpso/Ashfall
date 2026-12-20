import encounter from '../assets/encounter.mp3?url'
import type { Cue, Duel, Opponent } from '../game/duel.ts'
import { bearing, distance, ramp, type Point } from '../game/math.ts'
import type { Parish, Signal } from '../game/parish.ts'
import { actions, isRing, isSweep } from '../game/moves.ts'
import { preferences } from '../ui/preferences.ts'
import { Mix } from './mix.ts'

// C minor matches the sustained voices behind the impacts in the clip.
const chords = [[0, 7, 12, 15], [-4, 3, 8, 12], [-7, 0, 5, 8], [-5, 2, 7, 11]]
function score(m: Mix, beat: number, duel: Duel, period: number) {
  if (duel.inWorld) {
    // Stay on the same quiet organ line through pursuit and target changes.
    if (beat % 8 === 0) {
      const root = 65.406 * 2 ** (chords[(beat / 8) % chords.length][0] / 12)
      m.note(root, 0.06, 7.7, 0, 1.4, root, true)
      m.note(root * 3, 0.019, 6.3, 0.7, 1.7)
    }
    return
  }
  const rage = duel.fiend.phase === 2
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

function parishCue(m: Mix, signal: Signal) {
  switch (signal) {
    case 'denied':
      m.rustle(520, 0.6, 0.18)
      m.note(118, 0.16, 0.28, 0, 0.003, 53, true)
      m.note(104, 0.08, 0.23, 0.12, 0.003, 48, true)
      break
    case 'door':
      m.rustle(740, 0.47, 1.23)
      m.note(94, 0.096, 1.27, 0, 0.28, 51, true)
      m.note(184, 0.039, 0.59, 0.26, 0.17, 283, true)
      m.note(81, 0.16, 0.5, 1.06, 0.008, 38)
      break
    case 'gate':
    case 'lift': {
      // Wheel ratchet, then the slower winding drum and passing chain links.
      const lift = signal === 'lift'
      m.note(lift ? 57 : 81, 0.087, lift ? 4.08 : 0.91, 0, lift ? 0.63 : 0.15, lift ? 73 : 44, true)
      m.rustle(370, 0.45, lift ? 1.8 : 0.89)
      for (let i = 0; i < (lift ? 17 : 7); i++) {
        const delay = i * (lift ? 0.22 : 0.107)
        m.rustle(1730, 0.17, 0.11, delay)
        m.note(i % 2 ? 436 : 361, 0.036, 0.13, delay, 0.003, 307, true)
      }
      break
    }
    case 'arrival':
      m.rustle(283, 0.57, 0.56)
      m.note(96, 0.22, 0.54, 0, 0.004, 34)
      m.bell(392, 0.056, 0.15)
      break
    case 'clue':
      m.rustle(2860, 0.14, 0.48, 0.12)
      m.bell(784, 0.046, 0.41)
      m.bell(1175, 0.031, 0.56)
      break
    case 'rest':
      m.rustle(1930, 0.18, 1.3)
      m.bell(261.63, 0.072, 0.27)
      m.bell(392, 0.052, 0.55)
      break
    case 'veil':
      m.rustle(590, 0.36, 1.74)
      m.bell(65.4, 0.14, 0.23)
      break
    case 'victory':
      m.bell(65.4, 0.087, 0.46)
      break
  }
}

function direction(duel: Duel, source: Point) {
  const facing = duel.locked ? bearing(duel.hero, duel.fiend) : duel.viewYaw
  return bearing(duel.hero, source) - facing
}

function footstep(m: Mix, kind: Opponent, step: number, gain: number, pan: number) {
  if (kind === 'hound') {
    // Paired paw strikes and a light tap from the claws.
    m.rustle(850, 0.25 * gain, 0.19, 0, pan)
    m.rustle(1890, 0.15 * gain, 0.11, 0.069, pan)
    m.note(step > 0 ? 1250 : 1392, 0.014 * gain, 0.096, 0.07, 0.006, undefined, false, pan)
  } else if (kind !== 'roam') {
    const guard = kind === 'watch' || kind === 'choir'
    const from = step > 0 ? 0.203 : 0.928
    m.clip(from, from + 0.559, (guard ? 0.32 : 0.53) * gain, guard ? 1.24 : kind === 'bell' ? 0.72 : 0.91, 0, 0.23, pan)
    m.note(guard ? 105 : 71, (guard ? 0.063 : 0.105) * gain, 0.29, 0, 0.043, 42, false, pan)
    if (kind === 'bell') m.note(327, 0.031 * gain, 0.69, 0.059, 0.009, 327, true, pan)
  }
}

function cue(m: Mix, event: Cue, duel: Duel) {
  const kind = event.foe?.kind ?? duel.kind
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
    case 'warning': {
      const angle = direction(duel, event.at)
      const pan = 0.85 * Math.sin(angle)
      if (kind === 'hound') {
        m.note(68, 0.12, 0.34, 0, 0.026, event.attack === 'pounce' ? 178 : 113, true, pan)
        m.note(73, 0.076, 0.33, 0, 0.019, 121, true, pan)
        m.rustle(event.attack === 'tail' ? 1890 : 807, 0.48, 0.31, 0, pan)
        // A double glass click also warns mono listeners about flanking attacks.
        if (Math.cos(angle) < 0.45) {
          m.note(1408, 0.055, 0.122)
          m.note(1876, 0.039, 0.137, 0.071)
        }
      } else if (event.attack === 'harpoon') {
        m.rustle(3890, 0.31, 0.39, 0, pan)
        m.note(116, 0.078, 0.27, 0, 0.021, 352, true, pan)
      } else if (event.attack === 'hook') {
        m.rustle(2210, 0.31, 0.36, 0, pan)
        m.note(535, 0.061, 0.29, 0, 0.033, 834, true, pan)
        m.bell(466, 0.047, 0.07)
      } else if (kind === 'watch' || kind === 'choir') {
        m.rustle(1590, 0.42, 0.32, 0, pan)
        if (kind === 'choir') m.bell(311, 0.078)
        else m.note(548, 0.071, 0.26, 0, 0.023, 206, true, pan)
      } else {
        m.clip(3.258, 3.68, 0.66, 1.4, 0, 0.045)
        m.rustle(460, 0.56, 0.351, 0, pan)
        if (kind === 'bell') m.rustle(3100, 0.27, 0.28, 0.081)
      }
      break
    }
    case 'impact':
      if (kind === 'hound') {
        m.rustle(event.attack === 'tail' ? 1160 : 520, 0.54, 0.37)
        m.note(176, 0.16, 0.21, 0, 0.003, 46, true)
        m.note(1610, 0.037, 0.21, 0.029)
        m.note(2381, 0.026, 0.17, 0.063)
      } else if (event.attack === 'harpoon') {
        m.rustle(831, 0.55, 0.37)
        m.note(162, 0.14, 0.32, 0, 0.004, 51, true)
        m.note(488, 0.048, 0.31, 0.045)
      } else if (event.attack === 'hook') {
        m.rustle(1160, 0.49, 0.49)
        m.note(697, 0.059, 0.42, 0, 0.006, 211, true)
      } else if (event.attack === 'jab') {
        m.rustle(980, 0.48, 0.21)
        m.note(672, 0.052, 0.23, 0, 0.003, 420, true)
      } else if (isSweep(event.attack)) {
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
    case 'down':
      if (kind === 'hound') {
        m.note(208, 0.081, 0.51, 0.05, 0.012, 61, true)
        m.rustle(2830, 0.22, 0.41, 0.16)
        m.note(1210, 0.039, 0.35, 0.19)
        m.note(985, 0.031, 0.39, 0.23)
      } else if (kind === 'fiend') {
        m.note(110, 0.127, 1.14, 0.07, 0.04, 36, true)
        m.rustle(418, 0.56, 0.83, 0.42)
      } else {
        m.rustle(470, 0.41, 0.61, 0.35)
        m.note(kind === 'choir' ? 311 : 196, 0.048, 0.72, 0.39, 0.008, 153, true)
      }
      break
    case 'stagger': m.note(75, 0.103, 0.82, 0, 0.06, 37, true); break
    case 'rage':
      if (!duel.inWorld) m.clip(7.88, 9.2, 0.42, 0.68)
      m.note(48, 0.17, 1.92, 0, 1.4, 123, true)
      break
    case 'win':
      m.clip(7.24, 9.93, 0.5, 0.83)
      m.bell(196, 0.13, 0.46)
      m.bell(261.63, 0.1, 1)
      m.bell(392, 0.053, 1.54)
      break
  }
}

function extinguish(m: Mix) {
  // One failing pulse, then a low iron toll as the title emerges.
  m.note(118, 0.19, 0.41, 0, 0.009, 37, true)
  m.rustle(1170, 0.24, 0.63)
  m.note(93, 0.23, 0.84, 0.72, 0.016, 32)
  m.rustle(331, 0.49, 1.21, 0.72)
  m.note(49, 0.172, 3.67, 0.73, 0.083, 43, true)
  m.note(98.7, 0.094, 3.29, 0.75, 0.23, 86.4)
  m.note(146, 0.081, 2.52, 0.79, 0.69, 136, true)
}

export function sound() {
  const source = fetch(encounter).then(r => r.arrayBuffer()).catch(() => null)
  let mix: Mix | undefined
  let available = !!window.AudioContext
  let last: Duel | undefined
  let beat = 0, next = 0, intro = true
  let defeated = false
  const sounded = new Set<Cue['kind']>()
  const levels: number[] = []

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

  function update(duel: Duel, heroStep: number, steps: readonly number[], parish?: Parish) {
    mix?.weather(!duel.result && (!parish || (parish.height >= -3 && parish.area !== 'porch' && parish.area !== 'nave')))
    if (!mix || preferences.muted || mix.ctx.state !== 'running') return
    const m = mix
    const dead = duel.result === 'lose'
    if (dead !== defeated) {
      defeated = dead
      m.fade()
      if (dead) extinguish(m)
    }
    if (dead) return
    if (last !== duel) {
      last = duel
      beat = 0
      next = m.ctx.currentTime
    }
    if (!duel.result && m.ctx.currentTime >= next) {
      const period = !duel.inWorld && duel.fiend.phase === 2 ? 0.56 : 0.795
      score(m, beat++, duel, period)
      next = Math.max(next + period, m.ctx.currentTime + 0.1)
    }
    if (!duel.inWorld && intro && duel.elapsed > 0.22 && (duel.elapsed > 1.4 || m.clip(1.62, 3.193, 0.86))) intro = false
    // Keep the whole pack within one footfall's volume when paws land together.
    let total = 0
    for (let i = 0; i < steps.length; i++) {
      const foe = duel.foes[i]
      if (!steps[i] || !duel.targetable(foe)) { levels[i] = 0; continue }
      levels[i] = duel.inWorld ? 1 - ramp(2, 12, distance(duel.hero, foe)) : 1
      total += levels[i]
    }
    for (let i = 0; i < steps.length; i++) {
      if (levels[i] < 0.02) continue
      const foe = duel.foes[i]
      footstep(m, foe.kind, steps[i], levels[i] / Math.max(1, total), 0.75 * Math.sin(direction(duel, foe)))
    }
    if (heroStep) {
      m.clip(0.935, 1.418, 0.33, heroStep > 0 ? 1.45 : 1.59)
      m.rustle(1760, 0.17, 0.24, 0.029)
    }
    // A single swing or burst can strike, stagger or drop the entire pack.
    sounded.clear()
    for (const event of duel.events) {
      if (event.kind === 'strike' || event.kind === 'stagger' || event.kind === 'down' || event.kind === 'burst') {
        if (sounded.has(event.kind)) continue
        sounded.add(event.kind)
      }
      cue(m, event, duel)
    }
    if (parish) for (const signal of parish.signals) parishCue(m, signal)
  }
  return { sync, update }
}
