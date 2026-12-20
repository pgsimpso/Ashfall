import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Group, Raycaster, Texture, Vector3 } from 'three'
import { fiend } from '../src/art/fiend.ts'
import { investigator } from '../src/art/investigator.ts'
import { materials } from '../src/art/materials.ts'
import { Duel } from '../src/game/duel.ts'
import { offset } from '../src/game/math.ts'
import { actions, backstabRelease, tick } from '../src/game/moves.ts'
import { FiendMotion } from '../src/view/fiendMotion.ts'
import { HeroMotion } from '../src/view/heroMotion.ts'

const world = joint => joint.getWorldPosition(new Vector3())

test('the axe bites into the Fiend’s back as it buckles, then releases into stagger or death', () => {
  const mats = materials(() => new Texture())
  const hero = investigator(new Group(), mats, { value: 0 })
  const enemy = fiend(new Group(), mats, { value: 0 })
  const body = []
  enemy.chest.traverse(part => { if (part.isMesh) body.push(part) })

  for (const lethal of [false, true]) {
    const duel = Duel.world({ doors: false, sluice: true, lift: 0 })
    const foe = duel.foes.find(f => f.kind === 'fiend')
    const attack = new HeroMotion(), reaction = new FiendMotion()
    const yaw = foe.yaw + (lethal ? -.25 : .25)
    Object.assign(duel.hero, offset(foe, yaw, -2.1), { yaw })
    if (lethal) foe.health = 1
    duel.command('light')

    let feet, previous, highest = 0, lowest = Infinity
    for (let i = 0; i < 60; i++) {
      duel.step()
      duel.step()
      attack.update(hero, duel, duel.elapsed, 2 * tick, 0)
      reaction.update(enemy, duel, duel.elapsed, 2 * tick, foe.deathTime, foe)
      duel.events.length = 0
      const t = duel.hero.time
      if (t < actions.backstab.contact) continue
      const head = world(enemy.head)
      if (previous) assert.ok(head.distanceTo(previous) < .16, 'head snapped at ' + t)
      previous = head
      const edge = world(hero.axe.edge)
      const blade = enemy.chest.worldToLocal(edge.clone())
      if (t < backstabRelease - .015) {
        // Test the edge against the actual back plates, excluding flame sprites.
        enemy.chest.updateWorldMatrix(true, true)
        const origin = world(hero.axe.head)
        const ray = new Raycaster(origin, edge.clone().sub(origin).normalize(), 0, origin.distanceTo(edge))
        assert.ok(ray.intersectObjects(body, false).length, 'axe missed at ' + t)
        assert.ok(Math.abs(blade.x) < .16 && blade.y > .3 && blade.y < .57 && blade.z > 0)
        highest = Math.max(highest, head.y)
        lowest = Math.min(lowest, head.y)
        feet ??= enemy.legs.map(leg => world(leg.end))
        enemy.legs.forEach((leg, j) => assert.ok(world(leg.end).distanceTo(feet[j]) < .005))
        const mace = new Box3()
        for (const part of enemy.right.end.children) {
          if (part !== enemy.weapon.tip) mace.expandByObject(part, true)
        }
        assert.ok(mace.min.y > 0, 'mace through floor at ' + t)
      }
      if (t > backstabRelease + .1) assert.ok(blade.z > .6, 'axe still embedded')
    }
    assert.ok(highest - lowest > .25)
    assert.ok(duel.hero.time > backstabRelease + .1)
    assert.ok(lethal ? foe.deathTime > 0 : foe.stun > 0)
  }
})
