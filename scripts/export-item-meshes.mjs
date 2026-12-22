import fs from 'node:fs'
import path from 'node:path'
import * as THREE from 'three'
import { fiend } from '../src/art/fiend.ts'
import { investigator } from '../src/art/investigator.ts'
import { keeper } from '../src/art/keeper.ts'
import { glow, materials, solid, tint } from '../src/art/materials.ts'
import * as M from '../src/art/model.ts'
import { watch } from '../src/art/watch.ts'

const OUT_DIR = path.resolve('.tmp-blender-studio/meshes')
fs.mkdirSync(OUT_DIR, { recursive: true })

// Stub TextureLoader map factory matching src/art/materials.ts & tests/materials.test.mjs
function makeMockMaps() {
  const cache = new Map()
  return name => {
    let t = cache.get(name)
    if (!t) {
      t = new THREE.Texture()
      t.name = name
      cache.set(name, t)
    }
    return t
  }
}

const mats = materials(makeMockMaps())

function serializeMaterial(mat, matIndex) {
  const isBasic = mat.isMeshBasicMaterial || mat.type === 'MeshBasicMaterial'
  const c = mat.color ? [mat.color.r, mat.color.g, mat.color.b] : [0.8, 0.8, 0.8]
  const em = mat.emissive ? [mat.emissive.r, mat.emissive.g, mat.emissive.b] : [0, 0, 0]
  const emI = mat.emissiveIntensity ?? 0
  // Detect glow() MeshBasicMaterial (HDR colors > 1.0) vs normal MeshBasicMaterial (stained glass)
  const maxC = Math.max(c[0], c[1], c[2])
  const isGlow = isBasic && !mat.map && maxC > 1.01
  return {
    name: `mat_${matIndex}`,
    type: mat.type,
    color: c,
    roughness: mat.roughness ?? 0.72,
    metalness: mat.metalness ?? 0.08,
    emissive: em,
    emissiveIntensity: emI,
    isBasic,
    isGlow,
    flameShell: !!mat.userData?.flameShell,
    liquidGlass: !!mat.userData?.liquidGlass,
    flatShading: !!mat.flatShading,
    vertexColors: !!mat.vertexColors,
    transparent: !!mat.transparent,
    opacity: mat.opacity ?? 1.0,
    transmission: mat.userData?.transmission ?? 0,
    ior: mat.userData?.ior ?? 1.48,
    absorption: mat.userData?.absorption ?? null,
    map: mat.map?.name ?? null,
    normalMap: mat.normalMap?.name ?? null,
    normalScale: mat.normalScale ? mat.normalScale.x : 1.0,
    roughnessMap: mat.roughnessMap?.name ?? null,
    side: mat.side ?? THREE.FrontSide,
  }
}

function serializeObject(rootObj, options = {}) {
  rootObj.updateWorldMatrix(true, true)
  const meshes = []
  const matMap = new Map()
  const matList = []
  const v = new THREE.Vector3()
  const n = new THREE.Vector3()
  const normalMat = new THREE.Matrix3()

  rootObj.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return
    if (node instanceof THREE.SkinnedMesh && !options.includeSkinned) return
    if (node.userData?.flame || node.userData?.halo) return
    if (node.material instanceof THREE.ShaderMaterial) return
    if (options.filter && !options.filter(node)) return

    const geo = node.geometry
    const posAttr = geo.attributes.position
    if (!posAttr || posAttr.count === 0) return

    const mat = Array.isArray(node.material) ? node.material[0] : node.material
    let matIdx = matMap.get(mat)
    if (matIdx === undefined) {
      matIdx = matList.length
      matMap.set(mat, matIdx)
      matList.push(serializeMaterial(mat, matIdx))
    }

    const wm = node.matrixWorld
    const det = wm.determinant()
    const flipWinding = det < 0
    normalMat.getNormalMatrix(wm)

    const count = posAttr.count
    const positions = new Array(count * 3)
    for (let i = 0; i < count; i++) {
      v.fromBufferAttribute(posAttr, i).applyMatrix4(wm)
      // Three.js (+X right, +Y up, +Z front) -> Blender (+X right, -Z forward/back -> Y=-z, +Y up -> Z=y)
      positions[i * 3] = +v.x.toFixed(6)
      positions[i * 3 + 1] = +(-v.z).toFixed(6)
      positions[i * 3 + 2] = +v.y.toFixed(6)
    }

    const normAttr = geo.attributes.normal
    let normals = null
    if (normAttr) {
      normals = new Array(count * 3)
      for (let i = 0; i < count; i++) {
        n.fromBufferAttribute(normAttr, i).applyMatrix3(normalMat).normalize()
        normals[i * 3] = +n.x.toFixed(5)
        normals[i * 3 + 1] = +(-n.z).toFixed(5)
        normals[i * 3 + 2] = +n.y.toFixed(5)
      }
    }

    const uvAttr = geo.attributes.uv
    let uvs = null
    if (uvAttr) {
      uvs = new Array(count * 2)
      for (let i = 0; i < count; i++) {
        uvs[i * 2] = +uvAttr.getX(i).toFixed(5)
        uvs[i * 2 + 1] = +uvAttr.getY(i).toFixed(5)
      }
    }

    const colAttr = geo.attributes.color
    let colors = null
    if (colAttr) {
      colors = new Array(count * 3)
      for (let i = 0; i < count; i++) {
        colors[i * 3] = +colAttr.getX(i).toFixed(4)
        colors[i * 3 + 1] = +colAttr.getY(i).toFixed(4)
        colors[i * 3 + 2] = +colAttr.getZ(i).toFixed(4)
      }
    }

    const idxAttr = geo.index
    const indices = []
    if (idxAttr) {
      for (let i = 0; i < idxAttr.count; i += 3) {
        const a = idxAttr.getX(i)
        const b = idxAttr.getX(i + 1)
        const c = idxAttr.getX(i + 2)
        if (flipWinding) indices.push(a, c, b)
        else indices.push(a, b, c)
      }
    } else {
      for (let i = 0; i < count; i += 3) {
        if (flipWinding) indices.push(i, i + 2, i + 1)
        else indices.push(i, i + 1, i + 2)
      }
    }

    meshes.push({
      name: node.name || `part_${meshes.length}`,
      matIndex: matIdx,
      positions,
      normals,
      uvs,
      colors,
      indices,
    })
  })

  return { materials: matList, meshes }
}

