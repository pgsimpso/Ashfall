import { Euler, Quaternion, Vector3 } from 'three'
import type { Investigator } from '../art/investigator.ts'
import { tau, type XYZ } from '../art/model.ts'
import { descent, steps } from '../game/stairs.ts'
import { angleDelta, clamp, lerp, ramp } from '../game/math.ts'
import { gestureDuration, type Parish } from '../game/parish.ts'
import { actions, comboWindow } from '../game/moves.ts'
import type { Duel } from '../game/duel.ts'
import { blend, Gait, mix3, sequence, upperBody, type Pose } from './motion.ts'

function stance(t: number): Pose {
  const breath = Math.sin(t * 2.3)
  return {
    height: 0.926 + 0.005 * breath, torso: [-0.115 + 0.016 * breath, 0.106, -0.029], head: [0.056, -0.115, 0.018],
    left: [-0.372, -0.06 + 0.012 * breath, -0.213], right: [0.34, -0.101 + 0.012 * breath, -0.168],
    grip: [0.13, 1.075, -2.02 + breath * 0.032],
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
  // Keep the haft close to the ribs so neither the hook nor blade catches.
  left: [-0.354, 0.152, -0.508], right: [0.324, 0.15, -0.25], grip: [0, -1.684, -1.9],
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

function stairContact({ x, z }: Duel['hero'], parish?: Parish) {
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
const grip = new Euler()
const sample = new Vector3()
function liftAxe(model: Investigator, stairs: Stairs, pose: Pose, fold: number): Pose {
  const { flight } = stairs
  const { position, rotation, scale } = model.root
  const x = -Math.sin(rotation.y) * scale.x, z = Math.cos(rotation.y) * scale.z
  grip.set(...pose.grip, 'YXZ')
  let lift = 0
  for (const corner of blade) {
    sample.set(...corner).applyEuler(grip)
    sample.x += pose.right[0]
    sample.y += pose.right[1]
    sample.z += pose.right[2]
    sample.applyQuaternion(model.pelvis.quaternion)
    const at = position.z + sample.x * x + sample.z * z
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
  carry: number, fold: number) {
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
  const swing = ramp(.22, .65, up)
  let hold = carry
  if (tread < Math.max(flight.y1, flight.y2)) {
    const index = Math.floor((contact - flight.z1) / flight.run) + (uphill > 0 ? 1 : 0)
    const edge = flight.z1 + clamp(index, 0, flight.count) * flight.run
    const tilt = .03 * ramp(0, .045, fold)
    hold += uphill * Math.max(0, extent + tilt - uphill * (edge - centre + carry))
  }
  target[0] -= hold * (1 - swing) * x / (scale.x * scale.x)
  target[2] -= hold * (1 - swing) * z / (scale.z * scale.z)
  target[1] += lerp(tread - ground, grade(contact + carry) + .106, ramp(0, .32, up))
}

function footwork(model: Investigator, gait: Gait, fold: number, lead: number, kneel: number, stairs?: Stairs) {
  const { amount, forward, right } = gait
  const onSteps = stairs?.amount ?? 0
  const height = model.pelvis.position.y
  // Pull the heels up before rolling off a tread, then reach for the landing.
  const heel = onSteps * .116 * ramp(0, .125, fold) * (1 - ramp(.19, .76, fold))
  // Contact begins on the footfall cue. Move the boot back at ground speed
  // until toe-off, then carry it past the planted leg to the next footprint.
  const half = 0.95 - 0.48 * Math.abs(right) - onSteps * .29 * Math.abs(forward)
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1
    const { stride, up, carry } = gait.footprint(i, half)
    const x = side * 0.153 + stride * right / model.root.scale.x
    const stance = 0.136 * (1 - amount * Math.abs(forward)) + .04 * amount * Math.abs(right)
    const z = side * (stance + lead * (1 - .52 * onSteps)) - stride * forward / model.root.scale.z
    let target = mix3([x, 0.106 - height + up * 0.19, z], [side * 0.181, -0.33, 0.032 + side * 0.11], fold)
    // The front boot steps out. The rear boot rolls onto its toe and the
    // right knee bears the weight as the lamp reaches down.
    const tilt = i * kneel * 1.17
    const ankle = 0.106 * Math.cos(tilt) + 0.216 * Math.sin(tilt)
    target[0] = lerp(target[0], side * 0.215, kneel)
    target[1] += ankle - 0.106 + (1 - i) * 0.084 * Math.sin(Math.PI * kneel)
    target[2] = lerp(target[2], i === 0 ? -0.434 : 0.287, kneel)
    const yaw = -side * (0.28 - amount * 0.21)
    if (stairs && onSteps && fold < .35) {
      const vz = -forward * Math.cos(model.root.rotation.y) - right * Math.sin(model.root.rotation.y)
      const step: XYZ = [...target]
      plant(model, stairs, step, yaw, up, carry * vz * ramp(.65, 1, amount), fold)
      target = mix3(step, target, ramp(.13, .35, fold))
    }
    target[1] += heel
    model.legs[i].pose(target, [side * 0.23 - i * 0.38 * kneel, 0, -1],
      [-0.38 * up - 0.7 * fold - tilt, yaw, 0])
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
  private readonly slope = new Quaternion()

  update(model: Investigator, duel: Duel, t: number, dt: number, endTime: number, parish?: Parish) {
    const h = duel.hero
    const active = h.action
    const gait = this.gait
    gait.update(h, !active && !duel.result, dt, false, 24)
    // Raise the axe for the opening line. Any input blends straight into play.
    const turn = duel.kind === 'roam' || duel.regular ? 0
      : ramp(0.03, 0.32, duel.elapsed) * (1 - ramp(0.64, 1.07, duel.elapsed))
    const idle = blend(stance(t), ready, turn * (1 - gait.amount))
    gait.walk(idle)
    const stairs = stairContact(h, parish)
    const onSteps = stairs?.amount ?? 0
    const sprint = ramp(.30, .36, gait.travel) * gait.amount
    idle.torso[0] -= .14 * sprint * gait.forward
    idle.head[0] += .093 * sprint * gait.forward
    idle.left[1] += .116 * sprint + .04 * onSteps
    idle.right[1] += .093 * sprint + .095 * onSteps
    idle.grip[2] += .25 * onSteps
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
      const weight = ramp(0, clamp(contact, 0.1, 0.16), time) * (1 - ramp(duration - 0.19, duration, time))
      switch (active) {
        case 'light':
          pose = sequence(at, [-contact, start], [-contact * 0.54, cock], [0, slash], [0.073, cross],
            [end, blend(cross, idle, 0.35)])
          lead = weight * 0.157
          break
        case 'return':
          pose = sequence(at, [-contact, start], [-contact * 0.62, cross], [0, { ...slash, grip: [0.36, 1.55, -1.62] }],
            [0.083, cock], [end, blend(cock, idle, 0.35)])
          lead = -0.194 * weight
          break
        case 'heavy':
        case 'cleave':
          pose = sequence(at, [-contact, start], [-0.11, raised], [0, chop], [0.087, low],
            [end * 0.46, low], [end, idle])
          lead = 0.205 * weight
          break
        case 'roll': {
          const phase = time / duration
          fold = ramp(0, 0.18, phase) * (1 - ramp(0.64, 0.94, phase))
          roll = tau * ramp(0, 0.85, phase)
          const dir = angleDelta(h.yaw, h.rollYaw)
          model.pelvis.quaternion.setFromAxisAngle(this.axis.set(Math.cos(dir), 0, Math.sin(dir)), -roll)
          pose = blend(phase < 0.18 ? start : idle, tuck, fold)
          // Roll over the nearest shoulder, keeping the helmet off the floor.
          // Hold the same side when lock-on resumes turning during recovery.
          if (phase < 0.64) {
            const angle = Math.atan(Math.tan(dir + tuck.torso[2]))
            this.shoulder = (Math.sign(angle) || 1) * Math.max(0, 0.96 - Math.abs(angle))
          }
          pose.torso[1] += this.shoulder * fold
          pose.height += 0.108 * fold * (0.5 - 0.5 * Math.cos(roll))
          if (stairs) {
            // Align the rolling body to the average grade under its full
            // width. At the lower landing span both the flat and slope.
            const near = stairs.grade(h.z - .85), far = stairs.grade(h.z + .85)
            const slope = (far - near) / 1.7
            const { scale } = model.root
            const normal = this.axis.set(-slope * scale.x * Math.sin(h.yaw), 1, -slope * scale.z * Math.cos(h.yaw))
            const lift = Math.max(0, (near + far) / 2) + pose.height * (normal.length() - 1)
            this.slope.setFromUnitVectors(model.root.up, normal.lerp(model.root.up, 1 - fold).normalize())
            model.pelvis.quaternion.premultiply(this.slope)
            pose.height += fold * (lift + .078 * ramp(0, .2, Math.abs(slope)))
          }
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
    if (stairs && fold < 1) {
      // Keep the downhill foot within leg reach in the overhead wind-up.
      const lunge = Math.max(0, pose.height - .86) * ramp(0, .1, Math.abs(lead))
      const bend = onSteps * (1 - fold) * (.038 + .033 * gait.amount + lunge)
      pose = liftAxe(model, stairs, { ...pose, height: pose.height - bend }, fold)
    }
    upperBody(model, pose, false)
    footwork(model, gait, fold, lead, kneel, stairs)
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
