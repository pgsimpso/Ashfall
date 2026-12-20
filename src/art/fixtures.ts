import { DodecahedronGeometry, type Group } from 'three'
import { ball, box, cylinder, group, hoop, link, loft, mesh, plate, tau } from './model.ts'
import { solid, type Materials } from './materials.ts'

export function pew(parent: Group, m: Materials, w: number) {
  box(parent, m.wood, [0, 0.46, 0], [w, 0.095, 0.55], 0.017)
  box(parent, m.wood, [0, 0.65, 0.258], [w, 0.68, 0.096], 0.018).rotation.x = 0.135
  box(parent, m.wood, [0, 0.965, 0.306], [w + 0.01, 0.086, 0.13], 0.018)
  box(parent, m.iron, [0, 0.23, 0.083], [w, 0.12, 0.087])
  for (const side of [1, -1]) {
    const end = group(parent, side * w / 2, 0, 0)
    end.rotation.y = Math.PI / 2
    plate(end, m.wood, [
      [-0.38, 0], [0.32, 0], [0.32, 0.105], [0.23, 0.17], [0.23, 0.47],
      [0.33, 0.61], [0.33, 0.72], [0.14, 0.74], [-0.12, 0.77],
      [-0.19, 0.99], [-0.31, 1.04], [-0.39, 1.0], [-0.31, 0.16], [-0.38, 0.12],
    ], 0.09, 0.016)
    cylinder(end, m.wood, [-0.29, 1.06, 0], 0.083, 0.027, 0.11)
    ball(end, m.bronze, [-0.29, 1.14, 0], [0.045, 0.07, 0.045], 8)
    for (const y of [0.22, 0.59]) {
      for (const x of [-0.21, 0.15]) ball(end, m.bronze, [x, y, 0], [0.019, 0.019, 0.079], 8)
    }
  }
}

const wax = solid(0xceb793, 0.9)

export function candles(parent: Group, m: Materials, count: number, rand: () => number) {
  // Leave room between the wax pillars, even on a narrow altar step.
  const rows = Math.ceil(count / 4)
  for (let i = 0; i < count; i++) {
    const x = (i % 4 - 1.5) * .185 + (rand() - .5) * .089
    const z = (Math.floor(i / 4) - (rows - 1) / 2) * .125 + (rand() - .5) * .03
    const r = 0.025 + rand() * 0.021, h = 0.08 + 0.36 * rand()
    cylinder(parent, wax, [x, h / 2, z], r, r, h, 8)
    ball(parent, m.candle, [x, h + 0.048, z], [0.014, 0.049, 0.014], 8).rotation.z = rand() * 0.42
  }
}

export function brazier(parent: Group, m: Materials, blue = false) {
  for (let i = 0; i < 3; i++) {
    const leg = group(parent)
    leg.rotation.y = i * tau / 3
    link(leg, m.iron, [0, 0, 0.39], [0, 1.28, 0.125], 0.047, 0.029)
    link(leg, m.iron, [0, 0.72, 0.21], [0, 1.46, 0.503], 0.04, 0.042)
    cylinder(leg, m.bronze, [0, 0.04, 0.385], 0.09, 0.065, 0.08)
    cylinder(leg, m.bronze, [0, 1.535, 0.513], 0.051, 0, 0.21)
  }
  loft(parent, m.iron, [
    [1.01, 0.05, 0.05], [1.14, 0.27, 0.27], [1.35, 0.5, 0.5],
    [1.46, 0.54, 0.54], [1.47, 0.508, 0.508], [1.4, 0.46, 0.46],
  ])
  for (const [r, y] of [[0.27, 0.54], [0.47, 1.33], [0.544, 1.45]]) {
    hoop(parent, m.bronze, [0, y, 0], r, 0.026).rotation.x = Math.PI / 2
  }
  cylinder(parent, blue ? m.aqua : m.hot, [0, 1.415, 0], 0.46, 0.47, 0.012)
}

