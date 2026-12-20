import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene, Vector3 } from 'three'
import { Particles } from '../src/view/particles.ts'
import { WeaponTrail } from '../src/view/spells.ts'

test('the leading edge stays on both blade corners, tapers and stops shedding sparks in hit stop', () => {
  for (const fps of [30, 60, 120]) {
    const scene = new Scene(), trail = new WeaponTrail(scene)
    const tip = new Vector3(), heel = new Vector3()
    for (let i = 0; i <= 4; i++) {
      tip.set(i * 18 / fps, 1.5, -2)
      heel.set(tip.x - .08, 1.2, -2)
      trail.update(i / fps, true, tip, heel)
    }
    const [mesh] = scene.children
    const vertices = mesh.geometry.attributes.position
    const at = index => new Vector3().fromBufferAttribute(vertices, index)
    assert.ok(mesh.visible)
    assert.ok(at(0).distanceTo(tip) < 1e-6)
    assert.ok(at(1).distanceTo(heel) < 1e-6)
    assert.ok(at(vertices.count - 2).distanceTo(at(vertices.count - 1)) < 1e-6)
    assert.ok(Math.abs(trail.velocity.x - 18) < 1e-6)
    trail.update(5 / fps, true, tip, heel)
    assert.equal(trail.travel, 0)
    assert.ok(mesh.visible)
    trail.update(6 / fps, false, tip, heel)
    trail.update(7 / fps, true, tip, heel)
    assert.equal(mesh.visible, false, 'two separate swings must not be connected')
    heel.x += .06
    trail.update(8 / fps, true, tip, heel)
    assert.ok(at(1).distanceTo(heel) < 1e-6, 'a pivot about the tip still moves the heel')
    tip.x += 8
    heel.x += 8
    trail.update(9 / fps, true, tip, heel)
    assert.equal(mesh.visible, false, 'a teleport must not trace a line across the map')
  }
})

test('reduced motion shortens the wake and cuts down the projected debris', () => {
  const strikes = [false, true].map(reduced => {
    const scene = new Scene(), trail = new WeaponTrail(scene)
    const sparks = new Particles(scene)
    for (let i = 0; i < 4; i++) {
      trail.update(i / 60, true, new Vector3(i / 3, 1, -1), new Vector3(i / 3, .7, -1), reduced)
    }
    sparks.impact(trail.to, trail.velocity.clone().normalize(), 0, 'glass', true, reduced)
    sparks.update(.02)
    const [ribbon, spray] = scene.children
    const { instanceCount, attributes } = spray.geometry
    let total = 0
    for (let i = 0; i < instanceCount; i++) total += attributes.speed.getX(i)
    assert.ok(total > 0, 'glass should follow the edge direction')
    trail.update(.15, false, trail.to, trail.from, reduced)
    assert.equal(ribbon.visible, !reduced)
    return instanceCount
  })
  assert.ok(strikes[1] > 0 && strikes[1] < strikes[0])
})
