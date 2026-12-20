import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Raycaster, Scene, Texture, Vector3 } from 'three'
import { investigator } from '../src/art/investigator.ts'
import { materials } from '../src/art/materials.ts'
import { Duel } from '../src/game/duel.ts'
import { Parish } from '../src/game/parish.ts'
import { offset } from '../src/game/math.ts'
import { actions, attacks, backstabRelease, tick } from '../src/game/moves.ts'
import { descent, steps } from '../src/game/stairs.ts'
import { createEnemies } from '../src/view/enemies.ts'
import { HeroMotion } from '../src/view/heroMotion.ts'

const world = joint => joint.getWorldPosition(new Vector3())
const vertex = new Vector3()

function checkToes(foot, flight, height) {
  foot.updateWorldMatrix(true, true)
  let depth = 0
  foot.traverse(child => {
    if (!child.isMesh) return
    const points = child.geometry.getAttribute('position')
    for (let i = 0; i < points.count; i++) {
      vertex.fromBufferAttribute(points, i).applyMatrix4(child.matrixWorld)
      depth = Math.max(depth, flight.height(vertex.z) - height - vertex.y)
    }
  })
  assert.ok(depth < .012, 'toe penetrated a riser by ' + depth)
}

test('fallen enemies rest on the steps or landing and stand upright again after a reset', () => {
  const parish = new Parish(), duel = parish.duel
  const draw = createEnemies(new Scene(), new Group(), materials(() => new Texture()), { value: 0 }, parish)
  for (const flight of [steps, descent]) {
    for (const z of [flight.z1, (flight.z1 + flight.z2) / 2, flight.z2]) {
      const x = flight.x
      Object.assign(duel.hero, { x, z })
      for (const yaw of [0, Math.PI / 2, Math.PI]) {
        duel.resetWorld()
        for (const f of duel.foes) Object.assign(f, { x, z, yaw })
        const cast = [...draw(duel, 0, tick, 0).actors]
        for (const actor of cast) assert.equal(actor.model.root.rotation.x, 0)
        for (const f of duel.foes) Object.assign(f, { health: 0, deathTime: 8 })
        const { steps: sounds } = draw(duel, 8, tick, 0)
        assert.ok(sounds.every(step => step === 0))
        for (const [i, { model }] of cast.entries()) {
          const foe = duel.foes[i]
          if (foe.slot > 0) continue
          const { root } = model
          assert.ok(root.visible)
          root.updateMatrixWorld(true)
          let bottom = Infinity
          root.traverseVisible(mesh => {
            if (!mesh.isMesh || mesh.material.transparent || mesh.isInstancedMesh) return
            // A weapon touching a stair should not disguise a floating body.
            if (foe.kind !== 'hound' && model.right.end.getObjectById(mesh.id)) return
            for (let j = 0; j < mesh.geometry.attributes.position.count; j++) {
              mesh.getVertexPosition(j, vertex).applyMatrix4(mesh.matrixWorld)
              bottom = Math.min(bottom, vertex.y + parish.height - flight.height(vertex.z))
            }
          })
          assert.ok(Math.abs(bottom) < .08, foe.kind + ' gap ' + bottom + ' at z=' + z)
        }
      }
    }
  }
})

test('roaming enemies plant each boot or paw on both flights, then return to level ground', () => {
  const parish = new Parish()
  const duel = parish.duel = Duel.world(parish.gates)
  const draw = createEnemies(new Scene(), new Group(), materials(() => new Texture()), { value: 0 }, parish)
  let time = 0
  for (const flight of [steps, descent]) {
    const middle = (flight.z1 + flight.z2) / 2
    Object.assign(duel.hero, { x: flight.x, z: middle - 2 })
    for (let i = 0; i < 8; i++) {
      const yaw = i * Math.PI / 4
      const contacts = duel.foes.map(() => new Set())
      for (let frame = 0; frame < 90; frame++) {
        for (const foe of duel.foes) {
          const speed = frame < 18 ? 0 : foe.kind === 'hound' ? 3.35 : foe.kind === 'fiend' ? 1.78 : 2.65
          const vx = Math.sin(yaw) * speed, vz = -Math.cos(yaw) * speed
          const elapsed = (frame - 54) / 60
          Object.assign(foe, { x: flight.x + elapsed * vx, z: middle + elapsed * vz, vx, vz, yaw })
        }
        const { actors } = draw(duel, time += 1 / 60, 1 / 60, 0)
        if (frame !== 17 && frame < 44) continue
        for (const [index, foe] of duel.foes.entries()) {
          const body = actors[index].model
          const paws = foe.kind === 'hound' ? [...body.legs, body.left, body.right] : body.legs
          for (const limb of paws) {
            if (foe.slot === 0) checkToes(limb.end, flight, parish.height)
            const sole = foe.kind === 'fiend' ? .151 : foe.kind === 'hound' ? .105 : .106
            const p = world(limb.end)
            const gap = p.y + parish.height - sole - flight.height(p.z)
            if (Math.abs(gap) < .012) contacts[index].add(limb)
            if (frame === 17) assert.ok(Math.abs(gap) < .012, foe.kind + ' standing gap ' + gap)
          }
          if (frame === 17) contacts[index].clear()
          if (frame === 89) assert.equal(contacts[index].size, paws.length, foe.kind)
        }
      }
    }
  }
  const hound = duel.foes.find(foe => foe.kind === 'hound')
  Object.assign(hound, { x: 25, z: 4, attack: 'pounce', time: attacks.pounce.contact - .24 })
  const { actors } = draw(duel, time, 1 / 60, 0)
  const body = actors[duel.foes.indexOf(hound)].model
  assert.ok(world(body.left.end).y + parish.height - duel.height(hound) > .7)
  Object.assign(hound, { x: 25, z: 18, attack: null })
  draw(duel, time, 1 / 60, 0)
  assert.equal(body.pelvis.quaternion.w, 1)
})

