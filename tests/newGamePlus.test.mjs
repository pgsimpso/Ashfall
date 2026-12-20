import assert from 'node:assert/strict'
import test from 'node:test'
import { Duel, still } from '../src/game/duel.ts'
import { lanterns } from '../src/game/layout.ts'
import { offset } from '../src/game/math.ts'
import { attacks, tick } from '../src/game/moves.ts'
import { newCase, Parish } from '../src/game/parish.ts'

globalThis.matchMedia = () => ({ matches: false })
const saved = new Map()
Object.defineProperty(globalThis, 'localStorage', {
  value: { getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) },
})
const { loadCase, saveCase, progress } = await import('../src/ui/preferences.ts')

function enterNave(game) {
  Object.assign(game.hero, { x: 0, z: -6.9 })
  game.interact()
  assert.ok(game.gates.veil)
  game.hero.z = -10.2
  game.step(still)
  assert.equal(game.enemy, 'bell')
}

test('a fresh campaign starts at the former NG+2 strength while practice starts at Vigil 1', () => {
  const game = new Parish()
  assert.equal(game.file.level, 1)
  assert.deepEqual(game.duel.foes.map(f => f.maxHealth), [152, 152, 152, 329, 308, 970])
  assert.equal(game.duel.attackSpeed, 1.07)
  enterNave(game)
  assert.equal(game.duel.fiend.maxHealth, 1150)
  assert.equal(game.duel.attackSpeed, 1.07)
  assert.equal(game.file.level, 1)
  const practice = new Duel()
  assert.equal(practice.level, 1)
  assert.equal(practice.fiend.maxHealth, 680)
  assert.equal(practice.attackSpeed, 1)
})

test('only defeating the Keeper unlocks one fresh campaign per victory, even after a reload', () => {
  const file = { ...newCase(), rest: 2, clues: 7, sluice: true, doors: true, fiend: true, deaths: 4, elapsed: 176 }
  const game = new Parish(file, saveCase)
  const gates = game.gates
  assert.equal(game.newGamePlus(), false)
  assert.equal(game.file.deaths, 4)

  for (const level of [1, 2]) {
    if (level === 2) {
      Object.assign(game.hero, { x: 18.6, z: -42 })
      game.interact()
      assert.ok(game.file.sluice)
    }
    enterNave(game)
    assert.equal(game.file.level, level)
    assert.equal(game.duel.fiend.health, 1150 + 145 * (level - 1))
    game.duel.fiend.health = 1
    game.hero.z = game.duel.fiend.z + 2
    game.command('light')
    for (let i = 0; i < 120; i++) game.step(still)
    assert.equal(game.duel.result, 'win')
    assert.equal(loadCase().bell, true)
    assert.equal(loadCase().level, level)
    if (level === 2) game.leaveBattle()

    assert.equal(game.newGamePlus(), true)
    assert.equal(game.newGamePlus(), false)
    assert.deepEqual(loadCase(), newCase(level + 1))
    const clean = new Parish(loadCase())
    assert.equal(game.gates, gates)
    assert.deepEqual(game.gates, clean.gates)
    assert.deepEqual(game.hero, clean.hero)
    assert.equal(game.rested, 'Engine 7')
    assert.equal(game.duel.axePower, 1)
    assert.equal(game.duel.burstPower, 1)
    assert.equal(game.defeated.size, 0)
    assert.equal(game.notice, 'NG+' + level)
    assert.equal(game.duel.foes[0].maxHealth, 152 + 22 * level)
    assert.equal(game.duel.result, null)
    assert.deepEqual(game.signals, [])
    assert.equal(progress.unlocked, 1)
  }
})

