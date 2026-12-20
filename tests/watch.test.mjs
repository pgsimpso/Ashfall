import assert from 'node:assert/strict'
import test from 'node:test'
import { Duel, still } from '../src/game/duel.ts'
import { actions, attacks, tick } from '../src/game/moves.ts'

function duel(kind, gap) {
  const d = new Duel(1, kind)
  Object.assign(d.hero, { x: 0, z: 0, yaw: 0 })
  Object.assign(d.fiend, { x: 0, z: -gap, yaw: Math.PI, cooldown: 0 })
  return d
}

function until(d, condition, move = still) {
  for (let i = 0; i < 4 / tick; i++) {
    d.step(move)
    if (condition()) return
  }
  assert.fail('Timed out at ' + d.elapsed + ' during ' + d.fiend.attack)
}

test('sidestepping the diver after he commits opens a heavy counter', () => {
  const d = duel('watch', 5.7)
  const f = d.fiend
  until(d, () => f.z > -5.7)
  assert.equal(f.attack, 'harpoon')
  until(d, () => f.time >= attacks.harpoon.contact, { ...still, right: 1 })
  assert.ok(Math.abs(f.x) < .01)
  assert.ok(Math.abs(f.z + 5.7 - attacks.harpoon.step) < .01)
  assert.equal(d.hero.health, 100)
  d.command('heavy')
  until(d, () => d.stats.hits === 1)
  assert.equal(f.maxHealth - f.health, Math.round(actions.heavy.damage * 1.2))
})

test('pressing the diver denies his charge and the cantor circles after a cut', () => {
  const d = duel('watch', 2)
  d.step()
  assert.equal(d.fiend.attack, 'sweep')
  const choir = duel('choir', 2)
  const f = choir.fiend
  until(choir, () => f.attack === 'return')
  until(choir, () => !f.attack)
  const x = f.x
  until(choir, () => !!f.attack)
  assert.ok(Math.abs(f.x - x) > .48)
  assert.equal(f.attack, 'jab')
})

test('guards take two committed blows to break and stay out of boss phases', () => {
  for (const kind of ['watch', 'choir']) {
    const d = duel(kind, 2)
    const f = d.fiend
    f.cooldown = 2
    d.command('heavy')
    until(d, () => d.stats.hits === 1 && !d.hero.action)
    assert.equal(f.stun, 0)
    d.command('heavy')
    until(d, () => d.stats.hits === 2)
    assert.ok(f.health > 0 && f.health < f.maxHealth / 2)
    assert.ok(f.stun > 0)
    assert.equal(f.phase, 1)
    assert.equal(f.attack, null)
  }
})

test('two lantern bursts cannot cancel a launched harpoon', () => {
  const d = duel('watch', 5.7)
  d.command('burst')
  until(d, () => d.fiend.time > .59)
  assert.equal(d.stats.hits, 1)
  d.command('burst')
  until(d, () => d.stats.damageTaken > 0)
  assert.equal(d.stats.hits, 2)
  assert.equal(d.fiend.health, d.fiend.maxHealth - actions.burst.damage * 2)
  assert.equal(d.fiend.stun, 0)
  assert.equal(d.stats.damageTaken, attacks.harpoon.damage)
})

test('a free polearm blocks frontal lantern damage but leaves the back exposed', () => {
  for (const kind of ['watch', 'choir']) {
    for (const frontal of [true, false]) {
      const d = duel(kind, 3)
      const f = d.fiend
      f.cooldown = 1
      f.yaw = frontal ? Math.PI : 0
      d.command('burst')
      until(d, () => d.stats.hits === 1)
      assert.equal(f.maxHealth - f.health, Math.round(actions.burst.damage * (frontal ? .4 : 1)))
      assert.equal(f.poise === 0, frontal)
    }
  }
})
