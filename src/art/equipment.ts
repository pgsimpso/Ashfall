import {
  DoubleSide,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  OctahedronGeometry,
  Skeleton,
  SkinnedMesh,
  TorusGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
  type Object3D,
} from 'three'
import { ramp } from '../game/math.ts'
import { glow, tint, type Materials } from './materials.ts'
import * as M from './model.ts'
import { skinBind } from './rig.ts'

export type RightHandId = 'axe' | 'pike_pole' | 'sledge'
export type LeftHandId = 'lantern' | 'thurible'
export type ArmorId = 'sallet' | 'coat_choir' | 'plate_bell'
export type QuickId = 'flask' | 'oil_vial'

export interface EquipmentLoadout {
  rhand?: string
  lhand?: string
  armor?: string
  insignia?: string
  quick?: string
}

export interface ArmorBundle {
  head: Group
  chest: Group
  pauldronL: Group
  pauldronR: Group
  sleeveL: Group
  sleeveR: Group
  tails: Group
}

export interface ArmSkinTarget {
  skeleton: Skeleton
  bindMatrix: Matrix4
  upperLen: number
  lowerLen: number
}

const { cos: C, max, PI, sin: S } = Math
const H = PI / 2
const U = [-1, 1] as const
const k = 1e3
const T = M.tau

const mm = (a: readonly number[]) => a.map(v => v / k)
const G = (p: Object3D, x = 0, y = 0, z = 0, r?: number | M.XYZ, s?: number | M.XYZ) =>
  M.group(p, x / k, y / k, z / k, r, s)
const L = (p: Object3D, m: Material, d: readonly number[], segs = 12, cols = 3, f?: (p: Vector3, a: number, v: number) => void) =>
  M.loft(p, m, mm(d), segs, f, cols)
const W = (p: Object3D, m: Material, d: readonly number[], sx = 1, segs = 9, rings?: number, f?: (a: number, v: number) => number) =>
  M.sweep(p, m, mm(d), segs, rings, f, sx)
const Y = (p: Object3D, m: Material, x: number, y: number, z: number, rBot: number, rTop: number, h: number, segs = 16, rotX = 0) =>
  M.cylinder(p, m, [x / k, y / k, z / k], rBot / k, rTop / k, h / k, segs, rotX)
const A = (p: Object3D, m: Material, x: number, y: number, z: number, rx: number, ry = rx, rz = ry, segs = 10) =>
  M.ball(p, m, [x / k, y / k, z / k], [rx / k, ry / k, rz / k], segs)
const P = (p: Object3D, m: Material, x: number, y: number, z: number, r: number, t: number, segs = 16, rotX = 0) =>
  M.hoop(p, m, [x / k, y / k, z / k], r / k, t / k, segs, rotX)
const K = (p: Object3D, m: Material, a: M.XYZ, b: M.XYZ, r0: number, r1 = r0, segs = 6, sx = 1) =>
  M.link(p, m, [(a[0] * sx) / k, a[1] / k, a[2] / k], [(b[0] * sx) / k, b[1] / k, b[2] / k], r0 / k, r1 / k, segs)
const D = (p: Object3D, m: Material, x: number, y: number, z: number, w: number, h: number, d: number, bevel = 0, sx = 1) =>
  M.box(p, m, [(x * sx) / k, y / k, z / k], [w / k, h / k, d / k], bevel / k)
const pl = (p: Object3D, m: Material, xy: readonly number[], depth: number, side = 1, bevel = 0) =>
  M.plate(p, m, xy.map((v, i) => (i % 2 ? v : v * side) / k), depth / k, bevel / k)

function facet(part: Mesh) {
  if (part.geometry.index) part.geometry = part.geometry.toNonIndexed()
  part.geometry.computeVertexNormals()
  return part
}

function boss(p: Object3D, m: Material, y: number, z: number, w: number, h: number, d: number, pitch = 0) {
  const o = M.mesh(p, new OctahedronGeometry(1), m, [0, y / k, z / k])
  o.scale.set(w / k, h / k, d / k)
  o.rotation.x = pitch
}

function bindHemMesh(parent: Group, geo: BufferGeometry, mat: Material, skel: Skeleton, bindMatrix: Matrix4): SkinnedMesh {
  const pos = geo.attributes.position
  const idx: number[] = []
  const wts: number[] = []
  const q = new Vector3()
  for (let i = 0; i < pos.count; i++) {
    q.fromBufferAttribute(pos, i)
    const legBone = q.x < 0 ? 1 : 2
    const w = ramp(0.018, 0.178, -q.y) * (0.42 + 0.49 * (1 - ramp(0, 0.18, q.z)))
    idx.push(0, legBone, 0, 0)
    wts.push(1 - w, w, 0, 0)
  }
  const sm = skinBind(parent, geo, mat, idx, wts)
  sm.bind(skel, bindMatrix)
  return sm
}

/**
 * Builds a skinned cloth sleeve matching `clothLimb()` in `rig.ts` bound to the
 * investigator's rest-pose arm skeleton, splitting striped materials into single-material
 * SkinnedMeshes so every sleeve upgrades seamlessly onto Uber-PBR.
 */
