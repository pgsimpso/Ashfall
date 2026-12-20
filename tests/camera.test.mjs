import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, MeshStandardMaterial, PerspectiveCamera, Raycaster, Vector3 } from 'three'
import { doorPair, doorVisible, rail, stairs } from '../src/art/construction.ts'
import { pumpHouse } from '../src/art/pumpHouse.ts'
import { shell } from '../src/art/vault.ts'
import { Duel } from '../src/game/duel.ts'
import { battleBoundary, enemies, floorAt, roadPack } from '../src/game/layout.ts'
import { tick } from '../src/game/moves.ts'
import { descent } from '../src/game/stairs.ts'
import { ChaseCamera } from '../src/view/camera.ts'
import { Sightline } from '../src/view/sightline.ts'

test('the shoulder view keeps both fighters on screen when sprinting around the nave', () => {
  for (const aspect of [21 / 9, 16 / 9, 4 / 3, 9 / 20]) {
    const camera = new PerspectiveCamera(46, aspect, 0.065, 92)
    const chase = new ChaseCamera()
    const duel = new Duel()
    function check(actor, height) {
      const p = new Vector3(actor.x, height, actor.z).project(camera)
      assert.ok(Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && Math.abs(p.z) < 1,
        `Actor outside viewport at ${duel.elapsed.toFixed(2)}s with aspect ${aspect}`)
    }
    for (let frame = 0; frame < 60 * 10; frame++) {
      // Back up to the steps, circle the pillars, then roll in front of the fiend.
      const move = frame < 60 ? { forward: -1, right: 0, sprint: true }
        : { forward: frame > 340 ? 0.37 : 0, right: 1, sprint: true }
      if (frame === 350) duel.command('roll')
      duel.step(move)
      duel.step(move)
      chase.update(camera, duel, tick * 2, duel.elapsed, 0)
      camera.updateMatrixWorld()
      check(duel.hero, 1.15)
      check(duel.fiend, 2.26)
    }
  }
})

test('restarting clears the old arena angle, impact shake and combat zoom', () => {
  const camera = new PerspectiveCamera(46, 16 / 9, 0.065, 92)
  const chase = new ChaseCamera()
  const first = new Duel()
  chase.update(camera, first, 0, 0, 0)
  const original = camera.clone()
  for (let i = 0; i < 200; i++) first.step({ forward: 0.6, right: 1, sprint: false })
  chase.update(camera, first, tick, 1, 0)
  chase.kick(0.1)
  chase.update(camera, new Duel(), tick, 2, 0)
  assert.ok(camera.position.equals(original.position))
  assert.ok(camera.quaternion.equals(original.quaternion))
  assert.ok(camera.projectionMatrix.equals(original.projectionMatrix))
})

test('free camera rotates independently, movement follows it, and locking reacquires the enemy', () => {
  const camera = new PerspectiveCamera(46, 16 / 9, 0.065, 92)
  const chase = new ChaseCamera()
  const d = new Duel()
  chase.update(camera, d, 0, 0, 0)
  d.locked = false
  d.look(Math.PI / 2, 10)
  assert.ok(d.viewPitch < Math.PI / 2)
  d.look(0, -0.73)
  const start = { ...d.hero }
  for (let i = 0; i < 65; i++) {
    d.step({ forward: 1, right: 0, sprint: false })
    chase.update(camera, d, tick, i * tick, 0)
  }
  assert.ok(d.hero.x > start.x + 1)
  assert.equal(d.hero.z, start.z)
  assert.ok(camera.getWorldDirection(new Vector3()).x > 0.94)
  d.locked = true
  d.look(1, 0)
  assert.equal(d.viewYaw, Math.PI / 2)
  for (let i = 0; i < 44; i++) chase.update(camera, d, tick, i * tick, 0)
  camera.updateMatrixWorld()
  const marker = new Vector3(d.fiend.x, 1.6, d.fiend.z).project(camera)
  assert.ok(Math.abs(marker.x) < 0.6 && Math.abs(marker.y) < 0.6)
})

function onScreen(camera, actor, height) {
  const point = new Vector3(actor.x, height, actor.z).project(camera)
  assert.ok(point.toArray().every(v => Math.abs(v) < 1),
    'Outside view at ' + [actor.x, height, actor.z])
  return point
}

test('locking onto a pursuer orbits around the investigator even across the yaw seam', () => {
  const camera = new PerspectiveCamera(61, 9 / 20)
  const chase = new ChaseCamera()
  chase.district = true
  const duel = new Duel(1, 'hound')
  duel.locked = false
  Object.assign(duel.fiend, { x: duel.hero.x, z: duel.hero.z + 5 })
  chase.update(camera, duel, tick, 0, 0)
  duel.locked = true
  for (let i = 0; i < 45; i++) {
    duel.fiend.x -= .04
    chase.update(camera, duel, tick, tick * i, 0)
    camera.updateMatrixWorld()
    onScreen(camera, duel.hero, 1.4)
    assert.ok(camera.position.distanceTo(new Vector3(duel.hero.x, 1.4, duel.hero.z)) > 3)
  }
  onScreen(camera, duel.fiend, 1.1)
})

