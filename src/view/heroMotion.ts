import { Quaternion, Vector3 } from 'three'
import type { Investigator } from '../art/investigator.ts'
import { tau } from '../art/model.ts'
import { angleDelta, clamp, lerp, ramp } from '../game/math.ts'
import { gestureDuration, type Parish } from '../game/parish.ts'
import { actions, comboWindow } from '../game/moves.ts'
import type { Duel } from '../game/duel.ts'
import { blend, Gait, mix3, sequence, upperBody, type Pose } from './motion.ts'

function stance(t: number): Pose {
  const breath = Math.sin(t * 2.3)
  return {
    height: 0.926 + 0.005 * breath, torso: [-0.147 + 0.016 * breath, 0.123, -0.029], head: [0.08, -0.156, 0.018],
    left: [-0.411, -0.061 + 0.014 * breath, -0.23], right: [0.383, -0.122 + 0.014 * breath, -0.144],
    grip: [0.13, 1.075, -2.09 + breath * 0.039],
  }
}

const cock: Pose = {
  height: 0.867, torso: [-0.18, -0.88, -0.16], head: [0.1, 0.68, 0],
  left: [-0.33, 0.32, -0.64], right: [0.74, 0.66, 0.18], grip: [0.21, -0.74, -0.91],
}
const ready: Pose = {
  height: 0.942, torso: [-0.083, -0.673, 0.036], head: [0.043, -0.737, -0.071],
  left: [-0.47, 0.144, -0.49], right: [0.506, 0.148, 0.124], grip: [0.018, 1.49, -0.795],
}
const slash: Pose = {
  height: 0.808, torso: [-0.37, 0.46, 0.08], head: [0.26, -0.45, 0],
  left: [-0.72, 0.19, 0.23], right: [0.09, 0.538, -0.978], grip: [-0.19, 1.55, -1.39],
}
const cross: Pose = {
  height: 0.837, torso: [-0.28, 1.015, 0.165], head: [0.13, -0.8, -0.03],
  left: [-0.46, 0.055, 0.45], right: [-0.472, 0.321, -0.672], grip: [-0.42, 3.21, -1.788],
}
const raised: Pose = {
  height: 0.979, torso: [0.151, -0.515, 0.176], head: [-0.201, 0.46, 0],
  left: [-0.48, 0.542, -0.63], right: [0.392, 1.124, 0.073], grip: [0.173, 1.45, 0.997],
}
const chop: Pose = {
  height: 0.784, torso: [-0.59, 0.291, -0.073], head: [0.46, -0.261, 0],
  left: [-0.69, 0.083, -0.048], right: [0.088, 0.482, -1.06], grip: [0.04, 1.6, -1.687],
}
const low: Pose = {
  height: 0.727, torso: [-0.786, 0.476, -0.117], head: [0.54, -0.408, 0],
  left: [-0.764, 0.27, 0.127], right: [-0.086, 0.067, -0.94], grip: [0, 1.87, -2.472],
}
const tuck: Pose = {
  height: 0.648, torso: [-0.984, 0.018, -0.32], head: [-0.53, 0.016, 0.04],
  left: [-0.39, 0.152, -0.522], right: [0.37, 0.185, -0.44], grip: [0, -1.4, -2],
}
const hurt: Pose = {
  height: 0.804, torso: [0.45, -0.44, 0.18], head: [0.23, 0, 0.33],
  left: [-0.681, 0.115, 0.433], right: [0.576, -0.021, 0.183], grip: [-0.15, 0.84, -1.985],
}
const fallen: Pose = {
  height: 0.364, torso: [-1.3, 0.13, 0.21], head: [-0.38, -0.12, -0.19],
  left: [-0.387, -0.144, -0.665], right: [0.387, -0.148, -0.631], grip: [0, 0.76, -1.58],
}
const kneeling: Pose = {
  height: 0.526, torso: [-0.32, 0.06, 0.045], head: [-0.32, -0.03, 0],
  left: [-0.45, 0.048, -0.37], right: [0.377, 0.167, -0.42], grip: [0.08, 1.25, -2.14],
}
const examine: Pose = {
  height: 0.526, torso: [-0.65, -0.141, -0.08], head: [-0.19, 0.16, -0.05],
  left: [-0.29, 0.019, -0.814], right: [0.421, 0.018, -0.649], grip: [0.04, 1.48, -1.80],
}

