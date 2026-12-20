import { Quaternion, Vector3 } from 'three'
import type { Investigator } from '../art/investigator.ts'
import { angleDelta, clamp, distance, lerp, ramp } from '../game/math.ts'
import { gestureDuration, type Parish } from '../game/parish.ts'
import { actions, comboWindow } from '../game/moves.ts'
import type { Duel } from '../game/duel.ts'
import { crowding, lungeFor, recovery, shorten, swing } from './axeMotion.ts'
import { footwork, liftAxe, stairContact, type Boot, type Lunge, type Recoil } from './heroFeet.ts'
import { dodge, rollHeight, type Dodge } from './heroRoll.ts'
import { blend, curve, Gait, upperBody, type Pose } from './motion.ts'

function stance(t: number): Pose {
  const breath = Math.sin(t * 2.3)
  return {
    height: 0.926 + 0.005 * breath, torso: [-0.115 + 0.016 * breath, 0.106, -0.029], head: [0.056, -0.115, 0.018],
    left: [-.417, -.048 + .012 * breath, -.232], right: [0.34, -0.101 + 0.012 * breath, -0.168],
    grip: [0.13, 1.075, -2.02 + breath * 0.032],
  }
}

const guard: Pose = {
  height: .853, torso: [-.242, -.307, -.068], head: [.116, .283, .052],
  left: [-.352, .171, -.527], right: [.424, .157, -.163], grip: [.166, .927, -.831],
}
const ready: Pose = {
  height: 0.942, torso: [-0.083, -0.673, 0.036], head: [0.043, -0.737, -0.071],
  left: [-0.47, 0.144, -0.49], right: [0.506, 0.148, 0.124], grip: [0.018, 1.49, -0.795],
}
const hurt: Pose = {
  height: 0.804, torso: [0.45, -0.44, 0.18], head: [0.23, 0, 0.33],
  left: [-0.681, 0.115, 0.433], right: [0.576, -0.021, 0.183], grip: [-0.15, 0.84, -1.985],
}
const down: Pose = {
  height: .499, torso: [-.456, -.228, -.084], head: [-.213, .132, .095],
  left: [-.516, .067, -.492], right: [.505, -.091, -.421], grip: [.735, 1.153, -1.798],
}
const fallen: Pose = {
  height: .487, torso: [-1.414, .175, .191], head: [-.485, -.189, -.216],
  left: [-.483, -.294, -.723], right: [.424, -.42, -.741], grip: [1.52, 1.31, -1.572],
}
const kneeling: Pose = {
  height: 0.526, torso: [-0.32, 0.06, 0.045], head: [-0.32, -0.03, 0],
  left: [-0.45, 0.048, -0.37], right: [0.377, 0.167, -0.42], grip: [0.08, 1.25, -2.14],
}
const examine: Pose = {
  height: 0.526, torso: [-0.65, -0.141, -0.08], head: [-0.19, 0.16, -0.05],
  left: [-0.29, 0.019, -0.814], right: [0.421, 0.018, -0.649], grip: [0.04, 1.48, -1.80],
}

export class HeroMotion {
  readonly gait = new Gait()
  private pressure = 0
  private planted?: number
  private engagement = 0
  private readonly anchor = new Vector3()
  private readonly axis = new Vector3()
  private boots: Boot[] = []
  private pushOff?: Boot[]
  private readonly hips = new Vector3()
  private previous?: Pose
  private windup?: Pose
  private readonly normal = new Vector3()
  private rollAngle = 0
  private landed = false
  private rolling = false
  private swingX = 0
  private swingZ = 0
  private readonly tilt = new Quaternion()
  private readonly slope = new Quaternion()