function writeAsset(id, obj, options) {
  const data = serializeObject(obj, options)
  if (!data.meshes.length) throw new Error(`No meshes serialized for ${id}`)
  const outPath = path.join(OUT_DIR, `${id}.json`)
  fs.writeFileSync(outPath, JSON.stringify(data))
  const verts = data.meshes.reduce((s, m) => s + m.positions.length / 3, 0)
  const tris = data.meshes.reduce((s, m) => s + m.indices.length / 3, 0)
  console.log(`Exported ${id.padEnd(16)} | ${data.meshes.length} parts | ${verts} verts | ${tris} tris`)
}

// Helper for crisp faceted mid-poly look matching investigator.ts
function facet(part) {
  if (part.geometry.index) part.geometry = part.geometry.toNonIndexed()
  part.geometry.computeVertexNormals()
  return part
}

// =========================================================================
// 1. EXTRACT REAL IN-GAME HERO ASSETS (investigator.ts)
// =========================================================================
const heroScene = new THREE.Scene()
const hero = investigator(heroScene, mats, { value: 0 })
hero.root.updateMatrixWorld(true)

// 1a. axe — exact Halligan Axe mesh from investigator.ts lines 186-213
// right.end children: [0]=glove batched group, [1]=head (flame sprites), [2]=axe batched group
const axeRoot = new THREE.Group()
const axeChild = hero.right.end.children[2]
axeRoot.add(axeChild.clone(true))
writeAsset('axe', axeRoot)

// 1b. lantern — exact Ghost-Flame Parish Lantern from investigator.ts lines 218-239
const lanternRoot = new THREE.Group()
for (const ch of hero.lamp.lamp.children) {
  if (ch instanceof THREE.PointLight || ch instanceof THREE.Sprite) continue
  if (ch === hero.lamp.core) continue
  lanternRoot.add(ch.clone(true))
}
// Sculpted 3D inner ghost-flame teardrop (replaces camera-facing GLSL sprite for Cycles raytracing)
// Outer flame shell uses Fresnel-translucency in Cycles so the white-hot inner core shines cleanly through!
const wickMat = tint(mats.iron, 0x262930, { roughness: 0.7 })
M.cylinder(lanternRoot, wickMat, [0, -0.072, 0], 0.028, 0.022, 0.036, 8)
const flameOuter = glow(0x289cf5, 3.2)
flameOuter.userData = { flameShell: true }
M.loft(lanternRoot, flameOuter, [
  -0.058, 0.008, -0.044, 0.030, -0.022, 0.040, 0.004, 0.031,
  0.034, 0.017, 0.062, 0.007, 0.088, 0.001,
], 14, (p, a, v) => {
  p.x += (0.009 * Math.sin(v * 7.5 + a * 2) + 0.005 * Math.cos(a * 3 - v * 5)) * v
  p.z += (0.007 * Math.cos(v * 6.5 - a) + 0.004 * Math.sin(a * 3 + v * 4)) * v
}, 2)
const flameCore = glow(0xd6f6ff, 6.5)
M.loft(lanternRoot, flameCore, [
  -0.050, 0.004, -0.034, 0.018, -0.010, 0.021, 0.020, 0.011, 0.052, 0.001,
], 12, (p, a, v) => {
  p.x += 0.004 * Math.sin(v * 6 + a) * v
}, 2)
// Make hexagonal glass ultra-clear smoky cathedral panes so the sculpted blue flame reads crisply inside!
lanternRoot.traverse(o => {
  if (o instanceof THREE.Mesh && o.material?.transparent) {
    const gMat = o.material.clone()
    gMat.color.setHex(0x90c6dc)
    gMat.opacity = 0.09
    gMat.roughness = 0.06
    gMat.userData = { transmission: 0.95, ior: 1.44 }
    o.material = gMat
  }
})
writeAsset('lantern', lanternRoot)

