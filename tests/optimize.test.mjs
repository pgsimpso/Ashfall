import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { makeChapel } from '../src/art/chapel.ts'
import { makeDistrict } from '../src/art/district.ts'
import { fiend } from '../src/art/fiend.ts'
import { hound } from '../src/art/hound.ts'
import { investigator } from '../src/art/investigator.ts'
import { keeper } from '../src/art/keeper.ts'
import { archWall, wall } from '../src/art/masonry.ts'
import { materials } from '../src/art/materials.ts'
import { box, group } from '../src/art/model.ts'
import { watch } from '../src/art/watch.ts'
import { Parish } from '../src/game/parish.ts'
import { contactShadows } from '../src/view/atmosphere.ts'
import { flame, halo } from '../src/view/flame.ts'
import { createHound } from '../src/view/houndMotion.ts'
import {
  ContactShadowBatch,
  FlameBatch,
  HaloBatch,
  LightPool,
  areMaterialsCompatible,
  consolidateStaticZones,
  mergeRig,
  optimizeScene,
} from '../src/view/optimize.ts'
import { Particles } from '../src/view/particles.ts'
import { WetFloor } from '../src/view/wetFloor.ts'

function makeMockMaps() {
  const cache = new Map()
  return name => {
    let t = cache.get(name)
    if (!t) {
      t = Object.assign(new T.DataTexture(new Uint8Array(4), 1, 1), { name })
      cache.set(name, t)
    }
    return t
  }
}

function sampleWorldVertices(root, maxPerMesh = 80) {
  root.updateMatrixWorld(true)
  const pts = []
  const v = new T.Vector3()
  const skinned = new T.Vector3()
  const temp = new T.Vector3()
  const boneMat = new T.Matrix4()

  root.traverse(obj => {
    if (!(obj instanceof T.Mesh) || obj instanceof T.InstancedMesh) return
    if (obj.userData?.flame || obj.userData?.halo || obj.userData?.dynamicGeo) return
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
    if (mats.some(m => m.transparent)) return
    const pos = obj.geometry.attributes.position
    if (!pos || pos.count === 0) return
    const step = Math.max(1, Math.floor(pos.count / maxPerMesh))

    if (obj instanceof T.SkinnedMesh) {
      obj.skeleton.update()
      const si = obj.geometry.attributes.skinIndex
      const sw = obj.geometry.attributes.skinWeight
      const bm = obj.skeleton.boneMatrices
      for (let i = 0; i < pos.count; i += step) {
        v.fromBufferAttribute(pos, i).applyMatrix4(obj.bindMatrix)
        skinned.set(0, 0, 0)
        const idxs = [si.getX(i), si.getY(i), si.getZ(i), si.getW(i)]
        const wts = [sw.getX(i), sw.getY(i), sw.getZ(i), sw.getW(i)]
        for (let k = 0; k < 4; k++) {
          if (wts[k] <= 0) continue
          boneMat.fromArray(bm, idxs[k] * 16)
          temp.copy(v).applyMatrix4(boneMat).multiplyScalar(wts[k])
          skinned.add(temp)
        }
        skinned.applyMatrix4(obj.bindMatrixInverse).applyMatrix4(obj.matrixWorld)
        pts.push(skinned.clone())
      }
    } else {
      for (let i = 0; i < pos.count; i += step) {
        v.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld)
        pts.push(v.clone())
      }
    }
  })
  return pts
}

function countMeshes(root) {
  let n = 0
  root.traverse(o => {
    if (o instanceof T.Mesh && !o.userData?.flame && !o.userData?.halo && !o.userData?.dynamicGeo) n++
  })
  return n
}

