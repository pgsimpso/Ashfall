import { SpotLight, type Group, type Scene } from 'three'
import { fiend } from '../art/fiend.ts'
import type { Materials } from '../art/materials.ts'
import { group } from '../art/model.ts'
import type { Rig } from '../art/rig.ts'
import { Duel, type Foe } from '../game/duel.ts'
import { enemies, enemyIds, roadPack, type EnemyId } from '../game/layout.ts'
import { distance, ramp } from '../game/math.ts'
import type { Parish } from '../game/parish.ts'
import { contactShadows } from './atmosphere.ts'
import { stairPose } from './enemySteps.ts'
import { FiendMotion } from './fiendMotion.ts'
import { createHound } from './houndMotion.ts'
import { createKeeper } from './keeperMotion.ts'
import type { Gait } from './motion.ts'
import { createWatch } from './watchMotion.ts'

export interface Actor {
  gait?: Gait
  model: Rig & { weapon: { tip: Group } }
  target: Group
  visibilityChanged?(visible: boolean): void
  update(duel: Duel, time: number, dt: number, endTime: number, foe: Foe): number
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
        const lights = [model.furnace, model.weapon.light].map(light => ({ light, joint: light.parent! }))
        return {
          model, gait: motion.gait, target: group(model.chest, 0, .48, -.24),
          // Three compiles every lit material again when a point light leaves
          // the scene. Keep both present but dark while the rig is culled.
          visibilityChanged(visible) {
            for (const { light, joint } of lights) {
              if (!visible) light.intensity = 0
              const parent = visible ? joint : scene
              parent.add(light)
            }
          },
          update(duel, time, dt, endTime, foe) {
            motion.update(model, duel, time, dt, endTime, foe)
            return motion.gait.step
          },
        }
      }
    }
  }

  const ids: EnemyId[] = parish ? enemyIds : ['fiend']
  const cast = ids.flatMap(id => {
    const spawns = id === 'road' ? roadPack : [enemies[id]]
    const scale = id === 'bell' ? 1.8 : id === 'fiend' ? 1.48 : 1
    return spawns.map((_, slot) => {
      const actor = create(id, slot)
      const shade = contactShadows(ground, actor.model, scale, id === 'road', parish)
      return { id, slot, actor, shade }
    })
  })
  // The Keeper waits in the nave outside the world simulation until the veil
  // closes. All other bodies belong to the live simulation even out of combat.
  const vigil = new Duel(1, 'bell', undefined, [enemies.bell])
  const actors: (Actor | undefined)[] = []
  const steps: number[] = []
  // The diver's blue porthole sweeps across the deck as he looks away.
  // Keep the light count constant even when the diver is culled.
  const lamp = parish ? new SpotLight(0x6adaff, 0, 6.8, .39, .96, 1.85) : null
  if (lamp) scene.add(lamp, lamp.target)

  return (duel: Duel, time: number, dt: number, endTime: number) => {
    const floor = duel.height(duel.hero)
    // The open shortcut gives a sightline down the nave from the street.
    const seeNave = Math.abs(duel.hero.x) < 15.5 && duel.hero.z > -38
      && (duel.hero.z < 0 || !!parish?.gates.doors)
    actors.length = steps.length = duel.foes.length
    actors.fill(undefined)
    steps.fill(0)
    if (lamp) lamp.intensity = 0
    for (const { id, slot, actor, shade } of cast) {
      const waiting = id === 'bell' && duel.inWorld && !parish?.file.bell
      const state = waiting ? vigil : duel
      const i = state.foes.findIndex(f => f.id === id && f.slot === slot)
      const foe = state.foes[i]
      const root = actor.model.root
      const age = waiting ? 0 : (foe?.deathTime ?? 0) + endTime
      const visible = !!foe && (foe.health > 0 || age < 1.58) && (waiting ? seeNave : distance(duel.hero, foe) < 44)
      if (visible !== root.visible) actor.visibilityChanged?.(visible)
      root.visible = visible
      if (root.visible) {
        const foot = actor.update(state, time, dt, age, foe)
        const height = state.height(foe)
        if (state.inWorld) stairPose(actor.model, foe, height, dt, actor.gait)
        root.position.y = height - floor
        if (!foe.health && state.inWorld) root.position.y -= 1.5 * ramp(.7, 1.43, age)
        if (lamp && id === 'east') {
          actor.model.head.localToWorld(lamp.position.set(0, .124, -.215))
          actor.model.head.localToWorld(lamp.target.position.set(0, -1.59, -3.12))
          lamp.intensity = 46 * (foe.health ? 1 : 1 - ramp(0, .25, age))
        }
        if (!waiting) {
          actors[i] = actor
          steps[i] = foot
        }
      }
      shade()
    }
    const selected = duel.foes.indexOf(duel.fiend)
    return { active: actors[selected], actors, steps }
  }
}
