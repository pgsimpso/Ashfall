import { Euler, Vector3, type Object3D } from 'three'
import type { Materials } from '../art/materials.ts'
import type { XYZ } from '../art/model.ts'
import type { Rig } from '../art/rig.ts'
import { watch } from '../art/watch.ts'
import type { Duel, Foe } from '../game/duel.ts'
import { watchRounds } from '../game/layout.ts'
import { angleDelta, clamp, distance, lerp, ramp } from '../game/math.ts'
import { actions, attacks, staggerDuration, type Attack } from '../game/moves.ts'
import { watchBlocks } from '../game/watch.ts'
import { take } from './capture.ts'
import { blend, Gait, mix3, upperBody, type Pose } from './motion.ts'

// The shaft points along +Y in the fist. Elevation zero levels the point.
const grip = (bearing: number, elevation: number): XYZ => [elevation - Math.PI / 2, -bearing, 0]

function stance(t: number, choir: boolean): Pose {
  const breath = Math.sin(t * (choir ? 2.1 : 1.73))
  return choir ? {
    height: .974 + .006 * breath, torso: [-.073 + .02 * breath, -.17, .032], head: [.034, .16, -.1],
    right: [.426, .16 + .018 * breath, -.25], grip: grip(.21, 1.24 + .03 * breath),
    left: [-.37, -.068 + .021 * breath, -.273],
  } : {
    height: .951 + .009 * breath, torso: [-.194 + .025 * breath, -.33, .015], head: [.132, .27, .032],
    right: [.365, .101 + .024 * breath, -.31], grip: grip(-1.06, .431 + .042 * breath),
    left: [-.29, .365, -.566],
  }
}

// Carry the diver's shaft low across both hips. The cantor leaves his free
// hand loose and trails the bill outside his thigh until he hears a threat.
function carry(t: number, choir: boolean, turn: number): Pose {
  const breath = Math.sin(t * (choir ? 1.56 : 1.25))
  const glance = .15 * Math.sin(.9 * t) - .29 * turn
  return choir ? {
    height: .973 + .004 * breath, torso: [-.031, -.06 - .135 * turn, .015],
    head: [-.05 + .035 * breath, .06 + glance, -.03],
    right: [.457, -.067 + .012 * breath, -.127], grip: grip(.135, .54 + .022 * breath),
    left: [-.32, -.135, -.062],
  } : {
    height: .971 + .006 * breath, torso: [-.085, -.174 - .113 * turn, -.018],
    head: [.046 + .023 * breath, .168 + glance, .016],
    right: [.402, -.013 + .016 * breath, -.34], grip: grip(-1.289, .078 + .032 * breath),
    left: [-.226, .054, -.515],
  }
}

class WatchGait extends Gait {
  turn = 0
  private weight = 0
  private feet: { x: number; z: number; yaw: number }[] = []
  private raised = -1
  private elapsed = 0
  private duration = 0
  private strideX = 0
  private strideZ = 0

