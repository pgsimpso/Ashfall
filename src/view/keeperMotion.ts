import { Vector3, type Object3D } from 'three'
import { keeper } from '../art/keeper.ts'
import type { Materials } from '../art/materials.ts'
import type { XYZ } from '../art/model.ts'
import type { Duel } from '../game/duel.ts'
import { clamp, ramp, smooth } from '../game/math.ts'
import { attacks, knellDelay, staggerDuration } from '../game/moves.ts'
import { blend, Gait, mix3, type Pose } from './motion.ts'

// Bearing, height and radius from the feet. Interpolating the flail on an
// arc keeps it outside the body as it sweeps from one side to the other.
type Frame = Pose & { orbit: XYZ }

function mix(a: Frame, b: Frame, weight: number): Frame {
  return { ...blend(a, b, weight), orbit: mix3(a.orbit, b.orbit, weight) }
}

function play(t: number, ...keys: [number, Frame][]) {
  for (let i = 1; i < keys.length; i++) {
    const [start, a] = keys[i - 1], [end, b] = keys[i]
    if (t > end) continue
    const u = clamp((t - start) / (end - start))
    // Cubic easing carries momentum through the hit frame.
    const weight = end === 0 ? u * u * (1.5 - .5 * u) : start === 0 ? u * (1.5 - .5 * u * u) : smooth(u)
    return mix(a, b, weight)
  }
  return keys[keys.length - 1][1]
}

function stance(t: number): Frame {
  const breath = Math.sin(t * 1.76), sway = Math.sin(t * 2.07)
  return {
    height: 1.945 + .018 * breath, torso: [-.19 + .038 * breath, -.14 + .051 * sway, .071],
    head: [-.1, .11 - .04 * sway, -.31 + .064 * Math.sin(1.78 * t)],
    left: [-1.18 + .101 * sway, -.879 + .067 * breath, -.68 - .113 * sway],
    right: [1.31, -.43 + .08 * breath, -.56 + .065 * sway],
    grip: [.04, .11 * sway, .16], orbit: [1.12, .32, 1.58],
  }
}

const coil: Frame = {
  height: 1.48, torso: [-.33, -.91, -.18], head: [.06, .52, .11],
  left: [-.42, -.42, -1.65], right: [1.91, .42, .96], grip: [.13, -.92, .88],
  orbit: [2.12, .54, 3.84],
}
const overhead: Frame = {
  height: 1.99, torso: [.21, -.57, .27], head: [-.34, .34, -.49],
  left: [-.93, .65, -1.66], right: [1.66, 2.63, .12], grip: [1.58, -.66, .44],
  orbit: [1.83, 6.24, 2.43],
}
const cast: Frame = {
  height: 1.38, torso: [-.79, .49, -.25], head: [.14, -.24, -.33],
  left: [-2.25, .13, .36], right: [.29, -.18, -2.25], grip: [.83, .28, .06],
  orbit: [0, .32, attacks.lash.reach],
}
const drawn: Frame = {
  height: 1.77, torso: [-.21, -1.18, -.19], head: [-.12, .73, .16],
  left: [-.1, .48, -1.84], right: [1.94, .47, .49], grip: [.23, -.84, .93],
  orbit: [1.88, 1.23, 4.36],
}
const swing: Frame = {
  height: 1.61, torso: [-.47, .52, -.13], head: [.13, -.38, -.21],
  left: [-1.96, .33, .86], right: [-.39, .02, -1.98], grip: [.88, .62, -.32],
  orbit: [0, .83, attacks.reap.reach],
}
const across: Frame = {
  height: 1.72, torso: [-.38, 1.54, .22], head: [.15, -.83, .18],
  left: [-.1, .37, 2], right: [-1.81, .31, -.73], grip: [.54, 1.23, -1.03],
  orbit: [-1.69, 1.44, 4.18],
}
const summon: Frame = {
  height: 2.07, torso: [.23, .12, -.099], head: [.32, -.09, .48],
  left: [-1.93, 2.79, -.64], right: [2.24, 2.19, -.24], grip: [1.16, -.61, 1.29],
  orbit: [1.32, 2.62, 3.27],
}
const gather: Frame = {
  height: 1.88, torso: [-.13, -.21, .093], head: [.03, .18, .19],
  left: [-1.93, 1.204, -.82], right: [2.1, 1.92, -.035], grip: [.86, -.67, .98],
  orbit: [1.59, 1.54, 3.132],
}
const toll: Frame = {
  height: 1.12, torso: [-.92, -.06, .11], head: [-.15, .21, -.43],
  left: [-1.17, -.23, -1.47], right: [1.26, -.18, -1.07], grip: [.34, .19, -.22],
  orbit: [.25, .32, 2.14],
}
const broken: Frame = {
  height: .98, torso: [-.7, -.25, -.23], head: [-.24, .17, .17],
  left: [-1.17, -.24, -1.1], right: [1.69, -.52, -.73], grip: [.33, 0, .32],
  orbit: [1.06, .32, 2.8],
}

function flare(at: number) {
  return ramp(-.57, -.23, at) * (1 - ramp(.01, .23, at))
}

