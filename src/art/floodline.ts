import { type Group } from 'three'
import { engine } from '../game/layout.ts'
import { randomSource } from '../game/math.ts'
import { block, paving, rail, sign, stairs } from './construction.ts'
import { candles } from './fixtures.ts'
import { pumpHouse } from './pumpHouse.ts'
import { batch, box, cylinder, group, link, sweep } from './model.ts'
import { glow, solid, type Materials } from './materials.ts'
import type { WetFloor } from '../view/wetFloor.ts'

function pumper(root: Group, m: Materials) {
  const red = m.wood.clone()
  red.color.set(0xc42712)
  red.roughness = 0.46
  const g = group(root, engine.x, engine.y - 0.08, engine.z)
  const chrome = m.steel, window = solid(0x263641, 0.18, 0.58)
  const headlight = glow(0xffdf90, 3)
  box(g, m.iron, [0, 0.62, 0], [2.55, 0.58, 8.21])
  box(g, red, [0, 1.59, 2.54], [2.62, 2.46, 2.9], 0.14)
  box(g, red, [0, 1.61, -1.58], [2.57, 1.84, 5.3], 0.063)
  box(g, chrome, [0, 2.84, 2.53], [2.71, 0.16, 3], 0.046)
  box(g, chrome, [0, 0.54, 4.12], [2.79, 0.28, 0.41], 0.04)
  for (const side of [-1, 1]) {
    box(g, window, [side * 0.635, 2.18, 3.993], [1.17, 0.91, 0.048], 0.022)
    link(g, m.iron, [side * 0.32, 1.74, 4.026], [side * 1.08, 2.18, 4.026], 0.016)
    box(g, window, [side * 1.304, 2.17, 2.7], [0.05, 0.91, 1.85])
    box(g, chrome, [side * 1.32, 2.2, 2.58], [0.063, 1.1, 0.096])
    box(g, m.tape, [side * 1.315, 1.36, 0], [0.031, 0.18, 7.89])
    box(g, chrome, [side * 1.258, 0.4, 1.32], [0.42, 0.12, 1.79])
    for (const z of [-3.2, -1.5, 0.2]) {
      box(g, chrome, [side * 1.292, 1.79, z], [0.032, 1.22, 1.53])
      for (let j = 0; j < 14; j++) box(g, m.iron, [side * 1.317, 1.28 + j * 0.081, z], [0.041, 0.012, 1.49])
    }
    for (const z of [2.8, -2.7, -1.36]) {
      for (const [offset, rad, h, mat] of [[1.169, 0.624, 0.46, m.rubber], [1.41, 0.38, 0.06, chrome],
        [1.448, 0.21, 0.079, m.iron]] as const) {
        cylinder(g, mat, [side * offset, 0.57, z], rad, rad, h, 25).rotation.z = 1.57
      }
    }
    box(g, red, [side * 0.81, 3.07, 3.56], [0.66, 0.25, 0.38], 0.045)
    box(g, m.hot, [side * 0.78, 3.04, 3.76], [0.6, 0.043, 0.024])
    for (let j = 0; j < 2; j++) box(g, headlight, [side * (0.881 + j * 0.223), 1.13, 4.018], [0.185, 0.134, 0.051])
    link(g, chrome, [side * 1.21, 2.55, 3.74], [side * 1.58, 2.32, 3.6], 0.033)
    box(g, m.iron, [side * 1.55, 2.11, 3.62], [0.18, 0.42, 0.12], 0.03)
    for (let j = 0; j < 2; j++) box(g, chrome, [side * (0.51 + 0.33 * j), 2.69, -1.57], [0.058, 0.12, 5.55])
    for (let j = 0; j < 16; j++) box(g, chrome, [side * 0.67, 2.67, -4.1 + 0.34 * j], [0.36, 0.052, 0.041])
  }
  box(g, m.black, [0, 1.1, 4.013], [1.46, 0.75, 0.14], 0.04)
  for (let i = -8; i <= 8; i++) box(g, chrome, [i * 0.08, 1.11, 4.091], [0.036, 0.69, 0.03])
  sign(g, [0, 1.58, 4.055], 'ENGINE  7', 1.06, '#ffe3a1', '#701508')
  sign(g, [1.34, 1.55, 2.5], 'HOUSTON  7', 1.28, '#ffe0b3', '#741713').rotation.y = Math.PI / 2
  batch(g)
}

export function floodline(root: Group, ground: Group, m: Materials, floor: WetFloor) {
  const g = group(root)
  pumpHouse(g, m)
  paving(ground, floor.slate, 0.25, -3, 27.37, 22.5, 27.3)
  paving(ground, floor.stone, 20.7, -3, 18.7, 19.6, 12.2)
  paving(ground, floor.stone, 0, 0, 2, 10.8, 4.05)
  stairs(g, m, 0, 4, 14, 0, -3, 10.2)
  stairs(g, m, 25, -3, 13, -9, -3, 5.8)
  for (const s of [-1, 1]) {
    block(g, m.stone, [s * 8, -1.55, 6.63], [5.84, 3.09, 13.2])
    rail(g, m, [s * 10.64, -3, s < 0 ? 14 : 24.5], [s * 10.64, -3, 40.5], true)
    rail(g, m, [s * 4.96, 0, 4], [s * 10.42, 0, 4], true)
    for (let i = 0; i < 17; i++) {
      const z = 4.6 + i * 0.53
      candles(group(g, s * 4.69, -0.3 * (z - 4), z), m, 3, randomSource(i + 1))
    }
  }
  rail(g, m, [-10.6, -3, 40.53], [10.6, -3, 40.53], true)
  rail(g, m, [10.64, -3, 24.5], [30.51, -3, 24.5], true)
  rail(g, m, [30.51, -3, 24.5], [30.51, -3, 12.86], true)
  rail(g, m, [11, -3, 13], [22.2, -3, 13], true)
  const hose = solid(0xd1a12e, 0.61)
  sweep(g, hose, [
    [-3.85, -1.91, 28, .088], [-2.66, -2.93, 28.12, .09], [0, -2.94, 26.16, .091],
    [1.4, -2.94, 21.3, .09], [4.87, -2.94, 18.7, .09], [12, -2.94, 18.1, .09],
    [19, -2.94, 16.2, .09], [23.5, -2.94, 15.9, .09], [26.51, -2.94, 13.31, .09],
    [26.76, -3.35, 11.9, .09], [26.85, -8.51, -1.9, .09], [26.51, -8.94, -4.07, .09],
    [25.77, -8.94, -10.1, .09], [25.89, -8.94, -13.5, .09],
  ], 9, 154)
  sign(g, [20.12, -1.86, 13.03], 'PUMPS  ›', 2.5)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const p = group(g, s < 0 ? -11.8 : i < 3 ? 12.41 : 31.8, -3.6, 42 - i * 8)
      p.rotation.z = -s * (0.085 + i * 0.03)
      cylinder(p, m.wood, [0, 5, 0], 0.21, 0.13, 10, 9)
      for (const h of [8.56, 9.54]) box(p, m.wood, [0, h, 0], [3.75, 0.15, 0.16])
      if (i !== 2) for (const x of [-1.45, 0.74, 1.39]) {
        sweep(p, m.black, [[x, 9.7, 0, 0.023], [x, 8.2 + x * 0.38, -4, 0.024], [x, 9.7, -8, 0.022]], 5, 10)
      }
    }
  }
  batch(g)
  pumper(root, m)
}
