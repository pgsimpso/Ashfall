import assert from 'node:assert/strict'
import test from 'node:test'
import { Duel, still } from '../src/game/duel.ts'
import { angleDelta, bearing, distance, offset } from '../src/game/math.ts'
import { actions, backstabDistance, backstabRelease, staggerDuration, tick } from '../src/game/moves.ts'
import { newCase, Parish } from '../src/game/parish.ts'

function approach(kind, gap = 1.35, angle = 0) {
  const d = Duel.world({ doors: false, sluice: true, lift: 0 })
  const guard = d.foes.find(f => f.kind === kind)
  const yaw = guard.yaw + angle
  Object.assign(d.hero, offset(guard, yaw, -gap), { yaw })
  d.viewYaw = yaw
  return { d, guard, h: d.hero }
}

for (const kind of ['watch', 'choir']) {
  test(kind + ' takes one backstab on contact, then staggers or falls on extraction', () => {
    for (const lethal of [false, true]) {
      const { d, guard, h } = approach(kind, lethal ? 1.81 : 1.35, lethal ? -.5 : .22)
      if (lethal) {
        d.axePower = 1.2
        assert.ok(d.acquire())
      }
      d.command('light')
      d.step()
      assert.equal(d.backstabTarget, guard)
      assert.equal(h.action, 'backstab')
      assert.equal(h.stamina, 100 - actions.light.cost)
      for (let i = 0; i < 2 / tick && h.action; i++) {
        if (i === 30) d.command('roll')
        d.step({ ...still, forward: 1 })
        const hit = h.time >= actions.backstab.contact
        assert.equal(guard.health, hit ? (lethal ? 0 : guard.maxHealth - 200) : guard.maxHealth)
        if (!hit) assert.equal(guard.alerted, false)
        if (hit && h.time < backstabRelease) {
          assert.ok(Math.abs(distance(h, guard) - backstabDistance) < .001)
          assert.ok(Math.abs(angleDelta(h.yaw, guard.yaw)) < .001)
          assert.equal(guard.stun, lethal ? 0 : staggerDuration)
          assert.equal(guard.deathTime, 0)
        }
      }
      assert.equal(h.action, null)
      assert.equal(d.backstabTarget, null)
      assert.equal(d.stats.hits, 1)
      assert.deepEqual(d.events.map(e => e.kind), ['action', 'strike', ...(lethal ? ['down'] : []), 'extract'])
      assert.equal(d.events[1].damage, lethal ? 240 : 200)
      assert.ok(lethal ? guard.deathTime > .4 : guard.stun > 1 && distance(h, guard) > 1.6)
      d.command('light')
      d.step()
      assert.equal(h.action, 'light')
    }
  })
}

test('another attacker cannot push the guard through the embedded axe', () => {
  const { d, h, guard } = approach('watch')
  const hound = d.foes.find(f => f.kind === 'hound')
  Object.assign(hound, offset(guard, guard.yaw, 3), {
    yaw: guard.yaw + Math.PI, alerted: true, attack: 'pounce', time: .2,
  })
  d.command('light')
  d.step()
  assert.equal(d.pinnedTarget, guard)
  for (let i = 0; i < 120 && d.pinnedTarget; i++) {
    if (h.time >= actions.backstab.contact) assert.ok(Math.abs(distance(h, guard) - backstabDistance) < .001)
    d.step()
  }
  assert.equal(d.pinnedTarget, null)
  assert.equal(h.health, 100)
})

test('a quiet diagonal approach within light attack reach is enough for a critical', () => {
  for (const kind of ['watch', 'choir']) {
    const { d, h, guard } = approach(kind, actions.light.reach - .01, .85)
    h.yaw -= 1.2
    assert.equal(d.backstabOpening(), guard)
    d.command('light')
    for (let i = 0; i < .4 / tick; i++) d.step()
    assert.equal(h.action, 'backstab')
    assert.equal(guard.maxHealth - guard.health, actions.backstab.damage)
    assert.ok(Math.abs(distance(h, guard) - backstabDistance) < .001)
    assert.ok(Math.abs(angleDelta(h.yaw, guard.yaw)) < .001)
  }
})

test('the ready cue and attack agree during an unlocked turn', () => {
  const { d } = approach('watch')
  const away = { ...still, forward: -1 }
  for (let i = 0; i < 4; i++) d.step(away)
  assert.equal(d.backstabOpening(away), undefined)
  d.command('light')
  d.step(away)
  assert.equal(d.hero.action, 'light')
})

test('only a close, quiet opener facing an unaware enemy starts a backstab', () => {
  for (const [kind, gap, angle, facing, sprint] of [
    ['watch', 1.55, 1.2, 0], ['watch', 1.45, 0, Math.PI], ['watch', actions.light.reach + .05, 0, 0],
    ['choir', 1.35, 0, 0, true], ['hound', 2.1, Math.PI, 0], ['fiend', 1.7, 1.5, 0],
    ['hound', 2.8, 0, 0], ['fiend', 2.5, 0, 0], ['fiend', 1.65, 0, 0, true],
  ]) {
    const { d, h } = approach(kind, gap, angle)
    h.yaw += facing
    d.command('light')
    d.step(sprint ? { ...still, sprint, forward: 1 } : still)
    assert.equal(h.action, 'light')
    assert.equal(d.backstabTarget, null)
  }
  const { d, h } = approach('watch')
  h.stamina = 0
  assert.equal(d.backstabOpening(), undefined)
  d.command('light')
  d.step()
  assert.equal(d.events[0].reason, 'stamina')
  assert.equal(d.backstabTarget, null)
})

