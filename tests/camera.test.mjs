import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, MeshStandardMaterial, PerspectiveCamera, Raycaster, Vector3 } from 'three'
import { doorPair, doorVisible, rail, stairs } from '../src/art/construction.ts'
import { pumpHouse } from '../src/art/pumpHouse.ts'
import { shell } from '../src/art/vault.ts'
import { Duel } from '../src/game/duel.ts'
import { enemies, floorAt } from '../src/game/layout.ts'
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

test('solo melee keeps both silhouettes large and separated on phones and wide screens', () => {
  for (const aspect of [16 / 9, 9 / 20]) for (const kind of ['watch', 'choir', 'hound']) {
    const duel = new Duel(1, kind)
    Object.assign(duel.fiend, { x: duel.hero.x, z: duel.hero.z - 1.9 })
    const camera = new PerspectiveCamera(61, aspect)
    const chase = new ChaseCamera()
    chase.district = true
    chase.update(camera, duel, 1, 1, 0)
    camera.updateMatrixWorld()
    const boots = onScreen(camera, duel.hero, .1), helmet = onScreen(camera, duel.hero, 1.9)
    const target = onScreen(camera, duel.fiend, 1)
    // NDC spans two units. Measure both dimensions relative to frame height.
    assert.ok((helmet.y - boots.y) / 2 > (aspect < 1 ? .25 : .34))
    assert.ok((target.x - helmet.x) * aspect / 2 > (aspect < 1 ? .12 : .22))
  }
})

test('locked impacts follow the cut, rebound once and respect reduced motion', () => {
  function kick(action, time = 1, reduced = false) {
    const duel = new Duel(1, 'watch')
    const camera = new PerspectiveCamera(61, 16 / 9)
    const chase = new ChaseCamera()
    chase.district = true
    chase.reducedMotion = reduced
    chase.update(camera, duel, 1, time, 0)
    const rest = camera.rotation.clone(), fov = camera.fov
    chase.kick(action === 'heavy' ? .091 : .048, action)
    const frames = []
    for (let i = 0; i <= 30; i++) {
      chase.update(camera, duel, 1 / 60, time + i / 60, 0)
      const pitch = camera.rotation.x - rest.x, yaw = camera.rotation.y - rest.y
      assert.ok(Math.hypot(pitch, yaw) < .035)
      assert.ok(Math.abs(camera.fov - fov) < 1)
      frames.push([pitch, yaw])
    }
    assert.ok(Math.hypot(...frames[30]) < .0001)
    return frames
  }
  const light = kick('light'), heavy = kick('heavy')
  assert.deepEqual(light, kick('light', 7.13))
  assert.ok(light[0][1] > 0 && kick('return')[0][1] < 0)
  assert.ok(heavy[0][0] < -light[0][1] && heavy[0][1] === 0)
  assert.ok(heavy[7][0] > 0 && light[7][1] < 0)
  assert.ok(kick('heavy', 1, true).every(([pitch, yaw]) => !pitch && !yaw))
})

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

const gates = { doors: false, sluice: false, lift: -9, veil: false }

test('an alert and a kill leave the unlocked view under player control', () => {
  const camera = new PerspectiveCamera(61, 16 / 9)
  const chase = new ChaseCamera()
  chase.district = true
  const duel = Duel.world(gates)
  Object.assign(duel.hero, { x: 17.9, z: 18.5, yaw: Math.PI / 2 })
  duel.viewYaw = -1.2
  duel.fiend.health = 1
  duel.command('light')
  const initial = duel.fiend
  for (let frame = 0; frame < 40; frame++) {
    duel.look(.02, -.002)
    duel.step()
    chase.update(camera, duel, tick, duel.elapsed, 0)
    assert.equal(duel.locked, false)
    assert.equal(camera.rotation.y, -duel.viewYaw)
    assert.equal(camera.rotation.x, -duel.viewPitch)
    assert.equal(camera.fov, 61)
  }
  assert.equal(initial.health, 0)
  assert.ok(duel.foes.some(foe => foe.alerted && foe.health > 0))
})

