import { DoubleSide, type Group } from 'three'
import { arch, archWall, tile } from './masonry.ts'
import { block, rail } from './construction.ts'
import type { Materials } from './materials.ts'
import { box, cylinder, grid, group, mesh } from './model.ts'

// Pump deck coordinates. The church floor is nine metres above this floor,
// the spillway is six metres up and the water is five metres down.
export function shell(deck: Group, m: Materials) {
  const masonry = m.stone.clone()
  masonry.color.set(0x748585)
  masonry.side = DoubleSide
  masonry.roughness = .61
  const base = (x: number, z: number, w: number, d: number, y: number, h: number) =>
    block(deck, masonry, [x, y + h / 2, z], [w, h, d])

  // The street and sanctuary need proper retaining walls on their low sides.
  base(0, -18.42, 30.42, 37.05, -7, 15.97)
  base(0, 6.92, 21.4, 14.08, -7, 12.91)
  base(0, 1.97, 10.12, 4.06, 5, 3.94)
  base(0, 27.4, 22.1, 27.25, -7, 12.97)
  base(20.8, 18.86, 19.6, 11.72, -7, 12.97)
  base(-8.9, -42, 13.2, 4.7, -7, 15.89)
  base(-15.11, -22.36, .7, 42.75, -7, 15.93)

  // Continuous enclosure with exactly two passages, stairs and lift.
  base(36, -57.9, 43, 1.48, -7, 24.76)
  base(56.81, -30, 1.58, 56.8, -7, 24.76)
  base(14.76, -19.9, .83, 36, -7, 24.76)
  base(14.76, -51.8, .83, 12.6, -7, 24.76)
  base(14.76, -42, .83, 9.1, 7.35, 10.41)
  base(36, -30, 42.5, 57.1, 17.59, .78)
  base(18.26, -2.29, 7.68, 1.38, -7, 24.76)
  base(42.89, -2.29, 29.98, 1.38, -7, 24.76)
  base(25, -2.29, 6.7, 1.38, -7, 6.87)
  base(25, -2.28, 6.7, 1.45, 7.8, 10.25)
  const mouth = group(deck, 25, 0, -2.58)
  archWall(mouth, masonry, 6.33, 8, 2.85, 4.21, 3.58)
  arch(mouth, m.cut, 2.85, 4.21, 3.58, .48, 1.67, .23)
  arch(mouth, m.iron, 2.86, 4.21, 3.58, .18, 1.88, .23)
  for (const side of [-1, 1]) {
    base(25 + side * 3.3, 5.4, .8, 14, -7, 13.16)
    base(25 + side * 8.49, 5.52, 10.01, 15.04, -7, 12.81)
    // Keep the coping outside the inclined handrail, even at the top step.
    block(deck, m.cut, [25 + side * 3.33, 6.24, 5.4], [.8, .2, 14])
    rail(deck, m, [25 + side * 3.38, 6.34, -.38], [25 + side * 3.38, 6.34, 12], true)
  }
  base(25, 4.1, 5.72, 16.1, -7, 6.69)

  // Two high vaults behind the low stair arch. The transverse ribs spring
  // from the structural piers instead of stopping in mid-air.
  for (const [x, half] of [[25.22, 9.47], [45.14, 10.86]]) {
    const roof = grid(40, 4, (u, v, p) => {
      const a = 2 * u - 1
      const t = Math.sqrt(1 - Math.abs(a))
      p.set(x + a * half, 8.51 + 8.89 * t * (1.32 - .32 * t), -57.9 + v * 55.72)
    })
    tile(roof, 7.66, 14.53)
    mesh(deck, roof, masonry)
  }
  for (const z of [-15.9, -31.17, -51.9]) {
    const pier = cylinder(deck, masonry, [55.4, 1.1, z], 1.2, .94, 15.7)
    tile(pier.geometry, 2, 5.7)
    arch(group(deck, 45.14, 0, z), m.cut, 9.84, 8.47, 8.23, .93, 1.36, 0, 11)
    for (const x of [16.1, 34.35, 55.4]) {
      for (const h of [7.25, 7.7, 8.26]) cylinder(deck, m.cut, [x, h, z], 1.12, 1.37, .48, 12)
    }
  }
  for (const [z, r] of [[-9.2,6.62], [-23.53,7.53], [-41.6,10.22]]) {
    for (const x of [16.1, 34.35]) {
      const span = group(deck, x, 0, z)
      span.rotation.y = Math.PI / 2
      arch(span, m.cut, r - .4, 8.23, 6.38, .78, 1.16, 0, 10)
    }
  }

  // A boxed return gallery, rising into the lift cage.
  for (const side of [-1, 1]) {
    base(6.1, -42 + side * 4.08, 18.64, .96, -7, 16)
    for (const h of [1.11, 3.7, 5.49]) {
      box(deck, m.cut, [5.94, h, -42 + side * 3.61], [18.68, .23, .37])
    }
  }
  base(-2.79, -42, .99, 8.02, -7, 15.91)
  base(8.75, -42, 12.59, 7.4, 7.33, 1.65)
  for (const x of [2.82, 8.18, 13.52]) {
    const rib = group(deck, x, 0, -42)
    rib.rotation.y = Math.PI / 2
    arch(rib, m.cut, 3.16, 3.85, 2.65, .61, .68, 0)
    for (const side of [-1, 1]) cylinder(rib, m.iron, [3.36 * side, 0, 0], .39, .33, 7.95)
  }
  for (const side of [-1, 1]) {
    const z = -42 + side * 3.89
    rail(deck, m, [-2.27, 9, z], [14.38, 9, z], true)
    rail(deck, m, [-2.27, 9, z], [-2.27, 9, -42 + side * 3.11], true, 'skipFirst')
  }
  rail(deck, m, [2.79, 9, -45.89], [2.79, 9, -38.11])
}