function footwork(model: Investigator, gait: Gait, height: number, fold: number, lead: number, kneel: number) {
  const { amount, forward, right, travel } = gait
  // Contact begins on the footfall cue. Move the boot back at ground speed
  // until toe-off, then carry it past the planted leg to the next footprint.
  const half = 0.95 - 0.48 * Math.abs(right)
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1
    const phase = (gait.phase + (i === 0 ? Math.PI : 0)) % tau
    const swing = ramp(2 * half, tau, phase)
    const up = Math.sin(Math.PI * swing) * amount
    const stride = (half - Math.min(phase, 2 * half) + swing * 2 * half) * travel * amount
    const x = side * 0.185 + stride * right / model.root.scale.x
    const z = side * (0.153 * (1 - amount * Math.abs(forward)) + lead) - stride * forward / model.root.scale.z
    const target = mix3([x, 0.106 - height + up * 0.19, z], [side * 0.21, -0.38, 0.048 + side * 0.125], fold)
    // The front boot steps out. The rear boot rolls onto its toe and the
    // right knee bears the weight as the lamp reaches down.
    const tilt = i * kneel * 1.17
    const ankle = 0.106 * Math.cos(tilt) + 0.216 * Math.sin(tilt)
    target[0] = lerp(target[0], side * 0.215, kneel)
    target[1] += ankle - 0.106 + (1 - i) * 0.084 * Math.sin(Math.PI * kneel)
    target[2] = lerp(target[2], i === 0 ? -0.434 : 0.287, kneel)
    model.legs[i].pose(target, [side * 0.23 - i * 0.38 * kneel, 0, -1],
      [-0.38 * up - 0.7 * fold - tilt, -side * (0.28 - amount * 0.21), 0])
  }
}

export class HeroMotion {
  readonly gait = new Gait()
  private readonly axis = new Vector3()
  private previous?: Pose
  private windup?: Pose
  private shoulder = 0
  private interrupted?: Pose
  private readonly tilt = new Quaternion()

