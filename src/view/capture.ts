import { lerp } from '../game/math.ts'
import data from './captureData.json' with { type: 'json' }
import type { XYZ } from '../art/model.ts'

export interface Capture {
  height: number
  sway: number
  yaw: number
  bank: number
  spin: number
  torso: XYZ
  head: XYZ
  left: XYZ
  elbowL: XYZ
  kneeL: XYZ
  footL: XYZ
  pitchL: number
  right: XYZ
  elbowR: XYZ
  kneeR: XYZ
  footR: XYZ
  pitchR: number
}

// Source frame at 120 Hz. Positions are relative to the pelvis in metres,
// with -Z forward. For the roll, spin is extracted from all local targets.
function track(name: keyof typeof data, frame: number) {
  const { frames, start, step } = data[name]
  const at = Math.max(0, Math.min((frame - start) / step, frames.length - 1))
  const i = Math.floor(at)
  const a = frames[i], b = frames[i + 1] ?? a
  return (n: number) => (a[n] + (b[n] - a[n]) * (at - i)) * .001
}

export function take(name: keyof typeof data, frame: number): Capture {
  return decode(track(name, frame))
}

// Align both right heel strikes regardless of cadence. The small left/right
// differences between steps are present in the original performances.
export function strideSample(phase: number, run: number) {
  const cycle = (phase / (2 * Math.PI)) % 1
  function sample(name: 'walk' | 'run') {
    const { start, step, frames } = data[name]
    return track(name, start + cycle * step * (frames.length - 1))
  }
  if (run <= 0) return decode(sample('walk'))
  if (run >= 1) return decode(sample('run'))
  const walk = sample('walk'), jog = sample('run')
  return decode(n => lerp(walk(n), jog(n), run))
}

function decode(value: (n: number) => number): Capture {
  const xyz = (n: number): XYZ => [value(n), value(n + 1), value(n + 2)]
  return {
    height: value(0), sway: value(1), yaw: value(2), bank: value(3), spin: value(4),
    torso: xyz(5), head: xyz(8),
    left: xyz(11), elbowL: xyz(14), kneeL: xyz(17), footL: xyz(20), pitchL: value(23),
    right: xyz(24), elbowR: xyz(27), kneeR: xyz(30), footR: xyz(33), pitchR: value(36),
  }
}