// 1c. sallet — exact Inquisitor Fire-Sallet & Respirator Mask from investigator.ts lines 70-114
const salletRoot = new THREE.Group()
for (const ch of hero.head.children) {
  if (ch.type === 'Bone' || ch instanceof THREE.Sprite) continue
  const clone = ch.clone(true)
  // Give the dark amber goggle lenses a glossy smoked-glass reflection matching in-game look
  clone.traverse(n => {
    if (n instanceof THREE.Mesh && n.material?.color?.getHex?.() === 0x36291b) {
      const lensMat = n.material.clone()
      lensMat.color.setHex(0x1b1510)
      lensMat.roughness = 0.12
      lensMat.metalness = 0.25
      n.material = lensMat
    }
  })
  salletRoot.add(clone)
}
// Recessed shadow interior inside lower collar opening so the underside doesn't look hollow
const salletPlug = new THREE.Group()
salletPlug.position.set(0, 0.041, 0)
salletPlug.scale.setScalar(0.79)
M.cylinder(salletPlug, mats.black, [0, -0.078, 0.038], 0.106, 0.098, 0.065, 14)
salletRoot.add(salletPlug)
writeAsset('sallet', salletRoot)

// 1d. badge — Arson Bureau Maltese Crest using exact maltese polygon from investigator.ts line 14
const badgeRoot = new THREE.Group()
const maltese = [
  0, 34, 27, 49, 10, 10, 49, 27, 34, 0, 49, -27, 10, -10, 27, -49,
  0, -34, -27, -49, -10, -10, -49, -27, -34, 0, -49, 27, -10, 10, -27, 49,
].map(x => x / 1000)
const malteseInner = maltese.map(x => x * 0.82)
const bronzeAged = tint(mats.bronze, 0x8c6d48, { roughness: 0.46, metalness: 0.70, flatShading: true })
const ironDark = tint(mats.iron, 0x4b525c, { roughness: 0.50, metalness: 0.66, flatShading: true })
const brassBright = tint(mats.brass, 0xb8945c, { roughness: 0.40, metalness: 0.74, flatShading: true })
// Main forged bronze Maltese cross plate + recessed iron inner panels
M.plate(badgeRoot, bronzeAged, maltese, 0.011, 0.0022)
const innerPl = M.plate(badgeRoot, ironDark, malteseInner, 0.005, 0.001)
innerPl.position.z = 0.005
// Central hammered ring + dark socket + rivets on each arm
M.hoop(badgeRoot, bronzeAged, [0, 0, 0.0065], 0.0205, 0.0038, 24)
M.cylinder(badgeRoot, mats.black, [0, 0, 0.0048], 0.0175, 0.0175, 0.005, 20, Math.PI / 2)
// 8 studs around central ring + 3 rivets per arm
for (let i = 0; i < 8; i++) {
  const a = (i * M.tau) / 8 + Math.PI / 8
  M.ball(badgeRoot, brassBright, [Math.cos(a) * 0.0205, Math.sin(a) * 0.0205, 0.0098], [0.0019, 0.0019, 0.0016], 8)
}
for (let i = 0; i < 4; i++) {
  const a = (i * M.tau) / 4
  const ca = Math.cos(a), sa = Math.sin(a)
  const px = -sa, py = ca
  for (const [d, off] of [[0.031, 0], [0.038, -0.013], [0.038, 0.013]]) {
    M.ball(badgeRoot, brassBright, [ca * d + px * off, sa * d + py * off, 0.0085], [0.002, 0.002, 0.0016], 8)
  }
}
// Sculpted brass/ember Bureau flame insignia at center
const flamePoly = [
  0, -11, 6, -9, 10, -3, 9, 4, 6, 9, 5, 3, 2, 7, 1, 13, -3, 7, -4, 3, -6, 8, -9, 2, -9, -4, -6, -9,
].map(x => x / 1000)
const flEmblem = M.plate(badgeRoot, brassBright, flamePoly, 0.0045, 0.0012)
flEmblem.position.z = 0.0075
// Subtle warm forged ember glow behind the central flame core
M.ball(badgeRoot, glow(0xff6b22, 1.35), [0, -0.002, 0.0058], [0.006, 0.007, 0.002], 8)
M.batch(badgeRoot)
writeAsset('badge', badgeRoot)

// =========================================================================
// 2. EXTRACT REAL IN-GAME ENEMY / BOSS / WEAPON / ARMOR ASSETS
// =========================================================================

// 2a. pike_pole — exact Choir Watchman Hooked Pike from watch.ts lines 167-180
const choirScene = new THREE.Scene()
const choir = watch(choirScene, mats, true)
choir.model.root.updateMatrixWorld(true)
const pikeRoot = new THREE.Group()
pikeRoot.add(choir.model.weapon.mesh.children[0].clone(true))
writeAsset('pike_pole', pikeRoot)

