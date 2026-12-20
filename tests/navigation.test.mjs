import assert from 'node:assert/strict'
import test from 'node:test'
import { Duel } from '../src/game/duel.ts'
import { areaAt, constrain, walkable } from '../src/game/layout.ts'
import { angleDelta, distance } from '../src/game/math.ts'
import { tick } from '../src/game/moves.ts'
import { clearFraction, nextStep, visible } from '../src/game/navigation.ts'

const closed = () => ({ doors: false, sluice: false, veil: false, lift: -9 })
const point = (x, z) => ({ x, z })

// Walk the route using the real wall and stair collision code. Test every
// step, including the transition from a grid waypoint back to direct pursuit.
function chase(from, to, gates, limit) {
  const areas = new Set()
  const foe = { ...from }
  for (let i = 0; i < limit / .04; i++) {
    areas.add(areaAt(foe, gates))
    const aim = nextStep(foe, to, gates)
    assert.ok(aim, 'route lost at ' + JSON.stringify(foe))
    const gap = distance(foe, aim)
    if (aim === to && gap < .04) return areas
    assert.ok(gap > 0)
    const before = { ...foe }
    const speed = Math.min(1, .04 / gap)
    foe.x += (aim.x - foe.x) * speed
    foe.z += (aim.z - foe.z) * speed
    constrain(foe, before, gates)
    assert.ok(walkable(foe, gates))
  }
  assert.fail('pursuit stalled at ' + JSON.stringify(foe))
}

test('pursuit follows the spillway stairs and takes either Forebay bridge without crossing water', () => {
  const gates = closed()
  const quay = point(20, 18.5), forebay = point(44, -15), cistern = point(25, -42)
  assert.equal(visible(quay, forebay, gates), false)
  assert.equal(visible(forebay, cistern, gates), false)
  assert.deepEqual([...chase(quay, forebay, gates, 58)], ['quay', 'descent', 'intake', 'foundry'])
  assert.deepEqual([...chase(forebay, cistern, gates, 52)], ['foundry', 'bridge', 'cistern'])
  assert.deepEqual([...chase(cistern, quay, gates, 72)], ['cistern', 'bridge', 'intake', 'descent', 'quay'])
})

test('the engine, lamps, piers and open door leaves block direct attacks but permit detours', () => {
  const gates = { ...closed(), doors: true }
  for (const [from, to] of [
    [point(-8, 27), point(0, 27)], [point(-5, 34), point(0, 30)],
    [point(4.3, 1.6), point(1, 1.6)], [point(2, -.7), point(4.5, -.7)],
  ]) {
    assert.equal(visible(from, to, gates), false)
    const fraction = clearFraction(from, to, gates)
    assert.ok(fraction > 0 && fraction < 1)
    chase(from, to, gates, 19)
  }
})

test('a route updates when the shortcut, veil, sluice or lift changes', () => {
  const gates = closed()
  const street = point(0, 17), porch = point(0, -4), nave = point(0, -14)
  const lower = point(25, -42), cage = point(0, -42), upper = point(-10, -42)
  assert.equal(nextStep(street, porch, gates), null)
  assert.equal(nextStep(porch, nave, gates), null)
  assert.equal(nextStep(lower, cage, gates), null)
  gates.sluice = true
  assert.equal(nextStep(lower, cage, gates), cage)
  assert.equal(nextStep(cage, upper, gates), null)
  for (const y of [-8.99, -4, -.01]) {
    gates.lift = y
    assert.equal(nextStep(lower, cage, gates), null)
    assert.equal(nextStep(cage, upper, gates), null)
  }
  gates.lift = 0
  assert.equal(nextStep(lower, cage, gates), null)
  assert.equal(nextStep(cage, upper, gates), upper)
  gates.doors = gates.veil = true
  assert.deepEqual([...chase(cage, street, gates, 110)], ['lift', 'gallery', 'porch', 'steps', 'street'])
  assert.equal(nextStep(porch, nave, gates), nave)
})

test('an alerted watchman rounds a blind corner then rejoins his rounds after losing the player', () => {
  const gates = closed(), world = Duel.world(gates)
  const guard = world.foes.find(f => f.kind === 'watch')
  Object.assign(guard, { x: 42, z: -15, alerted: true, memory: 5.25 })
  Object.assign(world.hero, point(34, -8))
  assert.equal(visible(guard, world.hero, gates), false)
  const advance = seconds => {
    for (let i = 0; i < seconds / tick; i++) {
      const before = { ...guard }
      world.step()
      assert.ok(walkable(guard, gates))
      assert.ok(distance(guard, before) < .2, 'no teleport at a route change')
    }
  }
  advance(5)
  assert.ok(distance(guard, world.hero) < 4)
  Object.assign(world.hero, point(0, 35))
  advance(29)
  assert.equal(guard.alerted, false)
  const quiet = Duel.world(gates)
  for (let i = 0; i < Math.round(world.elapsed / tick); i++) quiet.step()
  const expected = quiet.foes.find(f => f.kind === 'watch')
  assert.ok(distance(expected, guard.home) > 3)
  assert.ok(distance(guard, expected) < .001)
  assert.ok(Math.abs(angleDelta(guard.yaw, expected.yaw)) < .001)
})
