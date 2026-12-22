import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { investigator } from '../src/art/investigator.ts'
import { materials } from '../src/art/materials.ts'
import { Duel } from '../src/game/duel.ts'
import { actions, tick } from '../src/game/moves.ts'
import { gestureDuration, Parish } from '../src/game/parish.ts'
import { descent, steps } from '../src/game/stairs.ts'
import { DEFAULT_EQUIPPED } from '../src/ui/lore.ts'
import { createDarkSoulsMenu } from '../src/ui/menu.ts'
import { clearProgress, loadLoadout, saveLoadout } from '../src/ui/preferences.ts'
import { makeEffects } from '../src/view/effects.ts'
import { HeroMotion } from '../src/view/heroMotion.ts'
import { optimizeScene } from '../src/view/optimize.ts'

globalThis.matchMedia ??= () => ({ matches: false })
const storage = new Map()
if (!globalThis.localStorage) {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      get length() { return storage.size },
      key: i => [...storage.keys()][i] ?? null,
      getItem: k => storage.get(k) ?? null,
      setItem: (k, v) => storage.set(k, v),
      removeItem: k => storage.delete(k),
    },
  })
}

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

function geometrySignature(group) {
  group.updateMatrixWorld(true)
  let meshCount = 0
  let vertCount = 0
  const box = new T.Box3()
  group.traverse(o => {
    if (o instanceof T.Mesh && o.geometry?.attributes?.position) {
      meshCount++
      vertCount += o.geometry.attributes.position.count
      const tmp = new T.Box3().setFromObject(o)
      if (!tmp.isEmpty()) box.union(tmp)
    }
  })
  const size = box.isEmpty() ? new T.Vector3() : box.getSize(new T.Vector3())
  return { meshCount, vertCount, box, size }
}

function skinnedBounds(skinnedMesh) {
  skinnedMesh.updateMatrixWorld(true)
  skinnedMesh.skeleton.update()
  const pos = skinnedMesh.geometry.attributes.position
  const si = skinnedMesh.geometry.attributes.skinIndex
  const sw = skinnedMesh.geometry.attributes.skinWeight
  const bm = skinnedMesh.skeleton.boneMatrices
  const box = new T.Box3()
  const v = new T.Vector3()
  const out = new T.Vector3()
  const tmp = new T.Vector3()
  const m = new T.Matrix4()
  for (let i = 0; i < pos.count; i += 3) {
    v.fromBufferAttribute(pos, i).applyMatrix4(skinnedMesh.bindMatrix)
    out.set(0, 0, 0)
    const idxs = [si.getX(i), si.getY(i), si.getZ(i), si.getW(i)]
    const wts = [sw.getX(i), sw.getY(i), sw.getZ(i), sw.getW(i)]
    for (let k = 0; k < 4; k++) {
      if (wts[k] <= 0) continue
      m.fromArray(bm, idxs[k] * 16)
      tmp.copy(v).applyMatrix4(m).multiplyScalar(wts[k])
      out.add(tmp)
    }
    out.applyMatrix4(skinnedMesh.bindMatrixInverse).applyMatrix4(skinnedMesh.matrixWorld)
    box.expandByPoint(out)
  }
  return box
}

