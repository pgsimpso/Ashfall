import { Vector3 } from 'three'
import type { Rig } from '../art/rig.ts'
import type { XYZ } from '../art/model.ts'
import { strideSample } from './capture.ts'
import { clamp, lerp, ramp, smooth } from '../game/math.ts'

export const mix3 = (a: XYZ, b: XYZ, t: number): XYZ => [
  lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t),
]

interface ElbowHints {
  elbowL?: XYZ
  elbowR?: XYZ
  elbows?: number
}

export interface Pose extends ElbowHints {
  height: number
  torso: XYZ
  head: XYZ
  left: XYZ
  right: XYZ
  grip: XYZ
}

// Fade markers separately so returning to an untracked pose restores
// the usual pole without snapping at the first frame of a transition.
export function elbowBlend(a: ElbowHints, b: ElbowHints, t: number) {
  if (!a.elbowL && !a.elbowR && !b.elbowL && !b.elbowR) return
  const from = (a.elbowL || a.elbowR ? a.elbows ?? 1 : 0) * (1 - t)
  const to = (b.elbowL || b.elbowR ? b.elbows ?? 1 : 0) * t
  if (from + to <= 0) return
  const marker = (x?: XYZ, y?: XYZ) => x && y ? mix3(x, y, to / (from + to)) : x ?? y
  return { elbowL: marker(a.elbowL, b.elbowL), elbowR: marker(a.elbowR, b.elbowR), elbows: from + to }
}

export function blend(a: Pose, b: Pose, t: number): Pose {
  return {
    height: lerp(a.height, b.height, t),
    torso: mix3(a.torso, b.torso, t),
    head: mix3(a.head, b.head, t),
    left: mix3(a.left, b.left, t),
    right: mix3(a.right, b.right, t),
    grip: mix3(a.grip, b.grip, t),
    ...elbowBlend(a, b, t),
  }
}

type Key = [number, Pose]

// Key times are relative to the simulation's hit frame. Do not ease to a
// stop on contact: ease the wind-up and recovery, follow through the strike.
export function sequence(t: number, ...keys: Key[]) {
  for (let i = 1; i < keys.length; i++) {
    const [start, a] = keys[i - 1]
    const [end, b] = keys[i]
    if (t > end) continue
    const u = clamp((t - start) / (end - start))
    return blend(a, b, end === 0 ? u * u : start === 0 ? 1 - (1 - u) ** 2 : smooth(u))
  }
  return keys[keys.length - 1][1]
}

// Continuous velocity at an authored pose, including the exact frame of
// contact. Harmonic tangents slow at a reversal without overshooting a key.
export function curve(t: number, ...keys: Key[]): Pose {
  let index = 1
  while (index < keys.length - 1 && t > keys[index][0]) index++
  const [ta, a] = keys[index - 1], [tb, b] = keys[index]
  const [tp, p] = keys[index - 2] ?? [ta - 1, a]
  const [tn, n] = keys[index + 1] ?? [tb + 1, b]
  const span = tb - ta, u = clamp((t - ta) / span)
  const tangent = (x: number, y: number) => x * y > 0 ? 2 * x * y / (x + y) : 0
  function channel(prev: number, start: number, end: number, next: number) {
    const slope = (end - start) / span
    const enter = tangent((start - prev) / (ta - tp), slope)
    const leave = tangent(slope, (next - end) / (tn - tb))
    return lerp(start, end, smooth(u)) + span * u * (1 - u) * lerp(enter, -leave, u)
  }
  function vector(k: 'torso' | 'head' | 'left' | 'right' | 'grip'): XYZ {
    const axis = (i: number) => channel(p[k][i], a[k][i], b[k][i], n[k][i])
    return [axis(0), axis(1), axis(2)]
  }
  return {
    ...elbowBlend(a, b, smooth(u)),
    height: channel(p.height, a.height, b.height, n.height),
    torso: vector('torso'), head: vector('head'), left: vector('left'), right: vector('right'), grip: vector('grip'),
  }
}

type Strider = { yaw: number; vx: number; vz: number }
export class Gait {
  private body?: Strider
  readonly stairFeet: { y: number; z: number }[] = []
  phase = 0
  amount = 0
  travel = 0
  forward = 0
  right = 0
  step = 0
  run = 0
  sprint = 0
  sample = strideSample(0, 0)

  update(body: Strider, moving: boolean, dt: number, giant = false, response = 14) {
    if (this.body !== body) {
      this.body = body
      this.stairFeet.length = 0
      this.phase = Math.PI
      this.amount = this.travel = this.forward = this.right = this.run = this.sprint = 0
    }
    const speed = moving ? Math.hypot(body.vx, body.vz) : 0
    const blend = 1 - Math.exp(-dt * response)
    this.amount = lerp(this.amount, clamp(speed / .88), blend)
    this.run = lerp(this.run, ramp(1.5, 3, speed * (giant ? .71 : 1)), blend)
    this.sprint = lerp(this.sprint, ramp(3.25, 5.3, speed), blend)
    const cadence = giant ? 3.3 + 1.38 * Math.min(speed, 3) : 3.96 + 1.57 * Math.min(speed, 5.4)
    const rate = cadence * clamp(speed / .72)
    // Travel per radian must follow the same clock as the feet, even at
    // partial stick deflection. Only damp the stride on starting/stopping.
    this.travel = lerp(this.travel, rate ? speed / rate : 0, blend)
    if (speed > .1) {
      const { yaw, vx, vz } = body
      this.forward = lerp(this.forward, (vx * Math.sin(yaw) - vz * Math.cos(yaw)) / speed, blend)
      this.right = lerp(this.right, (vx * Math.cos(yaw) + vz * Math.sin(yaw)) / speed, blend)
    }
    const phase = this.phase
    this.phase += dt * rate
    if (this.amount > .001) this.sample = strideSample(this.phase, this.run)
    this.step = (Math.floor(phase / Math.PI) !== Math.floor(this.phase / Math.PI) && this.amount > .4)
      ? (Math.cos(this.phase) > 0 ? 1 : -1) : 0
  }

