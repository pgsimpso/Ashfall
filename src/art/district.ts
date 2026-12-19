import {
  Color, CylinderGeometry, DoubleSide, FogExp2, MeshBasicMaterial, MirroredRepeatWrapping,
  PointLight, type DirectionalLight, type PerspectiveCamera, type Scene,
} from 'three'
import { enemies, enemyIds, evidence, lanterns, type EnemyId } from '../game/layout.ts'
import { distance, lerp, ramp } from '../game/math.ts'
import type { Parish } from '../game/parish.ts'
import { flame, halo } from '../view/flame.ts'
import type { WetFloor } from '../view/wetFloor.ts'
import { basilica } from './basilica.ts'
import { cistern } from './cistern.ts'
import { paving, sign } from './construction.ts'
import { brazier } from './fixtures.ts'
import { floodline } from './floodline.ts'
import type { Materials } from './materials.ts'
import { batch, box, cylinder, group, mesh, type XYZ } from './model.ts'

export function makeDistrict(scene: Scene, m: Materials, clock: { value: number }, floor: WetFloor, parish: Parish, moon: DirectionalLight) {
  const town = group(scene)
  const ground = group(floor.ground)
  const panorama = m.map('houston')
  panorama.wrapS = MirroredRepeatWrapping
  panorama.repeat.x = 4
  const skySurface = new MeshBasicMaterial({ map: panorama, fog: false, side: DoubleSide })
  const sky = mesh(scene, new CylinderGeometry(101, 101, 138, 76, 1, true), skySurface)
  sky.rotation.y = .67
  sky.castShadow = false
  scene.background = new Color(0x606468)
  const fog = scene.fog = new FogExp2(0xc4a88a, 0.022)
  const high = new Color(0xb6a791), low = new Color(0x4b7074)
  moon.color.set(0xffe0ac)
  const shadow = moon.shadow.camera
  shadow.far = 106
  shadow.left = shadow.bottom = -19
  shadow.top = shadow.right = 19
  shadow.updateProjectionMatrix()
  scene.add(moon.target)
  floodline(town, ground, m, floor)
  const chapel = basilica(town, ground, m, floor, clock, parish)
  const pumps = cistern(town, ground, m, floor, clock, parish)
  paving(ground, floor.slate, 0, -3.18, 62, 146, 95)
  paving(ground, floor.slate, -50, -3.18, -23, 78, 85)
  paving(ground, floor.slate, 26, -14.13, -24, 128, 119)

  const clues = evidence.map(({ x, y, z }, i) => {
    const tent = group(town, x, y, z)
    const card = box(tent, m.stripe, [0, .18, 0], [.41, .39, .022])
    card.rotation.x = -.35
    sign(tent, [0, .19, .08], String(i + 1), .39, '#18120e', '#ffcd63').scale.y = 3.4
    for (let j = 0; j < 6; j++) {
      const shard = cylinder(tent, m.hot, [.28 - j * .075, .035, .35], .099, .015, .084, 3)
      shard.rotation.x = j * .65
    }
    batch(tent)
    const mote = halo(tent, [0, .66, 0], 0xffcb6b, 1.45, 1.22)
    halo(tent, [0, .68, 0], 0xffecba, .51, 1.75)
    return { tent, mote }
  })
  for (const { x, y, z } of lanterns) {
    const light = new PointLight(0x40cbff, 12, 6, 1.77)
    light.position.set(x, y + 1.24, z)
    town.add(light)
    const lamp = group(town, x, y, z)
    brazier(lamp, m)
    batch(lamp)
    lamp.scale.setScalar(.83)
    flame(lamp, [0, 1.41, 0], 1.1, 1.54, clock, x, true)
    halo(lamp, [0, 1.61, 0], 0x36cbff, 3.1, .98)
  }

  function nearest(): EnemyId | null {
    if (parish.enemy) return parish.enemy
    let best = 29, who: EnemyId | null = null
    for (const id of enemyIds) {
      if (!parish.alive(id) || Math.abs(parish.height - enemies[id].y) > 2.2) continue
      const gap = distance(parish.hero, enemies[id])
      if (gap < best) { best = gap; who = id }
    }
    return who
  }

  const sources: XYZ[] = []
  return { sources, nearest, update(dt: number, camera: PerspectiveCamera, flash: number) {
    const { x, z } = parish.hero, y = parish.height
    const under = ramp(-4.4, -8.94, y)
    town.position.y = ground.position.y = -y
    sky.position.set(camera.position.x, 30.6 - y, camera.position.z)
    skySurface.color.setScalar(1.23 + flash)
    moon.position.set(x - 22, 39, z - 16)
    moon.target.position.set(x, 0, z)
    moon.intensity = lerp(2.14, .85, under) + flash
    fog.density = lerp(.0108, .031, under)
    fog.color.copy(high).lerp(low, under)
    clues.forEach(({ tent, mote }, i) => {
      tent.visible = !(parish.file.clues & (1 << i))
      mote.material.opacity = .83 + .32 * Math.sin(clock.value * 3.2)
    })
    chapel(dt)
    pumps(dt)
  } }
}