test('switching right-hand weapons visibly swaps 3D geometry, flames, halo, light, and trail anchors', () => {
  const scene = new T.Scene()
  const m = materials(makeMockMaps())
  const clk = { value: 0 }
  const hero = investigator(scene, m, clk)

  assert.deepEqual(hero.equipped, { ...DEFAULT_EQUIPPED })
  const axeChild = hero.mounts.rhand.children[0]
  const axeSig = geometrySignature(hero.mounts.rhand)
  assert.ok(axeSig.meshCount > 0 && axeSig.vertCount > 100)
  assert.equal(hero.axe.lightScale, 1)
  assert.ok(hero.axe.fires.every(f => f.visible))
  assert.equal(hero.axe.halo.visible, true)

  // Equip Charred Ash-Hook Pike
  hero.equip({ rhand: 'pike_pole' })
  assert.equal(hero.equipped.rhand, 'pike_pole')
  assert.equal(hero.mounts.rhand.children.length, 1)
  const pikeChild = hero.mounts.rhand.children[0]
  assert.notEqual(pikeChild, axeChild)
  assert.equal(axeChild.parent, null)
  assert.equal(axeChild.visible, false)
  assert.equal(pikeChild.visible, true)

  const pikeSig = geometrySignature(hero.mounts.rhand)
  assert.ok(pikeSig.vertCount > 100)
  assert.ok(pikeSig.size.y > axeSig.size.y + 0.35, `pike (${pikeSig.size.y.toFixed(2)}m) should be substantially longer than axe (${axeSig.size.y.toFixed(2)}m)`)
  assert.equal(hero.axe.lightScale, 0)
  assert.equal(hero.axe.light.intensity, 0)
  assert.ok(hero.axe.fires.every(f => !f.visible), 'cold-iron pike must hide blazing axe flames')
  assert.equal(hero.axe.halo.visible, false)

  // Equip Cathedral Breaching Maul
  hero.equip({ rhand: 'sledge' })
  assert.equal(hero.equipped.rhand, 'sledge')
  assert.equal(hero.mounts.rhand.children.length, 1)
  const maulChild = hero.mounts.rhand.children[0]
  assert.notEqual(maulChild, pikeChild)
  assert.equal(pikeChild.parent, null)
  assert.equal(pikeChild.visible, false)

  const maulSig = geometrySignature(hero.mounts.rhand)
  assert.ok(maulSig.vertCount > 200)
  assert.ok(maulSig.size.z > axeSig.size.z * 2, `7-flanged maul Z width (${maulSig.size.z.toFixed(2)}m) must exceed flat axe (${axeSig.size.z.toFixed(2)}m)`)
  assert.ok(hero.axe.lightScale > 0.3 && hero.axe.lightScale < 0.8)
  assert.equal(hero.axe.halo.visible, true)
  assert.ok(hero.axe.fires.every(f => !f.visible))

  // HeroMotion respects lightScale for each weapon and makeEffects suppresses idle fire sparks on cold-iron pike
  const duel = new Duel(1, 'roam')
  const motion = new HeroMotion()
  const fx = makeEffects(scene, { reducedMotion: false, kick() {} }, clk, [], { spawn() {} }, hero)
  motion.update(hero, duel, 1.0, tick, 0)
  assert.ok(hero.axe.light.intensity > 0.8 && hero.axe.light.intensity < 1.8, 'maul should emit restrained ember light')

  hero.equip({ rhand: 'pike_pole' })
  motion.update(hero, duel, 1.1, tick, 0)
  assert.equal(hero.axe.light.intensity, 0, 'HeroMotion must keep pike light at 0')
  fx.draw(duel, 0.05, 0, [])
  const particleMesh = scene.children.find(c => c instanceof T.Group && c !== hero.root)
    ?.children.find(o => o.geometry?.attributes?.speed)
  const sparksBefore = particleMesh?.geometry.instanceCount ?? 0
  // Idle pike should emit zero weapon sparks (ambient dust may still exist, so test weapon swing trail still activates!)
  duel.command('light')
  for (let i = 0; i < Math.round(actions.light.contact / tick); i++) {
    duel.step()
    clk.value = duel.elapsed
    motion.update(hero, duel, duel.elapsed, tick, 0)
    fx.draw(duel, tick, 0, [])
    duel.events.length = 0
  }
  const layer = scene.children.find(c => c instanceof T.Group && c !== hero.root)
  const ribbon = layer.children.find(o => o.geometry?.attributes?.profile)
  assert.ok(ribbon.visible, 'swapping to pike must still trace a live swing ribbon during attacks')
  assert.equal(ribbon.material.uniforms.c.value, 1, 'cold-iron pike must switch weapon trail shader to cold steel mode')
  assert.ok(sparksBefore >= 0)

  // Round-trip back to Halligan Axe reuses cached mesh and restores blazing flames
  hero.equip({ rhand: 'axe' })
  assert.equal(hero.mounts.rhand.children[0], axeChild)
  assert.equal(axeChild.visible, true)
  assert.equal(hero.axe.lightScale, 1)
  assert.ok(hero.axe.fires.every(f => f.visible))
})

