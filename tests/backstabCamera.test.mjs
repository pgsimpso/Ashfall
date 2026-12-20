import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Scene, Texture, Vector3 } from 'three'
import { fiend } from '../src/art/fiend.ts'
import { investigator } from '../src/art/investigator.ts'
import { materials } from '../src/art/materials.ts'
import { Duel } from '../src/game/duel.ts'
import { bearing, distance, offset } from '../src/game/math.ts'
import { actions, backstabRelease, tick } from '../src/game/moves.ts'
import { ChaseCamera } from '../src/view/camera.ts'
import { FiendMotion } from '../src/view/fiendMotion.ts'
import { HeroMotion } from '../src/view/heroMotion.ts'
import { createHound } from '../src/view/houndMotion.ts'
import { Sightline } from '../src/view/sightline.ts'

const gates = { doors: false, sluice: true, lift: 0, veil: false }

function approach(kind, aspect, angle = .25, slot = 0) {
  const duel = Duel.world(gates), guard = duel.foes.find(f => f.kind === kind && f.slot === slot)
  const yaw = guard.yaw + angle
  Object.assign(duel.hero, offset(guard, yaw, -guard.backstabDistance - .4), { yaw })
  duel.viewYaw = yaw
  const chase = new ChaseCamera()
  chase.district = true
  return { duel, guard, chase, camera: new PerspectiveCamera(61, aspect) }
}

test('backstab frames both silhouettes through impact, extraction and losing lock on a kill', () => {
  for (const aspect of [16 / 9, 9 / 20]) for (const locked of [true, false]) {
    const { duel, guard, chase, camera } = approach(locked ? 'watch' : 'choir', aspect)
    const sight = new Sightline(), hero = duel.hero
    if (locked) {
      assert.ok(duel.acquire())
      duel.axePower = 1.2
    }
    chase.update(camera, duel, 1, 0, 0)
    duel.command('light')
    let impact = false, extracted = false
    for (let i = 0; i < 90; i++) {
      duel.step()
      duel.step()
      const prior = camera.quaternion.clone()
      chase.update(camera, duel, 2 * tick, duel.elapsed, 0)
      sight.adjust(camera, hero, duel.height(hero), gates, 2 * tick, duel.locked ? duel.kind : undefined)
      camera.updateMatrixWorld()
      assert.ok(prior.angleTo(camera.quaternion) < .11, 'camera snapped')
      const point = (actor, y) => new Vector3(actor.x, y, actor.z).project(camera)
      const boot = point(hero, .1), mask = point(hero, 1.9), helmet = point(guard, 2.1)
      for (const p of [boot, mask, helmet, point(guard, .1)]) {
        assert.ok(p.toArray().every(v => Math.abs(v) < 1), 'fighter left the frame')
      }
      if (impact && hero.time <= backstabRelease) {
        assert.ok(helmet.x - mask.x > .4, 'guard hidden behind the player')
        assert.ok(mask.y - boot.y > (aspect > 1 ? 1.1 : .68), 'camera too distant')
      }
      for (const cue of duel.events.splice(0)) {
        if (cue.kind === 'strike') { impact = true; chase.kick(.11, cue.action) }
        if (cue.kind === 'extract') { extracted = true; chase.kick(.034, 'backstab') }
      }
    }
    assert.ok(impact && extracted)
    assert.equal(duel.locked, false)
    assert.equal(camera.rotation.y, -duel.viewYaw)
  }
})

for (const kind of ['hound', 'fiend']) test(kind + ' critical keeps the axe and both rigs in frame through extraction', () => {
  const scene = new Scene(), mat = materials(() => new Texture()), clock = { value: 0 }
  const hero = investigator(scene, mat, clock)
  const hound = kind === 'hound' ? createHound(scene, mat, clock) : null
  const foe = hound?.model ?? fiend(scene, mat, clock)
  const modes = hound ? ['free', 'locked', 'unlock'] : ['free', 'locked']
  for (const aspect of [16 / 9, 1, 9 / 20]) for (const mode of modes) {
    const locked = mode !== 'free'
    // From this angle the next hound crosses behind the player on a lethal lock transfer.
    const { duel, guard, chase, camera } = approach(kind, aspect, hound && locked ? -1 : .25)
    const sight = new Sightline(), player = new HeroMotion(), enemy = new FiendMotion()
    if (locked) assert.ok(duel.acquire())
    chase.update(camera, duel, 1, 0, 0)
    duel.command('light')
    let framed = 0
    for (let i = 0; i < 90; i++) {
      if (mode === 'unlock' && i === 47) {
        assert.ok(duel.locked && duel.fiend !== guard)
        duel.viewYaw = bearing(duel.hero, duel.fiend)
        duel.locked = false
      }
      duel.step()
      duel.step()
      const dt = 2 * tick, t = duel.elapsed, prior = camera.quaternion.clone()
      player.update(hero, duel, t, dt, 0)
      if (hound) hound.update(duel, t, dt, guard.deathTime, guard)
      else enemy.update(foe, duel, t, dt, guard.deathTime, guard)
      chase.update(camera, duel, dt, t, 0)
      sight.adjust(camera, duel.hero, duel.height(duel.hero), gates, dt, duel.locked ? duel.kind : undefined)
      camera.updateMatrixWorld()
      const turn = prior.angleTo(camera.quaternion)
      assert.ok(turn < .21, 'camera snapped during lock transfer')
      if (duel.pinnedTarget && duel.hero.time >= actions.backstab.contact) {
        framed++
        assert.ok(turn < .05, 'camera left the pair before extraction')
        const project = (bone, up = 0) => bone.getWorldPosition(new Vector3()).add(new Vector3(0, up, 0)).project(camera)
        const mask = project(hero.head, .2), head = project(foe.head)
        const silhouette = hound ? [project(foe.chest, .72), project(foe.weapon.tip)] : [project(foe.head, .74)]
        for (const p of [mask, head, project(hero.legs[0].end), project(hero.axe.edge), ...silhouette]) {
          assert.ok(p.toArray().every(v => Math.abs(v) < 1), 'critical pose left the frame')
        }
        assert.ok(Math.abs(head.x - mask.x) > .25, 'target hidden by investigator')
      }
      for (const cue of duel.events.splice(0)) {
        if (cue.kind === 'strike') chase.kick(.11, cue.action)
        if (cue.kind === 'extract') chase.kick(.034, 'backstab')
      }
    }
    assert.ok(framed > 20)
    if (hound && mode === 'locked') assert.ok(duel.locked && duel.fiend !== guard)
  }
})