  // Brake into a watch stop or pivot on one foot. Keep each planted sole
  // anchored in the world until the other boot arrives.
  patrol(model: Rig, f: Foe, dt: number, rest: number, offset: Vector3) {
    const route = f.kind === 'watch' || f.kind === 'choir' ? watchRounds[f.kind] : undefined
    const speed = Math.hypot(f.vx, f.vz)
    const onRoute = route?.floor(f) && speed <= route.pace + .01
    const turning = f.alerted && this.feet.length && !f.attack && !f.stun && speed < .1 && Math.abs(this.turn) > .11
    const weight = onRoute ? (turning ? 1 : rest) : 0
    this.weight += clamp(weight - this.weight, -8 * dt, 4 * dt)
    if (!this.weight) {
      this.feet.length = 0
      this.raised = -1
      this.strideX = this.strideZ = 0
      return
    }
    // Finish the current footfall at patrol pace. A recoil impulse or the
    // first tick of pursuit must not retarget an almost-planted boot.
    const advancing = onRoute && !f.alerted && !f.stun && f.health > 0
    const change = 3.5 * dt
    this.strideX += clamp((advancing ? f.vx : 0) - this.strideX, -change, change)
    this.strideZ += clamp((advancing ? f.vz : 0) - this.strideZ, -change, change)
    const walking = ramp(.08, .88, Math.hypot(this.strideX, this.strideZ))
    const yaw = f.yaw + (turning ? .425 : .24) * this.turn * (1 - walking)
    const c = Math.cos(yaw), s = Math.sin(yaw)
    // Predict the next heel strike, aiming half a step beyond the hips.
    const target = (i: number, lead: number) => {
      const side = i * 2 - 1, z = .153 * (1 - walking)
      return { x: f.x + lead * this.strideX + side * (.185 * c - z * s),
        z: f.z + lead * this.strideZ + side * (.185 * s + z * c), yaw }
    }
    if (!this.feet.length || distance(f, this.feet[0]) > 2) {
      this.feet = [target(0, .24), target(1, -.24)]
      this.raised = -1
    }
    if (this.weight > .5) this.step = 0
    if (this.raised < 0) {
      const left = distance(this.feet[0], target(0, .24))
      const right = distance(this.feet[1], target(1, .24))
      if (Math.max(left, right) > .047) {
        this.raised = left > right ? 0 : 1
        this.duration = turning ? .2 : lerp(.3, .5, walking)
        this.elapsed = 0
      }
    }
    if (this.raised >= 0) {
      this.elapsed = clamp(this.elapsed + dt / this.duration)
      // Match the walk capture to the stepping boot on the next frame.
      if (this.weight === 1) this.phase = (this.raised + this.elapsed) * Math.PI
    }
    for (let i = 0; i < 2; i++) {
      const side = i * 2 - 1, from = this.feet[i], leg = model.legs[i]
      let boot = from, lift = 0
      if (this.raised === i) {
        const to = target(i, this.duration * (1 - this.elapsed) + .24)
        const u = ramp(0, 1, this.elapsed)
        boot = { x: lerp(from.x, to.x, u), z: lerp(from.z, to.z, u),
          yaw: from.yaw + angleDelta(from.yaw, to.yaw) * u }
        lift = Math.sin(Math.PI * this.elapsed)
        if (this.elapsed > .9999) {
          this.feet[i] = to
          this.raised = -1
          if (this.weight > .5) this.step = side
        }
      }
      const plant = model.pelvis.worldToLocal(offset.set(boot.x, .106 + (.076 + .038 * walking) * lift, boot.z)).toArray()
      const foot = this.weight === 1 ? plant : mix3(
        model.pelvis.worldToLocal(leg.end.getWorldPosition(offset)).toArray(), plant, this.weight)
      leg.pose(foot, [side * .23, 0, -1], [-.195 * lift * this.weight,
        angleDelta(boot.yaw, f.yaw) * this.weight - side * (.28 - .21 * this.amount), 0])
    }
  }
}

const braceShaft: Pose = {
  height: .846, torso: [-.183, -.106, -.023], head: [-.074, .098, .15],
  right: [.353, .368, -.532], grip: grip(-1.551, .366), left: [-.28, .59, -.548],
}
const parry: Pose = {
  height: .913, torso: [-.208, .516, -.142], head: [.077, -.497, .231],
  right: [.176, .276, -.674], grip: grip(-1.21, .94), left: [-.411, .457, -.482],
}
const stagger: Pose = {
  height: .633, torso: [-.774, .228, .183], head: [-.194, -.132, -.19],
  right: [.456, -.047, -.668], grip: grip(1.15, -.289), left: [-.412, -.199, -.802],
}
const fallen: Pose = {
  height: .34, torso: [-1.369, .272, .23], head: [-.351, -.244, .12],
  right: [.382, -.202, -.853], grip: grip(1.287, -.032), left: [-.561, -.21, -.642],
}
// Fold a low carry forward on the same side through stagger and death.
// Swinging to the other side would drive the rear spike through the ribs.
const lowStagger: Pose = { ...stagger, grip: grip(-.56, -.209) }
const lowFall: Pose = { ...fallen, grip: grip(-1.287, -.032) }

// CMU 02_08 is a continuous forehand and return. Keep the same wrist,
// shoulders and support hand through the cut between the two attacks.
const angleOf = ([x, , z]: XYZ) => Math.atan2(x, -z)
// The longer bill crosses the centre line earlier than a short sword.
const sword = (frame: number) => ({ frame, angle: angleOf(take('sword', frame).right) })
const open = sword(140), cut = sword(223), bind = sword(276), back = sword(366), finish = sword(456)

