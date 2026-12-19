import {
  Color, FogExp2, PCFShadowMap, PerspectiveCamera,
  Scene, Vector3, WebGLRenderer,
} from 'three'
import { makeChapel } from '../art/chapel.ts'
import { investigator } from '../art/investigator.ts'
import { fiend } from '../art/fiend.ts'
import { loadMaps, materials } from '../art/materials.ts'
import { illuminate } from './light.ts'
import { Sightline } from './sightline.ts'
import { ChaseCamera } from './camera.ts'
import { HeroMotion } from './heroMotion.ts'
import { FiendMotion } from './fiendMotion.ts'
import { Duel } from '../game/duel.ts'
import { enemies } from '../game/layout.ts'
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
  scene.fog = new FogExp2(0x2d4050, 0.029)
  const camera = new PerspectiveCamera(46, 1, 0.065, 180)
  const chase = new ChaseCamera()
  chase.district = !!parish
  const target = new Vector3()
  const sightline = new Sightline()

  const moon = illuminate(renderer, scene, hdr)

  const clock = { value: 0 }
  const map = await loadMaps()
  const m = materials(map)
  const floor = new WetFloor(scene, map, hdr, !parish)
  const film = new Film(hdr)
  const chapel = parish ? undefined : makeChapel(scene, m, clock)
  const district = parish ? makeDistrict(scene, m, clock, floor, parish, moon) : undefined
  const idle = new Duel()
  const hero = investigator(scene, m, clock)
  const demon = fiend(scene, m, clock)
  const heroMotion = new HeroMotion()
  const fiendMotion = new FiendMotion()
  const air = atmosphere(scene, floor.ground, clock, !!parish)
  const shadeHero = contactShadows(floor.ground, hero, 1)
  const shadeFiend = contactShadows(floor.ground, demon, 1.48)
  const fx = makeEffects(scene, chase, clock, chapel?.sources ?? [], air.ripples, hero, demon)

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
    film.resize(w, h)
    floor.resize(w, h, !preferences.low)
    air.quality(!preferences.low)
    chase.reducedMotion = preferences.reduced
  }
  resize()
  window.addEventListener('resize', resize)
  function draw(duel: Duel, time: number, dt: number, endTime: number) {
    clock.value = time
    chase.update(camera, duel, dt, time, endTime)
    if (parish) sightline.adjust(camera, duel.hero, parish.height, parish.gates, dt)
    heroMotion.update(hero, duel, time, dt, endTime)
    const id = district?.nearest()
    const enemy = id ? enemies[id] : undefined
    if (duel.kind === 'roam' && enemy) Object.assign(idle.fiend, enemy)
    fiendMotion.update(demon, duel.kind === 'roam' ? idle : duel, time, dt, endTime)
    demon.root.scale.setScalar(enemy?.kind === 'watch' ? .74 : enemy?.kind === 'bell' ? 1.29 : 1)
    if (parish && enemy) demon.root.position.y = enemy.y - parish.height
    const storm = time % 19.4
    const lightning = chase.reducedMotion ? 0 :
      Math.max(0, 1 - Math.abs(storm - 9.05) * 12, 0.62 - Math.abs(storm - 9.28) * 6)
    moon.intensity = 1.45 + 2.4 * lightning
    chapel?.update(time, lightning, camera.position, duel.hero)
    district?.update(dt, camera, lightning)
    fx.footfall(hero, heroMotion.gait.step)
    fx.footfall(demon, fiendMotion.gait.step)
    const { hurt, flash } = fx.draw(duel, dt, endTime)
    if (district && !enemy) demon.root.visible = false
    shadeHero()
    shadeFiend()
    if (parish) {
      const cover = parish.height < -3 || parish.area === 'nave' || parish.area === 'porch'
      air.update(dt, duel.hero.x, duel.hero.z, cover ? 0 : 1)
    } else air.update(dt)
    floor.render(renderer, scene, camera, clock.value)
    renderer.setRenderTarget(film.input)
    renderer.render(scene, camera)
    film.finish(renderer, time, hurt, flash)
    demon.chest.localToWorld(target.set(0, 0.48, -0.24)).project(camera)
    return { hero: heroMotion.gait.step, fiend: fiendMotion.gait.step, target }
  }
  function unlock(duel: Duel) {
    duel.viewYaw = -camera.rotation.y
    duel.viewPitch = -camera.rotation.x
    duel.locked = false
  }
  return { draw, resize, unlock }
}
