import { Euler, Quaternion, Vector3 } from 'three'
import type { Foe } from '../game/duel.ts'
import { clamp, lerp, ramp } from '../game/math.ts'
import { descent, steps } from '../game/stairs.ts'
import type { Actor } from './enemies.ts'

type Body = Actor['model']

// The polearm and mace extend along the glove's local +Y axis. Adjust only
// the wrist when a low follow-through would bury the weapon uphill.
function clearWeapon(model: Body, grade: (z: number) => number, ground: number, radius: number) {
  const hand = model.right.end
  const origin = hand.getWorldPosition(new Vector3())
  const tip = model.weapon.tip.getWorldPosition(new Vector3())
  const floor = grade(tip.z) - ground + radius
  if (tip.y >= floor) return
  const length = tip.distanceTo(origin)
  const angle = (y: number) => Math.asin(clamp((y - origin.y) / length, -1, 1))
  const up = new Vector3(0, 1, 0).applyQuaternion(hand.getWorldQuaternion(new Quaternion()).invert())
  const axis = new Vector3(up.z, 0, -up.x).normalize()
  hand.rotateOnAxis(axis, angle(floor) - angle(tip.y))
}

// Each actor supplies a fresh flat-ground pose. Keep its stride, foot
// orientation and airborne frames, correcting only the local floor below it.
export function stairPose(model: Body, foe: Foe, ground: number) {
  const { pelvis, root } = model
  const hound = foe.kind === 'hound', giant = foe.kind === 'fiend'
  if (hound) pelvis.quaternion.identity()
  const flight = [steps, descent].find(f => Math.abs(foe.x - f.x) < f.width / 2 &&
    foe.z > f.z1 - 1.35 && foe.z < f.z2 + 1.35)
  if (!flight || foe.kind === 'bell') return
  const grade = (z: number) => flight.y1 + flight.rise * clamp((z - flight.z1) / flight.run, 0, flight.count)
  const limbs = hound ? [...model.legs, model.left, model.right] : model.legs
  const sole = giant ? .151 : hound ? .105 : .106
  const feet = limbs.map(limb => {
    const p = limb.end.getWorldPosition(new Vector3())
    const q = limb.end.getWorldQuaternion(new Quaternion())
    const lift = ramp(.004, .13, p.y - sole)
    // Keep the uphill end of the sole back from the next riser. Long
    // claws can project over the downhill edge like a boot's toe.
    const up = Math.sign(flight.rise)
    const facing = new Vector3(0, 0, -1).applyQuaternion(q)
    const a = up * facing.z, b = Math.abs(facing.x)
    const toe = giant ? Math.max(.143, .356 * a, .314 * a + .098 * b)
      : hound ? Math.max(.105, .279 * a + .038 * b, .23 * a + .106 * b)
        : .068 * a + Math.hypot(.157 * a, .073 * b)
    const extent = Math.min(flight.run - .007, toe + .015)
    const contact = p.z + up * Math.max(0, extent - .117)
    const surface = flight.height(contact)
    const i = Math.floor((contact - flight.z1) / flight.run)
    const lower = i < 0 ? -Infinity : flight.z1 + Math.min(i, flight.count) * flight.run
    const upper = i >= flight.count ? Infinity : flight.z1 + Math.max(i + 1, 0) * flight.run
    const heel = Math.min(.065, flight.run - extent - .005)
    const plant = clamp(p.z, lower + (up > 0 ? heel : extent), upper - (up > 0 ? extent : heel))
    p.z = lerp(plant, p.z, ramp(.44, 1, lift))
    p.y += lerp(surface, grade(contact) + .082, lift) - ground
    if (giant && toe > flight.run - .05) {
      // The fiend's talons are longer than the steepest tread. Curl them
      // up the next riser instead of forcing the ankle off its support.
      const curl = ramp(flight.run - .05, flight.run - .018, toe)
      q.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), .45 * curl * (1 - lift)))
    }
    return { limb, p, q, lift }
  })

  // The hound spans several treads. Pitch its spine, jaw and tail together
  // along the average slope between the front and rear paws.
  if (hound) {
    const slope = (grade(foe.z + .74) - grade(foe.z - .74)) / 1.48
    const axis = new Vector3(1, 0, 0).applyQuaternion(root.quaternion.clone().invert())
    pelvis.quaternion.setFromAxisAngle(axis, -Math.atan(slope))
    pelvis.position.y += slope * pelvis.position.z * Math.cos(root.rotation.y)
  }
  // Keep the downhill leg within reach before solving the other knees.
  let drop = 0, support = 0
  for (const { limb, p, lift } of feet) {
    support = Math.max(support, 1 - lift)
    const hip = limb.upper.getWorldPosition(new Vector3())
    const reach = -limb.lower.position.y - limb.end.position.y - .001
    const span = (hip.x - p.x) ** 2 + (hip.z - p.z) ** 2
    drop = Math.max(drop, hip.y - p.y - Math.sqrt(Math.max(0, reach ** 2 - span)))
  }
  const crouch = ramp(-.64, .55, Math.min(foe.z - flight.z1, flight.z2 - foe.z))
  pelvis.position.y -= Math.min(.17, Math.max(.119 * crouch * support, drop))
  const inverse = pelvis.getWorldQuaternion(new Quaternion()).invert()
  for (const [i, { limb, p, q }] of feet.entries()) {
    pelvis.worldToLocal(p)
    const angles = new Euler().setFromQuaternion(q.premultiply(inverse), 'YXZ')
    const side = i % 2 ? 1 : -1
    limb.pose([p.x, p.y, p.z], [side * (giant ? .32 : hound ? .19 : .23), 0, i < 2 ? -1 : 1],
      [angles.x, angles.y, angles.z])
  }
  if (!hound) clearWeapon(model, grade, ground, giant ? .36 : .13)
}