test('chamferBox builds an exact 44-triangle watertight chamfered box with outward normals', () => {
  const g = new T.Group()
  const mat = new T.MeshStandardMaterial()
  const m = box(g, mat, [0, 0, 0], [1.2, 0.8, 0.6], 0.08)
  const geo = m.geometry
  assert.ok(geo.index, 'chamferBox must be indexed')
  assert.equal(geo.index.count / 3, 44, 'chamferBox must have exactly 44 triangles')

  geo.computeBoundingBox()
  const bb = geo.boundingBox
  assert.ok(Math.abs(bb.min.x + 0.6) < 1e-5 && Math.abs(bb.max.x - 0.6) < 1e-5)
  assert.ok(Math.abs(bb.min.y + 0.4) < 1e-5 && Math.abs(bb.max.y - 0.4) < 1e-5)
  assert.ok(Math.abs(bb.min.z + 0.3) < 1e-5 && Math.abs(bb.max.z - 0.3) < 1e-5)

  // Every triangle face normal must point outward from the box center (origin).
  const pos = geo.attributes.position
  const idx = geo.index
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), n = new T.Vector3(), ctr = new T.Vector3()
  for (let i = 0; i < idx.count; i += 3) {
    a.fromBufferAttribute(pos, idx.getX(i))
    b.fromBufferAttribute(pos, idx.getX(i + 1))
    c.fromBufferAttribute(pos, idx.getX(i + 2))
    n.subVectors(b, a).cross(c.clone().sub(a))
    ctr.copy(a).add(b).add(c).multiplyScalar(1 / 3)
    assert.ok(n.dot(ctr) > 0, `triangle ${i / 3} normal points inward`)
  }

  // Edge cases: bevel = 0 falls back to 12-tri BoxGeometry; huge bevel clamps cleanly without NaN.
  const plain = box(g, mat, [0, 0, 0], [1, 1, 1], 0)
  assert.equal(plain.geometry.index.count / 3, 12)
  const huge = box(g, mat, [0, 0, 0], [0.2, 0.2, 0.2], 5.0)
  const arr = huge.geometry.attributes.position.array
  for (let i = 0; i < arr.length; i++) assert.ok(Number.isFinite(arr[i]))
})

