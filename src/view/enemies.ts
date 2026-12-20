import type { Group, Scene } from 'three'
import { fiend } from '../art/fiend.ts'
import type { Materials } from '../art/materials.ts'
import { group } from '../art/model.ts'
import type { Rig } from '../art/rig.ts'
import { Duel } from '../game/duel.ts'
import { enemies, enemyIds, roadPack, type EnemyId } from '../game/layout.ts'
import { distance, ramp } from '../game/math.ts'
import type { Parish } from '../game/parish.ts'
import { contactShadows } from './atmosphere.ts'
import { FiendMotion } from './fiendMotion.ts'
import { createHound } from './houndMotion.ts'
import { createKeeper } from './keeperMotion.ts'
import { createWatch } from './watchMotion.ts'

export interface Actor {
  model: Rig & { weapon: { tip: Group } }
  target: Group
  update(duel: Duel, time: number, dt: number, endTime: number): number
}

export function createEnemies(scene: Scene, ground: Group, m: Materials, clock: { value: number }, parish?: Parish) {
  function create(id: EnemyId, slot: number): Actor {
    switch (enemies[id].kind) {
      case 'hound': return createHound(scene, m, clock, slot)
      case 'watch': return createWatch(scene, m, clock, false)
      case 'choir': return createWatch(scene, m, clock, true)
      case 'bell': return createKeeper(scene, m, clock)
      case 'fiend': {
        const model = fiend(scene, m, clock)
        const motion = new FiendMotion()
        return {
          model, target: group(model.chest, 0, .48, -.24),
          update(duel, time, dt, endTime) {
            motion.update(model, duel, time, dt, endTime)
            return motion.gait.step
          },
        }
      }
    }
  }

  const ids: EnemyId[] = parish ? enemyIds : ['fiend']
  const cast = ids.flatMap(id => {
    const spawns = id === 'road' ? roadPack : [enemies[id]]
    const idle = new Duel(1, enemies[id].kind, undefined, spawns)
    const scale = id === 'bell' ? 1.8 : id === 'fiend' ? 1.48 : 1
    return spawns.map((spawn, slot) => {
      const actor = create(id, slot)
      const shade = contactShadows(ground, actor.model, scale, id === 'road')
      return { id, slot, actor, spawn, idle, shade }
    })
  })
  const packTargets = cast.filter(entry => entry.id === 'road').map(entry => entry.actor.target)

  return (duel: Duel, time: number, dt: number, endTime: number) => {
    let active: Actor | undefined, step = 0
    for (const { id, slot, actor, spawn, idle, shade } of cast) {
      const fighting = !parish || parish.enemy === id
      // Pack slots persist through lock changes. Only the selected actor drives
      // the lock marker and weapon effects, but all survivors keep animating.
      const state = fighting ? duel : idle
      const foe = state.foes[slot]
      const root = actor.model.root
      const height = parish ? spawn.y - parish.height : 0
      const age = fighting ? (foe?.deathTime ?? 0) + endTime : 0
      // Idle actors keep their own rig and pose even when another foe engages.
      root.visible = fighting ? !!foe && (foe.health > 0 || age < 1.58)
        : parish.alive(id) && Math.abs(height) < 5 && distance(duel.hero, spawn) < 44
      if (root.visible) {
        const foot = actor.update(state, time, dt, age)
        root.position.y = height - (id === 'road' && !foe.health ? 1.5 * ramp(.7, 1.43, age) : 0)
        if (fighting && foe === duel.fiend) {
          active = actor
          step = foot
        }
      }
      shade()
    }
    return { active, step, packTargets }
  }
}
