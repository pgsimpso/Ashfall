import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Scene, Texture, Vector3 } from 'three'
import { fiend } from '../src/art/fiend.ts'
import { hound } from '../src/art/hound.ts'
import { keeper } from '../src/art/keeper.ts'
import { materials } from '../src/art/materials.ts'
import { watch } from '../src/art/watch.ts'
import { Duel, still } from '../src/game/duel.ts'
import { tick } from '../src/game/moves.ts'
import { Parish, newCase } from '../src/game/parish.ts'
import { descent } from '../src/game/stairs.ts'
import { createEnemies } from '../src/view/enemies.ts'
import { RagdollSystem } from '../src/view/ragdoll.ts'

function finiteRig(root) {
  let count = 0
  root.traverse(o => {
    for (const v of [o.position.x, o.position.y, o.position.z, o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w]) {
      assert.ok(Number.isFinite(v), 'non-finite rig transform')
    }
    count++
  })
  assert.ok(count > 5)
}

test('all enemy morphologies spawn stable crashcat ragdolls, settle onto floors, and restore exact scales on release', () => {
  const mats = materials(() => new Texture())
  const clock = { value: 0 }
  const cases = [
    ['watch', () => { const w = watch(new Scene(), mats, false); return Object.assign(w.model, { hem: w.hem, tabs: w.tabs }) }],
    ['choir', () => { const w = watch(new Scene(), mats, true); return Object.assign(w.model, { hem: w.hem, tabs: w.tabs }) }],
    ['hound', () => { const h = hound(new Scene(), mats, 0); return Object.assign(h.model, { jaw: h.jaw, tail: h.tail }) }],
    ['fiend', () => fiend(new Scene(), mats, clock)],
    ['bell', () => keeper(new Scene(), mats, clock)],
  ]

  for (const [kind, build] of cases) {
    const rag = new RagdollSystem(false) // Duel chapel flat floor y = 0
    const model = build()
    const origHeadScale = model.head.scale.clone()
    const duel = new Duel(1, kind)
    const foe = duel.fiend
    Object.assign(foe, { x: 0, z: 0, yaw: 0, health: 0 })
    model.pelvis.position.set(0, kind === 'bell' ? 1.9 : kind === 'fiend' ? 1.3 : 1.0, 0)
    duel.events.push({ kind: 'strike', action: 'heavy', damage: 68, foe, at: { x: 0, z: 0 } })
    rag.observeEvents(duel)

    assert.equal(rag.spawn(kind + ':0', model, foe, 0, 1.0), true)
    assert.equal(rag.activeCount, 1)
    const p0 = rag.pelvisPosition(kind + ':0')
    assert.ok(p0)

    for (let i = 0; i < 180; i++) {
      rag.step(1 / 60, undefined, 0, 0, 6, 0, false)
      rag.syncVisual(kind + ':0', 0, 1 + i / 60)
    }

    const p1 = rag.pelvisPosition(kind + ':0')
    assert.ok(p1, 'missing settled pelvis for ' + kind)
    assert.ok(p1.y > -0.4 && p1.y < 1.6, `${kind} settled pelvis out of vertical bounds: ${p1.y}`)
    assert.ok(p1.distanceTo(p0) > 0.15, `${kind} did not fall or displace under gravity/impulse`)
    assert.ok(Math.hypot(p1.x, p1.z) < 16, `${kind} exploded out of chapel: ${p1.toArray()}`)
    finiteRig(model.root)
    assert.deepEqual(model.head.scale.toArray(), origHeadScale.toArray(), `${kind} head scale mutated`)

    rag.release(kind + ':0')
    assert.equal(rag.activeCount, 0)
    assert.deepEqual(model.head.scale.toArray(), origHeadScale.toArray())
  }
})

