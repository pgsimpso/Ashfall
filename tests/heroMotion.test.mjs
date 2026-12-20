import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, MeshStandardMaterial, Vector3 } from 'three'
import { investigator } from '../src/art/investigator.ts'
import { Duel } from '../src/game/duel.ts'
import { actions, tick } from '../src/game/moves.ts'
import { gestureDuration, Parish } from '../src/game/parish.ts'
import { descent, steps } from '../src/game/stairs.ts'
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

test('boots land on the actual treads walking up, down and across each flight', () => {
  for (const flight of [steps, descent]) for (const yaw of [0, Math.PI, Math.PI / 2]) {
    const game = new Parish()
    const motion = new HeroMotion()
    game.duel.viewYaw = yaw
    Object.assign(game.hero, { yaw, x: flight.x - 1.6 * Math.sin(yaw), z: (flight.z1 + flight.z2) / 2 })
    const planted = new Set()
    for (let i = 0; i < 120; i++) {
      game.step({ right: 0, forward: 1, sprint: false })
      motion.update(model, game.duel, i * tick, tick, 0, game)
      if (i < 33) continue
      const edge = world(model.axe.edge)
      assert.ok(edge.y + game.height > flight.height(edge.z), 'axe struck a tread')
      for (const [index, leg] of model.legs.entries()) {
        const side = 2 * index - 1
        let gap = Infinity
        for (const z of [-.206, .075]) {
          const sole = leg.end.localToWorld(new Vector3(0, -.106, z))
          gap = Math.min(gap, sole.y + game.height - flight.height(sole.z))
        }
        assert.ok(gap > -.013, 'boot passed through a tread')
        if (motion.gait.step === side) {
          assert.ok(gap < .018, 'footfall above the tread')
          planted.add(side)
        }
      }
    }
    assert.equal(planted.size, 2)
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
    // The roll now travels over 13 cm on its first simulation tick. Measure
    // the motion of the axe relative to its wielder.
    const previous = world(model.axe.edge).sub(world(model.root))
    duel.step()
    motion.update(model, duel, 1200 + duel.elapsed, tick, 0)
    if (duel.events.some(event => event.kind === 'action')) {
      moves.push(duel.hero.action)
      assert.ok(world(model.axe.edge).sub(world(model.root)).distanceTo(previous) < 0.13, duel.hero.action)
    }
    for (let v = 0; v < vertices.count; v++) {
      assert.ok(vertices.getX(v) < -0.1 || vertices.getZ(v) >= 0.47)
    }
    duel.events.length = 0
  }
  assert.deepEqual(moves, ['light', 'return', 'cleave', 'roll'])
})

// The low point moves from the blade to the pommel loop on diagonal rolls.
const solids = []
for (const group of [model.right.end, model.head]) {
  group.traverse(child => {
    if (child.isMesh && !child.material.transparent) solids.push(child)
  })
}

function clearance(flight, ground = 0) {
  model.root.updateMatrixWorld(true)
  const vertex = new Vector3()
  let lowest = Infinity
  for (const mesh of solids) {
    const points = mesh.geometry.getAttribute('position')
    for (let j = 0; j < points.count; j++) {
      vertex.fromBufferAttribute(points, j).applyMatrix4(mesh.matrixWorld)
      const floor = flight ? flight.height(vertex.z) - ground : 0
      lowest = Math.min(lowest, vertex.y - floor)
    }
  }
  return lowest
}

test('the entire axe and helmet clear the floor in each dodge direction', () => {
  for (let i = 0; i < 16; i++) {
    const yaw = i * Math.PI / 8
    const duel = new Duel(1, 'roam')
    duel.hero.yaw = 0
    const motion = new HeroMotion()
    duel.command('roll')
    do {
      duel.step({ right: Math.sin(yaw), forward: Math.cos(yaw), sprint: false })
      motion.update(model, duel, duel.elapsed, tick, 0)
      const lowest = clearance()
      assert.ok(lowest > 0 && Number.isFinite(lowest), 'ground contact at ' + i * 22.5 + ' degrees')
      duel.events.length = 0
    } while (duel.hero.action)
  }
})

test('heavy swings, chained cleaves and rolls clear the treads on both flights', () => {
  for (const flight of [steps, descent]) {
    const uphill = flight.rise > 0 ? Math.PI : 0
    for (const yaw of [uphill, uphill + Math.PI / 4, Math.PI / 2, uphill + Math.PI]) {
      for (const command of ['heavy', 'light', 'roll']) {
        const game = new Parish()
        const motion = new HeroMotion()
        game.duel.viewYaw = yaw
        Object.assign(game.hero, { x: flight.x, z: (flight.z1 + flight.z2) / 2, yaw })
        const moves = new Set()
        let closest = Infinity
        for (let i = 0; i < 160; i++) {
          if (!i || (command === 'light' && (i === 28 || i === 78))) game.command(command)
          game.step({ right: 0, forward: 1, sprint: false })
          if (!game.hero.action) break
          moves.add(game.hero.action)
          motion.update(model, game.duel, i * tick, tick, 0, game)
          game.duel.events.length = 0
          const gap = clearance(flight, game.height)
          assert.ok(gap > 0, `${game.hero.action} at ${i} on flight ${flight.x}, yaw ${yaw}, gap ${gap}`)
          const { action, time } = game.hero
          if ((action === 'heavy' || action === 'cleave') && time > actions[action].contact) {
            closest = Math.min(closest, gap)
          }
        }
        assert.deepEqual([...moves], command === 'light' ? ['light', 'return', 'cleave'] : [command])
        if (yaw === uphill && command !== 'roll') assert.ok(closest < .2, 'uphill strike stopped too high')
      }
    }
  }
})
