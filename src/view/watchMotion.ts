import { Euler, Vector3, type Object3D } from 'three'
import type { Materials } from '../art/materials.ts'
import type { XYZ } from '../art/model.ts'
import { watch } from '../art/watch.ts'
import type { Duel } from '../game/duel.ts'
import { ramp } from '../game/math.ts'
import { attacks, staggerDuration } from '../game/moves.ts'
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

const draw: Pose = {
  height: .839, torso: [-.142, -.624, -.106], head: [.054, .54, .09],
  right: [.425, .322, .189], grip: grip(-.3, -.09), left: [-.192, .266, -.75],
}
const thrust: Pose = {
  height: .795, torso: [-.44, .45, -.142], head: [.32, -.37, .132],
  right: [.206, .32, -.784], grip: grip(-.122, -.047), left: [-.623, .383, .281],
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
const stagger: Pose = {
  height: .633, torso: [-.774, .228, .183], head: [-.194, -.132, -.19],
  right: [.456, -.047, -.668], grip: grip(1.15, -.289), left: [-.412, -.199, -.802],
}
const fallen: Pose = {
  height: .34, torso: [-1.369, .272, .23], head: [-.351, -.244, .12],
  right: [.382, -.202, -.853], grip: grip(1.287, -.032), left: [-.561, -.21, -.642],
}

export function createWatch(scene: Object3D, m: Materials, clock: { value: number }, choir: boolean) {
  const { model, target, hem, tabs, adjust } = watch(scene, m, choir)
  const gait = new Gait()
  const offset = new Vector3(), orientation = new Euler()
  let previous: { pose: Pose; slide: number } | undefined
  let interrupted: typeof previous

  function update(duel: Duel, t: number, dt: number, endTime: number) {
    const f = duel.fiend
    model.root.position.set(f.x, 0, f.z)
    model.root.rotation.y = -f.yaw
    gait.update(f, !f.attack && !f.stun && !duel.result, dt)
    const idle = stance(t, choir)
    gait.walk(idle)
    idle.right[2] -= .16 * gait.amount * Math.cos(gait.phase)
    idle.grip[2] = 0
    let pose = idle, warning = 0, slide = 0, lead = 0, fold = 0
    let brace = choir ? 0 : 1
    if (duel.events.some(e => e.kind === 'win' || e.kind === 'stagger')) interrupted = previous
    if (duel.result === 'win' || f.stun > 0) {
      const dead = duel.result === 'win'
      const age = dead ? endTime : staggerDuration - f.stun
      const drop = ramp(0, .205, age)
      const recovery = dead ? 0 : ramp(1.11, staggerDuration, age)
      slide = (interrupted?.slide ?? 0) * (1 - drop)
      pose = blend(interrupted?.pose ?? idle, stagger, drop)
      pose = dead ? blend(pose, fallen, ramp(.26, .91, age)) : blend(pose, idle, recovery)
      brace *= recovery
      fold = dead ? ramp(.21, .79, age) : 0
    } else if (f.attack) {
      const spec = attacks[f.attack]
      const time = f.time + (duel.result === 'lose' ? endTime : 0)
      const at = time - spec.contact, end = spec.duration - spec.contact
      const reverse = f.attack === 'return'
      const recover = f.followUp ? 0 : ramp(.342, end, at)
      const ready = reverse ? 1 : ramp(0, .305, time)
      warning = ramp(-.45, -.244, at) * (1 - ramp(0, .179, at))
      brace *= 1 - ready * (1 - recover)
      lead = .21 * ramp(-.337, -.018, at) * (1 - ramp(.115, .35, at))
      if (f.attack === 'jab') {
        pose = sequence(at, [-spec.contact, idle], [-.352, draw], [-.173, draw],
          [0, thrust], [.147, thrust], [.4, { ...thrust, right: [.367, .168, -.493] }], [end, idle])
      } else {
        // Keep the bill extended and crossed through the chained backswing.
        slide = (.42 - (reverse ? .07 * ramp(0, .3, time) : 0)) * ready * (1 - recover)
        pose = sequence(at, [-spec.contact, reverse ? crossed : idle], [-.376, reverse ? crossed : opened],
          [-.229, reverse ? crossed : opened], [0, slash], [.234, reverse ? opened : crossed])
        // Arc around the breastplate to clear the shaft on the return.
        const arc = (reverse ? 1 : -1) * at
        if (arc > 0 && arc < .23) pose.right[0] += .26 * Math.sin(arc * Math.PI / .23)
        pose = blend(pose, idle, recover)
      }
    }
    if (f.flinch > 0 && !duel.result) {
      const recoil = Math.sin(Math.PI * f.flinch / .24)
      pose.torso[0] += .175 * recoil
      pose.head[0] += .244 * recoil
      pose.torso[2] -= .137 * recoil
    }
    previous = { pose, slide }
    upperBody(model, pose, false)
    // The diver cradles the harpoon in both hands, releasing the forward
    // grip to counterbalance the lunge. IK keeps the glove on the shaft.
    if (brace > 0) {
      offset.set(0, .662, 0).applyEuler(orientation.set(...pose.grip, 'YXZ'))
      const [x, y, z] = pose.right
      const hand = mix3(pose.left, [x + offset.x, y + offset.y, z + offset.z], brace)
      model.left.pose(hand, [-.49, -.65, .91], mix3([0, .43, 0], pose.grip, brace))
    }
    gait.legs(model, pose.height, false, fold, lead)
    adjust(slide, warning)
    hem.rotation.x = -.08 - gait.amount * (.19 + .082 * Math.cos(2 * gait.phase)) - .26 * lead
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
