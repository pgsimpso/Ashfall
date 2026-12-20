import type { Fiend } from '../art/fiend.ts'
import type { XYZ } from '../art/model.ts'
import type { Duel } from '../game/duel.ts'
import { clamp, lerp, ramp } from '../game/math.ts'
import { attacks, staggerDuration } from '../game/moves.ts'
import { blend, Gait, mix3, sequence, upperBody, type Pose } from './motion.ts'

function stance(t: number): Pose {
  const breath = Math.sin(t * 2.45), sway = Math.sin(t * 1.47)
  return {
    height: 1.342 + breath * .012, torso: [-.122 + breath * .035, -.19 + sway * .045, -.039],
    head: [.029, .185 - sway * .04, .044],
    right: [.674, -.111 + breath * .041, -.49], grip: [-.09, .411, -1.967 + .063 * sway],
    left: [-.486 - .05 * sway, -.276 + breath * .053, -.589],
  }
}

const coil: Pose = {
  height: 1.101, torso: [-.38, -.67, -.186], head: [.166, .54, .119],
  right: [1.2, .327, .45], grip: [-.27, -.44, -1.871], left: [-.21, .35, -1.26],
}
const windup: Pose = {
  height: 1.161, torso: [0.13, -0.805, 0.204], head: [-0.26, 0.77, -0.177],
  right: [0.579, 1.467, 0.281], grip: [0.26, 1.39, 1.09], left: [-0.57, 0.643, -0.83],
}
const cocked: Pose = {
  height: 1.32, torso: [.335, -.57, .19], head: [-.42, .53, -.109],
  right: [.57, 1.72, -.124], grip: [.17, 1.38, .867], left: [-.848, .51, -1.126],
}
const slam: Pose = {
  height: 1.069, torso: [-.873, .423, -.116], head: [.316, -.26, .015],
  right: [.022, -.069, -1.63], grip: [0, 1.584, -2.069], left: [-1.161, .316, .26],
}
const rebound: Pose = {
  height: .836, torso: [-1.03, .68, -.23], head: [.207, -.32, .14],
  right: [.024, .114, -1.54], grip: [.14, 1.57, -1.94], left: [-1.27, .497, .355],
}
const sweep: Pose = {
  height: 1.144, torso: [-0.25, -1.09, -0.215], head: [0.081, 0.94, 0.139],
  right: [1.137, 0.494, 0.687], grip: [0.047, -0.888, -1.406], left: [-0.097, 0.452, -1.271],
}
const swing: Pose = {
  height: 1.042, torso: [-.495, .358, -.118], head: [.31, -.23, 0],
  right: [.026, .18, -1.73], grip: [.043, 1.63, -1.61], left: [-1.165, .285, .243],
}
const across: Pose = {
  height: 1.116, torso: [-0.293, 1.03, 0.19], head: [0.214, -0.894, -0.117],
  right: [-0.945, 0.335, -1.042], grip: [0.01, 3.41, -1.62], left: [-0.376, 0.282, 1.149],
}
const reverse: Pose = { ...across, height: 1.137, torso: [-.205, .91, .28], grip: [.043, 3.63, -1.25] }
const drop: Pose = {
  height: 1.076, torso: [-.462, .53, .18], head: [.19, -.46, -.14],
  right: [-.39, -.18, -.98], grip: [.08, 2.94, -1.949], left: [-.77, .21, .31],
}
const roar: Pose = {
  height: 1.372, torso: [0.228, 0.015, 0], head: [0.437, 0.041, -0.012],
  right: [1.274, 1.12, 0.17], grip: [0.15, 0.046, -1.092], left: [-1.354, 1.031, 0.261],
}
const plant: Pose = {
  height: 1.006, torso: [-0.633, 0.042, 0], head: [0.142, -0.015, 0.013],
  right: [0.406, 0.651, -1.218], grip: [-0.29, 1.66, -2.903], left: [-0.433, -0.419, -1.245],
}
const broken: Pose = {
  height: .932, torso: [-0.687, 0.203, -0.177], head: [-0.326, -0.031, 0.132],
  right: [0.845, -0.175, -0.765], grip: [-0.048, 0.207, -1.881], left: [-0.652, -0.484, -0.967],
}

// Shoulders turn before the arm accelerates. The heavy head of the mace
// trails the hand until the very last instant, then carries on past it.
function release(at: number, duration: number, from: Pose, contact: Pose) {
  const u = clamp(at / duration + 1)
  const pose = blend(from, contact, ramp(-duration, -.032, at))
  const hand = u ** 1.55
  pose.right = mix3(from.right, contact.right, hand)
  pose.grip = mix3(from.grip, contact.grip, u ** 2.25)
  if (contact === swing) swingArc(pose, from, hand)
  return pose
}

