import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene, Texture, Vector3 } from 'three'
import { materials } from '../src/art/materials.ts'
import { Duel } from '../src/game/duel.ts'
import { ramp } from '../src/game/math.ts'
import { attacks, staggerDuration, tick } from '../src/game/moves.ts'
import { createKeeper } from '../src/view/keeperMotion.ts'

function sample() {
  const { model, update } = createKeeper(new Scene(), materials(() => new Texture()), { value: 0 })
  const duel = new Duel(1, 'bell')
  const world = joint => joint.getWorldPosition(new Vector3())
  const f = duel.fiend
  return (attack, at, followUp = false) => {
    if (attack) {
      const { contact, step } = attacks[attack]
      const z = -step * ramp(attack === 'leap' ? -.72 : -.33, 0, at)
      Object.assign(f, { attack, followUp, stride: step, x: 0, z, yaw: 0, time: contact + at })
    } else {
      if (at === 0) duel.events.push({ kind: 'stagger', foe: f, at: f })
      f.attack = null
      f.stun = staggerDuration - at
    }
    update(duel, f.time, tick, 0)
    duel.events.length = 0
    return {
      feet: model.legs.map(leg => world(leg.end)), hip: world(model.pelvis),
      grip: world(model.right.end), elbow: world(model.right.lower),
      bell: world(model.head), tip: world(model.weapon.tip), z: f.z,
    }
  }
}

test('the Keeper pivots on a planted foot and presents the censer at full reach on contact', () => {
  const frame = sample()
  for (const attack of ['lash', 'sweep', 'reap', 'return']) {
    const planted = []
    const lead = attack === 'return' ? 1 : 0
    for (let i = -39; i <= 39; i++) {
      const { feet, z, tip } = frame(attack, i * tick)
      const support = i < -8 ? 1 - lead : lead
      planted[support] ??= feet[support]
      assert.ok(Math.abs(feet[support].y - .16) < .002, attack + ' lost ground contact')
      assert.ok(feet[support].distanceTo(planted[support]) < .003, attack + ' slid')
      if (i === 0) assert.ok(Math.abs(z - tip.z - attacks[attack].reach) < .06, attack + ' missed')
    }
  }
})

test('the grip leads the chain across the target and reverses without resetting the pose', () => {
  const frame = sample()
  for (const attack of ['sweep', 'reap', 'return']) {
    const side = attack === 'return' ? 1 : -1
    const before = frame(attack, -.03)
    assert.ok(side * before.grip.x > .25 && side * before.tip.x < -1)
    assert.ok(Math.abs(frame(attack, 0).tip.x) < .01)
    assert.ok(side * frame(attack, .04).tip.x > 1)
    for (let i = -36; i <= 36; i++) {
      const { grip, elbow, bell } = frame(attack, i * tick)
      assert.ok(bell.distanceTo(grip) > .8 && bell.distanceTo(elbow) > .8)
    }
  }
  const last = frame('reap', .36, true)
  const first = frame('return', -attacks.return.contact)
  for (const joint of ['hip', 'bell', 'elbow', 'grip', 'tip']) {
    last[joint].z -= last.z
    assert.ok(last[joint].distanceTo(first[joint]) < .002, joint)
  }
})

test('the airborne censer clears the bell and lands before the knees finish compressing', () => {
  const frame = sample()
  const high = frame('leap', -.36)
  assert.ok(high.feet.every(ankle => ankle.y > 1.5) && high.tip.y > 6)
  for (let i = -42; i <= 36; i++) {
    const { bell, tip } = frame('leap', i * tick)
    assert.ok(tip.distanceTo(bell) > 1, 'censer clipped the bell mouth')
  }
  const hit = frame('leap', 0)
  assert.ok(hit.tip.y < .4 && Math.abs(hit.z - hit.tip.z - 2.02) < .06)
  assert.ok(frame('leap', .11).hip.y < hit.hip.y - .12)
})

test('a midair stagger keeps the outgoing step and brings both feet down smoothly', () => {
  const frame = sample()
  let prior = frame('leap', -.34)
  for (let i = 0; i <= 50; i++) {
    const next = frame(null, i * tick)
    for (const [j, ankle] of next.feet.entries()) {
      assert.ok(ankle.distanceTo(prior.feet[j]) < (i ? .1 : .001))
    }
    prior = next
  }
  assert.ok(prior.feet.every(p => Math.abs(p.y - .16) < .002))
})
