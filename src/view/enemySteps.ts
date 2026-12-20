import { Euler, Quaternion, Vector3 } from 'three'
import type { Foe } from '../game/duel.ts'
import { clamp, distance, lerp, ramp, type Point } from '../game/math.ts'
import { attacks } from '../game/moves.ts'
import { descent, steps, type Flight } from '../game/stairs.ts'
import type { Gait } from './motion.ts'
import type { Actor } from './enemies.ts'

type Body = Actor['model']
const pawSteps = new WeakMap<Body, Point & { feet: Gait['stairFeet'] }>()

function stairPaws(model: Body, foe: Foe, dt: number) {
  // Use the body's travel to detect a discontinuity. A paw can travel
  // over a metre during a quick uphill turn at low frame rates.
  const last = pawSteps.get(model)
  const feet = last && distance(last, foe) < .2 + 16 * dt ? last.feet : []
  pawSteps.set(model, { x: foe.x, z: foe.z, feet })
  return feet
}

function clearWeapon(model: Body, foe: Foe, flight: Flight, grade: (z: number) => number, ground: number) {
  const giant = foe.kind === 'fiend'
  const { attack } = foe
  const tip = model.weapon.tip.getWorldPosition(new Vector3())
  const overFlight = (z: number) => Math.min(z - flight.z1, flight.z2 - z)
  const weight = ramp(-.64, -.21, Math.max(overFlight(tip.z), overFlight(foe.z)))
  if (!weight) return
  // A continuous plane through the riser tops lets the edge glide over the
  // steps. Inflate the head along its normal, including the uphill flanges.
  const radius = (giant ? .348 : .13) * Math.hypot(1, flight.rise / flight.run)
  const uphill = Math.sign(flight.rise) * flight.run / 2
  const floor = (z: number) => grade(z + uphill) - ground + radius

  function tilt(joint: Body['right']['end'], weight: number, gap: number) {
    const pivot = joint.getWorldPosition(new Vector3())
    const dir = tip.clone().sub(pivot)
    const span = Math.hypot(dir.x, dir.z), length = dir.length()
    if (span < .0001) return
    const initial = Math.atan2(dir.y, span)
    // Rotating the weapon changes its horizontal reach. Solve for the
    // surface under its final position, including either landing.
    let lo = -Math.PI / 2, hi = Math.PI / 2
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2
      const z = pivot.z + length * Math.cos(mid) * dir.z / span
      if (pivot.y + length * Math.sin(mid) < floor(z) + gap) lo = mid
      else hi = mid
    }
    const axis = new Vector3(-dir.z, 0, dir.x).normalize()
    axis.applyQuaternion(joint.getWorldQuaternion(new Quaternion()).invert())
    joint.rotateOnAxis(axis, (hi - initial) * weight)
    model.weapon.tip.getWorldPosition(tip)
  }

  if (giant && (attack === 'slam' || attack === 'leap' || attack === 'nova' || attack === 'rage')) {
    // On a downhill blow the tread can be beyond the wrist's reach. Turn
    // the whole arm into the grade, keeping the lift of the authored swing.
    const at = foe.time - attacks[attack].contact
    const press = ramp(-.19, -.012, at) * (1 - ramp(.37, .79, at)) * ramp(3.1, 1.34, tip.y)
    if (press > 0) tilt(model.right.upper, weight * press, Math.max(0, tip.y - .39))
  }
  if (tip.y < floor(tip.z)) tilt(model.right.end, weight, 0)
}

