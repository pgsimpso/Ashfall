type N = number
export type Point = { x: N; z: N }
export const clamp = (v: N, min = 0, max = 1) => Math.max(min, Math.min(max, v)),
  lerp = (a: N, b: N, t: N) => a + (b - a) * t,
  smooth = (t: N) => t * t * (3 - 2 * t),
  ramp = (a: N, b: N, t: N) => smooth(clamp((t - a) / (b - a))),
  distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.z - a.z),
  bearing = (a: Point, b: Point) => Math.atan2(b.x - a.x, a.z - b.z),
  angleDelta = (a: N, b: N) => Math.atan2(Math.sin(b - a), Math.cos(b - a)),
  offset = (p: Point, yaw: N, len: N) => ({ x: p.x + Math.sin(yaw) * len, z: p.z - Math.cos(yaw) * len }),
  randomSource = (s: N) => () => (s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 0x100000000