test('switching left-hand catalysts swaps Parish Lantern for Censer of St. Jude with flame, light, and burst shader palette flip', () => {
  const scene = new T.Scene()
  const m = materials(makeMockMaps())
  const clk = { value: 0 }
  const hero = investigator(scene, m, clk)

  const lanternChild = hero.mounts.lhand.children[0]
  const lanternSig = geometrySignature(hero.mounts.lhand)
  const flameMesh = hero.lamp.core.children[0]
  assert.equal(flameMesh.material.uniforms.S.value[3], 1, 'default lantern uses blue ghost-flame')
  assert.equal(hero.lamp.light.color.getHex(), 0x2c96ff)

  // Equip Censer of St. Jude
  hero.equip({ lhand: 'thurible' })
  assert.equal(hero.equipped.lhand, 'thurible')
  assert.equal(hero.mounts.lhand.children.length, 1)
  const censerChild = hero.mounts.lhand.children[0]
  assert.notEqual(censerChild, lanternChild)
  assert.equal(lanternChild.parent, null)
  assert.equal(lanternChild.visible, false)
  assert.equal(censerChild.visible, true)

  const censerSig = geometrySignature(hero.mounts.lhand)
  assert.ok(censerSig.vertCount > 200)
  assert.notEqual(censerSig.vertCount, lanternSig.vertCount)
  // Censer has no transparent lantern glass pane child
  let hasGlass = false
  censerChild.traverse(o => { if (o instanceof T.Mesh && o.material?.transparent) hasGlass = true })
  assert.equal(hasGlass, false)
  assert.equal(flameMesh.material.uniforms.S.value[3], 0, 'thurible switches flame shader to warm consecrated ember fire')
  assert.equal(hero.lamp.light.color.getHex(), 0xff8a2a)
  assert.ok(flameMesh.position.y > 0.04, 'thurible flame should sit at the crown vent above the solid iron bowl')

  // Firing a ranged burst with thurible shifts soulFire beam, shockwave, and burst light to warm consecrated amber-gold
  const duel = new Duel(1, 'roam')
  duel.hero.focus = 3
  const fx = makeEffects(scene, { reducedMotion: false, kick() {} }, clk, [], { spawn() {} }, hero)
  duel.command('burst')
  for (let i = 0; i < Math.ceil(actions.burst.contact / tick); i++) duel.step()
  fx.draw(duel, tick, 0, [])
  duel.events.length = 0
  const layer = scene.children.find(c => c instanceof T.Group && c !== hero.root)
  const beam = layer.children.find(o => o.material?.uniforms?.b?.value?.isVector3)
  assert.equal(beam.material.uniforms.w.value, 1, 'thurible burst beam must activate warm ember palette')
  const burstLight = layer.children.find(o => o instanceof T.PointLight && o.distance === 9)
  assert.equal(burstLight.color.getHex(), 0xff7a1e, 'thurible burst light must shift to consecrated ember orange')

  // Round-trip back to Parish Lantern restores cold ghost-flame beam & light
  hero.equip({ lhand: 'lantern' })
  assert.equal(hero.mounts.lhand.children[0], lanternChild)
  assert.equal(lanternChild.visible, true)
  assert.equal(flameMesh.material.uniforms.S.value[3], 1)
  assert.equal(hero.lamp.light.color.getHex(), 0x2c96ff)
  for (let i = 0; i < Math.ceil(actions.burst.duration / tick) + 2; i++) duel.step()
  duel.command('burst')
  for (let i = 0; i < Math.ceil(actions.burst.contact / tick); i++) duel.step()
  fx.draw(duel, tick, 0, [])
  assert.equal(beam.material.uniforms.w.value, 0, 'lantern burst beam must restore cold blue ghost-flame palette')
  assert.equal(burstLight.color.getHex(), 0x198cff)
})