test('a Glassback Hound killed atop the Descent Stairwell tumbles downhill along the risers', () => {
  const mats = materials(() => new Texture())
  const rag = new RagdollSystem(true) // Full St. Jude Parish static world + stairs
  const h = hound(new Scene(), mats, 0)
  const model = Object.assign(h.model, { jaw: h.jaw, tail: h.tail })
  const parish = new Parish()
  const foe = parish.duel.foes[0]
  // Place hero just uphill behind the hound on the Descent Stairwell (x=25, z: 13 -> -3 drops y: -3 -> -9)
  Object.assign(parish.hero, { x: 25, z: 12.6, yaw: 0 })
  Object.assign(foe, { x: 25, z: 11.4, yaw: 0, health: 0 })
  const startY = parish.duel.height(foe)
  model.pelvis.position.set(0, 1.05, 0)
  parish.duel.events.push({ kind: 'strike', action: 'heavy', damage: 68, foe, at: { x: foe.x, z: foe.z } })
  rag.observeEvents(parish.duel)

  assert.equal(rag.spawn('road:0', model, foe, startY, 1.0), true)
  const p0 = rag.pelvisPosition('road:0')

  for (let i = 0; i < 240; i++) {
    rag.step(1 / 60, parish.gates, parish.hero.x, parish.height, parish.hero.z, 0, false)
    rag.syncVisual('road:0', parish.height, 1 + i / 60)
  }

  const p1 = rag.pelvisPosition('road:0')
  assert.ok(p1.z < p0.z - 0.8, `expected downhill tumble (-z), start=${p0.z} end=${p1.z}`)
  assert.ok(p1.y < p0.y - 0.4, `expected descent in Y, start=${p0.y} end=${p1.y}`)
  assert.ok(p1.y > -14.6, `tunneled below deep basin slate: y=${p1.y}`)
  finiteRig(model.root)
})

test('corpse bowling: rolling across a settled ragdoll wakes and displaces it', () => {
  const mats = materials(() => new Texture())
  const rag = new RagdollSystem(false)
  const w = watch(new Scene(), mats, false)
  const model = Object.assign(w.model, { hem: w.hem, tabs: w.tabs })
  const duel = new Duel(1, 'watch')
  const foe = duel.fiend
  Object.assign(foe, { x: 0, z: 0, yaw: 0, health: 0 })
  model.pelvis.position.set(0, 0.95, 0)
  rag.observeEvents(duel)
  rag.spawn('east:0', model, foe, 0, 0)

  // Let corpse settle far from player
  for (let i = 0; i < 200; i++) rag.step(1 / 60, undefined, 0, 0, 8, 0, false)
  const settled = rag.pelvisPosition('east:0').clone()

  // Roll right through the corpse's pelvis
  for (let i = 0; i < 45; i++) {
    const t = i / 44
    const hz = settled.z + 1.2 - t * 2.4
    rag.step(1 / 60, undefined, settled.x, 0, hz, 5.2, true)
  }
  const bowled = rag.pelvisPosition('east:0')
  assert.ok(bowled.distanceTo(settled) > 0.12, `corpse was not displaced by player roll (delta=${bowled.distanceTo(settled)})`)
})

test('createEnemies gates ragdoll launch on backstab pin-hold and hitStop, and preserves saved boss reloads', () => {
  const scene = new Scene(), ground = new Scene(), mats = materials(() => new Texture()), clock = { value: 0 }
  const parish = new Parish()
  const update = createEnemies(scene, ground, mats, clock, parish)
  const d = parish.duel
  const foe = d.foes[0] // Glassback Hound
  // Set up a lethal stealth backstab from behind the hound
  Object.assign(foe, { x: 18, z: 18.5, yaw: 0, alerted: false, health: 120 })
  Object.assign(d.hero, { x: 18, z: 20.1, yaw: 0 })
  d.viewYaw = 0

  d.command('light')
  // Step through backstab impact (0.35s) while still pinned (< 0.73s)
  let pinnedChecked = false
  for (let i = 0; i < 180; i++) {
    d.step(still)
    const t = i * tick
    update(d, t, tick, 0)
    if (!foe.health && d.pinnedTarget === foe) {
      pinnedChecked = true
      // While pinned, root stays positioned at foe.x/z (animated backstab reaction, NOT ragdoll root at 0,0)
      const res = update(d, t, 0, 0)
      const actor = res.actors[0]
      assert.ok(actor)
      assert.ok(Math.abs(actor.model.root.position.x - foe.x) < 0.01, 'ragdoll launched prematurely during backstab pin')
    }
    d.events.length = 0
  }
  assert.ok(pinnedChecked, 'expected lethal backstab pin phase')
  assert.equal(foe.health, 0)
  // After extraction & hitStop clear, ragdoll launches and physically displaces the pelvis from its standing origin!
  let after
  for (let i = 0; i < 45; i++) after = update(d, 2.0 + i / 60, 1 / 60, 0)
  const houndActor = after.actors[0]
  assert.ok(houndActor)
  assert.ok(Math.abs(houndActor.model.root.position.x - foe.x) < 0.01, 'root stays anchored to foe.x for origin shifts')
  const pelvWorld = houndActor.model.pelvis.getWorldPosition(new Vector3())
  assert.ok(pelvWorld.y < 0.75, `expected ragdolled hound pelvis to collapse toward ground, got y=${pelvWorld.y}`)
  assert.ok(Math.hypot(houndActor.model.pelvis.position.x, houndActor.model.pelvis.position.z) > 0.15, 'expected extraction kick to displace ragdoll')

  // Resetting world at a lantern cleanly restores the living hound back to animated coordinates
  d.resetWorld()
  const reset = update(d, 4.0, 1 / 60, 0)
  assert.ok(reset.actors[0])
  assert.ok(Math.abs(reset.actors[0].model.root.position.x - d.foes[0].x) < 0.01, 'ragdoll did not release on world reset')
})

