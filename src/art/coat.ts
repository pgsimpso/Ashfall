import { DoubleSide, MeshStandardMaterial, type Group, type Vector3 } from 'three'
import { lerp, ramp } from '../game/math.ts'
import type { Materials } from './materials.ts'
import { ball, batch, box, cylinder, grid, group, hoop, loft, mesh, sweep, tau } from './model.ts'

function coatSurface(p: Vector3, a: number, v: number, lift = 0) {
  const x = Math.sin(a), z = Math.cos(a)
  const shoulder = ramp(0.86, 1, v)
  const y = 0.017 + v * 0.604 - 0.052 * x * x * shoulder
  const seam = ramp(0.58, 0.596, v)
  const hem = 0.027 * seam * (1 - ramp(0.61, 0.76, v)) * (1 - ramp(0.15, 0.6, z))
  const crease = 0.009 * Math.cos(6 * a + 3 * v) + 0.005 * Math.sin(12 * a - 2 * v)
    + 0.003 * Math.sin(25 * a + 5 * v) + 0.004 * Math.sin(35 * v + 3 * Math.cos(a * 4))
  const wrinkle = crease * (0.41 + 0.59 * x * x) + hem + lift
  const w = 0.192 + 0.092 * Math.sin(v * 2) + 0.054 * x ** 4 * seam - shoulder * 0.134
  const d = 0.151 + 0.039 * Math.sin(2.58 * v) - shoulder * 0.054
  p.set(x * (w + wrinkle), y + 0.009 * Math.sin(5 * a + 2 * v),
    z * (d + wrinkle + 0.064 * x ** 2) - 0.008 * v)
}

function torso(model: Group, m: Materials) {
  mesh(model, grid(96, 52, (u, v, p) => coatSurface(p, tau * (u - 0.5), v), true), m.coat)
  // A short shoulder cape wraps from the collar over the top of each sleeve.
  for (const s of [-1, 1]) {
    for (const edge of [false, true]) {
      const panel = grid(36, edge ? 3 : 18, (u, v, p) => {
        const a = s * (0.954 + 1.59 * u)
        const t = edge ? v * 0.038 : v
        const flap = ramp(0.954, 1.45, Math.abs(a)) * (1 - t)
        coatSurface(p, a, lerp(0.595, 0.994, t), (edge ? 0.004 : 0.002) + 0.042 * flap)
        p.x += s * 0.027 * flap * Math.sin(Math.PI * t)
        p.z *= 1 + 0.21 * flap
        p.y += 0.059 * Math.sin(Math.PI * t) * flap
      })
      mesh(model, panel, edge ? m.trim : m.coat)
    }
  }
  const print = new MeshStandardMaterial({
    color: 0xafa484, alphaMap: m.map('print'), alphaTest: 0.43,
    roughness: 0.56, metalness: 0.13, normalMap: m.map('grain-n'),
    polygonOffset: true, polygonOffsetFactor: -1,
  })
  mesh(model, grid(52, 52, (u, v, p) => {
    const a = (u - 0.5) * lerp(1.55, 1.74, ramp(0.25, 0.95, v))
    coatSurface(p, a, 0.19 + 0.693 * v, 0.0033)
  }), print)

  loft(model, m.coat, [
    [0.521, 0.188, 0.179], [0.57, 0.178, 0.182], [0.622, 0.156, 0.162],
    [0.64, 0.159, 0.166], [0.679, 0.17, 0.167], [0.694, 0.17, 0.16],
    [0.697, 0.15, 0.143], [0.689, 0.138, 0.14],
  ], 48, (p, a) => { p.y += 0.03 * Math.cos(a) + 0.005 * Math.sin(5 * a) })
  for (const s of [-1, 1]) {
    // Harness on the chest, leaving the identification on the back exposed.
    const strap = box(model, m.hide, [s * 0.156, 0.37, -0.162], [0.054, 0.47, 0.024], 0.006)
    strap.rotation.z = -s * 0.18
    box(model, m.iron, [s * 0.151, 0.338, -0.18], [0.069, 0.08, 0.021], 0.007)
    for (let i = 0; i < 3; i++) ball(model, m.bronze, [s * 0.181, 0.45 + i * 0.038, -0.175], [0.007, 0.007, 0.006], 8)
  }
  for (let i = 0; i < 4; i++) {
    const y = 0.16 + i * 0.116
    box(model, m.steel, [0, y, -0.197], [0.092, 0.015, 0.013], 0.004)
    ball(model, m.brass, [0, y, -0.211], [0.014, 0.014, 0.008])
  }
  hoop(model, m.brass, [-0.094, 0.451, -0.201], 0.043, 0.007)
  cylinder(model, m.bronze, [-0.094, 0.451, -0.204], 0.037, 0.037, 0.013, 6).rotation.x = Math.PI / 2
}