export function buildArmSleeve(
  baseMat: Material,
  side: number,
  widthScale: number,
  target: ArmSkinTarget,
  stripes?: { stripe: Material; tape: Material },
): Group {
  const grp = new Group()
  const j = target.upperLen
  const b = j + target.lowerLen - 0.055
  const rows = stripes ? 48 : 20
  const cols = 12
  const qFn = (u: number, v: number, t: number) => 1 - ramp(u, v, Math.abs(t))
  const prof = [-95, 18, -68, 69, 0, 107, 60, 109, 160, 99, 245, 82, 307, 69, 360, 77, 401, 89, 468, 84, 565, 68, 0, 64].map(v => v / 1e3)
  const s0 = prof[0]
  const lastIdx = prof.length - 2
  prof[lastIdx] = b

  const buildBand = (r0: number, r1: number, mat: Material) => {
    const bandRows = r1 - r0
    const geo = M.grid(cols, bandRows, (u, vLocal, p) => {
      const v = (r0 + vLocal * bandRows) / rows
      const ang = u * T
      const d = b + (s0 - b) * v
      let i = 2
      while (i < lastIdx && prof[i] < d) i += 2
      const r = prof[i - 1] + (prof[i + 1] - prof[i - 1]) * ((d - prof[i - 2]) / (prof[i] - prof[i - 2]))
      const n = d * 77 + 2.4 * C(2 * ang + 7 * d) + 1.3 * S(4 * ang - 3 * d)
      const f = 0.0047 * C(7 * ang - 3 * d) + 0.0033 * S(12 * ang + d * 13) + (0.0031 + 0.007 * qFn(0.025, 0.155, j - d)) * S(n) + 0.003 * C(1.8 * n)
      const o = 0.012 * qFn(0.034, 0.172, d - 0.18)
      p.set((S(ang) * (r * 0.92 + f) + side * 0.009 * S(v * PI)) * widthScale, -d + 0.005 * C(3 * ang + 9 * d), (C(ang) * (r + f) + o) * widthScale)
    }, true)
    const uvAttr = geo.attributes.uv
    const idx: number[] = []
    const wts: number[] = []
    for (let i = 0; i < uvAttr.count; i++) {
      const v = (r0 + uvAttr.getY(i) * bandRows) / rows
      uvAttr.setY(i, v)
      const d = b + (s0 - b) * v
      const w = ramp(j - 0.091, j + 0.103, d)
      idx.push(0, 1, 0, 0)
      wts.push(1 - w, w, 0, 0)
    }
    const sm = skinBind(grp, geo, mat, idx, wts)
    sm.bind(target.skeleton, target.bindMatrix)
  }

  if (stripes) {
    let cursor = 0
    for (const r of [5, 28]) {
      buildBand(cursor, r, baseMat)
      buildBand(r, r + 1, stripes.stripe)
      buildBand(r + 1, r + 2, stripes.tape)
      buildBand(r + 2, r + 3, stripes.stripe)
      cursor = r + 3
    }
    buildBand(cursor, rows, baseMat)
  } else {
    buildBand(0, rows, baseMat)
  }
  return grp
}

/**
 * Charred Ash-Hook Pike (`pike_pole`) — exact Choir Watchman hooked polearm
 * from `watch.ts` (photographed for armory.webp cell 0), proportioned to sit
 * cleanly inside the investigator's right fist on the leather grip wrap.
 */
export function buildPikePole(m: Materials): Group {
  const flatIron = tint(m.iron, undefined, { flatShading: true })
  const flatBrass = tint(m.brass, undefined, { flatShading: true })
  const flatSteel = tint(m.steel, 0xc8d0da, { flatShading: true })
  const root = new Group()
  const body = G(root, 0, 85, 0, 0, [0.80, 0.64, 0.80])

  Y(body, m.wood, 0, 359, 0, 26, 23, 1960, 12)
  Y(body, flatIron, 0, -650, 0, 1, 48, 165, 8)
  for (const y of [-610, -460, 150, 857, 1087, 1169]) Y(body, flatBrass, 0, y, 0, 32, 32, 29, 10)
  for (let i = 0; i < 15; i++) Y(body, m.hide, 0, -387 + i * 34, 0, 29, 29, 32, 9).rotation.z = -0.25

  const blade = G(body, 0, 1160)
  pl(blade, flatSteel, [
    -33, 0, -48, 184, -150, 115, -98, 226, -50, 259, -61, 346, 18, 530,
    45, 327, 143, 311, 136, 286, 169, 297, 221, 174, 192, 179, 210, 145, 143, 34,
    157, 174, 115, 222, 64, 192, 30, 127, 26, 0,
  ], 32, 1, 2)
  pl(blade, flatIron, [
    -26, 0, -35, 303, 14, 456, 25, 310, 127, 277, 171, 221, 96, 250, 35, 213, 15, 0,
  ], 54, 1, 2)
  for (const s of U) {
    P(blade, flatBrass, 12, 260, 32 * s, 38, 8, 10)
    K(blade, flatBrass, [12, 318, 30 * s], [12, 413, 30 * s], 11, 1, 4)
    K(blade, flatBrass, [12, 204, 30 * s], [0, 100, 30 * s], 10, 2, 4)
  }

  return M.batch(root)
}

/**
 * Cathedral Breaching Maul (`sledge`) — exact Ash Fiend 7-flanged ember maul
 * from `fiend.ts` (photographed for armory.webp cell 1), proportioned to fit
 * the investigator's right hand grip while preserving its imposing silhouette.
 */
