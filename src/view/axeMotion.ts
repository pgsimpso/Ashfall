import type { Duel } from '../game/duel.ts'
import { clamp, lerp, ramp } from '../game/math.ts'
import { actions } from '../game/moves.ts'
import { take } from './capture.ts'
import { blend, curve, elbowBlend, type Pose } from './motion.ts'

export type Cut = 'light' | 'return' | 'cleave' | 'heavy'

// A low right-to-left cut, then a rising backhand. In the middle of each
// arc the shoulders have already unwound while the wrist is still turning.
const draw: Pose = {
  height: .817, torso: [-.294, -.558, -.146], head: [.181, .505, .083],
  left: [-.281, .244, -.647], right: [.647, .309, -.066], grip: [.36, .24, -1.454],
}
const slash: Pose = {
  height: .761, torso: [-.515, .642, .13], head: [.365, -.587, -.11],
  left: [-.667, .216, .245], right: [.107, .526, -1.036], grip: [.91, 1.365, -1.661],
}
const cross: Pose = {
  height: .736, torso: [-.474, 1.173, .21], head: [.299, -.917, -.14],
  left: [-.369, .283, .59], right: [-.629, .278, -.687], grip: [.64, 3.316, -1.984],
}
const coil: Pose = {
  height: .795, torso: [-.353, .903, .105], head: [.253, -.814, -.111],
  left: [-.517, .066, .447], right: [-.52, .086, -.577], grip: [-.412, 3.14, -1.926],
}
const backhand: Pose = {
  height: .802, torso: [-.39, .146, -.103], head: [.317, -.128, .124],
  left: [-.72, .064, -.154], right: [-.074, .394, -.978], grip: [-1.15, 1.794, -1.454],
}
const opened: Pose = {
  height: .897, torso: [-.147, -.947, .131], head: [.002, .807, -.138],
  left: [-.247, .396, -.819], right: [.783, .823, .127], grip: [-.913, -.172, -.94],
}
const high: Pose = {
  height: .841, torso: [-.158, -.756, .106], head: [.043, .681, -.071],
  left: [-.164, .349, -.657], right: [.547, .71, .259], grip: [-.493, -.463, -.879],
}

// The third cut is a diagonal extension of the backhand. A standalone
// heavy attack loads from below the hip and hangs above the right shoulder.
const loaded: Pose = {
  height: .747, torso: [-.461, -.616, -.174], head: [.377, .577, .154],
  left: [-.275, .318, -.821], right: [.577, .139, .281], grip: [.043, .656, -1.475],
}
const raised: Pose = {
  height: .931, torso: [.208, -.576, .143], head: [-.261, .482, -.125],
  left: [-.381, .599, -.628], right: [.393, 1.089, .194], grip: [.025, 1.398, 1.066],
}
const chop: Pose = {
  height: .724, torso: [-.692, .322, -.138], head: [.519, -.288, .131],
  left: [-.765, .224, .154], right: [.088, .553, -1.091], grip: [.095, 1.645, -1.687],
}
const diagonal: Pose = { ...chop, torso: [-.603, .536, .007], grip: [.494, 1.529, -1.725] }
const low: Pose = {
  height: .654, torso: [-.911, .537, -.147], head: [.594, -.451, .13],
  left: [-.792, .39, .264], right: [-.078, .128, -.991], grip: [.03, 1.836, -2.404],
}
const pull: Pose = {
  height: .759, torso: [-.516, .265, -.121], head: [.418, -.236, .095],
  left: [-.563, .032, -.127], right: [.284, .033, -.683], grip: [.17, 1.598, -2.39],
}

export function recovery(combo: number, idle: Pose) {
  return blend(idle, combo === 1 ? coil : high, .73)
}

