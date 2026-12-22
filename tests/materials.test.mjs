import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { Scene, Texture } from 'three'
import { keeper } from '../src/art/keeper.ts'
import { materials, retroTiles } from '../src/art/materials.ts'

test('non-metal materials never reuse riveted iron.webp or iron-n.webp maps', () => {
  const created = new Map()
  const mats = materials(name => {
    let t = created.get(name)
    if (!t) {
      t = new Texture()
      t.name = name
      created.set(name, t)
    }
    return t
  })

  const nonMetals = [
    'stone', 'cut', 'rock', 'wood', 'black', 'rubber', 'coat', 'trim',
    'hide', 'canvas', 'helm', 'stripe', 'tape', 'glass', 'armor', 'horn', 'ash',
  ]
  for (const key of nonMetals) {
    const mat = mats[key]
    assert.ok(mat, `missing material ${key}`)
    for (const slot of ['map', 'roughnessMap', 'normalMap']) {
      const tex = mat[slot]
      if (!tex) continue
      assert.notEqual(tex.name, 'iron', `non-metal ${key}.${slot} leaked riveted iron.webp`)
      assert.notEqual(tex.name, 'iron-n', `non-metal ${key}.${slot} leaked riveted iron-n.webp`)
    }
  }

  // Dedicated cloth, wood, and aligned cut-stone maps are bound cleanly
  assert.equal(mats.wood.map.name, 'wood')
  assert.equal(mats.wood.normalMap.name, 'wood-n')
  assert.equal(mats.cut.map.name, 'slate')
  assert.equal(mats.cut.normalMap.name, 'slate-n', 'cut must pair slate diffuse with aligned slate-n normalMap')
  assert.equal(mats.horn.map.name, 'basalt')
  assert.equal(mats.horn.normalMap.name, 'basalt-n')
  assert.equal(mats.ash.map.name, 'basalt')
  assert.equal(mats.ash.normalMap.name, 'basalt-n')
  // Cut stone, horn, and ash must compensate for dark slate/basalt maps rather than collapsing to near-black
  assert.ok(mats.cut.color.r > 0.8 && mats.cut.color.g > 0.7, 'cut carved stone tint too dark for slate.webp')
  assert.ok(mats.horn.color.r > 0.65, 'horn tint too dark for basalt.webp')
  assert.ok(mats.ash.color.r > 0.35, 'ash tint too dark for basalt.webp')

  // Bell Keeper shoulder candle wax uses organic grain-n normal map, never cloth weave or riveted iron
  const k = keeper(new Scene(), mats, { value: 0 })
  let waxChecked = false
  k.root.traverse(o => {
    const list = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []
    for (const mat of list) {
      if (mat.color?.getHex?.() === 0xffdfb7) {
        waxChecked = true
        assert.equal(mat.normalMap?.name, 'grain-n', 'Bell Keeper wax should use grain-n normalMap')
      }
    }
  })
  assert.ok(waxChecked, 'expected to inspect Bell Keeper candle wax material')
  for (const key of ['coat', 'canvas', 'trim', 'stripe', 'tape']) {
    assert.equal(mats[key].map.name, 'cloth', `${key} should use cloth.webp diffuse`)
    assert.equal(mats[key].roughnessMap.name, 'cloth', `${key} should use cloth roughnessMap`)
    assert.equal(mats[key].normalMap.name, 'cloth-n', `${key} should use cloth-n normalMap`)
  }
  for (const key of ['hide', 'rubber', 'helm']) {
    assert.equal(mats[key].map.name, 'cloth', `${key} should use cloth.webp diffuse`)
    assert.equal(mats[key].normalMap.name, 'grain-n', `${key} should use grain-n normalMap`)
  }

  // Metal materials retain iron / iron-n
  assert.equal(mats.iron.map.name, 'iron')
  assert.equal(mats.steel.map.name, 'iron')
  assert.equal(mats.bronze.normalMap.name, 'iron-n')
  assert.equal(mats.brass.normalMap.name, 'iron-n')

  // All new tile textures exist on disk and opt into retro nearest/mipmap filtering
  for (const file of ['cloth.webp', 'cloth-n.webp', 'wood.webp', 'wood-n.webp']) {
    assert.ok(fs.existsSync('src/assets/' + file), `missing generated texture src/assets/${file}`)
    assert.ok(retroTiles.has(file.slice(0, -5)), `retroTiles missing ${file.slice(0, -5)}`)
  }
})
