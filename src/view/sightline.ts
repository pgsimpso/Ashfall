import { Box3, Ray, Vector3, type PerspectiveCamera } from 'three'
import type { Opponent } from '../game/duel.ts'
import { floorAt, type GateState } from '../game/layout.ts'
import { clamp, lerp, type Point } from '../game/math.ts'

// Coarse solids in parish coordinates, split at every walkable opening. Query
// these rather than raycasting thousands of individual bricks every frame.
function solid(x1: number, x2: number, z1: number, z2: number, bottom = -16, top = 20) {
  return new Box3(new Vector3(x1, bottom, z1), new Vector3(x2, top, z2))
}

const walls = [
  solid(-6.6, -3.7, 23.25, 31.95, -3, .1), // engine
  solid(-10.7, 10.7, 40.42, 40.64, -3, -1.48),
  solid(-10.75, -10.53, 14, 40.6, -3, -1.48),
  solid(10.53, 10.75, 24.5, 40.6, -3, -1.48),
  solid(10.6, 30.6, 24.39, 24.61, -3, -1.48),
  solid(30.4, 30.62, 12.86, 24.5, -3, -1.48),
  solid(11, 22.2, 12.89, 13.11, -3, -1.48),
  solid(-15, -2.36, -.36, .38), solid(2.36, 15, -.36, .38),
  solid(-2.42, 2.42, -.4, .4, 4.6),
  solid(-15, 15, -37, -.05, -16, -.03), solid(-15, 15, -37, -36.45),
  solid(-15.32, -14.63, -37, -6.38), solid(-15.32, -14.63, -2.61, 0),
  solid(14.62, 15.37, -37.9, 0),
  solid(-15.45, -14.55, -6.4, -2.6, 3.4),
  solid(-15, -2.96, -8.61, -7.82), solid(2.96, 15, -8.61, -7.82),
  solid(-9.85, -6.86, -1.14, 2.69), solid(6.86, 9.85, -1.14, 2.69),
  solid(-10.86, -5, 0, 13.5, -6, .1), solid(5, 10.86, 0, 13.5, -6, .1),
  // Intake, arched entrance and the stairwell cheeks.
  solid(14, 22.27, -3, 13, -16, -1.64), solid(27.73, 58, -3, 13, -16, -1.64),
  solid(14, 22.24, -3.56, -1.5), solid(27.76, 58, -3.56, -1.5),
  solid(21, 29, -3.1, -.8, -4.52, 12),
  solid(14.5, 56, -58, -56.24),
  solid(14.45, 15.2, -58, -45.55),
  // Moving hoist and the lower return passage.
  solid(-18, -2.28, -46, -38, -16, .25),
  solid(-3.46, 15.35, -38.51, -36.92, -16, 1),
  solid(-3.46, 15.35, -47, -45.49, -16, 1),
  solid(2.44, 15.32, -46, -38, -1.74, .04),
  solid(2.43, 3.21, -46, -38, -4, 1.26),
  solid(14.26, 15.1, -44.38, -39.62, -5.8),
  ...[-1, 1].flatMap(s => [
    solid(3.18 * s - .58, 3.18 * s + .58, -.29, .89, 0, 4.7),
    ...[-10, -16, -22, -28, -34].map(z => solid(10.88 * s - .79, 10.88 * s + .79, z - .84, z + .84)),
    solid(10.1 * s - .44, 10.1 * s + .44, -33, -11, 0, 1.24),
    ...[-1, 1].map(f => solid(2.27 * s - .42, 2.27 * s + .42, -42 + 2.69 * f - .42, -42 + 2.69 * f + .42)),
    solid(14.26, 15.1, -42 + 2.38 * s - .42, -42 + 2.38 * s + .42),
  ]),
  ...[16.1, 34.35].flatMap(x => [-15.9, -31.17, -51.9].map(z => solid(x - 1, x + 1, z - 1, z + 1))),
]
const doors = solid(-2.42, 2.42, -.22, .22)
const leaves = [-1, 1].map(s => solid(2.42 * s - .21, 2.42 * s + .21, 0, 2.43, 0, 4.7))
const grate = solid(14.49, 14.92, -44.31, -39.69)
const veil = solid(-3, 3, -8.72, -7.71)

export class Sightline {
  private readonly ray = new Ray()
  private readonly lens = new Vector3()
  private readonly hit = new Vector3()
  private readonly forward = new Vector3()
  private pull = 0

  adjust(camera: PerspectiveCamera, hero: Point, y: number, gates: GateState, dt: number, locked?: Opponent) {
    const eye = camera.position
    // Keep a low orbit just above uphill steps. Preserve the look-at point.
    const floor = floorAt(eye, gates)
    if (floor !== undefined && Math.abs(floor - y) < 2.56) {
      const rise = Math.max(0, floor + .52 - y - eye.y)
      if (rise > 0) {
        eye.y += rise
        camera.rotation.x -= Math.atan2(rise, 4.57)
      }
    }
    const { ray, lens, hit, forward } = this
    camera.getWorldDirection(forward)
    lens.copy(eye).y += y
    ray.origin.set(hero.x, y + 1.4, hero.z)
    const distance = lens.distanceTo(ray.origin)
    ray.direction.subVectors(lens, ray.origin).normalize()
    let free = distance
    const test = (shape: Box3) => {
      if (ray.intersectBox(shape, hit)) free = Math.min(free, hit.distanceTo(ray.origin) - .3)
    }
    for (const volume of walls) test(volume)
    if (gates.doors) leaves.forEach(test)
    else test(doors)
    if (!gates.sluice) test(grate)
    if (!gates.veil) test(veil)
    // Pull in immediately and ease back out once clear. In a tight corner,
    // clip the last bit of wall instead of pushing the lens into the player.
    // Reserve headroom for a tall boss when backed up against masonry.
    const minimum = locked === 'bell' ? 4.7 : locked === 'fiend' ? 4.1 : 3.1
    const shift = Math.max(0, distance - Math.max(free, minimum))
    this.pull = clamp(Math.max(shift, lerp(this.pull, shift, 1 - Math.exp(-dt * 9))), 0, Math.max(0, distance - minimum))
    eye.addScaledVector(ray.direction, -this.pull)
    const depth = Math.max(0, -forward.dot(ray.direction))
    // A steep downward view puts the helmet closer to the clipping plane.
    const clearance = Math.max(.22, -forward.y * .52)
    camera.near = Math.max(.065, (distance - this.pull) * depth - Math.max(clearance, free * depth))
    camera.updateProjectionMatrix()
  }
}
