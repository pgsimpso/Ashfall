import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene, Texture, Vector3 } from 'three'
import { fiend } from '../src/art/fiend.ts'
import { hound } from '../src/art/hound.ts'
import { keeper } from '../src/art/keeper.ts'
import { materials } from '../src/art/materials.ts'
import { watch } from '../src/art/watch.ts'
import { Duel, still } from '../src/game/duel.ts'
import { tick } from '../src/game/moves.ts'
import { Parish } from '../src/game/parish.ts'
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