// 2b. plate_bell — exact Choir Watchman Belfry Iron Plate & Articulated Pauldrons from watch.ts
function extractArmorBust(watchActor, includeHem = false, isChoir = false) {
  const bust = new THREE.Group()
  const { chest, pelvis, head, left, right, legs, weapon } = watchActor.model
  const skipChest = new Set([head, left.upper, right.upper, watchActor.target])
  for (const ch of chest.children) {
    if (skipChest.has(ch) || ch.type === 'Bone' || ch instanceof THREE.Sprite) continue
    const clone = ch.clone(true)
    if (isChoir) {
      // Deepen Choir Watchman's matte slate-teal cassock under-fabric to match in-game roughness=1.71 darkness
      clone.traverse(n => {
        if (n instanceof THREE.Mesh && n.material?.color?.getHex?.() === 0x246469) {
          const darkCassock = n.material.clone()
          darkCassock.color.setHex(0x132b30)
          darkCassock.roughness = 0.96
          darkCassock.metalness = 0.02
          n.material = darkCassock
        }
      })
    }
    bust.add(clone)
  }
  const skipPelvis = new Set([chest, legs[0].upper, legs[1].upper])
  const pelvisSkipList = new Set([
    ...skipPelvis,
    ...(includeHem ? [] : [watchActor.hem, ...(watchActor.tabs ?? [])]),
  ])
  for (const ch of pelvis.children) {
    if (pelvisSkipList.has(ch) || ch.type === 'Bone' || ch instanceof THREE.Sprite) continue
    // Keep pelvis belt/pouches (and hem if requested)
    bust.add(ch.clone(true))
  }
  for (const side of ['left', 'right']) {
    const limb = watchActor.model[side]
    const shHolder = new THREE.Group()
    shHolder.position.copy(limb.upper.position)
    shHolder.rotation.z = side === 'left' ? -0.15 : 0.15
    for (const ch of limb.upper.children) {
      if (ch === limb.lower || ch === weapon?.mesh || ch.type === 'Bone' || ch instanceof THREE.SkinnedMesh || ch instanceof THREE.Sprite) continue
      shHolder.add(ch.clone(true))
    }
    bust.add(shHolder)
  }
  // Clean recessed dark neck-cavity plug + rimmed collar inside open torso loft top so jagged interior triangles never poke out
  const collarDark = tint(mats.black, 0x0b0c0f, { roughness: 0.95, metalness: 0.05 })
  const neckY = isChoir ? 0.59 : 0.625
  const neckR = isChoir ? 0.112 : 0.118
  M.cylinder(bust, collarDark, [0, neckY - 0.02, -0.01], neckR * 1.15, neckR * 0.95, 0.085, 16)
  M.hoop(bust, isChoir ? tint(mats.iron, 0x565d68, { flatShading: true }) : tint(mats.bronze, 0x806344, { flatShading: true }), [0, neckY + 0.02, -0.012], neckR * 0.96, 0.018, 16, Math.PI / 2)
  return bust
}

writeAsset('plate_bell', extractArmorBust(choir, false, true))

// 2c. coat_choir — exact Sluice Watchman Oilskin Surcoat, Copper Intake Collar & Rope from watch.ts (choir=false)
const sluiceScene = new THREE.Scene()
const sluice = watch(sluiceScene, mats, false)
sluice.model.root.updateMatrixWorld(true)
writeAsset('coat_choir', extractArmorBust(sluice, true, false))

// 2d. sledge — exact Ash Fiend Flanged Ember Cathedral Maul from fiend.ts lines 144-160
const fiendScene = new THREE.Scene()
const fiendActor = fiend(fiendScene, mats, { value: 0 })
fiendActor.root.updateMatrixWorld(true)
const sledgeRoot = new THREE.Group()
sledgeRoot.add(fiendActor.weapon.mesh.clone(true))
writeAsset('sledge', sledgeRoot)

// 2e. remnant_fiend — exact Ash Fiend Horned Skull & Iron Crown from fiend.ts lines 33-65
const fiendHeadRoot = new THREE.Group()
fiendHeadRoot.add(fiendActor.head.children[0].clone(true))
writeAsset('remnant_fiend', fiendHeadRoot)

// 2f. remnant_bell — exact Bell Keeper Verdigris Cast-Bronze Bell-Helm & Clapper from keeper.ts lines 28-51
const keeperScene = new THREE.Scene()
const keeperActor = keeper(keeperScene, mats, { value: 0 })
keeperActor.root.updateMatrixWorld(true)
const bellHeadRoot = new THREE.Group()
bellHeadRoot.add(keeperActor.head.children[0].clone(true))
writeAsset('remnant_bell', bellHeadRoot)

// 2g. thurible — exact Bell Keeper Bossed Swinging Censer + Bronze Chain Links from keeper.ts lines 131-142
const thuribleRoot = new THREE.Group()
thuribleRoot.add(keeperActor.weapon.tip.clone(true))
const chainLinkGeo = new THREE.TorusGeometry(0.052, 0.021, 6, 12)
const bronzeFlat = tint(mats.bronze, undefined, { flatShading: true })
// 5 draped bronze chain links curving gently upward from the top suspension ring (y=0.443)
for (let i = 0; i < 5; i++) {
  const lnk = new THREE.Mesh(chainLinkGeo, bronzeFlat)
  lnk.position.set(i * 0.018, 0.545 + i * 0.095, -i * 0.008)
  lnk.rotation.set(0, (i % 2) * (Math.PI / 2) + 0.25, -0.15 - i * 0.04)
  lnk.scale.set(0.92, 1.32, 0.92)
  thuribleRoot.add(lnk)
}
writeAsset('thurible', thuribleRoot)

// =========================================================================
// 3. EXACT IN-GAME STYLE RELICS, CONSUMABLES & KEYS (using model.ts + materials.ts)
// =========================================================================

