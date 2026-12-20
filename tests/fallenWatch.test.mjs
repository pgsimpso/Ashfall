import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene, Texture, Vector3 } from 'three'
import { materials } from '../src/art/materials.ts'
import { Duel } from '../src/game/duel.ts'
import { createWatch } from '../src/view/watchMotion.ts'

// Measure actual surfaces, including skinned sleeves and the tips of the boots.
function bounds(root) {
  let min = Infinity, max = -Infinity
  const point = new Vector3()
  root.traverse(node => {
    if (!node.isMesh) return
    for (let i = 0; i < node.geometry.attributes.position.count; i++) {
      const { y } = node.getVertexPosition(i, point).applyMatrix4(node.matrixWorld)
      min = Math.min(min, y)
      max = Math.max(max, y)
    }
  })
  return { min, max }
}

for (const kind of ['watch', 'choir']) {
  test(kind + ' settles face down with its weapon grounded and lights extinguished until rest', () => {
    const shared = materials(() => new Texture()), clock = { value: 0 }
    const { model, update } = createWatch(new Scene(), shared, clock, kind === 'choir')
    const d = Duel.world({ doors: false, sluice: false, lift: -9 })
    const f = d.foes.find(f => f.kind === kind)
    const draw = age => {
      clock.value = age
      update(d, age, 1 / 60, age, f)
      model.root.updateMatrixWorld(true)
    }
    const lamps = [], halos = []
    model.root.traverse(node => {
      if (node.isSprite) halos.push(node)
      if (node.material?.isMeshBasicMaterial) lamps.push(node.material.color)
    })
    assert.ok(lamps.length && halos.length)
    const colors = lamps.map(c => c.clone())
    const sharedColors = [shared.eye, shared.aqua, shared.candle].map(m => m.color.clone())
    for (const alerted of [false, true]) {
      f.alerted = alerted
      draw(0)
      f.health = 0
      for (let frame = 0; frame <= 60; frame++) draw(frame / 60)
      const body = bounds(model.root)
      assert.ok(body.min > -.003 && body.max < .54)
      for (const part of [model.head, ...model.legs.map(l => l.end), model.left.end, model.weapon.tip.parent]) {
        assert.ok(bounds(part).min < .025)
      }
      assert.ok(lamps.every(c => c.getHex() === 0))
      assert.ok(halos.every(h => !h.visible))
      assert.deepEqual([shared.eye, shared.aqua, shared.candle].map(m => m.color), sharedColors)
      const transforms = new Map()
      model.root.traverse(n => transforms.set(n, n.matrixWorld.clone()))
      draw(25)
      for (const [node, transform] of transforms) {
        assert.ok(transform.elements.every((x, i) => Math.abs(x - node.matrixWorld.elements[i]) < 1e-6))
      }
      d.resetWorld()
      draw(0)
      assert.ok(model.head.getWorldPosition(new Vector3()).y > 1.45)
      assert.deepEqual(lamps, colors)
      assert.ok(halos.some(h => h.visible))
    }
  })
}