  private locomotion(duel: Duel, t: number, dt: number, onSteps: number) {
    const h = duel.hero, gait = this.gait
    // Raise the axe for the opening line. Any input blends straight into play.
    const turn = duel.kind === 'roam' || duel.regular ? 0
      : ramp(0.03, 0.32, duel.elapsed) * (1 - ramp(0.64, 1.07, duel.elapsed))
    const threat = duel.locked && !duel.result ? 1 - ramp(3.5, 7.5, distance(h, duel.fiend)) : 0
    this.engagement = lerp(this.engagement, threat, 1 - Math.exp(-dt * 8))
    const balance = blend(stance(t), guard, this.engagement * (.917 - .59 * gait.amount))
    balance.left[2] += .037 * Math.sin(t * 2.8) * this.engagement
    balance.right[1] += .029 * Math.cos(t * 2.3) * this.engagement
    const idle = blend(balance, ready, turn * (1 - gait.amount))
    gait.walk(idle)
    const { amount: w, sample: m, run, sprint } = gait
    const drive = clamp((m.right[2] + .16) * 4.94, -1, 1)
    idle.height -= sprint * .011
    idle.torso[0] -= .146 * sprint * gait.forward
    idle.torso[1] += .133 * gait.right * w + .42 * (m.torso[1] + .052) * sprint
    idle.torso[2] -= .065 * gait.right * w
    idle.head[0] += .17 * sprint * gait.forward
    idle.head[1] -= .145 * gait.right * w + .34 * (m.torso[1] + .052) * sprint
    // Route the bare-handed runner's arm swing outside the thigh armour.
    // The lantern rides high on its bail, the longer axe trails the elbow.
    const pump = run * w
    idle.left[0] = lerp(idle.left[0], -.437 + .41 * (m.left[0] + .157), pump)
    idle.left[0] -= (.084 + .086 * Math.abs(gait.right)) * w
    idle.left[1] = lerp(idle.left[1], m.left[1] * .81 - .072 + .087 * sprint, pump) + .04 * onSteps
    idle.left[2] = lerp(idle.left[2], m.left[2] * 1.62 + .124, pump)
    idle.right[0] = lerp(idle.right[0], .404 + .63 * (m.right[0] - .235), pump)
    idle.right[1] = lerp(idle.right[1], m.right[1] * 1.25 - .054 + .12 * sprint, pump) + .095 * onSteps
    idle.right[2] = lerp(idle.right[2], m.right[2] * 1.47 + .031, pump)
    idle.elbowL = [m.elbowL[0] - .104, m.elbowL[1], m.elbowL[2]]
    idle.elbowR = [m.elbowR[0] + .093, m.elbowR[1], m.elbowR[2]]
    idle.elbows = .88 * w
    idle.grip[1] += .352 * sprint * drive
    idle.grip[2] += .25 * onSteps + (.113 - .334 * drive) * sprint
    return { idle, sprint }
  }