test('mergeRig preserves exact world-space geometry across poses and ragdoll offsets for all 6 character types', () => {
  const m = materials(makeMockMaps())
  const clk = { value: 0 }
  const cases = [
    { name: 'investigator', build: s => investigator(s, m, clk), pose: r => { r.root.position.set(2, -1, 3); r.root.rotation.y = 0.7; r.pelvis.position.set(0.2, 0.9, -0.1); r.chest.rotation.set(0.3, -0.4, 0.15); r.head.rotation.set(-0.2, 0.5, 0.1); r.left.upper.rotation.set(0.6, 0.2, -0.3); r.right.lower.rotation.set(-0.8, 0.1, 0.2); r.legs[0].upper.rotation.set(0.5, 0, 0.1); r.shiftWeight(0.35, -0.15); r.lamp.hanger.rotation.set(0.4, 0.2, -0.3) } },
    { name: 'fiend', build: s => fiend(s, m, clk), pose: r => { r.root.position.set(-3, 0.5, -8); r.root.rotation.y = -1.1; r.pelvis.position.set(0.5, 1.1, 0.4); r.pelvis.rotation.set(0.4, 0.3, -0.2); r.chest.rotation.set(-0.25, 0.5, 0.2); r.head.rotation.set(0.3, -0.4, 0.2); r.right.upper.rotation.set(1.1, -0.3, 0.4); r.legs[1].lower.rotation.set(0.9, 0, 0) } },
    { name: 'keeper', build: s => keeper(s, m, clk), pose: r => { r.root.position.set(1, 0, -15); r.root.rotation.y = 0.4; r.pelvis.rotation.set(0.15, -0.2, 0.1); r.chest.rotation.set(0.2, 0.3, -0.15); r.head.rotation.set(-0.3, 0.4, 0.2); r.left.upper.rotation.set(-0.5, 0.4, 0.3) } },
    { name: 'watch', build: s => watch(s, m, false), pose: r => { r.model.root.position.set(4, -3, 12); r.model.root.rotation.y = 1.8; r.model.chest.rotation.set(0.25, -0.3, 0.1); r.model.head.rotation.set(-0.2, 0.6, 0); r.hem.rotation.set(-0.4, 0, 0.2); r.model.right.upper.rotation.set(0.8, 0.3, -0.4) } },
    { name: 'choir', build: s => watch(s, m, true), pose: r => { r.model.root.position.set(-5, 0, -20); r.model.root.rotation.y = -0.9; r.model.chest.rotation.set(-0.2, 0.4, 0.1); r.hem.rotation.set(-0.35, 0, 0.15); r.tabs.forEach((tb, i) => { tb.rotation.x = -0.4 - i * 0.15 }) } },
    { name: 'hound', build: s => hound(s, m, 0), pose: r => { r.model.root.position.set(6, -3, 20); r.model.root.rotation.y = 2.1; r.model.pelvis.position.set(0.1, 1.0, 0.2); r.model.chest.rotation.set(0.2, -0.35, 0.15); r.model.head.rotation.set(0.3, 0.25, -0.1); r.jaw.rotation.x = -0.6; r.model.left.upper.rotation.set(0.5, 0, -0.2) } },
  ]

  for (const tc of cases) {
    const sRef = new T.Scene()
    const sOpt = new T.Scene()
    const rRef = tc.build(sRef)
    const rOpt = tc.build(sOpt)
    const rootRef = rRef.root ?? rRef.model.root
    const rootOpt = rOpt.root ?? rOpt.model.root
    const beforeCount = countMeshes(rootOpt)
    const meta = rootOpt.userData.rigMeta
    assert.ok(meta, `${tc.name} must carry rigMeta`)

    const { meshes } = mergeRig(rootOpt, meta.exclude ?? [])
    assert.ok(meshes.length > 0, `${tc.name} should produce merged SkinnedMeshes`)
    const afterCount = countMeshes(rootOpt)
    assert.ok(afterCount < beforeCount, `${tc.name} should reduce mesh count (${beforeCount} -> ${afterCount})`)

    tc.pose(rRef)
    tc.pose(rOpt)

    const refPts = sampleWorldVertices(rootRef, 50)
    const optPts = sampleWorldVertices(rootOpt, 50)
    assert.ok(optPts.length > 50, `${tc.name} sampled enough vertices`)

    // Every sampled vertex on the merged rig must match a vertex on the unmerged reference rig within 1e-4m.
    // Use bounding-box + nearest-point check on a subset (exhaustive check on 120 vertices).
    const stride = Math.max(1, Math.floor(optPts.length / 120))
    const allRef = sampleWorldVertices(rootRef, 100000)
    let worst = 0
    for (let i = 0; i < optPts.length; i += stride) {
      const p = optPts[i]
      let bestSq = Infinity
      for (let j = 0; j < allRef.length; j++) {
        const dSq = p.distanceToSquared(allRef[j])
        if (dSq < bestSq) bestSq = dSq
        if (bestSq < 1e-10) break
      }
      const dist = Math.sqrt(bestSq)
      if (dist > worst) worst = dist
    }
    assert.ok(worst < 1e-4, `${tc.name} max world-space vertex drift ${worst} exceeded 1e-4m`)
  }
})

