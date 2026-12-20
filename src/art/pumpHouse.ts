import type { Group } from 'three'
import { block } from './construction.ts'
import { arch } from './masonry.ts'
import type { Materials } from './materials.ts'
import { box, cylinder, group, hoop, link, plate, sweep, tau } from './model.ts'

// Street level, facing the spillway. Keep the coping flush with the roof of
// the cistern so the cathedral and the city still stand above the pumps.
export function pumpHouse(parent: Group, m: Materials) {
  const front = group(parent, 25, 0, -1.6)
  const west = group(parent, 14.35, 0, -57.8)
  west.rotation.y = -Math.PI / 2

  function bays(wall: Group, left: number, count: number, width: number, sill: number, base: number) {
    const mid = left + count * width / 2
    for (const [y, h, d] of [[7.57, .22, .65], [8.38, .48, .83], [8.84, .26, 1.31]]) {
      block(wall, m.cut, [mid, y, .12], [count * width, h, d])
    }
    for (let i = 0; i <= count; i++) {
      const x = left + width * i
      block(wall, m.stone, [x, (8.89 + base) / 2, .24], [1.18, 8.89 - base, .72])
      for (const y of [sill, 4.77, 7.52, 8.74]) block(wall, m.cut, [x, y, .31], [1.45, .36, 1.06])
      cylinder(wall, m.bronze, [x, (8.22 + base) / 2, .89], .16, .16, 8.22 - base, 10)
      for (const y of [sill, 1.94, 4.77, 7.52]) cylinder(wall, m.iron, [x, y, .89], .23, .23, .16, 10)
      if (i === count || (wall === front && i === 1)) continue

      const vent = group(wall, x + width / 2, sill, .1)
      const h = 4.77 - sill
      plate(vent, m.black, [[-1.82, 0], [-1.82, h], [-1.54, h + 1], [0, h + 2.08],
        [1.54, h + 1], [1.82, h], [1.82, 0]], .1, 0)
      arch(vent, m.cut, 1.8, h, 2.02, .33, .56, .1, 6)
      for (const side of [-1, 1]) {
        block(vent, m.cut, [side * 1.96, h / 2, .1], [.33, h, .56])
        box(vent, m.bronze, [side * .79, h / 2 + .56, .23], [.095, h + 1.12, .12])
      }
      for (let j = 1; j <= 12; j++) {
        box(vent, m.iron, [0, h * j / 12, .14], [3.62, .11, .28]).rotation.x = .67
      }
      hoop(vent, m.bronze, [0, h + .78, .16], .55, .085, 16)
      block(vent, m.cut, [0, 0, .29], [width, .32, .85])
    }
  }
  bays(front, -10.8, 6, 7.2, -1.61, -3.2)
  bays(west, 0, 3, 6.8, 1.16, 0)
  arch(front, m.cut, 2.86, -4.79, 3.62, .62, .91, .19)

  // A bronze exhaust fan echoes the rose window above the church doors.
  const fan = group(front, 0, 3.62, .2)
  cylinder(fan, m.black, [0, 0, 0], 2.51, 2.51, .21, 40).rotation.x = Math.PI / 2
  for (const r of [.45, 2.22, 2.63]) hoop(fan, r === 2.63 ? m.cut : m.bronze, [0, 0, .3], r, .17, 40)
  for (let i = 0; i < 16; i++) {
    const spoke = group(fan, 0, 0, .24)
    spoke.rotation.z = tau * i / 16
    plate(spoke, m.iron, [[0, .42], [.16, .45], [.73, 2.04], [.31, 2.16]], .09, 0)
    cylinder(spoke, m.bronze, [0, 1.33, .13], .055, .082, 1.8, 6)
  }
  cylinder(fan, m.bronze, [0, 0, .32], .41, .32, .3, 12).rotation.x = Math.PI / 2

  for (const side of [-1, 1]) {
    // Recess the service runs in the wall and terminate them in a header
    // before the brass handrail climbs past them.
    const x = side * 2.89
    for (const y of [-3.14, -3.38]) {
      link(front, m.bronze, [x, y, -.08], [x, y, 8.55], .047)
      for (const z of [.24, 2.8, 5.43, 8.2]) link(front, m.iron, [x, y, z], [x, y, z + .09], .065)
    }
    box(front, m.iron, [x, -3.26, 8.63], [.16, .56, .29])
    // Caged lamps bolt to the inner part of the stone coping. The pickets
    // sit behind them and the handrail passes entirely inboard.
    for (const z of [1, 5, 9, 12]) {
      const lamp = group(front, side * 3.11, -2.16, z)
      cylinder(lamp, m.iron, [0, -.47, 0], .15, .13, .06, 8)
      cylinder(lamp, m.bronze, [0, -.34, 0], .075, .09, .2, 8)
      cylinder(lamp, m.candle, [0, 0, 0], .12, .12, .39, 8)
      for (const s of [-1, 1]) {
        cylinder(lamp, m.iron, [0, s * .22, 0], .16, .15, .08, 8)
        for (const k of [-1, 1]) box(lamp, m.iron, [k * .094, 0, s * .094], [.026, .4, .026])
      }
    }
    for (const sag of [1.3, 1.7]) {
      sweep(front, m.black, [[3.6 * side, 7.5, 1, .043], [7.2 * side, 6.6 - sag, 1.3, .043],
        [10.8 * side, 5.6, .92, .043]], 6, 10)
    }
  }
}