// 3a. clue1 — Votive Stained Glass using exact hound.ts lancet() geometry + real angel.webp texture!
const clue1Root = new THREE.Group()
const glassMat = new THREE.MeshBasicMaterial({
  map: mats.map('angel'),
  side: THREE.DoubleSide,
  vertexColors: true,
})
const bronzeFlat2 = tint(mats.bronze, undefined, { flatShading: true })
const brassFlat2 = tint(mats.brass, undefined, { flatShading: true })
const crestArmor = tint(mats.armor, 0x434057, { flatShading: true, roughness: 0.28 })
function addHoundLancet(parent, w, h, u, hexColor) {
  const outline = [[-0.46, 0], [-0.49, 0.43], [-0.29, 0.56], [-0.35, 0.68], [0.18, 1], [0.24, 0.68], [0.45, 0.46], [0.38, 0]]
  const points = outline.map(([x, y]) => [x * w, y * h, 0])
  const r = 0.013 * (h + 0.52)
  const geo = new THREE.ShapeGeometry(M.polyShape(points))
  const uv = geo.attributes.uv
  const c = new THREE.Color(hexColor)
  const colors = []
  for (let i = 0; i < uv.count; i++) {
    const x = uv.getX(i) / w
    const y = uv.getY(i) / h
    uv.setXY(i, u + 0.54 * x, u === 0.5 ? 0.31 + y * 0.682 : 0.03 + 0.72 * y)
    colors.push(c.r, c.g, c.b)
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  M.mesh(parent, geo, glassMat)
  points.forEach((a, i) => M.link(parent, bronzeFlat2, a, points[(i + 1) % points.length], r, r, 5))
  const top = [0.055 * w, 0.72 * h, 0]
  const base = [0, 0.13 * h, 0]
  for (const edge of [points[1], points[6]]) {
    M.link(parent, bronzeFlat2, edge, top, r * 0.7, r * 0.7, 5)
    M.link(parent, bronzeFlat2, edge, base, r * 0.7, r * 0.7, 5)
  }
  for (const joint of [points[1], points[6], top, base]) {
    M.mesh(parent, new THREE.OctahedronGeometry(r * 1.75), brassFlat2, joint)
  }
  M.link(parent, crestArmor, [0.18 * w, h - 0.024, 0], [0.29 * w, h * 1.12, 0], 0.018, 0.002, 5)
}
// Fan of 3 broken saint-halo lancet shards (scarlet, gold, amber) fused in bronze leadwork
// Separated cleanly in Z depth & fan angle so bronze cames layer without interpenetrating
const shards = [
  { pos: [-0.21, -0.04, -0.042], rot: [0.04, 0.14, 0.44], w: 0.34, h: 0.58, u: 0.5, col: '#e8482e' },
  { pos: [0.00, 0.02, 0.026], rot: [0, 0, -0.02], w: 0.40, h: 0.68, u: 0.5, col: '#ff7a3c' },
  { pos: [0.22, -0.05, -0.046], rot: [-0.04, -0.14, -0.44], w: 0.33, h: 0.55, u: 0.5, col: '#f2b858' },
]
for (const s of shards) {
  const g = M.group(clue1Root, s.pos[0], s.pos[1], s.pos[2], s.rot)
  addHoundLancet(g, s.w, s.h, s.u, s.col)
}
// Curved cast-iron lower halo arc binding the 3 fractured shards cleanly from behind
M.sweep(clue1Root, bronzeFlat2, [
  -0.31, -0.03, -0.055, 0.017,
  -0.13, 0.03, -0.022, 0.019,
  0.03, 0.035, -0.018, 0.019,
  0.25, -0.04, -0.055, 0.017,
], 6, 12)
writeAsset('clue1', clue1Root)

// 3b. clue0 — Split Brass Coupling (from Engine 7's 6-lug brass hose couplings, cleaved cleanly in two!)
const clue0Root = new THREE.Group()
const brassCoupling = tint(mats.brass, 0xa8854e, { roughness: 0.44, metalness: 0.72, flatShading: true })
const bronzeScore = tint(mats.bronze, 0x61472c, { roughness: 0.56, metalness: 0.58, flatShading: true })
const scorchEdge = tint(mats.iron, 0x352c28, { roughness: 0.62, metalness: 0.52, flatShading: true })
function buildCouplingHalf(parent, startAng, arcAng, lugAngles) {
  const segs = 16
  const rOut = 0.145, rIn = 0.106, h = 0.115
  // Outer + inner curved half-cylinder walls with cylindrical UVs, and flat top/bottom faces with planar UVs (zero radial UV stretching!)
  const pos = [], uv = [], idx = []
  const ringCyl = (r, y, vCoord) => {
    const base = pos.length / 3
    for (let i = 0; i <= segs; i++) {
      const t = i / segs
      const a = startAng + t * arcAng
      pos.push(Math.cos(a) * r, y, Math.sin(a) * r)
      uv.push(t * 1.4, vCoord)
    }
    return base
  }
  const ringPlanar = (r, y) => {
    const base = pos.length / 3
    for (let i = 0; i <= segs; i++) {
      const t = i / segs
      const a = startAng + t * arcAng
      const px = Math.cos(a) * r, pz = Math.sin(a) * r
      pos.push(px, y, pz)
      uv.push(px * 3.4 + 0.5, pz * 3.4 + 0.5)
    }
    return base
  }
  const addStrip = (rA, rB, flip = false) => {
    for (let i = 0; i < segs; i++) {
      const a = rA + i, b = rA + i + 1, c = rB + i, d = rB + i + 1
      if (flip) idx.push(a, c, b, b, c, d)
      else idx.push(a, b, c, b, d, c)
    }
  }
  const oBot = ringCyl(rOut, -h / 2, 0), oTop = ringCyl(rOut, h / 2, 1)
  const fBot = ringCyl(rOut * 1.07, -h / 2 + 0.016, 0.16), fTop = ringCyl(rOut * 1.07, h / 2 - 0.016, 0.84)
  const iBot = ringCyl(rIn, -h / 2, 0), iTop = ringCyl(rIn, h / 2, 1)
  const capTopOut = ringPlanar(rOut, h / 2), capTopIn = ringPlanar(rIn, h / 2)
  const capBotOut = ringPlanar(rOut, -h / 2), capBotIn = ringPlanar(rIn, -h / 2)
  addStrip(oBot, fBot, true)
  addStrip(fBot, fTop, true)
  addStrip(fTop, oTop, true)
  addStrip(iBot, iTop, false)
  addStrip(capTopOut, capTopIn, true)
  addStrip(capBotIn, capBotOut, true)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  M.mesh(parent, g, brassCoupling)

  // Internal screw thread ribs along the bore
  for (let tr = 0; tr < 4; tr++) {
    const ty = -h * 0.34 + tr * (h * 0.22)
    const pts = []
    for (let i = 0; i <= 10; i++) {
      const a = startAng + 0.06 + (i / 10) * (arcAng - 0.12)
      pts.push(Math.cos(a) * (rIn - 0.004), ty + (i / 10) * 0.008, Math.sin(a) * (rIn - 0.004), 0.0055)
    }
    M.sweep(parent, bronzeScore, pts, 5, 12)
  }

  // Cleaved scorched end caps with subtle thin annealed hairline bevel (no chunky orange block!)
  for (const endA of [startAng, startAng + arcAng]) {
    const cap = M.group(parent, Math.cos(endA) * ((rOut + rIn) * 0.5), 0, Math.sin(endA) * ((rOut + rIn) * 0.5), -endA)
    M.box(cap, scorchEdge, [0, 0, 0], [rOut - rIn + 0.004, h * 0.99, 0.010], 0.002)
    const emberLine = tint(mats.iron, 0x8a3a18, { emissive: new THREE.Color(0xd94812), emissiveIntensity: 0.75, roughness: 0.45, metalness: 0.65 })
    M.box(cap, emberLine, [-0.014, 0, 0], [0.0035, h * 0.76, 0.0115])
  }

  // Protruding square rocker lugs matching Engine 7 intake couplings (engine.ts line 177)
  for (const la of lugAngles) {
    const lug = M.group(parent, Math.cos(la) * (rOut + 0.016), 0, Math.sin(la) * (rOut + 0.016), -la)
    M.box(lug, brassCoupling, [0, 0, 0], [0.044, 0.048, 0.036], 0.006)
    M.box(lug, bronzeScore, [0.018, 0, 0], [0.012, 0.034, 0.026], 0.003)
  }
}
const halfA = M.group(clue0Root, -0.024, 0.006, -0.014, [0.06, 0.12, 0.05])
buildCouplingHalf(halfA, 0.18, Math.PI - 0.32, [0.75, 1.75, 2.65])
const halfB = M.group(clue0Root, 0.026, -0.008, 0.016, [-0.05, -0.08, -0.07])
buildCouplingHalf(halfB, Math.PI + 0.18, Math.PI - 0.34, [Math.PI + 0.72, Math.PI + 1.72, Math.PI + 2.68])
writeAsset('clue0', clue0Root)

// 3c. clue2 — Charred Bell Wire (coiled copper braid, charred lash, iron pull-eyelet, weathered verdigris oxidation)
const clue2Root = new THREE.Group()
const copperWire = tint(mats.bronze, 0xa8663e, { roughness: 0.44, metalness: 0.68, flatShading: false })
const charredWire = tint(mats.iron, 0x5c626c, { roughness: 0.56, metalness: 0.52 })
const verdigrisWire = tint(mats.bronze, 0x457d8a, { emissive: new THREE.Color(0x1b596e), emissiveIntensity: 0.28, roughness: 0.62, metalness: 0.34 })
// 5 overlapping oval copper/charred conductor coils + 1 thinner oxidized verdigris strand woven tightly inside
for (let c = 0; c < 5; c++) {
  const pts = []
  const rx = 0.145 + (c % 3) * 0.012
  const ry = 0.215 + ((c + 1) % 3) * 0.014
  const zOff = (c - 2) * 0.018
  const tilt = (c - 2) * 0.09
  const steps = 24
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * M.tau
    const x = Math.cos(a) * rx
    const y = Math.sin(a) * ry
    const tx = x * Math.cos(tilt) - y * Math.sin(tilt)
    const ty = x * Math.sin(tilt) + y * Math.cos(tilt)
    const tz = zOff + 0.012 * Math.sin(a * 2 + c)
    pts.push(tx, ty, tz, c === 3 ? 0.0085 : 0.0125)
  }
  const mat = c === 2 ? charredWire : c === 3 ? verdigrisWire : copperWire
  M.sweep(clue2Root, mat, pts, 8, 56, (ang, v) => 1 + 0.15 * Math.sin(v * 95 + ang * 2))
}
// Tight central copper/charred binding wrap cinching the coil waist
for (let w = -2; w <= 2; w++) {
  const band = M.hoop(clue2Root, w === 0 ? charredWire : copperWire, [0, w * 0.018, 0], 0.088, 0.012, 16, Math.PI / 2)
  band.scale.set(1.55, 0.72, 1.0)
}
// Iron belfry pull-eyelet extending cleanly from the right side
M.link(clue2Root, charredWire, [0.13, -0.05, 0.01], [0.22, -0.09, 0.015], 0.012, 0.013, 8)
const eyeRing = M.hoop(clue2Root, tint(mats.steel, 0xa8b2be, { roughness: 0.48, metalness: 0.46 }), [0.255, -0.105, 0.018], 0.034, 0.011, 16)
eyeRing.rotation.set(0.18, 0.32, 0.4)
writeAsset('clue2', clue2Root)

