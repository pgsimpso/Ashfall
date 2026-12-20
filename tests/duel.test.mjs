import assert from 'node:assert/strict'
import test from 'node:test'
import { Duel, still } from '../src/game/duel.ts'
import { actions, arena, attacks, tick } from '../src/game/moves.ts'
import { distance, randomSource } from '../src/game/math.ts'

function advance(duel, time, input = still) {
  for (let i = 0; i < Math.round(time / tick); i++) duel.step(input)
}

function nearby() {
  const d = new Duel()
  d.hero.x = d.fiend.x = 0
  d.hero.z = 0
  d.fiend.z = -2
  d.hero.yaw = 0
  d.fiend.yaw = Math.PI
  return d
}

test('an idle player loses and simulation stops exactly at the lethal hit', () => {
  const d = new Duel()
  advance(d, 30)
  assert.equal(d.result, 'lose')
  assert.equal(d.hero.health, 0)
  assert.equal(d.stats.damageTaken, 100)
  assert.equal(d.events.filter(e => e.kind === 'lose').length, 1)
  const end = d.elapsed
  d.command('heal')
  advance(d, 2)
  assert.equal(d.elapsed, end)
  assert.equal(d.hero.health, 0)
})

test('an unlocked strike cannot hit an opponent behind the investigator', () => {
  const d = nearby()
  d.locked = false
  d.hero.yaw = Math.PI
  d.fiend.cooldown = 10
  for (const attack of ['light', 'burst']) {
    d.command(attack)
    advance(d, 1)
  }
  assert.equal(d.stats.hits, 0)
  d.locked = true
  d.command('heavy')
  advance(d, 1)
  assert.equal(d.stats.hits, 1)
})

test('walking into a stationary fiend keeps both fighters planted at contact', () => {
  const d = nearby()
  d.fiend.cooldown = 10
  advance(d, 1, { ...still, forward: 1 })
  assert.equal(d.fiend.z, -2)
  assert.ok(Math.abs(distance(d.hero, d.fiend) - 1.17) < 1e-6)
  assert.equal(d.hero.vz, 0)

  d.hero.z = arena.z
  d.fiend.z = arena.z - 1
  d.step()
  assert.equal(d.hero.z, arena.z)
  assert.ok(distance(d.hero, d.fiend) > 1.1699)
})

test('a miss costs stamina, cannot hurt the enemy, and regenerates after recovery', () => {
  const d = new Duel()
  d.command('heavy')
  advance(d, 0.7)
  assert.equal(d.fiend.health, d.fiend.maxHealth)
  assert.equal(d.hero.stamina, 100 - actions.heavy.cost)
  assert.ok(d.events.some(e => e.kind === 'miss'))
  advance(d, 1.62)
  assert.equal(d.hero.stamina, 100)
})

test('late follow-ups buffer into a single three-part axe combo', () => {
  const d = nearby()
  d.fiend.cooldown = 10
  for (const { duration } of [actions.light, actions.return, actions.cleave]) {
    d.command('light')
    advance(d, duration + .04)
  }
  assert.deepEqual(d.events.filter(e => e.kind === 'strike').map(e => e.action), ['light', 'return', 'cleave'])
  assert.equal(d.fiend.health, d.fiend.maxHealth - 29 - 34 - 45)
  assert.equal(d.hero.stamina, 46)
})

test('a timed roll evades a hit in place at the boundary and refunds resources', () => {
  const d = nearby()
  d.hero.z = arena.z
  d.fiend.z = arena.z - 2
  d.hero.focus = 0
  advance(d, 1.36)
  d.command('roll')
  advance(d, 0.36)
  assert.equal(d.hero.health, 100)
  assert.equal(d.hero.focus, 0.4)
  assert.equal(d.hero.stamina, 89)
  assert.equal(d.stats.dodges, 1)
  assert.equal(d.hero.z, arena.z)
})

test('a sidestep gets outside a committed downward strike', () => {
  const d = nearby()
  advance(d, 1.26)
  advance(d, 0.52, { ...still, right: 1, sprint: true })
  assert.ok(d.events.some(e => e.kind === 'impact'))
  assert.equal(d.stats.dodges, 0)
  assert.equal(d.hero.health, 100)
})

