import {
  Color, DoubleSide, MeshBasicMaterial, PlaneGeometry, PointLight, type Group, type Scene,
} from 'three'
import { clamp, randomSource, type Point } from '../game/math.ts'
import { hall } from '../game/moves.ts'
import { flame, halo } from '../view/flame.ts'
import { altar, brazier, candles, debris, pew, sconce } from './fixtures.ts'
import { arch, archWall, lancet, pier, tile, wall } from './masonry.ts'
import { batch, box, cylinder, group, mesh, sweep, type XYZ } from './model.ts'
import type { Materials } from './materials.ts'

const bays = [-10, -5, 0, 5, 10]
export const colX = 6.08

type Fixture = Point & { radius: number; root: Group; solid: Group }
type Place = (x: number, z: number, radius: number) => Fixture

function nave(parent: Group, m: Materials, place: Place) {
  const glass = new MeshBasicMaterial({ color: 0x9aafc4, map: m.map('angel'), side: DoubleSide })
  const rand = randomSource(239)
  for (const sign of [-1, 1]) {
    const aisle = group(parent, sign * 9.2, 0, 0)
    aisle.rotation.y = -sign * Math.PI / 2
    wall(aisle, m.stone, 24, 12)
    for (let i = -2; i <= 2; i++) {
      lancet(group(aisle, i * 5, 1.44, 0), m, glass, 1.04, 3.24, 1.58)
    }
    for (const i of [-7.5, -2.5, 2.5, 7.5]) {
      const arcade = group(parent, sign * colX, 0, i)
      arcade.rotation.y = -sign * Math.PI / 2
      // Only the spandrel sits above the piers. A solid strip running to the
      // floor would remain visible when the camera passes through a pier.
      archWall(group(arcade, 0, 4.52, 0), m.stone, 5, 8.48, 2.09, 0, 3.44)
      for (const [inset, trim, depth] of [[0, 0.18, 0.96], [0.185, 0.083, 1.1], [0.28, 0.24, 0.8]]) {
        arch(arcade, m.cut, 2.04 + inset, 4.52, 3.44 + inset, trim, depth, 0)
      }
      const pews = place(sign * 7.17, i, 2.12)
      const bench = group(pews.solid, sign * 7.17, 0, i - .755)
      bench.rotation.y = Math.PI
      pew(bench, m, 3.3)
      pew(group(bench, 0, 0, -1.51), m, 3.3)
      candles(group(bench, sign * 1.55, 0, -.755), m, 5, rand)
    }
    for (const h of [0.09, 0.31, 1.12, 7.06, 7.2]) {
      const molding = box(aisle, m.cut, [0, h, 0.1], [24, 0.16, 0.27])
      tile(molding.geometry, 9, 0.25)
    }
    for (let i = -11; i < 11; i++) {
      const edge = box(parent, m.cut, [sign * 2.72, 0.011, i + 0.5], [0.155, 0.04, 0.993], 0.011)
      tile(edge.geometry, 0.19, 0.48)
    }
  }

  for (const z of bays) {
    const truss = group(parent, 0, 0, z)
    arch(truss, m.cut, 5.56, 4.52, 6.4, 0.28, 0.44, 0, 14)
    arch(truss, m.wood, 5.83, 4.52, 6.68, 0.41, 0.33, 0, 14)
    for (const side of [-1, 1]) {
      for (const dz of [-1, 1]) {
        sweep(truss, m.cut, [
          [side * 5.73, 4.42, 0, 0.155], [side * 5.2, 6.9, dz * 0.54, 0.134],
          [side * 3.2, 9.27, dz * 1.57, 0.113], [0, 10.96, dz * 2.5, 0.099],
        ])
      }
    }
  }
  for (const sign of [-1, 1]) {
    const vault = box(parent, m.wood, [sign * 3.35, 9.79, 0], [9.1, 0.21, 24])
    vault.rotation.z = -sign * 0.71
    tile(vault.geometry, 3, 9)
  }
  box(parent, m.wood, [0, 12.5, 0], [20, 0.36, 28])
  debris(parent, m, rand)
}

function threshold(root: Group, m: Materials) {
  const entry = group(root, 0, 0, -11.5)
  archWall(entry, m.stone, 19, 13.5, 2.56, 4.21, 3.28)
  for (const [width, height, trim, depth, inset] of [
    [2.55, 3.27, 0.21, 1.35, -0.41], [2.77, 3.49, 0.144, 0.48, 0.18],
    [2.92, 3.64, 0.12, 0.655, 0.19], [3.05, 3.77, 0.42, 0.53, 0.12],
    [3.47, 4.19, 0.08, 0.69, 0.12], [3.55, 4.27, 0.164, 0.53, 0.05],
  ]) arch(entry, m.cut, width, 4.21, height, trim, depth, inset, 13)
  for (const sign of [-1, 1]) {
    pier(entry, m, sign * 3.14, 0.2, 4.21, 0.83)
    box(entry, m.stone, [sign * 2.8, 2.1, -0.54], [0.5, 4.21, 1.045])
    for (const h of [0.18, 0.49, 3.85, 4.04]) {
      const step = box(entry, m.cut, [sign * 5.65, h, 0.08], [4.67, 0.185, 0.52], 0.037)
      tile(step.geometry, 2, 0.27)
    }
    for (const [x, height] of [[4.8, 2.1], [6.8, 3.2], [8.0, 3.4]]) {
      const alcove = group(entry, sign * x, 0, 0.21)
      arch(alcove, m.cut, 0.65, 5 + height, 1.5, 0.17, 0.32, 0, 6)
      for (const s of [-1, 1]) box(alcove, m.cut, [0.72 * s, 4.45 + height / 2, 0], [0.15, height + 1.1, 0.24])
    }
  }
  const paving = new PlaneGeometry(5.6, 20)
  tile(paving, 1.4, 5.7)
  mesh(entry, paving, m.stone, [0, -0.015, -10]).rotation.x = -Math.PI / 2
  for (const side of [-1, 1]) {
    for (let i = 0; i < 14; i++) {
      const post = group(entry, 2.45 * side, 0, -2 - i * 1.24)
      box(post, m.cut, [0, 0.29, 0], [0.27, 0.58, 0.29])
      box(post, m.cut, [0, 0.59, 0], [0.33, 0.16, 0.36])
      cylinder(post, m.iron, [0, 0.96, 0], 0.19, 0.015, 0.67, 4)
      if (i === 13) break
      box(post, m.iron, [0, 0.38, -0.62], [0.065, 0.065, 1.24])
      for (let j = 1; j < 6; j++) {
        cylinder(post, m.iron, [0, 0.32, -j * 0.21], 0.022, 0.011, 0.64, 5)
      }
    }
  }
}