test('a packmate closing from the axe side stays behind the critical on the quay', () => {
  const duel = Duel.world(gates), [packmate, , target] = duel.foes
  const camera = new PerspectiveCamera(61, 16 / 9), chase = new ChaseCamera(), sight = new Sightline()
  chase.district = true
  // Reproduce the patrol as the northern hound passes the middle one heading east.
  for (let i = 0; i < 442 * 4; i++) duel.step()
  duel.viewYaw = target.yaw
  Object.assign(duel.hero, offset(target, target.yaw, -target.backstabDistance), { yaw: target.yaw })
  chase.update(camera, duel, 1, duel.elapsed, 0)
  duel.command('light')
  for (let i = 0; i < 25; i++) {
    for (let j = 0; j < 4; j++) duel.step()
    chase.update(camera, duel, 4 * tick, duel.elapsed, 0)
    sight.adjust(camera, duel.hero, duel.height(duel.hero), gates, 4 * tick)
    assert.equal(duel.backstabTarget, target)
    if (duel.hero.time >= actions.backstab.contact) {
      assert.ok(distance(camera.position, packmate) > distance(camera.position, target), 'packmate blocks the axe')
    }
  }
})

test('reduced motion holds the fallen hound until extraction, then eases to a new lock or free look', () => {
  // The middle hound alerts a nearby packmate. The northern hound dies alone.
  for (const aspect of [16 / 9, 9 / 20]) for (const slot of [0, 2]) {
    const { duel, guard, chase, camera } = approach('hound', aspect, -1, slot)
    const sight = new Sightline(), screenX = foe => new Vector3(foe.x, 1, foe.z).project(camera).x
    chase.reducedMotion = true
    assert.ok(duel.acquire())
    chase.update(camera, duel, 1, 0, 0)
    duel.command('light')
    let held = 0
    for (let i = 0; i < 90; i++) {
      duel.step()
      duel.step()
      const prior = camera.quaternion.clone()
      chase.update(camera, duel, 2 * tick, duel.elapsed, 0)
      sight.adjust(camera, duel.hero, duel.height(duel.hero), gates, 2 * tick, duel.locked ? duel.kind : undefined)
      camera.updateMatrixWorld()
      const turn = prior.angleTo(camera.quaternion)
      assert.ok(turn < (slot === 0 ? .16 : .05), 'camera snapped on lock change')
      if (duel.pinnedTarget === guard && !guard.health) {
        held++
        assert.equal(duel.locked, slot === 0)
        assert.ok(turn < .01 && Math.abs(screenX(guard)) < .4, 'camera left the pinned hound')
      }
    }
    assert.ok(held > 20)
    if (slot === 0) assert.ok(duel.fiend !== guard && Math.abs(screenX(duel.fiend)) < .1, 'new lock left the frame')
    else assert.equal(camera.rotation.y, -duel.viewYaw)
  }
})

test('manual unlock still returns reduced motion to free look immediately during a backstab', () => {
  const { duel, chase, camera } = approach('hound', 16 / 9, -1, 2)
  chase.reducedMotion = true
  assert.ok(duel.acquire())
  duel.command('light')
  for (let i = 0; i < 80; i++) {
    duel.step()
    if (i === 10) Object.assign(duel, { locked: false, viewYaw: -camera.rotation.y, viewPitch: -camera.rotation.x })
    duel.look(.01, -.002)
    chase.update(camera, duel, tick, duel.elapsed, 0)
    if (i < 10) continue
    assert.equal(camera.rotation.y, -duel.viewYaw)
    assert.equal(camera.rotation.x, -duel.viewPitch)
  }
})

for (const kind of ['choir', 'hound', 'fiend']) test(kind + ' critical leaves the reduced motion camera in player control', () => {
  const { duel, chase, camera } = approach(kind, 16 / 9)
  chase.reducedMotion = true
  duel.command('light')
  for (let i = 0; i < 100; i++) {
    duel.step()
    assert.equal(duel.hero.action, 'backstab')
    duel.look(.01, -.002)
    chase.kick(.11, 'backstab')
    chase.update(camera, duel, tick, duel.elapsed, 0)
    assert.equal(camera.rotation.y, -duel.viewYaw)
    assert.equal(camera.rotation.x, -duel.viewPitch)
    assert.equal(camera.fov, 61)
  }
})
