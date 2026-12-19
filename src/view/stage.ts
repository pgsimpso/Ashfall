import {
  Color, FogExp2, PCFShadowMap, PerspectiveCamera,
  Scene, WebGLRenderer, type Vector3,
} from 'three'
import { makeChapel } from '../art/chapel.ts'
import { investigator, idleHero } from '../art/investigator.ts'
import { fiend, idleFiend } from '../art/fiend.ts'
import { loadMaps, materials } from '../art/materials.ts'
import { illuminate } from './light.ts'
import { Film } from './film.ts'
import { WetFloor } from './wetFloor.ts'

export async function createStage(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, powerPreference: 'high-performance', alpha: false })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  const hdr = renderer.extensions.has('EXT_color_buffer_float')
  const scene = new Scene()
  scene.background = new Color(0x21384d)
  scene.fog = new FogExp2(0x2d4050, 0.029)
  const camera = new PerspectiveCamera(46, 1, 0.065, 92)
  camera.position.set(0.58, 1.42, 6.26)
  camera.lookAt(-0.61, 1.31, -2.25)

  illuminate(renderer, scene, hdr)

  const clock = { value: 0 }
  const map = await loadMaps()
  const m = materials(map)
  const floor = new WetFloor(scene, map, hdr)
  const film = new Film(hdr)
  const chapel = makeChapel(scene, m, clock)
  const hero = investigator(scene, m, clock)
  hero.root.position.set(-0.68, 0, 3.9)
  hero.root.rotation.y = -0.14
  const demon = fiend(scene, m, clock)
  demon.root.position.set(0.22, 0, -2.25)
  demon.root.rotation.y = -Math.PI - 0.14

  function resize() {
    const aspect = innerWidth / innerHeight
    const scale = Math.min(devicePixelRatio, 1.5, Math.sqrt(2600000 / (innerWidth * innerHeight)))
    const w = Math.floor(innerWidth * scale)
    const h = Math.floor(innerHeight * scale)
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    renderer.setSize(w, h, false)
    film.resize(w, h)
    floor.resize(w, h, true)
  }
  resize()
  window.addEventListener('resize', resize)
  function draw(time: number) {
    clock.value = time
    idleHero(hero, time)
    idleFiend(demon, time)
    chapel.update(time, 0)
    floor.render(renderer, scene, camera, clock.value)
    renderer.setRenderTarget(film.input)
    renderer.render(scene, camera)
    film.finish(renderer, time, 0, 0)
  }
  return { draw, project: (p: Vector3) => p.project(camera) }
}
