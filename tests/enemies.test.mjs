import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Scene, Texture, Vector3 } from 'three'
import { materials } from '../src/art/materials.ts'
import { Duel } from '../src/game/duel.ts'
import { enemies } from '../src/game/layout.ts'
import { attacks, knellDelay, tick } from '../src/game/moves.ts'
import { Parish } from '../src/game/parish.ts'
import { createEnemies } from '../src/view/enemies.ts'

// Exercise the actual joints and weapon sockets without loading texture files.
const world = joint => joint.getWorldPosition(new Vector3())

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
