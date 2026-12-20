import assert from 'node:assert/strict'
import test from 'node:test'
import { Parish } from '../src/game/parish.ts'
import { still } from '../src/game/duel.ts'
import { floorAt } from '../src/game/layout.ts'
import { distance } from '../src/game/math.ts'
import { tick } from '../src/game/moves.ts'

function road() {
  const game = new Parish()
  Object.assign(game.hero, { x: 14, z: 18.5, yaw: Math.PI / 2 })
  game.step(still)
  assert.equal(game.enemy, null)
  assert.equal(game.duel.locked, false)
  assert.equal(game.duel.kind, 'hound')
  assert.deepEqual(game.duel.foes.map(f => f.id), ['road', 'road', 'road', 'east', 'west', 'fiend'])
  return game
}

test('the pack flanks and staggers contact times while all three hounds attack', () => {
  const game = road(), d = game.duel
  const hits = []
  for (let i = 0; i < 6 / tick; i++) {
    game.step(still)
    for (const event of d.events.splice(0)) if (event.kind === 'impact') hits.push(d.elapsed)
    const bodies = [d.hero, ...d.foes.slice(0, 3)]
    for (const [j, body] of bodies.entries()) {
      assert.equal(floorAt(body, game.gates), -3)
      for (const other of bodies.slice(j + 1)) assert.ok(distance(body, other) > 1.8)
    }
  }
  const hounds = d.foes.slice(0, 3)
  assert.ok(hounds.every(f => f.sequence > 0))
  assert.ok(hounds.some(f => f.z < d.hero.z - 1) && hounds.some(f => f.z > d.hero.z + 1))
  assert.ok(hits.length >= 5 && d.hero.health < 70)
  for (let i = 1; i < hits.length; i++) assert.ok(hits[i] - hits[i - 1] >= .7)
})

test('target cycling follows bearings, skips fallen hounds and stays on a living target', () => {
  const d = road().duel
  const [front, right, left] = d.foes
  assert.ok(d.acquire())
  d.cycleTarget(1)
  assert.equal(d.fiend, right)
  d.cycleTarget(-1)
  assert.equal(d.fiend, front)
  // Put every hound inside the lantern cone for both shots.
  Object.assign(front, { x: 17 })
  Object.assign(right, { x: 19, z: 21.5 })
  Object.assign(left, { x: 20, z: 15.25 })
  for (let i = 0; i < 2; i++) {
    d.command('burst')
    for (let j = 0; j < .75 / tick; j++) d.step()
    if (!i) assert.ok(d.foes.slice(0, 3).every(f => f.stun > 0))
  }
  assert.equal(d.result, null)
  assert.equal(front.health, 0)
  assert.ok(front.deathTime > 0 && right.health > 0 && left.health > 0)
  assert.equal(d.events.filter(e => e.kind === 'down').length, 1)
  assert.equal(d.fiend, right)
  d.cycleTarget(-1)
  assert.equal(d.fiend, left)
})

test('one axe swing can fell two hounds in its arc without hitting the one behind', () => {
  const game = road(), d = game.duel
  const hounds = d.foes.slice(0, 3)
  for (const [i, f] of hounds.entries()) {
    Object.assign(f, { x: [15.3, 15.3, 12][i], z: [17, 20, 18.5][i], health: 20, stun: 1 })
  }
  game.command('light')
  for (let i = 0; i < .5 / tick; i++) game.step(still)
  assert.deepEqual(hounds.map(f => f.health), [0, 0, 20])
  assert.equal(game.defeated.has('road'), false)
  assert.equal(d.fiend, d.foes[2])
  assert.ok(d.acquire())
  game.command('heavy')
  for (let i = 0; i < .5 / tick; i++) game.step(still)
  assert.ok(game.defeated.has('road'))
  assert.deepEqual(d.events.filter(e => e.kind === 'down').map(e => e.foe), hounds)
  assert.equal(game.duel, d)
  assert.equal(d.result, null)
  assert.equal(d.kind, 'roam')
  assert.equal(d.locked, false)
  assert.equal(d.hero.action, 'heavy')
})

test('rolling out of a corner pushes the pack apart without crossing the rails', () => {
  const game = road(), d = game.duel
  // North-east corner of the spillway, with a rail on both sides.
  Object.assign(d.hero, { x: 30, z: 13 })
  const hounds = d.foes.slice(0, 3)
  for (const [i, f] of hounds.entries()) Object.assign(f, { x: i === 1 ? 30 : 27.8, z: i === 0 ? 13 : 15.2 })
  d.viewYaw = -Math.PI * .75
  game.command('roll')
  for (let i = 0; i < .4 / tick; i++) game.step({ ...still, forward: 1 })
  assert.ok(d.hero.x < 28.2 && d.hero.z > 14.8)
  for (const f of hounds) {
    assert.ok(f.x <= 30 && f.z >= 13)
    assert.ok(distance(f, d.hero) > 1.8)
  }
})

test('an unlocked swing steps toward the target even with a closer pursuer behind', () => {
  const game = new Parish(), d = game.duel
  const guard = d.foes.find(f => f.id === 'east')
  const fiend = d.foes.find(f => f.id === 'fiend')
  Object.assign(game.hero, { x: 25, z: -42, yaw: 0 })
  Object.assign(guard, { x: 25, z: -40.9, stun: 1 })
  Object.assign(fiend, { x: 25, z: -44.65, stun: 1 })
  game.command('light')
  for (let i = 0; i < .3 / tick; i++) game.step(still)
  assert.equal(d.locked, false)
  assert.ok(game.hero.z < -42.69)
  assert.equal(guard.health, guard.maxHealth)
  assert.ok(fiend.health < fiend.maxHealth)
})