test('real combat boss kills (?duel Ash Fiend and Parish Bell Keeper) launch ragdolls despite victory hitStop, drape banners locally, and extinguish flames', () => {
  // 1. Practice Duel Ash Fiend kill via real Duel.step()
  {
    const scene = new Scene(), ground = new Scene(), mats = materials(() => new Texture()), clock = { value: 0 }
    const update = createEnemies(scene, ground, mats, clock, undefined)
    const d = new Duel(1, 'fiend')
    d.fiend.health = 10
    Object.assign(d.hero, { x: d.fiend.x, z: d.fiend.z + 1.5, yaw: 0 })
    d.command('light')
    let t = 0, end = 0, active
    for (let i = 0; i < 240; i++) {
      if (d.result) end += tick
      else d.step(still)
      t += tick
      active = update(d, t, tick, end).active
      d.events.length = 0
    }
    assert.equal(d.result, 'win')
    assert.ok(d.hitStop > 0, 'expected Duel.step to leave victory hitStop non-zero')
    assert.ok(active)
    // Ragdoll must have launched: root.rotation.y === 0 (world-oriented ragdoll) & pelvis displaced from animated fallen pose
    assert.equal(active.model.root.rotation.y, 0, 'Ash Fiend did not launch ragdoll on ?duel victory')
    assert.ok(Math.hypot(active.model.pelvis.position.x, active.model.pelvis.position.z) > 0.2, 'Ash Fiend pelvis did not displace under killblow impulse')
    assert.equal(active.model.weapon.power?.visible, false, 'Ash Fiend mace flame stayed lit after ragdoll death')
    assert.equal(active.model.weapon.mesh.parent, active.model.root, 'Ash Fiend mace did not detach on ?duel victory')
    assert.equal(active.model.weapon.tip.parent, active.model.weapon.mesh, 'Ash Fiend weapon.tip did not stay attached to detached mace')
    assert.ok(visibleMeshBounds(active.model.weapon.mesh).min.y > -0.05, 'Ash Fiend detached mace clipped floor on ?duel victory')
    finiteRig(active.model.root)
  }

  // 2. Parish Nave Bell Keeper kill via real Parish.step()
  {
    const p = new Parish({ ...newCase(), sluice: true, doors: true, rest: 2 })
    Object.assign(p.hero, { x: 0, z: -11.0, yaw: 0 })
    p.gates.veil = true
    p.step(still)
    assert.equal(p.duel.kind, 'bell')
    const scene = new Scene(), ground = new Scene(), mats = materials(() => new Texture()), clock = { value: 0 }
    const update = createEnemies(scene, ground, mats, clock, p)
    const d = p.duel
    d.fiend.health = 10
    Object.assign(d.hero, { x: d.fiend.x, z: d.fiend.z + 1.8, yaw: 0 })
    d.command('light')
    let t = 0, end = 0, active
    for (let i = 0; i < 240; i++) {
      if (d.result) end += tick
      else p.step(still)
      t += tick
      active = update(d, t, tick, end).active
      d.events.length = 0
    }
    assert.equal(d.result, 'win')
    assert.ok(active)
    assert.equal(active.model.root.rotation.y, 0, 'Bell Keeper did not launch ragdoll on Nave victory')
    assert.ok(Math.hypot(active.model.pelvis.position.x, active.model.pelvis.position.z) > 0.2, 'Bell Keeper pelvis did not displace')
    // Dynamic censer must rest near flagstones, within chain length (3m) of hand socket
    const censerPos = active.model.weapon.tip.getWorldPosition(new Vector3())
    const sockPos = active.model.weapon.socket.getWorldPosition(new Vector3())
    assert.ok(censerPos.y >= 0 && censerPos.y < 1.8, `Bell Keeper censer at unexpected height: ${censerPos.y}`)
    assert.ok(censerPos.distanceTo(sockPos) <= 3.15, `Bell Keeper censer detached beyond chain length: ${censerPos.distanceTo(sockPos)}`)
    finiteRig(active.model.root)
  }
})

