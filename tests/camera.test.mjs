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
