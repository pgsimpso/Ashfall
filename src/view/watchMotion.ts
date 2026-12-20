import { Euler, Vector3, type Object3D } from 'three'
import type { Materials } from '../art/materials.ts'
import type { XYZ } from '../art/model.ts'
import type { Rig } from '../art/rig.ts'
import { watch } from '../art/watch.ts'
import type { Duel, Foe } from '../game/duel.ts'
import { clamp, lerp, ramp } from '../game/math.ts'
import { actions, attacks, staggerDuration } from '../game/moves.ts'
import { watchBlocks } from '../game/watch.ts'
import { blend, Gait, mix3, sequence, upperBody, type Pose } from './motion.ts'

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

const braceShaft: Pose = {
  height: .846, torso: [-.183, -.106, -.023], head: [-.074, .098, .15],
  right: [.353, .368, -.532], grip: grip(-1.551, .366), left: [-.28, .59, -.548],
}
const parry: Pose = {
  height: .913, torso: [-.208, .516, -.142], head: [.077, -.497, .231],
  right: [.176, .276, -.674], grip: grip(-1.21, .94), left: [-.411, .457, -.482],
}
const draw: Pose = {
  height: .839, torso: [-.142, -.624, -.106], head: [.054, .54, .09],
  right: [.425, .322, .189], grip: grip(-.3, -.09), left: [-.192, .266, -.75],
}
const thrust: Pose = {
  height: .795, torso: [-.44, .45, -.142], head: [.32, -.37, .132],
  right: [.206, .32, -.784], grip: grip(-.122, -.047), left: [-.623, .383, .281],
}
const crouch: Pose = {
  height: .703, torso: [-.533, -.573, -.169], head: [.438, .535, .195],
  right: [.546, .42, .215], grip: grip(-.194, .036), left: [-.326, .214, -.955],
}
const pierce: Pose = {
  height: .724, torso: [-.677, .55, -.12], head: [.53, -.483, .112],
  right: [.18, .29, -1.091], grip: grip(-.107, -.021), left: [-.635, .523, .249],
}
const raised: Pose = {
  height: .953, torso: [.084, -.612, .163], head: [-.171, .517, -.135],
  right: [.514, 1.025, .216], grip: grip(2.225, .768), left: [-.183, .479, -.711],
}
const opened: Pose = {
  height: .88, torso: [-.238, -.966, -.17], head: [.173, .824, .171],
  right: [.822, .45, .277], grip: grip(2.15, .25), left: [-.165, .322, -.922],
}
const slash: Pose = {
  height: .814, torso: [-.626, .479, -.092], head: [.418, -.483, .073],
  right: [.116, .309, -1.132], grip: grip(-.055, -.07), left: [-.654, .385, .208],
}
const crossed: Pose = {
  height: .858, torso: [-.347, 1.159, .154], head: [.244, -.929, -.141],
  right: [-.682, .256, -.671], grip: grip(-2.08, -.137), left: [-.183, .431, .635],
}
// The low finish of the descending cut is also the start of the backswing.
const coil: Pose = {
  height: .774, torso: [-.488, .977, .213], head: [.304, -.817, -.183],
  right: [-.522, .163, -.658], grip: grip(-1.737, -.272), left: [-.283, .697, .399],
}
const stagger: Pose = {
  height: .633, torso: [-.774, .228, .183], head: [-.194, -.132, -.19],
  right: [.456, -.047, -.668], grip: grip(1.15, -.289), left: [-.412, -.199, -.802],
}
const fallen: Pose = {
  height: .34, torso: [-1.369, .272, .23], head: [-.351, -.244, .12],
  right: [.382, -.202, -.853], grip: grip(1.287, -.032), left: [-.561, -.21, -.642],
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
  const gait = new Gait()
  const offset = new Vector3(), orientation = new Euler()
  let previous: {
    foe: Foe; dead: boolean; stunned: boolean; pose: Pose; step?: Step
    slide: number; shift: number; lean: number; jump: number; brace: number
  } | undefined
  let interrupted: typeof previous
  let block = 0

  function update(duel: Duel, t: number, dt: number, endTime: number, f = duel.fiend) {
    const dead = f.health <= 0
    model.root.position.set(f.x, 0, f.z)
    model.root.rotation.y = -f.yaw
    gait.update(f, !dead && !f.attack && !f.stun && !duel.result, dt, false, f.attack ? 24 : 14)
    const idle = stance(t, choir)
    gait.walk(idle)
    idle.right[2] -= .16 * gait.amount * Math.cos(gait.phase)
    idle.grip[2] = 0
    let pose = idle, warning = 0, slide = 0, fold = 0, jump = 0
    let shift = 0, lean = 0, step: Step | undefined, committed = 0
    let brace = choir ? 0 : 1
    const stunned = f.stun > 0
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
      pose = blend(interrupted?.pose ?? idle, stagger, drop)
      pose = dead ? blend(pose, fallen, ramp(.26, .91, age)) : blend(pose, idle, recovery)
      fold = dead ? ramp(.21, .79, age) : 0
    } else if (f.attack) {
      const spec = attacks[f.attack]
      const time = f.time + (duel.result === 'lose' ? endTime : 0)
      const at = time - spec.contact, end = spec.duration - spec.contact
      const reverse = f.attack === 'return'
      const recover = f.followUp ? 0 : ramp(.199, end, at)
      const ready = reverse ? 1 : ramp(0, .234, time)
      const span = f.attack === 'harpoon' ? .48 : .33
      const load = ramp(.128, .332, time) * (1 - ramp(-span, -.028, at))
      const drive = ramp(0, .069, at) * (1 - ramp(.083, .348, at))
      shift = (reverse ? -1 : 1) * (.061 * load - .053 * drive)
      lean = .084 * load - .075 * drive
      if (time > .128) step = { u: clamp(1 + at / span), stride: Math.min(f.stride, 1.38), weight: 1 }
      committed = 1 - ramp(0, .145, Math.abs(at))
      warning = ramp(f.attack === 'harpoon' ? -.66 : -.45, -.244, at) * (1 - ramp(0, .179, at))
      brace *= 1 - ready * (1 - recover)
      if (f.attack === 'harpoon') {
        // Settle low and sight along the shaft, then launch. Keep a short
        // thrust grounded if the player moved in before the aim locked.
        jump = Math.sin(Math.PI * (step?.u ?? 0)) * ramp(.81, 3.45, f.stride)
        pose = sequence(at, [-spec.contact, idle], [-.861, { ...crouch, height: .847, right: [.534, .35, -.222] }],
          [-.528, crouch], [-.14, { ...draw, right: [.388, .328, -.292] }], [0, pierce],
          [.079, { ...pierce, height: .669, torso: [-.83, .723, -.195], grip: grip(-.205, -.107) }],
          [.407, thrust], [.742, draw], [end, idle])
      } else if (f.attack === 'jab') {
        pose = sequence(at, [-spec.contact, idle], [-.269, draw],
          [-.12, { ...draw, height: .792, right: [.417, .301, .073], grip: grip(-.219, .037) }],
          [0, thrust], [.067, { ...thrust, height: .756, right: [.169, .282, -.897] }],
          [.308, { ...draw, right: [.412, .235, -.297] }], [end, idle])
      } else {
        // Keep the bill extended and crossed through the chained backswing.
        slide = (.42 - (reverse ? .07 * ramp(0, .3, time) : 0)) * ready * (1 - recover)
        const high = f.attack === 'hook'
        const windup = high ? raised : reverse ? crossed : opened
        const push: Pose = reverse
          ? { ...coil, right: [-.591, .157, -.743], grip: grip(-1.945, -.279) }
          : { ...opened, height: .81, right: [.813, high ? .922 : .407, .04], grip: grip(1.95, high ? .765 : .049) }
        const finish = reverse ? opened : crossed
        // Accelerate into a continuous arc. Both halves share peak speed
        // at the hit frame, then the bill drops into the next guard.
        const cut = .166
        if (at < -cut) {
          pose = sequence(at, [-spec.contact, reverse ? coil : idle], [high ? -.599 : -.339, windup], [-cut, push])
        } else if (at < cut) {
          const swing = Math.sin(at / cut * Math.PI / 2)
          pose = blend(slash, swing < 0 ? push : finish, Math.abs(swing))
          // Arc around the breastplate to clear the butt of the shaft.
          if ((reverse ? 1 : -1) * swing > 0) pose.right[0] += .26 * Math.sin(Math.PI * swing) ** 2
        } else {
          pose = blend(finish, reverse ? opened : coil, ramp(cut, .36, at))
        }
        pose = blend(pose, idle, recover)
      }
    }
    // A guard can begin an attack on the same tick a burst lands. Ease
    // the polearm out of the block even in that transition.
    block = dead || f.stun ? 0 : Math.max(0, block - dt * 9)
    if (duel.hero.action === 'burst' && !duel.result && duel.targetable(f) && watchBlocks(f, duel.hero)) {
      const at = duel.hero.time - actions.burst.contact
      block = ramp(-actions.burst.contact, -.044, at) * (1 - ramp(.033, .234, at))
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
    previous = { foe: f, dead, stunned, pose, step, slide, shift, lean, jump, brace }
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
    else gait.legs(model, pose.height, false, fold)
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
  return { model, target, update }
}
