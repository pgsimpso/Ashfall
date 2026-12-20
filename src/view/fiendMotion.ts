import type { Fiend } from '../art/fiend.ts'
import type { Duel } from '../game/duel.ts'
import { clamp, ramp } from '../game/math.ts'
import { attacks, staggerDuration } from '../game/moves.ts'
import { blend, Gait, sequence, upperBody, type Pose } from './motion.ts'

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
  height: 1.34, torso: [.23, -.57, .19], head: [-.33, .53, -.109],
  right: [.57, 1.72, -.124], grip: [.17, 1.38, .867], left: [-.848, .51, -1.126],
}
const slam: Pose = {
  height: 1.069, torso: [-.873, .423, -.116], head: [.316, -.26, .015],
  right: [.022, -.069, -1.63], grip: [0, 1.584, -2.069], left: [-1.161, .316, .26],
}
const rebound: Pose = {
  height: .955, torso: [-.95, .68, -.23], head: [.207, -.32, .14],
  right: [.024, .085, -1.54], grip: [.14, 1.57, -1.96], left: [-1.27, .497, .355],
}
const sweep: Pose = {
  height: 1.144, torso: [-0.25, -1.09, -0.215], head: [0.081, 0.94, 0.139],
  right: [1.137, 0.494, 0.687], grip: [0.047, -0.888, -1.406], left: [-0.097, 0.452, -1.271],
}
const swing: Pose = {
  height: 1.068, torso: [-0.377, 0.278, -0.081], head: [0.278, -0.23, 0],
  right: [.095, .132, -1.64], grip: [.042, 1.638, -1.682], left: [-1.165, .285, .243],
}
const across: Pose = {
  height: 1.116, torso: [-0.293, 1.03, 0.19], head: [0.214, -0.894, -0.117],
  right: [-0.945, 0.335, -1.042], grip: [0.01, 3.41, -1.62], left: [-0.376, 0.282, 1.149],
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

export class FiendMotion {
  readonly gait = new Gait()
  private previous?: Pose
  private altitude = 0
  private interrupted?: { pose: Pose; height: number }

  update(model: Fiend, duel: Duel, t: number, dt: number, endTime: number, f = duel.fiend) {
    const dead = f.health <= 0
    const gait = this.gait
    const idle = stance(t)
    if (this.previous && duel.events.some(e => e.foe === f &&
      (e.kind === 'stagger' || e.kind === 'rage' || e.kind === 'down' || e.kind === 'win'))) {
      this.interrupted = { pose: this.previous, height: this.altitude }
    }
    model.root.position.set(f.x, 0, f.z)
    model.root.rotation.y = -f.yaw
    gait.update(f, !dead && !f.attack && !f.stun && !duel.result, dt, true, 21)
    gait.walk(idle, true)
    let pose = idle, lead = 0, jump = 0, warning = 0, tuck = 0
    if (dead) {
      pose = sequence(endTime, [0, idle], [0.261, roar], [0.85, broken],
        [1.69, { ...broken, height: 0.51, torso: [-1.12, 0.19, 0.085] }])
      tuck = ramp(0.41, 1.28, endTime)
    } else if (f.stun > 0) {
      const t = staggerDuration - f.stun
      const weight = ramp(0.014, 0.23, t) * (1 - ramp(1.2, staggerDuration, t))
      pose = blend(idle, broken, weight)
      tuck = weight * 0.44
    } else if (f.attack) {
      const spec = attacks[f.attack]
      const time = f.time + (duel.result === 'lose' ? endTime : 0)
      const at = time - spec.contact, end = spec.duration - spec.contact
      warning = ramp(-0.48, -0.22, at) * (1 - ramp(0, 0.21, at))
      lead = ramp(-.33, 0, at) * (1 - ramp(.36, end - .21, at))
      switch (f.attack) {
        case 'leap':
        case 'slam':
          if (f.attack === 'leap') {
            const air = clamp(1 + at / .72)
            jump = 3.44 * air * (1 - air)
          }
          pose = sequence(at, [-spec.contact, idle], [-spec.contact + .268, coil],
            [-.45, windup], [-.252, cocked], [0, slam], [.126, rebound],
            [.39, { ...slam, height: 1.144, grip: [-.09, 1.488, -2.097] }], [end - .165, idle])
          break
        case 'sweep':
          pose = sequence(at, [-spec.contact, idle], [-.424, coil], [-.239, sweep],
            [0, swing], [.207, across], [.36, { ...across, height: 1.22 }], [end - .094, idle])
          break
        case 'return':
          lead = 1 - ramp(.17, end - .24, at)
          pose = sequence(at, [-spec.contact, { ...across, height: 1.22 }], [-.234, across],
            [0, swing], [.236, sweep], [.464, coil], [end - .12, idle])
          break
        case 'rage':
        case 'nova':
          lead = 0
          pose = sequence(at, [-spec.contact, idle], [-spec.contact + .343, broken],
            [-.67, { ...roar, height: 1.21, torso: [.039, -.12, .13] }],
            [-.253, roar], [0, plant], [.37, { ...plant, head: [.42, -.11, .06] }], [end - .15, idle])
          break
      }
    }

    // A lantern hit can break even a mid-air swing. Fall out of that pose
    // instead of snapping the weapon and both feet back to the idle stance.
    if (this.interrupted) {
      const age = dead ? endTime : f.stun > 0 ? staggerDuration - f.stun : f.attack === 'rage' ? f.time : 1
      if (age < 0.37) {
        pose = blend(this.interrupted.pose, pose, ramp(0, 0.18, age))
        jump = Math.max(0, this.interrupted.height - 7 * age * age)
      } else this.interrupted = undefined
    }
    this.previous = pose
    this.altitude = jump
    if (f.flinch > 0 && !dead && !duel.result) {
      const weight = Math.sin((1 - f.flinch / 0.24) * Math.PI)
      pose.torso[0] += 0.144 * weight
      pose.head[0] += 0.238 * weight
      pose.torso[2] -= 0.114 * weight
    }
    upperBody(model, pose, true)
    model.pelvis.position.y += jump
    // Lift the leading knee into a lunge and fold the trailing leg in flight.
    for (let i = 0; i < 2; i++) {
      const side = i * 2 - 1
      const { stride, up } = gait.footprint(i, 1.21)
      const strideLift = Math.sin(Math.PI * lead)
      const lift = .18 * up + (i ? .031 : .16) * strideLift + jump * (i ? .27 : .49)
      const reach = .184 * (1 - gait.amount) + .27 * lead
      const z = side * reach - stride + tuck * .44 + jump * (i ? .36 : -.27)
      model.legs[i].pose([side * (.261 + .075 * lead), .151 - pose.height + lift, z],
        [side * .32, 0, -1], [-.35 * up - .69 * tuck - jump * (i ? .78 : .14), -side * .19, 0])
    }
    model.blaze.visible = f.phase === 2 || dead
    model.furnace.intensity = 0.28 + 0.06 * Math.sin(7 * t) + 0.62 * warning + 0.38 * (f.phase - 1)
    model.weapon.power.visible = warning > 0.08
    model.weapon.aura.material.opacity = warning
    model.weapon.light.intensity = warning * 11
  }
}
