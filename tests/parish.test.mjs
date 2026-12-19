import assert from 'node:assert/strict'
import test from 'node:test'
import { Parish } from '../src/game/parish.ts'
import { still } from '../src/game/duel.ts'
import { attacks, tick } from '../src/game/moves.ts'
import { bearing, distance } from '../src/game/math.ts'
import { floorAt } from '../src/game/layout.ts'

function wait(game, seconds) {
  for (let i = 0; i < Math.ceil(seconds / tick); i++) game.step(still)
}

// Plays with the same controls as the browser. No teleporting, HP edits or
// bypassed gates, even when the route doubles back through a cleared area.
function fight(game) {
  const d = game.duel
  const h = d.hero, f = d.fiend
  for (let i = 0; i < 90 / tick && !d.result; i++) {
    const range = distance(h, f)
    let hit = f.attack ? attacks[f.attack].contact - f.time : Infinity
    if (hit < 0 && f.attack === 'knell' && f.phase === 2) hit += 1.07
    const danger = hit > 0 && hit < 0.86
    if (!h.action && d.hitStop <= 0) {
      if (danger && hit <= 0.21) game.command('roll')
      else if (!danger && h.focus >= 1 && !f.stun && !f.attack && range < 7.3) game.command('burst')
      else if (!danger && range < 2.35 && h.stamina >= 43) game.command('light')
    }
    game.step({ right: !h.action && danger ? 1 : 0, forward: range > 1.7 ? 1 : 0, sprint: false })
  }
  assert.equal(d.result, 'win', 'Fight at ' + game.area + ' with ' + f.health + ' HP left')
  game.leaveBattle()
}

function go(game, x, z, fightOnContact = true) {
  const target = { x, z }
  for (let i = 0; i < 15 / tick; i++) {
    if (game.enemy) {
      if (!fightOnContact) return
      fight(game)
    }
    if (distance(game.hero, target) < 0.075) return
    const angle = bearing(game.hero, target) - game.duel.viewYaw
    game.step({ forward: Math.cos(angle), right: Math.sin(angle), sprint: true })
    assert.ok(Number.isFinite(game.height))
  }
  assert.fail('Blocked in ' + game.area + ' at ' + game.hero.x + ', ' + game.hero.z + ' going to ' + x + ', ' + z)
}

function use(game, kind, time = 1.26) {
  assert.equal(game.prompt()?.use, kind)
  game.interact()
  wait(game, time)
}

test('the full investigation is traversable, including the optional loop, lift, shortcut and both bosses', () => {
  const game = new Parish()
  go(game, 0, 1.2)
  use(game, 'door')
  assert.equal(game.file.doors, false)
  assert.equal(floorAt({ x: 0, z: 0 }, game.gates), undefined)
  go(game, 0, 24)
  go(game, -1.45, 24.6)
  use(game, 'clue')
  assert.equal(game.hero.flasks, 4)
  go(game, 0, 19)
  go(game, 25, 19)
  assert.ok(game.defeated.has('road'))
  go(game, 25, -8)
  go(game, 22, -8.5)
  use(game, 'rest')
  assert.equal(game.file.rest, 1)
  assert.equal(game.defeated.size, 0)
  go(game, 44, -8)
  go(game, 44, -21.5)
  go(game, 46, -21.5)
  use(game, 'clue')
  assert.equal(game.duel.axePower, 1.2)
  go(game, 44, -24)
  go(game, 25, -24)
  go(game, 25, -42)
  assert.equal(game.file.fiend, true)
  assert.equal(floorAt({ x: 12, z: -42 }, game.gates), undefined)
  go(game, 18.6, -42)
  use(game, 'gate')
  go(game, 0, -42)
  use(game, 'lift', 4)
  assert.equal(game.height, 0)
  go(game, -14.5, -42)
  go(game, -14.5, -33)
  go(game, -16.8, -33)
  use(game, 'clue')
  assert.equal(game.file.clues, 7)
  go(game, -14.5, -33)
  go(game, -14.5, -4.5)
  go(game, 0, -4.5)
  go(game, 0, -1.2)
  use(game, 'door')
  assert.equal(game.file.doors, true)
  go(game, 0, 32)
  assert.equal(game.area, 'street')
  go(game, 0, -4.5)
  go(game, 3, -4.5)
  use(game, 'rest')
  assert.equal(game.file.rest, 2)
  go(game, 0, -6.9)
  use(game, 'veil')
  go(game, 0, -17, false)
  wait(game, 40)
  assert.equal(game.duel.result, 'lose')
  game.respawn()
  assert.equal(game.file.deaths, 1)
  assert.equal(game.hero.flasks, 4)
  assert.equal(game.alive('fiend'), false)
  assert.equal(game.gates.doors, true)
  go(game, 0, -6.9)
  use(game, 'veil')
  go(game, 0, -23)
  assert.equal(game.file.bell, true)
  go(game, 0, -31.6)
  use(game, 'altar')
})

test('fences and the parked engine block walking and rolling', () => {
  const game = new Parish()
  go(game, 0, 27)
  game.command('roll')
  for (let i = 0; i < 240; i++) game.step({ ...still, right: -1 })
  assert.ok(game.hero.x > -3.36)
  assert.equal(game.height, -3)
  go(game, 0, 17)
  for (let i = 0; i < 800; i++) game.step({ ...still, right: -1 })
  assert.ok(game.hero.x >= -10)
  assert.equal(game.area, 'street')
})
