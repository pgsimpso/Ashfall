import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene, Texture, Vector3 } from 'three'
import { investigator } from '../src/art/investigator.ts'
import { materials } from '../src/art/materials.ts'
import { Duel } from '../src/game/duel.ts'
import { patrolPeriod, roadPack } from '../src/game/layout.ts'
import { attacks, tick } from '../src/game/moves.ts'
import { Parish } from '../src/game/parish.ts'
import { HeroMotion } from '../src/view/heroMotion.ts'
import { createHound } from '../src/view/houndMotion.ts'

const position = joint => joint.getWorldPosition(new Vector3())

test('a resting hound lifts its muzzle and brightens its glass without stepping or giving an attack warning', () => {
  const duel = Duel.world(new Parish().gates)
  const scene = new Scene(), m = materials(() => new Texture())
  for (const foe of duel.foes.filter(f => f.kind === 'hound')) {
    const { model, update } = createHound(scene, m, { value: 0 }, foe.slot)
    const paws = [model.left, model.right, ...model.legs]
    const warning = model.weapon.tip.children.find(child => child.isSprite)
    let glass
    model.chest.traverse(node => {
      if (node.material?.isMeshBasicMaterial && node.material.vertexColors) glass = node.material.color
    })
    update(duel, 0, tick, 0)
    const dim = glass.r
    const planted = paws.map(paw => position(paw.end))
    let previous = position(model.weapon.tip)
    for (let i = 1; i <= 420; i++) {
      foe.alerted = i > 240 && i <= 300
      assert.equal(update(duel, i * tick, tick, 0), 0)
      const muzzle = position(model.weapon.tip)
      assert.ok(muzzle.distanceTo(previous) < .05)
      previous = muzzle
      assert.equal(warning.visible, false)
      for (const [j, paw] of paws.entries()) assert.ok(position(paw.end).distanceTo(planted[j]) < .001)
      if (i <= 240 || i >= 390) {
        assert.ok(muzzle.y > .4 && muzzle.y < .65)
        assert.equal(glass.r, dim)
      } else if (i >= 260 && i <= 300) {
        assert.ok(muzzle.y > .85)
        assert.ok(glass.r > dim * 1.5)
      }
    }
    Object.assign(foe, { alerted: true, attack: 'pounce', time: attacks.pounce.contact - .2 })
    update(duel, 4, tick, 0)
    assert.equal(warning.visible, true)
  }
})

test('a fallen Glassback stays dark and still when its last visible stride was a turn', () => {
  const duel = Duel.world(new Parish().gates), foe = duel.foes[0]
  const m = materials(() => new Texture()), bright = m.eye.color.clone()
  const { model, update } = createHound(new Scene(), m, { value: 0 })
  let eye, glass, tail
  model.root.traverse(node => {
    if (node.isSkinnedMesh) tail = node
    if (node.material?.isMeshBasicMaterial) {
      if (node.material.vertexColors) glass = node.material.color
      else eye = node.material.color
    }
  })
  foe.vx = 2.4
  for (let i = 0; i < 30; i++) {
    foe.yaw += .04
    update(duel, i * tick, tick, 0)
  }
  Object.assign(foe, { vx: 0, health: 0 })
  update(duel, 1, tick, .51)
  assert.ok(eye.r > 0 && eye.r < bright.r)
  update(duel, 10, tick, 9)
  assert.equal(eye.r + glass.r, 0)
  assert.ok(m.eye.color.equals(bright), 'the rest of the pack lost its eye glow')
  model.root.updateMatrixWorld(true)
  const vertex = new Vector3()
  for (const part of [model.head, tail]) {
    let gap = Infinity
    part.traverse(mesh => {
      if (!mesh.isMesh) return
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
        gap = Math.min(gap, mesh.getVertexPosition(i, vertex).applyMatrix4(mesh.matrixWorld).y)
      }
    })
    assert.ok(gap > -.005 && gap < .03, 'head or tail missed the road by ' + gap)
  }
  const joints = [model.weapon.tip, model.pelvis, ...tail.skeleton.bones], still = joints.map(position)
  update(duel, 25, tick, 24)
  joints.forEach((joint, i) => assert.ok(position(joint).distanceTo(still[i]) < .0001))
  duel.resetWorld()
  update(duel, 26, tick, 0)
  assert.ok(eye.equals(bright) && glass.r > 0)
})

test('patrolling hounds scent the road and keep supporting paws planted through turns and stops', () => {
  const duel = Duel.world(new Parish().gates)
  const scene = new Scene(), m = materials(() => new Texture())
  const pack = duel.foes.filter(f => f.kind === 'hound').map(foe => {
    const { model, update } = createHound(scene, m, { value: 0 }, foe.slot)
    return { model, update, planted: new Map(), stepped: new Set() }
  })
  for (let frame = 0; frame < patrolPeriod / (2 * tick); frame++) {
    duel.step()
    duel.step()
    for (const { model, update, planted, stepped } of pack) {
      const step = update(duel, duel.elapsed, 2 * tick, 0)
      const height = position(model.weapon.tip).y
      assert.ok(height > .4 && height < .8)
      for (const limb of [model.left, model.right, ...model.legs]) {
        const paw = position(limb.end)
        if (paw.y > .106) {
          if (planted.delete(limb)) stepped.add(limb)
        } else if (!planted.has(limb)) planted.set(limb, paw)
        else assert.ok(paw.distanceTo(planted.get(limb)) < .003, 'supporting paw slipped')
      }
      assert.ok(planted.has(model.left) || planted.has(model.right))
      assert.ok(model.legs.some(limb => planted.has(limb)))
      if (step) assert.ok(planted.has(model.legs[step === 1 ? 1 : 0]), 'splash before touchdown')
    }
  }
  for (const { stepped } of pack) assert.equal(stepped.size, 4)
})

