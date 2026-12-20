import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Scene, Texture, Vector3 } from 'three'
import { materials } from '../src/art/materials.ts'
import { Duel } from '../src/game/duel.ts'
import { Parish } from '../src/game/parish.ts'
import { attacks } from '../src/game/moves.ts'
import { descent, steps } from '../src/game/stairs.ts'
import { createEnemies } from '../src/view/enemies.ts'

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
