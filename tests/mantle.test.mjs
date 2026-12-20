import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, MeshStandardMaterial, Vector3 } from 'three'
import { mantle } from '../src/art/gear.ts'
import { investigator } from '../src/art/investigator.ts'
import { Duel } from '../src/game/duel.ts'
import { tick } from '../src/game/moves.ts'
import { Parish } from '../src/game/parish.ts'
import { descent, steps } from '../src/game/stairs.ts'
import { HeroMotion } from '../src/view/heroMotion.ts'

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

function wearingMantle() {
  const body = new Group(), pelvis = new Group(), chest = new Group()
  body.add(pelvis)
  pelvis.add(chest)
  pelvis.position.y = .924
  const update = mantle(chest, { coat: new MeshStandardMaterial() })
  const points = chest.children[0].geometry.getAttribute('position')
  update(0, 0, 0, 0, 0)
  return { body, pelvis, chest, update, points }
}

test('a chest twist and lunge carry through the hem after the shoulders stop', () => {
  const actor = wearingMantle(), idle = wearingMantle()
  const { body, chest, points } = actor
  const seam = new Vector3().fromBufferAttribute(points, points.count - 1)
  const drift = []
  for (let frame = 1; frame <= 48; frame++) {
    const reach = Math.min(1, frame / 6)
    chest.rotation.set(-.2 * reach, .91 * reach, .09 * reach, 'YXZ')
    body.position.z = -.42 * reach
    for (const rig of [actor, idle]) rig.update(0, 1 / 60, 0, 0, 0)
    drift[frame] = points.getX(0) - idle.points.getX(0)
    assert.deepEqual(new Vector3().fromBufferAttribute(points, points.count - 1), seam)
    if (frame === 6) assert.ok(points.getZ(0) > idle.points.getZ(0) + .05)
  }
  assert.ok(drift[6] < -.08 && drift[9] < drift[6] - .005, 'hem stopped with the torso')
  assert.ok(Math.abs(drift[48]) < .003, 'wool did not settle')
})

test('a turn at 15 fps, a pause and a respawn do not kick the mantle', () => {
  const { body, chest, points, update } = wearingMantle()
  const prev = points.clone()
  for (let frame = 1; frame <= 18; frame++) {
    chest.rotation.y = Math.min(1, frame / 2)
    update(0, 1 / 15, 0, 0, 0)
    for (let i = 0; i < points.array.length; i++) assert.ok(Math.abs(points.array[i] - prev.array[i]) < .09)
    prev.copy(points)
  }
  for (const dt of [0, 75, 1 / 60]) {
    if (dt === 1 / 60) body.position.x += 19
    chest.rotation.y *= -1
    update(Math.PI, dt, 1, 1, 0)
    assert.ok(points.array.every((n, i) => n === prev.array[i]), 'discontinuity at dt ' + dt)
  }
  update(Math.PI, 1 / 60, 0, 0, 0)
  for (let i = 0; i < points.array.length; i++) assert.ok(Math.abs(points.array[i] - prev.array[i]) < .01)
})

test('the hanging edge stays above ground through a fall and remains clear of the pack', () => {
  const { pelvis, chest, points, update } = wearingMantle()
  const vertex = new Vector3()
  for (let i = 0; i <= 45; i++) {
    const f = i / 45
    pelvis.position.y = .924 - .56 * f
    pelvis.rotation.z = .31 * Math.sin(Math.PI * f)
    chest.rotation.set(.34 * f, -.62 * f, .17 * f, 'YXZ')
    update(0, 1 / 60, 0, 0, 0)
    chest.updateWorldMatrix(true, false)
    for (let j = 0; j < points.count; j++) {
      assert.ok(points.getX(j) < -.1 || points.getZ(j) >= .47)
      assert.ok(vertex.fromBufferAttribute(points, j).applyMatrix4(chest.matrixWorld).y >= 0)
    }
  }
})

function dressedActor() {
  const material = new MeshStandardMaterial()
  const materials = new Proxy({ map: () => null }, { get: (obj, key) => obj[key] ?? material })
  const actor = investigator(new Group(), materials, { value: 0 })
  const cape = actor.chest.children.find(child => child.isMesh && child.material.vertexColors)
  const points = cape.geometry.getAttribute('position'), vertex = new Vector3()
  function check(flight, ground = 0) {
    cape.updateWorldMatrix(true, false)
    for (let j = 0; j < points.count; j++) {
      vertex.fromBufferAttribute(points, j).applyMatrix4(cape.matrixWorld)
      assert.ok(vertex.y + ground >= (flight?.height(vertex.z) ?? 0), 'mantle cut through the ground')
      assert.ok(points.getX(j) < -.1 || points.getZ(j) >= .47)
    }
  }
  return { actor, check }
}

test('a banked roll keeps the mantle above the uphill treads on both stairways', () => {
  const { actor, check } = dressedActor()
  for (const [flight, yaw] of [[steps, 3 * Math.PI / 8], [descent, -3 * Math.PI / 8]]) {
    const game = new Parish(), motion = new HeroMotion()
    game.duel.viewYaw = yaw
    Object.assign(game.hero, { x: flight.x, z: (flight.z1 + flight.z2) / 2, yaw })
    game.command('roll')
    for (let i = 0; i < 48; i++) {
      game.step({ right: 0, forward: 1, sprint: false })
      if (i === 21) assert.equal(game.hero.action, 'roll')
      motion.update(actor, game.duel, i * tick, tick, 0, game)
      game.duel.events.length = 0
      check(flight, game.height)
    }
  }
})

test('sprinting backwards into a locked roll tucks the mantle out of the way', () => {
  const { actor, check } = dressedActor()
  const duel = new Duel(1, 'roam', () => {}), motion = new HeroMotion()
  duel.locked = true
  Object.assign(duel.hero, { x: 0, z: 0, yaw: 0 })
  Object.assign(duel.fiend, { x: 0, z: -3, yaw: Math.PI })
  const angle = Math.PI + .123
  for (let i = 0; i < 90; i++) {
    if (i === 42) duel.command('roll')
    duel.step({ right: Math.sin(angle), forward: Math.cos(angle), sprint: true })
    if (i === 56) assert.equal(duel.hero.action, 'roll')
    motion.update(actor, duel, i * tick, tick, 0)
    duel.events.length = 0
    check()
  }
})