test('resting at a lantern clears unfinished strides before the hounds start their next patrol', () => {
  const game = new Parish(), d = game.duel
  const { update, model } = createHound(new Scene(), materials(() => new Texture()), { value: 0 }, 2)
  const draw = () => {
    d.step()
    d.step()
    return update(d, d.elapsed, 2 * tick, 0)
  }
  for (let frame = 0; frame < 280; frame++) draw()
  assert.ok(Math.hypot(d.foes[2].vx, d.foes[2].vz) > 0)
  Object.assign(d.hero, { x: -2.46, z: 32 })
  game.interact()
  assert.ok(game.signals.includes('rest'))
  assert.equal(draw(), 0)
  const paws = [model.left, model.right, ...model.legs]
  const starts = paws.map(p => position(p.end))
  for (let frame = 0; frame < 45; frame++) {
    assert.equal(draw(), 0)
    for (const [i, paw] of paws.entries()) assert.ok(position(paw.end).distanceTo(starts[i]) < .003)
  }
})

test('a crowded hound keeps its muzzle clear of the investigator through axe impacts and hit-stop', () => {
  const scene = new Scene(), m = materials(() => new Texture()), clock = { value: 0 }
  const hero = investigator(scene, m, clock)
  for (const slot of [0, 1, 2]) {
    const { model, update } = createHound(scene, m, clock, slot)
    for (const heavy of [false, true]) {
      const duel = new Duel(1, 'hound', () => {})
      const motion = new HeroMotion()
      Object.assign(duel.hero, { x: 0, z: 0, yaw: 0 })
      Object.assign(duel.fiend, { x: 0, z: heavy ? -2.55 : -2.35, yaw: Math.PI, cooldown: 9, health: 1000 })
      const hits = new Set()
      let previous
      for (let i = -1; i < 146; i++) {
        if (heavy ? i === 0 : [0, 28, 76].includes(i)) duel.command(heavy ? 'heavy' : 'light')
        if (i >= 0) duel.step()
        if (duel.hitStop > 0) hits.add(duel.hero.action)
        motion.update(hero, duel, duel.elapsed, tick, 0)
        update(duel, duel.elapsed, tick, 0, duel.fiend)
        const tip = position(model.weapon.tip)
        if (previous) assert.ok(tip.distanceTo(previous) < .08, 'muzzle jumped between ticks')
        previous = tip
        // Check both rigs in the moving chest frame, from belt to shoulders.
        const p = hero.chest.worldToLocal(tip.clone())
        assert.ok(Math.hypot(p.x, p.z, p.y - Math.max(0, Math.min(.52, p.y))) > .32)
      }
      assert.deepEqual([...hits], heavy ? ['heavy'] : ['light', 'return', 'cleave'])
    }
  }
})

test('pouncing hounds compress, strike on the forepaws and absorb the landing through the hips', () => {
  const duel = new Duel(1, 'hound', undefined, roadPack)
  for (const [slot, foe] of duel.foes.entries()) {
    const { model, update } = createHound(new Scene(), materials(() => new Texture()), { value: 0 }, slot)
    foe.attack = 'pounce'
    const pose = offset => {
      foe.time = attacks.pounce.contact + offset
      update(duel, foe.time, tick, 0)
      const feet = [model.left, model.right, ...model.legs].map(limb => position(limb.end).y)
      assert.ok(feet.every(y => y > .104))
      return { hips: position(model.pelvis).y, feet }
    }
    assert.ok(pose(-.51).hips < .85)
    assert.ok(pose(-.24).feet.every(y => y > .6))
    const { feet, hips } = pose(0)
    assert.ok(Math.max(feet[0], feet[1]) < .15)
    assert.ok(Math.min(feet[2], feet[3]) > .36)
    const tip = position(model.weapon.tip)
    assert.ok(Math.abs(Math.hypot(tip.x - foe.x, tip.z - foe.z) - attacks.pounce.reach) < .13)
    const landing = pose(.12)
    assert.ok(landing.feet.every(y => y < .106))
    assert.ok(hips - landing.hips > .23)
    assert.ok(pose(.36).hips > landing.hips + .15)
  }
})

test('a hound steps through slow and fast pivots without sliding its planted paws', () => {
  const { model, update } = createHound(new Scene(), materials(() => new Texture()), { value: 0 })
  for (const rate of [1.1, -4.8]) {
    const duel = new Duel(1, 'hound')
    const planted = new Map()
    const steps = new Set()
    for (let i = 0; i < 240; i++) {
      duel.fiend.yaw += rate * tick
      const step = update(duel, i * tick, tick, 0)
      if (i < 90) continue
      if (step) steps.add(step)
      for (const limb of [model.left, model.right, ...model.legs]) {
        const paw = position(limb.end)
        if (paw.y > .106) planted.delete(limb)
        else if (!planted.has(limb)) planted.set(limb, paw)
        else assert.ok(paw.distanceTo(planted.get(limb)) < .003)
      }
      assert.ok(planted.size >= 2)
    }
    assert.equal(steps.size, 2)
  }
})
