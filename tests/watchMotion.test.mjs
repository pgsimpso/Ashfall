import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene, Texture, Vector3 } from 'three'
import { materials } from '../src/art/materials.ts'
import { Duel } from '../src/game/duel.ts'
import { ramp } from '../src/game/math.ts'
import { attacks } from '../src/game/moves.ts'
import { createWatch } from '../src/view/watchMotion.ts'

const world = node => node.getWorldPosition(new Vector3())

test('the guards plant a boot through impact, follow through and connect the hooked return', () => {
  for (const choir of [false, true]) {
    const { model, update } = createWatch(new Scene(), materials(() => new Texture()), { value: 0 }, choir)
    const d = new Duel(1, choir ? 'choir' : 'watch')
    const f = d.fiend
    f.x = f.yaw = 0
    let previous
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
      if (f.followUp) previous = draw(.36)
    }
  }
})