// Follow the patrols using the same movement inputs available from a fresh spawn.
function walkTo(game, x, z, sprint = false) {
  const dest = { x, z }
  for (let i = 0; i < 12 / tick; i++) {
    if (distance(game.hero, dest) < .08) return
    const yaw = bearing(game.hero, dest) - game.duel.viewYaw
    game.step({ right: Math.sin(yaw), forward: Math.cos(yaw), sprint })
  }
  assert.fail('blocked on the way to ' + [x, z])
}

function walkUpAndStrike(game, foe, lock) {
  const { hero, duel } = game
  if (lock) {
    game.acquire()
    assert.equal(duel.fiend, foe)
    assert.ok(duel.locked)
  }
  for (let i = 0; i < 3 / tick && distance(hero, foe) > foe.backstabDistance + .04; i++) {
    const yaw = lock ? 0 : bearing(hero, foe) - duel.viewYaw
    game.step({ ...still, right: Math.sin(yaw), forward: Math.cos(yaw) })
  }
  assert.ok(!foe.alerted)
  assert.equal(duel.backstabOpening(), foe)
  game.command('light')
  game.step(still)
  assert.equal(duel.backstabTarget, foe)
  for (let i = 0; i < 1.5 / tick; i++) game.step(still)
  assert.equal(duel.stats.hits, 1)
  assert.equal(duel.events.find(e => e.kind === 'strike').foe, foe)
  assert.equal(duel.events.filter(e => e.kind === 'extract').length, 1)
  assert.equal(duel.backstabTarget, null)
}

test('each Glassback can be stalked from Engine 7 and killed without hitting its packmates', () => {
  for (const [slot, lane, time] of [[0, 18.55, 11], [1, 22.83, 13.5], [2, 15.4, 11.1]]) {
    const game = new Parish()
    const pack = game.duel.foes.filter(f => f.kind === 'hound')
    walkTo(game, 0, lane, true)
    walkTo(game, 11.1, lane, true)
    for (let i = Math.round((time - game.duel.elapsed) / tick); i > 0; i--) game.step(still)
    if (slot === 0) walkTo(game, 15.65, 18)
    walkTo(game, [19.97, 16.2, 18][slot], lane)
    walkUpAndStrike(game, pack[slot], slot === 1)
    for (const f of pack) assert.equal(f.health, f.slot === slot ? 0 : f.maxHealth)
    assert.ok(pack[slot].deathTime > 0)
    assert.ok(game.alive('road'))
  }
})

test('when two hounds are open, aim or lock chooses the target independently of pack order', () => {
  const d = Duel.world({ doors: false, sluice: false, lift: -9 })
  const [left, ahead] = d.foes
  Object.assign(d.hero, { x: 21, z: 20, yaw: 0 })
  Object.assign(left, offset(d.hero, -1.2, 2), { yaw: -1.2 })
  Object.assign(ahead, offset(d.hero, 0, 2.4), { yaw: 0 })
  assert.equal(d.backstabOpening(), ahead)
  assert.ok(d.acquire())
  assert.equal(d.backstabOpening(), left)
  left.alerted = true
  assert.equal(d.backstabOpening(), undefined)
})

test('a quiet flank on either side of the cistern opens the Fiend, a sprint on the bridge gives you away', () => {
  for (const side of [-1, 0, 1]) {
    const game = new Parish({ ...newCase(), rest: 1 })
    const foe = game.duel.foes.find(f => f.kind === 'fiend')
    walkTo(game, 25, -10)
    walkTo(game, 25, -34)
    assert.ok(!foe.alerted)
    if (!side) {
      game.step({ ...still, forward: 1, sprint: true })
      assert.ok(foe.alerted)
      continue
    }
    walkTo(game, 25, -36)
    walkTo(game, 25 + 7 * side, -36)
    walkTo(game, 25 + 7 * side, -47)
    walkTo(game, 25 + 4 * side, -49)
    walkTo(game, 25, -49)
    walkUpAndStrike(game, foe, side > 0)
    assert.equal(foe.health, foe.maxHealth - actions.backstab.damage)
    assert.ok(foe.alerted && foe.stun > 0)
  }
})

test('a wounded Fiend crossing half health on a backstab staggers before its second phase', () => {
  const { d, guard: foe } = approach('fiend', 2)
  foe.health = 500
  d.command('light')
  for (let i = 0; i < 1.5 / tick; i++) d.step()
  assert.ok(foe.stun > 0 && foe.phase === 1)
  for (let i = 0; i < staggerDuration / tick; i++) d.step()
  assert.equal(foe.phase, 2)
  assert.equal(foe.attack, 'rage')
  assert.equal(d.events.filter(e => e.kind === 'rage').length, 1)
})

test('the Bell Keeper and practice duel never allow a backstab, even from directly behind', () => {
  for (const kind of ['bell', 'fiend']) {
    const d = new Duel(1, kind)
    const f = d.fiend
    Object.assign(d.hero, offset(f, f.yaw, -1.7), { yaw: f.yaw })
    f.alerted = false
    assert.equal(d.backstabOpening(), undefined)
    d.command('light')
    for (let i = 0; i < .2 / tick; i++) d.step()
    assert.equal(d.hero.action, 'light')
    assert.equal(f.maxHealth - f.health, actions.light.damage)
  }
})
