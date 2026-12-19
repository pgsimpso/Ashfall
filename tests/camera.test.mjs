import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Vector3 } from 'three'
import { Duel } from '../src/game/duel.ts'
import { tick } from '../src/game/moves.ts'
import { ChaseCamera } from '../src/view/camera.ts'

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
