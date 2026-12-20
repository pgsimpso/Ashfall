import { Euler, Quaternion, Vector3 } from 'three'
import type { Investigator } from '../art/investigator.ts'
import type { XYZ } from '../art/model.ts'
import type { Duel } from '../game/duel.ts'
import { clamp, lerp, ramp } from '../game/math.ts'
import type { Parish } from '../game/parish.ts'
import { descent, steps } from '../game/stairs.ts'
import { attackStep, type lungeFor } from './axeMotion.ts'
import { rollFoot, type Dodge } from './heroRoll.ts'
import { mix3, type Gait, type Pose } from './motion.ts'

export function stairContact({ x, z }: Duel['hero'], parish?: Parish) {
  // The blade can reach the first riser before the boots arrive.
  const flight = parish && [steps, descent].find(f => Math.abs(x - f.x) < f.width / 2
    && z > f.z1 - 2 && z < f.z2 + 2)
  if (!flight) return
  const amount = ramp(-.55, .2, Math.min(z - flight.z1, flight.z2 - z))
  const ground = parish.height
  const grade = (at: number) => flight.y1 + clamp((at - flight.z1) / flight.run, 0, flight.count) * flight.rise - ground
  return { flight, amount, ground, grade }
}
type Stairs = NonNullable<ReturnType<typeof stairContact>>

// Follow the tops of the nosings on a smooth plane. Testing individual
// treads here would make the wrist pop by a full riser during a swing.
const blade: XYZ[] = [[.29, .78, 0], [.204, .462, 0], [-.227, .67, 0], [-.04, -.315, 0]]
const orientation = new Euler()
const sample = new Vector3()
export function liftAxe(model: Investigator, stairs: Stairs, pose: Pose, fold: number): Pose {
  const { flight } = stairs
  const { position, rotation, scale } = model.root
  const x = -Math.sin(rotation.y) * scale.x, z = Math.cos(rotation.y) * scale.z
  orientation.set(...pose.grip, 'YXZ')
  let lift = 0
  for (const corner of blade) {
    sample.set(...corner).applyEuler(orientation)
    sample.x += pose.right[0]
    sample.y += pose.right[1]
    sample.z += pose.right[2]
    sample.applyQuaternion(model.pelvis.quaternion)
    const at = position.z + (sample.x + model.pelvis.position.x) * x + (sample.z + model.pelvis.position.z) * z
    const margin = ramp(-.4, 0, Math.min(at - flight.z1, flight.z2 - at))
    const floor = stairs.grade(at) + margin * .5 * Math.abs(flight.rise) + Math.max(stairs.amount, margin) * .045
    lift = Math.max(lift, floor - pose.height - sample.y)
  }
  if (lift <= 0) return pose
  const [rx, ry, rz] = pose.right
  return { ...pose, right: [rx, ry + lift * (1 - ramp(.35, 1, fold)), rz] }
}

// The camera follows a smooth grade but each boot must land on a real tread.
// Project the boot sole onto world Z, then pull its uphill edge clear of the
// next riser. Release the correction in the air to carry the foot smoothly.
function plant(model: Investigator, { flight, ground, grade }: Stairs, target: XYZ, yaw: number, up: number,
  carry: number, fold: number, flightTime?: number) {
  const { position, rotation, scale } = model.root
  const x = -Math.sin(rotation.y) * scale.x, z = Math.cos(rotation.y) * scale.z
  const along = x * Math.sin(yaw) + z * Math.cos(yaw)
  const across = x * Math.cos(yaw) - z * Math.sin(yaw)
  // Sole centre and half extents from workBoot, plus clearance for the nosing.
  const centre = position.z + target[0] * x + target[2] * z - .067 * along
  const extent = .151 * Math.abs(along) + .063 * Math.abs(across) + .014
  const uphill = Math.sign(flight.rise)
  const contact = centre + uphill * Math.max(0, extent - .07) - carry
  const tread = flight.height(contact)
  // Lift clear before moving across the riser, then extend to the landing.
  // A running ankle can already be nearly level with the sole while
  // still halfway between treads. Release by stride phase during travel.
  const swing = flightTime == null ? ramp(.22, .65, up) : ramp(.04, .29, flightTime)
  let hold = carry
  if (tread < Math.max(flight.y1, flight.y2)) {
    const index = Math.floor((contact - flight.z1) / flight.run) + (uphill > 0 ? 1 : 0)
    const edge = flight.z1 + clamp(index, 0, flight.count) * flight.run
    const tilt = .03 * ramp(0, .045, fold)
    hold += uphill * Math.max(0, extent + tilt - uphill * (edge - centre + carry))
  }
  target[0] -= hold * (1 - swing) * x / (scale.x * scale.x)
  target[2] -= hold * (1 - swing) * z / (scale.z * scale.z)
  target[1] += lerp(tread - ground, grade(contact + carry) + .106,
    flightTime == null ? ramp(0, .32, up) : ramp(0, .18, flightTime))
}