export function buildBreachingMaul(m: Materials): Group {
  const flatIron = tint(m.iron, undefined, { flatShading: true })
  const flatArmor = tint(m.armor, 0x787685, { flatShading: true })
  const root = new Group()
  const body = G(root, 0, 80, 0, 0, [0.55, 0.54, 0.55])

  M.cylinder(body, flatIron, [0, 0.484, 0], 0.043, 0.058, 2.24, 8)
  for (let i = 0; i < 9; i++) {
    M.cylinder(body, m.hide, [0, -0.427 + 0.09 * i, 0], 0.052, 0.054, 0.082, 8).rotation.z = 0.08
  }
  for (const y of [-0.603, -0.407, 0.41, 0.94, 1.002]) {
    M.cylinder(body, m.steel, [0, y, 0], 0.074, 0.071, 0.052, 8)
  }
  M.cylinder(body, flatArmor, [0, -0.695, 0], 0.001, 0.11, 0.258, 6)

  const mh = G(body, 0, 1287, 0, 0, [0.83, 0.92, 0.83])
  L(mh, flatIron, [-251, 71, -174, 125, 182, 143, 303, 92, 469, 2], 8, 2)
  for (let i = 0; i < 7; i++) {
    const fl = G(mh, 0, 0, 0, (T * i) / 7)
    pl(fl, flatIron, [
      64, -304, 209, -290, 176, -225, 327, -140, 234, -91, 218, 22,
      262, 103, 360, 190, 241, 184, 249, 334, 164, 250, 86, 307,
    ], 42, 1, 10)
    pl(fl, flatArmor, [
      91, -231, 177, -161, 273, -141, 195, -94, 173, 18, 214, 121,
      293, 164, 207, 153, 220, 263, 121, 159,
    ], 68, 1, 6)
    pl(fl, m.hot, [
      149, -154, 157, -57, 135, -42, 166, 63, 151, 83, 204, 187,
      168, 86, 187, 64, 152, -37, 174, -56,
    ], 83, 1, 0)
  }
  for (const y of [-0.192, 0.225]) {
    M.cylinder(mh, m.steel, [0, y, 0], 0.141, 0.144, 0.034, 14)
  }

  return M.batch(root)
}

/**
 * Censer of St. Jude (`thurible`) — exact Bell Keeper bossed swinging censer
 * from `keeper.ts` + draped bronze chain links (photographed for armory.webp cell 2),
 * suspended from a brass hand-grip ring at y=+0.211 matching the lantern ring seat.
 */
export function buildThurible(m: Materials): Group {
  const flatIron = tint(m.iron, 0x777779, { flatShading: true })
  const flatBrass = tint(m.brass, undefined, { flatShading: true })
  const flatBronze = tint(m.bronze, undefined, { flatShading: true })
  const root = new Group()

  const bowl = G(root, 0, -85, 0, 0, 0.37)
  L(bowl, flatIron, [
    -331, 0, -294, 145, -191, 264, -148, 293, -63, 321, 7, 337,
    124, 302, 181, 265, 257, 198, 310, 121, 372, 121, 383, 0,
  ], 12, 2)
  for (const [y, r] of [[-179, 272], [15, 338], [121, 302], [293, 151], [371, 124]]) {
    P(bowl, flatBrass, 0, y, 0, r, 19, 12, H)
  }
  for (let i = 0; i < 12; i++) {
    const f = G(bowl, 0, 0, 0, (i * T) / 12)
    boss(f, flatBrass, -82, 317, 64, 99, 33, 0.29)
    boss(f, flatIron, -82, 345, 25, 41, 10, 0.29)
    boss(f, m.heart, 67, 322, 29, 53, 12, -0.29)
    for (const s of U) {
      W(f, flatBrass, [63, 122, 289, 17, 45, 207, 238, 16, 0, 288, 160, 11], s, 5, 4)
    }
  }
  P(bowl, flatIron, 0, 443, 0, 85, 29, 12)

  // Three forged bronze chain links bridging censer top ring (y=+0.079) to left-fist grip ring (y=+0.211)
  const linkGeo = new TorusGeometry(0.0175, 0.007, 5, 10)
  for (let i = 0; i < 3; i++) {
    const lnk = new Mesh(linkGeo, flatBronze)
    lnk.position.set(0, 0.095 + i * 0.031, 0)
    lnk.rotation.y = (i % 2) * H
    lnk.scale.set(0.9, 1.15, 0.9)
    lnk.castShadow = lnk.receiveShadow = true
    root.add(lnk)
  }
  // Exact same top brass ring height/radius as the Parish Lantern so fingers seat cleanly around it
  P(root, flatBronze, 0, 211, 0, 62, 9, 12)

  return M.batch(root)
}

function buildWatchHem(
  coatMat: Material,
  bronzeMat: Material,
  choir: boolean,
  tailsSkel: Skeleton,
  tailsBind: Matrix4,
): Group {
  const grp = new Group()
  const hemLen = choir ? 0.48 : 0.36
  const hemGeo = M.grid(32, 10, (u, v, p) => {
    const t = 1 - v
    const a = (2 * u - 1) * (2.87 - 0.89 * t)
    const f = 0.023 * C(12 * a) + 0.012 * S(19 * a + u * 4)
    const fr = 0.042 * S(39 * u) + 0.020 * S(131 * u) + 0.010 * S(292 * u)
    const l = hemLen - 0.075 * S(2.6 * a + 0.8)
    p.set(
      S(a) * (0.189 + t * (0.088 + f)),
      0.015 - l * t + fr * t ** 4,
      C(a) * (0.139 + t * (0.068 + f)) + (choir ? 0.075 : 0.030) * t * t + t * f,
    )
  })
  bindHemMesh(grp, hemGeo, coatMat, tailsSkel, tailsBind)

  if (choir) {
    for (const s of U) {
      const tabGeo = M.grid(6, 10, (u, v, p) => {
        const t = 1 - v
        const x = (0.104 * s + (0.134 * (u - 0.5) + 0.032 * S(5 * t) * t) * 0.76)
        const y = -0.025 - 0.44 * t + t ** 4 * 0.036 * C(9 * u)
        const z = -0.138 + 0.028 * t * S(t * 6) - 0.042 * t + 0.008 * S(u * 7)
        p.set(x, y, z)
      })
      bindHemMesh(grp, tabGeo, coatMat, tailsSkel, tailsBind)

      for (const ox of [-0.046, 0.046]) {
        const trimHolder = new Group()
        const trimMesh = M.sweep(trimHolder, bronzeMat, [
          0.104 * s + ox, -0.025, -0.138, 0.0055,
          0.104 * s + ox + 0.008 * s, -0.18, -0.152, 0.0045,
          0.104 * s + ox - 0.01 * s, -0.34, -0.182, 0.0045,
          0.104 * s + ox - 0.026 * s, -0.455, -0.19, 0.0025,
        ], 5, 8)
        bindHemMesh(grp, trimMesh.geometry, bronzeMat, tailsSkel, tailsBind)
      }
    }
  }
  return grp
}

