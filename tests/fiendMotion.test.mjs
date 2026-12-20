import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene, Texture, Vector3 } from 'three'
import { fiend } from '../src/art/fiend.ts'
import { materials } from '../src/art/materials.ts'
import { Duel } from '../src/game/duel.ts'
import { ramp } from '../src/game/math.ts'
import { attacks, staggerDuration, tick } from '../src/game/moves.ts'
import { FiendMotion } from '../src/view/fiendMotion.ts'

function sample() {
  const model = fiend(new Scene(), materials(() => new Texture()), { value: 0 })
  const motion = new FiendMotion(), duel = new Duel()
  const f = duel.fiend
  const world = joint => joint.getWorldPosition(new Vector3())
  function frame() {
    motion.update(model, duel, f.time, tick, 0)
    return {
      tip: world(model.weapon.tip), hip: world(model.pelvis),
      left: world(model.legs[0].end), right: world(model.legs[1].end),
    }
  }
  function attack(name, at) {
    const { contact, step } = attacks[name]
    Object.assign(f, { attack: name, stride: step, x: 0, z: 0, yaw: 0, time: contact + at })
    return frame()
  }
  return { duel, f, frame, attack }
}

test('the Fiend braces on alternate boots during a full stride and reverses without resetting the mace', () => {
  const { attack } = sample()
  for (const name of ['slam', 'sweep', 'return']) {
    const trail = attack(name, -.33).right
    const lead = attack(name, 0).left
    lead.z -= attacks[name].step
    for (let i = -39; i <= 0; i++) {
      const at = i * tick
      const { left, right } = attack(name, at)
      const travel = attacks[name].step * ramp(-.33, 0, at)
      left.z -= travel
      right.z -= travel
      assert.ok(Math.min(left.y, right.y) < .152, name + ' foot lost contact')
      assert.ok(left.distanceTo(lead) < .002 || right.distanceTo(trail) < .002, name + ' feet slipped')
    }
  }
  const follow = attack('sweep', .36)
  const start = attack('return', -attacks.return.contact)
  for (const joint of Object.keys(start)) assert.ok(start[joint].distanceTo(follow[joint]) < .002, joint)
  for (const name of ['sweep', 'return']) {
    const before = attack(name, -.08), hit = attack(name, 0), after = attack(name, .08)
    assert.ok(Math.abs(-hit.tip.z - attacks[name].reach) < .12)
    assert.ok(before.tip.x * after.tip.x < -2)
  }
})

test('the leap lands on cue and a midair stagger carries the Fiend smoothly to ground', () => {
  const { duel, f, frame, attack } = sample()
  const hit = attack('leap', 0)
  assert.ok(Math.abs(hit.tip.z + 2.82) < .1 && Math.abs(hit.tip.y - .35) < .05)
  assert.ok(attack('leap', .1).hip.y < hit.hip.y - .18)
  const high = attack('leap', -.36)
  assert.ok(Math.min(high.left.y, high.right.y) > 1.5)
  f.attack = null
  f.stun = staggerDuration
  duel.events.push({ kind: 'stagger', foe: f, at: f })
  let previous = frame()
  for (const joint of Object.keys(high)) assert.ok(high[joint].distanceTo(previous[joint]) < .001)
  duel.events.length = 0
  for (let i = 0; i < 60; i++) {
    f.stun -= tick
    const next = frame()
    assert.ok(previous.hip.distanceTo(next.hip) < .08)
    previous = next
  }
  assert.ok(previous.left.y < .16 && previous.right.y < .16)
})