  update(model: Investigator, duel: Duel, t: number, dt: number, endTime: number, parish?: Parish) {
    const h = duel.hero
    const active = h.action
    const gait = this.gait
    gait.update(h, !active && !duel.result, dt)
    // Raise the axe for the opening line. Any input blends straight into play.
    const turn = duel.kind === 'roam' || duel.regular ? 0
      : ramp(0.03, 0.32, duel.elapsed) * (1 - ramp(0.64, 1.07, duel.elapsed))
    const idle = blend(stance(t), ready, turn * (1 - gait.amount))
    gait.walk(idle)
    model.root.position.set(h.x, 0, h.z)
    model.root.rotation.y = -h.yaw
    if (duel.events.some(event => event.kind === 'damage')) {
      this.interrupted = this.previous
      this.tilt.copy(model.pelvis.quaternion)
    }
    model.pelvis.quaternion.identity()
    let pose = idle, fold = 0, lead = 0, cast = 0, roll = 0, kneel = 0
    // A buffered return or cleave starts in the last rendered follow-through.
    // Keep the simulator's contact frame even when recovery is cancelled.
    if (duel.events.some(event => event.kind === 'action')) this.windup = this.previous
    if (!active) this.windup = undefined
    const start = this.windup ?? idle
    if (active && duel.result !== 'lose') {
      const { contact, duration } = actions[active]
      const time = h.time + (duel.result === 'win' ? endTime : 0)
      const at = time - contact, end = duration - contact
      const weight = ramp(0, 0.16, time) * (1 - ramp(duration - 0.23, duration, time))
      switch (active) {
        case 'light':
          pose = sequence(at, [-contact, start], [-0.089, cock], [0, slash], [0.09, cross],
            [end, blend(cross, idle, 0.35)])
          lead = weight * 0.157
          break
        case 'return':
          pose = sequence(at, [-contact, start], [-0.106, cross], [0, { ...slash, grip: [0.36, 1.55, -1.62] }],
            [0.097, cock], [end, blend(cock, idle, 0.35)])
          lead = -0.194 * weight
          break
        case 'heavy':
        case 'cleave':
          pose = sequence(at, [-contact, start], [-0.131, raised], [0, chop], [0.101, low],
            [end * 0.52, low], [end, idle])
          lead = 0.205 * weight
          break
        case 'roll': {
          fold = ramp(0, 0.111, time) * (1 - ramp(0.345, 0.507, time))
          roll = tau * ramp(0.013, 0.462, time)
          const dir = angleDelta(h.yaw, h.rollYaw)
          model.pelvis.quaternion.setFromAxisAngle(this.axis.set(Math.cos(dir), 0, Math.sin(dir)), -roll)
          pose = blend(time < 0.111 ? start : idle, tuck, fold)
          // Roll over the nearest shoulder, keeping the helmet off the floor.
          // Hold the same side when lock-on resumes turning during recovery.
          if (time < 0.345) {
            const angle = Math.atan(Math.tan(dir + tuck.torso[2]))
            this.shoulder = (Math.sign(angle) || 1) * Math.max(0, 0.96 - Math.abs(angle))
          }
          pose.torso[1] += this.shoulder * fold
          pose.height += 0.108 * fold * (0.5 - 0.5 * Math.cos(roll))
          break
        }
        case 'burst': {
          const draw: Pose = { ...cock, left: [-0.374, 0.767, -0.24], right: [0.52, -0.04, 0.19], grip: [0, 1, -1.96] }
          const release: Pose = {
            height: 0.894, torso: [-0.29, -0.91, -0.109], head: [0.23, 0.713, 0.089],
            left: [-0.426, 0.984, -0.812], right: [0.628, 0.101, 0.401], grip: [0.17, 0.12, -1.849],
          }
          pose = sequence(at, [-contact, start], [-0.115, draw], [0, release], [0.219, release], [end, idle])
          cast = weight
          lead = weight * 0.131
          break
        }
        case 'heal':
          pose = blend(time < 0.39 ? start : idle, { ...idle, torso: [0.12, -0.22, 0], head: [0.34, 0.16, 0],
            left: [-0.177, 0.622, -0.284], right: [0.445, -0.1, 0], grip: [0.14, 1.02, -1.98] },
          ramp(0, 0.39, time) * (1 - ramp(0.69, duration, time)))
          break
        case 'hurt':
          pose = blend(idle, hurt, ramp(0, 0.09, time) * (1 - ramp(0.126, duration, time)))
          break
      }
      if (duel.result === 'win') pose = blend(pose, idle, ramp(duration, duration + 0.2, time))
    } else if (duel.result === 'lose') {
      pose = sequence(endTime, [0, idle], [0.21, hurt], [0.52, { ...hurt, height: 0.58 }], [1.37, fallen])
      fold = ramp(0.25, 0.99, endTime)
    } else if (parish?.gesture) {
      const elapsed = gestureDuration - parish.gesture
      kneel = ramp(0, 0.41, elapsed) * ramp(0, 0.37, parish.gesture)
      const reach = parish.inspect ? ramp(0.23, 0.59, elapsed) * ramp(0.24, 0.59, parish.gesture) : 0
      pose = blend(idle, blend(kneeling, examine, reach), kneel)
    } else if (h.combo && h.comboTime > 0) {
      pose = blend(idle, h.combo === 1 ? cross : cock, 0.65 * ramp(comboWindow / 2, comboWindow, h.comboTime))
    }

    if (this.interrupted && active === 'hurt') {
      const weight = ramp(0, 0.145, duel.result === 'lose' ? endTime : h.time)
      pose = blend(this.interrupted, pose, weight)
      model.pelvis.quaternion.slerp(this.tilt, 1 - weight)
    } else this.interrupted = undefined
    this.previous = pose
    upperBody(model, pose, false)
    footwork(model, gait, pose.height, fold, lead, kneel)
    model.mantle(h.yaw, dt, gait.amount, gait.right, fold)
    model.tails.rotation.x = -0.071 - gait.amount * (0.23 + Math.sin(gait.phase * 2.1) * 0.092) - fold * 0.18 + kneel * 0.54
    model.tails.rotation.z = gait.amount * Math.sin(gait.phase) * 0.09
    const { lamp, axe } = model
    lamp.hanger.rotation.set(-0.66 * fold - cast * 0.633 - 0.25 * gait.amount * Math.cos(gait.phase), 0,
      Math.sin(t * 1.9) * 0.059 + 0.2 * Math.sin(gait.phase) * gait.amount)
    const power = 0.23 + 0.76 * clamp(h.focus) + cast * 2.4
    lamp.light.intensity = 1.67 * power
    lamp.glass.opacity = 0.124 * power
    lamp.aura.material.opacity = power
    lamp.core.visible = h.focus > 0 || cast > 0
    axe.light.intensity = 2.3 + 0.21 * Math.sin(12 * t) + 0.17 * Math.cos(21.5 * t)
    for (const fire of axe.fires) fire.material.uniforms.drift.value = -gait.amount * 0.24
  }
}