function checkHoundPursuit(slot, ticksPerFrame) {
  const parish = new Parish()
  const duel = parish.duel = Duel.world(parish.gates)
  const draw = createEnemies(new Scene(), new Group(), materials(() => new Texture()), { value: 0 }, parish)
  const index = duel.foes.findIndex(f => f.kind === 'hound' && f.slot === slot)
  const hound = duel.foes[index]
  for (const foe of duel.foes) if (foe !== hound) foe.health = 0
  let previous, chased = false, returned = false
  for (let i = 0; i < 2400; i++) {
    // Sprint past the hound, then break contact near the bottom landing.
    if (i === 480) Object.assign(duel.hero, { x: 25, z: 16.7, yaw: 0 })
    if (i === 1310) Object.assign(duel.hero, { x: 0, z: 21 })
    duel.step(i >= 480 && i < 1310 ? { sprint: true, forward: 1, right: 0 } : undefined)
    if ((i + 1) % ticksPerFrame) continue
    const { model } = draw(duel, duel.elapsed, ticksPerFrame * tick, 0).actors[index]
    const paws = [model.left, model.right, ...model.legs]
    const points = paws.map(limb => {
      const p = world(limb.end)
      if (hound.z < descent.z2 + 1.35) checkToes(limb.end, descent, parish.height)
      p.y += parish.height
      return p
    })
    if (hound.alerted && hound.z < 0) chased = true
    if (chased && !hound.alerted && hound.z > descent.z2 + 1.5) returned = true
    if (previous) {
      const limit = ticksPerFrame * (returned ? .1 : hound.attack ? .22 : .18)
      for (const [j, p] of points.entries()) assert.ok(p.distanceTo(previous[j]) < limit, 'paw snapped at tick ' + i)
    }
    previous = points
  }
  assert.ok(returned)
}

test('hounds turn back onto patrol without snapping between treads at 120 and 30 fps', () => {
  checkHoundPursuit(2, 1)
  checkHoundPursuit(1, 4)
})

test('the guards and Fiend carry their last stride into a windup on stairs', () => {
  const parish = new Parish()
  const draw = createEnemies(new Scene(), new Group(), materials(() => new Texture()), { value: 0 }, parish)
  for (const [id, flight, direction, distance] of [
    ['fiend', steps, -1, 3.9], ['fiend', descent, 1, 3.9],
    ['east', steps, -1, 4.83], ['east', descent, 1, 4.83],
    ['west', steps, 1, 4.74], ['west', descent, -1, 4.71],
  ]) {
    const duel = parish.duel = Duel.world(parish.gates)
    const index = duel.foes.findIndex(foe => foe.id === id)
    const foe = duel.foes[index], middle = (flight.z1 + flight.z2) / 2
    for (const other of duel.foes) if (foe !== other) other.health = 0
    Object.assign(duel.hero, { x: flight.x, z: middle + direction * 3.6 })
    Object.assign(foe, { x: flight.x, z: middle - direction * distance,
      yaw: direction < 0 ? 0 : Math.PI, alerted: true, memory: 10 })
    let previous
    for (let frame = 0; frame < 240; frame++) {
      duel.step()
      duel.step()
      const { model } = draw(duel, frame / 60, 1 / 60, 0).actors[index]
      const points = [world(model.head), ...model.legs.map(leg => world(leg.end))]
      if (previous) {
        const movement = Math.max(...points.map((p, i) => p.distanceTo(previous[i])))
        assert.ok(movement < (foe.attack ? .13 : .21), id + ' moved ' + movement + ' m in one frame during ' + (foe.attack ?? 'approach'))
      }
      for (const leg of model.legs) checkToes(leg.end, flight, parish.height)
      previous = points
      if (foe.attack && foe.time > .32) break
    }
    assert.ok(foe.attack, id + ' never began an attack')
  }
})

