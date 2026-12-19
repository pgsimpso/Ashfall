import type { Group, Scene } from 'three'
import { fiend } from '../art/fiend.ts'
import type { Materials } from '../art/materials.ts'
import { group } from '../art/model.ts'
import type { Rig } from '../art/rig.ts'
import { Duel } from '../game/duel.ts'
import { enemies, enemyIds, type EnemyId } from '../game/layout.ts'
import { distance } from '../game/math.ts'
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
  function create(id: EnemyId): Actor {
    switch (enemies[id].kind) {
      case 'hound': return createHound(scene, m, clock)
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
  const cast = ids.map(id => {
    const actor = create(id)
    const spawn = enemies[id]
    const idle = new Duel(1, spawn.kind)
    Object.assign(idle.fiend, { x: spawn.x, z: spawn.z, yaw: spawn.yaw })
    const scale = id === 'bell' ? 1.8 : id === 'fiend' ? 1.48 : 1
    const shade = contactShadows(ground, actor.model, scale, spawn.kind === 'hound')
    return { id, actor, spawn, idle, shade }
  })

  return (duel: Duel, time: number, dt: number, endTime: number) => {
    let active: Actor | undefined, step = 0
    for (const { id, actor, spawn, idle, shade } of cast) {
      const fighting = !parish || parish.enemy === id
      const root = actor.model.root
      const height = parish ? spawn.y - parish.height : 0
      // Idle actors keep their own rig and pose even when another foe engages.
      root.visible = fighting ? duel.result !== 'win' || endTime < 1.58
        : parish.alive(id) && Math.abs(height) < 5 && distance(duel.hero, spawn) < 44
      if (root.visible) {
        const foot = actor.update(fighting ? duel : idle, time, dt, fighting ? endTime : 0)
        root.position.y = height
        if (fighting) {
          active = actor
          step = foot
        }
      }
      shade()
    }
    return { active, step }
  }
}