function bill(attack: Attack, at: number) {
  const reverse = attack === 'return'
  const hit = reverse ? back : cut
  const outside = reverse ? finish : open
  // Ease into and out of the strike, playing through impact at about
  // twice the source rate even when the windups differ in length.
  const span = at < 0 ? attacks[attack].contact : reverse ? .62 : .36
  const from = (at < 0) !== reverse ? outside : bind
  const framesPerSecond = reverse ? 218 : 240
  const power = framesPerSecond * span / Math.abs(hit.frame - from.frame)
  const frame = lerp(from.frame, hit.frame, clamp(1 - Math.abs(at) / span) ** power)
  const c = take('sword', frame)
  const delta = angleOf(c.right) - hit.angle
  const extent = delta > 0 ? outside.angle - hit.angle : hit.angle - bind.angle
  const turn = clamp(delta / extent, -1, 1)
  const drive = Math.cos(turn * Math.PI / 2) ** 2
  const high = attack === 'hook' ? Math.max(0, turn) : 0
  // Extend the original close-held sword arc for a long pole. Keep the
  // crossed grip forward of the breastplate and the shaft clear of the arm.
  const radius = lerp(.604 + .39 * Math.hypot(c.right[0], c.right[2]), 1.136, drive)
  const bearing = .102 + turn * (1.27 + .47 * turn)
  const pose: Pose = {
    height: c.height * 1.044 - .102 - drive * .061 + .047 * high,
    torso: [c.torso[0] - .304 - drive * .539 + .259 * high,
      lerp(c.torso[1], .483, drive), c.torso[2] + c.bank * .49 + high * .118],
    head: [c.head[0] * .65 - .103 + drive * .356, c.head[1] * .54 - .56 * c.torso[1] - .379 * drive, c.head[2]],
    left: [c.left[0] * 1.1 - .118 - .173 * drive, c.left[1] * .926, c.left[2] * 1.43 + drive * .59],
    right: [radius * Math.sin(bearing), lerp(.132 + c.right[1] * .75 + high * .578, .309, drive),
      -radius * Math.cos(bearing)],
    grip: grip(2.026 * turn - .055, -.07 + turn * .211 + high * .615),
  }
  return { pose, shift: c.sway * .406 * (1 - drive), lean: .071 * turn }
}

// CMU 14_01: withdraw the fist to frame 1391, then accelerate out of the
// crouch. Compensate for the pole's rear spike as it passes the ribs.
const chamber = take('jab', 1392).right[2]
const punch = take('jab', 1410).right[2]

function thrust(attack: Attack, at: number) {
  const long = attack === 'harpoon'
  const draw = long ? .847 : .466
  const release = long ? .242 : .187
  const frame = at < -release ? lerp(1360, 1391, clamp((at + draw) / (draw - release)))
    : at < 0 ? lerp(1391, 1410, 1 + at / release) : lerp(1410, 1450, clamp(at / (long ? .304 : .273)))
  const c = take('jab', frame)
  const extension = clamp((c.right[2] - chamber) / (punch - chamber)) * ramp(1387, 1398, frame)
  const side = 1 - extension
  const pose: Pose = {
    height: 1.044 * c.height - (long ? .142 : .063) - extension * .117,
    torso: [c.torso[0] - (long ? .307 : .128) - extension * (long ? .308 : .238),
      c.torso[1] - .202 - .899 * side, c.torso[2] + c.bank * .48 - .093],
    head: [c.head[0] + (long ? .367 : .161) + .336 * extension, c.head[1] + .175 + .896 * side, c.head[2]],
    left: [c.left[0] * 1.45 - .142 * extension, c.left[1] * .826, c.left[2] + .69 * extension - .448],
    right: [lerp(Math.max(.471, c.right[0] + .185), long ? .18 : .206, extension),
      c.right[1] - .231, c.right[2] * (long ? 1.31 : .949) + .482 * side],
    grip: grip(lerp(-.315, long ? -.107 : -.122, extension), (long ? -.021 : -.047) + (c.right[1] - .56) * 1.21 * extension),
  }
  return { pose, shift: c.sway * side * .83, lean: .063 * side }
}

// Pin the planted boot by subtracting the same travel used by the simulation.
// On a long harpoon bound both boots leave the floor. Short steps transfer
// weight across the feet, with the forward boot settling first.
type Step = { u: number; stride: number; weight: number }

