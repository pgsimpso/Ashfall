import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Scene, Texture, Vector3 } from 'three'
import { materials } from '../src/art/materials.ts'
import { Duel } from '../src/game/duel.ts'
import { enemies, roadPack } from '../src/game/layout.ts'
import { attacks, knellDelay, tick } from '../src/game/moves.ts'
import { newCase, Parish } from '../src/game/parish.ts'
import { createEnemies } from '../src/view/enemies.ts'
import { createHound } from '../src/view/houndMotion.ts'

// Exercise the actual joints and weapon sockets without loading texture files.
const world = joint => joint.getWorldPosition(new Vector3())

test('the road pack keeps three independent bodies across target changes and deaths', () => {
  const parish = new Parish()
  const update = createEnemies(new Scene(), new Group(), materials(() => new Texture()), { value: 0 }, parish)
  const duel = parish.duel = new Duel(1, 'hound', undefined, roadPack)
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
  a.deathTime = 3
  update(duel, 4, tick, 0)
  const body = actors.get(a).model, head = world(body.head)
  assert.deepEqual([a, b, c].map(foe => actors.get(foe).model.root.visible), [true, true, true])
  assert.ok(head.y > 0 && head.y < .6)
  a.deathTime = 180
  const later = update(duel, 181, tick, 0)
  assert.equal(later.steps[0], 0)
  assert.deepEqual(world(body.head), head)
  assert.equal(duel.targetable(a), false)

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

test('a mixed pursuit keeps each body, weapon, elevation and death tied to its own foe', () => {
  const parish = new Parish()
  const duel = parish.duel
  const update = createEnemies(new Scene(), new Group(), materials(() => new Texture()), { value: 0 }, parish)
  Object.assign(duel.hero, { x: 25, z: -8 })
  const [hound, second, third, east, west, fiend] = duel.foes
  const front = (f, x, z, attack) => Object.assign(f, {
    x, z, yaw: 0, alerted: true, attack, time: attacks[attack].contact,
  })
  front(hound, 25, -11, 'maul')
  front(second, 27, -6, 'tail')
  front(third, 23, -5, 'pounce')
  front(east, 21, -7, 'jab')
  front(west, 28, -9, 'sweep')
  front(fiend, 25, -17, 'slam')
  duel.acquire()
  const cast = [...update(duel, 1, tick, 0).actors]
  assert.equal(new Set(cast).size, 6)
  const targets = new Set()
  for (let i = 0; i < duel.foes.length; i++) {
    const { active, actors } = update(duel, 1, tick, 0)
    assert.equal(active, cast[duel.foes.indexOf(duel.fiend)])
    targets.add(active)
    for (const [j, foe] of duel.foes.entries()) {
      assert.equal(actors[j], cast[j])
      const { root, weapon } = actors[j].model
      assert.deepEqual(root.position.toArray(), [foe.x, 0, foe.z])
      const tip = world(weapon.tip)
      const reach = foe === fiend ? 2.82 : attacks[foe.attack].reach
      assert.ok(Math.abs(Math.hypot(tip.x - foe.x, tip.z - foe.z) - reach) < .26, foe.attack)
    }
    duel.cycleTarget(1)
  }
  assert.equal(targets.size, 6)
  Object.assign(hound, { x: 25, z: 6, attack: null })
  Object.assign(duel.hero, { x: 25, z: 3 })
  for (const f of [fiend, east]) Object.assign(f, { health: 0, deathTime: 1.15 })
  const falling = update(duel, 2, tick, 0)
  assert.equal(falling.actors[0].model.root.position.y, duel.height(hound) - parish.height)
  assert.equal(falling.actors[4].model.root.position.y, -9 - parish.height)
  assert.ok(falling.actors[3].model.pelvis.position.y < .41)
  assert.ok(falling.actors[5].model.pelvis.position.y < 1)
  fiend.deathTime = east.deathTime = 2
  const { actors } = update(duel, 3, tick, 0)
  assert.deepEqual(actors.map(Boolean), [true, true, true, true, true, true])
  for (const i of [3, 5]) {
    const { root } = cast[i].model, foe = duel.foes[i]
    assert.ok(root.visible)
    assert.deepEqual(root.position.toArray(), [foe.x, -9 - parish.height, foe.z])
  }
  fiend.deathTime = east.deathTime = 6
  update(duel, 7, tick, 0)
  Object.assign(duel.hero, { x: -23, z: -32 })
  update(duel, 20, tick, 0)
  assert.ok(!cast[3].model.root.visible && !cast[5].model.root.visible)
  Object.assign(duel.hero, { x: 25, z: -11 })
  update(duel, 40, tick, 0)
  for (const i of [3, 5]) {
    const { root } = cast[i].model, foe = duel.foes[i]
    assert.ok(root.visible)
    assert.deepEqual(root.position.toArray(), [foe.x, 0, foe.z])
  }
  parish.respawn()
  Object.assign(parish.hero, { x: 25, z: -15 })
  const reset = update(parish.duel, 4, tick, 0).actors
  assert.ok(reset[3].model.root.visible && reset[5].model.root.visible)
  assert.equal(reset[5].model.root.position.z, enemies.fiend.z)
})

test('the Sluice lamp sweeps from the bridge to the rail and extinguishes on death or culling', () => {
  const game = new Parish(), scene = new Scene()
  const draw = createEnemies(scene, new Group(), materials(() => new Texture()), { value: 0 }, game)
  const d = game.duel, guard = d.foes.find(f => f.kind === 'watch')
  const light = scene.children.find(x => x.isSpotLight)
  const frame = () => draw(d, d.elapsed, 1 / 60, 0)
  frame()
  assert.equal(light.intensity, 0)
  Object.assign(d.hero, { x: 37.5, z: -8 })
  for (let i = 0; i < 11 * 60; i++) {
    d.step()
    d.step()
    frame()
    if (i === 5 * 60 || i === 10 * 60) {
      const ray = light.target.position.clone().sub(light.position).normalize()
      assert.ok(light.intensity > 0 && light.position.y > 1.6 && ray.y < -.3)
      if (i === 5 * 60) assert.ok(ray.x < -.15 && ray.z > .54)
      else assert.ok(ray.x > .63)
    }
  }
  Object.assign(guard, { health: 0, deathTime: .5 })
  frame()
  assert.equal(light.intensity, 0)
  d.resetWorld()
  frame()
  assert.ok(light.intensity > 0)
  Object.assign(d.hero, { x: 0, z: 35 })
  frame()
  assert.ok(light.intensity === 0 && scene.children.includes(light))
})

test('the Keeper remains visible through the shortcut and culling keeps the light count stable', () => {
  const parish = new Parish()
  const scene = new Scene()
  const update = createEnemies(scene, new Group(), materials(() => new Texture()), { value: 0 }, parish)
  const encounter = new Duel(1, 'bell', undefined, [enemies.bell])
  const keeper = update(encounter, 0, 0, 0).active.model.root
  const lights = () => {
    const result = []
    scene.traverseVisible(node => { if (node.isPointLight) result.push(node) })
    return result
  }
  parish.gates.veil = parish.gates.doors = true
  for (const z of [-4, .95, 1, 7, 18, 22]) {
    Object.assign(parish.hero, { x: 0, z })
    update(parish.duel, 1, tick, 0)
    assert.ok(keeper.visible, 'lost the Keeper on the steps at ' + z)
  }
  const dim = lights()
  assert.equal(dim.length, 2)
  assert.ok(dim.every(light => light.intensity === 0))
  Object.assign(parish.hero, { x: 25, z: -11 })
  update(parish.duel, 2, tick, 0)
  assert.ok(!keeper.visible)
  assert.deepEqual(new Set(lights()), new Set(dim))
  assert.ok(dim.some(light => light.intensity > 0))
})

test('the Keeper stays where he fell during Explore and returns to the altar in a new cycle', () => {
  const game = new Parish({ ...newCase(), sluice: true, rest: 2 })
  const draw = createEnemies(new Scene(), new Group(), materials(() => new Texture()), { value: 0 }, game)
  Object.assign(game.hero, { x: 0, z: -6.9 })
  game.interact()
  game.hero.z = -10.2
  game.step()
  const fight = game.duel, keeper = fight.fiend
  const model = draw(fight, 0, tick, 0).active.model
  Object.assign(keeper, { x: 3, z: -19, yaw: 2.9, health: 1 })
  Object.assign(game.hero, { x: 3, z: -17 })
  game.command('light')
  for (let i = 0; i < 120; i++) game.step()
  assert.equal(fight.result, 'win')
  draw(fight, 3, tick, 2.41)
  const head = world(model.head)
  assert.ok(head.y > 0 && head.y < .8)
  game.leaveBattle()
  const { actors } = draw(game.duel, 4, tick, 0)
  assert.ok(model.root.visible)
  assert.ok(!actors.some(actor => actor?.model === model))
  assert.ok(world(model.head).distanceTo(head) < 1e-5)
  game.respawn()
  draw(game.duel, 5, tick, 0)
  assert.ok(world(model.head).distanceTo(head) < 1e-5)
  assert.ok(game.newGamePlus())
  Object.assign(game.hero, { x: 0, z: -6.9 })
  draw(game.duel, 6, tick, 0)
  assert.deepEqual(model.root.position.toArray(), [enemies.bell.x, 0, enemies.bell.z])
  assert.ok(world(model.head).y > 2)
})

test('legacy victories with no saved positions leave the original spawns empty', () => {
  const game = new Parish({ ...newCase(), sluice: true, fiend: true, bell: true, rest: 2 })
  const draw = createEnemies(new Scene(), new Group(), materials(() => new Texture()), { value: 0 }, game)
  const keeper = draw(new Duel(1, 'bell'), 0, tick, 0).active.model.root
  draw(game.duel, 1, tick, 0)
  assert.equal(keeper.visible, false)
  Object.assign(game.hero, { x: 25, z: -40 })
  const { actors } = draw(game.duel, 2, tick, 0)
  assert.equal(actors[game.duel.foes.findIndex(f => f.id === 'fiend')], undefined)
})

test('practice still renders just the Ash Fiend with no world offset', () => {
  const update = createEnemies(new Scene(), new Group(), materials(() => new Texture()), { value: 0 })
  const duel = new Duel()
  const { active, actors } = update(duel, 1, tick, 0)
  assert.equal(actors.length, 1)
  assert.equal(active, actors[0])
  assert.deepEqual(active.model.root.position.toArray(), [duel.fiend.x, 0, duel.fiend.z])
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
    Object.assign(duel.hero, { x: spawn.x, z: spawn.z + 2 })
    Object.assign(duel.fiend, { x: spawn.x, z: spawn.z, yaw: 0, vz: -speed })
    const contacts = new Set()
    let planted, boot
    for (let i = 0; i < 320; i++) {
      duel.fiend.z -= tick * speed
      const { active, steps: [step] } = update(duel, i * tick, tick, 0)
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
