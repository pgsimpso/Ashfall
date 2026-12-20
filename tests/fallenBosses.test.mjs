import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Matrix4, Scene, Texture, Vector3 } from 'three'
import { fiend } from '../src/art/fiend.ts'
import { materials } from '../src/art/materials.ts'
import { Duel } from '../src/game/duel.ts'
import { FiendMotion } from '../src/view/fiendMotion.ts'
import { createKeeper } from '../src/view/keeperMotion.ts'

// Measure the solid parts of the rig, including each individual chain link.
function bottom(part) {
  const bounds = new Box3()
  part.traverseVisible(o => {
    if (!o.isMesh || o.material.transparent) return
    if (!o.isInstancedMesh) return bounds.expandByObject(o, true)
    const matrix = new Matrix4(), vertex = new Vector3(), points = o.geometry.attributes.position
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, matrix)
      matrix.premultiply(o.matrixWorld)
      for (let j = 0; j < points.count; j++) bounds.expandByPoint(vertex.fromBufferAttribute(points, j).applyMatrix4(matrix))
    }
  })
  return bounds.min.y
}

function stillFrame(model) {
  const data = []
  model.root.traverseVisible(o => {
    data.push(...o.matrixWorld.elements)
    if (o.isInstancedMesh) data.push(...o.instanceMatrix.array)
    if (o.isMesh && o.parent === model.root) data.push(...o.geometry.attributes.position.array)
  })
  return data
}

for (const kind of ['fiend', 'bell']) {
  test(kind + ' settles against the floor, goes dark and stays still through exploration', () => {
    const scene = new Scene(), mats = materials(() => new Texture()), clock = { value: 0 }
    const original = [mats.eye, mats.heart, mats.hot].map(m => m.color.clone())
    const boss = kind === 'bell'
    const actor = boss ? createKeeper(scene, mats, clock) : new FiendMotion()
    const model = boss ? actor.model : fiend(scene, mats, clock)
    const fires = boss ? model.chest.children.find(o => o.isInstancedMesh) : model.blaze
    const duel = new Duel(1, kind), foe = duel.fiend
    const world = Duel.world({ doors: false, sluice: true, lift: 0 })
    function frame(d, time, deathTime) {
      clock.value = time
      if (boss) actor.update(d, time, 1 / 60, deathTime, foe)
      else actor.update(model, d, time, 1 / 60, deathTime, foe)
      model.root.updateMatrixWorld(true)
      d.events.length = 0
    }

    Object.assign(foe, { phase: 2, vx: 2.4 })
    frame(duel, 0, 0)
    assert.ok(fires.visible)
    Object.assign(foe, { health: 0, flinch: .18 })
    duel.result = boss ? 'win' : null
    duel.events.push({ kind: boss ? 'win' : 'down', foe })
    for (let i = 0; i <= 96; i++) {
      frame(duel, i / 60, i / 60)
      if (i >= 36 && i % 4 === 0) assert.ok(bottom(model.root) > -.006, 'sank at frame ' + i)
    }
    for (const part of [model.head, model.left.end, model.right.end, ...(boss ? [model.weapon.tip] : [])]) {
      assert.ok(bottom(part) < .035, 'body or weapon suspended above the floor')
    }
    assert.ok(!fires.visible)
    model.root.traverseVisible(o => {
      if (o.isSprite) assert.equal(o.material.opacity, 0)
      if (o.isLight) assert.equal(o.intensity, 0)
    })
    assert.deepEqual([mats.eye.color, mats.heart.color, mats.hot.color], original)

    const settled = stillFrame(model)
    frame(world, 75, 75)
    assert.deepEqual(stillFrame(model), settled)

    duel.result = null
    Object.assign(foe, { health: foe.maxHealth, flinch: 0 })
    frame(duel, 76, 0)
    assert.ok(bottom(model.head) > 1.8 && fires.visible)
    if (!boss) assert.ok(model.furnace.intensity > 0)
  })
}