const correction = new Quaternion()

// A blow near the end of a roll leaves the hips briefly tilted. Project
// the toe and heel in that orientation, then lift along world up without
// shifting either onto the next riser.
function levelSole(model: Investigator, target: XYZ, yaw: number, pitch: number, stairs?: Stairs) {
  const { pelvis, root } = model
  orientation.set(pitch, yaw, 0, 'YXZ')
  let lift = 0
  for (const x of [-.064, .064]) for (const z of [-.219, .085]) {
    sample.set(x, -.106, z).applyEuler(orientation)
    sample.x += target[0]
    sample.y += target[1]
    sample.z += target[2]
    sample.applyQuaternion(pelvis.quaternion).add(pelvis.position)
    const at = root.position.z - sample.x * root.scale.x * Math.sin(root.rotation.y)
      + sample.z * root.scale.z * Math.cos(root.rotation.y)
    const floor = stairs ? stairs.flight.height(at) - stairs.ground : 0
    lift = Math.max(lift, floor - sample.y)
  }
  if (lift > 0) {
    sample.set(0, lift, 0).applyQuaternion(correction.copy(pelvis.quaternion).invert())
    target[0] += sample.x
    target[1] += sample.y
    target[2] += sample.z
  }
}

export type Boot = { x: number; y: number; z: number; pitch: number; yaw: number; stair?: { z: number; y: number } }
export type Recoil = { time: number; x: number; z: number; side: number }
type Transition = { feet: Boot[]; weight: number }
export type Lunge = ReturnType<typeof lungeFor>

interface Footwork {
  fold: number
  lead: number
  collapse: number
  walk?: { dt: number; last: Boot[] }
  kneel: number
  lunge?: Lunge
  roll?: Dodge
  recoil?: Recoil
  transition?: Transition
}

