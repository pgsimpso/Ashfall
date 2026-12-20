import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, Scene, Vector3 } from 'three'
import { actions, tick } from '../src/game/moves.ts'
import { Parish } from '../src/game/parish.ts'
import { makeEffects } from '../src/view/effects.ts'

function fire(d) {
  d.command('burst')
  for (let i = 0; i < actions.burst.contact / tick; i++) d.step()
  return d.events.filter(e => e.kind === 'strike')
}

function render(game, reducedMotion = false) {
  const d = game.duel, scene = new Scene(), lamp = new Group(), kicks = []
  lamp.position.set(d.hero.x, 1, d.hero.z)
  const fx = makeEffects(scene, { reducedMotion, kick: n => kicks.push(n) }, { value: 0 },
    [], { spawn() {} }, { axe: { edge: new Group() }, lamp: { lamp } }, game)
  const { flash } = fx.draw(d, tick, 0, [])
  const layer = scene.children[0].children
  const beam = layer.find(o => o.material?.uniforms?.b?.value?.isVector3)
  assert.ok(beam.visible)
  const sparks = layer.find(o => o.geometry?.attributes.speed).geometry
  return { endpoint: beam.material.uniforms.b.value, sparks, kicks, flash }
}

test('the beam reaches a distant hound even if killing it dropped lock before rendering', () => {
  const game = new Parish(), d = game.duel, hound = d.foes[0]
  Object.assign(d.hero, { x: 9, z: 18.5, yaw: Math.PI / 2 })
  hound.health = 1
  assert.ok(d.acquire())
  const [strike] = fire(d)
  assert.ok(!d.locked && !hound.health)
  const { endpoint, flash } = render(game, true)
  assert.deepEqual(endpoint, new Vector3(strike.at.x, d.height(hound) + .91, strike.at.z))
  assert.equal(flash, 0, 'reduced motion suppresses the screen flash')
})

test('the beam stays on a blocking Watchman when a nearby hound takes more damage', () => {
  const game = new Parish(), d = game.duel
  const guard = d.foes.find(f => f.kind === 'watch'), hound = d.foes[0]
  Object.assign(d.hero, { x: 44, z: -10, yaw: 0 })
  Object.assign(hound, { x: 42, z: -15 })
  guard.alerted = true
  assert.ok(d.acquire() && d.fiend === guard)
  const hits = fire(d), primary = hits.find(e => e.foe === guard), splash = hits.find(e => e.foe === hound)
  assert.ok(primary.damage < splash.damage)
  const { endpoint, sparks, kicks, flash } = render(game)
  assert.deepEqual(endpoint, new Vector3(primary.at.x, d.height(guard) + 1.29, primary.at.z))
  assert.ok(kicks.length && flash > 0)
  const atHound = Array.from({ length: sparks.instanceCount }, (_, i) =>
    Math.abs(sparks.attributes.o.getX(i) - splash.at.x) < .15)
  assert.ok(atHound.some(Boolean), 'collateral hit should also spark')
})

test('a missed lantern beam stops at a closed door and fizzles without a hit flash or kick', () => {
  const game = new Parish(), d = game.duel
  Object.assign(d.hero, { x: 0, z: 2, yaw: 0 })
  assert.equal(fire(d).length, 0)
  const { at } = d.events.find(e => e.kind === 'burst')
  d.hero.yaw = Math.PI / 2
  const { endpoint, sparks, kicks, flash } = render(game)
  assert.equal(endpoint.x, 0)
  assert.ok(endpoint.z >= .58 && endpoint.z < .8)
  assert.ok(at.z < 0, 'rendering must leave the gameplay cue unchanged')
  assert.ok(sparks.instanceCount > 0 && sparks.instanceCount < 100)
  assert.equal(flash, 0)
  assert.deepEqual(kicks, [])
})