export function createKeeper(scene: Object3D, m: Materials, clock: { value: number }) {
  const model = keeper(scene, m, clock)
  const gait = new Gait()
  const endpoint = new Vector3()
  let previous: Frame | undefined, interrupted: Frame | undefined
  let altitude = 0, interruptedHeight = 0

  function update(duel: Duel, t: number, dt: number, endTime: number) {
    const f = duel.fiend
    model.root.position.set(f.x, 0, f.z)
    model.root.rotation.y = -f.yaw
    gait.update(f, !f.attack && !f.stun && !duel.result, dt, true, 20)
    const idle = stance(t)
    gait.walk(idle, true)
    idle.left[2] -= Math.cos(gait.phase) * .24 * gait.amount
    idle.left[1] += gait.amount * (.155 + .155 * Math.cos(gait.phase))
    idle.orbit[0] += gait.amount * (.46 + .1 * Math.sin(gait.phase))

    let pose = idle, advance = 0, jump = 0, warning = 0
    if (duel.result === 'win') {
      pose = play(endTime, [0, idle], [.33, summon], [.87, broken],
        [1.44, { ...broken, height: .69, torso: [-1.29, -.26, -.32], left: [-1.36, 0, -1.44] }])
    } else if (f.stun) {
      const age = staggerDuration - f.stun
      pose = play(age, [0, idle], [.29, broken], [1.13, broken], [staggerDuration, idle])
    } else if (f.attack) {
      const { contact, duration } = attacks[f.attack]
      const at = f.time - contact + (duel.result === 'lose' ? endTime : 0)
      const end = duration - contact
      warning = flare(at)
      advance = ramp(-.33, 0, at) * (1 - ramp(.32, end, at))
      switch (f.attack) {
        case 'lash':
        case 'leap': {
          const leap = f.attack === 'leap'
          if (leap) jump = .93 * Math.sin(Math.PI * clamp(1 + at / .72))
          const impact: Frame = leap ? { ...toll, orbit: [0, .32, 2.02] } : cast
          pose = play(at, [-contact, idle], [-.81, coil], [-.46, overhead],
            [-.29, { ...overhead, right: [1.34, 2.42, -1.06], orbit: [.72, 5.86, 3.45] }],
            [0, impact], [.166, { ...impact, height: impact.height - .14, head: [-.29, -.02, -.448] }],
            [end - .12, idle])
          break
        }
        case 'reap':
        case 'sweep':
          pose = play(at, [-contact, idle], [-.41, { ...drawn, height: 1.61, orbit: [2.073, .774, 3.68] }],
            [-.31, drawn],
            [0, { ...swing, orbit: [0, .83, attacks[f.attack].reach] }],
            [.28, across], [.38, across], [end, f.followUp ? across : idle])
          break
        case 'return':
          advance = 1 - ramp(.32, end, at)
          pose = play(at, [-contact, across], [-.28, { ...across, height: 1.485, orbit: [-1.74, .912, 4.02] }],
            [0, { ...swing, right: [.61, .21, -2.06], orbit: [0, 1.14, attacks.return.reach] }],
            [.31, drawn], [end, idle])
          break
        case 'knell':
        case 'rage':
          advance = 0
          if (f.phase === 2 && f.attack === 'knell' && at > .17) {
            // The delayed second wave gets its own wind-up and contact.
            const echo = at - knellDelay
            warning = Math.max(warning, flare(echo))
            pose = play(echo, [-.9, toll], [-.525, gather], [-.24, summon], [0, toll], [end - knellDelay, idle])
          } else {
            pose = play(at, [-contact, idle], [-contact + .36, broken], [-.776, gather],
              [-.28, summon], [0, toll], [.17, toll], [.48, broken], [end - .12, idle])
          }
          break
      }
    }

    if (duel.events.some(e => e.kind === 'stagger' || e.kind === 'rage' || e.kind === 'win')) {
      interrupted = previous
      interruptedHeight = altitude
    }
    if (interrupted) {
      const age = duel.result === 'win' ? endTime : f.stun ? staggerDuration - f.stun : f.attack === 'rage' ? f.time : 1
      if (age < .34) {
        pose = mix(interrupted, pose, ramp(0, .24, age))
        jump = Math.max(0, interruptedHeight - 9 * age * age)
      } else interrupted = undefined
    }
    previous = pose
    altitude = jump
    if (f.flinch > 0 && !duel.result) {
      const recoil = Math.sin(Math.PI * f.flinch / .24)
      pose.torso[0] += .11 * recoil
      pose.head[2] += .19 * recoil
    }
    model.pelvis.position.y = pose.height + jump
    model.chest.rotation.set(...pose.torso, 'YXZ')
    model.head.rotation.set(...pose.head, 'YXZ')
    // Roll the talons outward with the forearm instead of leaving them
    // hanging straight down through the whole toll.
    const reach = ramp(-.62, 2.72, pose.left[1])
    model.left.pose(pose.left, [-.691, -.38, 1],
      [.27 + reach * .73, .16 - pose.torso[1] * .33, .08 - .85 * reach + .08 * Math.sin(t * 2.6)])
    model.right.pose(pose.right, [.49, -.5, 1 - .36 * ramp(.18, 1.61, pose.right[1])], pose.grip)
    // The stationary foot travels back at the ground speed. Only the
    // returning foot eases forward, lifting the long toes off the floor.
    for (let i = 0; i < 2; i++) {
      const side = i * 2 - 1
      const { stride, up: lift } = gait.footprint(i)
      const step = Math.sin(Math.PI * advance)
      const z = side * (.21 * (1 - gait.amount) + .39 * advance) - stride
      const y = .16 + .23 * lift + .32 * jump + (i ? .04 : .19) * step - pose.height
      model.legs[i].pose([side * .39, y, z], [side * .47, 0, -1],
        [-.31 * lift - .34 * jump, -side * (.26 - .14 * gait.amount), 0])
    }

    const [angle, height, radius] = pose.orbit
    endpoint.set(Math.sin(angle) * radius, height + jump, -Math.cos(angle) * radius)
    model.weapon.swing(endpoint)
    model.animate(t, gait.amount, Math.max(warning, f.phase === 2 ? .4 : 0))
    return gait.step
  }

  return { model, target: model.target, update }
}
