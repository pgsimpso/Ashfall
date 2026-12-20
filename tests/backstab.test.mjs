import assert from 'node:assert/strict'
import test from 'node:test'
import { Duel, still } from '../src/game/duel.ts'
import { angleDelta, distance, offset } from '../src/game/math.ts'
import { actions, backstabDistance, backstabRelease, staggerDuration, tick } from '../src/game/moves.ts'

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
  assert.equal(d.pinnedWatchman, guard)
  for (let i = 0; i < 120 && d.pinnedWatchman; i++) {
    if (h.time >= actions.backstab.contact) assert.ok(Math.abs(distance(h, guard) - backstabDistance) < .001)
    d.step()
  }
  assert.equal(d.pinnedWatchman, null)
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

test('only a close, quiet opener facing an unaware Watchman starts a backstab', () => {
  for (const [kind, gap, angle, facing, sprint] of [
    ['watch', 1.55, 1.2, 0], ['watch', 1.45, 0, Math.PI], ['watch', actions.light.reach + .05, 0, 0],
    ['choir', 1.35, 0, 0, true], ['hound', 1.55, 0, 0], ['fiend', 1.55, 0, 0],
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