  walk(p: Pose, giant = false) {
    const { sample: m, amount: w, run } = this
    const roll = m.torso[2] - .014
    // Remove the performer's resting posture before adding each rig's
    // equipment stance. Preserve the timing of head and shoulder motion.
    p.height += (m.height - .966 - .025 * run) * w * (giant ? 1.26 : 1)
    p.torso[0] += (m.torso[0] - lerp(.097, -.01, run) - .083 * this.forward) * w
    p.torso[1] += (m.torso[1] - lerp(.015, -.052, run)) * 1.19 * w
    p.torso[2] += (1.38 * roll - .087 * this.right) * w
    p.head[0] += (m.head[0] - lerp(-.14, .318, run)) * .77 * w
    p.head[1] += (m.head[1] - lerp(-.091, .03, run)) * w
    p.head[2] += (m.head[2] + .154 * (1 - run)) * w
    p.right[2] += (m.right[2] + lerp(.072, .161, run)) * w
    p.left[2] += (m.left[2] + lerp(.085, .224, run)) * w
    p.left[1] += (m.left[1] + lerp(.098, -.193, run)) * .48 * w
    p.right[1] += (.071 + .55 * (m.right[1] + lerp(.124, -.074, run))) * w
    p.grip[2] += (.16 + (m.right[2] + .16) * .64) * w
  }

  // The game owns root travel. Lock the supporting sole in world space,
  // then warp the recorded heel path between the two exact footprints.
  footprint(i: number, half = Math.PI / 2, level = 1) {
    const { sample: m, run, amount, travel } = this
    const phase = (this.phase + (1 - i) * Math.PI) % (2 * Math.PI)
    const swing = clamp((phase - 2 * half) / (2 * Math.PI - 2 * half))
    const foot = i ? m.footR : m.footL
    const ease = ramp(0, .16, swing) * ramp(0, .16, 1 - swing)
    const reach = half * travel
    const straight = (1 - ramp(0, .72, Math.abs(this.right))) * ramp(.26, 1, this.forward)
    const free = straight * run * level
    const support = reach - Math.min(phase, 2 * half) * travel
    const pass = support + 2 * reach * smooth(swing)
    const recorded = -foot[2] * travel / .389
    const anchor = pass + free * travel * (2 * Math.PI - 2 * half) * (smooth(swing) - swing)
    const stride = lerp(anchor, recorded, ease * .83 * free)
    const carry = stride + (phase - half - (swing > .5 ? 2 * Math.PI : 0)) * travel
    const clearance = clamp((m.height + foot[1] - .088) / lerp(.172, .429, run))
    const up = lerp(Math.sin(Math.PI * swing), clearance * ease, .32 + .41 * free) * amount
    const pitch = (i ? m.pitchR : m.pitchL) * ease * amount
    return { stride, up, pitch, carry, swing }
  }

  foeFoot(i: number, giant: boolean) {
    const shuffle = Math.abs(this.right) * this.amount
    return this.footprint(i, giant ? 1.21 : (1.37 - .4 * this.run) * (1 - .62 * shuffle))
  }

  legs(rig: Rig, h: number, giant: boolean, tuck = 0, lead = 0, lift = 0) {
    const shuffle = Math.abs(this.right) * this.amount
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1
      const { stride, up, pitch } = this.foeFoot(i, giant)
      const z = side * (giant ? .184 : .153) * (1 - this.amount) - stride * this.forward
      const x = side * (giant ? .339 : .185 + .055 * shuffle) + stride * this.right
      const height = (giant ? .151 : .106) - h + up * (giant ? .201 : .173)
      const foot = mix3([x, height + lift, z + lead * side], [side * .21, -.38, .048 + side * .125], tuck)
      rig.legs[i].pose(foot, [side * (giant ? .37 : .23), 0, -1],
        [clamp(pitch * .67, -.42 * up, .31 * up) - .7 * tuck, -side * (.28 - this.amount * .21), 0])
    }
  }
}

const shoulder = new Vector3()
const pole = new Vector3()

export function upperBody(rig: Rig, pose: Pose, giant: boolean) {
  rig.pelvis.position.y = pose.height
  rig.chest.rotation.set(...pose.torso, 'YXZ')
  rig.head.rotation.set(...pose.head, 'YXZ')
  const guide = (limb: Rig['left'], marker: XYZ | undefined, hint: XYZ): XYZ => {
    if (!marker) return hint
    shoulder.copy(limb.upper.position).applyQuaternion(rig.chest.quaternion).add(rig.chest.position)
    pole.set(...marker).sub(shoulder).normalize()
    return pole.lerp(shoulder.set(...hint).normalize(), 1 - (pose.elbows ?? 1)).toArray()
  }
  const left = guide(rig.left, pose.elbowL, giant ? [-.69, -.35, 1] : [-.16, -.63, 1])
  rig.left.pose(pose.left, left, giant ? [.28, .15, .11] : [0, .43, 0])
  rig.right.pose(pose.right, guide(rig.right, pose.elbowR, dominantPole(pose)), pose.grip)
}

function dominantPole(pose: Pose): XYZ {
  return [0.49, -0.5, lerp(1, .64, ramp(.6, 1.04, pose.right[1]))]
}
