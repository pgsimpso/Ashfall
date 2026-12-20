import assert from 'node:assert/strict'
import test from 'node:test'
import { Duel, still } from '../src/game/duel.ts'
import { enemies } from '../src/game/layout.ts'
import { distance } from '../src/game/math.ts'
import { attacks, tick } from '../src/game/moves.ts'

function advance(d, seconds, input = still) {
  for (let i = 0; i < Math.round(seconds / tick); i++) d.step(input)
}

test('closed doors stop targeting, pursuit, axe swings, enemy hits and shockwaves', () => {
  const gates = { doors: false, sluice: false, veil: false, lift: -9 }
  const d = Duel.world(gates)
  const guard = d.foes.find(f => f.kind === 'watch')
  Object.assign(d.hero, { x: 0, z: 1, yaw: 0 })
  Object.assign(guard, { x: 0, z: -1, yaw: Math.PI, alerted: true, memory: 5, attack: 'jab', time: .55 })
  assert.equal(d.acquire(), false)
  d.waves.push({ x: 0, z: -1, radius: 2, hit: false, foe: guard })
  d.command('light')
  advance(d, 1.5)
  assert.equal(d.hero.health, 100)
  assert.equal(guard.health, guard.maxHealth)
  assert.ok(d.hero.z >= .58 && guard.z <= -.58)
  gates.doors = true
  assert.equal(d.acquire(), true)
  assert.equal(d.fiend, guard)
  d.command('light')
  advance(d, .3)
  assert.ok(guard.health < guard.maxHealth)
  assert.equal(d.events.find(e => e.kind === 'strike').foe, guard)
})

test('the optional Fiend stays dangerous across the bridge and dies without stopping play', () => {
  const gates = { doors: false, sluice: false, veil: false, lift: -9 }
  const d = Duel.world(gates)
  const fiend = d.foes.find(f => f.kind === 'fiend')
  // Walk into its sightline at the mouth of the cistern, then retreat across the bridge.
  Object.assign(d.hero, { x: 25, z: -37, yaw: Math.PI })
  d.viewYaw = Math.PI
  advance(d, 3.05, { ...still, forward: 1 })
  assert.ok(d.hero.z > -31)
  assert.equal(d.kind, 'fiend')
  assert.equal(d.locked, false)
  for (let i = 0; i < 10 / tick && !d.events.some(e => e.kind === 'warning'); i++) d.step()
  assert.ok(fiend.z > -33)
  assert.ok(d.events.some(e => e.kind === 'warning' && e.foe === fiend))
  assert.ok(d.acquire())
  Object.assign(fiend, { health: 5, stun: 1 })
  d.command('burst')
  advance(d, .75)
  assert.equal(fiend.health, 0)
  assert.equal(d.result, null)
  assert.equal(d.kind, 'roam')
  assert.equal(d.locked, false)
  assert.equal(d.events.find(e => e.kind === 'down').foe, fiend)
  assert.ok(fiend.deathTime > 0)
})

test('a foe cannot see or attack the lift from the opposite landing', () => {
  const gates = { doors: false, sluice: true, veil: false, lift: -9 }
  const d = Duel.world(gates)
  const choir = d.foes.find(f => f.kind === 'choir')
  Object.assign(choir, { x: -2.5, z: -42, yaw: Math.PI / 2, attack: 'hook', time: 1.1 })
  Object.assign(d.hero, { x: -1, z: -42, yaw: -Math.PI / 2 })
  assert.equal(d.targetable(choir), false)
  d.command('burst')
  advance(d, .4)
  assert.equal(d.hero.health, 100)
  assert.equal(choir.health, choir.maxHealth)
  gates.lift = 0
  assert.equal(d.targetable(choir), true)
})

test('the three patrols have distinct openings, and only the choir guard chains a return', () => {
  for (const [id, pattern] of Object.entries({
    road: ['pounce', 'maul', 'tail'],
    east: ['harpoon', 'jab', 'sweep', 'harpoon'],
    west: ['hook', 'return', 'jab', 'sweep'],
  })) {
    const d = new Duel(1, enemies[id].kind)
    advance(d, 20)
    assert.equal(d.result, 'lose')
    for (const cue of ['warning', 'impact']) {
      const attacks = d.events.filter(e => e.kind === cue).map(e => e.attack)
      assert.deepEqual(attacks.slice(0, pattern.length), pattern, id)
    }
  }
})

test('a committed pounce covers its full distance but can be sidestepped', () => {
  const d = new Duel(1, 'hound')
  d.fiend.cooldown = 0
  Object.assign(d.fiend, { x: 0, z: -5.8, yaw: Math.PI })
  Object.assign(d.hero, { x: 0, z: 0, yaw: 0 })
  advance(d, 0.39)
  assert.equal(d.fiend.attack, 'pounce')
  assert.equal(d.fiend.z, -5.8)
  advance(d, 0.5, { ...still, right: 1, sprint: true })
  assert.ok(d.events.some(e => e.kind === 'impact'))
  assert.ok(Math.abs(d.fiend.z + 5.8 - 3.82) < 0.01)
  assert.equal(d.hero.health, 100)
  assert.equal(d.stats.dodges, 0)
})

test('a heavy hit through half health staggers a hound without triggering rage', () => {
  const d = new Duel(1, enemies.road.kind)
  Object.assign(d.hero, { x: d.fiend.x, z: d.fiend.z + 2 })
  d.command('heavy')
  advance(d, 0.55)
  assert.ok(d.fiend.health > 0 && d.fiend.health < d.fiend.maxHealth / 2)
  assert.equal(d.fiend.phase, 1)
  assert.equal(d.fiend.attack, null)
  assert.ok(d.fiend.stun > 0)
})

test('the Keeper lashes at the flail tip and echoes the second-phase knell after 1.07 seconds', () => {
  const d = new Duel(1, 'bell')
  const impacts = []
  for (let i = 0; i < 10 / tick; i++) {
    d.step()
    for (const e of d.events.splice(0)) {
      if (e.kind !== 'impact') continue
      if (e.attack === 'lash') {
        assert.ok(Math.abs(distance(e.at, d.fiend) - attacks.lash.reach) < 1e-6)
        d.fiend.phase = 2
      }
      if (e.attack === 'knell') impacts.push(d.fiend.time)
    }
  }
  assert.equal(impacts.length, 2)
  assert.ok(Math.abs(impacts[1] - impacts[0] - 1.07) < tick)
})
