import {
  Color, DirectionalLight, FogExp2, HemisphereLight, PCFShadowMap, PerspectiveCamera,
  Scene, WebGLRenderer, type Vector3,
} from 'three'
import { makeChapel } from '../art/chapel.ts'
import { loadMaps, materials } from '../art/materials.ts'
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
  camera.position.set(0.56, 1.51, 6.17)
  camera.lookAt(-0.45, 1.39, -2.25)

  const moon = new DirectionalLight(0xc7e5ff, 1.45)
  moon.position.set(-1.2, 5.2, -17)
  moon.castShadow = true
  moon.shadow.mapSize.set(2048, 2048)
  moon.shadow.camera.left = moon.shadow.camera.bottom = -10
  moon.shadow.camera.right = moon.shadow.camera.top = 10
  moon.shadow.camera.near = 0.1
  moon.shadow.camera.far = 36
  moon.shadow.normalBias = 0.022
  moon.shadow.bias = -0.00025
  moon.shadow.radius = 2.2
  const fill = new DirectionalLight(0xb8d6ff, 0.75)
  fill.position.set(4, 6, 5)
  scene.add(moon, fill, new HemisphereLight(0xbbdcff, 0x735749, 0.92))

  const clock = { value: 0 }
  const map = await loadMaps()
  const m = materials(map)
  const floor = new WetFloor(scene, map, hdr)
  const film = new Film(hdr)
  const chapel = makeChapel(scene, m, clock)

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
    chapel.update(time, 0)
    floor.render(renderer, scene, camera, clock.value)
    renderer.setRenderTarget(film.input)
    renderer.render(scene, camera)
    film.finish(renderer, time, 0, 0)
  }
  return { draw, project: (p: Vector3) => p.project(camera) }
}
