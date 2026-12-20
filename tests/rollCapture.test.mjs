import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, MeshStandardMaterial, Vector3 } from 'three'
import { investigator } from '../src/art/investigator.ts'
import { tick } from '../src/game/moves.ts'
import { Parish } from '../src/game/parish.ts'
import { descent, steps } from '../src/game/stairs.ts'
import { take } from '../src/view/capture.ts'
import { HeroMotion } from '../src/view/heroMotion.ts'
import { dodge, rollFoot } from '../src/view/heroRoll.ts'

const idle = {
  height: .92, torso: [0, 0, 0], head: [0, 0, 0], left: [-.41, -.05, -.23],
  right: [.34, -.1, -.17], grip: [.13, 1.07, -2],
}

test('the dive retains the recorded spin and scissoring ankles through inversion', () => {
  for (const [phase, frame] of [[.19, 71], [.24, 85], [.3, 101], [.39, 119], [.5, 138], [.55, 148]]) {
    const roll = dodge(phase, 0, idle, idle)
    const source = take('roll', frame)
    assert.ok(Math.abs(roll.spin - source.spin) < .05, 'spin at ' + frame)
    if (phase > .4) continue // The boots are already reaching for the landing.
    const left = rollFoot(roll, -1, [-.15, -.8, -.14]).target
    const right = rollFoot(roll, 1, [.15, -.8, .14]).target
    const split = source.footR[2] - source.footL[2]
    assert.ok(Math.abs(right[2] - left[2] - split * .73) < .18, 'stride at ' + frame)
    assert.ok(Math.abs(right[1] - left[1] - (source.footR[1] - source.footL[1]) * .84) < .03)
  }
})

function build() {
  const mat = new MeshStandardMaterial()
  const materials = new Proxy({ map: () => null }, { get: (obj, key) => obj[key] ?? mat })
  globalThis.document = { createElement: () => ({ getContext: () => ({ fillText() {}, clearRect() {} }) }) }
  try {
    return investigator(new Group(), materials, { value: 0 })
  } finally {
    delete globalThis.document
  }
}

function clearance(parts, flight, height) {
  const vertex = new Vector3()
  let gap = Infinity
  for (const part of parts) part.traverse(mesh => {
    if (!mesh.isMesh || mesh.material.transparent) return
    const points = mesh.geometry.attributes.position
    for (let j = 0; j < points.count; j++) {
      vertex.fromBufferAttribute(points, j).applyMatrix4(mesh.matrixWorld)
      gap = Math.min(gap, vertex.y + height - (flight?.height(vertex.z) ?? height))
    }
  })
  return gap
}

test('boots stay above the nosings as the sideways tumble returns to stair IK', () => {
  const model = build()
  const boots = model.legs.map(leg => leg.end)
  for (const flight of [steps, descent]) for (const [heading, direction] of [[1, 2], [2, 5], [5, 3], [6, 6]]) {
    const parish = new Parish(), motion = new HeroMotion()
    const yaw = heading * Math.PI / 4, angle = direction * Math.PI / 4
    for (const foe of parish.duel.foes) foe.health = 0
    parish.duel.viewYaw = yaw
    Object.assign(parish.duel.hero, { x: flight.x, z: (flight.z1 + flight.z2) / 2, yaw })
    motion.update(model, parish.duel, 0, tick, 0, parish)
    parish.duel.command('roll')
    for (let i = 1; i <= 36; i++) {
      parish.step({ right: Math.sin(angle), forward: Math.cos(angle), sprint: false })
      motion.update(model, parish.duel, i * tick, tick, 0, parish)
      parish.duel.events.length = 0
      if (i < 29) continue
      assert.equal(parish.duel.hero.action, 'roll')
      model.root.updateMatrixWorld(true)
      const gap = clearance(boots, flight, parish.height)
      assert.ok(Number.isFinite(gap) && gap > -.001, 'boot at tick ' + i + ' gap ' + gap)
    }
  }
})

test('a late roll interruption supports the equipment and boots through flinch and death', () => {
  const model = build()
  const parts = [...model.legs.map(leg => leg.end), model.lamp.hanger, model.right.end]
  for (const [flight, heading, direction, fps] of [
    [null, 0, 3, 30], [descent, 1, 3, 30], [steps, 3, 4, 60], [steps, 4, 3, 120],
  ]) for (const lethal of [true, false]) {
    const game = new Parish(), motion = new HeroMotion()
    const { hero, duel } = game
    for (const foe of duel.foes) foe.health = 0
    const yaw = heading * Math.PI / 4, roll = direction * Math.PI / 4
    const dt = 1 / fps
    duel.viewYaw = yaw
    Object.assign(hero, { x: flight?.x ?? 0, z: flight ? (flight.z1 + flight.z2) / 2 : 35,
      yaw, health: lethal ? 1 : 100 })
    motion.update(model, duel, 0, tick, 0, game)
    duel.command('roll')
    let elapsed = 0, last
    for (let i = 1; i <= 56; i++) {
      if (i === 34) duel.waves.push({ x: hero.x, z: hero.z - .41, radius: .41, hit: false, foe: duel.fiend })
      game.step({ right: Math.sin(roll), forward: Math.cos(roll), sprint: false })
      if (i % (120 / fps)) continue
      motion.update(model, duel, i * tick, dt, elapsed, game)
      duel.events.length = 0
      if (duel.result) elapsed += dt
      if (i < 34) continue
      assert.equal(hero.action, 'hurt')
      model.root.updateMatrixWorld(true)
      assert.ok(clearance(parts, flight, game.height) > -.001, 'ground at ' + fps + ' fps tick ' + i)
      const height = model.pelvis.position.y + game.height
      if (last) assert.ok(last - height < dt * 5.5, 'support released abruptly')
      last = height
    }
    assert.equal(duel.result === 'lose', lethal)
  }
})