// The axe is longer than the performer's prop, and the off hand has to
// carry a lantern. Keep socket orientation and clearance guides in rig space.
function axeGuide(cut: Cut, time: number, start: Pose, idle: Pose) {
  const { contact, duration } = actions[cut]
  const at = time - contact, end = duration - contact
  switch (cut) {
    case 'light':
      return curve(at, [-contact, start], [-.071, draw],
        [-.037, { ...draw, height: .795, torso: [-.38, -.053, -.05], head: [.239, .058, .069],
          left: [-.585, .224, -.402], right: [.69, .566, -.536], grip: [.719, .531, -1.227] }],
        [0, slash], [.074, cross], [.152, coil], [end, recovery(1, idle)])
    case 'return':
      return curve(at, [-contact, start],
        [-.082 + .024 * ramp(-.36, .29, start.right[0]), { ...coil, height: .712, right: [-.611, .088, -.663], grip: [-1.224, 3.275, -1.753] }],
        [0, backhand], [.101, opened], [.18, high], [end, recovery(2, idle)])
    case 'cleave':
      return curve(at, [-contact, start],
        [-.108, { ...raised, height: .9, torso: [.054, -.796, .122], right: [.632, .991, -.01], grip: [.28, .724, -.136] }],
        [0, diagonal],
        [.068, { ...low, right: [-.297, .159, -.896], grip: [.39, 2.138, -2.39] }], [.189, pull], [end, idle])
    case 'heavy': {
      // A heavy buffered after a leftward cut lifts in front of the chest
      // to keep the fist clear of the ribs on the way up.
      const fromLeft = 1 - ramp(-.31, .198, start.right[0])
      const gather = blend(loaded, { ...loaded, torso: [-.419, -.147, -.086],
        left: [-.617, .136, -.405], right: [.254, .238, -.743], grip: [.064, 1.643, -1.59] }, fromLeft)
      return curve(at, [-contact, start], [-.221, gather], [-.123, raised],
        [-.076, { ...raised, height: .876, torso: [-.137, -.264, .038], head: [.066, .185, -.04],
          left: [-.62, .438, -.351], right: [.338, 1.04, -.456], grip: [.016, 1.495, .699] }],
        [0, chop], [.07, low], [.143, { ...low, head: [.756, -.427, .109] }], [.252, pull], [end, idle])
    }
  }
}

// CMU 02_08 turns directly from the forehand into the return. Register
// the crossing of the centre line. Peak speed comes later on the return.
// CMU 79_01 takes longer to load than to come down. Compress that gather
// into the wind-up, keeping the release close to its native 120 Hz.
function register(name: 'sword' | 'chop', hit: number, target: Pose, rate?: number) {
  return { name, hit, target, rate, impact: take(name, hit) }
}

const strokes = {
  light:  register('sword', 223, slash, 700),
  return: register('sword', 360, backhand, 710),
  cleave: register('chop', 125, diagonal),
  heavy:  register('chop', 125, chop),
}

function stroke(cut: Cut, time: number) {
  const { name, hit, rate, target, impact } = strokes[cut]
  const at = time - actions[cut].contact
  const sweep = name === 'sword'
  const frame = hit + at * (rate ?? 116 + 392 * Math.abs(at))
  const fade = sweep ? ramp(.055, .15, at) : ramp(.104, .237, at)
  const weight = ramp(sweep ? .021 : .042, sweep ? .08 : .151, time) * (1 - fade)
  return { sample: take(name, frame), impact, weight, sweep, target }
}

export function swing(cut: Cut, time: number, start: Pose, idle: Pose) {
  const p = axeGuide(cut, time, start, idle)
  const { sample, impact, weight, sweep, target } = stroke(cut, time)
  if (!weight) return p
  const turn = sample.torso[1] - impact.torso[1]
  const bend = sample.torso[0] - impact.torso[0]
  const x = sample.right[0] - impact.right[0]
  const y = sample.right[1] - impact.right[1]
  const z = sample.right[2] - impact.right[2]
  // Warp around the hit pose so the blade still intersects the opponent
  // when the damage event fires, before the close-range elbow correction.
  const w = weight * .8
  // Drop the forehand and keep the wrist forward across the body so
  // the elbow can bend even in a clinch. Ease off the vertical stretch
  // below an overhead strike to keep the blade clear of the floor.
  const across = sweep ? 1.1 * x : 1.4 * x + (cut === 'cleave' ? .55 * y : 0)
  const lift = sweep ? -.63 * y + (cut === 'light' ? -.45 * x * x : .53 * x)
    : (.75 + .53 * ramp(0, .28, y)) * y
  const depth = sweep ? 1 - .5 * ramp(0, .44, -x) : 2.3
  p.right[0] = lerp(p.right[0], target.right[0] + across, w)
  p.right[1] = lerp(p.right[1], target.right[1] + lift, w)
  p.right[2] = lerp(p.right[2], target.right[2] + z * depth, w)
  p.torso[0] = lerp(p.torso[0], target.torso[0] + bend * (sweep ? 1 : 1.63), w)
  p.torso[1] = lerp(p.torso[1], target.torso[1] + turn * (sweep ? .95 : 1.8), w)
  p.torso[2] += weight * .48 * (sample.torso[2] - impact.torso[2])
  p.head[0] = lerp(p.head[0], target.head[0] + sample.head[0] - impact.head[0], weight * .48)
  p.head[1] = lerp(p.head[1], target.head[1] + sample.head[1] - impact.head[1], weight * .56)
  p.head[2] += weight * .4 * (sample.head[2] - impact.head[2])
  p.height += weight * (sample.height - impact.height)
  p.left[1] = lerp(p.left[1], target.left[1] + sample.left[1] - impact.left[1], weight * .45)
  Object.assign(p, elbowBlend(p, {
    elbowR: sample.elbowR, elbowL: sample.elbowL, elbows: sweep ? .26 : .39,
  }, weight))
  return p
}

