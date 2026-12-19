import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene } from 'three'
import { Duel } from '../src/game/duel.ts'
import { attacks, tick } from '../src/game/moves.ts'
import { fireRings } from '../src/view/spells.ts'

test('the phase change warning and every moving fire ring remain visible independently', () => {
  const d = new Duel()
  Object.assign(d.fiend, { x: 0, z: 0, attack: 'nova', time: attacks.nova.contact - 0.22, health: 350 })
  Object.assign(d.hero, { x: 0, z: 4.35 })
  const scene = new Scene()
  const draw = fireRings(scene, { value: 0 })
  const radii = () => scene.children.filter(node => node.visible).map(node => node.scale.x)
  d.command('burst')
  let simultaneous = false
  for (let i = 0; i < 3.4 / tick; i++) {
    d.step()
    draw(d)
    const expected = d.waves.map(wave => wave.radius)
    if (d.fiend.attack === 'rage' && d.fiend.time < attacks.rage.contact) expected.unshift(attacks.rage.reach)
    if (d.fiend.phase === 2) assert.deepEqual(radii(), expected)
    if (d.waves.length === 2) simultaneous = true
  }
  assert.ok(simultaneous)
  assert.equal(d.events.filter(event => event.kind === 'damage').length, 2)
  draw(new Duel())
  assert.deepEqual(radii(), [])
})