export function makeChapel(host: Scene, m: Materials, clock: { value: number }) {
  const scene = group(host)
  scene.scale.set(hall.width, hall.height, hall.length)
  // Keep the furnishings at the arena boundary in small rigid groups. Hide a
  // complete group when it would come between the camera and the investigator.
  const fixtures: Fixture[] = []
  const place: Place = (x, z, radius) => {
    const root = group(scene)
    const fixture = { x, z, radius, root, solid: group(root) }
    fixtures.push(fixture)
    return fixture
  }
  const building = group(scene)
  threshold(building, m)
  nave(building, m, place)
  const rear = group(building, 0, 0, 11.5)
  rear.rotation.y = Math.PI
  wall(rear, m.stone, 19, 13)
  const stained = new MeshBasicMaterial({ map: m.map('angel'), color: 0xbcc7d9, side: DoubleSide })
  for (const i of [-1, 0, 1]) {
    lancet(group(rear, i * 3, 1.95 + (i === 0 ? 1.2 : 0), 0), m, stained, 1.23, 3.8, 2.26)
  }
  const altarGroup = group(place(0, 10.6, 2.91).solid, 0, 0, 9.34)
  altarGroup.rotation.y = Math.PI
  altar(altarGroup, m, randomSource(173))

  const lights: { point: PointLight; base: number; seed: number }[] = []
  const sources: XYZ[] = []
  function firelight(parent: Group, at: XYZ, size: number, power = 0) {
    const seed = sources.length * 87.17
    sources.push([at[0] * hall.width, at[1] * hall.height, at[2] * hall.length])
    flame(parent, at, size * 0.83, size * 1.15, clock, seed)
    const [x, y, z] = at
    halo(parent, [x, y + size * 0.34, z], 0xff792b, size * 3.33, 0.28)
    if (power > 0) {
      const point = new PointLight(0xff923f, power, 10.8, 1.7)
      point.position.set(x, y + 0.32, z)
      lights.push({ point, base: power * 2.28, seed })
      scene.add(point)
    }
  }

  for (const sign of [-1, 1]) {
    for (const z of bays) {
      const column = place(sign * colX, z, 1.57)
      pier(column.solid, m, sign * colX, z, 4.52)
      if (Math.abs(z) === 10) continue
      const arm = group(column.solid, sign * (colX - 0.52), 2.42, z)
      arm.rotation.y = -sign * Math.PI / 2
      sconce(arm, m)
      firelight(column.root, [sign * (colX - 1.16), 2.71, z], 0.82, 22)
    }
    for (const z of [-9.8, 8.57]) {
      const x = sign * (z < 0 ? 3.48 : 4.98)
      const stand = place(x, z, 1.11)
      brazier(group(stand.solid, x, 0, z), m)
      firelight(stand.root, [x, 1.41, z], 1.1, 25)
      for (const k of [-1, 1]) flame(stand.root, [x + k * 0.22, 1.4, z + 0.055], 0.54, 0.76, clock, z + sign + k)
    }
  }
  batch(building)
  for (const fixture of fixtures) batch(fixture.solid)
  const skyMat = new MeshBasicMaterial({ map: m.map('sky'), color: 0xbad3ed, fog: false, side: DoubleSide })
  const sky = mesh(scene, new PlaneGeometry(47, 26.46), skyMat, [0, 3.55, -34.5])
  sky.castShadow = sky.receiveShadow = false
  const altarGlow = new PointLight(0xffac5a, 39, 10)
  altarGlow.position.set(0, 3.1, 9.4)
  scene.add(altarGlow)
  const fog = halo(scene, [0, 1.3, -12.32], 0x91c9ff, 11, 0.39)
  fog.scale.y = 6
  const distant = halo(scene, [0, 0.68, -17.6], 0x9fcfff, 14, 0.74)
  distant.scale.y = 4.7
  const skyColor = new Color(0xadc2cf)

  return {
    sources,
    update(time: number, lightning: number, camera: Point, hero: Point) {
      const dx = (hero.x - camera.x) / hall.width, dz = (hero.z - camera.z) / hall.length
      const lengthSq = dx * dx + dz * dz
      for (const item of fixtures) {
        const x = item.x - camera.x / hall.width, z = item.z - camera.z / hall.length
        const t = clamp((x * dx + z * dz) / lengthSq, 0, 0.93)
        const margin = item.root.visible ? 0 : 0.17
        item.root.visible = Math.hypot(x - t * dx, z - t * dz) > item.radius + margin
      }
      for (const { point, base, seed } of lights) {
        point.intensity = base * (1 + 0.09 * Math.sin(time * 12 + seed) + 0.06 * Math.sin(time * 21 - seed))
      }
      skyMat.color.copy(skyColor).multiplyScalar(0.99 + lightning * 1.7)
    },
  }
}
