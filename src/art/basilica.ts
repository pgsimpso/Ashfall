import { CircleGeometry, DoubleSide, MeshBasicMaterial, PointLight, type Group } from 'three'
import { entryPier, veilPier } from '../game/layout.ts'
import type { Parish } from '../game/parish.ts'
import { ramp, randomSource, type Point } from '../game/math.ts'
import { flame, halo } from '../view/flame.ts'
import type { WetFloor } from '../view/wetFloor.ts'
import { block, doorPair, doorVisible, paving, rail } from './construction.ts'
import { altar, brazier, candles, pew, sconce } from './fixtures.ts'
import { arch, archWall, lancet, pier, tile, wall } from './masonry.ts'
import type { Materials } from './materials.ts'
import { batch, box, cylinder, group, hoop, mesh, plate, tau } from './model.ts'
import { cathedralRoof, eave, ridge } from './steeple.ts'
import { fireVeil, pointedOpening } from './veil.ts'

function rose(root: Group, m: Materials, glass: MeshBasicMaterial, radius: number) {
  mesh(root, new CircleGeometry(radius, 64), glass, [0, 0, 0])
  for (const r of [.23, .26, .88, .93, 1, 1.044, 1.08]) hoop(root, r === .93 ? m.brass : m.cut, [0, 0, .07], r * radius, .078, 64)
  for (let j = 0; j < 16; j++) {
    const g = group(root)
    g.rotation.z = j * tau / 16
    const petal = hoop(g, m.bronze, [0, .57 * radius, .13], .163 * radius, .045, 14)
    petal.scale.set(.68, 1.93, 1)
    hoop(g, m.iron, [0, .31 * radius, .15], .061 * radius, .04, 10)
    cylinder(g, m.cut, [0, .56 * radius, .155], .052, .041, .64 * radius, 6)
  }
}