export function footwork(model: Investigator, gait: Gait, motion: Footwork, stairs?: Stairs) {
  const { fold, lead, kneel, lunge, transition, roll, recoil } = motion
  const boots: Boot[] = []
  const { amount, forward, right } = gait
  const onSteps = stairs?.amount ?? 0
  const height = model.pelvis.position.y
  // Pull the heels up before rolling off a tread, then reach for the landing.
  const heel = onSteps * .116 * ramp(0, .125, fold) * (1 - ramp(.19, .76, fold))
  // Contact begins on the footfall cue. Move the boot back at ground speed
  // until toe-off, then carry it past the planted leg to the next footprint.
  const half = (1.54 - .61 * gait.run - .113 * gait.sprint) * (1 - .52 * Math.abs(right))
    * (1 - onSteps * .32 * Math.abs(forward))
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1
    const { stride, up: swing, carry, pitch: toe, swing: phase } = gait.footprint(i, half, 1 - onSteps)
    const step = lunge && attackStep(lunge, onSteps, side)
    let up = step ? step.lift * .83 : swing
    // Keep the boots on separate tracks through a locked-on diagonal.
    const track = .153 + .087 * amount * ramp(.026, .33, -right * forward)
    const x = side * (step ? .153 + step.width : track) + (step ? 0 : stride * right / model.root.scale.x)
    const stance = .136 * (1 - amount * Math.abs(forward)) + .04 * amount * Math.abs(right)
    const z = step?.z ?? (side * (stance + lead * (1 - .52 * onSteps)) - stride * forward / model.root.scale.z)
    const flight = step || roll || recoil ? 0 : Math.abs(forward) * (1 - .64 * onSteps)
    const lift = lerp(.191, .142 + .168 * gait.run + .063 * gait.sprint, flight)
    const rest: XYZ = [x, .106 - height + up * lift, z]
    const landing = roll && rollFoot(roll, side, rest)
    let target = landing?.target ?? rest
    // The front boot steps out. The rear boot rolls onto its toe and the
    // right knee bears the weight as the lamp reaches down.
    const drop = i ? ramp(.201, .467, motion.collapse) : ramp(.328, .56, motion.collapse)
    const tilt = i * kneel * 1.17 + 1.38 * drop
    const ankle = 0.106 * Math.cos(tilt) + 0.216 * Math.sin(tilt)
    target[0] = lerp(target[0], side * .215, kneel + drop)
    target[1] += ankle - 0.106 + (1 - i) * 0.084 * Math.sin(Math.PI * kneel)
    target[2] = lerp(target[2], i === 0 ? -.434 : .287, kneel)
    target[2] = lerp(target[2], .364 + side * .041, drop)
    let yaw = -side * (.28 - (step?.turn ?? amount * .21))
    const anklePitch = clamp(toe, -up * lift * (2.1 + 1.73 * ramp(.06, .58, up)), up * lift * 3)
    let pitch = lerp(-.38 * up, anklePitch, flight) + (landing?.pitch ?? -.7 * fold) - tilt
    const from = transition?.feet[i]
    if (transition && from) {
      const w = transition.weight
      if (step) {
        // Keep the supporting heel anchored across a cancelled recovery.
        target[0] += (from.x - side * .153) * step.keep
        target[2] += (from.z - side * .136) * step.keep
        target[1] += (from.y - .106) * w
        up += Math.max(0, from.y - .106) * 5 * w
        pitch += from.pitch * w
      } else if (recoil) {
        // Catch the shove on one boot, then bring the other one through.
        // Deduct actual displacement so a wall arrests the step too.
        const first = side === recoil.side
        const step = first ? ramp(0, .135, recoil.time) : ramp(.075, .273, recoil.time)
        const catchUp = (1 - step) * (1 - .55 * onSteps)
        const lift = Math.sin(Math.PI * step)
        up = lift + Math.max(0, from.y - .106) * 4 * w
        const x = from.x - recoil.x * catchUp
        target = [
          lerp(side * clamp(side * x, .069, .44), side * .153, step),
          .106 - height + Math.max(0, from.y - .106) * w + .151 * lift,
          lerp(clamp(from.z - recoil.z * catchUp, -.435, .435), side * .136, step),
        ]
        pitch = from.pitch * w - .492 * lift
      } else {
        target = mix3(target, [from.x, from.y - height, from.z], w)
        pitch = lerp(pitch, from.pitch, w)
      }
      yaw = lerp(yaw, from.yaw, w)
    }
    boots.push({ x: target[0], y: target[1] + height, z: target[2], pitch, yaw })
    if (stairs && onSteps && fold < .35) {
      const vz = -forward * Math.cos(model.root.rotation.y) - right * Math.sin(model.root.rotation.y)
      const step: XYZ = [...target]
      const inFlight = motion.walk ? Math.min(phase, 1 - phase) * ramp(0, .91, amount) : undefined
      plant(model, stairs, step, yaw, up, carry * vz * ramp(.65, 1, amount), fold, inFlight)
      // Release the tread constraint progressively at the flat landing.
      const contact = (1 - ramp(.13, .35, fold)) * Math.max(ramp(0, .6, onSteps), 1 - ramp(0, .26, up))
      target = mix3(target, step, contact)
      if (motion.walk) {
        // Limit the swing speed over a change of tread. Keep the toe
        // above the old step until it has cleared the nosing.
        const { position, rotation, scale } = model.root
        const x = -Math.sin(rotation.y) * scale.x, z = Math.cos(rotation.y) * scale.z
        const at = target[0] * x + target[2] * z + position.z
        const level = height + target[1] + stairs.ground
        const prev = motion.walk.last[i]?.stair
        if (prev && gait.step !== side && Math.abs(prev.z - at) < .75) {
          const speed = motion.walk.dt * 8
          const dz = prev.z - at, dy = prev.y - level
          // On an ascent the boot must have room to rise before it
          // crosses the vertical face of the step.
          const slide = dy < -speed && up < .05 ? dz : dz - clamp(dz, -1.32 * speed, 1.32 * speed)
          target[0] += slide * x / (scale.x * scale.x)
          target[2] += slide * z / (scale.z * scale.z)
          target[1] += dy - clamp(dy, -speed, speed)
          if (slide || dy < -speed) levelSole(model, target, yaw, pitch, stairs)
        }
        boots[i].stair = { z: target[0] * x + target[2] * z + position.z, y: height + target[1] + stairs.ground }
      }
    }
    target[0] -= model.pelvis.position.x
    target[1] += heel
    target[2] -= model.pelvis.position.z
    if (onSteps && fold < .35) {
      // An overextended leg would pull the planted toe forward into a
      // riser. Bend the knee on the descent until the hip catches up.
      const dx = target[0] - model.legs[i].upper.position.x
      const reach = Math.sqrt(Math.max(0, .885 ** 2 - dx * dx - target[2] ** 2))
      target[1] = Math.max(target[1], -reach)
    }
    if (recoil || motion.collapse > 0 || (roll && fold < .35) || motion.walk) {
      levelSole(model, target, yaw, pitch, stairs)
      if (recoil && transition) target[1] += .017 * onSteps * transition.weight
    }
    const knee = i ? gait.sample.kneeR : gait.sample.kneeL
    const pole = lerp(side * .23, (knee[0] - side * .101) * 3.5 + side * .13, flight * amount)
    model.legs[i].pose(target, [pole - i * .38 * kneel, 0, -1],
      [pitch, yaw, 0])
  }
  return boots
}