test('LightPool caps active layer-0 PointLights, tracks moving parents, and prioritizes on-screen lights over rear lights', () => {
  const scene = new T.Scene()
  const cam = new T.PerspectiveCamera(46, 16 / 9, 0.1, 100)
  cam.position.set(0, 2.5, 11)
  cam.lookAt(0, 1.5, -10)
  cam.updateMatrixWorld()

  // 3 bright lights BEHIND the camera (grazing near plane with distance 11)
  for (const [x, z] of [[0, 14], [-7, 13], [7, 13]]) {
    const l = new T.PointLight(0xffaa44, 55, 11, 1.7)
    l.position.set(x, 3, z)
    scene.add(l)
  }
  // 2 front lights squarely INSIDE the frustum
  const frontL = new T.PointLight(0xff8822, 50, 11, 1.7)
  frontL.position.set(-5, 3, -15)
  scene.add(frontL)
  const frontR = new T.PointLight(0xff8822, 50, 11, 1.7)
  frontR.position.set(5, 3, -15)
  scene.add(frontR)

  // 1 moving light attached to a child group
  const mover = new T.Group()
  mover.position.set(0, 1, 4)
  scene.add(mover)
  const heroLight = new T.PointLight(0x44bbff, 3, 4, 1.6)
  heroLight.position.set(0.3, 0.5, 0)
  mover.add(heroLight)

  // 1 hidden-parent light (must be ignored)
  const hiddenGrp = new T.Group()
  hiddenGrp.visible = false
  scene.add(hiddenGrp)
  const hiddenLight = new T.PointLight(0xffffff, 999, 50, 1)
  hiddenLight.position.set(0, 2, 0)
  hiddenGrp.add(hiddenLight)

  const pool = new LightPool(scene, 3)
  assert.equal(pool.pooled.length, 3)
  assert.equal(heroLight.userData.pooled, true)
  assert.equal(heroLight.layers.mask, (1 << 31) >>> 0)
  assert.equal(heroLight.parent, mover, 'original light stays attached to its parent')

  scene.updateMatrixWorld(true)
  pool.update(cam, { x: 0, z: 4 })
  assert.equal(pool.activeCount, 3)

  // The 3 active slots MUST be the 2 on-screen front lights + moving hero light — NOT the 3 rear lights!
  const activePositions = pool.pooled.map(p => [Math.round(p.position.x), Math.round(p.position.z)])
  assert.ok(activePositions.some(([x, z]) => x === -5 && z === -15), 'front left light must win over rear lights')
  assert.ok(activePositions.some(([x, z]) => x === 5 && z === -15), 'front right light must win over rear lights')
  assert.ok(activePositions.some(([x, z]) => x === 0 && z === 4), 'hero light must win over rear lights')

  // Move the parent and verify pooled light tracks new world coordinates.
  mover.position.set(2, 1, 1)
  scene.updateMatrixWorld(true)
  pool.update(cam, { x: 2, z: 1 })
  assert.ok(pool.pooled.some(p => Math.abs(p.position.x - 2.3) < 1e-4 && Math.abs(p.position.z - 1) < 1e-4))

  // Edge case: empty scene produces 0 pooled lights cleanly.
  const emptyPool = new LightPool(new T.Scene(), 8)
  emptyPool.update(cam)
  assert.equal(emptyPool.activeCount, 0)
})

test('FlameBatch, HaloBatch, and ContactShadowBatch instance correctly and respect visibility, opacity, and scale', () => {
  const scene = new T.Scene()
  const clk = { value: 1.5 }
  const host = group(scene, 1, 2, 3)
  const f1 = flame(host, [0, 0, 0], 0.5, 0.8, clk, 12)
  const f2 = flame(host, [1, 0, 0], 0.6, 0.9, clk, 24)
  f1.material.uniforms.drift.value = -0.25
  const h1 = halo(host, [0, 1, 0], 0xff8800, 1.5, 0.9)
  const h2 = halo(host, [1, 1, 0], 0x2288ff, 2.0, 0.8)

  const rigRoot = group(scene)
  const dummyRig = {
    root: rigRoot,
    pelvis: group(rigRoot),
    chest: group(rigRoot),
    head: group(rigRoot),
    left: { upper: group(rigRoot), lower: group(rigRoot), end: group(rigRoot) },
    right: { upper: group(rigRoot), lower: group(rigRoot), end: group(rigRoot) },
    legs: [
      { upper: group(rigRoot), lower: group(rigRoot), end: group(rigRoot) },
      { upper: group(rigRoot), lower: group(rigRoot), end: group(rigRoot) },
    ],
  }
  const updateShadow = contactShadows(scene, dummyRig, 1, false)
  updateShadow()

  const fb = new FlameBatch(scene, clk)
  const hb = new HaloBatch(scene)
  const cb = new ContactShadowBatch(scene)

  assert.equal(f1.layers.mask, (1 << 31) >>> 0)
  assert.equal(h1.layers.mask, (1 << 31) >>> 0)
  assert.equal(cb.mesh.layers.mask, (1 << 1) >>> 0, 'ContactShadowBatch renders on layer 1 (main-only)')

  scene.updateMatrixWorld(true)
  fb.update(); hb.update(); cb.update()
  assert.equal(fb.count, 2)
  assert.equal(hb.count, 2)
  assert.equal(cb.count, 3)

  // Scale-zero flame & opacity-zero halo are culled cleanly.
  f2.scale.setScalar(0)
  h2.material.opacity = 0
  scene.updateMatrixWorld(true)
  fb.update(); hb.update()
  assert.equal(fb.count, 1)
  assert.equal(hb.count, 1)

  // Hiding parent group culls all children.
  host.visible = false
  rigRoot.visible = false
  updateShadow()
  fb.update(); hb.update(); cb.update()
  assert.equal(fb.count, 0)
  assert.equal(hb.count, 0)
  assert.equal(cb.count, 0)
  assert.equal(fb.mesh.visible, false)
  assert.equal(hb.mesh.visible, false)
  assert.equal(cb.mesh.visible, false)
})

