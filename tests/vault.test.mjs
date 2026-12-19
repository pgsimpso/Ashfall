import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, MeshStandardMaterial, PerspectiveCamera, Raycaster, Vector3 } from 'three'
import { shell } from '../src/art/vault.ts'
import { Sightline } from '../src/view/sightline.ts'

test('solid cistern masonry closes the horizon around both decks and the lift', () => {
  const room = new Group()
  const stone = new MeshStandardMaterial()
  shell(room, { stone, cut: stone, iron: stone, brass: stone })
  room.updateMatrixWorld(true)
  const ray = new Raycaster()
  for (const [x,z] of [[25,-8],[25,-24],[36,-8],[35,-24],[44,-17],[25,-42],[8,-42],[0,-42]]) {
    ray.ray.origin.set(x, 1.7, z)
    for (let i = 0; i < 64; i++) {
      const a = i * Math.PI / 32
      ray.ray.direction.set(Math.cos(a), 0, Math.sin(a))
      assert.ok(ray.intersectObject(room).length, 'gap at ' + [x, z, a])
    }
    if (x > 3) {
      ray.ray.direction.set(0, 1, 0)
      assert.ok(ray.intersectObject(room).length, 'missing roof at ' + [x, z])
    }
  }
})

test('the lift, front doors, stair cheeks and parked truck cannot hide the player', () => {
  const camera = new PerspectiveCamera(61, 1.77, .065, 180)
  const gates = { doors: false, sluice: true, lift: -9, veil: false }
  for (const [x,y,z,yaw] of [[0,-9,-42,Math.PI/2], [0,0,1,Math.PI], [25,-6,5,-Math.PI/2], [-2,-3,28,Math.PI/2]]) {
    const position = { x, z }
    camera.position.set(x - Math.sin(yaw) * 4.57, 1.8, z + Math.cos(yaw) * 4.57)
    camera.rotation.set(-.1, -yaw, 0, 'YXZ')
    new Sightline().adjust(camera, position, y, gates, 1 / 60)
    camera.updateMatrixWorld(true)
    const subject = new Vector3(x,1.12,z)
    assert.ok(camera.position.distanceTo(subject) < 3.45)
    assert.ok(camera.near > .3)
    assert.ok(Math.abs(subject.project(camera).z) < 1)
  }
})
