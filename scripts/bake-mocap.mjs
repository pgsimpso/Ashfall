// Bake selected 120 Hz CMU BVH takes to rig-space targets. See CREDITS.md.
// One-based frame numbers include the converter's leading calibration pose.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { BVHLoader } from 'three/examples/jsm/loaders/BVHLoader.js'
import { Euler, Matrix4, Quaternion, Vector3 } from 'three'

const { PI } = Math
const takes = {
  run:   ['09_01', 38, 126, PI, 14],
  walk:  ['07_01', 130, 260, PI, 20],
  sword: ['02_08', 140, 456, PI + 1.05],
  chop:  ['79_01', 40, 200, PI],
  jab:   ['14_01', 1360, 1450, PI + .16],
  roll:  ['127_23', 20, 248, 0],
}
const xAxis = new Vector3(1, 0, 0)
const yAxis = new Vector3(0, 1, 0)
const direction = (to, from) => to.clone().sub(from).normalize()
const center = (a, b) => a.clone().lerp(b, .5)
const angles = q => new Euler().setFromQuaternion(q, 'YXZ').toArray().slice(0, 3)
const unwrap = (a, prev) => a + 2 * PI * Math.round((prev - a) / (2 * PI))

function decode(id, end) {
  const file = join(process.argv[2] ?? 'output/mocap/sources', id + '.bvh')
  const { clip, skeleton } = new BVHLoader().parse(readFileSync(file, 'utf8'))
  const nodes = skeleton.bones.filter(n => n.name !== 'ENDSITE')
  const times = clip.tracks[0].times
  if (times.length < end || Math.abs(times[1] - 1 / 120) > .00001) throw Error('Unexpected take ' + id)
  const tracks = clip.tracks.map(track => {
    const [name, key] = track.name.split('.')
    return { target: skeleton.getBoneByName(name)[key], width: track.getValueSize(), values: track.values }
  })
  return frame => {
    for (const { target, width, values } of tracks) target.fromArray(values, (frame - 1) * width)
    nodes[0].updateMatrixWorld(true)
    const joints = {}
    for (const node of nodes) joints[node.name] = new Vector3().setFromMatrixPosition(node.matrixWorld)
    const hip = center(joints.RightUpLeg, joints.LeftUpLeg)
    const head = skeleton.getBoneByName('Head').getWorldQuaternion(new Quaternion())
    return { joints, hip, head }
  }
}

// Transfer directions, not source bone lengths. Keep off-axis knee and
// elbow motion even though the investigator's limbs differ from the actor's.
function limb(j, side, chest, hipRight) {
  const sign = side === 'Left' ? -1 : 1
  const dir = (a, b) => direction(j[side + a], j[side + b])
  const elbow = new Vector3(sign * .219, .50, -.017).applyQuaternion(chest)
    .addScaledVector(dir('ForeArm', 'Arm'), .326)
  const hand = elbow.clone().addScaledVector(dir('Hand', 'ForeArm'), .361)
  const knee = hipRight.clone().multiplyScalar(sign * .101).addScaledVector(dir('Leg', 'UpLeg'), .444)
  const foot = knee.clone().addScaledVector(dir('Foot', 'Leg'), .442)
  const toe = dir('ToeBase', 'Foot')
  const pitch = Math.atan2(toe.y, Math.hypot(toe.x, toe.z)) + .19
  return [...hand, ...elbow, ...knee, ...foot, pitch]
}

// Overlap the neighbours of consecutive right heel strikes. Both sides of
// the wrap now share a pose and velocity, without mirroring either leg.
function loop(frames, pad) {
  const span = frames.length - 1 - 2 * pad
  for (let i = 0; i <= pad * 2; i++) {
    const t = i / (2 * pad), w = t * t * (3 - 2 * t)
    const joined = frames[i].map((a, k) => Math.round(a * w + frames[i + span][k] * (1 - w)))
    frames[i] = frames[i + span] = joined
  }
  const period = frames.slice(pad, -pad)
  const mean = Math.round(period.reduce((sum, f) => sum + f[1], 0) / period.length)
  return period.map(f => f.map((x, i) => i === 1 ? x - mean : x))
}

function bake(name, [id, start, end, yawOffset, overlap = 0]) {
  const read = decode(id, end + overlap)
  const { joints: t, head: bind } = read(1)
  const bindCorrection = bind.invert().multiply(new Quaternion().setFromAxisAngle(yAxis, PI))
  const scale = .886 / (t.LeftUpLeg.distanceTo(t.LeftLeg) + t.LeftLeg.distanceTo(t.LeftFoot))
  const facing = new Quaternion().setFromAxisAngle(yAxis, yawOffset)
  const x0 = read(start).hip.applyQuaternion(facing).x
  const x1 = read(end).hip.applyQuaternion(facing).x
  const frames = [], step = 2
  let spin = 0, yaw = 0, spineAngle = 0, thighAngle = 0
  for (let f = start - overlap; f <= end + overlap; f += step) {
    const { joints: j, hip, head } = read(f)
    const height = hip.y * scale
    const sway = (hip.clone().applyQuaternion(facing).x - x0 - (x1 - x0) * (f - start) / (end - start)) * scale
    const up = direction(center(j.RightArm, j.LeftArm), hip).applyQuaternion(facing)
    // Factor the complete somersault out of the local pose before sampling
    // limb targets so interpolation stays continuous through inversion.
    if (name === 'roll') {
      const thigh = direction(hip, center(j.RightLeg, j.LeftLeg)).applyQuaternion(facing)
      spineAngle = unwrap(Math.atan2(-up.z, up.y), spineAngle)
      thighAngle = unwrap(Math.atan2(-thigh.z, thigh.y), thighAngle)
      spin = (spineAngle + thighAngle) * .5
    }
    const unroll = new Quaternion().setFromAxisAngle(xAxis, spin)
    const transform = unroll.clone().multiply(facing)
    up.applyQuaternion(unroll)
    for (const point of Object.values(j)) point.applyQuaternion(transform)
    const back = direction(j.RightArm, j.LeftArm).cross(up).normalize()
    const right = up.clone().cross(back)
    const chest = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right, up, back))
    const look = head.premultiply(transform).multiply(bindCorrection).premultiply(chest.clone().invert())
    const hipRight = direction(j.RightUpLeg, j.LeftUpLeg)
    yaw = unwrap(Math.atan2(-hipRight.z, hipRight.x), yaw)
    const bank = Math.asin(hipRight.y)
    const values = [height, sway, yaw, bank, spin, ...angles(chest), ...angles(look),
      ...limb(j, 'Left', chest, hipRight), ...limb(j, 'Right', chest, hipRight)]
    if (!values.every(Number.isFinite)) throw Error('Invalid frame ' + id + ' ' + f)
    frames.push(values.map(x => Math.round(x * 1000)))
  }
  return { start, step, frames: overlap ? loop(frames, overlap / step) : frames }
}

const data = Object.entries(takes).map(([name, entry]) => {
  const { start, step, frames } = bake(name, entry)
  const rows = frames.map(f => '    ' + JSON.stringify(f)).join(',\n')
  return '  "' + name + '": {"start":' + start + ',"step":' + step + ',"frames":[\n' + rows + '\n  ]}'
})
writeFileSync('src/view/captureData.json', '{\n' + data.join(',\n') + '\n}\n')
