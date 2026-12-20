import assert from 'node:assert/strict'
import test from 'node:test'
import { Line3, Scene, Texture, Vector3 } from 'three'
import { materials } from '../src/art/materials.ts'
import { Duel } from '../src/game/duel.ts'
import { ramp } from '../src/game/math.ts'
import { attacks, staggerDuration } from '../src/game/moves.ts'
import { createWatch } from '../src/view/watchMotion.ts'

const world = node => node.getWorldPosition(new Vector3())

test('a falling or staggered guard keeps the interrupted hips, grip and boots through hit stop', () => {
  for (const [attack, remaining, fatal] of [['harpoon', .24, true], ['hook', .15, true], ['hook', .49, false]]) {
    const choir = attack === 'hook'
    const { model, update } = createWatch(new Scene(), materials(() => new Texture()), { value: 0 }, choir)
    const duel = new Duel(1, choir ? 'choir' : 'watch')
    const foe = duel.fiend
    Object.assign(foe, { attack, time: attacks[attack].contact - remaining, stride: attacks[attack].step })
    update(duel, 1, 1 / 60, 0)
    const joints = [model.pelvis, model.head, model.weapon.tip, model.left.end, ...model.legs.map(leg => leg.end)]
    const before = joints.map(world)
    Object.assign(foe, { attack: null, stride: 0, health: fatal ? 0 : 74, stun: fatal ? 0 : staggerDuration })
    duel.events.push({ kind: fatal ? 'down' : 'stagger', foe })
    for (let frame = 0; frame < 3; frame++) {
      update(duel, 1, 1 / 60, 0)
      for (const [i, node] of joints.entries()) {
        assert.ok(world(node).distanceTo(before[i]) < .001, attack + ' snapped joint ' + i)
      }
      duel.events.length = 0
    }
    for (let frame = 1; frame <= 14; frame++) {
      const age = frame / 60
      if (!fatal) foe.stun = staggerDuration - age
      const boots = model.legs.map(leg => world(leg.end))
      update(duel, 1 + age, 1 / 60, fatal ? age : 0)
      for (const [i, leg] of model.legs.entries()) assert.ok(world(leg.end).distanceTo(boots[i]) < .09)
    }
    for (const leg of model.legs) assert.ok(Math.abs(world(leg.end).y - .106) < .01)
  }
})

test('both polearm grips keep the rear spike outside the chest through windup, release and recovery', () => {
  for (const choir of [false, true]) {
    const { model, update } = createWatch(new Scene(), materials(() => new Texture()), { value: 0 }, choir)
    const duel = new Duel(1, choir ? 'choir' : 'watch')
    for (const attack of choir ? ['jab', 'sweep', 'hook', 'return'] : ['jab', 'sweep', 'harpoon']) {
      const { contact, duration, step } = attacks[attack]
      const end = attack === 'hook' ? contact + .36 : duration
      for (let time = 0; time < end; time += 1 / 60) {
        Object.assign(duel.fiend, { attack, time, stride: step, followUp: attack === 'hook' })
        update(duel, time, 1 / 60, 0)
        const tip = model.weapon.tip
        const shaft = new Line3(world(tip), tip.localToWorld(new Vector3(0, -2.42, 0)))
        for (const y of [.12, .24, .36, .48]) {
          const chest = model.chest.localToWorld(new Vector3(0, y, 0))
          const near = shaft.closestPointToPoint(chest, true, new Vector3())
          assert.ok(near.distanceTo(chest) > .22, attack + ' shaft crossed the chest at ' + time)
        }
      }
    }
  }
})

test('the guards plant a boot through impact, follow through and connect the hooked return', () => {
  for (const choir of [false, true]) {
    const { model, update } = createWatch(new Scene(), materials(() => new Texture()), { value: 0 }, choir)
    const d = new Duel(1, choir ? 'choir' : 'watch')
    const f = d.fiend
    f.x = f.yaw = 0
    let previous, feet
    for (const attack of choir ? ['hook', 'return', 'sweep'] : ['jab', 'harpoon', 'sweep']) {
      const { contact, step, reach } = attacks[attack]
      Object.assign(f, { attack, stride: step, followUp: attack === 'hook' })
      const draw = at => {
        f.time = contact + at
        f.z = step * (1 - ramp(attack === 'harpoon' ? -.48 : -.33, 0, at))
        update(d, f.time, 1 / 60, 0)
        return world(model.weapon.tip)
      }
      if (attack === 'return') {
        const next = draw(-contact)
        next.z -= step
        assert.ok(next.distanceTo(previous) < .01, 'the weapon snapped at the combo transition')
        for (const [i, leg] of model.legs.entries()) {
          const boot = world(leg.end)
          boot.z -= step
          assert.ok(boot.distanceTo(feet[i]) < .002, 'the boot slid at the combo transition')
        }
      }
      const tip = draw(0)
      assert.ok(Math.abs(tip.z + reach) < .03 && Math.abs(tip.x) < .01, attack)
      const plant = world(model.legs[0].end)
      assert.ok(Math.abs(plant.y - .106) < .002)
      for (let frame = 1; frame <= 9; frame++) {
        const after = draw(frame / 60)
        if (frame === 4) assert.ok(after.distanceTo(tip) > .11, attack + ' froze on contact')
        assert.ok(world(model.legs[0].end).distanceTo(plant) < .002, attack + ' boot slipped')
      }
      if (f.followUp) {
        previous = draw(.36)
        feet = model.legs.map(leg => world(leg.end))
      }
    }
  }
})