/**
 * Sluice-Warden Oilskin Surcoat (`coat_choir`) — exact Sluice Watchman
 * oilskin surcoat, riveted copper intake collar, dial, coiled dock rope,
 * copper diving-bell helmet, and hide/bronze shoulder caps from `watch.ts` (`choir=false`).
 */
export function buildSluiceArmor(
  m: Materials,
  tailsSkel: Skeleton,
  tailsBind: Matrix4,
  armTargets: readonly [ArmSkinTarget, ArmSkinTarget],
): ArmorBundle {
  const flatIron = tint(m.iron, undefined, { flatShading: true })
  const flatBrass = tint(m.brass, undefined, { flatShading: true })
  const flatBronze = tint(m.bronze, undefined, { flatShading: true })
  const copper = tint(flatIron, 0xf19550, { metalness: 0.43 })
  const oilskin = tint(m.coat, 0xc48640, { roughness: 0.94, flatShading: true, side: DoubleSide })

  // 1. Copper diving-bell helmet with glowing aqua portholes & rear valve hose
  const head = new Group()
  const hl = G(head, 0, 102, -12, 0, [0.58, 0.60, 0.59])
  const port = (p: Group, r: number) => {
    const kR = r * 0.84
    const bar = r > 100 ? 14 : 10
    Y(p, flatIron, 0, 0, 19, r, r, 84, 12, H)
    Y(p, m.black, 0, 0, -24, kR, kR, 12, 12, H)
    Y(p, m.aqua, 0, 0, -32, r * 0.68, r * 0.68, 6, 12, H)
    P(p, flatBrass, 0, 0, -27, kR, r * 0.15, 12)
    for (let i = 0; i < 12; i++) {
      const a = (i * T) / 12
      const x = kR * C(a), y = kR * S(a)
      K(p, flatIron, [x, y, -35], [x, y, -52], 10, 10, 6)
    }
    for (const s of U) {
      const x = r * 0.35
      K(p, flatBrass, [x, -r * 0.68, -44], [x, r * 0.34, -44], bar, bar, 6, s)
      K(p, flatBrass, [x, r * 0.34, -44], [0, r * 0.76, -44], bar, bar, 6, s)
    }
    K(p, flatBrass, [-kR, -r * 0.22, -44], [kR, -r * 0.22, -44], bar, bar, 6)
  }
  L(hl, copper, [-241, 174, 162, -151, 218, 211, 51, 224, 228, 161, 189, 186, 222, 99, 97], 12, 3)
  Y(hl, flatBronze, 0, -148, 0, 226, 230, 34, 12)
  Y(hl, flatBronze, 0, 163, 0, 201, 190, 21, 12)
  Y(hl, flatBrass, 0, 222, 0, 105, 93, 29, 12)
  for (let i = 0; i < 12; i++) {
    const rib = G(hl, 0, 0, 0, (i * T) / 12)
    K(rib, flatIron, [0, 161, 179], [0, 170, 206], 11, 11, 6)
    K(rib, flatIron, [0, -148, 211], [0, -148, 243], 12, 12, 6)
    if (i % 2) K(rib, flatBronze, [0, 166, 190], [0, 225, 92], 10, 8, 5)
  }
  port(G(hl, 0, 0, -204), 147)
  for (const s of U) port(G(hl, 196 * s, 0, 0, -s * H), 85)
  const valve = G(hl, -134, 117, 148, [0.79, 0, 0])
  Y(valve, flatIron, 0, 24, 0, 49, 41, 90, 16)
  Y(valve, flatBrass, 0, 80, 0, 50, 43, 29, 6)
  W(hl, m.rubber, [
    120, 77, 170, 32, 195, 92, 232, 33, 218, -32, 268, 33,
    168, -162, 272, 33, 52, -138, 224, 32, 31, -68, 188, 32,
  ], 1, 8, 28, (_, u) => 1 + 0.14 * C(T * u * 20))
  M.batch(head)

  // 2. Waxed ochre oilskin surcoat, copper intake collar, chest dial & coiled dock rope
  const chest = new Group()
  const ch = G(chest, 0, 18, 0, 0, [0.76, 0.92, 0.72])
  L(ch, oilskin, [
    -114, 192, 137, 22, 217, 156, 124, 193, 158, 237, 207, 163,
    339, 232, 184, 448, 249, 190, 532, 231, 157, 594, 136, 108, 687, 92, 89,
  ], 18, 3, (p, a, v) => {
    p.z += 0.012 * S(8 * a - 4 * v) + 0.007 * C(a * 7 + v * 5)
    p.y += 0.013 * S(4 * a + v * 3)
  })
  L(ch, flatIron, [381, 241, 209, 442, 282, 230, 540, 271, 202, 608, 201, 173, 640, 177, 166], 12, 3, (p, a) => {
    p.y -= 0.056 * C(a) ** 2
  })
  for (let i = 0; i < 2; i++) {
    const y = 402 + i * 85, r = 279 - i * 6, d = 238 - i * 15
    L(ch, copper, [y, r, d, y + 46, r + 7, d, y + 116, r - 63, d - 40], 12, 3, (p, a) => { p.y -= 0.06 * C(a) ** 2 })
    L(ch, flatBrass, [y, r + 4, d + 4, y + 14, r + 6, d + 4], 12, 3, (p, a) => { p.y -= 0.06 * C(a) ** 2 })
    for (let j = 0; j < 12; j++) {
      const a = (T * j) / 12, b = y + 34 - 60 * C(a) ** 2
      K(ch, flatIron, [r * S(a), b, (d - 5) * C(a)], [(r + 18) * S(a), b, (d + 16) * C(a)], 13, 12, 6)
    }
  }
  for (const y of [581, 608, 626]) Y(ch, flatBrass, 0, y, -22, 190, 188, 9, 12)
  for (const s of U) {
    D(ch, m.hide, 121, 205, -149, 48, 408, 35, 9, s).rotation.z = -s * 0.14
    D(ch, flatBrass, 121, 206, -171, 57, 42, 18, 6, s)
  }
  const dial = G(ch, 74, 313, -215, 0, 0.77)
  Y(dial, flatBronze, 0, 0, 0, 79, 76, 51, 12, H)
  Y(dial, m.tape, 0, 0, -26, 57, 57, 5, 12, H)
  K(dial, flatIron, [0, 0, -31], [34, 35, -31], 5, 2, 5)
  P(dial, flatBrass, 0, 0, -25, 64, 8, 12)
  const ropeBase = [
    0, 520, 155, 16, 0, 614, 15, 16, 0, 550, -157, 16, 0, 315, -191, 16,
    -78, 46, -141, 16, -81, 11, 119, 16, 0, 269, 167, 16, 0, 520, 155, 16,
  ]
  for (let i = 0; i < 3; i++) {
    const pts = ropeBase.map((v, idx) =>
      idx % 4 === 0 ? v - 177 - i * 21 : idx === 17 ? v - i * 18 : idx === 21 ? v - i * 19 : v,
    )
    W(ch, m.trim, pts, 1, 7, 32, (a, v) => 1 + 0.14 * C(3 * a - v * T * 10))
  }
  M.batch(chest)

  // 3. Waxed hide & cast-bronze diving shoulder caps
  const makeCap = () => {
    const p = new Group()
    const g = G(p, 0, 0, 0, 0, [0.76, 0.91, 0.76])
    L(g, m.hide, [-138, 120, 122, -26, 123, 136, 71, 77, 76, 88, 12, 12], 12, 3)
    Y(g, flatBronze, 0, -143, 0, 124, 125, 29, 16)
    Y(g, flatBronze, 0, 46, 0, 131, 72, 102, 12)
    Y(g, flatBrass, 0, 0, 0, 136, 131, 14, 12)
    return M.batch(p)
  }

  // 4. Waxed oilskin sleeves + lower oilskin hem skinned to rest-pose skeleton
  const sleeveL = buildArmSleeve(oilskin, -1, 0.73, armTargets[0])
  const sleeveR = buildArmSleeve(oilskin, 1, 0.73, armTargets[1])
  const tails = buildWatchHem(oilskin, flatBronze, false, tailsSkel, tailsBind)
  return { head, chest, pauldronL: makeCap(), pauldronR: makeCap(), sleeveL, sleeveR, tails }
}

