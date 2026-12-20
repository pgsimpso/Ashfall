import { Vector3, type Object3D } from 'three'
import { keeper } from '../art/keeper.ts'
import type { Materials } from '../art/materials.ts'
import type { XYZ } from '../art/model.ts'
import type { Duel } from '../game/duel.ts'
import { clamp, lerp, ramp, smooth } from '../game/math.ts'
import { attacks, knellDelay, staggerDuration } from '../game/moves.ts'
import { take } from './capture.ts'
import { blend, Gait, mix3, type Pose } from './motion.ts'

// Bearing, height and radius from the feet. Interpolating the flail on an
// arc keeps it outside the body as it sweeps from one side to the other.
type Frame = Pose & { orbit: XYZ, sway?: number }
type Snapshot = { pose: Frame, jump: number, feet: XYZ[], trail: number }

function mix(a: Frame, b: Frame, weight: number, chain = weight): Frame {
  return { ...blend(a, b, weight), orbit: mix3(a.orbit, b.orbit, chain), sway: lerp(a.sway ?? 0, b.sway ?? 0, weight) }
}

function play(t: number, ...keys: [number, Frame][]) {
  for (let i = 1; i < keys.length; i++) {
    const [start, a] = keys[i - 1], [end, b] = keys[i]
    if (t > end) continue
    const u = clamp((t - start) / (end - start))
    // The shoulders turn first. The ball trails, catches the wrist on
    // contact, then coasts across the body while the knees absorb the hit.
    if (end === 0) return mix(a, b, u * u * (2.42 - 1.42 * u), u * u)
    if (start === 0) return mix(a, b, u * (1 + u - u * u), u * (2 - u))
    return mix(a, b, smooth(u))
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
    grip: [.04, .11 * sway, .16], orbit: [1.12, .36, 1.58],
  }
}

const coil: Frame = {
  height: 1.31, torso: [-.47, -1.02, -.32], head: [.21, .66, .11],
  left: [-.42, -.42, -1.65], right: [1.91, .42, .96], grip: [.13, -.92, .88],
  orbit: [2.12, .54, 3.84],
}
const overhead: Frame = {
  height: 1.97, torso: [.32, -.64, .32], head: [-.44, .34, -.49],
  left: [-.93, .65, -1.66], right: [1.66, 2.63, .12], grip: [1.58, -.66, .44],
  orbit: [1.83, 6.44, 2.43],
}
const poised: Frame = {
  height: 1.92, torso: [.14, -.31, .24], head: [-.28, .31, -.58],
  left: [-1.46, .61, -1.49], right: [1.43, 2.52, -1.04], grip: [1.42, -.46, .33],
  orbit: [.86, 6.31, 3.07],
}
const cast: Frame = {
  height: 1.294, torso: [-.89, .49, -.29], head: [.21, -.24, -.33],
  left: [-2.25, .13, .36], right: [.29, -.18, -2.25], grip: [.83, .28, .06],
  orbit: [0, .36, attacks.lash.reach],
}
const drawn: Frame = {
  height: 1.701, torso: [-.3, -1.28, -.31], head: [-.12, .73, .16],
  left: [-.1, .48, -1.84], right: [1.94, .47, .49], grip: [.23, -.84, .93],
  orbit: [1.88, 1.23, 4.36],
}
const swing: Frame = {
  height: 1.394, torso: [-.58, .69, -.19], head: [.13, -.38, -.21],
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
  orbit: [.25, .36, 2.14],
}
const broken: Frame = {
  height: .98, torso: [-.7, -.25, -.23], head: [-.24, .17, .17],
  left: [-1.17, -.24, -1.1], right: [1.69, -.52, -.73], grip: [.33, 0, .32],
  orbit: [1.06, .36, 2.8],
}

function flare(at: number) {
  return ramp(-.57, -.23, at) * (1 - ramp(.01, .23, at))
}

const billow = (at: number) => ramp(-.24, .045, at) * (1 - ramp(.12, .67, at))

// Locate each precise midline crossing between the recorded wrist samples.
function crossing(frame: number) {
  const x = take('sword', frame).right[0], next = take('sword', frame + 2).right[0]
  return frame + 2 * x / (x - next)
}
const forehand = crossing(228), backhand = crossing(364)

