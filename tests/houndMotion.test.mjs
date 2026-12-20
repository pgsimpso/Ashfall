import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene, Texture, Vector3 } from 'three'
import { investigator } from '../src/art/investigator.ts'
import { materials } from '../src/art/materials.ts'
import { Duel } from '../src/game/duel.ts'
import { roadPack } from '../src/game/layout.ts'
import { attacks, tick } from '../src/game/moves.ts'
import { HeroMotion } from '../src/view/heroMotion.ts'
import { createHound } from '../src/view/houndMotion.ts'

const position = joint => joint.getWorldPosition(new Vector3())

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