// Each actor supplies a fresh flat-ground pose. Keep its stride, foot
// orientation and airborne frames, correcting only the local floor below it.
export function stairPose(model: Body, foe: Foe, ground: number, dt: number, gait?: Gait) {
  const { pelvis, root } = model
  const hound = foe.kind === 'hound', giant = foe.kind === 'fiend'
  if (hound) pelvis.quaternion.identity()
  const flight = [steps, descent].find(f => Math.abs(foe.x - f.x) < f.width / 2 + (hound ? .65 : 0) &&
    foe.z > f.z1 - 3.9 && foe.z < f.z2 + 3.9)
  if (!flight || foe.kind === 'bell') {
    if (hound) pawSteps.delete(model)
    if (gait) gait.stairFeet.length = 0
    return
  }
  const grade = (z: number) => flight.y1 + flight.rise * clamp((z - flight.z1) / flight.run, 0, flight.count)
  // A weapon can reach several treads beyond boots planted on a landing.
  if (foe.z <= flight.z1 - 1.35 || foe.z >= flight.z2 + 1.35) {
    if (hound) pawSteps.delete(model)
    if (gait) gait.stairFeet.length = 0
    if (!hound) clearWeapon(model, foe, flight, grade, ground)
    return
  }
  const limbs = hound ? [...model.legs, model.left, model.right] : model.legs
  const weight = hound ? ramp(.65, 0, Math.abs(foe.x - flight.x) - flight.width / 2) : 1
  const paws = hound ? stairPaws(model, foe, dt) : undefined
  const sole = giant ? .151 : hound ? .105 : .106
  const walking = gait && !foe.attack && !foe.stun && foe.health > 0 && gait.amount > .1
  const along = walking ? gait.right * Math.sin(foe.yaw) - gait.forward * Math.cos(foe.yaw) : 0
  const feet = limbs.map((limb, index) => {
    const p = limb.end.getWorldPosition(new Vector3())
    const flatZ = p.z, flatY = p.y
    const q = limb.end.getWorldQuaternion(new Quaternion())
    // Find the tread at the last or next planted footprint. The change
    // between the two happens at mid-swing, clear of the staircase.
    const stride = walking ? gait.foeFoot(index, giant) : undefined
    const air = stride ? Math.min(stride.swing, 1 - stride.swing) : 0
    const lifted = walking ? ramp(.1, .83, gait.amount) : 0
    const carry = stride ? stride.carry * along : 0
    const lift = lerp(ramp(.004, .13, p.y - sole), ramp(0, .195, air), lifted)
    // Keep the uphill end of the sole back from the next riser. Long
    // claws can project over the downhill edge like a boot's toe.
    const up = Math.sign(flight.rise)
    const facing = new Vector3(0, 0, -1).applyQuaternion(q)
    const a = up * facing.z, b = Math.abs(facing.x)
    const toe = giant ? Math.max(.143, .356 * a, .314 * a + .098 * b)
      : hound ? Math.max(.105, .279 * a + .038 * b, .23 * a + .106 * b)
        : .068 * a + Math.hypot(.157 * a, .073 * b) + up * new Vector3(0, -sole, 0).applyQuaternion(q).z
    const extent = Math.min(flight.run - .007, toe + .015)
    // Ignore toe-off pitch when choosing a tread. The foot will land flat.
    const length = Math.max(.01, Math.hypot(a, b))
    const flat = giant ? .356 * a / length : (.068 * a + Math.hypot(.157 * a, .073 * b)) / length
    const contact = p.z - carry + up * Math.max(0, (stride ? flat + .015 : extent) - .117)
    const surface = flight.height(contact)
    const i = Math.floor((contact - flight.z1) / flight.run)
    const lower = i < 0 ? -Infinity : flight.z1 + Math.min(i, flight.count) * flight.run
    const upper = i >= flight.count ? Infinity : flight.z1 + Math.max(i + 1, 0) * flight.run
    const heel = Math.min(.065, flight.run - extent - .005)
    const plant = clamp(p.z - carry, lower + (up > 0 ? heel : extent), upper - (up > 0 ? extent : heel))
    // The first stride has a short lift even when its recorded swing is
    // already underway. Wait for clearance before following that arc.
    const release = lerp(ramp(.44, 1, lift), ramp(.073, .329, air) * ramp(.44, .9, lift), lifted)
    p.z = lerp(plant, p.z, release)
    const clearance = stride ? .122 : .082
    p.y += lerp(surface, grade(p.z + up * Math.max(0, extent - .117)) + clearance, lift) - ground
    if (!hound && foe.attack) p.y += .047 * ramp(0, .44, lift)
    if (paws) {
      // A turning paw can switch treads with its claws still down. Follow
      // the step horizontally as soon as the claws clear the higher riser.
      const last = paws[index]
      if (last) {
        const step = (foe.attack ? 18 : 12) * dt, rise = step * .75
        const z = last.z + clamp(p.z - last.z, -step, step)
        const reach = up * (extent - .001)
        const claws = sole + Math.max(0, -facing.y * (index < 2 ? .224 : .278))
        const top = flight.height(z + reach) + claws
        const y = last.y + clamp(Math.max(top, p.y + ground) - last.y, -rise, rise)
        p.z = top > y + .001 && up * (z - last.z) > 0 ? last.z : z
        p.y = Math.max(y, flight.height(p.z + reach) + claws) - ground
      }
      paws[index] = { y: p.y + ground, z: p.z }
      // When running across a landing, roll off the end of the bottom
      // tread gradually instead of dropping every paw at the side rail.
      p.y = lerp(flatY, p.y, weight)
      p.z = lerp(flatZ, p.z, weight)
    }
    if (gait) {
      // Starting or stopping can change the chosen tread mid-stride. Lift
      // before crossing a riser and finish the step before lowering the foot.
      const last = gait.stairFeet[index]
      if (last && (!foe.attack || foe.time < .29) && Math.abs(p.z - last.z) < .96) {
        const step = (foe.attack ? 4.8 : 10.2) * dt
        const rise = Math.min(step, 7 * dt)
        const dy = p.y + ground - last.y, dz = p.z - last.z
        p.z = last.z + (dy > rise ? 0 : clamp(dz, -step, step))
        p.y = last.y - ground + (dy < 0 && Math.abs(dz) > step ? 0 : clamp(dy, -rise, rise))
      }
      gait.stairFeet[index] = { y: p.y + ground, z: p.z }
    }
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
    const slope = weight * (grade(foe.z + .74) - grade(foe.z - .74)) / 1.48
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
  pelvis.position.y -= weight * Math.min(hound ? .17 : giant ? .32 : .259, Math.max(.119 * crouch * support, drop))
  const inverse = pelvis.getWorldQuaternion(new Quaternion()).invert()
  for (const [i, { limb, p, q }] of feet.entries()) {
    pelvis.worldToLocal(p)
    const angles = new Euler().setFromQuaternion(q.premultiply(inverse), 'YXZ')
    const side = i % 2 ? 1 : -1
    limb.pose([p.x, p.y, p.z], [side * (giant ? .32 : hound ? .19 : .23), 0, i < 2 ? -1 : 1],
      [angles.x, angles.y, angles.z])
  }
  if (!hound) clearWeapon(model, foe, flight, grade, ground)
}
