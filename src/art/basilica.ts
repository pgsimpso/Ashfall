import { CircleGeometry, DoubleSide, MeshBasicMaterial, PointLight, type Group } from 'three'
import type { Parish } from '../game/parish.ts'
import { ramp, randomSource } from '../game/math.ts'
import { flame, halo } from '../view/flame.ts'
import type { WetFloor } from '../view/wetFloor.ts'
import { block, doorPair, paving, rail, sign } from './construction.ts'
import { altar, brazier, candles, pew } from './fixtures.ts'
import { arch, archWall, lancet, pier, wall } from './masonry.ts'
import type { Materials } from './materials.ts'
import { batch, box, cylinder, group, hoop, link, mesh, tau } from './model.ts'

function rose(root: Group, m: Materials, radius: number) {
  const glass = new MeshBasicMaterial({ map: m.map('angel'), side: DoubleSide })
  glass.color.multiplyScalar(2.3)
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

export function basilica(parent: Group, ground: Group, m: Materials, floor: WetFloor, clock: { value: number }, parish: Parish) {
  const outer = group(parent), interior = group(parent)
  const glass = new MeshBasicMaterial({ map: m.map('angel'), color: 0xe6ad82, side: DoubleSide })
  glass.color.multiplyScalar(2)
  const red = m.wood.clone()
  red.color.set(0x9a2316)
  const random = randomSource(3173)
  paving(ground, floor.stone, 0, 0, -18.48, 29.9, 36.96)
  paving(ground, floor.slate, -19.96, 0, -22.81, 9.59, 43.7)
  paving(ground, floor.stone, -8.76, 0, -42, 12.97, 4.94)
  paving(ground, floor.stone, -15.1, 0, -4.5, 1.42, 4.22)
  block(outer, m.stone, [-20, -4.42, -22.88], [9.64, 8.76, 43.9])
  block(outer, m.stone, [-8.84, -1.1, -42], [13.12, 2.14, 4.91])
  rail(outer, m, [-24.45, 0, -44.2], [-24.45, 0, -1.1], true)
  rail(outer, m, [-24.45, 0, -44.3], [-2.3, 0, -44.3], true)
  rail(outer, m, [-15.32, 0, -39.72], [-2.3, 0, -39.72])
  rail(outer, m, [-24.45, 0, -1.19], [-15.21, 0, -1.19])
  sign(outer, [-15.24, 2.93, -7.05], 'NARTHEX  ›', 2.7).rotation.y = -Math.PI / 2
  const front = group(outer)
  archWall(front, m.stone, 30, 18.9, 2.42, 4.67, 3.18)
  for (let i = 0; i < 5; i++) {
    arch(front, i % 2 ? m.bronze : m.cut, 2.41 + i * .22, 4.67, 3.18 + i * .26, .22, .82, .38 - i * .063, 12)
  }
  const doors = doorPair(parent, m, 0, 2.42, 4.7, red)
  block(front, m.stone, [0, 6.6, -.24], [5.1, 3.94, .31])
  rose(group(front, 0, 13.88, .12), m, 4.02)
  rose(group(front, 0, 13.88, -.12), m, 4.02)
  for (const side of [-1, 1]) {
    pier(front, m, side * 3.18, .29, 4.7, .89)
    const tower = group(front, side * 10.36, 0, .64)
    block(tower, m.stone, [0, 11.84, 0], [6.8, 23.69, 3.53])
    for (const y of [.61, 5.2, 10.71, 17.91, 22.87, 23.76]) {
      block(tower, m.cut, [0, y, .5], [7.32, .36, 3.06])
    }
    for (const x of [-2.98, 2.98]) {
      pier(tower, m, x, 1.83, 22.8, .77)
      cylinder(tower, m.iron, [x, 26, 1.87], .82, .015, 6, 6)
    }
    for (const y of [1.22, 11.31]) for (const x of [-1.23, 1.23]) {
      lancet(group(tower, x, y, 1.8), m, glass, .85, 4.23, 2.04)
    }
    cylinder(tower, m.iron, [0, 30.52, .16], 4.26, .03, 14, 8)
    for (const x of [-2.7, 0, 2.7]) cylinder(tower, m.cut, [x, 26.2, .41], .43, 0, 6, 6)
    link(front, m.cut, [side * 7.77, 18.28, 0], [0, 23.58, 0], .33)
    const roof = box(front, m.iron, [side * 6.45, 19.53, -17.95], [16.55, .45, 37])
    roof.rotation.z = -side * .59
  }
  box(front, m.brass, [0, 24, .02], [.21, 3.84, .24])
  box(front, m.brass, [0, 24.8, .02], [1.83, .21, .24])
  const rear = group(interior, 0, 0, -36.5)
  wall(rear, m.stone, 30, 24)
  for (const x of [-8.2, -4.1, 0, 4.1, 8.2]) {
    lancet(group(rear, x, 2.76, 0), m, glass, 1.52, 7.16 - Math.abs(x) * .36, 3.17)
  }
  rose(group(rear, 0, 17.04, 0.19), m, 3.82)
  altar(group(interior, 0, 0, -34.21), m, random)
  for (const s of [-1, 1]) {
    const side = group(outer, s * 14.98, 0, -21.74)
    side.rotation.y = -s * Math.PI / 2
    wall(side, m.stone, 29.5, 18)
    for (const x of [-12, -6, 0, 6, 12]) {
      lancet(group(side, x, 3.22, 0), m, glass, 2.12, 6.4, 3.84)
      const reverse = group(side, x, 3.22, -.04)
      reverse.rotation.y = Math.PI
      lancet(reverse, m, glass, 2.12, 6.4, 3.84)
    }
    for (let i = 0; i < 8; i++) {
      const bench = group(interior, s * 12.45, 0, -11.72 - i * 2.63)
      pew(bench, m, 4.28)
    }
    for (const z of [-10, -16, -22, -28, -34]) {
      pier(interior, m, s * 10.88, z, 8.68, 1.24)
      if (s === 1) arch(group(interior, 0, 0, z), m.cut, 10.3, 8.65, 11.37, .52, .78, 0, 14)
      if (z === -34) continue
      const span = group(interior, s * 10.88, 0, z - 3)
      span.rotation.y = 1.57
      arch(span, m.cut, 2.63, 8.68, 4.43, .68, .96, 0)
    }
    block(outer, m.stone, [s * 14.98, 8, -1.04], [.46, 16, 2.11])
  }
  const screen = group(outer, -15, 0, -4.5)
  screen.rotation.y = Math.PI / 2
  archWall(screen, m.stone, 4.81, 15, 1.96, 3.4, 2.76)
  arch(screen, m.cut, 1.96, 3.4, 2.76, .32, .87, 0)
  const vestibule = group(interior, 0, 0, -8.19)
  archWall(vestibule, m.stone, 30, 13.44, 3.03, 5.86, 4.28)
  for (const s of [-1, 1]) {
    pier(vestibule, m, 3.65 * s, 0, 5.86)
    for (const x of [6.7, 11.5]) lancet(group(vestibule, s * x, 1.64, 0), m, glass, 1.62, 4.64, 2.73)
  }
  arch(vestibule, m.cut, 3.03, 5.85, 4.28, .58, 1.08, 0)
  const veil = group(parent, 0, 0, -8.18)
  for (let i = -3; i <= 3; i++) flame(veil, [i * .8, -.28, 0], 2.13, 10.18 - Math.abs(i) * .76, clock, i + 5)
  const torches = [[-4.67, 0, 1.79], [4.67, 0, 1.79], [-10.9, 0, -3.23], [-10, 0, -17],
    [10, 0, -17], [-7.56, 0, -33.63], [7.56, 0, -33.63], [-16.63, 0, -37.56]] as const
  for (const [x, y, z] of torches) {
    brazier(group(outer, x, y, z), m)
    flame(parent, [x, y + 1.4, z], 1.05, 1.34, clock, z + x)
    halo(parent, [x, y + 1.77, z], 0xff9239, 3.5, .44)
    candles(group(outer, x, y, z + .56), m, 9, random)
    const light = new PointLight(0xffac5c, 23, 9, 1.75)
    light.position.set(x, y + 2, z)
    parent.add(light)
  }
  batch(outer)
  batch(interior)
  let open = parish.file.doors ? 1 : 0
  return (dt: number) => {
    open = Math.min(1, open + (parish.file.doors ? dt / 1.08 : 0))
    doors[0].rotation.y = -ramp(0, 1, open) * 1.58
    doors[1].rotation.y = -doors[0].rotation.y
    veil.visible = !parish.gates.veil
  }
}
