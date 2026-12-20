import assert from 'node:assert/strict'
import test from 'node:test'
import { still } from '../src/game/duel.ts'
import { watchPeriod } from '../src/game/layout.ts'
import { angleDelta, bearing, distance, offset } from '../src/game/math.ts'
import { actions, tick } from '../src/game/moves.ts'
import { newCase, Parish } from '../src/game/parish.ts'

const routes = [
  { id: 'east', start: [37.5, -8], lane: 41.25, exit: [36.25, -24], ambush: [43.2, -13.35] },
  { id: 'west', start: [-18, -31], lane: -17, exit: [-12, -4.5], ambush: [-18.7, -20.1] },
]

function observe({ id, start: [x, z] }, seconds) {
  const game = new Parish({ ...newCase(), rest: id === 'east' ? 1 : 2, sluice: id === 'west' })
  const guard = game.duel.foes.find(f => f.id === id)
  Object.assign(game.hero, { x, z })
  for (let i = 0; i < seconds / tick; i++) {
    game.step(still)
    assert.ok(!guard.alerted, 'the lookout should be safe')
  }
  return { game, guard }
}

// Once at the lookout, steer the investigator by normal movement inputs.
function approach({ game, guard }, x, z, sprint = false) {
  for (let i = 0; i < 10 / tick; i++) {
    if (guard.alerted || distance(game.hero, { x, z }) < .15) return
    const yaw = bearing(game.hero, { x, z }) - game.duel.viewYaw
    game.step({ right: Math.sin(yaw), forward: Math.cos(yaw), sprint })
  }
  assert.fail('blocked on the way to ' + [x, z])
}

for (const route of routes) {
  test(route.id + ' guard allows a timed walk past on successive circuits but spots a rush', () => {
    const { lane, start, exit } = route
    for (const [delay, sprint, noticed] of [
      [0, false, true], [7.5, false, false], [watchPeriod + 9, false, false], [7.5, true, true],
    ]) {
      const trial = observe(route, delay)
      approach(trial, lane, start[1], sprint)
      approach(trial, lane, exit[1], sprint)
      approach(trial, ...exit, sprint)
      assert.equal(trial.guard.alerted, noticed, JSON.stringify({ delay, sprint }))
      assert.equal(trial.game.hero.health, 100)
    }
  })

  test(route.id + ' guard can be approached from behind for a silent lock and a heavy opener', () => {
    const trial = observe(route, 7.5)
    const { guard, game } = trial
    approach(trial, route.lane, route.start[1])
    approach(trial, route.lane, route.ambush[1])
    approach(trial, ...route.ambush)
    game.acquire()
    assert.ok(game.duel.locked && game.duel.fiend === guard)
    assert.ok(Math.abs(angleDelta(guard.yaw, bearing(guard, game.hero))) > 2.8)
    for (let i = 0; i < .18 / tick; i++) game.step(still)
    game.command('heavy')
    for (let i = 0; i < .5 / tick && guard.health === guard.maxHealth; i++) {
      assert.ok(!guard.alerted, 'lock and wind-up are silent')
      game.step(still)
    }
    assert.equal(guard.maxHealth - guard.health, Math.round(actions.heavy.damage * 1.2))
    assert.ok(guard.alerted && guard.stun > 1.6)
  })
}

test('a wider unlocked axe opener gets the ordinary bonus, while dodging or bumping him gives you away', () => {
  for (const action of ['light', 'roll', 'bump']) {
    const { guard, game } = observe(routes[0], 10)
    const gap = { light: 2, roll: 1.35, bump: 1 }[action]
    Object.assign(game.hero, offset(guard, guard.yaw, -gap), { yaw: guard.yaw })
    if (action !== 'bump') game.command(action)
    for (let i = 0; i < .2 / tick; i++) game.step(still)
    assert.ok(guard.alerted)
    assert.equal(guard.maxHealth - guard.health, action === 'light' ? Math.round(actions.light.damage * 1.2) : 0)
    assert.equal(guard.stun, 0)
  }
})

test('a guard already in pursuit takes normal axe damage even when struck from behind', () => {
  for (const route of routes) {
    const { game, guard } = observe(route, 10)
    Object.assign(game.hero, offset(guard, guard.yaw, -2.5), { yaw: guard.yaw })
    // Sprint within earshot, then strike before he has time to turn.
    game.duel.viewYaw = guard.yaw
    game.step({ ...still, forward: 1, sprint: true })
    assert.ok(guard.alerted)
    game.command('light')
    for (let i = 0; i < .15 / tick; i++) game.step(still)
    assert.ok(Math.abs(angleDelta(guard.yaw, bearing(guard, game.hero))) > 2.4)
    assert.equal(guard.maxHealth - guard.health, actions.light.damage)
    assert.equal(guard.stun, 0)
  }
})

test('a watchman cannot parry an unseen burst from the edge of his field of view', () => {
  const { guard, game } = observe(routes[0], 10)
  Object.assign(game.hero, offset(guard, guard.yaw + 1.09, 4), { yaw: guard.yaw + 1.09 + Math.PI })
  game.command('burst')
  for (let i = 0; i < .3 / tick; i++) game.step(still)
  assert.equal(guard.maxHealth - guard.health, actions.burst.damage)
  assert.ok(guard.alerted)
})
