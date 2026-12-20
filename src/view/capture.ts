import { clamp, lerp } from '../game/math.ts'
import data from './captureData.json' with { type: 'json' }

type N = number; type K = keyof typeof data
const C: Partial<Record<K, Int16Array>> = {}

function tr(n: K, f: N, c?: N) {
  const { frames: g, start: q, step: t } = data[n], m = g.length - 1
  let b = C[n]
  if (!b) {
    const o = b = C[n] = new Int16Array(g.length * 37)
    let s = '', p = 0, i = 0, k = 0, v = 0,
      r = () => (k = s.charCodeAt(p++) - 32) > 60 ? k - 2 : k > 2 ? k - 1 : k,
      w = (d: N) => { if (n !== 'roll' && i % 37 === 4) i++; o[i] = (i > 73 ? 2 * o[i - 37] - o[i - 74] : i > 36 ? o[i - 37] : 0) + d; i++ }
    for (s of g) for (p = 0; p < s.length;)
      (v = r()) < 49 ? (w((v / 7 | 0) - 3), w(v % 7 - 3)) : w(v < 88 ? v - 68 : (v < 92 ? (v - 88) * 93 - 186 : r() * 93 - 4324) + r())
  }
  const at = clamp(((c == null ? f : q + c * t * m) - q) / t, 0, m), i = at | 0, a = i * 37, e = i < m ? a + 37 : a
  return (k: N) => lerp(b[a + k], b[e + k], at - i) * .001
}

const to = (v: (n: N) => N, x = (n: N): [N, N, N] => [v(n), v(n + 1), v(n + 2)]) => ({
  height: v(0), sway: v(1), yaw: v(2), bank: v(3), spin: v(4), torso: x(5), head: x(8),
  left: x(11), elbowL: x(14), kneeL: x(17), footL: x(20), pitchL: v(23),
  right: x(24), elbowR: x(27), kneeR: x(30), footR: x(33), pitchR: v(36),
})

export const take = (n: K, f: N) => to(tr(n, f))
export function strideSample(p: N, u: N) {
  const c = (p / (2 * Math.PI)) % 1, w = tr(u < 1 ? 'walk' : 'run', 0, c), r = u > 0 && u < 1 ? tr('run', 0, c) : w
  return to(r === w ? w : k => lerp(w(k), r(k), u))
}