test('Parish spatial zones keep cisShell visible from Street while hiding underground cistern details', () => {
  const ft = makeMockMaps()
  const m = materials(ft)
  const s = new T.Scene()
  const clk = { value: 0 }
  const p = new Parish()
  const wf = new WetFloor(s, ft, true, false)
  const mn = new T.DirectionalLight()
  const ds = makeDistrict(s, m, clk, wf, p, mn)
  const cam = new T.PerspectiveCamera(46, 16 / 9, 0.1, 180)
  const opt = optimizeScene(s, clk, true)

  const zoneVis = name => {
    const out = []
    s.traverse(o => { if (o.userData?.zone === name) out.push(o.visible) })
    return out
  }

  // 1. Standing on Street: cisShell MUST be visible (pump-house wall behind quay arches!), underground cistern detail hidden.
  p.hero.x = 0; p.hero.z = 28
  ds.update(cam, 0)
  opt.update(cam, p.hero)
  assert.ok(p.height === -3)
  assert.ok(zoneVis('cisShell').every(Boolean), 'cisShell must remain visible from Street')
  assert.ok(zoneVis('street').every(Boolean))
  assert.ok(zoneVis('basilicaExt').every(Boolean))
  assert.ok(zoneVis('cistern').every(v => !v), 'underground cistern detail must stay hidden from Street')

  // 2. Looking back from Quay stairs (x=25, z=5.5, y=-5.8): street, rails, floodline, basilicaExt, cisShell, cistern, floodwater ALL visible!
  p.hero.x = 25; p.hero.z = 5.5
  ds.update(cam, 0)
  assert.ok(zoneVis('street').every(Boolean), 'street must stay visible on Quay stairs')
  assert.ok(zoneVis('rails').every(Boolean), 'rails must stay visible on Quay stairs')
  assert.ok(zoneVis('floodline').every(Boolean), 'floodline must stay visible on Quay stairs')
  assert.ok(zoneVis('basilicaExt').every(Boolean), 'basilicaExt must stay visible on Quay stairs')
  assert.ok(zoneVis('cistern').every(Boolean), 'cistern must stay visible on Quay stairs')
  assert.ok(zoneVis('floodwater').every(Boolean), 'floodwater must stay visible on Quay stairs')

  // 3. Standing on Cistern bridge centerline (x=25, z=-30, y=-9): street stays visible for arch lookback, basilica & floodwater hidden.
  p.hero.x = 25; p.hero.z = -30
  ds.update(cam, 0)
  assert.ok(p.height === -9)
  assert.ok(zoneVis('cistern').every(Boolean))
  assert.ok(zoneVis('cisShell').every(Boolean))
  assert.ok(zoneVis('street').every(Boolean), 'street stays visible on Cistern bridge centerline for Quay arch lookback')
  assert.ok(zoneVis('basilicaExt').every(v => !v))
  assert.ok(zoneVis('basilicaNave').every(v => !v))
  assert.ok(zoneVis('floodwater').every(v => !v))

  // 4. Deep inside East Foundry (x=44, z=-16, y=-9): street, rails, basilicaExt, basilicaNave, floodwater ALL hidden.
  p.hero.x = 44; p.hero.z = -16
  ds.update(cam, 0)
  assert.ok(p.height === -9)
  assert.ok(zoneVis('cistern').every(Boolean))
  assert.ok(zoneVis('street').every(v => !v))
  assert.ok(zoneVis('rails').every(v => !v))
  assert.ok(zoneVis('basilicaExt').every(v => !v))
  assert.ok(zoneVis('floodwater').every(v => !v))

  // 5. Rear Bridge / Lift shaft edge (x=-6.2, z=-42, y=0): floodwater, street, basilicaExt, cisShell, cistern ALL visible!
  p.hero.x = -6.2; p.hero.z = -42
  ds.update(cam, 0)
  assert.ok(p.height === 0)
  assert.ok(zoneVis('floodwater').every(Boolean), 'floodwater must remain visible from Rear Bridge')
  assert.ok(zoneVis('street').every(Boolean), 'street must remain visible from Rear Bridge')
  assert.ok(zoneVis('cistern').every(Boolean), 'cistern shaft must remain visible from Rear Bridge')

  // 6. Standing inside closed Basilica Nave: basilicaNave visible, street/floodwater/cisShell hidden.
  p.gates.doors = false
  p.hero.x = 0; p.hero.z = -22
  ds.update(cam, 0)
  assert.ok(p.height === 0)
  assert.ok(zoneVis('basilicaNave').every(Boolean))
  assert.ok(zoneVis('street').every(v => !v))
  assert.ok(zoneVis('floodwater').every(v => !v))
  assert.ok(zoneVis('cisShell').every(v => !v))

  // 7. Open Basilica doors from Nave (z=-10.2) AND front stairs (z=11.2): both sides stay visible!
  p.gates.doors = true
  p.hero.x = 0; p.hero.z = -10.2
  ds.update(cam, 0)
  assert.ok(zoneVis('street').every(Boolean), 'street must stay visible looking out open Basilica doors')
  assert.ok(zoneVis('floodwater').every(Boolean), 'floodwater must stay visible looking out open Basilica doors')
  assert.ok(zoneVis('cisShell').every(Boolean), 'cisShell must stay visible looking out open Basilica doors')
  p.hero.x = 0; p.hero.z = 11.2
  ds.update(cam, 0)
  assert.ok(zoneVis('basilicaNave').every(Boolean), 'basilicaNave must stay visible looking in open Basilica doors from stairs')

  // 8. Basilica brazier flames, halos, and PointLights must survive batch() inside basilicaExt & basilicaNave zones.
  let extLights = 0, naveLights = 0
  s.traverse(o => {
    if (o instanceof T.PointLight && o.parent?.userData?.zone === 'basilicaExt') extLights++
    if (o instanceof T.PointLight && o.parent?.userData?.zone === 'basilicaNave') naveLights++
  })
  assert.ok(extLights >= 4, `expected >= 4 basilicaExt PointLights, got ${extLights}`)
  assert.ok(naveLights >= 4, `expected >= 4 basilicaNave PointLights, got ${naveLights}`)
})

