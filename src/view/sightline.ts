import { Box3, Ray, Vector3, type PerspectiveCamera } from 'three'
import type { Opponent } from '../game/duel.ts'
import { elevation, entryPier, floorAt, lanterns, veilPier, type GateState } from '../game/layout.ts'
import { angleDelta, bearing, clamp, lerp, ramp, type Point } from '../game/math.ts'
import { descent } from '../game/stairs.ts'

// Coarse solids in parish coordinates, split at every walkable opening. Query
// these rather than raycasting thousands of individual bricks every frame.
function solid(x1: number, x2: number, z1: number, z2: number, bottom = -16, top = 20) {
  return new Box3(new Vector3(x1, bottom, z1), new Vector3(x2, top, z2))
}

const walls = [
  ...lanterns.map(({ x, y, z }) => solid(x - .47, x + .47, z - .47, z + .47, y, y + 1.8)),
  solid(-6.6, -3.7, 23.25, 31.95, -3, .1), // engine
  solid(-10.7, 10.7, 40.42, 40.64, -3, -1.48),
  solid(-10.75, -10.53, 14, 40.6, -3, -1.48),
  solid(10.53, 10.75, 24.5, 40.6, -3, -1.48),
  solid(10.6, 30.6, 24.39, 24.61, -3, -1.48),
  solid(30.4, 30.62, 12.86, 24.5, -3, -1.48),
  solid(11, 22.2, 12.35, 12.69, -3, -1.48),
  solid(28, 30.6, 12.35, 12.69, -3, -1.48),
  solid(-15, -2.36, -.36, .38), solid(2.36, 15, -.36, .38),
  solid(-2.42, 2.42, -.4, .4, 4.6),
  solid(-15, 15, -37, -.05, -16, -.03), solid(-15, 15, -37, -36.45),
  solid(-15.46, -14.54, -37, -6.38), solid(-15.46, -14.54, -2.61, 0),
  solid(13.08, 15.37, -37.9, 0),
  solid(-15.45, -14.55, -6.4, -2.6, 3.4),
  solid(-15, -2.96, -8.61, -7.82), solid(2.96, 15, -8.61, -7.82),
  solid(-14.1, -6.8, 0, 3.17), solid(6.8, 14.1, 0, 3.17),
  solid(-4.55, 4.55, -36.5, -33.7, 0, 2.65), // altar
  solid(-11.6, -10.4, -2.1, -.75, 0, 2.8),
  solid(-24.57, -24.33, -44.9, -1.1, 0, 1.5), // cloister fence
  solid(-24.5, -2.3, -44.92, -44.72, 0, 1.5),
  solid(-15.26, -15.04, -39.28, -36.5, 0, 1.2),
  solid(-24.5, -15.1, -1.3, -1, 0, 1.5),
  solid(-10.86, -5, 0, 13.5, -6, .1), solid(5, 10.86, 0, 13.5, -6, .1),
  // Intake, arched entrance and the stairwell cheeks.
  solid(14, 22.36, -3, 12.63, -16, -1.2), solid(27.64, 58, -3, 12.63, -16, -1.2),
  solid(15.1, 15.52, -39.38, -38.16, -9, -6.65), // sluice wheel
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
  solid(14.25, 15.15, -44.83, -39.17, -4.78), // gate header
  ...[-1, 1].flatMap(s => [
    solid(5.6 * s - .64, 5.6 * s + .64, 1.12, 2.46, 0, 2.8),
    solid(7.56 * s - .64, 7.56 * s + .64, -35.3, -34, 0, 2.8),
    solid(veilPier.x * s - .82, veilPier.x * s + .82, veilPier.z - .82, veilPier.z + .82, 0, 5.9),
    solid(entryPier.x * s - .73, entryPier.x * s + .73, entryPier.z - .73, entryPier.z + .73, 0, 4.7),
    ...[-10, -16, -22, -28, -34].map(z => solid(10.88 * s - .79, 10.88 * s + .79, z - .84, z + .84)),
    solid(10.1 * s - .44, 10.1 * s + .44, -33, -11, 0, 1.64),
    ...[-1, 1].map(f => solid(2.27 * s - .42, 2.27 * s + .42, -42 + 2.82 * f - .42, -42 + 2.82 * f + .42)),
    solid(14.26, 15.1, -42 + 2.57 * s - .42, -42 + 2.57 * s + .42),
  ]),
  ...[16.1, 34.35].flatMap(x => [-15.9, -31.17, -51.9].map(z => solid(x - 1, x + 1, z - 1, z + 1))),
]
const doors = solid(-2.42, 2.42, -.22, .22)
const grate = solid(14.49, 14.92, -44.31, -39.69)
const veil = solid(-3, 3, -8.72, -7.71)

export class Sightline {
  private readonly ray = new Ray()
  private readonly lens = new Vector3()
  private readonly hit = new Vector3()
  private readonly forward = new Vector3()
  private pull?: number
  private uphill?: number
  private pitchLimit?: number
  private lift?: number
  private lockBlend = 0

