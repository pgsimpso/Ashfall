import { PlaneGeometry, type Group, type Material } from 'three'
import type { Flight } from '../game/stairs.ts'
import type { Point } from '../game/math.ts'
import type { Materials } from './materials.ts'
import { tile } from './masonry.ts'
import { batch, box, cylinder, group, link, mesh, type XYZ } from './model.ts'

export function paving(parent: Group, surface: Material, x: number, y: number, z: number, w: number, d: number) {
  const shape = new PlaneGeometry(w, d)
  tile(shape, w / 3, d / 3)
  const panel = mesh(parent, shape, surface, [x, y, z])
  panel.rotation.x = -Math.PI / 2
  panel.castShadow = false
  return panel
}

export function block(parent: Group, surface: Material, at: XYZ, size: XYZ) {
  const p = box(parent, surface, at, size)
  tile(p.geometry, Math.max(size[0], size[2]) / 3.6, size[1] / 3.6)
  return p
}

export function rail(root: Group, m: Materials, start: XYZ, end: XYZ, fence = false,
  posts: 'all' | 'skipFirst' | 'interior' = 'all') {
  const [x, y, z] = start
  const [a, b, c] = end
  const steps = Math.ceil(Math.hypot(a - x, c - z) / (fence ? 0.29 : 2.2))
  for (let i = posts === 'all' ? 0 : 1; i <= steps - (posts === 'interior' ? 1 : 0); i++) {
    const u = i / steps
    const px = x + (a - x) * u, py = y + (b - y) * u, pz = z + (c - z) * u
    const main = !fence || i % 7 === 0
    cylinder(root, m.iron, [px, py + 0.52, pz], main ? 0.054 : 0.021, main ? 0.049 : 0.019, 1.11, 6)
    if (fence) cylinder(root, m.iron, [px, py + 1.13, pz], main ? 0.097 : 0.051, 0.001, main ? 0.32 : 0.17, 4)
  }
  for (const h of [0.37, 1.02]) link(root, fence ? m.iron : m.brass, [x, y + h, z], [a, b + h, c], 0.048, 0.048, 8)
}

export function stairs(root: Group, m: Materials, flight: Flight) {
  const { x, width, count, run, rise, y1, y2, z1, z2, tread } = flight
  for (let i = 0; i < count; i++) {
    const y = tread(i), z = z1 + run * (i + .5)
    const slab = box(root, m.cut, [x, y - .18, z], [width, .36, run + .008], .012)
    tile(slab.geometry, width / 2, .24)
    const nose = z - Math.sign(rise) * (run / 2 - .036)
    box(root, m.bronze, [x, y - .004, nose], [width - .04, .012, .032])
  }
  // Anchor the intermediate posts in tread centres. The newels stand on the
  // flat landings so their cast feet don't straddle a riser.
  const bays = Math.ceil((z2 - z1) / 2.1)
  for (const side of [-1, 1]) {
    const edge = x + (width / 2 - .16) * side
    const posts: XYZ[] = []
    for (let i = 0; i <= bays; i++) {
      const index = Math.floor(i * count / bays)
      const z = i === 0 ? z1 - .14 : i === bays ? z2 + .14 : z1 + run * (index + .5)
      const y = i === 0 ? y1 : i === bays ? y2 : tread(index)
      posts.push([edge, y, z])
      cylinder(root, m.iron, [edge, y + .028, z], .112, .09, .056, 8)
      cylinder(root, m.iron, [edge, y + .55, z], .06, .05, 1.01, 8)
      for (const h of [.121, .37, 1.02]) cylinder(root, m.bronze, [edge, y + h, z], .079, .079, .13, 8)
    }
    for (let i = 1; i < posts.length; i++) {
      const [, y, z] = posts[i - 1], [, b, c] = posts[i]
      for (const h of [.37, 1.02]) link(root, m.brass, [edge, y + h, z], [edge, b + h, c], .045)
    }
  }
}

// The shoulder camera can straddle a shortcut leaf despite the normal wall
// adjustment. Clip its sightline to the thickness of the open door, then
// check whether that interval overlaps the hinge-to-tip span over the steps.
export function doorVisible(hingeX: number, hero: Point, camera: Point) {
  const dx = camera.x - hero.x
  if (dx === 0 && Math.abs(hingeX - hero.x) > .23) return true
  const a = dx === 0 ? 0 : (hingeX - .23 - hero.x) / dx
  const b = dx === 0 ? 1 : (hingeX + .23 - hero.x) / dx
  const start = Math.max(0, Math.min(a, b)), end = Math.min(1, Math.max(a, b))
  if (start > end) return true
  const z1 = hero.z + (camera.z - hero.z) * start
  const z2 = hero.z + (camera.z - hero.z) * end
  return Math.max(z1, z2) < -.25 || Math.min(z1, z2) > Math.abs(hingeX) + .31
}

export function doorPair(root: Group, m: Materials, z: number, width: number, height: number, red: Material) {
  return [-1, 1].map(side => {
    const hinge = group(root, side * width, 0, z)
    const x = -side * width / 2
    box(hinge, red, [x, height / 2, 0], [width, height, 0.23], 0.03)
    for (let i = 0; i < 5; i++) {
      box(hinge, red, [x + (i - 2) * width / 5, height / 2, 0], [width * 0.19, height - 0.1, 0.29], 0.022)
    }
    for (const y of [0.22, 1.27, height - 1, height - 0.17]) {
      box(hinge, m.bronze, [x, y, 0], [width, 0.137, 0.33])
      cylinder(hinge, m.bronze, [0, y, 0], .18, .18, .29, 12)
      for (let i = 0; i < 6; i++) {
        cylinder(hinge, m.brass, [-side * (i + 0.5) * width / 6, y, 0], 0.039, 0.039, 0.39, 8).rotation.x = 1.57
      }
    }
    return batch(hinge)
  })
}
