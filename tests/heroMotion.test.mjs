import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, MeshStandardMaterial, Vector3 } from 'three'
import { investigator } from '../src/art/investigator.ts'
import { Duel } from '../src/game/duel.ts'
import { tick } from '../src/game/moves.ts'
import { gestureDuration } from '../src/game/parish.ts'
import { HeroMotion } from '../src/view/heroMotion.ts'

// Use the actual limbs, equipment and mantle without loading decal textures.
function createModel() {
  const mat = new MeshStandardMaterial()
  const materials = new Proxy({ map: () => null }, { get: (obj, key) => obj[key] ?? mat })
  globalThis.document = { createElement: () => ({ getContext: () => ({ fillText() {}, clearRect() {} }) }) }
  try {
    return investigator(new Group(), materials, { value: 0 })
  } finally {
    delete globalThis.document
  }
}
const model = createModel()
const world = group => group.getWorldPosition(new Vector3())

test('the investigator takes a knee and brings the lamp forward to inspect evidence', () => {
  const duel = new Duel(1, 'roam')
  Object.assign(duel.hero, { x: 0, z: 0, yaw: 0 })
  const motion = new HeroMotion()
  for (const inspect of [false, true]) {
    motion.update(model, duel, 0, tick, 0, { gesture: gestureDuration / 2, inspect })
    const lamp = world(model.lamp.lamp)
    assert.ok(world(model.legs[1].lower).y < 0.13)
    assert.ok(Math.abs(world(model.legs[0].end).y - 0.106) < 0.001)
    assert.ok(lamp.y > 0.21 && lamp.y < 0.34)
    assert.ok(inspect ? lamp.z < -0.74 : lamp.z > -0.5)
    assert.ok(world(model.axe.edge).y > 0)
  }
  motion.update(model, duel, gestureDuration, tick, 0)
  assert.ok(world(model.pelvis).y > 0.9)
})

test('both boots stay planted through ground contact at walking and sprint speeds', () => {
  for (const sprint of [false, true]) {
    const duel = new Duel(1, 'roam', () => {})
    const motion = new HeroMotion()
    const stride = () => {
      duel.step({ right: 0, forward: 1, sprint })
      motion.update(model, duel, duel.elapsed, tick, 0)
    }
    for (let i = 0; i < 100; i++) stride()
    const sides = new Set()
    for (let i = 0; i < 90; i++) {
      stride()
      const side = motion.gait.step
      if (!side) continue
      sides.add(side)
      const boot = model.legs[side > 0 ? 1 : 0].end
      const plant = world(boot)
      for (let j = 0; j < 12; j++) {
        stride()
        assert.ok(world(boot).distanceTo(plant) < 0.003)
      }
    }
    assert.equal(sides.size, 2)
  }
})

test('buffered swings and dodge continue from the last pose without crossing the air pack', () => {
  const duel = new Duel(1, 'roam', () => {})
  const motion = new HeroMotion()
  const cloth = model.chest.children.find(child => child.isMesh && child.material.vertexColors)
  const vertices = cloth.geometry.getAttribute('position')
  const moves = []
  for (let i = 0; i < 220; i++) {
    if ([2, 30, 80].includes(i)) duel.command('light')
    if (i === 140) duel.command('roll')
    const previous = world(model.axe.edge)
    duel.step()
    motion.update(model, duel, 1200 + duel.elapsed, tick, 0)
    if (duel.events.some(event => event.kind === 'action')) {
      moves.push(duel.hero.action)
      assert.ok(world(model.axe.edge).distanceTo(previous) < 0.13, duel.hero.action)
    }
    for (let v = 0; v < vertices.count; v++) {
      assert.ok(vertices.getX(v) < -0.1 || vertices.getZ(v) >= 0.47)
    }
    duel.events.length = 0
  }
  assert.deepEqual(moves, ['light', 'return', 'cleave', 'roll'])
})

test('the axe edge and helmet clear the floor in each dodge direction', () => {
  for (let i = 0; i < 8; i++) {
    const yaw = i * Math.PI / 4
    const duel = new Duel(1, 'roam')
    duel.hero.yaw = 0
    const motion = new HeroMotion()
    duel.command('roll')
    do {
      duel.step({ right: Math.sin(yaw), forward: Math.cos(yaw), sprint: false })
      motion.update(model, duel, duel.elapsed, tick, 0)
      assert.ok(world(model.axe.edge).y > 0)
      assert.ok(model.head.localToWorld(new Vector3(0, 0.235, 0)).y > 0.16)
      duel.events.length = 0
    } while (duel.hero.action)
  }
})