export function sconce(parent: Group, m: Materials) {
  box(parent, m.iron, [0, -0.2, 0], [0.18, 0.52, 0.075], 0.024)
  link(parent, m.iron, [0, -0.33, 0], [0, -0.18, 0.43], 0.038)
  link(parent, m.wood, [0, -0.69, 0.18], [0, 0.26, 0.601], 0.051, 0.079)
  for (const y of [-0.48, -0.15, 0.12]) {
    cylinder(parent, m.bronze, [0, y, 0.49 + y * 0.43], 0.08, 0.08, 0.067).rotation.x = 0.43
  }
  const cage = group(parent, 0, 0.18, 0.55)
  cage.rotation.x = 0.32
  cylinder(cage, m.iron, [0, 0, 0], 0.078, 0.145, 0.17, 8)
  for (let i = 0; i < 7; i++) {
    const hook = group(cage)
    hook.rotation.y = i * tau / 7
    link(hook, m.iron, [0, 0.07, 0.113], [0, 0.45, 0.22], 0.026, 0.009)
  }
  hoop(cage, m.iron, [0, 0.27, 0], 0.179, 0.02).rotation.x = Math.PI / 2
  cylinder(cage, m.heart, [0, 0.16, 0], 0.1, 0.15, 0.18, 8)
}

export function debris(parent: Group, m: Materials, rand: () => number) {
  const rock = new DodecahedronGeometry(1)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 260; i++) {
      const x = (2.62 + rand() * 2.41) * side, z = (rand() - .5) * 17 - 1.1
      const s = (0.02 + 0.22 * rand() ** 4) * (Math.abs(x) > 4.8 ? 1 : 0.44)
      if (Math.hypot(Math.abs(x) - 3.48, z + 9.8) < .68) continue
      const stone = mesh(parent, rock, i % 3 ? m.cut : m.rock, [x, 0, z])
      stone.rotation.set(rand() * 0.55, tau * rand(), rand() * 0.53)
      stone.scale.set(s * 1.4, s * 0.63, s * 0.88)
    }
    for (let i = 0; i < 21; i++) {
      const x = (3.87 + rand() * .76) * side, z = (rand() - .5) * 16 - .56
      const plank = box(parent, m.wood, [x, 0.032, z], [0.25 + rand(), 0.06, 0.05 + 0.16 * rand()])
      plank.rotation.set(rand() * 0.2, tau * rand(), rand() * 0.19)
    }
  }
}

export function altar(parent: Group, m: Materials, rand: () => number) {
  for (let i = 0; i < 4; i++) {
    box(parent, m.cut, [0, .095 + i * .19, -.47 - i * .22], [9 - .58 * i, .19, 3.14 - i * .44], .03)
  }
  box(parent, m.stone, [0, 1.37, -1.2], [3.9, 1.3, 1.39])
  for (const y of [0.82, 1.91, 2]) box(parent, m.cut, [0, y, -1.2], [4.24, 0.108, 1.61], 0.016)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const stand = group(parent, side * (2.69 + i * .41), .76 - i * .19, -.44 + i * .44)
      candles(stand, m, 12, rand)
    }
    candles(group(parent, side * 1.36, 2.055, -1.14), m, 10, rand)
    box(parent, m.bronze, [side * 1.74, 1.32, -0.478], [0.098, 1.13, 0.09])
  }
  const relic = group(parent, 0, 1.38, -0.46)
  hoop(relic, m.brass, [0, 0, 0], 0.41, 0.021)
  plate(relic, m.brass, Array.from({ length: 10 }, (_, i) => {
    const a = tau * i / 10, r = i % 2 === 0 ? 0.433 : 0.181
    return [Math.sin(a) * r, Math.cos(a) * r]
  }), 0.04)
  box(parent, m.brass, [0, 3.45, -1.3], [0.168, 2.95, 0.17], 0.034)
  box(parent, m.brass, [0, 4.18, -1.3], [1.72, 0.175, 0.17], 0.034)
  hoop(parent, m.brass, [0, 4.18, -1.3], 0.526, 0.038)
}
