export interface Point {
  x: number
  z: number
}

export const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, value))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (t: number) => t * t * (3 - 2 * t)
export const ramp = (start: number, end: number, t: number) => smooth(clamp((t - start) / (end - start)))
export const distance = (from: Point, to: Point) => Math.hypot(to.x - from.x, to.z - from.z)
export const bearing = (from: Point, to: Point) => Math.atan2(to.x - from.x, from.z - to.z)
export const angleDelta = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))

export function offset(p: Point, yaw: number, length: number): Point {
  return { x: p.x + Math.sin(yaw) * length, z: p.z - Math.cos(yaw) * length }
}

// Deterministic variation for masonry, cloth, sparks and other visual details.
export function randomSource(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 0x100000000
  }
}