/**
 * Belfry Iron Plate & Mantle (`plate_bell`) — exact Choir Watchman 3-tier
 * riveted iron gorget, brass sanctuary chain & sunburst reliquary, 4-lame
 * articulated iron pauldrons, and iron sun-halo cowl/mask from `watch.ts` (`choir=true`).
 */
export function buildBelfryArmor(
  m: Materials,
  tailsSkel: Skeleton,
  tailsBind: Matrix4,
  armTargets: readonly [ArmSkinTarget, ArmSkinTarget],
): ArmorBundle {
  const flatIron = tint(m.iron, undefined, { flatShading: true })
  const flatBrass = tint(m.brass, undefined, { flatShading: true })
  const flatBronze = tint(m.bronze, undefined, { flatShading: true })
  const cassock = tint(m.coat, 0x18343a, { roughness: 1.4, flatShading: true, side: DoubleSide })

  // 1. Choir iron mask, deep slate-teal hooded cowl & radiating iron/brass sun-halo crown
  const head = new Group()
  const h = G(head, 0, 22, 0, 0, [0.58, 0.62, 0.62])
  L(h, cassock, [
    -137, 232, 182, 60, -34, 187, 162, 30, 88, 180, 168, 32,
    227, 173, 184, 10, 315, 140, 154, 18, 398, 48, 77, 62, 427, 2, 5, 78,
  ], 16, 4, (p, a, v) => {
    p.x += 0.013 * S(7 * a + v)
    p.z += 0.021 * S(6 * a - 2 * v) + 0.074 * max(0, -C(a)) ** 4
  })
  A(h, m.black, 0, 137, -114, 153, 179, 108, 12)
  const mk = G(h, 0, 120, -170)
  L(mk, flatIron, [
    -164, 8, 25, -45, -98, 72, 68, -30, -19, 121, 79, -18,
    49, 129, 92, 0, 111, 132, 82, 0, 183, 5, 9, 0,
  ], 12, 4, (p, a) => { p.z -= 0.021 * max(0, -C(a)) ** 7 })
  for (const s of U) {
    const e = G(mk, 0, 34, -119, -s * 0.43)
    pl(e, m.black, [9, 3, 124, 40, 92, -8, 42, -30], 25, s)
    pl(G(e, 0, 0, -14), m.eye, [23, 0, 102, 24, 72, -5, 40, -14], 4, s)
    K(e, flatBrass, [6, 8, -15], [124, 43, -14], 16, 6, 4, s)
    K(mk, flatBrass, [0, 156, -68], [62, 95, -90], 8, 6, 4, s)
    K(mk, flatBrass, [62, 95, -90], [111, 77, -58], 6, 4, 4, s)
    K(mk, flatBronze, [114, 24, -53], [45, -105, -96], 13, 4, 4, s)
    for (let i = 0; i < 3; i++) {
      const x = 13 + i * 18
      K(mk, m.black, [x, -31, -115 + i * 9], [x * 0.58, -121 + i * 10, -108 + i * 6], 8, 4, 5, s)
    }
    W(h, flatBronze, [
      0, 348, -124, 17, 131, 249, -132, 18, 147, 89, -114, 12,
      122, -39, -152, 21, 173, -131, -154, 2,
    ], s, 8)
  }
  K(mk, flatBrass, [0, 156, -68], [0, 111, -109], 4, 9, 4)
  K(mk, flatBrass, [0, 111, -109], [0, 79, -108], 9, 13, 4)
  K(mk, flatBrass, [0, 79, -108], [0, -24, -145], 13, 18, 4)
  K(mk, flatIron, [0, -24, -145], [0, -153, -83], 18, 3, 4)
  P(h, flatBrass, 0, 134, 110, 222, 14, 18)
  P(h, flatIron, 0, 134, 110, 250, 10, 18)
  for (let i = -4; i < 5; i++) {
    const ray = G(h, 0, 134, 110, [0, 0, (i * PI) / 9])
    K(ray, flatIron, [0, 202, 0], [0, 247, 9], 12, 32, 4)
    K(ray, flatIron, [0, 247, 9], [0, i % 2 ? 319 : 366, 44], 32, 0, 4)
    K(ray, flatBrass, [0, 218, -18], [0, 266, -12], 12, 0, 4)
  }
  M.batch(head)

  // 2. Deep slate-teal cassock, 3-tier riveted belfry iron plate, brass chain & sunburst reliquary
  const chest = new Group()
  const ch = G(chest, 0, 18, 0, 0, [0.74, 0.92, 0.72])
  L(ch, cassock, [
    -114, 192, 137, 22, 217, 156, 124, 193, 158, 237, 207, 163,
    339, 232, 184, 448, 249, 190, 532, 231, 157, 594, 136, 108, 687, 92, 89,
  ], 18, 3, (p, a, v) => {
    p.z += 0.012 * S(8 * a - 4 * v) + 0.007 * C(a * 7 + v * 5)
    p.y += 0.013 * S(4 * a + v * 3)
  })
  for (let i = 0; i < 3; i++) {
    const y = 451 + i * 42, r = 312 - i * 54, d = 219 - i * 9
    L(ch, i === 1 ? flatBronze : flatIron, [y, r, d, y + 22, r - 6, d - 9, y + 99, 111, 126], 12, 3, (p, a, v) => {
      p.y += (0.065 * C(a) - 0.044 * C(a * 2) - 0.031 * C(6 * a)) * (1 - v)
    })
  }
  for (let i = 0; i < 23; i++) {
    const t = i / 22, sv = S(t * PI)
    P(ch, flatBrass, 430 * t - 215, 461 - sv * 204, -180 - 60 * sv, 18, 3.8, 8).rotation.y = i % 2 ? 1.03 : 0
  }
  const ic = G(ch, 0, 224, -244)
  P(ic, flatBrass, 0, 0, 0, 48, 9, 14)
  for (let i = 0; i < 8; i++) {
    Y(G(ic, 0, 0, 0, [0, 0, (T * i) / 8]), flatBrass, 0, 44, 0, 15, 1, i % 2 ? 37 : 88, 4)
  }
  A(ic, m.candle, 0, 0, 0, 23, 28, 17, 10)
  M.batch(chest)

  // 3. Heavy 4-lame articulated belfry iron & brass pauldrons
  const makePauldron = (s: number) => {
    const p = new Group()
    const g = G(p, 0, 0, 0, 0, [0.76, 0.91, 0.76])
    for (let i = 0; i < 4; i++) {
      const y = -191 + 54 * i, r = 129 + i * 4
      const rim = (pt: Vector3, t: number) => {
        pt.y += 0.24 * s * pt.x - 0.027 * C(t * 4) * Math.min(1, Math.hypot(pt.x, pt.z) * 10)
      }
      L(g, flatIron, [
        y, r, r * 1.13, y + 41, r - 9, r + 2, y + 103, 80, 90,
        ...(i === 3 ? [y + 134, 6, 7] : []),
      ], 12, 3, rim)
      L(g, i === 3 ? flatBrass : flatBronze, [y, r + 3, r * 1.13 + 3, y + 12, r + 1, r * 1.13], 12, 3, rim)
    }
    return M.batch(p)
  }

  // 4. Slate-wool choir sleeves + lower cassock hem + bronze-trimmed front tabs
  const sleeveWool = tint(m.canvas, 0x343d46, { metalness: 0.015 })
  sleeveWool.normalScale.setScalar(0.47)
  const sleeveL = buildArmSleeve(sleeveWool, -1, 0.73, armTargets[0])
  const sleeveR = buildArmSleeve(sleeveWool, 1, 0.73, armTargets[1])
  const tails = buildWatchHem(cassock, flatBronze, true, tailsSkel, tailsBind)
  return { head, chest, pauldronL: makePauldron(-1), pauldronR: makePauldron(1), sleeveL, sleeveR, tails }
}

