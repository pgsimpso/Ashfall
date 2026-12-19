import { Bone, Float32BufferAttribute, Skeleton, SkinnedMesh, Uint16BufferAttribute, type Material } from 'three'
import { lerp, ramp } from '../game/math.ts'
import { grid, tau } from './model.ts'
import type { Limb } from './rig.ts'

/** A continuous cloth surface weighted across the elbow or knee. The armour,
 * straps and gloves still attach rigidly to the underlying limb. */
export function clothLimb(limb: Limb, fabric: Material, leg: boolean, side: number) {
  const top = limb.upper
  const joint = -limb.lower.position.y
  const bottom = joint - limb.end.position.y - (leg ? .025 : .055)
  const start = leg ? -.046 : -.095
  const profile = leg
    ? [[start,.063],[.042,.125],[.13,.117],[.27,.106],[.33,.109],[.414,.091],
      [.467,.094],[.508,.089],[.59,.104],[.688,.092],[.79,.095],[bottom,.1]]
    : [[start,.018],[-.068,.069],[0,.109],[.083,.111],[.2,.091],[.258,.087],
      [.315,.085],[.366,.078],[.42,.089],[.51,.081],[.605,.076],[bottom,.072]]
  const indices: number[] = [], weights: number[] = []
  const geometry = grid(36, leg ? 58 : 48, (u, v, p) => {
    const a = u * tau
    const d = lerp(bottom, start, v)
    let i = 1
    while (i < profile.length - 1 && profile[i][0] < d) i++
    const [d0, r0] = profile[i - 1], [d1, r1] = profile[i]
    const r = lerp(r0, r1, (d - d0) / (d1 - d0))
    const bend = ramp(joint - .091, joint + .103, d)
    indices.push(0, 1, 0, 0)
    weights.push(1 - bend, bend, 0, 0)
    const crease = 1 - ramp(.025, .155, Math.abs(joint - d))
    const line = d * 77 + 2.4 * Math.cos(2 * a + 7 * d) + 1.3 * Math.sin(4 * a - 3 * d)
    const fold = .0047 * Math.cos(7 * a - 3 * d) + .0033 * Math.sin(12 * a + d * 13)
      + (.0031 + .007 * crease) * Math.sin(line) + .003 * Math.cos(1.8 * line)
    p.set(Math.sin(a) * (r * .92 + fold), -d + .005 * Math.cos(3 * a + 9 * d),
      Math.cos(a) * (r * (leg ? 1.08 : 1) + fold) + (leg ? .019 : .009) * Math.sin(5 * d))
    p.x += side * .009 * Math.sin(v * Math.PI)
  }, true)
  geometry.setAttribute('skinIndex', new Uint16BufferAttribute(indices, 4))
  geometry.setAttribute('skinWeight', new Float32BufferAttribute(weights, 4))
  const high = new Bone(), low = new Bone()
  top.add(high)
  limb.lower.add(low)
  const skin = new SkinnedMesh(geometry, fabric)
  top.add(skin)
  top.updateWorldMatrix(true, true)
  skin.bind(new Skeleton([high, low]))
  skin.castShadow = skin.receiveShadow = true
  skin.frustumCulled = false
}