test('Glassback Hound ragdoll tail drapes downward (never skyward) and corpse bowling ignores players 9m overhead', () => {
  const mats = materials(() => new Texture())
  const rag = new RagdollSystem(true)
  const h = hound(new Scene(), mats, 0)
  const model = Object.assign(h.model, { jaw: h.jaw, tail: h.tail, flare: h.flare })
  const duel = new Duel(1, 'hound')
  const foe = duel.fiend
  // Place hound on Sluice lower bridge (y = -9) with pre-bent legs
  Object.assign(foe, { x: 10, z: -42, yaw: 0, health: 0 })
  model.pelvis.position.set(0, 1.05, 0)
  model.left.lower.rotation.x = 0.9
  model.right.lower.rotation.x = 0.9
  model.legs[0].lower.rotation.x = -0.8
  model.legs[1].lower.rotation.x = -0.8
  rag.observeEvents(duel)
  rag.spawn('road:0', model, foe, -9, 0)

  // Keep hero nearby (< 44m) so ragdoll settles onto the Sluice Bridge before the overhead test
  for (let i = 0; i < 210; i++) {
    rag.step(1 / 60, { doors: true, sluice: true, veil: false, lift: 0 }, 10, -9, -35, 0, false)
    rag.syncVisual('road:0', -9, i / 60)
  }

  // Tail tip must not curl high into the sky above the pelvis!
  model.root.updateMatrixWorld(true)
  const tailBase = h.tail.bones[0].getWorldPosition(new Vector3())
  const tailTip = h.tail.bones[13].getWorldPosition(new Vector3())
  assert.ok(tailTip.y <= tailBase.y + 0.35, `Hound tail curled upward skyward: base=${tailBase.y.toFixed(2)}, tip=${tailTip.y.toFixed(2)}`)
  assert.equal(h.flare.visible, false, 'Hound muzzle flare stayed visible on ragdoll death')
  assert.equal(h.tail.flare.visible, false, 'Hound tail flare stayed visible on ragdoll death')

  // Player rolling on Sluice Roof (y = 0, 9m overhead!) at same XZ must NOT bowl the corpse at y = -9!
  const before = rag.pelvisPosition('road:0').clone()
  for (let i = 0; i < 30; i++) {
    rag.step(1 / 60, { doors: true, sluice: true, veil: false, lift: 0 }, before.x, 0, before.z, 5.4, true)
  }
  const after = rag.pelvisPosition('road:0')
  assert.ok(after.distanceTo(before) < 0.05, `Corpse at y=-9 was telekinetically bowled by player 9m overhead (delta=${after.distanceTo(before)})`)
})

function visibleMeshBounds(obj) {
  obj.updateMatrixWorld(true)
  const box = new Box3()
  obj.traverseVisible(node => {
    if (node.isMesh) box.expandByObject(node, true)
  })
  return box
}