/**
 * Crimson Tincture Flask (`flask`) — exact faceted wire-caged crimson apothecary
 * bottle photographed for equipment.webp cell 1, hung at the investigator's hip belt.
 */
export function buildHipFlask(m: Materials): Group {
  const root = new Group()
  const holder = G(root, 148, -62, 162, [0.12, 0.42, -0.18], 0.44)

  const wireBronze = tint(m.bronze, 0x987a56, { roughness: 0.38, metalness: 0.76, flatShading: true })
  const capBrass = tint(m.brass, 0xb6945c, { roughness: 0.36, metalness: 0.78, flatShading: true })
  const corkMat = tint(m.wood, 0x644730, { roughness: 0.88, metalness: 0.0 })
  const crimsonLiquid = new MeshStandardMaterial({
    color: 0x9c1618,
    emissive: 0x7c1012,
    emissiveIntensity: 0.85,
    roughness: 0.22,
    metalness: 0.02,
    normalMap: m.map('grain-n'),
  })
  const crimsonHeart = glow(0xff381e, 2.2)

  const opaque = new Group()
  holder.add(opaque)
  M.loft(opaque, crimsonLiquid, [
    -0.112, 0.076, -0.102, 0.094, -0.068, 0.109, -0.015, 0.110, 0.025, 0.099, 0.034, 0.002,
  ], 10, undefined, 2)
  M.ball(opaque, crimsonHeart, [0, -0.035, 0], [0.052, 0.048, 0.052], 10)
  M.cylinder(opaque, corkMat, [0, 0.174, 0], 0.038, 0.040, 0.036, 10)
  M.cylinder(opaque, capBrass, [0, 0.194, 0], 0.048, 0.052, 0.018, 10)
  for (let i = 0; i < 6; i++) {
    const a = (i * T) / 6
    const g = M.group(opaque, C(a) * 0.044, 0.214, S(a) * 0.044, -a)
    facet(M.cylinder(g, capBrass, [0, 0, 0], 0.013, 0.002, 0.032, 4))
  }
  // Belt clasp ring at crown
  M.hoop(opaque, wireBronze, [0, 0.245, 0], 0.038, 0.009, 10)
  for (const [y, r] of [[-0.105, 0.108], [-0.025, 0.129], [0.068, 0.091], [0.112, 0.050]]) {
    M.hoop(opaque, wireBronze, [0, y, 0], r, 0.008, 14, H)
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * T) / 8, ca = C(a), sa = S(a)
    M.sweep(opaque, wireBronze, [
      ca * 0.095, -0.118, sa * 0.095, 0.007,
      ca * 0.128, -0.065, sa * 0.128, 0.0075,
      ca * 0.130, -0.005, sa * 0.130, 0.0075,
      ca * 0.100, 0.058, sa * 0.100, 0.007,
      ca * 0.050, 0.112, sa * 0.050, 0.0068,
    ], 4, 12)
  }
  M.batch(opaque)

  const bottleGlass = tint(m.glass, 0xb8a29e, { roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.24, depthWrite: false })
  bottleGlass.userData.dynamicMat = true
  const glassMesh = facet(M.loft(holder, bottleGlass, [
    -0.125, 0.088, -0.115, 0.105, -0.075, 0.122, -0.015, 0.124,
    0.038, 0.112, 0.075, 0.082, 0.096, 0.046, 0.142, 0.044, 0.154, 0.056, 0.164, 0.056,
  ], 10, undefined, 2))
  glassMesh.castShadow = glassMesh.receiveShadow = false

  return root
}