function belt(model: Group, m: Materials) {
  loft(model, m.hide, [
    [-0.022, 0.22, 0.177], [-0.015, 0.243, 0.19], [0.067, 0.24, 0.186], [0.076, 0.215, 0.162],
  ], 48)
  for (const y of [-0.012, 0.062]) {
    loft(model, m.trim, [[y, 0.244, 0.191], [y + 0.005, 0.244, 0.191]], 48)
  }
  box(model, m.steel, [0, 0.026, -0.19], [0.113, 0.078, 0.035], 0.006)
  box(model, m.bronze, [0, 0.026, -0.208], [0.085, 0.061, 0.018], 0.005)
  for (let i = 0; i < 14; i++) {
    const a = (i + 0.5) * tau / 14
    const loop = group(model, 0.24 * Math.sin(a), 0.021, 0.189 * Math.cos(a))
    loop.rotation.y = a
    box(loop, m.rubber, [0, 0, 0], [0.03, 0.106, 0.02], 0.005)
    ball(loop, m.bronze, [0, 0.027, 0.014], [0.007, 0.007, 0.004], 8)
    if (i % 3 === 0) hoop(loop, m.steel, [0, -0.069, 0.015], 0.024, 0.005)
  }
  for (const a of [0.76, 1.37, -1.13, -1.72]) {
    const slot = group(model, 0.259 * Math.sin(a), 0, 0.205 * Math.cos(a))
    slot.rotation.y = a
    box(slot, m.hide, [0, -0.027, 0.022], [0.119, 0.157, 0.07], 0.017)
    box(slot, m.trim, [0, 0.014, 0.036], [0.128, 0.087, 0.071], 0.012)
    box(slot, m.hide, [0, -0.012, 0.078], [0.031, 0.091, 0.015], 0.005)
    ball(slot, m.bronze, [0, -0.035, 0.089], [0.011, 0.011, 0.008], 9)
  }
  // A compact breathing cylinder on the hip, with a valve and braided air line.
  const tank = group(model, -0.137, -0.035, 0.207)
  tank.rotation.z = -0.12
  cylinder(tank, m.bronze, [0, 0, 0], 0.052, 0.052, 0.197)
  for (const s of [-1, 1]) {
    ball(tank, m.steel, [0, s * 0.098, 0], [0.052, 0.039, 0.052])
    cylinder(tank, m.rubber, [0, s * 0.069, 0], 0.056, 0.056, 0.032)
  }
  cylinder(tank, m.iron, [0, 0.15, 0], 0.017, 0.02, 0.038)
  sweep(model, m.black, [
    [-0.161, 0.116, 0.207, 0.012], [-0.214, 0.214, 0.156, 0.016],
    [-0.245, 0.267, 0.09, 0.016], [-0.194, 0.439, -0.076, 0.016],
    [-0.134, 0.53, -0.195, 0.016], [-0.128, 0.664, -0.108, 0.012],
  ], 8, 88, (_a, v) => 1 + 0.096 * Math.sin(v * 241))
}

function skirt(model: Group, m: Materials) {
  // Split coat tails with puckered vertical folds, weathered hem and reflective piping.
  const hem = (p: Vector3, a: number, t: number, out = 0) => {
    const z = Math.cos(a)
    const slit = Math.pow(Math.abs(z), 30)
    const r = 0.016 * Math.sin(a * 9 + t * 1.3) + 0.006 * Math.sin(a * 17 - t) + 0.005 * Math.cos(a * 23)
    const edge = 0.009 * Math.sin(a * 9) + t ** 16 * (0.013 * Math.sin(a * 33) + 0.006 * Math.sin(a * 42))
    const drop = 0.269 + z * 0.063 - 0.077 * slit - edge
    const w = 0.24 + r * t + 0.052 * t + out
    const d = 0.17 + 0.095 * t + r * t + out
    p.set(Math.sin(a) * w, 0.026 - t * drop, d * z + 0.026 * t * t)
  }
  for (const s of [-1, 1]) {
    for (const [from, to, material] of [
      [0, 1, m.coat], [0.814, 0.892, m.stripe], [0.837, 0.872, m.tape], [0.97, 1.006, m.trim],
    ] as const) {
      const geo = grid(80, from === 0 ? 16 : 3, (u, v, p) => {
        const t = lerp(to, from, v)
        const a = s * (0.046 * t + u * (Math.PI - 0.21 * t))
        hem(p, a, t, from === 0 ? 0 : material === m.tape ? 0.004 : 0.002)
      })
      material.side = DoubleSide
      mesh(model, geo, material)
    }
  }
}

export function uniform(chest: Group, pelvis: Group, m: Materials) {
  const jacket = group(chest)
  torso(jacket, m)
  batch(jacket)
  jacket.scale.set(.91, 1, .967)
  const kit = group(pelvis)
  belt(kit, m)
  ball(kit, m.canvas, [0, -0.043, 0], [0.204, 0.169, 0.147])
  batch(kit)
  kit.scale.set(.945, 1, 1)
  const tails = group(pelvis)
  skirt(tails, m)
  batch(tails)
  return tails
}