test('Watchman polearms and Ash Fiend cathedral mace detach as dynamic crashcat bodies on death and re-attach cleanly on release', () => {
  const mats = materials(() => new Texture())
  const clock = { value: 0 }
  const cases = [
    ['watch', () => { const w = watch(new Scene(), mats, false); return { model: Object.assign(w.model, { hem: w.hem, tabs: w.tabs }), adjustWatch: w.adjust } }],
    ['choir', () => { const w = watch(new Scene(), mats, true); return { model: Object.assign(w.model, { hem: w.hem, tabs: w.tabs }), adjustWatch: w.adjust } }],
    ['fiend', () => ({ model: fiend(new Scene(), mats, clock), adjustWatch: undefined })],
  ]

  for (const [kind, build] of cases) {
    const rag = new RagdollSystem(false) // Flat chapel flagstones at y = 0
    const { model, adjustWatch } = build()
    const wMesh = model.weapon.mesh
    const wTip = model.weapon.tip
    assert.ok(wMesh, `${kind} must expose model.weapon.mesh`)
    const origMeshParent = wMesh.parent
    const origTipParent = wTip.parent
    assert.equal(origMeshParent, model.right.end, `${kind} weapon must start parented to right.end`)
    const origMeshPos = wMesh.position.clone()
    const origMeshQuat = wMesh.quaternion.clone()
    const origMeshScale = wMesh.scale.clone()
    const origTipPos = wTip.position.clone()
    const origTipQuat = wTip.quaternion.clone()
    const origTipScale = wTip.scale.clone()

    const duel = new Duel(1, kind)
    const foe = duel.fiend
    Object.assign(foe, { x: 0, z: 0, yaw: 0, health: 0 })
    model.pelvis.position.set(0, kind === 'fiend' ? 1.3 : 1.0, 0)
    // Record two moving living frames so detached weapon inherits non-zero swing velocity
    model.right.upper.rotation.x = -0.35
    rag.recordLivingPose(kind + ':0', model, kind, 0, 0.98)
    model.right.upper.rotation.x = -0.15
    model.right.lower.rotation.x = -0.25
    duel.events.push({ kind: 'strike', action: 'heavy', damage: 68, foe, at: { x: 0, z: 0 } })
    rag.observeEvents(duel)

    assert.equal(rag.spawn(kind + ':0', model, foe, 0, 1.0), true)
    assert.equal(wMesh.parent, model.root, `${kind} weapon did not detach from right.end to model.root`)
    assert.equal(wTip.parent, wMesh, `${kind} weapon.tip must move with detached weapon mesh`)
    const wp0 = rag.weaponPosition(kind + ':0')
    assert.ok(wp0, `${kind} missing detached physics body`)

    for (let i = 0; i < 180; i++) {
      rag.step(1 / 60, undefined, 0, 0, 8, 0, false)
      // Exercise non-zero originElevation + adjustWatch callback to verify neither clobbers detached weapon placement
      rag.syncVisual(kind + ':0', 0, 1 + i / 60, adjustWatch)
    }

    const wp1 = rag.weaponPosition(kind + ':0')
    assert.ok(wp1, `${kind} lost detached weapon body`)
    assert.ok(wp1.distanceTo(wp0) > 0.25, `${kind} weapon did not clatter/displace under gravity & impulse (delta=${wp1.distanceTo(wp0)})`)
    assert.ok(Math.hypot(wp1.x, wp1.z) < 15, `${kind} weapon exploded out of chapel: ${wp1.toArray()}`)

    // Weapon must separate from right hand and rest on the flagstones without deep shaft/flange clipping!
    const handPos = model.right.end.getWorldPosition(new Vector3())
    const meshOrigin = wMesh.getWorldPosition(new Vector3())
    assert.ok(meshOrigin.distanceTo(handPos) > 0.12, `${kind} weapon stayed glued to right.end`)

    const bounds = visibleMeshBounds(wMesh)
    assert.ok(bounds.min.y > -0.05, `${kind} detached weapon clipped into flagstones: min.y=${bounds.min.y.toFixed(3)}`)
    assert.ok(bounds.max.y < 0.85, `${kind} detached weapon floated above flagstones: max.y=${bounds.max.y.toFixed(3)}`)

    // Verify originElevation shift moves weapon cleanly with model.root
    rag.syncVisual(kind + ':0', -9, 4.1, adjustWatch)
    const shifted = wMesh.getWorldPosition(new Vector3())
    assert.ok(Math.abs(shifted.y - (meshOrigin.y + 9)) < 1e-4, `${kind} detached weapon drifted under originElevation shift`)

    // Verify weapon bowling: rolling over the dropped weapon displaces it
    const beforeBowl = rag.weaponPosition(kind + ':0').clone()
    for (let i = 0; i < 36; i++) {
      const t = i / 35
      rag.step(1 / 60, undefined, beforeBowl.x, 0, beforeBowl.z + 1.0 - t * 2.0, 5.2, true)
    }
    const afterBowl = rag.weaponPosition(kind + ':0')
    assert.ok(afterBowl.distanceTo(beforeBowl) > 0.08, `${kind} dropped weapon did not react to player roll bowling`)

    // Release must cleanly re-attach weapon & tip to their exact original parents and local transforms
    rag.release(kind + ':0')
    assert.equal(rag.weaponPosition(kind + ':0'), null)
    assert.equal(wMesh.parent, origMeshParent, `${kind} weapon did not re-attach to right.end on release`)
    assert.equal(wTip.parent, origTipParent, `${kind} weapon.tip did not re-attach to original parent on release`)
    assert.deepEqual(wMesh.position.toArray(), origMeshPos.toArray())
    assert.deepEqual(wMesh.quaternion.toArray(), origMeshQuat.toArray())
    assert.deepEqual(wMesh.scale.toArray(), origMeshScale.toArray())
    assert.deepEqual(wTip.position.toArray(), origTipPos.toArray())
    assert.deepEqual(wTip.quaternion.toArray(), origTipQuat.toArray())
    assert.deepEqual(wTip.scale.toArray(), origTipScale.toArray())

    // Watchman grip slide resumes cleanly after re-attachment
    if (adjustWatch) {
      adjustWatch(0.35, 0.5, 1)
      assert.equal(wMesh.position.y, 0.35, `${kind} adjustWatch did not resume after weapon re-attachment`)
      adjustWatch(0, 0, 1)
    }

    // Second kill/release cycle must also detach, simulate, and restore cleanly without stale state
    assert.equal(rag.spawn(kind + ':0', model, foe, 0, 10.0), true)
    assert.equal(wMesh.parent, model.root)
    for (let i = 0; i < 30; i++) {
      rag.step(1 / 60, undefined, 0, 0, 8, 0, false)
      rag.syncVisual(kind + ':0', 0, 10 + i / 60, adjustWatch)
    }
    rag.release(kind + ':0')
    assert.equal(wMesh.parent, origMeshParent)
    assert.equal(wTip.parent, origTipParent)
    assert.deepEqual(wMesh.position.toArray(), origMeshPos.toArray())
  }
})

