import { Vector3, type Object3D } from 'three'
import type { Investigator } from '../art/investigator.ts'
import { tau, type XYZ } from '../art/model.ts'
import { clamp, lerp, ramp } from '../game/math.ts'
import type { stairContact } from './heroFeet.ts'
import { take } from './capture.ts'
import { blend, mix3, type Pose } from './motion.ts'

const shoulder: Pose = {
  height: .59, torso: [-1.19, .731, .362], head: [-.705, -.093, -.236],
  left: [-.578, -.168, -.236], right: [.429, .039, -.215], grip: [.026, 0, -1.571],
}
const landing: Pose = {
  height: .585, torso: [-.771, .209, -.146], head: [.513, -.176, .167],
  left: [-.515, .072, -.619], right: [.537, .163, -.336], grip: [.202, .498, -1.967],
}

export function dodge(phase: number, direction: number, start: Pose, idle: Pose) {
  // Turn the loaded shoulder into a sideways dive, then square up to the
  // target again on landing. Straight backsteps keep the reverse tumble.
  const facing = direction * (1 - ramp(1.61, Math.PI, Math.abs(direction)))
  const pivot = facing * ramp(0, .256, phase) * (1 - ramp(.49, .766, phase))
  const side = Math.sin(direction - pivot), forward = Math.cos(direction - pivot)
  const fold = ramp(0, .187, phase) * (1 - ramp(.55, .774, phase))
  const brace = ramp(.44, .688, phase) * (1 - ramp(.784, 1, phase))
  // CMU 127_23. Reach the shoulder early, spend more time inverted
  // through the fastest part of the take, then plant before recovery.
  const frame = 20 + 228 * phase + 9 * Math.sin(Math.PI * phase) ** 2
    + 6.5 * Math.sin(tau * ramp(0, .84, phase))
  const body = take('roll', frame)
  const turn = clamp(body.spin, 0, tau) * ramp(0, .127, phase)
  const spin = lerp(turn, tau, ramp(.589, .752, phase))
  const pose = blend(phase < .2 ? start : blend(idle, landing, brace), shoulder, fold)
  const dive = Math.sin(Math.PI * ramp(0, .263, phase))
  const weight = ramp(0, .14, phase) * (1 - ramp(.744, 1, phase))

  // Bias the captured shoulder turn away from the tank and tuck the chin.
  pose.torso = mix3(pose.torso, body.torso, weight * .64)
  pose.head = mix3(pose.head, body.head, weight * .43)
  pose.torso[1] += .437 * fold
  pose.head[0] -= .485 * fold
  pose.torso[0] -= .19 * dive * forward
  pose.torso[2] -= .241 * (dive + brace) * side
  // Either end of the axe can point along the spin axis. Choose the
  // direction nearer the ready grip to avoid a whip across the body.
  const reverse = Math.round((direction - facing + .84) / Math.PI)
  pose.grip[1] += (pivot - direction + reverse * Math.PI) * fold
  pose.right[1] += .18 * fold * Math.max(0, forward * side)
  pose.left[0] -= .047 * fold
  pose.left[1] -= .065 * dive
  pose.left[2] -= .139 * dive * forward
  pose.height = lerp(pose.height - .11 * dive, body.height, weight * .53)
  return { pose, spin, fold, brace, phase, side, forward, pivot, lead: Math.sin(direction) < .2 ? -1 : 1, body }
}

export type Dodge = ReturnType<typeof dodge>