test('mergeRig preserves dynamicMat + vertexColors (Glassback Hound stained glass) and updates vertical ragdoll culling spheres', () => {
  const m = materials(makeMockMaps())
  const scene = new T.Scene()
  const clk = { value: 0 }
  const actor = createHound(scene, m, clk, 0)
  const opt = optimizeScene(scene, clk, true)

  // The merged SkinnedMesh rendering the stained-glass spine MUST keep the original dynamicMat instance!
  const dynGlassMeshes = []
  actor.model.root.traverse(o => {
    if (o instanceof T.SkinnedMesh && !Array.isArray(o.material) && o.material.userData?.dynamicMat && o.material.vertexColors) {
      dynGlassMeshes.push(o)
    }
  })
  assert.equal(dynGlassMeshes.length, 1, 'expected exactly 1 merged dynamicMat vertexColors SkinnedMesh on Hound')
  const glassMat = dynGlassMeshes[0].material
  glassMat.color.setHex(0xffc96d)
  actor.extinguish(0)
  assert.equal(glassMat.color.getHex(), 0x000000, 'extinguish(0) must darken the live rendered Hound glass SkinnedMesh material')

  // Vertical ragdoll drops (pure Y drop, X=Z=0) must still update SkinnedMesh bounding spheres!
  const cam = new T.PerspectiveCamera(46, 16 / 9, 0.1, 100)
  actor.model.pelvis.position.set(0, -6.5, 0)
  opt.update(cam)
  for (const skin of opt.rigEntries[0].skins) {
    assert.ok(Math.abs(skin.boundingSphere.center.y - (-6.0)) < 1e-4, 'boundingSphere.center.y must track pure vertical ragdoll drops')
  }
})

