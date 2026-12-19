import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Group, MeshStandardMaterial, Vector3 } from 'three'
import { batch } from '../src/art/model.ts'
import { spillways } from '../src/art/outlets.ts'
import { pipework } from '../src/art/services.ts'
import { floorAt } from '../src/game/layout.ts'

test('pipe banks and spillway grates clear both Forebay bridges and every low deck', () => {
  const deck = new Group()
  const iron = new MeshStandardMaterial()
  pipework(deck, { iron, bronze: iron })
  spillways(deck, { iron, bronze: iron, brass: iron, steel: iron, stone: iron, cut: iron, black: iron })
  batch(deck)
  deck.position.y = -9
  deck.updateMatrixWorld(true)
  const gates = { doors: true, sluice: true, lift: -9, veil: true }
  const p = new Vector3()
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