// Carry the mace around the ribs on both sides of a horizontal strike.
function swingArc(pose: Pose, outer: Pose, weight: number) {
  const angle = lerp(Math.atan2(outer.right[0], -outer.right[2]), .015, weight)
  const radius = lerp(Math.hypot(outer.right[0], outer.right[2]), 1.73, weight)
  pose.right[0] = radius * Math.sin(angle)
  pose.right[2] = -radius * Math.cos(angle)
}

type Frame = { pose: Pose; jump: number; shift: number; depth: number; twist: number; tuck: number; feet: XYZ[] }

export class FiendMotion {
  readonly gait = new Gait()
  private previous?: Frame
  private interrupted?: Frame

  update(model: Fiend, duel: Duel, t: number, dt: number, endTime: number, f = duel.fiend) {
    const dead = f.health <= 0
    const gait = this.gait
    const idle = stance(t)
    if (duel.events.some(e => e.foe === f &&
      (e.kind === 'stagger' || e.kind === 'rage' || e.kind === 'down' || e.kind === 'win'))) {
      this.interrupted = this.previous
    }
    model.root.position.set(f.x, 0, f.z)
    model.root.rotation.y = -f.yaw
    gait.update(f, !dead && !f.attack && !f.stun && !duel.result, dt, true, 21)
    gait.walk(idle, true)
    let pose = idle, jump = 0, warning = 0, tuck = 0
    let shift = 0, depth = 0, twist = 0
    const feet: XYZ[] = model.legs.map((_, i) => {
      const { stride, up } = gait.footprint(i, 1.21)
      return [(i * 2 - 1) * .261 + stride * gait.right, .18 * up,
        (i * 2 - 1) * .184 * (1 - gait.amount) - stride * gait.forward]
    })
    if (dead) {
      pose = sequence(endTime, [0, idle], [.227, roar], [.72, broken],
        [1.53, { ...broken, height: .51, torso: [-1.12, .19, .085] }])
      tuck = ramp(.41, 1.28, endTime)
      depth = .14 * ramp(0, .18, endTime) - .26 * tuck
    } else if (f.stun > 0) {
      const age = staggerDuration - f.stun
      const weight = ramp(.079, .37, age) * (1 - ramp(1.08, staggerDuration, age))
      pose = blend(idle, broken, weight)
      pose.torso[0] += .34 * Math.sin(Math.PI * ramp(0, .276, age))
      depth = .17 * Math.sin(Math.PI * ramp(0, .38, age)) - .082 * weight
      tuck = weight * .44
    } else if (f.attack) {
      const spec = attacks[f.attack]
      const time = f.time + (duel.result === 'lose' ? endTime : 0)
      const at = time - spec.contact, end = spec.duration - spec.contact
      warning = ramp(-.48, -.22, at) * (1 - ramp(0, .21, at))
      const leap = f.attack === 'leap'
      const back = f.attack === 'return'
      const lateral = back || f.attack === 'sweep'
      if (leap || lateral || f.attack === 'slam') {
        const load = back ? 1 : ramp(-spec.contact, leap ? -.81 : -.41, at)
        const drive = ramp(-.35, -.043, at)
        const recover = 1 - ramp(.366, end - .07, at)
        const side = back ? -1 : 1
        shift = side * (.142 * load * (1 - drive) - .099 * drive * recover)
        depth = .105 * load * (1 - drive) - (lateral ? .244 : .034) * drive * recover
        twist = side * (-.245 * load * (1 - drive) + (lateral ? .245 : .054) * ramp(0, .168, at) * recover)
        if (back) {
          // Continue from the exact sweep follow-through at +.36 s.
          shift = lerp(-.099, shift, ramp(-spec.contact, -.361, at))
          depth = lerp(-.244, depth, ramp(-spec.contact, -.321, at))
        }
        for (const [i, foot] of feet.entries()) {
          // Each planted boot cancels the root's forward movement. Alternate
          // the lead and trailing steps, then bring the feet back one by one.
          const advance = leap ? ramp(-.68, -.025, at) : i ? ramp(-.163, .066, at) : ramp(-.369, -.163, at)
          const reset = ramp(.38 + i * .188, .558 + i * .188, at)
          const spread = (back ? 1 : advance) * (1 - reset)
          const lift = Math.sin(Math.PI * advance)
          foot[0] += (i ? 1 : -1) * .104 * spread
          foot[1] += (leap ? 0 : i ? .169 : .259) * lift + .105 * Math.sin(Math.PI * reset)
          foot[2] += (i ? 1 : -1) * .095 * spread
          if (!leap) foot[2] += f.stride * (ramp(-.33, 0, at) - advance)
        }
      }
      switch (f.attack) {
        case 'leap':
        case 'slam': {
          if (leap) {
            const air = clamp(1 + at / .72)
            jump = 5.24 * air * (1 - air)
            feet[0][1] += .43 * jump
            feet[0][2] -= .33 * jump
            feet[1][1] += .21 * jump
            feet[1][2] += .466 * jump
          }
          const releaseTime = leap ? .253 : .226
          if (at < -releaseTime) {
            pose = leap
              ? sequence(at, [-spec.contact, idle], [-.855, { ...coil, height: .864 }],
                [-.714, { ...windup, height: 1.306 }], [-releaseTime, cocked])
              : sequence(at, [-spec.contact, idle], [-.681, coil], [-.437, windup], [-releaseTime, cocked])
          } else if (at < 0) pose = release(at, releaseTime, cocked, slam)
          else pose = sequence(at, [0, slam], [.102, rebound],
            [.334, { ...slam, height: 1.093, grip: [-.09, 1.488, -2.097] }],
            [.568, { ...slam, torso: [-.768, .274, -.162] }], [end - .092, idle])
          // Drop the weight over the leading knee before the shoulders follow.
          if (!leap && at < 0) pose.height = lerp(pose.height, slam.height, ramp(-.287, -.109, at))
          break
        }
        case 'sweep':
          if (at < -.218) pose = sequence(at, [-spec.contact, idle], [-.46, coil], [-.218, sweep])
          else if (at < 0) pose = release(at, .218, sweep, swing)
          else pose = sequence(at, [0, swing], [.15, across], [.36, reverse], [.552, drop], [end - .032, idle])
          if (at >= 0 && at < .15) swingArc(pose, across, (1 - at / .15) ** 2)
          break
        case 'return':
          if (at < -.201) pose = sequence(at, [-spec.contact, reverse], [-.201, across])
          else if (at < 0) pose = release(at, .201, across, swing)
          else pose = sequence(at, [0, swing], [.197, sweep], [.49, coil], [end - .092, idle])
          if (at >= 0 && at < .197) swingArc(pose, sweep, (1 - at / .197) ** 2)
          break
        case 'rage':
        case 'nova':
          pose = sequence(at, [-spec.contact, idle], [-spec.contact + .343, broken],
            [-.67, { ...roar, height: 1.21, torso: [.039, -.12, .13] }],
            [-.253, roar], [0, plant], [.37, { ...plant, head: [.42, -.11, .06] }], [end - .15, idle])
          break
      }
    }

    if (f.flinch > 0 && !dead && !duel.result) {
      const weight = Math.sin((1 - f.flinch / .24) * Math.PI)
      pose.torso[0] += .144 * weight
      pose.head[0] += .238 * weight
      pose.torso[2] -= .114 * weight
    }
    // Interrupt the full silhouette, including both feet. A lantern hit at
    // the apex must still carry the airborne weight back down to the floor.
    const prev = this.interrupted
    if (prev) {
      const age = dead ? endTime : f.stun > 0 ? staggerDuration - f.stun : f.attack === 'rage' ? f.time : 1
      if (age < .46) {
        const w = ramp(0, .192, age)
        pose = blend(prev.pose, pose, w)
        shift = lerp(prev.shift, shift, w)
        depth = lerp(prev.depth, depth, w)
        twist = lerp(prev.twist, twist, w)
        tuck = lerp(prev.tuck, tuck, w)
        jump = Math.max(0, prev.jump - 7 * age * age)
        for (const i of [0, 1]) feet[i] = mix3(prev.feet[i], feet[i], w)
      } else this.interrupted = undefined
    }
    this.previous = { pose, jump, shift, depth, twist, tuck, feet }
    upperBody(model, pose, true)
    model.pelvis.position.set(shift, pose.height + jump, depth)
    model.pelvis.rotation.y = twist
    // Undo the hip pivot at the feet to keep pressure on the same patch of floor.
    const c = Math.cos(twist), s = Math.sin(twist)
    for (const [i, [x, lift, z]] of feet.entries()) {
      const side = i * 2 - 1
      const dx = x - shift, dz = z - depth + tuck * .44
      model.legs[i].pose([c * dx - s * dz, .151 - pose.height + lift, s * dx + c * dz],
        [side * .32, 0, -1], [-1.13 * lift - .69 * tuck - jump * (i ? .58 : -.22), -side * .19 - twist, 0])
    }
    model.blaze.visible = f.phase === 2 || dead
    model.furnace.intensity = 0.28 + 0.06 * Math.sin(7 * t) + 0.62 * warning + 0.38 * (f.phase - 1)
    model.weapon.power.visible = warning > 0.08
    model.weapon.aura.material.opacity = warning
    model.weapon.light.intensity = warning * 11
  }
}