test('pack lock frames the group and eases both manual and automatic target changes', () => {
  for (const aspect of [16 / 9, 9 / 20]) {
    const camera = new PerspectiveCamera(61, aspect)
    const chase = new ChaseCamera()
    chase.district = true
    const duel = Duel.world(gates)
    Object.assign(duel.hero, { x: 13.78, z: 18.5, yaw: Math.PI / 2 })
    assert.ok(duel.acquire())
    const pack = duel.foes.filter(foe => foe.kind === 'hound')
    for (const foe of pack) foe.alerted = true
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
      for (const foe of pack) onScreen(camera, foe, 1.1)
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

test('portrait melee leaves room for both flankers and eases in when they fall', () => {
  const camera = new PerspectiveCamera(61, 9 / 20), chase = new ChaseCamera()
  chase.district = true
  const duel = Duel.world(gates)
  Object.assign(duel.hero, { x: 18.13, z: 18.5, yaw: Math.PI / 2 })
  assert.ok(duel.acquire())
  const pack = duel.foes.filter(foe => foe.kind === 'hound')
  for (const foe of pack) foe.alerted = true
  chase.update(camera, duel, 1, 0, 0)
  camera.updateMatrixWorld()
  for (const foe of pack) assert.ok(Math.abs(onScreen(camera, foe, 1.1).x) < .84)
  const wide = camera.fov, eye = camera.position.clone()
  for (const foe of pack) if (foe !== duel.fiend) foe.health = 0
  chase.update(camera, duel, 1 / 60, 0, 0)
  assert.ok(camera.position.distanceTo(eye) < .1)
  assert.ok(wide - camera.fov < .5)
  chase.update(camera, duel, 1, 0, 0)
  assert.ok(wide - camera.fov > 5)
})

test('a mixed chase can switch uphill and downhill without reapplying camera collision', () => {
  for (const aspect of [16 / 9, 9 / 20]) {
    const camera = new PerspectiveCamera(61, aspect)
    const chase = new ChaseCamera(), sight = new Sightline()
    chase.district = true
    const duel = Duel.world(gates)
    const hound = duel.fiend, fiend = duel.foes.find(f => f.kind === 'fiend')
    for (const other of duel.foes) if (other !== hound && other !== fiend) other.health = 0
    Object.assign(duel.hero, { x: 27.26, z: 5 })
    Object.assign(hound, { x: 27.26, z: 8.8, alerted: true })
    Object.assign(fiend, { x: 25, z: 1.2 })
    assert.ok(duel.acquire())
    assert.equal(duel.fiend, hound)
    const height = duel.height(duel.hero)
    function draw(dt) {
      chase.update(camera, duel, dt, 0, 0)
      sight.adjust(camera, duel.hero, height, gates, dt, duel.kind)
      camera.updateMatrixWorld()
      onScreen(camera, duel.hero, .55)
    }
    draw(1)
    const solo = camera.fov
    fiend.alerted = true
    draw(1)
    assert.ok(camera.fov > solo + 5)
    for (const target of [fiend, hound]) {
      duel.cycleTarget(1)
      assert.equal(duel.fiend, target)
      const old = camera.position.clone()
      draw(tick)
      assert.ok(camera.position.distanceTo(old) < .15)
      for (let frame = 0; frame < 60; frame++) draw(tick)
      const aim = duel.height(target) - height + (target === fiend ? 1.55 : .93)
      assert.ok(Math.abs(onScreen(camera, target, aim).y) < .6)
    }
    Object.assign(fiend, { x: 25, z: -6 })
    draw(1)
    assert.ok(Math.abs(camera.fov - solo) < .1)
  }
})

test('portrait lock keeps both fighters in frame when the spillway rails slide the camera', () => {
  for (const aspect of [9 / 20, 9 / 19.5]) for (const side of [-1, 1]) {
    const duel = Duel.world(gates)
    const camera = new PerspectiveCamera(61, aspect)
    const chase = new ChaseCamera(), sight = new Sightline()
    chase.district = true
    const h = duel.hero, hound = duel.fiend, watch = duel.foes.find(f => f.kind === 'watch')
    Object.assign(h, { x: 25 + 2 * side, z: side > 0 ? 2 : 7 })
    // Two metres away at 230 degrees on the right rail, 50 on the left.
    const position = { x: h.x - 1.532 * side, z: h.z + 1.286 * side, alerted: true }
    Object.assign(hound, position)
    assert.ok(duel.acquire())
    for (const target of [hound, watch]) {
      if (target === watch) {
        Object.assign(watch, position)
        duel.cycleTarget(1)
        hound.health = 0
      }
      assert.equal(duel.fiend, target)
      for (let frame = 0; frame < 150; frame++) {
        const old = camera.quaternion.clone()
        chase.update(camera, duel, 1 / 60, frame / 60, 0)
        sight.adjust(camera, h, duel.height(h), gates, 1 / 60, duel.kind)
        camera.updateMatrixWorld()
        if (target === watch && !frame) assert.ok(old.angleTo(camera.quaternion) < .03)
        onScreen(camera, h, .12)
        onScreen(camera, h, 1.88)
        onScreen(camera, target, duel.height(target) - duel.height(h) + 1.1)
      }
    }
  }
})

test('running across the spillway landing eases the stair wall correction without delaying look', () => {
  const camera = new PerspectiveCamera(61, 16 / 9)
  const chase = new ChaseCamera(), sight = new Sightline()
  chase.district = true
  const duel = Duel.world(gates)
  Object.assign(duel.hero, { x: 22.65, z: 11 })
  duel.viewPitch = -.48
  duel.viewYaw = Math.PI / 2
  for (let i = 0; i < 50; i++) {
    const old = camera.quaternion.clone()
    duel.hero.z += .088
    chase.update(camera, duel, 1 / 60, i / 60, 0)
    sight.adjust(camera, duel.hero, duel.height(duel.hero), gates, 1 / 60)
    if (i) assert.ok(old.angleTo(camera.quaternion) < .1)
    assert.equal(camera.rotation.y, -duel.viewYaw)
  }
})

test('an obstructed camera keeps the near plane above the paving and clear of the boots', () => {
  const duel = Duel.world(gates)
  const chase = new ChaseCamera()
  chase.district = true
  // Engine 7 brazier, street railing, Intake brazier and west cloister.
  for (const [x, z, yaw, pitch] of [
    [-3.32, 31.36, -.43, .06], [10.45, 35, 3.829, -.2],
    [21, -8.76, 2.749, -.2], [-18, -2, .196, -.2],
  ]) for (const aspect of [1360 / 830, 9 / 20]) {
    const camera = new PerspectiveCamera(61, aspect)
    Object.assign(duel.hero, { x, z })
    duel.viewYaw = yaw
    duel.viewPitch = pitch
    chase.update(camera, duel, tick, 0, 0)
    new Sightline().adjust(camera, duel.hero, duel.height(duel.hero), gates, tick)
    camera.updateMatrixWorld()
    for (const side of [-1, 1]) {
      const corner = new Vector3(side, -1, -1).unproject(camera)
      assert.ok(corner.y >= 0, 'Near plane cuts through deck at ' + [x, z, aspect])
    }
    onScreen(camera, duel.hero, .12)
    assert.equal(camera.rotation.y, -yaw)
  }
  // Sweep past the end of the street railing at 120 degrees per second.
  // A sudden obstruction must not force a full-height correction in one frame.
  const camera = new PerspectiveCamera(61, 9 / 20), sight = new Sightline()
  Object.assign(duel.hero, { x: 0, z: 40 })
  duel.viewPitch = 0
  for (let i = 0; i < 180; i++) {
    const previous = camera.position.y
    duel.viewYaw = i * Math.PI / 90
    chase.update(camera, duel, 1 / 60, i / 60, 0)
    sight.adjust(camera, duel.hero, duel.height(duel.hero), gates, 1 / 60)
    camera.updateMatrixWorld()
    if (i) assert.ok(Math.abs(camera.position.y - previous) < .2)
    assert.ok(new Vector3(0, -1, -1).unproject(camera).y >= 0)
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