// 3d. flask — Crimson Tincture Flask (mid-poly faceted wire-caged apothecary bottle with tarnished brass crown cap)
const flaskRoot = new THREE.Group()
const bottleGlass = tint(mats.glass, 0xa8928e, { roughness: 0.05, metalness: 0.04, transparent: true, opacity: 0.14 })
bottleGlass.userData = { transmission: 0.96, ior: 1.52 }
// Translucent ruby liquid shader so inner crimsonHeart core glows visibly through the faceted glass!
const crimsonLiquid = new THREE.MeshStandardMaterial({
  color: 0x8c1014,
  emissive: 0x6b0b0c,
  emissiveIntensity: 0.55,
  roughness: 0.12,
  metalness: 0.02,
  normalMap: mats.map('grain-n'),
})
crimsonLiquid.userData = { liquidGlass: true, transmission: 0.72, ior: 1.36 }
const crimsonHeart = glow(0xff381e, 3.2)
const wireBronze = tint(mats.bronze, 0x987a56, { map: mats.map('iron'), roughness: 0.38, metalness: 0.76, flatShading: true })
const capBrass = tint(mats.brass, 0xb6945c, { map: mats.map('iron'), roughness: 0.36, metalness: 0.78, flatShading: true })
const corkMat = tint(mats.wood, 0x644730, { roughness: 0.88, metalness: 0.0 })