test('shared district materials are never mutated to DoubleSide, inactive LightPool slots zero distance, and static chunks re-center for Early-Z', () => {
  const ft = makeMockMaps()
  const m = materials(ft)
  const g = new T.Group()
  wall(g, m.stone, 4, 4)
  archWall(g, m.stone, 4, 4, 1, 2, 1)
  assert.equal(m.stone.side, T.FrontSide, 'wall() and archWall() must not mutate shared m.stone.side')
  assert.ok(g.children.every(c => c instanceof T.Mesh && c.material.side === T.DoubleSide), 'zero-thickness walls use DoubleSide clones')

  const s1 = new T.Scene()
  const coatSideBefore = m.coat.side
  const trimSideBefore = m.trim.side
  investigator(s1, m, { value: 0 })
  assert.equal(m.coat.side, coatSideBefore, 'investigator must not mutate shared m.coat.side')
  assert.equal(m.trim.side, trimSideBefore, 'investigator must not mutate shared m.trim.side')
  assert.equal(m.stripe.side, T.FrontSide, 'investigator must not mutate shared m.stripe.side')
  assert.equal(m.tape.side, T.FrontSide, 'investigator must not mutate shared m.tape.side')

  const s2 = new T.Scene()
  makeChapel(s2, m, { value: 0 })
  assert.equal(m.stone.side, T.FrontSide, 'makeChapel must not mutate shared m.stone.side')

  // LightPool zeroes both intensity AND distance on inactive slots.
  const lScene = new T.Scene()
  const l = new T.PointLight(0xffaa44, 20, 12, 1.7)
  l.position.set(0, 2, -5)
  lScene.add(l)
  const pool = new LightPool(lScene, 2)
  const cam = new T.PerspectiveCamera(46, 16 / 9, 0.1, 100)
  cam.position.set(0, 2, 5); cam.lookAt(0, 2, -5); cam.updateMatrixWorld()
  l.intensity = 0
  lScene.updateMatrixWorld(true)
  pool.update(cam)
  assert.equal(pool.activeCount, 0)
  assert.ok(pool.pooled.every(p => p.intensity === 0 && p.distance <= 0.001), 'inactive pooled lights must clamp distance near 0')

  // Static chunks re-center around their bounding-box center while preserving exact world-space vertices.
  const zScene = new T.Scene()
  const host = group(zScene)
  host.userData.staticZone = 'recenterTest'
  const sm = new T.MeshStandardMaterial({ color: 0x998877 })
  box(host, sm, [10, 2, -20], [2, 2, 2])
  box(host, sm, [12, 2, -20], [2, 2, 2])
  consolidateStaticZones(zScene)
  const merged = host.children.find(c => c instanceof T.Mesh)
  assert.ok(merged, 'merged static mesh must exist')
  assert.ok(Math.abs(merged.position.x - 11) < 1e-4 && Math.abs(merged.position.y - 2) < 1e-4 && Math.abs(merged.position.z + 20) < 1e-4, 'merged chunk must be centered for front-to-back Early-Z sorting')
  merged.updateMatrixWorld(true)
  const wb = new T.Box3().setFromObject(merged)
  assert.ok(Math.abs(wb.min.x - 9) < 1e-4 && Math.abs(wb.max.x - 13) < 1e-4 && Math.abs(wb.min.z + 21) < 1e-4 && Math.abs(wb.max.z + 19) < 1e-4, 'world-space bounds must stay bit-exact after re-centering')
})

