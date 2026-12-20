import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Vector3 } from 'three'
import { Duel } from '../src/game/duel.ts'
import { offset } from '../src/game/math.ts'
import { backstabRelease, tick } from '../src/game/moves.ts'
import { ChaseCamera } from '../src/view/camera.ts'
import { Sightline } from '../src/view/sightline.ts'

const gates = { doors: false, sluice: true, lift: 0, veil: false }

function approach(kind, aspect) {
  const duel = Duel.world(gates), guard = duel.foes.find(f => f.kind === kind)
  const yaw = guard.yaw + .25
  Object.assign(duel.hero, offset(guard, yaw, -1.7), { yaw })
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

test('reduced motion leaves the free camera in player control during the critical', () => {
  const { duel, chase, camera } = approach('choir', 16 / 9)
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
