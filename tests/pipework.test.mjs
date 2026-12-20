import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Group, MeshStandardMaterial, Vector3 } from 'three'
import { batch } from '../src/art/model.ts'
import { pumpRails } from '../src/art/cistern.ts'
import { spillways } from '../src/art/outlets.ts'
import { pipework } from '../src/art/services.ts'
import { floorAt } from '../src/game/layout.ts'

test('deck rails meet at the junctions and keep clear of the route', () => {
  const deck = new Group(), brass = new MeshStandardMaterial()
  pumpRails(deck, { brass, iron: new MeshStandardMaterial() })
  const gates = { doors: true, sluice: true, lift: -9, veil: true }
  assert.equal(floorAt({ x: 20, z: -3.1 }, gates), undefined, 'wall beside stair')
  assert.equal(floorAt({ x: 25, z: -3.1 }, gates), -9, 'stair opening')
  const corners = new Map()
  for (const part of deck.children) {
    if (part.material !== brass || part.position.y < 1) continue
    const at = u => part.localToWorld(new Vector3(0, (u - .5) * part.geometry.parameters.height, 0))
    for (const endpoint of [at(0), at(1)]) {
      const key = [endpoint.x.toFixed(2), endpoint.z.toFixed(2)].join()
      corners.set(key, (corners.get(key) ?? 0) + 1)
    }
    for (let i = 0; i <= 24; i++) {
      const { x, z } = at(i / 24)
      for (const [dx, dz] of [[.33, 0], [-.33, 0], [0, .33], [0, -.33]]) {
        assert.equal(floorAt({ x: x + dx, z: z + dz }, gates), undefined, 'blocked path at ' + [x, z])
      }
    }
  }
  // Only wall returns, gate jambs and the moving lift can break the run.
  const ends = [...corners.keys()].filter(key => corners.get(key) !== 2)
  assert.deepEqual(ends.sort(), ['18.56,-2.98', '31.44,-2.98', '15.00,-39.78', '15.00,-44.22',
    '14.40,-39.78', '14.40,-44.22', '2.34,-39.78', '2.34,-44.22'].sort())
})

test('pipe banks and spillway grates clear both Forebay bridges and every low deck', () => {
  const deck = new Group()
  const iron = new MeshStandardMaterial()
  pipework(deck, { iron, bronze: iron })
  // The western pipes used to pass through a pier and emerge on the
  // street side of the intake. Check the rigid parts before batching.
  deck.updateMatrixWorld(true)
  const p = new Vector3()
  for (const part of deck.children) {
    const vertices = part.geometry.attributes.position
    for (let i = 0; i < vertices.count; i++) {
      p.fromBufferAttribute(vertices, i).applyMatrix4(part.matrixWorld)
      assert.ok(p.z < -1.6, 'pipe protrudes outside intake')
      if (p.x > 20 || p.y > 7) continue
      for (const z of [-15.9, -31.17]) {
        assert.ok(Math.hypot(p.x - 16.1, p.z - z) > 1.07, 'pipe through pier')
      }
    }
  }
  spillways(deck, { iron, bronze: iron, brass: iron, steel: iron, stone: iron, cut: iron, black: iron })
  batch(deck)
  deck.position.y = -9
  deck.updateMatrixWorld(true)
  const gates = { doors: true, sluice: true, lift: -9, veil: true }
  const crossings = [-8, -24].map(z => new Box3(new Vector3(31, -9, z - 2), new Vector3(40, -4, z + 2)))
  const overhead = [0, 0]
  for (const part of deck.children) {
    const vertices = part.geometry.attributes.position
    for (let i = 0; i < vertices.count; i++) {
      p.fromBufferAttribute(vertices, i).applyMatrix4(part.matrixWorld)
      for (const [n, zone] of crossings.entries()) {
        assert.ok(!zone.containsPoint(p), 'blocked bridge ' + n)
        if (p.x >= 31 && p.x <= 40 && p.z >= zone.min.z && p.z <= zone.max.z && p.y > zone.max.y) overhead[n]++
      }
      for (const [dx, dz] of [[0, 0], [.37, 0], [-.37, 0], [0, .37], [0, -.37]]) {
        const y = floorAt({ x: p.x + dx, z: p.z + dz }, gates)
        if (y !== undefined && p.y >= y - .01 && p.y < y + 2.42) {
          assert.fail('pipe or spillway intersects a walkable floor at ' + p.toArray())
        }
      }
    }
  }
  assert.ok(overhead.every(count => count > 100))
})