test('Particles swap-remove active list drops instanceCount to 0 and skips GPU uploads when idle', () => {
  const sc = new T.Scene()
  const ps = new Particles(sc)
  ps.emit(new T.Vector3(0, 1, 0), 0xff8800, 2, 0.05, 0.1, 0, 0.02)
  ps.emit(new T.Vector3(1, 1, 0), 0x44bbff, 2, 0.05, 0.2, 0, 0.02)
  assert.equal(ps.alive, 2)

  ps.update(0.05)
  assert.equal(ps.g.instanceCount, 2)

  ps.update(0.08)
  ps.update(0.01)
  assert.equal(ps.alive, 1)
  assert.equal(ps.g.instanceCount, 1)

  ps.update(0.2)
  ps.update(0.01)
  assert.equal(ps.alive, 0)
  assert.equal(ps.g.instanceCount, 0)

  // Clear needsUpdate and verify idle update performs zero GPU buffer uploads.
  const prevVer = ps.o.version
  ps.update(0.016)
  assert.equal(ps.o.version, prevVer, 'idle update must not trigger GPU buffer upload')

  ps.emit(new T.Vector3(0, 1, 0), 0xffffff, 1, 0.05, 1.0, 0, 0.02)
  ps.clear()
  assert.equal(ps.alive, 0)
  assert.equal(ps.g.instanceCount, 0)
})

test('areMaterialsCompatible and consolidateStaticZones never merge dynamic, transparent, or mismatched materials', () => {
  const a = new T.MeshStandardMaterial({ color: 0x884422, roughness: 0.6, metalness: 0.4 })
  const b = new T.MeshStandardMaterial({ color: 0x224488, roughness: 0.64, metalness: 0.42 })
  assert.equal(areMaterialsCompatible(a, b), true)

  const dyn = b.clone()
  dyn.userData.dynamicMat = true
  assert.equal(areMaterialsCompatible(a, dyn), false)

  const trans = b.clone()
  trans.transparent = true
  assert.equal(areMaterialsCompatible(a, trans), false)

  const flat = b.clone()
  flat.flatShading = true
  assert.equal(areMaterialsCompatible(a, flat), false)

  const dbl = b.clone()
  dbl.side = T.DoubleSide
  assert.equal(areMaterialsCompatible(a, dbl), false)

  const scene = new T.Scene()
  const z1 = group(scene)
  const z2 = group(scene)
  z1.userData.staticZone = z2.userData.staticZone = 'testZone'
  const m1 = box(z1, a, [0, 0, 0], [1, 1, 1])
  const m2 = box(z2, b, [2, 0, 0], [1, 1, 1])
  const m3 = box(z2, b, [4, 0, 0], [1, 1, 1])
  m3.castShadow = false
  m1.castShadow = m2.castShadow = true

  consolidateStaticZones(scene)
  const remaining = []
  scene.traverse(o => { if (o instanceof T.Mesh) remaining.push(o) })
  // m1 and m2 merge into 1 castShadow=true mesh; m3 stays separate with castShadow=false.
  assert.equal(remaining.length, 2)
  assert.equal(remaining.filter(m => m.castShadow).length, 1)
  assert.equal(remaining.filter(m => !m.castShadow).length, 1)
  assert.ok(remaining.every(m => m.matrixAutoUpdate === false))
})