  update(model: Investigator, duel: Duel, t: number, dt: number, endTime: number, parish?: Parish) {
    const h = duel.hero
    const active = h.action
    const gait = this.gait
    gait.update(h, !active && !duel.result, dt, false, 24)
    if (active || duel.result) gait.step = 0
    const stairs = stairContact(h, parish)
    const onSteps = stairs?.amount ?? 0
    const { idle, sprint } = this.locomotion(duel, t, dt, onSteps)
    const begins = duel.events.some(event => event.kind === 'action')
    const damage = duel.events.some(event => event.kind === 'damage')
    if (begins || damage) {
      this.planted = undefined
      this.landed = false
      this.windup = this.previous
      this.pushOff = this.previous ? this.boots : undefined
      this.hips.copy(model.pelvis.position)
      if (this.previous) this.anchor.copy(model.root.position)
      else this.anchor.set(h.x, 0, h.z)
    }
    model.root.position.set(h.x, 0, h.z)
    model.root.rotation.y = -h.yaw
    if (active !== 'hurt') this.rolling = active === 'roll'
    const interrupted = active === 'hurt' && this.rolling
    const defeated = duel.result === 'lose'
    const blendTime = defeated ? endTime : h.time
    if (damage) {
      this.tilt.copy(model.pelvis.quaternion)
      // The tuck's supporting point may be the tank, lamp or either boot.
      // Start the reaction at the actual supported height.
      if (interrupted && this.previous) this.windup = { ...this.previous, height: this.hips.y }
    }
    // The hit freeze preserves an interrupted roll, including its foot
    // plants and tilt. Resume the reaction when simulation time advances.
    if (active === 'hurt' && !blendTime && this.previous) {
      if (interrupted && stairs) model.pelvis.position.y = rollHeight(model, model.root.up, 0, stairs)
      gait.step = 0
      return
    }
    const lastHeight = model.pelvis.position.y
    model.pelvis.quaternion.identity()
    model.pelvis.position.set(0, 0, 0)
    let lunge: Lunge | undefined, recoil: Recoil | undefined
    let pose = idle, fold = 0, lead = 0, cast = 0, kneel = 0
    let roll: Dodge | undefined
    let stepLift = 0
    this.normal.set(0, 1, 0)
    // A buffered return or cleave starts in the last rendered follow-through.
    // Keep the simulator's contact frame even when recovery is cancelled.
    if (!active) {
      this.windup = undefined
      this.pushOff = undefined
    }
    const start = this.windup ?? idle
    if (active && !defeated) {
      const { contact, duration } = actions[active]
      const time = h.time + (duel.result === 'win' ? endTime : 0)
      const at = time - contact, end = duration - contact
      const weight = ramp(0, clamp(contact, 0.1, 0.16), time) * (1 - ramp(duration - 0.19, duration, time))
      switch (active) {
        case 'light':
        case 'return':
        case 'heavy':
        case 'cleave': {
          pose = swing(active, time, start, idle)
          if (begins || time < contact || duel.events.some(e => e.kind === 'strike')) this.pressure = crowding(duel)
          shorten(pose, this.pressure, active, time)
          const advance = (h.x - this.anchor.x) * Math.sin(h.yaw) - (h.z - this.anchor.z) * Math.cos(h.yaw)
          lunge = lungeFor(active, time, advance, model.root.scale.z, this.planted)
          if (lunge.planted != null && this.planted == null) gait.step = active === 'return' ? -1 : 1
          this.planted = lunge.planted
          const shift = ramp(.35 * contact, contact, time)
          const recover = 1 - ramp(contact + .055, duration, time)
          const transfer = (active === 'return' ? -1 : 1) * (1 - onSteps * .7)
          model.pelvis.position.x = transfer * recover * (.122 * shift - .049 * ramp(0, .35 * contact, time))
            + lunge.sway * (1 - onSteps * .7)
          model.pelvis.position.z = (.053 * this.pressure - .067) * recover * shift
          break
        }
        case 'roll': {
          // Keep the same leading leg and axe side when lock-on resumes
          // turning in the last part of a dodge.
          if (begins || time < .29) this.rollAngle = angleDelta(h.yaw, h.rollYaw)
          roll = dodge(time / duration, this.rollAngle, start, idle)
          pose = roll.pose
          fold = roll.fold
          if (roll.phase >= .759 && !this.landed) {
            gait.step = roll.lead
            this.landed = true
          }
          model.pelvis.rotation.y = -roll.pivot
          model.pelvis.quaternion.multiply(this.slope.setFromAxisAngle(this.axis.set(roll.forward, 0, roll.side), -roll.spin))
          if (stairs) {
            // Align the rolling body to the average grade under its full
            // width. At the lower landing span both the flat and slope.
            const near = stairs.grade(h.z - .85), far = stairs.grade(h.z + .85)
            const slope = (far - near) / 1.7
            const { scale } = model.root
            const bank = ramp(0, .097, roll.phase) * (1 - ramp(.636, .748, roll.phase))
            const reach = roll.brace * onSteps
            pose.left[1] += .246 * reach
            pose.height += .163 * reach
            this.normal.set(-slope * scale.x * Math.sin(h.yaw), 1, -slope * scale.z * Math.cos(h.yaw))
              .lerp(model.root.up, 1 - bank).normalize()
            this.slope.setFromUnitVectors(model.root.up, this.normal)
            model.pelvis.quaternion.premultiply(this.slope)
            stepLift = bank * (Math.max(0, (near + far) / 2) + .078 * ramp(0, .2, Math.abs(slope)))
          }
          break
        }
        case 'burst': {
          const draw: Pose = {
            height: .766, torso: [-.379, .264, .117], head: [.256, -.205, -.127],
            left: [-.501, .542, -.228], right: [.491, .157, -.207], grip: [.074, 1.132, -1.799],
          }
          const release: Pose = {
            height: .874, torso: [-.42, -.802, -.143], head: [.294, .701, .084],
            left: [-.249, .853, -.954], right: [.578, .124, .333], grip: [.258, .29, -1.515],
          }
          pose = curve(at, [-contact, start], [-.109, draw], [0, release],
            [.074, { ...release, height: .764, torso: [-.49, -.96, -.24], left: [-.376, .949, -.782] }],
            [.202, { ...release, height: .793, left: [-.465, .675, -.669], right: [.623, .097, .144] }], [end, idle])
          cast = weight * (.693 + .54 * ramp(-.07, .024, at)) * (1 - ramp(.038, end, at))
          lead = weight * .134
          model.pelvis.position.x = -.081 * weight
          model.pelvis.position.z = .086 * weight * (1 - 1.71 * ramp(-.106, .028, at))
          break
        }
        case 'heal': {
          const raise: Pose = { ...idle, height: .844, torso: [-.174, .094, .066], head: [-.17, .087, .056],
            left: [-.474, .433, -.421], right: [.444, .101, -.189], grip: [.117, .766, -1.918] }
          const sip: Pose = { ...raise, height: .902, torso: [.089, -.216, -.092], head: [.207, .138, .02],
            left: [-.209, .678, -.318], right: [.461, -.013, .041] }
          pose = curve(at, [-contact, start], [-.322, raise], [-.161, sip],
            [0, { ...sip, torso: [.162, -.229, -.046], head: [.358, .155, .115], left: [-.17, .718, -.266] }],
            [.158, raise], [end, idle])
          break
        }
        case 'hurt': {
          const sin = Math.sin(h.yaw), cos = Math.cos(h.yaw)
          const strength = Math.max(.001, Math.hypot(h.pushX, h.pushZ))
          const side = (h.pushX * cos + h.pushZ * sin) / strength
          const back = (h.pushZ * cos - h.pushX * sin) / strength
          const dx = h.x - this.anchor.x, dz = h.z - this.anchor.z
          recoil = { time, side: Math.abs(side) > .5 ? Math.sign(side) : Math.sign(back) || 1,
            x: (dx * cos + dz * sin) / model.root.scale.x, z: (dz * cos - dx * sin) / model.root.scale.z }
          const flinch: Pose = { ...hurt, height: .804 - onSteps * .062, left: [-.681, .115 + .131 * onSteps, .433],
            torso: [.497 * back - .063, -.4 * back + .27 * side, .133 * back - .472 * side],
            head: [.374 * back, .112 * side, .147 - .325 * side] }
          const brace: Pose = { ...idle, height: .713, torso: [-.455, .194 * back, -.13 * side],
            head: [-.164, -.172 * back, .116 * side], right: [.525, .108, -.334], left: [-.556, .082, -.413] }
          pose = curve(time, [0, start], [.086, flinch], [.187, brace], [duration, idle])
          model.pelvis.position.x = .09 * side * weight
          model.pelvis.position.z = .072 * back * weight
          break
        }
      }
      if (duel.result === 'win') pose = blend(pose, idle, ramp(duration, duration + 0.2, time))
    } else if (defeated) {
      // Lose balance, buckle one knee at a time, then turn the axe flat
      // and let the weight of the pack carry the shoulders forward.
      pose = curve(endTime, [0, start], [.167, hurt], [.49, down],
        [.628, { ...down, height: .532, torso: [-.286, -.053, .103] }],
        [1.115, fallen], [1.34, { ...fallen, torso: [-1.536, .2, .214] }])
      fold = ramp(.356, 1.023, endTime)
      pose.left[1] += .26 * onSteps * ramp(.15, .65, endTime)
      pose.height += onSteps * .186 * ramp(.188, .481, endTime)
    } else if (parish?.gesture) {
      const elapsed = gestureDuration - parish.gesture
      kneel = ramp(0, 0.41, elapsed) * ramp(0, 0.37, parish.gesture)
      const reach = parish.inspect ? ramp(0.23, 0.59, elapsed) * ramp(0.24, 0.59, parish.gesture) : 0
      pose = blend(idle, blend(kneeling, examine, reach), kneel)
    } else if (h.combo && h.comboTime > 0) {
      pose = blend(idle, recovery(h.combo, idle), ramp(comboWindow / 2, comboWindow, h.comboTime))
    }

    if (!active && !defeated) {
      model.pelvis.position.x = gait.sample.sway * gait.amount * (1 - kneel)
    }
    if (this.windup && active === 'hurt') {
      model.pelvis.quaternion.slerp(this.tilt, 1 - ramp(0, .053, blendTime))
    }
    const transition = active && this.pushOff ? { feet: this.pushOff,
      weight: 1 - ramp(0, active === 'roll' ? .033 : .071, blendTime) } : undefined
    if (transition) model.pelvis.position.lerp(this.hips, transition.weight)
    // Guide the pommel around the ribs on any return from a cross-body
    // cut, including a flinch. In a dodge the knee is rising to meet it.
    const tuck = roll ? ramp(0, .074, roll.phase) : 0
    const crossing = 1 - ramp(.05, .34 + .085 * tuck, Math.abs(pose.right[0]))
    pose.right[2] -= Math.max(0, pose.right[2] + .58 + .07 * tuck) * crossing
    pose.right[1] += .15 * crossing * tuck
    // A brass lamp on a swinging bail trails the wrist briefly. Limit
    // its inward motion so the frame stays on the outside of the knee.
    const lag = this.previous && dt >= 0 && dt < .15 ? Math.exp(-dt * 12) : 0
    const hand = this.previous?.left ?? pose.left
    this.swingX = clamp(lag * (this.swingX + .92 * (hand[0] - pose.left[0])), -.282, .074)
    this.swingZ = clamp(lag * (this.swingZ + .97 * (pose.left[2] - hand[2])), -.329, .313)
    this.previous = pose
    if (stairs && (defeated || fold < 1)) {
      // Keep the downhill foot within leg reach in the overhead wind-up.
      const crouch = Math.max(0, pose.height - .86) * (lunge ? 1 : ramp(0, .1, Math.abs(lead)))
      const bend = onSteps * (1 - fold) * (.038 + .033 * gait.amount + crouch)
      pose = liftAxe(model, stairs, { ...pose, height: pose.height - bend }, defeated ? 0 : fold)
      if (lunge || (!active && h.comboTime > 0)) {
        const [x, y, z] = pose.left
        pose.left = [x, y + .065 * onSteps * (1 - ramp(.1, .262, y)), z]
      }
    }
    upperBody(model, pose, false)
    const hips = gait.amount * (1 - kneel) * (1 - onSteps) * (active ? 1 - ramp(0, .072, blendTime) : 1)
    model.shiftWeight(gait.sample.yaw * hips, gait.sample.bank * hips)
    this.boots = footwork(model, gait, { fold: roll?.fold ?? 0, lead, kneel, lunge, transition, roll, recoil,
      walk: !active && stairs && !kneel ? { dt, last: this.boots } : undefined,
      collapse: defeated ? endTime : 0 }, stairs)
    model.tails.rotation.x = -0.071 - gait.amount * (0.23 + Math.sin(gait.phase * 2.1) * 0.092) - fold * 0.18 + kneel * 0.54
    model.tails.rotation.z = gait.amount * Math.sin(gait.phase) * 0.09
    const { lamp, axe } = model
    const loose = (1 - fold) * (1 - kneel)
    // The lantern cannot swing in past the lifting knee.
    const swingLimit = .165 * gait.run * loose
    lamp.hanger.rotation.set(-(defeated ? 1.48 : .66) * fold - .633 * cast - .189 * gait.amount * Math.cos(gait.phase) + this.swingZ * loose,
      0, Math.sin(t * 1.9) * .059 + .137 * Math.sin(gait.phase) * gait.amount + this.swingX * loose - swingLimit - .104 * loose * (1 - ramp(.03, .32, pose.left[1])))
    if (roll && fold > 0) {
      const load = ramp(.088, .216, roll.phase) * (1 - ramp(.56, .719, roll.phase))
      model.pelvis.position.y = rollHeight(model, this.normal, load) + stepLift
    } else if (interrupted) {
      // A stair can stop supporting the rolling body a whole riser at a
      // time. Settle the weight over the next few frames of the flinch.
      if (blendTime < .071) model.pelvis.position.y = rollHeight(model, this.normal, 0, stairs)
      model.pelvis.position.y = Math.max(model.pelvis.position.y, lastHeight - 3.1 * dt)
    }
    model.mantle(h.yaw, dt, gait.amount, gait.right, fold, stairs)
    const power = 0.23 + 0.76 * clamp(h.focus) + cast * 2.4
    lamp.light.intensity = 1.67 * power
    lamp.glass.opacity = 0.124 * power
    lamp.aura.material.opacity = power
    lamp.core.visible = h.focus > 0 || cast > 0
    axe.light.intensity = 2.3 + 0.21 * Math.sin(12 * t) + 0.17 * Math.cos(21.5 * t)
    for (const fire of axe.fires) fire.material.uniforms.drift.value = -.31 * gait.amount - .139 * sprint
  }
}
