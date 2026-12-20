import assert from 'node:assert/strict'
import test from 'node:test'
import { Raycaster, Scene, Texture, Vector3 } from 'three'
import { investigator } from '../src/art/investigator.ts'
import { materials } from '../src/art/materials.ts'
import { Duel } from '../src/game/duel.ts'
import { offset } from '../src/game/math.ts'
import { actions, backstabRelease, tick } from '../src/game/moves.ts'
import { HeroMotion } from '../src/view/heroMotion.ts'
import { createHound } from '../src/view/houndMotion.ts'

const position = joint => joint.getWorldPosition(new Vector3())

test('the axe bites each Glassback’s back and stays planted until extraction, lethal or not', () => {
  const scene = new Scene(), m = materials(() => new Texture()), clock = { value: 0 }
  const hero = investigator(scene, m, clock)
  for (const slot of [0, 1, 2]) {
    const { model, update } = createHound(scene, m, clock, slot)
    const paws = [model.left, model.right, ...model.legs], hide = []
    model.chest.traverse(mesh => { if (mesh.material === m.ash) hide.push(mesh) })
    for (const level of [1, 6]) {
      const d = Duel.world({ doors: false, sluice: false, lift: -9 }, level)
      const f = d.foes[slot], h = d.hero, motion = new HeroMotion()
      const yaw = f.yaw + (1 - slot) * .8
      Object.assign(h, offset(f, yaw, -2.15), { yaw })
      for (const other of d.foes) if (other !== f) other.health = 0

      let previous, planted, start, samples = 0, drop = 0, recoil = 0
      for (let frame = -1; frame < 2 / tick; frame++) {
        if (frame === 0) d.command('light')
        if (frame >= 0) d.step()
        clock.value += tick
        motion.update(hero, d, clock.value, tick, 0)
        update(d, clock.value, tick, f.deathTime, f)
        d.events.length = 0
        if (frame >= 0 && !h.action) break
        const muzzle = position(model.weapon.tip)
        if (h.time >= actions.backstab.contact) {
          assert.ok(muzzle.distanceTo(previous) < .09, 'head jumped on impact or extraction')
        }
        previous = muzzle
        if (h.time < actions.backstab.contact) continue
        const edge = position(hero.axe.edge)
        if (h.time > backstabRelease + .1) assert.ok(model.chest.worldToLocal(edge).z > .6, 'axe still embedded')
        if (d.pinnedTarget !== f) continue

        const hips = position(model.pelvis)
        start ??= { muzzle, hips }
        drop = Math.max(drop, start.hips.y - hips.y)
        recoil = Math.max(recoil, muzzle.y - start.muzzle.y)
        planted ??= paws.map(paw => position(paw.end))
        for (const [i, paw] of paws.entries()) {
          assert.ok(position(paw.end).distanceTo(planted[i]) < .003, 'paw slipped under the blow')
        }
        // The cutting edge must pass through the hide, even as the hound buckles.
        const head = position(hero.axe.head)
        const ray = new Raycaster(head, edge.clone().sub(head).normalize(), 0, edge.distanceTo(head))
        model.chest.updateWorldMatrix(true, true)
        assert.ok(ray.intersectObjects(hide, false).length, 'axe missed the back')
        samples++
      }
      assert.ok(samples >= Math.floor((backstabRelease - actions.backstab.contact) / tick))
      assert.ok(drop > .16 && recoil > .4)
      assert.ok(level === 1 ? f.deathTime > .4 : f.stun > 0)
    }
  }
})
