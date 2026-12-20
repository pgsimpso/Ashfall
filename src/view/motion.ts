import type { Rig } from '../art/rig.ts'
import type { XYZ } from '../art/model.ts'
import { clamp, lerp, smooth } from '../game/math.ts'

export const mix3 = (a: XYZ, b: XYZ, t: number): XYZ => [
  lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t),
]

export interface Pose {
  height: number
  torso: XYZ
  head: XYZ
  left: XYZ
  right: XYZ
  grip: XYZ
}

export function blend(a: Pose, b: Pose, t: number): Pose {
  return {
    height: lerp(a.height, b.height, t),
    torso: mix3(a.torso, b.torso, t),
    head: mix3(a.head, b.head, t),
    left: mix3(a.left, b.left, t),
    right: mix3(a.right, b.right, t),
    grip: mix3(a.grip, b.grip, t),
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
  function vector(k: Exclude<keyof Pose, 'height'>): XYZ {
    const axis = (i: number) => channel(p[k][i], a[k][i], b[k][i], n[k][i])
    return [axis(0), axis(1), axis(2)]
  }
  return {
    height: channel(p.height, a.height, b.height, n.height),
    torso: vector('torso'), head: vector('head'), left: vector('left'), right: vector('right'), grip: vector('grip'),
  }
}

type Strider = { yaw: number; vx: number; vz: number }
export class Gait {
  private body?: Strider
  phase = 0
  amount = 0
  travel = 0
  forward = 0
  right = 0
  step = 0

  update(body: Strider, moving: boolean, dt: number, giant = false, response = 14) {
    if (this.body !== body) {
      this.body = body
      this.phase = this.amount = this.travel = this.forward = this.right = 0
    }
    const speed = Math.hypot(body.vx, body.vz)
    const blend = 1 - Math.exp(-dt * response)
    this.amount = lerp(this.amount, moving ? clamp(speed / 1.7) : 0, blend)
    const rate = giant ? 3.3 + 1.38 * Math.min(speed, 3) : 5 + 1.85 * Math.min(speed, 5.4)
    if (moving && speed > 0.1) {
      this.travel = lerp(this.travel, speed / rate, blend)
      const { yaw, vx, vz } = body
      this.forward = lerp(this.forward, (vx * Math.sin(yaw) - vz * Math.cos(yaw)) / speed, blend)
      this.right = lerp(this.right, (vx * Math.cos(yaw) + vz * Math.sin(yaw)) / speed, blend)
    }
    const phase = this.phase
    this.phase += dt * this.amount * rate
    this.step = (Math.floor(phase / Math.PI) !== Math.floor(this.phase / Math.PI) && this.amount > 0.4)
      ? (Math.cos(this.phase) > 0 ? 1 : -1) : 0
  }

  walk(p: Pose, giant = false) {
    const w = this.amount
    const stride = Math.cos(this.phase) * w
    p.height += (0.032 * Math.sin(this.phase * 2) - 0.035) * w * (giant ? 1.26 : 1)
    p.torso[0] -= 0.078 * this.forward * w
    p.torso[1] -= stride * 0.18
    p.torso[2] += 0.056 * Math.sin(this.phase) * w - this.right * 0.072 * w
    p.head[1] += stride * 0.13
    p.right[2] += stride * 0.213
    p.left[2] -= stride * 0.22
    p.left[1] += stride * 0.052
    p.right[1] += w * 0.074 - stride * 0.055
    p.grip[2] += 0.16 * w + stride * 0.15
  }

  // A planted foot counteracts the root's travel at a constant rate.
  // Only ease the returning foot. Shorten stance for shorter legs.
  footprint(i: number, half = Math.PI / 2) {
    const phase = (this.phase + (1 - i) * Math.PI) % (2 * Math.PI)
    const swing = clamp((phase - 2 * half) / (2 * Math.PI - 2 * half))
    const reach = smooth(swing) * 2 * half
    const stride = (half - Math.min(phase, 2 * half) + reach) * this.travel * this.amount
    // Distance along the path from the nearest stationary footprint.
    const carry = (Math.max(0, phase - 2 * half) + reach - (swing > .5 ? 2 * Math.PI : 0))
      * this.travel * this.amount
    return { stride, up: Math.sin(Math.PI * swing) * this.amount, carry }
  }

  legs(rig: Rig, h: number, giant: boolean, tuck = 0, lead = 0, lift = 0) {
    // Short, wide sidesteps keep the guards' boots apart as they circle.
    const shuffle = Math.abs(this.right) * this.amount
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1
      const { stride, up } = this.footprint(i, giant ? 1.12 : 1.18 - .57 * shuffle)
      const z = side * (giant ? 0.184 : 0.153) * (1 - this.amount) - stride * this.forward
      const x = side * (giant ? 0.339 : 0.185 + .055 * shuffle) + stride * this.right
      const height = (giant ? 0.151 : 0.106) - h + up * (giant ? 0.201 : 0.155)
      const foot = mix3([x, height + lift, z + lead * side], [side * 0.21, -0.38, 0.048 + side * 0.125], tuck)
      rig.legs[i].pose(foot, [side * (giant ? 0.37 : 0.23), 0, -1],
        [-0.38 * up - 0.7 * tuck, -side * (0.28 - this.amount * 0.21), 0])
    }
  }
}

export function upperBody(rig: Rig, pose: Pose, giant: boolean) {
  rig.pelvis.position.y = pose.height
  rig.chest.rotation.set(...pose.torso, 'YXZ')
  rig.head.rotation.set(...pose.head, 'YXZ')
  rig.left.pose(pose.left, giant ? [-0.69, -0.35, 1] : [-0.16, -0.63, 1], giant ? [0.28, 0.15, 0.11] : [0, 0.43, 0])
  rig.right.pose(pose.right, dominantPole(pose), pose.grip)
}

function dominantPole(pose: Pose): XYZ {
  return [0.49, -0.5, pose.right[1] > 0.82 ? 0.64 : 1]
}