/**
 * Bitter Ash-Salt Phial (`oil_vial`) — exact octagonal teal-brine glass phial
 * with crimson wax lip photographed for armory.webp cell 5, hung at the hip belt.
 */
export function buildHipVial(m: Materials): Group {
  const root = new Group()
  const holder = G(root, 148, -62, 162, [0.12, 0.42, -0.18], 0.46)

  const wireBronze = tint(m.bronze, 0x987a56, { roughness: 0.38, metalness: 0.76, flatShading: true })
  const capBrass = tint(m.brass, 0xb6945c, { roughness: 0.36, metalness: 0.78, flatShading: true })
  const corkMat = tint(m.wood, 0x644730, { roughness: 0.88, metalness: 0.0 })
  const waxSeal = tint(m.hide, 0x7c281e, { roughness: 0.44, metalness: 0.06, flatShading: false })
  const brineMat = new MeshStandardMaterial({
    color: 0x247c9a,
    emissive: 0x1c6e8e,
    emissiveIntensity: 0.85,
    roughness: 0.22,
    metalness: 0.02,
    normalMap: m.map('grain-n'),
  })
  const saltCore = glow(0x7be0ff, 2.2)

  const opaque = new Group()
  holder.add(opaque)
  M.loft(opaque, brineMat, [
    -0.124, 0.054, -0.114, 0.068, -0.055, 0.080, 0.002, 0.066, 0.012, 0.002,
  ], 8, undefined, 2)
  M.ball(opaque, saltCore, [0, -0.055, 0], [0.036, 0.032, 0.036], 10)
  M.hoop(opaque, wireBronze, [0, -0.112, 0], 0.080, 0.007, 12, H)
  M.hoop(opaque, capBrass, [0, 0.005, 0], 0.084, 0.008, 12, H)
  M.hoop(opaque, wireBronze, [0, 0.085, 0], 0.042, 0.0075, 12, H)
  for (let i = 0; i < 4; i++) {
    const a = (i * T) / 4 + PI / 4, ca = C(a), sa = S(a)
    M.sweep(opaque, wireBronze, [
      ca * 0.078, -0.115, sa * 0.078, 0.0062,
      ca * 0.095, -0.055, sa * 0.095, 0.0065,
      ca * 0.082, 0.006, sa * 0.082, 0.0062,
      ca * 0.044, 0.085, sa * 0.044, 0.0058,
    ], 4, 10)
  }
  M.cylinder(opaque, corkMat, [0, 0.168, 0], 0.030, 0.034, 0.042, 10)
  M.loft(opaque, waxSeal, [0.132, 0.046, 0.148, 0.049, 0.160, 0.043, 0.166, 0.035], 12, (p, a, v) => {
    if (v < 0.45) p.y -= 0.022 * Math.max(0, S(a * 3 + 0.4)) ** 1.6
  }, 2)
  M.hoop(opaque, capBrass, [0, 0.144, 0], 0.047, 0.0055, 12, H)
  M.hoop(opaque, wireBronze, [0, 0.215, 0], 0.036, 0.0085, 10)
  M.batch(opaque)

  const tealGlass = tint(m.glass, 0x80b8cc, { roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.24, depthWrite: false })
  tealGlass.userData.dynamicMat = true
  const glassMesh = facet(M.loft(holder, tealGlass, [
    -0.135, 0.064, -0.125, 0.078, -0.055, 0.092, 0.015, 0.076,
    0.058, 0.042, 0.122, 0.036, 0.138, 0.046, 0.148, 0.046,
  ], 8, undefined, 2))
  glassMesh.castShadow = glassMesh.receiveShadow = false

  return root
}