test('the axe reaches a returning hound or Fiend uphill, downhill and across the landing', () => {
  const game = new Parish(), scene = new Scene(), mat = materials(() => new Texture()), clock = { value: 0 }
  const hero = investigator(scene, mat, clock), draw = createEnemies(scene, new Group(), mat, clock, game)
  for (const kind of ['hound', 'fiend']) for (const [z, yaw] of [[4, 0], [4, Math.PI], [13.9, Math.PI], [-3.25, Math.PI]]) {
    game.respawn()
    const d = game.duel, foe = d.foes.find(f => f.kind === kind), motion = new HeroMotion()
    Object.assign(foe, { x: descent.x, z, yaw })
    Object.assign(d.hero, offset(foe, yaw, -foe.backstabDistance - .3), { yaw })
    d.command('light')
    const body = []
    let samples = 0
    for (let i = 0; i < 60; i++) {
      d.step()
      d.step()
      motion.update(hero, d, d.elapsed, 2 * tick, 0, game)
      const model = draw(d, d.elapsed, 2 * tick, 0).actors[d.foes.indexOf(foe)].model
      d.events.length = 0
      if (d.hero.time < actions.backstab.contact || d.pinnedTarget !== foe) continue
      if (!body.length) model.chest.traverse(part => {
        if (kind === 'hound' ? part.material === mat.ash : part.isMesh && !part.material.transparent) body.push(part)
      })
      const start = world(hero.axe.head), edge = world(hero.axe.edge)
      const ray = new Raycaster(start, edge.clone().sub(start).normalize(), 0, start.distanceTo(edge))
      model.chest.updateWorldMatrix(true, true)
      assert.ok(ray.intersectObjects(body, false).length, kind + ' missed on the stairs at ' + d.hero.time)
      samples++
    }
    assert.ok(samples >= (backstabRelease - actions.backstab.contact) / (2 * tick))
  }
})

test('the Fiend lands the mace on either grade without burying its flanges or snapping between treads', () => {
  const parish = new Parish()
  const duel = parish.duel = Duel.world(parish.gates)
  const foe = duel.foes.find(f => f.kind === 'fiend')
  const draw = createEnemies(new Scene(), new Group(), materials(() => new Texture()), { value: 0 }, parish)
  for (const flight of [steps, descent]) {
    const middle = (flight.z1 + flight.z2) / 2
    Object.assign(duel.hero, { x: flight.x, z: middle })
    for (const attack of ['slam', 'leap', 'nova', 'rage', 'sweep', 'return']) {
      const strike = attacks[attack]
      for (const yaw of [0, Math.PI / 4, 3 * Math.PI / 4, Math.PI]) {
        let previous
        const treads = Array.from({ length: 21 }, (_, i) => middle + (i - 10) * .02)
        for (const z of [...treads, flight.z1 - 1.8, flight.z2 + 1.8]) {
          Object.assign(foe, { x: flight.x, z, yaw, attack, time: strike.contact, stride: strike.step })
          const { actors } = draw(duel, strike.contact, 1 / 120, 0)
          const model = actors[duel.foes.indexOf(foe)].model
          const tip = world(model.weapon.tip)
          if (previous && z > flight.z1 && z < flight.z2) {
            assert.ok(tip.distanceTo(previous) < .05, attack + ' jumped between treads')
          }
          previous = tip
          let gap = Infinity
          model.right.end.updateWorldMatrix(true, true)
          model.right.end.traverse(node => {
            if (!node.isMesh || node.material.transparent) return
            const points = node.geometry.getAttribute('position')
            for (let i = 0; i < points.count; i++) {
              vertex.fromBufferAttribute(points, i).applyMatrix4(node.matrixWorld)
              gap = Math.min(gap, vertex.y + parish.height - flight.height(vertex.z))
            }
          })
          assert.ok(gap >= 0, attack + ' buried the mace by ' + -gap)
          if (attack !== 'sweep' && attack !== 'return') {
            assert.ok(gap <= Math.abs(flight.rise), attack + ' missed the tread by ' + gap)
          }
        }
      }
    }
  }
})