// Faceted 10-sided apothecary glass flask
facet(M.loft(flaskRoot, bottleGlass, [
  -0.125, 0.088, -0.115, 0.105, -0.075, 0.122, -0.015, 0.124,
  0.038, 0.112, 0.075, 0.082, 0.096, 0.046, 0.142, 0.044, 0.154, 0.056, 0.164, 0.056,
], 10, undefined, 2))
// Crimson tincture fill inside glass + glowing ruby heart visible through translucent tincture
M.loft(flaskRoot, crimsonLiquid, [
  -0.112, 0.076, -0.102, 0.094, -0.068, 0.109, -0.015, 0.110, 0.025, 0.099, 0.034, 0.002,
], 10, undefined, 2)
M.ball(flaskRoot, crimsonHeart, [0, -0.035, 0], [0.052, 0.048, 0.052], 12)
// Cork plug + tarnished brass notched crown stopper
M.cylinder(flaskRoot, corkMat, [0, 0.174, 0], 0.038, 0.040, 0.036, 10)
M.cylinder(flaskRoot, capBrass, [0, 0.194, 0], 0.048, 0.052, 0.018, 10)
// 6 faceted crown teeth on brass stopper
for (let i = 0; i < 6; i++) {
  const a = (i * M.tau) / 6
  const g = M.group(flaskRoot, Math.cos(a) * 0.044, 0.214, Math.sin(a) * 0.044, -a)
  facet(M.cylinder(g, capBrass, [0, 0, 0], 0.013, 0.002, 0.032, 4))
}
// Bronze wire cage: 4 horizontal hoops + 8 vertical contoured ribs hugging the bottle
for (const [y, r] of [[-0.105, 0.108], [-0.025, 0.129], [0.068, 0.091], [0.112, 0.050]]) {
  M.hoop(flaskRoot, wireBronze, [0, y, 0], r, 0.0075, 16, Math.PI / 2)
}
for (let i = 0; i < 8; i++) {
  const a = (i * M.tau) / 8
  const ca = Math.cos(a), sa = Math.sin(a)
  M.sweep(flaskRoot, wireBronze, [
    ca * 0.095, -0.118, sa * 0.095, 0.0068,
    ca * 0.128, -0.065, sa * 0.128, 0.0072,
    ca * 0.130, -0.005, sa * 0.130, 0.0072,
    ca * 0.100, 0.058, sa * 0.100, 0.0068,
    ca * 0.050, 0.112, sa * 0.050, 0.0065,
  ], 5, 16)
}
writeAsset('flask', flaskRoot)

