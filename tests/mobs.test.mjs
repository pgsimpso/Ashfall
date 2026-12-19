import assert from 'node:assert/strict'
import test from 'node:test'
import { Duel, still } from '../src/game/duel.ts'
import { enemies } from '../src/game/layout.ts'
import { distance } from '../src/game/math.ts'
import { attacks, tick } from '../src/game/moves.ts'

function advance(d, seconds, input = still) {
  for (let i = 0; i < Math.round(seconds / tick); i++) d.step(input)
}

test('the three patrols have distinct openings, and only the choir guard chains a return', () => {
  for (const [id, pattern] of Object.entries({
    road: ['pounce', 'maul', 'tail'],
    east: ['jab', 'sweep', 'jab', 'jab'],
    west: ['sweep', 'jab', 'sweep', 'return'],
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

test('a heavy hit through half health staggers every patrol without triggering rage', () => {
  for (const { kind } of [enemies.road, enemies.east, enemies.west]) {
    const d = new Duel(1, kind)
    Object.assign(d.hero, { x: d.fiend.x, z: d.fiend.z + 2 })
    d.command('heavy')
    advance(d, 0.55)
    assert.ok(d.fiend.health > 0 && d.fiend.health < d.fiend.maxHealth / 2)
    assert.equal(d.fiend.phase, 1)
    assert.equal(d.fiend.attack, null)
    assert.ok(d.fiend.stun > 0)
  }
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