test('Ash Fiend killed mid-slam with mace near floor spawns cleanly without tunneling, and world reset re-attaches weapons via createEnemies', () => {
  // 1. Mid-slam floor clearance edge case
  {
    const mats = materials(() => new Texture())
    const rag = new RagdollSystem(false)
    const model = fiend(new Scene(), mats, { value: 0 })
    const duel = new Duel(1, 'fiend')
    const foe = duel.fiend
    Object.assign(foe, { x: 0, z: 0, yaw: 0, health: 0 })
    // Angle arm sharply downward so mace head dips below y = 0 at spawn instant
    model.pelvis.position.set(0, 0.9, 0)
    model.right.upper.rotation.x = 1.6
    model.right.end.rotation.x = 1.4
    rag.observeEvents(duel)
    assert.equal(rag.spawn('fiend:0', model, foe, 0, 1.0), true)

    for (let i = 0; i < 150; i++) {
      rag.step(1 / 60, undefined, 0, 0, 8, 0, false)
      rag.syncVisual('fiend:0', 0, 1 + i / 60)
    }
    const wp = rag.weaponPosition('fiend:0')
    assert.ok(wp && wp.y > -0.1 && wp.y < 1.5, `Mid-slam Fiend mace tunneled or exploded: y=${wp?.y}`)
    const bounds = visibleMeshBounds(model.weapon.mesh)
    assert.ok(bounds.min.y > -0.05, `Mid-slam Fiend mace clipped floor: min.y=${bounds.min.y}`)
    rag.release('fiend:0')
  }

  // 2. Full createEnemies lifecycle: kill East Watchman, verify polearm detaches, resetWorld() cleanly re-attaches
  {
    const scene = new Scene(), ground = new Scene(), mats = materials(() => new Texture()), clock = { value: 0 }
    const parish = new Parish()
    const update = createEnemies(scene, ground, mats, clock, parish)
    const d = parish.duel
    const east = d.foes.find(f => f.id === 'east')
    assert.ok(east)
    Object.assign(d.hero, { x: east.x, z: east.z + 1.4, yaw: 0 })
    // Prime living poses
    let res
    for (let i = 0; i < 10; i++) res = update(d, i / 60, 1 / 60, 0)
    const eastIdx = d.foes.indexOf(east)
    const eastModel = res.actors[eastIdx].model
    assert.equal(eastModel.weapon.mesh.parent, eastModel.right.end)

    // Kill East Watchman cleanly
    east.health = 0
    east.deathTime = 0.05
    d.events.push({ kind: 'strike', action: 'heavy', damage: 250, foe: east, at: { x: east.x, z: east.z } })
    for (let i = 0; i < 90; i++) {
      res = update(d, 0.5 + i / 60, 1 / 60, 0)
      d.events.length = 0
    }
    assert.equal(eastModel.weapon.mesh.parent, eastModel.root, 'East Watchman polearm did not detach via createEnemies')
    assert.ok(eastModel.weapon.mesh.getWorldPosition(new Vector3()).distanceTo(eastModel.right.end.getWorldPosition(new Vector3())) > 0.12)

    // Lantern respawn / resetWorld must re-attach polearm cleanly back to right.end
    d.resetWorld()
    Object.assign(d.hero, { x: east.x, z: east.z + 2.0, yaw: 0 })
    update(d, 3.0, 1 / 60, 0)
    assert.equal(eastModel.weapon.mesh.parent, eastModel.right.end, 'East Watchman polearm did not re-attach after resetWorld()')
    assert.equal(eastModel.weapon.tip.parent, eastModel.weapon.mesh)
  }
})

