import {
  Color, FogExp2, PCFShadowMap, PerspectiveCamera,
  Scene, Vector3, WebGLRenderer,
} from 'three'
import { makeChapel } from '../art/chapel.ts'
import { investigator } from '../art/investigator.ts'
import { loadMaps, materials } from '../art/materials.ts'
import { illuminate } from './light.ts'
import { Sightline } from './sightline.ts'
import { ChaseCamera } from './camera.ts'
import { HeroMotion } from './heroMotion.ts'
import { createEnemies } from './enemies.ts'
import type { Duel } from '../game/duel.ts'
import type { Parish } from '../game/parish.ts'
import { makeDistrict } from '../art/district.ts'
import { Film } from './film.ts'
import { WetFloor } from './wetFloor.ts'
import { atmosphere, contactShadows } from './atmosphere.ts'
import { makeEffects } from './effects.ts'
import { preferences } from '../ui/preferences.ts'

export async function createStage(canvas: HTMLCanvasElement, parish?: Parish) {
  const renderer = new WebGLRenderer({ canvas, powerPreference: 'high-performance', alpha: false })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  const hdr = renderer.extensions.has('EXT_color_buffer_float')
  const scene = new Scene()
  scene.background = new Color(0x21384d)
  scene.fog = new FogExp2(0x2d4050, 0.018)
  const camera = new PerspectiveCamera(46, 1, 0.065, 180)
  const chase = new ChaseCamera()
  chase.district = !!parish
  const target = new Vector3()
  const pack: Vector3[] = []
  const sightline = new Sightline()

  const moon = illuminate(renderer, scene, hdr)

  const clock = { value: 0 }
  const map = await loadMaps()
  const m = materials(map)
  const floor = new WetFloor(scene, map, hdr, !parish)
  const film = new Film(hdr, !!parish)
  const chapel = parish ? undefined : makeChapel(scene, m, clock)
  const district = parish ? makeDistrict(scene, m, clock, floor, parish, moon) : undefined
  const hero = investigator(scene, m, clock)
  const updateEnemies = createEnemies(scene, floor.ground, m, clock, parish)
  const heroMotion = new HeroMotion()
  const air = atmosphere(floor.ground, clock, parish)
  const shadeHero = contactShadows(floor.ground, hero, 1, false, parish)
  const fx = makeEffects(scene, chase, clock, chapel?.sources ?? [], air.ripples, hero, parish)

  function resize() {
    const width = Math.max(1, innerWidth), height = Math.max(1, innerHeight)
    const shadowSize = preferences.low ? 1024 : 2048
    if (moon.shadow.mapSize.x !== shadowSize) {
      // Let Three rebuild the target and its separate depth texture together.
      moon.shadow.map?.dispose()
      moon.shadow.map = null
      moon.shadow.mapSize.set(shadowSize, shadowSize)
    }
    const budget = preferences.low ? 860000 : 3400000
    const scale = Math.min(devicePixelRatio, preferences.low ? 1 : 1.65, Math.sqrt(budget / (width * height)))
    const w = Math.max(1, Math.floor(width * scale))
    const h = Math.max(1, Math.floor(height * scale))
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    renderer.setSize(w, h, false)
    film.resize(w, h, preferences.low)
    floor.resize(w, h, !preferences.low)
    air.quality(!preferences.low)
    chase.reducedMotion = preferences.reduced
  }
  // Prepare the hidden regions against the same HDR target as the main pass.
  // Otherwise entering the pump hall or unsealing the nave can stall combat.
  renderer.setRenderTarget(film.input)
  await renderer.compileAsync(scene, camera)
  renderer.setRenderTarget(null)
  resize()
  window.addEventListener('resize', resize)
  function draw(duel: Duel, time: number, dt: number, endTime: number) {
    clock.value = time
    chase.update(camera, duel, dt, time, endTime, parish?.opening)
    if (parish) sightline.adjust(camera, duel.hero, parish.height, parish.gates, dt, duel.locked ? duel.kind : undefined)
    heroMotion.update(hero, duel, time, dt, endTime, parish)
    const { active, actors, steps } = updateEnemies(duel, time, dt, endTime)
    const storm = time % 19.4
    const lightning = chase.reducedMotion ? 0 :
      Math.max(0, 1 - Math.abs(storm - 9.05) * 12, 0.62 - Math.abs(storm - 9.28) * 6)
    moon.intensity = 1.45 + 2.4 * lightning
    chapel?.update(time, lightning, camera.position, duel.hero)
    district?.update(camera, lightning)
    fx.footfall(hero, heroMotion.gait.step)
    actors.forEach((actor, i) => {
      if (actor && steps[i]) fx.footfall(actor.model, steps[i])
    })
    const { hurt, flash } = fx.draw(duel, dt, endTime, actors)
    shadeHero()
    air.update(dt)
    floor.render(renderer, scene, camera, clock.value)
    renderer.setRenderTarget(film.input)
    renderer.render(scene, camera)
    film.finish(renderer, camera, moon, parish?.height ?? 0, time, hurt, flash, lightning)
    if (active) active.target.getWorldPosition(target).project(camera)
    else target.set(0, 0, 2)
    pack.length = actors.length
    actors.forEach((actor, i) => {
      const mark = pack[i] ??= new Vector3()
      if (!actor) return mark.set(0, 0, 2)
      const kind = duel.foes[i].kind
      actor.target.getWorldPosition(mark)
      mark.y += kind === 'hound' ? 1.39 : kind === 'fiend' ? 1.46 : kind === 'bell' ? 2.34 : 1.05
      mark.project(camera)
    })
    return { hero: heroMotion.gait.step, fiend: steps, target, pack }
  }
  function unlock(duel: Duel) {
    duel.viewYaw = -camera.rotation.y
    duel.viewPitch = -camera.rotation.x
    duel.locked = false
  }
  return { draw, resize, unlock }
}
