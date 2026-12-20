import assert from 'node:assert/strict'
import test from 'node:test'
import { Duel, still } from '../src/game/duel.ts'
import { bearing, distance } from '../src/game/math.ts'
import { actions, burstSplashReach, lockRange, tick } from '../src/game/moves.ts'
import { newCase, Parish } from '../src/game/parish.ts'

function advance(game, seconds, move = still) {
  for (let i = 0; i < Math.round(seconds / tick); i++) game.step(move)
}

function cast(game, target) {
  const d = game.duel, hp = target.health, focus = d.hero.focus
  assert.ok(!target.alerted && d.targetable(target))
  game.command('burst')
  advance(game, actions.burst.contact - tick)
  assert.equal(target.health, hp)
  assert.ok(!target.alerted)
  advance(game, 2 * tick)
  assert.equal(hp - target.health, Math.round(actions.burst.damage * d.burstPower))
  assert.ok(target.alerted)
  assert.equal(d.hero.focus, focus - 1)
  const beam = d.events.find(e => e.kind === 'burst')
  assert.equal(beam.foe, target)
  assert.deepEqual(beam.at, d.events.find(e => e.kind === 'strike' && e.foe === target).at)
  assert.equal(d.stats.hits, 1)
}

test('from Engine 7 a distant burst pulls the lead hound alone, with or without lock', () => {
  for (const lock of [false, true]) {
    const game = new Parish(), [lead, ...others] = game.duel.foes
    advance(game, 93 / 30, { ...still, forward: 1, sprint: true })
    advance(game, 46 / 30, { ...still, right: 1, sprint: true })
    const start = distance(game.hero, lead)
    assert.ok(start > burstSplashReach && start < lockRange)
    if (lock) game.acquire()
    assert.equal(game.duel.locked, lock)
    cast(game, lead)
    assert.ok(lead.stun > 0)
    advance(game, 3)
    assert.ok(lead.alerted && distance(game.hero, lead) < start - 2)
    assert.ok(others.every(f => !f.alerted && f.health === f.maxHealth))
  }
})

test('free aim and target cycling both pick the intended hound among three distant targets', () => {
  for (const lock of [false, true]) {
    const game = new Parish(), d = game.duel, [lead, right, left] = d.foes
    Object.assign(d.hero, { x: 12, z: 18.5 })
    if (lock) {
      game.acquire()
      assert.equal(d.fiend, lead)
      d.cycleTarget(1)
      assert.equal(d.fiend, right)
    } else d.hero.yaw = bearing(d.hero, right)
    cast(game, right)
    for (const other of [lead, left]) assert.ok(!other.alerted && other.health === other.maxHealth)
  }
})

test('a patrol moving past the lock boundary during wind-up still takes damage and gives chase', () => {
  for (const lock of [false, true]) {
    const game = new Parish(), d = game.duel, watch = d.foes.find(f => f.id === 'east')
    advance(game, 3)
    Object.assign(d.hero, { x: watch.x, z: watch.z - lockRange + .02, yaw: Math.PI })
    if (lock) game.acquire()
    cast(game, watch)
    assert.ok(distance(d.hero, watch) > lockRange)
    assert.equal(d.locked, lock)
    assert.ok(d.targetable(watch))
    advance(game, 2)
    assert.ok(watch.alerted && distance(d.hero, watch) < lockRange - 1)
  }
})

test('a long-range Bell wire hit keeps the Fiend visible through knockback in New Game Plus', () => {
  const game = new Parish({ ...newCase(2), rest: 1, clues: 4 })
  const d = game.duel, fiend = d.foes.find(f => f.kind === 'fiend')
  Object.assign(d.hero, { x: fiend.x, z: fiend.z + lockRange, yaw: 0 })
  game.acquire()
  assert.equal(d.burstPower, 1.35)
  cast(game, fiend)
  advance(game, .6)
  assert.ok(distance(d.hero, fiend) > lockRange)
  assert.ok(d.locked && d.fiend === fiend && d.targetable(fiend))
  advance(game, 3)
  assert.ok(distance(d.hero, fiend) < lockRange - 1)
})

test('a free shot at the very edge of the beam keeps the hound visible during its stagger', () => {
  const game = new Parish(), d = game.duel, lead = d.foes[0]
  Object.assign(d.hero, { x: lead.x - actions.burst.reach + .05, z: lead.z, yaw: Math.PI / 2 })
  assert.equal(d.acquire(), false)
  game.command('burst')
  advance(game, .75)
  assert.ok(lead.alerted && lead.stun > 0 && d.targetable(lead))
  assert.ok(d.acquire() && d.fiend === lead)
})

test('a miss beyond beam range or through a closing door does no damage and draws no pursuit', () => {
  for (const door of [false, true]) {
    const gates = { doors: door, sluice: false, veil: false, lift: -9 }
    const d = Duel.world(gates)
    const foe = d.foes.find(f => f.kind === (door ? 'watch' : 'fiend'))
    if (door) Object.assign(foe, { x: 0, z: -5 })
    Object.assign(d.hero, { x: foe.x, z: foe.z + (door ? 10 : actions.burst.reach + 1), yaw: 0 })
    assert.equal(d.acquire(), door)
    d.command('burst')
    advance(d, .1)
    gates.doors = false
    advance(d, .5)
    assert.ok(d.events.some(e => e.kind === 'miss'))
    assert.equal(d.events.find(e => e.kind === 'burst').foe, undefined)
    assert.equal(d.stats.hits, 0)
    assert.ok(!foe.alerted && foe.health === foe.maxHealth)
  }
})