test('lock keeps the jaws, masks and bell crown in view at melee range against walls', () => {
  const gates = { doors: true, sluice: true, lift: 0, veil: true }
  for (const [id, x, z, dx, dz, top] of [
    ['road', 20, 14, 0, 1.87, 1.3], ['east', 44, -27, 0, .91, 2.1], ['west', -20, -40, 0, .91, 2.1],
    ['fiend', 16.45, -38.46, 1.17, 0, 3.45], ['bell', 8.82, -21.52, -1.39, 0, 4.5],
  ]) {
    const foe = enemies[id]
    const duel = new Duel(1, foe.kind)
    Object.assign(duel.hero, { x, z })
    Object.assign(duel.fiend, { x: x + dx, z: z + dz })
    for (const aspect of [16 / 9, 9 / 20]) {
      const camera = new PerspectiveCamera(61, aspect)
      const chase = new ChaseCamera()
      chase.district = true
      chase.update(camera, duel, 1, 1, 0)
      new Sightline().adjust(camera, duel.hero, foe.y, gates, tick, foe.kind)
      camera.updateMatrixWorld()
      onScreen(camera, duel.hero, .12)
      onScreen(camera, duel.fiend, top)
    }
  }
})

test('pack lock frames the group and eases both manual and automatic target changes', () => {
  for (const aspect of [16 / 9, 9 / 20]) {
    const camera = new PerspectiveCamera(61, aspect)
    const chase = new ChaseCamera()
    chase.district = true
    const duel = new Duel(1, 'hound', battleBoundary('road'), roadPack)
    Object.assign(duel.hero, { x: 13.78, z: 18.5, yaw: Math.PI / 2 })
    chase.update(camera, duel, 1, 0, 0)
    function track() {
      const old = camera.quaternion.clone()
      chase.update(camera, duel, tick, duel.elapsed, 0)
      camera.updateMatrixWorld()
      assert.ok(old.angleTo(camera.quaternion) < .15, 'jump during retarget')
      onScreen(camera, duel.hero, .55)
    }
    for (let i = 0; i < 3; i++) {
      duel.cycleTarget(1)
      for (let frame = 0; frame < 50; frame++) track()
      for (const foe of duel.foes) onScreen(camera, foe, 1.1)
      assert.ok(Math.abs(onScreen(camera, duel.fiend, 1.1).x) < .2)
    }
    const first = duel.fiend
    Object.assign(first, { x: duel.hero.x + 2, health: 1 })
    Object.assign(duel.foes[1], { x: 11, z: 17 })
    chase.update(camera, duel, 1, 0, 0)
    duel.command('light')
    for (let frame = 0; frame < 76; frame++) {
      duel.step()
      track()
    }
    assert.equal(first.health, 0)
    assert.notEqual(duel.fiend, first)
    onScreen(camera, duel.fiend, 1.1)
  }
})

test('free orbit clears the lift shaft, stair arch and both positions of the shortcut doors', () => {
  const room = new Group()
  const stone = new MeshStandardMaterial()
  const m = { stone, cut: stone, iron: stone, brass: stone, bronze: stone }
  shell(room, m)
  room.position.y = -9
  const entrance = new Group()
  const doors = doorPair(entrance, m, 0, 2.42, 4.7, stone)
  const camera = new PerspectiveCamera(61, 16 / 9)
  const ray = new Raycaster()
  const chase = new ChaseCamera()
  chase.district = true
  const duel = new Duel(1, 'roam')
  const gates = { doors: false, sluice: true, lift: -9, veil: false }
  function orbit(geometry, x, y, z, alongStairs = false) {
    geometry.updateMatrixWorld(true)
    Object.assign(duel.hero, { x, z })
    for (let i = 0; i < 32; i += alongStairs ? 16 : 1) for (const pitch of [-.56, -.2, .12, .45, .92]) {
      duel.viewYaw = i * Math.PI / 16
      duel.viewPitch = pitch
      chase.update(camera, duel, tick, 0, 0)
      new Sightline().adjust(camera, duel.hero, y, gates, tick)
      camera.updateMatrixWorld()
      const visible = geometry === entrance && gates.doors
        ? doors.filter(door => doorVisible(door.position.x, duel.hero, camera.position)) : [geometry]
      for (const height of alongStairs ? [.55, 1.14, 1.72] : [1.14, 1.72]) {
        ray.setFromCamera(onScreen(camera, duel.hero, height), camera)
        // The renderer translates the world vertically to keep the hero at zero.
        ray.near = camera.near / camera.getWorldDirection(new Vector3()).dot(ray.ray.direction)
        ray.far = camera.position.distanceTo(new Vector3(x, height, z))
        ray.ray.origin.y += y
        assert.equal(ray.intersectObjects(visible).length, 0, 'Obstructed at ' + [x, y, z, i, pitch])
      }
    }
  }
  for (let y = -9; y <= 0; y++) {
    gates.lift = y
    orbit(room, 0, y, -42)
  }
  orbit(room, 25, -8, -.33)
  orbit(room, 25, -5.25, 7)
  const street = new Group()
  pumpHouse(street, { ...m, candle: stone, black: stone })
  rail(street, m, [-10.6, -3, 40.53], [10.6, -3, 40.53], true)
  rail(street, m, [-24.45, 0, -44.2], [-24.45, 0, -1.1], true)
  orbit(street, -21, 0, -23)
  orbit(street, 25, -5.71875, 5.75)
  orbit(street, 27.36, -6.84375, 2.75)
  orbit(street, 0, -3, 37.6)
  const spillway = new Group()
  spillway.add(room, street)
  stairs(spillway, m, descent)
  // Face both ways along either handrail, including mid-roll at .55 m.
  for (const x of [22.7, 25, 27.3]) for (const z of [-1, 4, 7, 10, 12]) {
    orbit(spillway, x, floorAt({ x, z }, gates), z, true)
  }
  orbit(entrance, 0, 0, .58)
  orbit(entrance, 0, 0, -.58)
  gates.doors = true
  doors[0].rotation.y = -Math.PI / 2
  doors[1].rotation.y = Math.PI / 2
  orbit(entrance, 1.88, 0, .58)
  orbit(entrance, -1.88, 0, 2.4)
})
