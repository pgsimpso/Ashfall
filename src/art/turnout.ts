import {
  Bone, Float32BufferAttribute, Skeleton, SkinnedMesh, Uint16BufferAttribute, Vector3,
  type BufferGeometry, type Group, type Material,
} from 'three'
import { lerp, ramp } from '../game/math.ts'
import { grid, tau } from './model.ts'
import type { Materials } from './materials.ts'
import type { Limb } from './rig.ts'

// Bind neighbouring pieces to the same joints. Weight zero stays on the
// parent, weight one follows the selected joint through its full rotation.
export function garment(root: Group, ...joints: Group[]) {
  const skeleton = new Skeleton([root, ...joints].map(parent => {
    const bone = new Bone()
    parent.add(bone)
    bone.updateWorldMatrix(true, false)
    return bone
  }))
  return (geometry: BufferGeometry, surface: Material | Material[],
    influence: (p: Vector3, v: number) => [joint: number, weight: number]) => {
    const position = geometry.getAttribute('position'), uv = geometry.getAttribute('uv')
    const indices: number[] = [], weights: number[] = []
    const point = new Vector3()
    for (let i = 0; i < position.count; i++) {
      const [joint, weight] = influence(point.fromBufferAttribute(position, i), uv.getY(i))
      indices.push(0, joint, 0, 0)
      weights.push(1 - weight, weight, 0, 0)
    }
    geometry.setAttribute('skinIndex', new Uint16BufferAttribute(indices, 4))
    geometry.setAttribute('skinWeight', new Float32BufferAttribute(weights, 4))
    const skin = new SkinnedMesh(geometry, surface)
    root.add(skin)
    skin.bind(skeleton)
    skin.castShadow = skin.receiveShadow = true
    skin.frustumCulled = false
  }
}

/** A continuous cloth surface weighted across the elbow or knee. The armour,
 * straps and gloves still attach rigidly to the underlying limb. */
export function clothLimb(limb: Limb, fabric: Material, leg: boolean, side: number,
  thickness = 1, bands?: Pick<Materials, 'stripe' | 'tape'>) {
  const joint = -limb.lower.position.y
  const bottom = joint - limb.end.position.y - (leg ? .025 : .055)
  const start = leg ? -.046 : -.095
  const profile = leg
    ? [[start,.063],[.042,.125],[.13,.121],[.22,.112],[.29,.099],[.389,.086],
      [.445,.088],[.508,.081],[.582,.102],[.643,.095],[.746,.076],[.798,.084],[bottom,.077]]
    : [[start,.018],[-.068,.069],[0,.107],[.06,.109],[.16,.099],[.245,.082],
      [.307,.069],[.36,.077],[.401,.089],[.468,.084],[.565,.068],[bottom,.064]]
  const cols = 36, rows = leg ? 58 : 48
  const geometry = grid(cols, rows, (u, v, p) => {
    const a = u * tau
    const d = lerp(bottom, start, v)
    let i = 1
    while (i < profile.length - 1 && profile[i][0] < d) i++
    const [d0, r0] = profile[i - 1], [d1, r1] = profile[i]
    const r = lerp(r0, r1, (d - d0) / (d1 - d0))
    const crease = 1 - ramp(.025, .155, Math.abs(joint - d))
    const line = d * 77 + 2.4 * Math.cos(2 * a + 7 * d) + 1.3 * Math.sin(4 * a - 3 * d)
    const fold = .0047 * Math.cos(7 * a - 3 * d) + .0033 * Math.sin(12 * a + d * 13)
      + (.0031 + .007 * crease) * Math.sin(line) + .003 * Math.cos(1.8 * line)
    // Carry the bulk of the calf behind the shin and the triceps behind the elbow.
    const offset = leg ? .021 * (1 - ramp(0, .159, Math.abs(d - joint - .159)))
      : .012 * (1 - ramp(.034, .172, Math.abs(d - .18)))
    p.set(Math.sin(a) * (r * .92 + fold), -d + .005 * Math.cos(3 * a + 9 * d),
      Math.cos(a) * (r * (leg ? 1.08 : 1) + fold) + offset)
    p.x = (p.x + side * .009 * Math.sin(v * Math.PI)) * thickness
    p.z *= thickness
  }, true)
  // Reflective bands share cloth vertices. They bend with the fabric and
  // cannot cut through folds or detach from a narrowing cuff.
  if (bands) {
    const strip = (from: number, to: number, index: number) =>
      geometry.addGroup(from * cols * 6, (to - from) * cols * 6, index)
    let last = 0
    for (const row of leg ? [8] : [5, 28]) {
      strip(last, row, 0)
      strip(row, row + 1, 1)
      strip(row + 1, row + 2, 2)
      strip(row + 2, row + 3, 1)
      last = row + 3
    }
    strip(last, rows, 0)
  }
  const bind = garment(limb.upper, limb.lower)
  bind(geometry, bands ? [fabric, bands.stripe, bands.tape] : fabric,
    (_p, v) => [1, ramp(joint - .091, joint + .103, lerp(bottom, start, v))])
}