// At full reach the arm straightens. In a clinch, bend the elbow
// and turn the edge inwards so it stops on the visible side of the target.
export function crowding(duel: Duel) {
  if (duel.kind === 'roam' && !duel.inWorld) return 0
  const { x, z, yaw } = duel.hero
  const sin = Math.sin(yaw), cos = Math.cos(yaw)
  let pressure = 0
  for (const f of duel.foes) {
    const dx = f.x - x, dz = f.z - z
    const forward = dx * sin - dz * cos, side = Math.abs(dx * cos + dz * sin)
    if (forward < .2 || forward > 2.4 || side > .85) continue
    if (!duel.targetable(f) && !duel.events.some(e => e.kind === 'strike' && e.foe === f)) continue
    const radius = f.kind === 'hound' ? .52 : f.kind === 'bell' || f.kind === 'fiend' ? .31 : .072
    const close = clamp((1.661 + radius - forward) / .57)
    pressure = Math.max(pressure, close * (1 - ramp(.18, .85, side)))
  }
  return pressure
}

export function shorten(pose: Pose, pressure: number, cut: Cut, time: number) {
  const { contact } = actions[cut]
  const recovery = cut === 'heavy' || cut === 'cleave' ? .198 : .092
  const w = pressure * ramp(contact * .4, contact, time) * (1 - ramp(.014, recovery, time - contact))
  pose.torso[0] += .234 * w
  pose.torso[1] -= .217 * w
  pose.right[0] += .347 * w
  pose.right[2] += .407 * w
  pose.grip[1] += .495 * w
}

// Measure travel from the start of the swing. Against a wall or a close
// opponent the simulation shortens the lunge, so the boots must too.
export function lungeFor(cut: Cut, time: number, advance: number, scale: number, planted?: number) {
  const { contact, step } = actions[cut]
  const progress = ramp(0, contact + .05, time)
  const travel = clamp(advance, 0, step) / scale
  const length = planted ?? Math.min(step / scale, travel / Math.max(.01, progress))
  const { sample, impact, weight } = stroke(cut, time)
  const sway = (sample.sway - impact.sway) * weight * .48
  return { cut, time, travel, progress, length, sway, planted: progress >= .79 ? length : undefined }
}

export function attackStep(lunge: ReturnType<typeof lungeFor>, stairs: number, side: number) {
  const { cut, time, travel, progress, length } = lunge
  const { contact, duration } = actions[cut]
  const front = side === (cut === 'return' ? -1 : 1)
  const stride = front ? ramp(0, .79, progress) : ramp(.7 * contact, contact + .076, time)
  const recover = front ? ramp(contact + .115, duration, time) : ramp(contact + .092, duration - .046, time)
  const lift = Math.sin(Math.PI * stride) + .54 * Math.sin(Math.PI * recover)
  const rest = side * .136, reach = front ? -.296 : .246
  const plant = rest + travel + stride * (reach - rest - length)
  const weight = stride * (1 - recover)
  const z = lerp(rest, plant, (1 - recover) * (1 - .56 * stairs))
  return { z, lift, keep: 1 - stride, width: .053 * weight, turn: (front ? .17 : -.25) * weight }
}
