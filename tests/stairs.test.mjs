import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Group, MeshStandardMaterial, Raycaster, Vector3 } from 'three'
import { stairs } from '../src/art/construction.ts'
import { fireHose } from '../src/art/floodline.ts'
import { pumpHouse } from '../src/art/pumpHouse.ts'
import { shell } from '../src/art/vault.ts'
import { areaAt } from '../src/game/layout.ts'
import { descent, steps } from '../src/game/stairs.ts'

const m = Object.fromEntries(['cut','stone','iron','brass','bronze','black','candle']
  .map(name => [name, new MeshStandardMaterial({ name })]))

test('both flights have level treads and every handrail foot lands on stone', () => {
  for (const flight of [steps, descent]) {
    const room = new Group()
    stairs(room, m, flight)
    room.updateMatrixWorld(true)
    const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0))
    for (let i = 0; i < flight.count; i++) {
      const z = flight.z1 + (i + .5) * flight.run
      ray.ray.origin.set(flight.x, 3, z)
      const hit = ray.intersectObject(room)[0]
      assert.ok(Math.abs(hit.point.y - flight.height(z)) < .001)
    }
    const feet = room.children.filter(part => part.material === m.iron && part.geometry.parameters.height < .1)
    assert.ok(feet.length >= 10)
    for (const foot of feet) {
      const bottom = new Box3().setFromObject(foot).min.y
      assert.ok(Math.abs(bottom - flight.height(foot.position.z)) < .001)
    }
  }
})

test('the brass handrails clear the retaining walls and lamps sit on the coping', () => {
  const stairsRoom = new Group(), exterior = new Group(), deck = new Group()
  stairs(stairsRoom, m, descent)
  deck.position.y = -9
  exterior.add(deck)
  shell(deck, m)
  pumpHouse(exterior, m)
  exterior.updateMatrixWorld(true)
  const rails = stairsRoom.children.filter(part => part.material === m.brass)
  assert.ok(rails.length >= 4)
  // Follow the actual slope and the outside of the tube. Axis-aligned
  // bounds alone would treat the open archway as solid masonry.
  for (const rail of rails) {
    const dir = new Vector3(0, 1, 0).applyQuaternion(rail.quaternion)
    const length = rail.geometry.parameters.height
    for (const offset of [-.05, 0, .05]) {
      const start = rail.position.clone().addScaledVector(dir, -length / 2)
      start.x += offset
      const ray = new Raycaster(start, dir, 0, length)
      assert.equal(ray.intersectObject(exterior).length, 0)
    }
  }
  const lamps = []
  exterior.traverse(part => {
    if (part.material === m.candle) lamps.push(part.parent)
  })
  assert.equal(lamps.length, 8)
  for (const lamp of lamps) {
    const foot = new Box3().setFromObject(lamp).min.y
    const point = lamp.getWorldPosition(new Vector3())
    const hit = new Raycaster(point, new Vector3(0, -1, 0)).intersectObject(deck)[0]
    assert.ok(Math.abs(hit.point.y - foot) < .001, 'unseated lamp at z=' + point.z)
  }
})

test('hose lies flat on the walkable street and bears on every descending tread', () => {
  const vertices = fireHose(new Group(), m).geometry.getAttribute('position')
  const clearance = Array(descent.count).fill(Infinity)
  for (let i = 0; i < vertices.count; i++) {
    const z = vertices.getZ(i), gap = vertices.getY(i) - descent.height(z)
    assert.ok(gap >= -.001, 'buried hose at z=' + z)
    if (areaAt({ x: vertices.getX(i), z }, {}) === 'street') {
      assert.ok(gap < .07, 'hanging hose crosses the walkable street at z=' + z)
    }
    if (z < descent.z1 || z >= descent.z2) continue
    const step = Math.floor((z - descent.z1) / descent.run)
    clearance[step] = Math.min(clearance[step], gap)
  }
  clearance.forEach((gap, i) => assert.ok(gap < .005, 'floating hose on step ' + i))
})