export const MANTLE_THEMES: Record<ArmorId, { cloth: number; border: readonly [number, number, number] } | null> = {
  sallet: { cloth: 0xa43c2f, border: [1.56, 4.1, 1] },
  coat_choir: null,
  plate_bell: { cloth: 0x3b464f, border: [2.15, 2.05, 1.85] },
}

export const ARMOR_HEAD_SPHERES: Record<ArmorId, readonly [number, number, number, number][]> = {
  sallet: [
    [0.052, 0, 0.329, -0.079],
    [0.193, 0, 0.191, 0.018],
    [0.130, 0, 0.106, -0.078],
    [0.082, 0, 0.176, 0.179],
  ],
  coat_choir: [
    [0.180, 0, 0.102, -0.012],
    [0.145, 0, 0.102, -0.095],
    [0.115, 0.095, 0.075, 0.115],
    [0.095, 0.075, 0.005, 0.125],
  ],
  plate_bell: [
    [0.195, 0, 0.165, -0.025],
    [0.145, 0, 0.235, 0.055],
    [0.120, 0.135, 0.195, 0.065],
    [0.120, -0.135, 0.195, 0.065],
  ],
}

export const WEAPON_FX: Record<RightHandId, {
  head: M.XYZ
  edge: M.XYZ
  trailTip: M.XYZ
  trailHeel: M.XYZ
  probes: readonly M.XYZ[]
  rollSpheres: readonly [number, number, number, number][]
  fires: boolean
  haloVisible: boolean
  haloColor: number
  haloIntensity: number
  haloScale: number
  lightColor: number
  lightScale: number
}> = {
  axe: {
    head: [0.032, 0.648, 0],
    edge: [0.195, 0.030, 0],
    trailTip: [0.256, 0.123, 0],
    trailHeel: [0.168, -0.180, 0],
    probes: [[0.29, 0.78, 0], [0.204, 0.462, 0], [-0.227, 0.67, 0], [-0.04, -0.315, 0]],
    rollSpheres: [
      [0.054, 0.278, 0.765, 0],
      [0.053, -0.205, 0.67, 0],
      [0.042, 0.205, 0.466, 0],
      [0.049, 0, -0.294, 0],
    ],
    fires: true,
    haloVisible: true,
    haloColor: 0xff5716,
    haloIntensity: 0.31,
    haloScale: 1.3,
    lightColor: 0xff6926,
    lightScale: 1,
  },
  pike_pole: {
    head: [0.016, 0.920, 0],
    edge: [0.085, 0.060, 0],
    trailTip: [0.030, 0.250, 0],
    trailHeel: [0.110, -0.100, 0],
    probes: [[0.02, 1.175, 0], [0.18, 0.96, 0], [-0.125, 0.96, 0], [0, 0.48, 0], [0, -0.388, 0]],
    rollSpheres: [
      [0.048, 0.02, 1.145, 0],
      [0.065, 0.145, 0.955, 0],
      [0.055, -0.095, 0.965, 0],
      [0.048, 0, -0.358, 0],
    ],
    fires: false,
    haloVisible: false,
    haloColor: 0xff9a52,
    haloIntensity: 0,
    haloScale: 0.5,
    lightColor: 0xff8040,
    lightScale: 0,
  },
  sledge: {
    head: [0, 0.780, 0],
    edge: [0.160, 0.060, 0],
    trailTip: [0.160, 0.220, 0],
    trailHeel: [0.130, -0.180, 0],
    probes: [
      [0, 1.02, 0],
      [0.145, 0.96, 0.145],
      [-0.145, 0.96, -0.145],
      [0.145, 0.96, -0.145],
      [-0.145, 0.96, 0.145],
      [0.175, 0.85, 0],
      [-0.165, 0.85, 0],
      [0, 0.85, 0.175],
      [0, 0.85, -0.175],
      [0.16, 0.66, 0.16],
      [-0.16, 0.66, -0.16],
      [0, -0.37, 0],
    ],
    rollSpheres: [
      [0.178, 0, 0.84, 0],
      [0.145, 0, 0.68, 0],
      [0.095, 0, 0.935, 0],
      [0.062, 0, -0.325, 0],
    ],
    fires: false,
    haloVisible: true,
    haloColor: 0xff3e0c,
    haloIntensity: 0.24,
    haloScale: 0.95,
    lightColor: 0xff4c18,
    lightScale: 0.52,
  },
}

export const CATALYST_FX: Record<LeftHandId, {
  lightColor: number
  auraColor: number
  auraIntensity: number
  flameBlue: number
  flamePos: M.XYZ
  flameScale: M.XYZ
}> = {
  lantern: {
    lightColor: 0x2c96ff,
    auraColor: 0x208cff,
    auraIntensity: 0.87,
    flameBlue: 1,
    flamePos: [0, -0.11, 0],
    flameScale: [1, 1, 1],
  },
  thurible: {
    lightColor: 0xff8a2a,
    auraColor: 0xff781e,
    auraIntensity: 0.87,
    flameBlue: 0,
    flamePos: [0, 0.052, 0],
    flameScale: [0.76, 0.44, 1],
  },
}

export function normalizeSlot<K extends string>(value: string | undefined, valid: readonly K[], fallback: K): K {
  return value && (valid as readonly string[]).includes(value) ? (value as K) : fallback
}

export const VALID_RHAND: readonly RightHandId[] = ['axe', 'pike_pole', 'sledge']
export const VALID_LHAND: readonly LeftHandId[] = ['lantern', 'thurible']
export const VALID_ARMOR: readonly ArmorId[] = ['sallet', 'coat_choir', 'plate_bell']
export const VALID_QUICK: readonly QuickId[] = ['flask', 'oil_vial']