test('detached weapons tumble cleanly down the dry Descent Stairwell, ride the moving Lift, plunge into Cistern water, and bowl from their COM head', () => {
  const mats = materials(() => new Texture())

  // 1. Descent Stairwell: dry chute with zero invisible floor obstruction at y=-4.6 or quay lip at z=12.3
  {
    const rag = new RagdollSystem(true)
    for (let z = -2.5; z <= 12.5; z += 1.0) {
      const wy = rag.physics.waterSurfaceAt(25, z)
      assert.ok(wy === null || wy < descent.height(z), `Descent Stairwell should not be submerged at z=${z} (water=${wy}, tread=${descent.height(z)})`)
    }
    const w = watch(new Scene(), mats, false)
    const model = Object.assign(w.model, { hem: w.hem, tabs: w.tabs })
    const parish = new Parish()
    const foe = parish.duel.foes.find(f => f.id === 'east')
    Object.assign(foe, { x: 25, z: 5.0, yaw: 0, health: 0 })
    const startY = parish.duel.height(foe)
    model.pelvis.position.set(0, 1.0, 0)
    model.right.upper.rotation.x = 1.4
    model.right.end.rotation.x = 0.4
    parish.duel.events.push({ kind: 'strike', action: 'heavy', damage: 200, foe, at: { x: foe.x, z: foe.z } })
    rag.observeEvents(parish.duel)
    assert.equal(rag.spawn('east:0', model, foe, startY, 1.0), true)

    for (let i = 0; i < 240; i++) {
      rag.step(1 / 60, parish.gates, 25, startY, 10, 0, false)
      rag.syncVisual('east:0', startY, 1 + i / 60, w.adjust)
    }
    const wp = rag.weaponPosition('east:0')
    assert.ok(wp)
    const treadY = descent.height(wp.z)
    assert.ok(wp.z < 5.0, `expected detached polearm to tumble downhill (-z) on Descent Stairwell, got z=${wp.z}`)
    assert.ok(Math.abs(wp.y - treadY) < 0.35, `polearm hung above or tunneled below Descent treads: wp.y=${wp.y.toFixed(2)}, treadY=${treadY.toFixed(2)}`)
    rag.release('east:0')
  }

  // 2. Moving Counterweight Lift: dropped polearm rides cleanly from y=-9 to y=0 without tunneling
  {
    const rag = new RagdollSystem(true)
    const w = watch(new Scene(), mats, false)
    const model = Object.assign(w.model, { hem: w.hem, tabs: w.tabs })
    const parish = new Parish()
    const foe = parish.duel.foes.find(f => f.id === 'east')
    Object.assign(foe, { x: 0, z: -42, yaw: 0, health: 0 })
    model.pelvis.position.set(0, 1.0, 0)
    const gates = { doors: true, sluice: true, veil: false, lift: -9 }
    rag.spawn('east:0', model, foe, -9, 1.0)
    for (let i = 0; i < 120; i++) rag.step(1 / 60, gates, 0, -9, -38, 0, false)
    for (let i = 0; i < 240; i++) {
      gates.lift = -9 + 9 * (i / 239)
      rag.step(1 / 60, gates, 0, gates.lift, -42, 0, false)
    }
    const afterLift = rag.weaponPosition('east:0')
    assert.ok(afterLift && afterLift.y > -0.35 && afterLift.y < 1.2, `weapon failed to ride moving lift to y=0: y=${afterLift?.y}`)
    rag.release('east:0')
  }

  // 3. Cistern Water plunge: knocked over catwalk edge, settles cleanly on deep basin slate (y=-14.13)
  {
    const rag = new RagdollSystem(true)
    const w = watch(new Scene(), mats, false)
    const model = Object.assign(w.model, { hem: w.hem, tabs: w.tabs })
    const parish = new Parish()
    const foe = parish.duel.foes.find(f => f.id === 'east')
    Object.assign(foe, { x: 26.8, z: -20, yaw: 0, health: 0 })
    Object.assign(parish.hero, { x: 25.0, z: -20 })
    parish.duel.events.push({ kind: 'strike', action: 'burst', damage: 200, foe, at: { x: foe.x, z: foe.z } })
    rag.observeEvents(parish.duel)
    model.pelvis.position.set(0, 1.0, 0)
    rag.spawn('east:0', model, foe, -9, 1.0)
    for (let i = 0; i < 360; i++) rag.step(1 / 60, parish.gates, 25, -9, -20, 0, false)
    const wp = rag.weaponPosition('east:0')
    assert.ok(wp && wp.y < -12.65 && wp.y > -14.4, `dropped weapon did not settle cleanly on Cistern basin slate (-14.13): y=${wp?.y}`)
    rag.release('east:0')
  }

  // 4. COM-based weapon bowling: rolling directly across the Ash Fiend mace's flared head (far from grip origin) bowls it
  {
    const rag = new RagdollSystem(false)
    const model = fiend(new Scene(), mats, { value: 0 })
    const duel = new Duel(1, 'fiend')
    const foe = duel.fiend
    Object.assign(foe, { x: 0, z: 0, yaw: 0, health: 0 })
    model.pelvis.position.set(0, 1.3, 0)
    rag.observeEvents(duel)
    rag.spawn('fiend:0', model, foe, 0, 0)
    for (let i = 0; i < 180; i++) {
      rag.step(1 / 60, undefined, 0, 0, 8, 0, false)
      rag.syncVisual('fiend:0', 0, i / 60)
    }
    const gripBefore = rag.weaponPosition('fiend:0').clone()
    const headPos = model.weapon.tip.getWorldPosition(new Vector3())
    assert.ok(headPos.distanceTo(gripBefore) > 1.2, 'expected mace head >1.2m from grip origin')
    // Roll right across the mace head (staying away from the grip origin)
    const dir = headPos.clone().sub(gripBefore).setY(0).normalize()
    const perpX = -dir.z, perpZ = dir.x
    for (let i = 0; i < 36; i++) {
      const s = (i / 35 - 0.5) * 1.4
      rag.step(1 / 60, undefined, headPos.x + perpX * s, 0, headPos.z + perpZ * s, 5.4, true)
    }
    const gripAfter = rag.weaponPosition('fiend:0')
    assert.ok(gripAfter.distanceTo(gripBefore) > 0.08, `rolling over mace head did not bowl weapon (delta=${gripAfter.distanceTo(gripBefore)})`)
    rag.release('fiend:0')
  }
})