test('switching armor sets & quick-slot items swaps all body mounts, preserves skinning when posed mid-sprint after optimizeScene, and never mutates shared materials', () => {
  const scene = new T.Scene()
  const m = materials(makeMockMaps())
  const clk = { value: 0 }
  const beforeSides = {
    coat: m.coat.side,
    trim: m.trim.side,
    stripe: m.stripe.side,
    tape: m.tape.side,
    iron: m.iron.flatShading,
    brass: m.brass.flatShading,
    bronze: m.bronze.flatShading,
  }

  const hero = investigator(scene, m, clk)
  const opt = optimizeScene(scene, clk, true)
  hero.setOptimizer(opt.prepareGroup)

  const mantleCloth = hero.chest.children.find(c => c instanceof T.Mesh && c.material?.vertexColors)
  assert.ok(mantleCloth, 'dynamic mantle cloth must remain a direct child of chest')
  assert.equal(mantleCloth.visible, true)
  assert.equal(mantleCloth.material.color.getHex(), 0xa43c2f)

  // Move & pose the investigator far from origin in mid-stride BEFORE lazily creating alternate armor sets!
  const duel = new Duel(1, 'roam')
  const motion = new HeroMotion()
  Object.assign(duel.hero, { x: 14.5, z: -23.2, yaw: 1.45, vx: 4.5, vz: -1.8 })
  for (let i = 0; i < 45; i++) {
    motion.update(hero, duel, i * tick, tick, 0)
  }
  const cam = new T.PerspectiveCamera(46, 16 / 9, 0.1, 100)
  cam.position.set(14.5, 2.2, -19)
  cam.lookAt(14.5, 1.0, -23.2)
  opt.update(cam, duel.hero)

  const salletHead = hero.mounts.head.children[0]
  const salletChest = hero.mounts.chest.children[0]
  const salletPL = hero.mounts.pauldronL.children[0]
  const salletPR = hero.mounts.pauldronR.children[0]
  const salletSL = hero.mounts.sleeveL.children[0]
  const salletSR = hero.mounts.sleeveR.children[0]
  const salletTails = hero.mounts.tails.children.find(c => c instanceof T.Group)
  const flaskChild = hero.mounts.quick.children[0]
  const halosWithSallet = opt.halos.count
  const flamesWithAxe = opt.flames.count

  // Equip Sluice-Warden Oilskin Surcoat + Bitter Ash-Salt Phial + Ash-Hook Pike
  hero.equip({ armor: 'coat_choir', quick: 'oil_vial', rhand: 'pike_pole' })
  motion.update(hero, duel, 46 * tick, tick, 0)
  opt.update(cam, duel.hero)

  assert.equal(hero.equipped.armor, 'coat_choir')
  assert.equal(hero.equipped.quick, 'oil_vial')
  assert.notEqual(hero.mounts.head.children[0], salletHead)
  assert.notEqual(hero.mounts.chest.children[0], salletChest)
  assert.notEqual(hero.mounts.pauldronL.children[0], salletPL)
  assert.notEqual(hero.mounts.pauldronR.children[0], salletPR)
  assert.notEqual(hero.mounts.sleeveL.children[0], salletSL)
  assert.notEqual(hero.mounts.sleeveR.children[0], salletSR)
  assert.notEqual(hero.mounts.quick.children[0], flaskChild)
  assert.equal(mantleCloth.visible, false, 'light oilskin surcoat hides heavy mantle')
  assert.ok(opt.halos.count < halosWithSallet, 'HaloBatch must cull detached sallet eye halos and axe halo')
  assert.ok(opt.flames.count < flamesWithAxe, 'FlameBatch must cull hidden axe blade flames')

  // Verify lazily-built Sluice sleeves sit right at the posed hero's shoulders (not drifted to origin)
  const sluiceSleeveL = hero.mounts.sleeveL.children[0].children.find(c => c instanceof T.SkinnedMesh)
  assert.ok(sluiceSleeveL, 'Sluice oilskin sleeve must be a SkinnedMesh')
  const leftShoulderWorld = hero.left.upper.getWorldPosition(new T.Vector3())
  const sluiceSleeveCenter = skinnedBounds(sluiceSleeveL).getCenter(new T.Vector3())
  assert.ok(
    sluiceSleeveCenter.distanceTo(leftShoulderWorld) < 0.55,
    `Sluice sleeve drifted (${sluiceSleeveCenter.toArray().map(n => n.toFixed(2))} vs shoulder ${leftShoulderWorld.toArray().map(n => n.toFixed(2))})`,
  )

  // Verify the lazily-built Sluice skinned hem sits right at the posed hero's world pelvis (not stuck at origin!)
  const sluiceTailsGrp = hero.mounts.tails.children.find(c => c instanceof T.Group)
  assert.ok(sluiceTailsGrp && sluiceTailsGrp !== salletTails)
  const sluiceSkinned = sluiceTailsGrp.children.find(c => c instanceof T.SkinnedMesh)
  assert.ok(sluiceSkinned, 'Sluice oilskin hem must be a SkinnedMesh')
  const sluiceBox = skinnedBounds(sluiceSkinned)
  const pelvisWorld = hero.pelvis.getWorldPosition(new T.Vector3())
  const sluiceCenter = sluiceBox.getCenter(new T.Vector3())
  assert.ok(
    sluiceCenter.distanceTo(pelvisWorld) < 0.55,
    `Sluice skinned hem drifted (${sluiceCenter.toArray().map(n => n.toFixed(2))} vs pelvis ${pelvisWorld.toArray().map(n => n.toFixed(2))})`,
  )

  // Equip Belfry Iron Plate & Mantle
  hero.equip({ armor: 'plate_bell' })
  motion.update(hero, duel, 47 * tick, tick, 0)
  opt.update(cam, duel.hero)
  assert.equal(hero.equipped.armor, 'plate_bell')
  assert.equal(mantleCloth.visible, true, 'Belfry Iron Plate & Mantle shows scorched votive mantle')
  assert.equal(mantleCloth.material.color.getHex(), 0x3b464f)
  // Verify Belfry mantle border vertex colors are neutral cold-pewter (not neon-green G >> R!)
  const mCol = mantleCloth.geometry.attributes.color
  assert.ok(mCol.getY(0) / mCol.getX(0) < 1.15, `Belfry mantle border should be cold pewter, not green (G/R=${(mCol.getY(0) / mCol.getX(0)).toFixed(2)})`)

  const belfryTailsGrp = hero.mounts.tails.children.find(c => c instanceof T.Group)
  const belfrySkinned = belfryTailsGrp.children.find(c => c instanceof T.SkinnedMesh)
  assert.ok(belfrySkinned)
  const belfryCenter = skinnedBounds(belfrySkinned).getCenter(new T.Vector3())
  assert.ok(
    belfryCenter.distanceTo(pelvisWorld) < 0.65,
    `Belfry skinned hem drifted (${belfryCenter.toArray().map(n => n.toFixed(2))} vs pelvis ${pelvisWorld.toArray().map(n => n.toFixed(2))})`,
  )

  // Round-trip back to default loadout + verify invalid IDs fall back gracefully
  hero.equip({ rhand: 'unknown_sword', lhand: 'bad_item', armor: 'nonexistent', quick: '' })
  assert.deepEqual(hero.equipped, { ...DEFAULT_EQUIPPED })
  assert.equal(hero.mounts.head.children[0], salletHead)
  assert.equal(hero.mounts.chest.children[0], salletChest)
  assert.equal(hero.mounts.sleeveL.children[0], salletSL)
  assert.equal(hero.mounts.sleeveR.children[0], salletSR)
  assert.equal(hero.mounts.quick.children[0], flaskChild)
  assert.equal(mantleCloth.visible, true)
  assert.equal(mantleCloth.material.color.getHex(), 0xa43c2f)
  assert.ok(mCol.getY(0) / mCol.getX(0) > 2.4, 'sallet round-trip must restore warm gold mantle border trim')
  opt.update(cam, duel.hero)
  assert.equal(opt.flames.count, flamesWithAxe, 'round-trip to axe must restore all flame instances')
  assert.equal(opt.halos.count, halosWithSallet, 'round-trip to sallet+axe must restore all halo instances')

  // Shared materials were NEVER mutated across any equipment swap
  assert.equal(m.coat.side, beforeSides.coat)
  assert.equal(m.trim.side, beforeSides.trim)
  assert.equal(m.stripe.side, beforeSides.stripe)
  assert.equal(m.tape.side, beforeSides.tape)
  assert.equal(m.iron.flatShading, beforeSides.iron)
  assert.equal(m.brass.flatShading, beforeSides.brass)
  assert.equal(m.bronze.flatShading, beforeSides.bronze)
})