test('a flask heals only at contact, and is kept if interrupted', () => {
  const d = nearby()
  d.hero.health = 40
  d.command('heal')
  advance(d, actions.heal.contact - 0.05)
  assert.equal(d.hero.health, 40)
  advance(d, 0.57)
  assert.equal(d.hero.health, 85)
  d.command('heal')
  advance(d, 1)
  assert.equal(d.hero.flasks, 2)
  assert.equal(d.hero.health, 54)
})

test('lantern interrupts a wind-up, and cannot be fired without a charge', () => {
  const d = nearby()
  d.hero.focus = 1
  advance(d, 1.1)
  assert.equal(d.fiend.attack, 'slam')
  d.command('burst')
  advance(d, 1)
  assert.equal(d.hero.health, 100)
  assert.equal(d.fiend.attack, null)
  assert.ok(d.fiend.stun > 0)
  d.command('burst')
  d.step()
  assert.equal(d.events.at(-1).reason, 'focus')
  assert.equal(d.stats.bursts, 1)
})

test('five light hits and a heavy restore exactly one usable lantern charge', () => {
  const d = nearby()
  d.hero.focus = 1
  d.fiend.cooldown = 20
  for (const command of ['light', 'light', 'light', 'light', 'light', 'heavy']) {
    d.command(command)
    advance(d, 1.5)
  }
  assert.equal(d.stats.hits, 6)
  assert.equal(d.hero.focus, 2)
  for (let i = 0; i < 2; i++) {
    d.command('burst')
    advance(d, 1)
  }
  assert.equal(d.stats.bursts, 2)
  assert.equal(d.hero.focus, 0)
})

test('crossing half health triggers an expanding wave that hits at range only once', () => {
  const d = new Duel()
  d.fiend.health = d.fiend.maxHealth * 0.5 + 10
  d.command('burst')
  advance(d, 0.5)
  assert.equal(d.fiend.phase, 2)
  assert.equal(d.fiend.attack, 'rage')
  advance(d, 1.96)
  assert.equal(d.waves.length, 1)
  assert.equal(d.hero.health, 100)
  advance(d, 1.6)
  assert.equal(d.hero.health, 74)
  assert.equal(d.events.filter(e => e.kind === 'damage').length, 1)
})

test('a player using normal inputs can win against both phases', () => {
  const d = new Duel()
  const h = d.hero, f = d.fiend
  for (let i = 0; i < 120 * 90 && !d.result; i++) {
    const gap = distance(h, f)
    const impact = f.attack ? attacks[f.attack].contact - f.time : Infinity
    const danger = impact > 0 && impact < 0.95
    if (!h.action && d.hitStop <= 0) {
      if (danger && impact <= 0.22) d.command('roll')
      else if (!danger && h.focus >= 1 && !f.stun && !f.attack) d.command('burst')
      else if (!danger && gap < 2.35 && h.stamina >= 43) d.command('light')
    }
    d.step({ right: h.action || !danger ? 0 : 1, forward: gap > 1.7 ? 1 : 0, sprint: false })
  }
  assert.equal(f.phase, 2)
  assert.ok(d.stats.hits > 10)
  assert.equal(d.result, 'win')
})

test('random inputs stay finite and within the arena through repeated encounters', () => {
  const rand = randomSource(128)
  const commands = ['light', 'heavy', 'heal', 'roll', 'burst']
  for (let level = 1; level <= 10; level++) {
    const d = new Duel(level)
    for (let i = 0; !d.result && i < 120 * 70; i++) {
      if (rand() < 0.045) d.command(commands[Math.floor(rand() * commands.length)])
      d.step({ forward: rand() * 2 - 0.75, right: Math.sin(i / 210), sprint: rand() < 0.1 })
      for (const actor of [d.hero, d.fiend]) {
        assert.ok(Math.abs(actor.x) <= arena.x && Math.abs(actor.z) <= arena.z)
        assert.ok(actor.health >= 0 && Number.isFinite(actor.yaw))
      }
      assert.ok(d.hero.stamina >= 0 && d.hero.stamina <= 100)
      assert.ok(d.hero.focus >= 0 && d.hero.focus <= 2)
      assert.ok(distance(d.hero, d.fiend) >= 1.05)
    }
  }
})
