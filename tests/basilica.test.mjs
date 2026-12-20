import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Group, Raycaster, Texture, Vector3 } from 'three'
import { basilica } from '../src/art/basilica.ts'
import { altar } from '../src/art/fixtures.ts'
import { materials } from '../src/art/materials.ts'
import { cathedralRoof } from '../src/art/steeple.ts'
import { constrain, entryPier, veilPier } from '../src/game/layout.ts'
import { randomSource } from '../src/game/math.ts'

const m = materials(() => new Texture())
const gates = { doors: true, veil: true, lift: 0, sluice: true }

test('the cross seats in its socket above the highest roof capping', () => {
  const roof = new Group()
  const cross = cathedralRoof(roof, m, m.glass)
  roof.updateMatrixWorld(true)
  const bounds = new Box3().setFromObject(cross, true)
  const plinth = new Box3(), ridge = new Box3()
  for (const part of cross.parent.children) if (part.isMesh) plinth.expandByObject(part, true)
  for (const part of roof.children) if (part.isMesh) ridge.expandByObject(part, true)
  assert.ok(bounds.min.y > ridge.max.y + .75, 'shaft must clear the ridge')
  assert.ok(Math.abs(bounds.min.y - plinth.max.y) < .04, 'shaft must sit on the socket')
})

test('church shell closes around the arches and keeps both entrances clear', () => {
  const church = new Group(), clock = { value: 0 }
  const hero = { x: 0, z: -5 }
  const update = basilica(church, new Group(), m, { stone: m.stone, slate: m.cut }, clock,
    { hero, gates, doorProgress: 1 })
  update({ x: 0, z: -1 })
  church.updateMatrixWorld(true)
  const solids = []
  church.traverseVisible(part => {
    if (part.isMesh && !part.material.transparent) solids.push(part)
  })
  const hit = (x, y, z, dx, dy, dz) => {
    const ray = new Raycaster(new Vector3(x, y, z), new Vector3(dx, dy, dz))
    return ray.intersectObjects(solids, false)[0]?.distance ?? Infinity
  }
  // Sightlines through the old open narthex, west jamb and gable seams.
  assert.ok(hit(0, 2, -4, 1, 0, 0) < 15)
  assert.ok(hit(0, 2, -6.95, -1, 0, 0) < 15.5)
  assert.ok(hit(0, 15.6, -5, -1, 0, 0) < 15.5)
  assert.ok(hit(0, 20, -5, 0, 0, 1) < 5.5)
  assert.ok(hit(0, 20, -25, 0, 1, 0) < 4)
  for (const y of [.35, 1.42]) {
    assert.ok(hit(0, y, 4, 0, 0, -1) > 36, 'shortcut to nave')
    assert.ok(hit(-22, y, -4.5, 1, 0, 0) > 22, 'side entrance')
    assert.ok(hit(-16.63, y, -42, 0, 0, 1) > 40, 'west cloister')
    assert.ok(hit(-24, y, -42, 1, 0, 0) > 21, 'lift approach')
  }
})

test('the flared porch piers stop movement while leaving the centre path open', () => {
  for (const sign of [-1, 1]) {
    for (const [pier, start, end] of [[entryPier, 1.36, 1.3], [veilPier, -7, -7.1]]) {
      const p = { x: sign * pier.x, z: end }
      constrain(p, { x: p.x, z: start }, gates)
      assert.equal(p.z, start)
      p.x = sign * 1.81
      p.z = end
      constrain(p, { x: p.x, z: start }, gates)
      assert.equal(p.z, end)
    }
  }
})

test('every altar candle rests on its own tread or on the table', () => {
  const root = new Group()
  altar(root, m, randomSource(173))
  root.updateMatrixWorld(true)
  const surfaces = root.children.filter(part => part.material === m.cut)
  let count = 0
  root.traverse(part => {
    if (part.geometry?.type !== 'CylinderGeometry') return
    const { height, radiusBottom } = part.geometry.parameters
    const origin = part.getWorldPosition(new Vector3())
    origin.y += .01 - height / 2
    for (const sign of [-1, 1]) {
      const edge = origin.clone().add(new Vector3(sign * radiusBottom, 0, sign * radiusBottom))
      const hit = new Raycaster(edge, new Vector3(0, -1, 0)).intersectObjects(surfaces, false)[0]
      assert.ok(hit && Math.abs(hit.distance - .01) < .002, 'unsupported candle at ' + edge.toArray())
    }
    count++
  })
  assert.ok(count > 0)
})