// Relative to the investigator rig, the Keeper's arm length scales by 3.12
// and shoulder height by 2.3. Open the lateral arc and lower both wrists
// to clear the bell. The hand leads the heavy censer by 47 ms.
function cut(p: Frame, at: number, reverse: boolean, follow: boolean): Frame {
  const weight = (reverse ? 1 : ramp(-.68, -.41, at)) * (follow ? 1 : 1 - ramp(.36, .82, at))
  if (!weight) return p
  const strike = reverse ? backhand : forehand
  function sample(t: number) {
    const wind = clamp(1 + t / .49)
    const coast = clamp(t / (reverse ? .53 : .28))
    return take('sword', t < 0 ? lerp(reverse ? 276 : 140, strike, wind * wind)
      : lerp(strike, reverse ? 456 : 276, coast * (2 - coast)))
  }
  const motion = sample(at + .047), wrist = sample(at).right
  const [pitch, yaw, roll] = motion.torso
  const [x, y, z] = motion.right, [lx, ly, lz] = motion.left
  const arc = Math.atan2(wrist[0], -wrist[2])
  return {
    ...p,
    sway: (motion.sway + .1) * .93 * weight,
    height: p.height + (motion.height - .93) * 2.3 * weight,
    torso: mix3(p.torso, [pitch - .55, yaw * 1.33 - .18, roll * 1.3], .8 * weight),
    head: mix3(p.head, motion.head, .54 * weight),
    right: mix3(p.right, [3.42 * x, 2.31 * y - .83, 2.91 * z - .54], .75 * weight),
    left: mix3(p.left, [3.54 * lx, 2.31 * ly - .86, 3.27 * lz + .3], .68 * weight),
    orbit: [lerp(p.orbit[0], arc, .78 * weight), p.orbit[1], p.orbit[2]],
  }
}

// Open the two-handed chop to clear the candles and use the other arm
// as counterweight. Keep the authored socket as the chain pulls taut.
const floorGrip = take('chop', 128).right[1]

function chop(p: Frame, at: number): Frame {
  const weight = ramp(-.91, -.61, at) * (1 - ramp(.31, .81, at))
  if (!weight) return p
  const frame = 128 + at * 69
  const motion = take('chop', frame + 4)
  const [pitch, yaw, roll] = motion.torso
  const [x, y, z] = motion.right, [lx, ly, lz] = motion.left
  const raise = ramp(.07, .7, y)
  const arms = weight * (1 - .9 * ramp(-.16, 0, at))
  const height = at < 0 ? lerp(p.orbit[1],
    .36 + 8.2 * Math.max(0, take('chop', frame).right[1] - floorGrip), .62 * weight) : p.orbit[1]
  return {
    ...p, sway: weight * motion.sway * 2.3,
    orbit: [p.orbit[0], height, p.orbit[2]],
    torso: mix3(p.torso, [pitch * 1.98, yaw * 1.48 + .13, roll * 1.67], .68 * weight),
    head: mix3(p.head, motion.head, .41 * weight),
    right: mix3(p.right, [x * 3.12 + .94 * raise, y * 3.12 - .21, z * 3.12 - .32 * (1 - raise)], .72 * arms),
    left: mix3(p.left, [lx * 2.1 - 1.47, ly * 2.1 - .51, lz * 2.31 - .38], .61 * arms),
  }
}

