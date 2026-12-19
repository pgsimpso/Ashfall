import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, MeshStandardMaterial } from 'three'
import { mantle } from '../src/art/gear.ts'

test('cloth stays outside the air pack and has bounded motion late in a session', () => {
  const root = new Group()
  const update = mantle(root, { coat: new MeshStandardMaterial() })
  assert.equal(root.children.length, 1)
  const positions = root.children[0].geometry.getAttribute('position')
  // Restart movement after 20 minutes of idling, then reverse and stop.
  update(0, 1200, 0, 0, 0)
  const prev = positions.clone()
  let peak = 0
  for (let f = 0; f < 180; f++) {
    update(f < 60 ? 0 : Math.PI, 1 / 60, f < 120 ? 1 : 0, f < 60 ? 1 : -1, 0)
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i), z = positions.getZ(i)
      if (z < .47) assert.ok(x < -.1, 'cape crossed into the cylinder and straps')
      peak = Math.max(peak, Math.abs(x - prev.getX(i)), Math.abs(positions.getY(i) - prev.getY(i)),
        Math.abs(z - prev.getZ(i)))
    }
    prev.copy(positions)
  }
  assert.ok(peak < .07, 'cloth jumped ' + peak + ' metres in a frame')
})