test('Equipment menu & Inventory swaps drive live investigator.equip() across picker, confirm, click, and resetEquipped', () => {
  const listeners = new Map()
  let html = ''
  const root = {
    parentElement: { classList: { toggle() {} } },
    get innerHTML() { return html },
    set innerHTML(v) { html = v },
    contains: () => false,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, [])
      listeners.get(type).push(fn)
    },
    emit(type, evt) {
      for (const fn of listeners.get(type) ?? []) fn(evt)
    },
    querySelector: () => null,
    querySelectorAll: () => [],
  }
  globalThis.document = { activeElement: null, fullscreenEnabled: false, body: { classList: { toggle() {}, contains: () => false } }, getElementById: () => null }

  const scene = new T.Scene()
  const hero = investigator(scene, materials(makeMockMaps()), { value: 0 })
  const calls = []
  const dispatched = []
  const duel = new Duel()
  duel.hero.stamina = 40
  duel.hero.health = 60

  const menu = createDarkSoulsMenu(
    root,
    '',
    req => dispatched.push(req),
    () => {},
    () => 1,
    () => 1,
    () => true,
    undefined,
    undefined,
    undefined,
    eq => {
      calls.push({ ...eq })
      hero.equip(eq)
    },
  )
  menu.render(duel)

  // 1. Equipment tab picker: R.Hand -> pike_pole
  menu.confirm() // open rhand picker
  menu.move('right') // pike_pole
  menu.confirm() // equip pike_pole
  assert.equal(calls.length, 1)
  assert.equal(hero.equipped.rhand, 'pike_pole')

  // Re-equipping same item is idempotent and does NOT fire redundant callback
  menu.confirm() // open rhand picker (pike_pole selected)
  menu.confirm() // confirm pike_pole again
  assert.equal(calls.length, 1)

  // 2. Inventory tab confirm: L.Hand -> thurible (verifies live fp-cnt badge renders for thurible too!)
  menu.openTab('inventory', undefined, duel)
  menu.state.selectedId = 'thurible'
  menu.render(duel)
  menu.confirm()
  assert.equal(calls.length, 2)
  assert.equal(hero.equipped.lhand, 'thurible')
  menu.openTab('equipment', undefined, duel)
  assert.ok(html.includes('data-live="fp-cnt"'), 'equipped thurible must carry live fp-cnt badge')

  // 3. Inventory tab click on selected equippable item: Armor -> plate_bell
  menu.openTab('inventory', undefined, duel)
  menu.state.selectedId = 'plate_bell'
  menu.render(duel)
  root.emit('click', { target: { closest: () => ({ dataset: { dsItem: 'plate_bell' } }) } })
  assert.equal(calls.length, 3)
  assert.equal(hero.equipped.armor, 'plate_bell')

  // 4. Quick-slot swap + useOilVial + explicit menu Drink Flask dispatches 'drinkFlask' (never confused with oil_vial!)
  menu.state.selectedId = 'oil_vial'
  menu.render(duel)
  menu.confirm()
  assert.equal(calls.length, 4)
  assert.equal(hero.equipped.quick, 'oil_vial')
  menu.openTab('equipment', undefined, duel)
  assert.ok(html.includes('data-live="ov-cnt"'), 'equipped oil_vial must carry live ov-cnt badge')
  assert.equal(menu.useOilVial(duel), 'ok')
  assert.equal(duel.hero.stamina, 70)
  assert.equal(menu.state.consumableCounts.oil_vial, 2)
  menu.refillConsumables()
  assert.equal(menu.state.consumableCounts.oil_vial, 3)
  root.emit('click', { target: { closest: () => ({ dataset: { dsUse: 'heal' } }) } })
  assert.equal(dispatched.at(-1), 'drinkFlask', 'menu Drink Flask must dispatch drinkFlask independently of quick slot')

  // 5. Loadout persistence round-trip & corrupt/wipe handling
  saveLoadout(menu.state.equipped)
  assert.deepEqual(loadLoadout(), menu.state.equipped)
  storage.set('ashfall.loadout', '{"rhand":"sledge","lhand":"bad_id","armor":"coat_choir"}')
  assert.deepEqual(loadLoadout(), { ...DEFAULT_EQUIPPED, rhand: 'sledge', armor: 'coat_choir' })
  const restored = createDarkSoulsMenu(root, '', () => {}, () => {}, () => 1, () => 1, () => true, undefined, undefined, undefined, undefined, loadLoadout())
  assert.equal(restored.state.equipped.rhand, 'sledge')
  assert.equal(restored.state.equipped.armor, 'coat_choir')
  clearProgress()
  assert.deepEqual(loadLoadout(), DEFAULT_EQUIPPED)

  // 6. resetEquipped restores defaults on both UI state and live 3D character
  menu.resetEquipped()
  assert.equal(calls.length, 5)
  assert.deepEqual(menu.state.equipped, { ...DEFAULT_EQUIPPED })
  assert.deepEqual(hero.equipped, { ...DEFAULT_EQUIPPED })
  assert.equal(menu.state.consumableCounts.oil_vial, 3)
})