test('legacy victories unlock the next run and bad levels do not corrupt progress', () => {
  for (const level of [undefined, null, 0, -5, 1.5, '3', 1e80, Number.MAX_SAFE_INTEGER]) {
    saved.set('ashfall.case.1', JSON.stringify({ sluice: true, bell: true, rest: 2, level }))
    const game = new Parish(loadCase())
    assert.equal(game.file.level, 1)
    assert.equal(game.duel.foes[0].maxHealth, 152)
    assert.equal(game.file.rest, 2)
    assert.equal(game.newGamePlus(), true)
    assert.equal(game.file.level, 2)
    assert.equal(game.duel.foes[0].maxHealth, 174)
  }
})

test('victories saved at NG+3, NG+99, NG+100 and beyond unlock the next numbered run', () => {
  for (const cycle of [3, 99, 100, 101, 999]) {
    const game = new Parish({ ...newCase(cycle + 1), rest: 2, sluice: true }, saveCase)
    const previous = game.duel.foes.map(f => f.maxHealth)
    enterNave(game)
    const keeper = game.duel.fiend
    assert.equal(keeper.maxHealth, 1150 + 145 * cycle)
    keeper.health = 1
    game.hero.z = keeper.z + 2
    game.command('light')
    for (let i = 0; i < 120; i++) game.step(still)
    assert.equal(game.duel.result, 'win')

    const cleared = new Parish(loadCase(), saveCase)
    assert.equal(cleared.file.level, cycle + 1)
    assert.ok(cleared.newGamePlus())
    assert.equal(cleared.notice, 'NG+' + (cycle + 1))
    const next = new Parish(loadCase())
    assert.deepEqual(next.file, newCase(cycle + 2))
    assert.ok(!next.newGamePlus())
    assert.ok(next.duel.foes.every((f, i) => f.maxHealth > previous[i]))
    assert.ok(next.duel.attackSpeed > game.duel.attackSpeed)
  }
})

test('rest, death and reload preserve the scaled health of every enemy', () => {
  const game = new Parish(newCase(3), saveCase)
  const expected = [196, 196, 196, 423, 396, 1260]
  const check = d => {
    assert.equal(d.level, 5)
    assert.deepEqual(d.foes.map(f => f.maxHealth), expected)
    assert.deepEqual(d.foes.map(f => f.health), expected)
  }
  check(game.duel)
  for (const f of game.duel.foes) f.health = 1
  const { x, z } = lanterns[0]
  Object.assign(game.hero, { x, z })
  game.interact()
  check(game.duel)
  check(new Parish(loadCase()).duel)
  game.respawn()
  enterNave(game)
  for (let i = 0; i < 40 / tick && !game.duel.result; i++) game.step(still)
  assert.equal(game.duel.result, 'lose')
  assert.equal(loadCase().level, 3)
  assert.equal(game.newGamePlus(), false)
  game.respawn()
  check(game.duel)
})

test('campaign foes hit harder and faster, two levels ahead of practice', () => {
  for (const [kind, attack] of Object.entries({ hound: 'maul', watch: 'jab', choir: 'hook', fiend: 'slam', bell: 'lash' })) {
    let speed = 0
    for (const level of [1, 2, 4, 5, 100, 101, 102]) {
      const game = new Parish(newCase(level))
      const strength = level + 2
      if (kind === 'bell') enterNave(game)
      const d = game.duel, f = d.foes.find(foe => foe.kind === kind)
      Object.assign(game.hero, offset(f, f.yaw, 2))
      Object.assign(f, { attack, alerted: true })
      const start = d.elapsed, move = attacks[attack]
      for (let i = 0; i < 2 / tick && game.hero.health === 100; i++) game.step(still)
      assert.equal(100 - game.hero.health, Math.min(100, Math.round(move.damage * (1 + .1 * (strength - 1)))), kind)
      assert.ok(d.attackSpeed > speed)
      speed = d.attackSpeed
      assert.equal(speed, new Duel(strength).attackSpeed)
      if (strength <= 6) assert.equal(speed, 1 + .035 * (strength - 1))
      const contact = move.contact / speed
      assert.ok(Math.abs(d.elapsed - start - contact) <= tick, kind)
    }
  }
})
