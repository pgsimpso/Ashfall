import type { Fiend } from '../art/fiend.ts'
import type { Duel } from '../game/duel.ts'
import { clamp, ramp } from '../game/math.ts'
import { attacks, staggerDuration } from '../game/moves.ts'
import { blend, Gait, sequence, upperBody, type Pose } from './motion.ts'

function stance(t: number): Pose {
  const breath = Math.sin(t * 2.1)
  return {
    height: 1.261 + breath * 0.01, torso: [-0.154 + breath * 0.03, 0.179, 0.03], head: [0.062, -0.156, -0.038],
    right: [0.566, 0.046 + breath * 0.037, -0.47], grip: [-0.13, 0.45, -1.65 + 0.032 * breath],
    left: [-0.695, -0.129 + breath * 0.021, -0.46],
  }
}

const windup: Pose = {
  height: 1.161, torso: [0.13, -0.805, 0.204], head: [-0.26, 0.77, -0.177],
  right: [0.579, 1.467, 0.281], grip: [0.26, 1.39, 1.09], left: [-0.57, 0.643, -0.83],
}
const slam: Pose = {
  height: 0.972, torso: [-0.824, 0.36, -0.13], head: [0.274, -0.27, 0.034],
  right: [0.035, -0.078, -1.21], grip: [0, 1.71, -2.025], left: [-0.984, 0.222, 0.181],
}
const sweep: Pose = {
  height: 1.144, torso: [-0.25, -1.09, -0.215], head: [0.081, 0.94, 0.139],
  right: [1.137, 0.494, 0.687], grip: [0.047, -0.888, -1.406], left: [-0.097, 0.452, -1.271],
}
const swing: Pose = {
  height: 1.068, torso: [-0.377, 0.278, -0.081], head: [0.278, -0.23, 0],
  right: [0.134, 0.175, -1.39], grip: [0.042, 1.69, -1.682], left: [-0.956, 0.321, 0.194],
}
const across: Pose = {
  height: 1.116, torso: [-0.293, 1.03, 0.19], head: [0.214, -0.894, -0.117],
  right: [-0.945, 0.335, -1.042], grip: [0.01, 3.41, -1.62], left: [-0.376, 0.282, 1.149],
}
const roar: Pose = {
  height: 1.319, torso: [0.228, 0.015, 0], head: [0.437, 0.041, -0.012],
  right: [1.274, 1.12, 0.17], grip: [0.15, 0.046, -1.092], left: [-1.354, 1.031, 0.261],
}
const plant: Pose = {
  height: 0.967, torso: [-0.633, 0.042, 0], head: [0.142, -0.015, 0.013],
  right: [0.406, 0.618, -1.218], grip: [-0.29, 1.66, -2.96], left: [-0.433, -0.419, -1.245],
}
const broken: Pose = {
  height: 0.873, torso: [-0.687, 0.203, -0.177], head: [-0.326, -0.031, 0.132],
  right: [0.845, -0.175, -0.765], grip: [-0.048, 0.207, -1.881], left: [-0.652, -0.484, -0.967],
}

export class FiendMotion {
  readonly gait = new Gait()
  private previous?: Pose
  private altitude = 0
  private interrupted?: { pose: Pose; height: number }

  update(model: Fiend, duel: Duel, t: number, dt: number, endTime: number) {
    const f = duel.fiend
    const gait = this.gait
    const idle = stance(t)
    if (this.previous && duel.events.some(e => e.kind === 'stagger' || e.kind === 'rage' || e.kind === 'win')) {
      this.interrupted = { pose: this.previous, height: this.altitude }
    }
    model.root.position.set(f.x, 0, f.z)
    model.root.rotation.y = -f.yaw
    gait.update(f, !f.attack && !f.stun && !duel.result, dt, true)
    gait.walk(idle, true)
    let pose = idle, lead = 0, jump = 0, warning = 0, tuck = 0
    if (duel.result === 'win') {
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
      lead = ramp(-0.54, 0, at) * (1 - ramp(0.31, end, at)) * 0.231
      switch (f.attack) {
        case 'leap':
        case 'lash':
        case 'jab':
        case 'slam':
          if (f.attack === 'leap') jump = Math.sin(Math.PI * clamp((at + 0.735) / 0.735)) * 0.86
          pose = sequence(at, [-spec.contact, idle], [-0.42, windup], [-0.201, windup],
            [0, slam], [0.416, slam], [end, idle])
          break
        case 'reap':
        case 'sweep':
          pose = sequence(at, [-spec.contact, idle], [-0.269, sweep], [-0.194, sweep],
            [0, swing], [0.185, across], [f.followUp ? end : 0.35, across], [end, idle])
          break
        case 'return':
          pose = sequence(at, [-spec.contact, across], [-0.193, across],
            [0, swing], [0.212, sweep], [end, idle])
          break
        case 'rage':
        case 'knell':
        case 'nova':
          lead = 0
          pose = sequence(at, [-spec.contact, idle], [-spec.contact + 0.343, broken], [-0.664, roar],
            [-0.271, roar], [0, plant], [0.43, plant], [end, idle])
          break
      }
    }

    // A lantern hit can break even a mid-air swing. Fall out of that pose
    // instead of snapping the weapon and both feet back to the idle stance.
    if (this.interrupted) {
      const age = duel.result === 'win' ? endTime : f.stun > 0 ? staggerDuration - f.stun : f.attack === 'rage' ? f.time : 1
      if (age < 0.37) {
        pose = blend(this.interrupted.pose, pose, ramp(0, 0.18, age))
        jump = Math.max(0, this.interrupted.height - 7 * age * age)
      } else this.interrupted = undefined
    }
    this.previous = pose
    this.altitude = jump
    if (f.flinch > 0 && !duel.result) {
      const weight = Math.sin((1 - f.flinch / 0.24) * Math.PI)
      pose.torso[0] += 0.144 * weight
      pose.head[0] += 0.238 * weight
      pose.torso[2] -= 0.114 * weight
    }
    upperBody(model, pose, true)
    model.pelvis.position.y += jump
    gait.legs(model, pose.height, true, tuck, lead, jump * 0.226)
    model.blaze.visible = f.phase === 2 || duel.result === 'win'
    model.furnace.intensity = 0.28 + 0.06 * Math.sin(7 * t) + 0.62 * warning + 0.38 * (f.phase - 1)
    model.weapon.power.visible = warning > 0.08
    model.weapon.aura.material.opacity = warning
    model.weapon.light.intensity = warning * 11
  }
}