  adjust(camera: PerspectiveCamera, hero: Point, y: number, gates: GateState, dt: number, locked?: Opponent) {
    const eye = camera.position
    // Slide the shoulder inward before it grazes a stair wall. The stair
    // surface runs to the rail, beyond the playable inset used by floorAt.
    const { x, z1, z2, width } = descent
    const approach = ramp(width / 2 + .6, width / 2 - .5, Math.abs(hero.x - x))
      * ramp(z1 - 3, z1, eye.z) * ramp(z2 + 4, z2 + 1.5, eye.z)
    const margin = width / 2 - .75
    const shiftX = clamp(eye.x, x - margin, x + margin) - eye.x
    const slide = clamp(shiftX, -.94, .94) * approach * ramp(1.6, 3.6, Math.abs(eye.z - hero.z))
    const damp = 1 - Math.exp(-dt * 16)
    this.lockBlend = locked ? lerp(this.lockBlend, 1, damp) : 0
    if (slide) {
      const before = bearing(eye, hero)
      eye.x += slide
      // On narrow screens, follow part of the change in bearing to keep
      // the helmet in frame without pushing the opponent to the far edge.
      camera.rotation.y += angleDelta(bearing(eye, hero), before) * .72 * this.lockBlend * ramp(.9, .54, camera.aspect)
    }
    const floor = approach > 0 && eye.z >= z1 && eye.z <= z2 ? elevation('descent', eye.z, gates) : floorAt(eye, gates)
    // Ease terrain corrections, never look input. Limit lag on the uphill
    // side so an orbit cannot put the lens underneath the next tread.
    const supported = floor !== undefined && Math.abs(floor - y) < 2.56
    const uphill = supported ? Math.max(0, floor - y) : 0
    this.uphill = Math.max(uphill - .3, lerp(this.uphill ?? uphill, uphill, damp))
    const rise = this.uphill + .52 - eye.y
    if (rise > 0) {
      eye.y += rise
      camera.rotation.x -= Math.atan2(rise, 4.57)
    }
    const { ray, lens, hit, forward } = this
    lens.copy(eye).y += y
    ray.origin.set(hero.x, y + 1.4, hero.z)
    const distance = lens.distanceTo(ray.origin)
    ray.direction.subVectors(lens, ray.origin).normalize()
    let free = distance
    // The walkable boundary follows the guardrails. Probe for a crossing
    // below rail height, including on the curved rim and the moving lift.
    if (!supported) {
      let lo = 0, hi = distance
      for (let i = 0; i < 7; i++) {
        const mid = (lo + hi) * .5
        const under = floorAt(ray.at(mid, hit), gates)
        if (under !== undefined && Math.abs(under - y) < 2.56) lo = mid
        else hi = mid
      }
      const crossing = lerp(.75, eye.y, lo / distance)
      free = lerp(lo, distance, ramp(1.1, 1.54, crossing))
    }
    const test = (shape: Box3) => {
      if (ray.intersectBox(shape, hit)) free = Math.min(free, hit.distanceTo(ray.origin) - .3)
    }
    for (const volume of walls) test(volume)
    // Open leaves hide individually in basilica.ts when crossing the view.
    if (!gates.doors) test(doors)
    if (!gates.sluice) test(grate)
    if (!gates.veil) test(veil)
    // Clip immediately, ease into the closer angle without snapping past
    // pillars, then release more gradually once the view is clear.
    // Reserve headroom for a tall boss when backed up against masonry.
    const minimum = locked === 'bell' ? 4.7 : locked === 'fiend' ? 4.1 : 3.1
    const shift = Math.max(0, distance - Math.max(free, minimum))
    const old = this.pull ?? shift
    // A switch from a small foe to a tall one must release the existing
    // pull smoothly even though its target distance has increased.
    this.pull = clamp(lerp(old, shift, 1 - Math.exp(-dt * (shift > old ? 14 : 9))), 0, Math.max(0, distance - 3.1))
    eye.addScaledVector(ray.direction, -this.pull)
    // Preserve the lower body while looking uphill with the lens pulled in.
    const yaw = camera.rotation.y
    const ahead = (eye.x - hero.x) * Math.sin(yaw) + (eye.z - hero.z) * Math.cos(yaw)
    const lookUp = Math.atan2(.55 - eye.y, ahead)
    const limit = lerp(.24, camera.fov * Math.PI / 360 - .03, ramp(.26, 1.25, free))
    this.pitchLimit = lerp(this.pitchLimit ?? limit, limit, damp)
    camera.rotation.x = Math.min(camera.rotation.x, this.pitchLimit + lookUp)
    camera.getWorldDirection(forward)
    const depth = Math.max(0, -forward.dot(ray.direction))
    // A steep downward view brings the helmet closer. A low orbit brings
    // the boots closer, measured from the ray origin at chest height.
    const clearance = Math.max(.22, -forward.y * .52, .24 + forward.y * 1.4)
    camera.near = Math.max(.065, (distance - this.pull) * depth - Math.max(clearance, free * depth))
    // An obstruction can push the bottom of the near plane through the
    // paving. Slide along camera-up so the plane still clears the obstruction
    // and the player's look direction and depth remain unchanged.
    const vertical = Math.cos(camera.rotation.x)
    const drop = Math.tan(camera.fov * Math.PI / 360) * vertical - forward.y
    const lift = Math.max(0, camera.near * drop + .02 - eye.y)
    const previous = this.lift ?? lift
    this.lift = Math.min(previous + 6 * dt, lerp(previous, lift, damp))
    camera.translateY(this.lift / vertical)
    // While the lens eases up, keep the near edge just above the slab.
    if (drop > 0) camera.near = Math.min(camera.near, (eye.y - .01) / drop)
    camera.updateProjectionMatrix()
  }
}