export function rollFoot(roll: Dodge, side: number, rest: XYZ) {
  const { phase, forward, side: across, body } = roll
  const lead = side === roll.lead
  const foot = lead ? body.footL : body.footR
  const pitch = lead ? body.pitchL : body.pitchR
  const stretch = Math.sin(Math.PI * ramp(0, lead ? .207 : .322, phase))
  const settle = lead ? ramp(.827, 1, phase) : ramp(.756, .878, phase)
  const weight = ramp(.44, .688, phase) * (1 - settle)
  const reach = (lead ? -.277 : .156) * weight + (lead ? .061 : .265) * stretch
  const landing: XYZ = [
    side * (.153 + .056 * weight) - across * reach,
    rest[1] + .105 * stretch + .073 * Math.sin(Math.PI * settle), rest[2] + forward * reach,
  ]
  // Preserve the split takeoff and scissoring legs. Close the long
  // stride to keep the helmet clear on the way into the tuck.
  const carry = ramp(0, .133, phase) * (1 - ramp(.412, lead ? .65 : .84, phase))
  const stride = clamp(foot[2] * .73, -.36, .29) * (1 - .49 * Math.abs(across))
  const trail: XYZ = [
    side * Math.max(.153, Math.abs(foot[0])) - across * stride,
    foot[1] * .84, forward * stride,
  ]
  const ankle = mix3(landing, trail, carry)
  // Bring the trailing boot under the pack first and let the leading
  // leg straighten into the step as the shoulders come back up.
  const catchStep = lead ? 0 : .356 * Math.sin(Math.PI * ramp(.416, .706, phase))
  ankle[0] -= across * .74 * catchStep
  ankle[2] += forward * catchStep
  return { target: ankle, pitch: lerp(-.474 * stretch, clamp(pitch, -1.24, .17), carry) }
}

const sample = new Vector3()

// Find the supporting part of the rolling rig. Use rounded joints and the
// extremities of the equipment, without scanning any skinned vertices at
// runtime. Project along the local ground normal to support tilted stairs.
export function rollHeight(model: Investigator, normal: Vector3, compression: number, steps?: ReturnType<typeof stairContact>) {
  const { pelvis, chest, head, legs, right, left, lamp } = model
  let height = .287
  function support(joint: Object3D, radius: number, x = 0, y = 0, z = 0) {
    sample.set(x, y, z)
    for (let node = joint; node !== pelvis; node = node.parent!) {
      sample.applyQuaternion(node.quaternion).add(node.position)
    }
    sample.applyQuaternion(pelvis.quaternion)
    let floor = 0
    if (steps) {
      // A blow can carry the frozen roll onto the next tread before the
      // next rendered frame. Check the uphill edge until the feet settle.
      const { position, scale, rotation } = model.root
      const at = position.z - (sample.x + pelvis.position.x) * scale.x * Math.sin(rotation.y)
        + (sample.z + pelvis.position.z) * scale.z * Math.cos(rotation.y)
      floor = steps.flight.height(at + Math.sign(steps.flight.rise) * radius) - steps.ground
    }
    const bottom = floor + radius - sample.dot(normal)
    height = Math.max(height, bottom)
  }
  support(pelvis, .093, .147, -.028, .101)
  support(pelvis, .093, -.147, -.028, .101)
  support(head, .052, 0, .329, -.079)
  support(head, .193, 0, .191, .018)
  support(head, .13, 0, .106, -.078)
  support(head, .082, 0, .176, .179)
  support(chest, .195, 0, .394, -.024)
  support(chest, .108, .044, .499, .228)
  support(chest, .119, .058, .093, .228)
  for (const arm of [right, left]) {
    support(arm.upper, .118, 0, -.021)
    support(arm.lower, .084)
    support(arm.end, .078)
  }
  // The stair alignment releases just before the sole returns to tread
  // IK. Allow for the uphill toe projecting beyond the supporting plane.
  const rise = .045 * (1 - compression) * ramp(0, .02, 1 - normal.y)
  for (const leg of legs) {
    support(leg.lower, .11, 0, .011, -.029)
    if (steps) {
      // On a frozen, pitched boot a riser can meet the sole anywhere
      // along its length, including between the heel and the ball.
      for (const x of [-.059, .059]) {
        for (let i = 0; i <= 9; i++) support(leg.end, .026, x, -.092, -.21 + i * .032)
      }
    } else {
      support(leg.end, .042 + rise, 0, -.067, .052)
      support(leg.end, .111 + rise, 0, 0, -.006)
      support(leg.end, .072 + rise, 0, -.043, -.16)
    }
  }
  support(lamp.hanger, .158, 0, -.342)
  support(lamp.hanger, .142, 0, -.185)
  support(right.end, .054, .278, .765)
  support(right.end, .053, -.205, .67)
  support(right.end, .042, .205, .466)
  support(right.end, .049, 0, -.294)
  const contact = (height + .009) / normal.y
  return Math.max(contact, lerp(pelvis.position.y, contact, compression))
}
