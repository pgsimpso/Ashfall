import { Vector3, type Object3D } from 'three'
import type { Investigator } from '../art/investigator.ts'
import { tau, type XYZ } from '../art/model.ts'
import { lerp, ramp } from '../game/math.ts'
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
  const side = Math.sin(direction), forward = Math.cos(direction)
  const fold = ramp(0, .187, phase) * (1 - ramp(.55, .774, phase))
  const brace = ramp(.44, .688, phase) * (1 - ramp(.784, 1, phase))
  const spin = tau * ramp(0, .752, phase)
  const pose = blend(phase < .2 ? start : blend(idle, landing, brace), shoulder, fold)
  // Throw the shoulder across the line of travel and tuck the chin.
  // The off hand reaches down on entry and opens to balance the landing.
  const dive = Math.sin(Math.PI * ramp(0, .263, phase))
  // Point the tool along the axis of the tumble. Its cutting edge
  // stays beside the body as the hips come over the shoulder.
  const bearing = Math.atan(-Math.tan(direction))
  pose.grip[1] += bearing * fold
  // Make room for the leading knee when the pommel turns inward.
  pose.right[1] += .165 * fold * Math.max(0, forward) * Math.max(0, side)
  pose.torso[0] -= .253 * dive * forward
  pose.torso[2] -= .241 * (dive + brace) * side
  pose.left[0] -= .047 * fold
  pose.left[1] -= .065 * dive
  pose.left[2] -= .139 * dive * forward
  pose.height -= .11 * dive
  return { pose, spin, fold, brace, phase, side, forward, lead: side < .2 ? -1 : 1 }
}

export type Dodge = ReturnType<typeof dodge>

export function rollFoot(roll: Dodge, side: number, rest: XYZ) {
  const { phase, forward, side: across } = roll
  const lead = side === roll.lead
  const fold = lead
    ? ramp(.028, .192, phase) * (1 - ramp(.446, .703, phase))
    : ramp(.14, .324, phase) * (1 - ramp(.579, .826, phase))
  const stretch = Math.sin(Math.PI * ramp(0, lead ? .207 : .322, phase))
  const settle = lead ? ramp(.827, 1, phase) : ramp(.756, .878, phase)
  const weight = ramp(.44, .688, phase) * (1 - settle)
  const reach = (lead ? -.277 : .156) * weight + (lead ? .061 : .265) * stretch
  const plant = lead ? 0 : .189 * Math.sin(Math.PI * ramp(.322, .649, phase))
  const target: XYZ = [
    side * (.153 + .056 * weight) - across * reach,
    rest[1] + .105 * stretch + .073 * Math.sin(Math.PI * settle), rest[2] + forward * reach,
  ]
  const tucked: XYZ = [side * .182, lead ? -.31 : -.398, lead ? -.12 : .128]
  const ankle = mix3(target, tucked, fold)
  ankle[0] -= across * plant
  ankle[2] += forward * plant
  ankle[1] += .156 * fold * ramp(.62, .754, phase)
  return { target: ankle, pitch: -.735 * fold - .474 * stretch }
}

const sample = new Vector3()

// Find the supporting part of the rolling rig. Use rounded joints and the
// extremities of the equipment, without scanning any skinned vertices at
// runtime. Project along the local ground normal to support tilted stairs.
export function rollHeight(model: Investigator, normal: Vector3, compression: number) {
  const { pelvis, chest, head, legs, right, left, lamp } = model
  let height = .287
  function support(joint: Object3D, radius: number, x = 0, y = 0, z = 0) {
    sample.set(x, y, z)
    for (let node = joint; node !== pelvis; node = node.parent!) {
      sample.applyQuaternion(node.quaternion).add(node.position)
    }
    const bottom = radius - sample.applyQuaternion(pelvis.quaternion).dot(normal)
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
  for (const leg of legs) {
    support(leg.lower, .11, 0, .011, -.029)
    support(leg.end, .042, 0, -.067, .052)
    support(leg.end, .111, 0, 0, -.006)
    support(leg.end, .072, 0, -.043, -.16)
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