function lunge(model: Rig, { u, stride, weight }: Step, jump: number) {
  const travel = ramp(0, 1, u)
  const swing = .48 + .25 * ramp(.3, 1.38, stride)
  const reach = ramp(.05, .5, stride)
  const hips = model.pelvis.position
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1
    const step = clamp((u - i * (1 - swing)) / swing)
    const lift = Math.sin(Math.PI * step) * reach * weight
    const z = side * .153 + stride * (travel - ramp(0, 1, step)) * weight
    model.legs[i].pose([side * .185 - hips.x, .106 - hips.y + .136 * lift + .265 * jump, z - hips.z],
      [side * .23, 0, -1], [-.316 * lift, -side * .28, 0])
  }
}

export function createWatch(scene: Object3D, m: Materials, clock: { value: number }, choir: boolean) {
  const { model, target, hem, tabs, adjust } = watch(scene, m, choir)
  let gait = new WatchGait()
  let attention = 0, facing = 0, resets = 0
  const offset = new Vector3(), orientation = new Euler()
  let previous: {
    foe: Foe; dead: boolean; stunned: boolean; pose: Pose; step?: Step; lowCarry: boolean
    slide: number; shift: number; lean: number; jump: number; brace: number
  } | undefined
  let interrupted: typeof previous
  let block = 0

  function update(duel: Duel, t: number, dt: number, endTime: number, f = duel.fiend) {
    const dead = f.health <= 0
    const alert = dead || !duel.inWorld || f.alerted || !!f.attack || f.stun > 0
    if (previous?.foe !== f || duel.worldResets !== resets) {
      // Resting at a lamp resets the existing foe in place.
      if (previous) gait = new WatchGait()
      previous = interrupted = undefined
      block = 0
      resets = duel.worldResets
      facing = f.yaw
      attention = Number(alert)
    }
    if (duel.hitStop > 0 && !duel.result) dt = 0
    model.root.position.set(f.x, 0, f.z)
    model.root.rotation.y = -f.yaw
    gait.update(f, !dead && !f.attack && !f.stun && !duel.result, dt, false, f.attack ? 24 : 14)
    attention = clamp(attention + dt * (alert ? 1 / .204 : -1 / .73))
    const rest = ramp(1, 0, attention)
    const spin = dt > 0 ? clamp(angleDelta(facing, f.yaw) / (dt * 1.8), -1, 1) : 0
    gait.turn = lerp(gait.turn, spin, 1 - Math.exp(-12 * dt))
    facing = f.yaw
    const guard = stance(t, choir)
    const idle = rest ? blend(guard, carry(t, choir, gait.turn), rest) : guard
    gait.walk(idle)
    idle.right[2] -= .16 * gait.amount * Math.cos(gait.phase)
    idle.grip[2] = 0
    if (rest) {
      // The load damps the measured wrist swing. Let the free arm swing.
      idle.right[2] = lerp(idle.right[2], (choir ? -.127 : -.34) + .32 * (gait.sample.right[2] + .07), gait.amount * rest)
      idle.torso[2] -= .041 * gait.turn * rest
      idle.height -= (.029 * gait.amount + .021 * Math.abs(gait.turn)) * rest
    }
    let pose = idle, warning = 0, slide = 0, fold = 0, jump = 0
    let shift = 0, lean = 0, step: Step | undefined, committed = 0
    let brace = choir ? 0 : 1
    const stunned = f.stun > 0
    let lowCarry = rest > 0
    if (dead || stunned) {
      // Keep the last rendered stride even when the simulation has already
      // cleared the attack. Capture once, including a kill during stagger.
      if (previous?.foe !== f) interrupted = undefined
      else if (dead !== previous.dead || stunned !== previous.stunned) interrupted = previous
      const age = dead ? endTime : staggerDuration - f.stun
      const drop = ramp(0, .205, age)
      const recovery = dead ? 0 : ramp(1.11, staggerDuration, age)
      brace *= recovery
      if (interrupted && drop < 1) {
        const weight = 1 - drop
        slide = interrupted.slide * weight
        shift = interrupted.shift * weight
        lean = interrupted.lean * weight
        jump = interrupted.jump * weight
        brace += interrupted.brace * weight
        if (interrupted.step) step = { ...interrupted.step, weight: interrupted.step.weight * weight }
      }
      lowCarry = interrupted?.lowCarry ?? lowCarry
      pose = blend(interrupted?.pose ?? idle, lowCarry ? lowStagger : stagger, drop)
      pose = dead ? blend(pose, lowCarry ? lowFall : fallen, ramp(.26, .91, age)) : blend(pose, idle, recovery)
      fold = dead ? ramp(.21, .79, age) : 0
    } else if (f.attack) {
      const spec = attacks[f.attack]
      const time = f.time + (duel.result === 'lose' ? endTime : 0)
      const at = time - spec.contact, end = spec.duration - spec.contact
      const reverse = f.attack === 'return'
      const long = f.attack === 'harpoon'
      const thrusting = long || f.attack === 'jab'
      const recover = f.followUp ? 0 : ramp(thrusting ? .148 : .229, end, at)
      const ready = reverse ? 1 : ramp(0, f.attack === 'jab' ? .25 : .398, time)
      const weight = ready * (1 - recover)
      const swing = thrusting ? thrust(f.attack, at) : bill(f.attack, at)
      pose = blend(idle, swing.pose, weight)
      const plant = reverse ? weight : weight * ramp(.128, .283, time)
      shift = swing.shift * plant
      lean = swing.lean * plant
      brace *= 1 - weight
      const span = long ? .48 : .33
      if (time > .128 || reverse) step = { u: clamp(1 + at / span), stride: Math.min(f.stride, 1.38), weight: 1 }
      committed = 1 - ramp(0, .145, Math.abs(at))
      warning = ramp(long ? -.66 : -.45, -.244, at) * (1 - ramp(0, .179, at))
      if (long) jump = Math.sin(Math.PI * (step?.u ?? 0)) * ramp(.81, 3.45, f.stride)
      if (!thrusting) slide = (.42 - (reverse ? .07 * ramp(0, .3, time) : 0)) * weight
    }
    // A guard can begin an attack on the same tick a burst lands. Ease
    // the polearm out of the block even in that transition.
    const braced = block > 0
    block = dead || f.stun ? 0 : Math.max(0, block - dt * 9)
    if (duel.hero.action === 'burst' && !duel.result && duel.targetable(f) && watchBlocks(f, duel.hero)) {
      const at = duel.hero.time - actions.burst.contact
      // A surprise hit itself raises the alarm, too late to start a parry.
      if (at < 0 || braced) block = ramp(-actions.burst.contact, -.044, at) * (1 - ramp(.033, .234, at))
    }
    if (block > 0) {
      pose = blend(pose, choir ? parry : braceShaft, block)
      if (!choir) brace = Math.max(brace, block)
    }
    if (f.flinch > 0 && !dead && !duel.result) {
      const age = .24 - f.flinch
      const recoil = ramp(0, .046, age) * (1 - ramp(.051, .24, age))
      const direction = duel.hero.action === 'return' ? -1 : 1
      const free = recoil * (1 - committed)
      pose.height -= .06 * free
      pose.torso[0] += .218 * free
      pose.head[0] += .309 * recoil
      pose.head[1] -= .269 * direction * recoil
      pose.torso[2] -= .209 * direction * free
      pose.grip[1] += lerp(.163 * direction, -.421, block) * free
      pose.right[1] += .082 * free
    }
    previous = { foe: f, dead, stunned, pose, step, slide, shift, lean, jump, brace, lowCarry }
    upperBody(model, pose, false)
    // The diver cradles the harpoon in both hands, releasing the forward
    // grip to counterbalance the lunge. IK keeps the glove on the shaft.
    if (brace > 0) {
      offset.set(0, .662, 0).applyEuler(orientation.set(...pose.grip, 'YXZ'))
      const [x, y, z] = pose.right
      const hand = mix3(pose.left, [x + offset.x, y + offset.y, z + offset.z], brace)
      model.left.pose(hand, [-.49, -.65, .91], mix3([0, .43, 0], pose.grip, brace))
    }
    model.pelvis.position.set(shift, pose.height + .204 * jump, lean)
    if (step) lunge(model, step, jump)
    else {
      gait.legs(model, pose.height, false, fold)
      gait.patrol(model, f, dt, rest, offset)
    }
    adjust(slide, warning)
    hem.rotation.x = -.08 - gait.amount * (.19 + .082 * Math.cos(2 * gait.phase)) + lean - .37 * jump
    hem.rotation.z = .057 * gait.amount * Math.sin(gait.phase) + .014 * Math.sin(clock.value * 1.7)
    for (let i = 0; i < tabs.length; i++) {
      const { lower, upper } = model.legs[i]
      const knee = offset.copy(lower.position).applyQuaternion(upper.quaternion)
      tabs[i].rotation.x = Math.max(.09, Math.atan2(-knee.z - .025, -knee.y)) * (1 - fold)
    }
    return gait.step
  }
  return { model, target, update, get gait() { return gait } }
}