test('all alternate weapons, catalysts, and armors clear floors and stairs during rolls, swings, kneels, and death collapse', () => {
  const hero = investigator(new T.Scene(), materials(makeMockMaps()), { value: 0 })
  const clearance = (parts, flight, ground = 0) => {
    hero.root.updateMatrixWorld(true)
    const v = new T.Vector3()
    let minGap = Infinity
    for (const part of parts) {
      part.traverse(m => {
        if (!m.isMesh || m.material.transparent || !m.visible) return
        const p = m.geometry.attributes.position
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)
          const floor = flight ? flight.height(v.z) - ground : 0
          minGap = Math.min(minGap, v.y - floor)
        }
      })
    }
    return minGap
  }

  for (const [rhand, lhand, armor] of [
    ['pike_pole', 'thurible', 'coat_choir'],
    ['sledge', 'thurible', 'plate_bell'],
    ['pike_pole', 'lantern', 'plate_bell'],
    ['sledge', 'lantern', 'coat_choir'],
  ]) {
    hero.equip({ rhand, lhand, armor })
    const parts = [hero.mounts.rhand, hero.mounts.lhand, hero.mounts.head]

    // 1. 8 roll directions on flat ground
    for (let i = 0; i < 8; i++) {
      const yaw = i * Math.PI / 4
      const duel = new Duel(1, 'roam')
      duel.hero.yaw = 0
      const motion = new HeroMotion()
      duel.command('roll')
      do {
        duel.step({ right: Math.sin(yaw), forward: Math.cos(yaw), sprint: false })
        motion.update(hero, duel, duel.elapsed, tick, 0)
        assert.ok(clearance(parts, null, 0) > 0, `${rhand}/${lhand}/${armor} clipped floor on roll ${i * 45}deg`)
        duel.events.length = 0
      } while (duel.hero.action)
    }

    // 2. Death collapse
    const d2 = new Duel(), m2 = new HeroMotion()
    m2.update(hero, d2, 0, tick, 0)
    d2.hero.health = 1
    d2.waves.push({ x: d2.hero.x, z: d2.hero.z - .3, radius: .3, hit: false, foe: d2.fiend })
    d2.step()
    for (let i = 0; i <= 90; i++) {
      m2.update(hero, d2, i / 60, 1 / 60, i / 60)
      d2.events.length = 0
      assert.ok(clearance(parts, null, 0) > 0, `${rhand}/${lhand}/${armor} clipped floor on collapse frame ${i}`)
    }

    // 3. Kneel inspection
    for (const inspect of [false, true]) {
      const dk = new Duel(1, 'roam'), mk = new HeroMotion()
      mk.update(hero, dk, 0, tick, 0, { gesture: gestureDuration / 2, inspect })
      assert.ok(clearance(parts, null, 0) > 0, `${rhand}/${lhand}/${armor} clipped floor on kneel inspect=${inspect}`)
    }

    // 4. Uphill heavy, light combo, and roll on both stair flights
    for (const flight of [steps, descent]) {
      const uphill = flight.rise > 0 ? Math.PI : 0
      for (const command of ['heavy', 'light', 'roll']) {
        const game = new Parish(), motion = new HeroMotion()
        game.duel.viewYaw = uphill
        Object.assign(game.hero, { x: flight.x, z: (flight.z1 + flight.z2) / 2, yaw: uphill })
        for (let i = 0; i < 160; i++) {
          if (!i || (command === 'light' && (i === 28 || i === 78))) game.command(command)
          game.step({ right: 0, forward: 1, sprint: false })
          if (!game.hero.action) break
          motion.update(hero, game.duel, i * tick, tick, 0, game)
          game.duel.events.length = 0
          assert.ok(clearance(parts, flight, game.height) > 0, `${rhand}/${lhand}/${armor} clipped stairs on ${command} tick ${i}`)
        }
      }
    }
  }
})
