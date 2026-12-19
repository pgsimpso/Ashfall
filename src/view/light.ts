import {
  Color, DirectionalLight, HemisphereLight, Mesh, PMREMGenerator, Scene,
  type WebGLRenderer,
} from 'three'
import { glow } from '../art/materials.ts'
import { box } from '../art/model.ts'

/**
 * Broad reflections of the arched opening and clerestory windows. Keeping the
 * bright panels in a separate environment lets the armour read even in shadow.
 */
function reflections(renderer: WebGLRenderer) {
  const room = new Scene()
  room.background = new Color(0x152033)
  const opening = glow(0xc7e5ff, 4.2)
  const glass = glow(0x85beff, 2.68)
  const amber = glow(0xff954f, 2.25)
  box(room, opening, [0, 2.8, -8], [4.5, 6.7, 0.2])
  for (const side of [-1, 1]) {
    for (const z of [-5, 0, 5]) box(room, glass, [side * 6, 2, z], [0.12, 4.3, 1.36])
    box(room, amber, [side * 3.7, 0.66, 3.5], [0.95, 1.9, 0.3])
    box(room, glass, [side * 2, 3.4, 8], [1.23, 4.9, 0.1])
  }
  const generator = new PMREMGenerator(renderer)
  const probe = generator.fromScene(room, 0.054, 0.1, 30, { size: 128 })
  generator.dispose()
  room.children.forEach(node => {
    if (node instanceof Mesh) node.geometry.dispose()
  })
  opening.dispose()
  glass.dispose()
  amber.dispose()
  return probe.texture
}

export function illuminate(renderer: WebGLRenderer, scene: Scene, hdr: boolean) {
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
  const fill = new DirectionalLight(0xb8d6ff, 0.7)
  fill.position.set(4, 6, 5)
  scene.add(moon, fill, new HemisphereLight(0xbbdcff, 0x735749, hdr ? 0.62 : 0.98))
  if (hdr) {
    scene.environment = reflections(renderer)
    scene.environmentIntensity = 0.63
  }
  return moon
}
