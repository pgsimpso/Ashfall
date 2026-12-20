import {
  Color, FogExp2,
  Mesh, PointLight, Vector2, type DirectionalLight, type Group, type Material, type PerspectiveCamera, type Scene,
} from 'three'
import { evidence, lanterns } from '../game/layout.ts'
import { lerp, ramp } from '../game/math.ts'
import type { Parish } from '../game/parish.ts'
import { storm } from '../view/storm.ts'
import { flame, halo } from '../view/flame.ts'
import type { WetFloor } from '../view/wetFloor.ts'
import { basilica } from './basilica.ts'
import { cistern } from './cistern.ts'
import { paving } from './construction.ts'
import { brazier } from './fixtures.ts'
import { floodline } from './floodline.ts'
import { floodwater } from './floodwater.ts'
import { waterworks } from './waterworks.ts'
import type { Materials } from './materials.ts'
import { batch, box, cylinder, group } from './model.ts'

// Keep the camera on its arc when it crosses a fence or utility pole.
// Use signed distances along and across the sightline so the ends of a
// long rail stay visible. The shadow pass still sees the entire structure.
function foreground(edges: Group) {
  const focus = new Vector2()
  for (const part of batch(edges).children) {
    if (!(part instanceof Mesh)) continue
    const surface: Material = part.material.clone()
    part.material = surface
    surface.onBeforeCompile = shader => {
      shader.uniforms.focusXZ = { value: focus }
      shader.vertexShader = 'uniform vec2 focusXZ;\nvarying vec2 vBarrier;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vec2 axis = cameraPosition.xz - focusXZ;
        axis /= max(.01, length(axis));
        vec2 p = (modelMatrix * vec4(position, 1.)).xz - focusXZ;
        vBarrier = vec2(dot(p, axis), dot(p, vec2(-axis.y, axis.x)));
      `)
      shader.fragmentShader = 'varying vec2 vBarrier;\n' + shader.fragmentShader.replace('#include <clipping_planes_fragment>', `
        #include <clipping_planes_fragment>
        // Leave a trace of the playable boundary at the investigator's feet.
        float fade = smoothstep(.06, .48, vBarrier.x) * (1. - smoothstep(1.14, 2.07, abs(vBarrier.y)));
        fade *= .83 + .17 * smoothstep(.86, 2.65, vBarrier.x);
        if (fade > fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard;
      `)
    }
  }
  return focus
}

export function makeDistrict(scene: Scene, m: Materials, clock: { value: number }, floor: WetFloor, parish: Parish, moon: DirectionalLight) {
  const town = group(scene)
  const ground = group(floor.ground)
  const sky = storm(scene, m, clock)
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
  const edges = group(town)
  const engine = floodline(town, ground, m, floor, sky, edges)
  const chapel = basilica(town, ground, m, floor, clock, parish, edges)
  const focus = foreground(edges)
  const pumps = cistern(town, ground, m, floor, clock, parish)
  const water = waterworks(ground, m, clock)
  floodwater(ground, m, sky)
  paving(ground, floor.slate, 26, -14.13, -24, 128, 119)

  const clues = evidence.map(({ x, y, z }, i) => {
    const tent = group(town, x, y, z)
    // The two faces of a folded survey marker share a crease. Count the studs
    // to identify it from either approach without a floating label.
    for (const side of [-1, 1]) {
      const fold = group(tent, 0, .183, side * .067)
      fold.rotation.x = -.35 * side
      box(fold, m.stripe, [0, 0, 0], [.41, .39, .014])
      for (let n = 0; n <= i; n++) {
        cylinder(fold, m.black, [(n - i * .5) * .104, 0, side * .008], .038, .038, .005, 14).rotation.x = Math.PI / 2
      }
    }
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
    brazier(lamp, m, true)
    batch(lamp)
    lamp.scale.setScalar(.83)
    flame(lamp, [0, 1.41, 0], 1.1, 1.54, clock, x, true)
    halo(lamp, [0, 1.61, 0], 0x36cbff, 3.1, .98)
  }

  return { update(camera: PerspectiveCamera, flash: number) {
    const { x, z } = parish.hero, y = parish.height
    focus.set(x, z)
    engine(parish.hero, y, camera.position)
    const under = ramp(-4.4, -8.94, y)
    water.visible = y < -3
    town.position.y = ground.position.y = -y
    sky.altitude.value = y
    sky.lightning.value = flash
    moon.position.set(x - 22, 39, z - 16)
    moon.target.position.set(x, 0, z)
    moon.intensity = lerp(2.14, .85, under) + flash
    fog.density = lerp(.0064, .015, under)
    fog.color.copy(high).lerp(low, under)
    clues.forEach(({ tent, mote }, i) => {
      tent.visible = !(parish.file.clues & (1 << i)) || (parish.inspecting === i && parish.gesture > .48)
      mote.material.opacity = .83 + .32 * Math.sin(clock.value * 3.2)
    })
    chapel(camera.position)
    pumps()
  } }
}
