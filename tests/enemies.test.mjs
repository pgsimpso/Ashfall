import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Scene, Texture, Vector3 } from 'three'
import { materials } from '../src/art/materials.ts'
import { Duel } from '../src/game/duel.ts'
import { enemies, roadPack } from '../src/game/layout.ts'
import { attacks, knellDelay, tick } from '../src/game/moves.ts'
import { Parish } from '../src/game/parish.ts'
import { createEnemies } from '../src/view/enemies.ts'
import { createHound } from '../src/view/houndMotion.ts'

// Exercise the actual joints and weapon sockets without loading texture files.
const world = joint => joint.getWorldPosition(new Vector3())

test('the road pack keeps three independent bodies across target changes and deaths', () => {
  const parish = new Parish()
  const update = createEnemies(new Scene(), new Group(), materials(() => new Texture()), { value: 0 }, parish)
  const duel = parish.duel = new Duel(1, 'hound', undefined, roadPack)
  parish.enemy = 'road'
  Object.assign(duel.hero, { x: 14, z: 18.5 })
  const actors = new Map()
  for (let i = 0; i < roadPack.length; i++) {
    const { active } = update(duel, 0, 0, 0)
    const { x, z } = duel.fiend
    assert.deepEqual(active.model.root.position.toArray(), [x, 0, z])
    actors.set(duel.fiend, active)
    duel.cycleTarget(1)
  }
  assert.equal(new Set(actors.values()).size, 3)

  const [a, b, c] = duel.foes
  Object.assign(a, { attack: 'pounce', time: attacks.pounce.contact - .24 })
  Object.assign(b, { attack: 'tail', time: attacks.tail.contact, yaw: 0 })
  c.z += 1
  update(duel, .5, tick, 0)
  assert.ok(world(actors.get(a).model.left.end).y > 1)
  assert.ok(world(actors.get(b).model.weapon.tip).z < b.z - 2.6)
  assert.equal(actors.get(c).model.root.position.z, c.z)
  assert.ok(Math.abs(world(actors.get(c).model.left.end).y - .105) < .001)

  duel.cycleTarget(1)
  Object.assign(a, { health: 0, deathTime: .6 })
  assert.equal(update(duel, 1, tick, 0).active, actors.get(duel.fiend))
  assert.ok(world(actors.get(a).model.pelvis).y < .55)
  a.deathTime = 1.7
  update(duel, 2, tick, 0)
  assert.deepEqual([a, b, c].map(foe => actors.get(foe).model.root.visible), [false, true, true])

  const solo = parish.duel = new Duel(1, 'hound')
  Object.assign(solo.hero, { x: 14, z: 18.5 })
  update(solo, 3, tick, 0)
  assert.deepEqual([a, b, c].map(foe => actors.get(foe).model.root.visible), [true, false, false])
  parish.respawn()
  update(parish.duel, 4, tick, 0)
  for (const [foe, actor] of actors) {
    const { x, z } = roadPack[duel.foes.indexOf(foe)]
    assert.ok(actor.model.root.visible)
    assert.deepEqual(actor.model.root.position.toArray(), [x, 0, z])
  }
})

test('flanking hounds plant opposite paws while moving sideways', () => {
  const { model, update } = createHound(new Scene(), materials(() => new Texture()), { value: 0 })
  const paws = [model.left, model.right, ...model.legs].map(limb => limb.end)
  for (const flank of [-1.09, 1.09]) {
    const duel = new Duel(1, 'hound')
    const f = duel.fiend
    f.vx = 3.35 * Math.sin(f.yaw + flank)
    f.vz = -3.35 * Math.cos(f.yaw + flank)
    const planted = new Map()
    for (let i = 0; i < 200; i++) {
      f.x += tick * f.vx
      f.z += tick * f.vz
      update(duel, i * tick, tick, 0)
      if (i < 75) continue
      for (const paw of paws) {
        const p = world(paw)
        if (p.y > .106) planted.delete(paw)
        else if (!planted.has(paw)) planted.set(paw, p)
        else assert.ok(p.distanceTo(planted.get(paw)) < .003)
      }
      assert.ok(planted.size >= 2)
    }
  }
})

test('the watchmen and bosses keep a boot planted during each walking step', () => {
  const parish = new Parish()
  const update = createEnemies(new Scene(), new Group(), materials(() => new Texture()), { value: 0 }, parish)
  for (const [id, speed] of [['east', 2.65], ['west', 2.65], ['fiend', 1.78], ['fiend', 2.55], ['bell', 2.55]]) {
    const spawn = enemies[id]
    const duel = parish.duel = new Duel(1, spawn.kind)
    parish.enemy = id
    Object.assign(duel.hero, { x: spawn.x, z: spawn.z + 2 })
    Object.assign(duel.fiend, { x: spawn.x, z: spawn.z, yaw: 0, vz: -speed })
    const contacts = new Set()
    let planted, boot
    for (let i = 0; i < 320; i++) {
      duel.fiend.z -= tick * speed
      const { active, step } = update(duel, i * tick, tick, 0)
      if (i < 100) continue
      if (step) {
        contacts.add(step)
        boot = active.model.legs[step > 0 ? 1 : 0].end
        planted = world(boot)
      }
      if (boot && world(boot).y - planted.y > .002) boot = undefined
      if (boot) assert.ok(world(boot).distanceTo(planted) < .015, id + ' foot slipped')
    }
    assert.equal(contacts.size, 2)
  }
})

test('the parish keeps independent actors and their weapons reach the simulated hit zones', () => {
  const parish = new Parish()
  const update = createEnemies(new Scene(), new Group(), materials(() => new Texture()), { value: 0 }, parish)
  const actors = new Set()
  const moves = {
    road: ['pounce', 'maul', 'tail'], east: ['jab', 'sweep'], west: ['sweep', 'return'],
    fiend: [], bell: ['lash', 'reap'],
  }
  for (const [id, attacksHere] of Object.entries(moves)) {
    const spawn = enemies[id]
    const duel = parish.duel = new Duel(1, spawn.kind)
    parish.enemy = id
    Object.assign(duel.hero, { x: spawn.x, z: spawn.z + 2 })
    Object.assign(duel.fiend, { x: spawn.x, z: spawn.z, yaw: 0 })
    const { active } = update(duel, 0, tick, 0)
    actors.add(active.model.root)
    const target = world(active.target)
    assert.ok(target.y > .7 && target.y < 3.7, id + ' lock marker')
    for (const attack of attacksHere) {
      const { reach, contact } = attacks[attack]
      Object.assign(duel.fiend, { attack, time: contact })
      update(duel, contact, tick, 0)
      const tip = world(active.model.weapon.tip)
      const range = Math.hypot(tip.x - spawn.x, tip.z - spawn.z)
      assert.ok(Math.abs(range - reach) < (id === 'road' ? .26 : .06), attack + ' range ' + range)
      assert.ok(tip.y > 0 && tip.y < 1.7, attack + ' height ' + tip.y)
    }
    if (id === 'bell') {
      Object.assign(duel.fiend, { attack: 'knell', phase: 2 })
      const toll = delay => {
        duel.fiend.time = attacks.knell.contact + delay
        update(duel, duel.fiend.time, tick, 0)
        return world(active.model.weapon.tip).y
      }
      assert.ok(toll(0) < .4 && toll(.75) > 2 && toll(knellDelay) < .4)
    }
  }
  assert.equal(actors.size, 5)
})