// 3e. oil_vial — Bitter Ash-Salt Phial (tall faceted octagonal phial with cold-brine teal salt fill & refined wax lip)
const vialRoot = new THREE.Group()
const tealGlass = tint(mats.glass, 0x7aa4b4, { roughness: 0.05, metalness: 0.04, transparent: true, opacity: 0.14 })
tealGlass.userData = { transmission: 0.96, ior: 1.50 }
const brineMat = new THREE.MeshStandardMaterial({
  color: 0x1e6680,
  emissive: 0x165a74,
  emissiveIntensity: 0.55,
  roughness: 0.14,
  metalness: 0.02,
  normalMap: mats.map('grain-n'),
})
brineMat.userData = { liquidGlass: true, transmission: 0.70, ior: 1.35 }
const saltCore = glow(0x7be0ff, 2.8)
const waxSeal = tint(mats.hide, 0x6b261e, { roughness: 0.44, metalness: 0.06, flatShading: false })
facet(M.loft(vialRoot, tealGlass, [
  -0.135, 0.064, -0.125, 0.078, -0.055, 0.092, 0.015, 0.076,
  0.058, 0.042, 0.122, 0.036, 0.138, 0.046, 0.148, 0.046,
], 8, undefined, 2))
// Translucent sea-salt & willow-ash brine inside + glowing inner salt heart
M.loft(vialRoot, brineMat, [
  -0.124, 0.054, -0.114, 0.068, -0.055, 0.080, 0.002, 0.066, 0.012, 0.002,
], 8, undefined, 2)
M.ball(vialRoot, saltCore, [0, -0.055, 0], [0.034, 0.030, 0.034], 10)
// Tarnished bronze collar hoops & 4 vertical clasp ribs
M.hoop(vialRoot, wireBronze, [0, -0.112, 0], 0.080, 0.0065, 12, Math.PI / 2)
M.hoop(vialRoot, capBrass, [0, 0.005, 0], 0.084, 0.0075, 12, Math.PI / 2)
M.hoop(vialRoot, wireBronze, [0, 0.085, 0], 0.042, 0.007, 12, Math.PI / 2)
for (let i = 0; i < 4; i++) {
  const a = (i * M.tau) / 4 + Math.PI / 4
  const ca = Math.cos(a), sa = Math.sin(a)
  M.sweep(vialRoot, wireBronze, [
    ca * 0.078, -0.115, sa * 0.078, 0.0058,
    ca * 0.095, -0.055, sa * 0.095, 0.0062,
    ca * 0.082, 0.006, sa * 0.082, 0.0060,
    ca * 0.044, 0.085, sa * 0.044, 0.0055,
  ], 4, 12)
}
// Refined tapered wooden cork + sculpted smooth crimson wax seal lip
M.cylinder(vialRoot, corkMat, [0, 0.168, 0], 0.030, 0.034, 0.042, 12)
M.loft(vialRoot, waxSeal, [
  0.132, 0.046, 0.148, 0.049, 0.160, 0.043, 0.166, 0.035,
], 14, (p, a, v) => {
  if (v < 0.45) p.y -= 0.022 * Math.pow(Math.max(0, Math.sin(a * 3 + 0.4)), 1.6)
}, 2)
M.hoop(vialRoot, capBrass, [0, 0.144, 0], 0.047, 0.005, 14, Math.PI / 2)
writeAsset('oil_vial', vialRoot)

// 3f. parish_key — Rusted Narthex Passkey (weathered forged pewter-iron & bronze key with St. Jude pierced sun bow!)
const keyRoot = new THREE.Group()
// Salt-pitted wrought iron (restrained metalness + broad roughness catches diffuse/specular studio sheen on every facet instead of mirroring black void!)
const rustIron = tint(mats.steel, 0x9aa2ac, { roughness: 0.62, metalness: 0.32, flatShading: true })
const keyBronze = tint(mats.bronze, 0xb6915c, { roughness: 0.48, metalness: 0.56, flatShading: true })
// Heavy bow ring at y = +0.21 with pierced parish sun motif (matching retroProps.ts line 11)
M.hoop(keyRoot, rustIron, [0, 0.21, 0], 0.086, 0.018, 16)
M.hoop(keyRoot, keyBronze, [0, 0.21, 0], 0.054, 0.011, 14)
for (let i = 0; i < 8; i++) {
  const a = (i * M.tau) / 8
  const r0 = 0.054, r1 = i % 2 ? 0.084 : 0.118
  M.link(keyRoot, i % 2 ? keyBronze : rustIron,
    [Math.sin(a) * r0, 0.21 + Math.cos(a) * r0, 0],
    [Math.sin(a) * r1, 0.21 + Math.cos(a) * r1, 0],
    0.011, 0.003, 5)
}
// Central brass stud in sun bow
M.ball(keyRoot, capBrass, [0, 0.21, 0], [0.021, 0.021, 0.017], 8)
// Collared neck + faceted pewter-iron shank down to y = -0.25
M.cylinder(keyRoot, keyBronze, [0, 0.115, 0], 0.029, 0.033, 0.025, 10)
M.cylinder(keyRoot, rustIron, [0, -0.075, 0], 0.018, 0.021, 0.36, 10)
M.hoop(keyRoot, keyBronze, [0, 0.055, 0], 0.026, 0.0075, 12, Math.PI / 2)
M.hoop(keyRoot, keyBronze, [0, -0.105, 0], 0.024, 0.0065, 12, Math.PI / 2)
M.ball(keyRoot, rustIron, [0, -0.262, 0], [0.022, 0.025, 0.022], 10)
// Asymmetric mortise warded bit teeth projecting in +X
M.box(keyRoot, rustIron, [0.054, -0.195, 0], [0.078, 0.100, 0.020], 0.004)
M.box(keyRoot, keyBronze, [0.090, -0.162, 0], [0.026, 0.024, 0.023], 0.002)
M.box(keyRoot, keyBronze, [0.096, -0.200, 0], [0.032, 0.019, 0.023], 0.002)
M.box(keyRoot, rustIron, [0.088, -0.236, 0], [0.028, 0.023, 0.021], 0.002)
M.box(keyRoot, tint(mats.iron, 0x3b4048), [0.054, -0.195, 0], [0.022, 0.044, 0.022])
writeAsset('parish_key', keyRoot)

console.log('All 17 3D item meshes exported to', OUT_DIR)