export function basilica(parent: Group, ground: Group, m: Materials, floor: WetFloor, clock: { value: number }, parish: Parish, edges = parent) {
  const outer = group(parent), interior = group(outer)
  const glass = new MeshBasicMaterial({ map: m.map('angel'), color: 0xe6ad82, side: DoubleSide })
  glass.color.multiplyScalar(2)
  const roseGlass = new MeshBasicMaterial({ map: m.map('angel'), side: DoubleSide })
  roseGlass.color.multiplyScalar(2.3)
  const red = m.wood.clone()
  red.color.set(0x9a2316)
  const random = randomSource(3173)
  // Meet edge-to-edge at the side door and at the return over the shaft.
  paving(ground, floor.stone, 0, 0, -18.25, 30, 36.5)
  paving(ground, floor.slate, -19.875, 0, -22.98, 9.75, 44)
  paving(ground, floor.stone, -8.65, 0, -42, 12.7, 5.96)
  block(outer, m.stone, [-19.875, -4.4, -22.98], [9.75, 8.78, 44])
  block(outer, m.stone, [-8.65, -1.1, -42], [12.7, 2.18, 5.96])
  rail(edges, m, [-24.45, 0, -44.82], [-24.45, 0, -1.19], true)
  rail(edges, m, [-24.45, 0, -44.82], [-2.27, 0, -44.82], true, 'interior')
  rail(edges, m, [-15.15, 0, -36.5], [-15.15, 0, -39.18])
  rail(edges, m, [-15.15, 0, -39.18], [-2.27, 0, -39.18], false, 'interior')
  rail(edges, m, [-24.45, 0, -1.19], [-15, 0, -1.19], false, 'interior')
  const front = group(outer)
  const rear = group(interior, 0, 0, -36.5)
  archWall(front, m.stone, 30, eave, 2.42, 4.7, 3.18)
  wall(rear, m.stone, 30, eave)
  for (const end of [front, rear]) {
    const gable = plate(end, m.stone, [[-15, eave], [15, eave], [0, ridge]], .1, 0)
    tile(gable.geometry, 1 / 3.9, 1 / 3.9)
  }
  for (let i = 0; i < 5; i++) {
    arch(front, i % 2 ? m.bronze : m.cut, 2.42 + i * .22, 4.7, 3.18 + i * .22, .22, .94 - i * .12, .15, 12)
  }
  const doors = doorPair(parent, m, 0, 2.42, 4.7, red)
  mesh(front, pointedOpening(2.42, 0, 3.18), glass, [0, 4.7, 0])
  box(front, m.cut, [0, 4.81, .07], [5.6, .22, .69])
  for (const side of [-1, 1]) {
    const window = group(front, 0, 13.88, .12 * side)
    if (side < 0) window.rotation.y = Math.PI
    rose(window, m, roseGlass, 4.02)
    pier(front, m, side * entryPier.x, entryPier.z, 4.7, .89)
    block(front, m.cut, [side * 5.55, .052, 1.9], [1.45, .12, 2.23])
  }
  cathedralRoof(front, m, glass)
  for (const x of [-8.2, -4.1, 0, 4.1, 8.2]) {
    lancet(group(rear, x, 2.76, 0), m, glass, 1.52, 7.16 - Math.abs(x) * .36, 3.17)
  }
  rose(group(rear, 0, 17.04, 0.19), m, roseGlass, 3.82)
  altar(group(interior, 0, 0, -34.4), m, random)
  for (const s of [-1, 1]) {
    // The pump house shares this wall. Its pipes and coping fit in the gap
    // between the nave's inner facing and the exterior masonry.
    const side = group(outer, s < 0 ? -15 : 13.36, 0, -21.75)
    const sideHeight = s < 0 ? eave : eave + .84
    side.rotation.y = -s * Math.PI / 2
    wall(side, m.stone, 29.5, sideHeight)
    for (const x of [-11, -5.5, 0, 5.5, 11]) {
      lancet(group(side, x, 3.22, 0), m, glass, 2.12, 6.4, 3.84)
      if (s > 0) continue
      const reverse = group(side, x, 3.22, -.04)
      reverse.rotation.y = Math.PI
      lancet(reverse, m, glass, 2.12, 6.4, 3.84)
    }
    for (const z of [-12, -14, -18, -20, -24, -26, -30, -32]) {
      pew(group(interior, s * 11.95, 0, z), m, 1.86)
    }
    for (const z of [-10, -16, -22, -28, -34]) {
      pier(interior, m, s * 10.88, z, 8.68, 1.24)
      if (s === 1) arch(group(interior, 0, 0, z), m.cut, 10.3, 8.65, 11.37, .52, .78, 0, 14)
      if (z === -34) continue
      const span = group(interior, s * 10.88, 0, z - 3)
      span.rotation.y = 1.57
      arch(span, m.cut, 2.63, 8.68, 4.43, .68, .96, 0)
    }
    const span = s < 0 ? 2 : 7
    const corner = group(outer, side.position.x, 0, -span / 2)
    corner.rotation.y = side.rotation.y
    wall(corner, m.stone, span, sideHeight)
    if (s > 0) lancet(group(corner, -.45, 2.77), m, glass, 1.85, 6.4, 3.84)
  }
  const east = group(outer, 15, 0, -18.25)
  east.rotation.y = Math.PI / 2
  wall(east, m.stone, 36.5, eave)
  const screen = group(outer, -15, 0, -4.5)
  screen.rotation.y = Math.PI / 2
  archWall(screen, m.stone, 5, eave, 1.96, 3.4, 2.76)
  arch(screen, m.cut, 1.96, 3.4, 2.76, .32, .87, 0)
  const vestibule = group(interior, 0, 0, veilPier.z)
  archWall(vestibule, m.stone, 30, 13.44, 3.03, 5.86, 4.28)
  for (const s of [-1, 1]) {
    block(screen, m.cut, [s * 2.12, 1.7, 0], [.32, 3.4, .87])
    for (const y of [.18, 3.24]) box(screen, m.cut, [s * 2.16, y, 0], [.42, .28, .99], .024)
    const z = -4.5 + s * 2.12
    const bracket = group(outer, -15.46, 2.5, z)
    bracket.rotation.y = -Math.PI / 2
    sconce(bracket, m)
    flame(parent, [-16.1, 2.79, z], .79, 1.01, clock, z)
    halo(parent, [-16.1, 3.15, z], 0xff9239, 2.67, .51)
    pier(vestibule, m, veilPier.x * s, 0, 5.86)
    for (const x of [6.7, 11]) lancet(group(vestibule, s * x, 1.64, 0), m, glass, 1.62, 4.64, 2.73)
  }
  arch(vestibule, m.cut, 3.03, 5.85, 4.28, .58, 1.08, 0)
  const updateVeil = fireVeil(parent, veilPier.z, 3.03, 5.86, 4.28, clock)
  const arm = group(outer, -15.035, 2.62, -35.8)
  arm.rotation.y = -Math.PI / 2
  sconce(arm, m)
  flame(parent, [-15.68, 2.91, -35.8], .86, 1.1, clock, 11)
  halo(parent, [-15.68, 3.27, -35.8], 0xff9239, 3.5, .44)
  const cornerLight = new PointLight(0xffac5c, 23, 9, 1.75)
  cornerLight.position.set(-15.89, 3.28, -35.8)
  parent.add(cornerLight)
  const torches = [[-5.55, .112, 1.79], [5.55, .112, 1.79], [-11, 0, -1.45], [-10.65, 0, -19],
    [10.65, 0, -19], [-7.56, 0, -34.65], [7.56, 0, -34.65]] as const
  for (const [x, y, z] of torches) {
    brazier(group(outer, x, y, z), m)
    flame(parent, [x, y + 1.4, z], 1.05, 1.34, clock, z + x)
    halo(parent, [x, y + 1.77, z], 0xff9239, 3.5, .44)
    candles(group(outer, x, y, z + .72), m, 9, random)
    const light = new PointLight(0xffac5c, 23, 9, 1.75)
    light.position.set(x, y + 2, z)
    parent.add(light)
  }
  batch(outer)
  return (camera: Point) => {
    doors[0].rotation.y = -ramp(0, 1, parish.doorProgress) * Math.PI / 2
    doors[1].rotation.y = -doors[0].rotation.y
    for (const door of doors) {
      door.visible = !parish.gates.doors || doorVisible(door.position.x, parish.hero, camera)
    }
    updateVeil(parish.gates.veil, parish.hero.z < veilPier.z && camera.z >= veilPier.z - .12)
  }
}
