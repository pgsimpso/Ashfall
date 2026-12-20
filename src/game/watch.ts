import type { Foe } from './duel.ts'
import { angleDelta, bearing, type Point } from './math.ts'

type Guard = 'watch' | 'choir'
const approach = 2.65

export function watchStats(kind: Guard) {
  return { hp: kind === 'watch' ? 235 : 220, speed: approach, clearance: .91, regular: true }
}

// A free polearm can intercept a frontal lantern blast. Baiting a strike
// or getting behind the guard leaves the lantern at full power.
export function watchBlocks(f: Foe, hero: Point) {
  return !f.attack && !f.stun && Math.abs(angleDelta(f.yaw, bearing(f, hero))) < 1.18
}

// Both weapons punish backing away. Closing on the diver denies his long
// charge, while the cantor can start a chained cut even at close range.
export function watchAttack(f: Foe, dist: number, kind: Guard) {
  if (kind === 'watch') {
    if (dist > 3.28) return 'harpoon'
    return f.sequence % 2 ? 'jab' : 'sweep'
  }
  if (dist > 3.48 || f.sequence % 3 === 0) return 'hook'
  return f.sequence % 3 === 1 ? 'jab' : 'sweep'
}

// Directions are relative to the target. Step off the line between blows.
// The diver gives ground to set up a charge. The cantor circles in reach.
export function watchSpacing(f: Foe, dist: number, kind: Guard) {
  if (!f.sequence || f.cooldown <= 0) {
    return { direction: 0, speed: dist > 2.25 ? approach : 0 }
  }
  const side = f.sequence % 2 ? 1 : -1
  if (kind === 'watch' && f.sequence % 3 === 0 && dist < 3.66) return { direction: -2.77, speed: 3.47 }
  if (dist >= 3.48) return { direction: 0, speed: kind === 'choir' ? approach : 0 }
  const angle = dist < 2.19 ? 2.26 : dist > 2.67 ? 1.08 : 1.57
  return { direction: side * angle, speed: kind === 'choir' ? 1.96 : 1.47 }
}