export function createKeeper(scene: Object3D, m: Materials, clock: { value: number }) {
  const model = keeper(scene, m, clock)
  const gait = new Gait()
  const endpoint = new Vector3()
  let previous: Snapshot | undefined, interrupted: Snapshot | undefined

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

    let pose = idle, jump = 0, warning = 0, trail = 0
    let stepTime: number | undefined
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
      if (attacks[f.attack].step) stepTime = at
      trail = billow(at)
      switch (f.attack) {
        case 'lash':
        case 'leap': {
          const leap = f.attack === 'leap'
          if (leap) {
            const air = clamp(1 + at / .72)
            jump = 4.86 * air * (1 - air)
          }
          const impact: Frame = leap ? { ...toll, orbit: [0, .36, 2.02] } : cast
          const recoil: Frame = {
            ...impact, height: impact.height - .16, torso: [-1.09, .65, -.28], head: [-.18, -.02, -.448],
            left: [-2.16, .69, .72], orbit: [-.058, .47, impact.orbit[2] - .15],
          }
          pose = play(at, [-contact, idle], [-.825, coil], [-.725, coil], [-.467, overhead],
            [-.244, poised], [0, impact], [.11, recoil],
            [.355, { ...recoil, head: [.29, -.47, .063], orbit: [-.09, .37, impact.orbit[2] - .32] }],
            [end - .095, idle])
          // The short landing strike rolls over the bell before folding in.
          if (leap && at > -.244 && at < 0) pose.orbit[2] += .89 * Math.sin(-Math.PI * at / .244)
          pose = chop(pose, at)
          trail = Math.max(trail, jump * .67)
          break
        }
        case 'reap':
        case 'sweep':
          pose = play(at, [-contact, idle], [-.429, { ...drawn, height: 1.44, orbit: [2.073, .52, 3.68] }],
            [-.269, drawn],
            [0, { ...swing, orbit: [0, .83, attacks[f.attack].reach] }],
            [.24, { ...across, torso: [-.63, 1.63, .24], height: 1.436, orbit: [-1.585, 1.23, 4.25] }],
            [.36, across], [end, f.followUp ? across : idle])
          pose = cut(pose, at, false, f.followUp)
          break
        case 'return':
          trail = Math.max(trail, billow(.36 + f.time))
          pose = play(at, [-contact, across], [-.255, { ...across, height: 1.36, orbit: [-1.74, .64, 4.02] }],
            [0, { ...swing, torso: [-.52, -.39, .126], right: [.61, .21, -2.06], orbit: [0, 1.14, attacks.return.reach] }],
            [.243, drawn], [.494, coil], [end, idle])
          pose = cut(pose, at, true, false)
          break
        case 'knell':
        case 'rage':
          if (f.phase === 2 && f.attack === 'knell' && at > .17) {
            // The delayed second wave gets its own wind-up and contact.
            const echo = at - knellDelay
            warning = Math.max(warning, flare(echo))
            trail = Math.max(trail, ramp(-.179, .03, echo) * (1 - ramp(.086, end - knellDelay, echo)))
            pose = play(echo, [-.9, toll], [-.535, gather],
              [-.221, { ...summon, torso: [.17, -.183, .128], head: [.415, .042, -.34] }],
              [0, toll], [end - knellDelay, idle])
          } else {
            pose = play(at, [-contact, idle], [-contact + .36, broken], [-.776, gather],
              [-.443, summon], [-.224, summon], [0, toll], [.17, toll], [.48, broken], [end - .12, idle])
          }
          break
      }
    }

    if (duel.events.some(e => e.kind === 'stagger' || e.kind === 'rage' || e.kind === 'win')) {
      interrupted = previous
    }
    let recovery = 1
    if (interrupted) {
      const age = duel.result === 'win' ? endTime : f.stun ? staggerDuration - f.stun : f.attack === 'rage' ? f.time : 1
      if (age < .38) {
        recovery = ramp(0, .24, age)
        pose = mix(interrupted.pose, pose, recovery)
        jump = Math.max(0, interrupted.jump - 9 * age * age)
        trail = lerp(interrupted.trail, trail, recovery)
      } else interrupted = undefined
    }
    if (f.flinch > 0 && !duel.result) {
      const recoil = Math.sin(Math.PI * f.flinch / .24)
      pose.torso[0] += .11 * recoil
      pose.head[2] += .19 * recoil
    }
    // Load the rear leg as the chest winds up. Countertranslate the feet
    // below so the weight can cross the stance without dragging the toes.
    const twist = Math.sin(pose.torso[1])
    const hipX = -.238 * twist + (pose.sway ?? 0), hipZ = .24 * Math.sin(pose.torso[0]) - .137 * twist
    model.pelvis.position.set(hipX, pose.height + jump, hipZ)
    model.chest.rotation.set(...pose.torso, 'YXZ')
    model.head.rotation.set(...pose.head, 'YXZ')
    // Roll the talons outward with the forearm instead of leaving them
    // hanging straight down through the whole toll.
    const reach = ramp(-.62, 2.72, pose.left[1])
    model.left.pose(pose.left, [-.691, -.38, 1],
      [.27 + reach * .73, .16 - pose.torso[1] * .33, .08 - .85 * reach + .08 * Math.sin(t * 2.6)])
    // Keep the bent elbow under the shelf as the right shoulder turns across the bell.
    const tuck = ramp(.57, 1.41, pose.torso[1])
    model.right.pose(pose.right, [.49, -.5, 1 - .36 * ramp(.18, 1.61, pose.right[1]) - .79 * tuck], pose.grip)
    const feet: XYZ[] = []
    for (let i = 0; i < 2; i++) {
      const side = i * 2 - 1
      const { stride, up: lift } = gait.footprint(i)
      let z = side * .21 * (1 - gait.amount) - stride
      let up = .23 * lift
      if (stepTime !== undefined) {
        // Match the simulation's forward travel. The trailing foot stays
        // planted until the leading foot lands. Reverse on a chained cut.
        const reverse = f.attack === 'return'
        const front = reverse ? i === 1 : i === 0
        const pass = front ? ramp(-.414, -.074, stepTime) : ramp(-.074, .218, stepTime)
        const reset = f.followUp ? 0 : front ? ramp(.37, .613, stepTime) : ramp(.613, .881, stepTime)
        if (f.attack !== 'leap') z += f.stride * (ramp(-.33, 0, stepTime) - pass)
        z += .327 * ((reverse ? side * (1 - pass) : 0) + (front ? -1 : 1) * pass * (1 - reset))
        up += .195 * Math.sin(Math.PI * pass) + .115 * Math.sin(Math.PI * reset)
      }
      // Preserve the outgoing step on a stagger, even in mid-air.
      const foot: XYZ = [side * .39, up, z]
      feet[i] = interrupted ? mix3(interrupted.feet[i], foot, recovery) : foot
      const height = feet[i][1] + (i ? .35 : .58) * jump
      model.legs[i].pose([feet[i][0] - hipX, .16 + height - pose.height, feet[i][2] - hipZ],
        [side * .47 + twist * .23, 0, -1], [-.88 * height, -side * (.26 - .14 * gait.amount) + twist * .32, 0])
    }
    previous = { pose, jump, feet, trail }

    const [angle, height, radius] = pose.orbit
    endpoint.set(Math.sin(angle) * radius, height + jump, -Math.cos(angle) * radius)
    model.weapon.swing(endpoint)
    model.animate(t, Math.max(gait.amount, trail), Math.max(warning, f.phase === 2 ? .4 : 0))
    return gait.step
  }

  return { model, target: model.target, update }
}
