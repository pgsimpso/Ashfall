import { DoubleSide, Mesh, Vector3, type Group } from 'three'
import { lerp, ramp } from '../game/math.ts'
import type { Materials } from './materials.ts'
import { ball, batch, box, cylinder, grid, group, hoop, loft, mesh, sweep, tau } from './model.ts'
import type { Limb } from './rig.ts'
import { garment } from './turnout.ts'

function coatSurface(p: Vector3, a: number, v: number, lift = 0) {
  const x = Math.sin(a), z = Math.cos(a)
  const shoulder = ramp(.84, 1, v)
  const ribs = ramp(.19, .68, v)
  const waist = ramp(0, .23, v)
  const y = -.026 + v * .636 - .044 * x * x * shoulder
  const crease = .006 * Math.cos(6 * a + 3 * v) + .004 * Math.sin(12 * a - 2 * v)
    + .003 * Math.sin(25 * a + 5 * v) + .004 * Math.sin(39 * v + 4 * Math.cos(a * 4))
  const wrinkle = crease * (.48 + .52 * x * x) + lift
  const w = .184 - .022 * waist + .052 * ribs - .107 * shoulder
  const d = .131 - .014 * waist + .032 * ribs - .048 * shoulder
  p.set(x * (w + wrinkle), y + .007 * Math.sin(5 * a + 2 * v),
    z * (d + wrinkle + .022 * x ** 2) - .009 * v)
}

function torso(model: Group, m: Materials) {
  mesh(model, grid(96, 52, (u, v, p) => coatSurface(p, tau * (u - .5), v), true), m.coat)
  // Two arcs of sewn feathers extend out from under the pack.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      mesh(model, grid(16, 3, (u, v, p) => {
        const a = s * (.19 + (.89 - i * .081) * u)
        const row = .662 - .066 * i + .108 * u * u + .04 * v * (1 - u ** 5)
        coatSurface(p, a, row, .004)
      }), m.tape)
    }
  }
  // Reflective chest tape and weather flap run underneath the pack straps.
  for (const [bottom, top, mat] of [
    [.434, .506, m.stripe], [.454, .486, m.tape],
  ] as const) {
    mesh(model, grid(72, 4, (u, v, p) => {
      coatSurface(p, Math.PI + (u - .5) * 3.6, lerp(bottom, top, v), mat === m.tape ? .006 : .003)
    }), mat)
  }
  mesh(model, grid(6, 42, (u, v, p) => {
    coatSurface(p, Math.PI + (u - .5) * .22, .08 + .81 * v, .009)
  }), m.trim)

  loft(model, m.coat, [
    [.488, .142, .135], [.572, .129, .127], [.612, .118, .124],
    [.655, .129, .135], [.662, .116, .119], [.654, .11, .117],
  ], 48, (p, a) => { p.y += .047 * Math.cos(a) + .005 * Math.sin(5 * a) })

  const point = new Vector3()
  for (const s of [-1, 1]) {
    // Follow each side of the rib cage, including the dip above the belt.
    const strap = (p: Vector3, u: number, v: number) =>
      coatSurface(p, Math.PI - s * (.63 + .18 * v) + .294 * (u - .5), .093 + .796 * v, .012)
    mesh(model, grid(8, 39, (u, v, p) => strap(p, u, v)), m.hide)
    strap(point, .5, .472)
    const buckle = group(model, point.x, point.y, point.z)
    buckle.rotation.y = -s * .47
    box(buckle, m.iron, [0, 0, -.008], [.058, .059, .023], .005)
    box(buckle, m.hide, [0, 0, -.019], [.041, .044, .01], .004)
    box(buckle, m.bronze, [0, 0, -.025], [.052, .009, .009], .003)
    for (let i = 0; i < 3; i++) {
      strap(point, .5, .583 + i * .073)
      ball(model, m.bronze, [point.x, point.y, point.z - .005], [.006, .006, .005], 8)
    }
  }
  for (let i = 0; i < 4; i++) {
    coatSurface(point, Math.PI, .235 + i * .159, .013)
    box(model, m.steel, [0, point.y, point.z], [.072, .013, .012], .003)
    ball(model, m.brass, [0, point.y, point.z - .009], [.009, .009, .006])
  }
}

function belt(model: Group, m: Materials) {
  loft(model, m.hide, [
    [-.02, .18, .133], [-.014, .199, .148], [.056, .197, .147], [.065, .179, .132],
  ], 48)
  for (const y of [-.012, .051]) {
    loft(model, m.trim, [[y, .2, .149], [y + .005, .2, .149]], 48)
  }
  box(model, m.steel, [0, .023, -.15], [.09, .064, .025], .005)
  box(model, m.bronze, [0, .023, -.164], [.067, .047, .013], .004)
  for (let i = 0; i < 14; i++) {
    const a = (i + .5) * tau / 14
    const loop = group(model, .199 * Math.sin(a), .021, .147 * Math.cos(a))
    loop.rotation.y = a
    box(loop, m.rubber, [0, 0, 0], [.024, .087, .014], .004)
    ball(loop, m.bronze, [0, .022, .008], [.005, .005, .004], 8)
    if (i % 3 === 0) hoop(loop, m.steel, [0, -.057, .012], .019, .004)
  }
  for (const a of [.84, 1.53, -1.15, -1.79]) {
    const slot = group(model, .203 * Math.sin(a), 0, .152 * Math.cos(a))
    slot.rotation.y = a
    box(slot, m.hide, [0, -.027, .014], [.096, .134, .058], .016)
    box(slot, m.trim, [0, .014, .023], [.103, .061, .062], .011)
    box(slot, m.hide, [0, -.012, .055], [.026, .078, .014], .004)
    ball(slot, m.bronze, [0, -.035, .064], [.009, .009, .007], 9)
  }
  // Compact reserve cylinder with a line clipped to the belt. Both move
  // with the pelvis, independent of the chest harness during a swing.
  const tank = group(model, -.116, -.029, .144)
  tank.rotation.z = -.12
  cylinder(tank, m.bronze, [0, 0, 0], .04, .04, .155)
  for (const s of [-1, 1]) {
    ball(tank, m.steel, [0, s * .077, 0], [.04, .031, .04])
    cylinder(tank, m.rubber, [0, s * .049, 0], .044, .044, .024)
  }
  cylinder(tank, m.iron, [0, .115, 0], .014, .017, .032)
  sweep(model, m.black, [
    [-.102, .093, .144, .009], [-.143, .112, .119, .011], [-.19, .053, .081, .011],
    [-.194, .034, .054, .01],
  ], 8, 32, (_a, v) => 1 + .096 * Math.sin(v * 87))
}

function skirt(model: Group, legs: Limb[], m: Materials) {
  // Split coat tails with puckered vertical folds, weathered hem and reflective piping.
  const hem = (p: Vector3, a: number, t: number, out = 0) => {
    const z = Math.cos(a)
    const slit = Math.pow(Math.abs(z), 30)
    const r = 0.016 * Math.sin(a * 9 + t * 1.3) + 0.006 * Math.sin(a * 17 - t) + 0.005 * Math.cos(a * 23)
    const edge = 0.009 * Math.sin(a * 9) + t ** 16 * (0.013 * Math.sin(a * 33) + 0.006 * Math.sin(a * 42))
    const drop = .268 + z * .034 - .052 * slit - edge
    const w = 0.186 + r * t + 0.057 * t + out
    const d = 0.127 + 0.067 * t + r * t + out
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
  batch(model)
  // Pin the waist, then let each half of the split skirt ride up with its
  // thigh. Keep some free swing at the longer, trailing edge of the coat.
  const bind = garment(model, ...legs.map(leg => leg.upper))
  for (const part of [...model.children]) {
    if (!(part instanceof Mesh)) continue
    model.remove(part)
    bind(part.geometry, part.material, p => {
      const front = 1 - ramp(0, .18, p.z)
      return [p.x < 0 ? 1 : 2, ramp(.018, .178, -p.y) * (.42 + .49 * front)]
    })
  }
}

export function uniform(chest: Group, pelvis: Group, legs: Limb[], m: Materials) {
  const jacket = group(chest)
  torso(jacket, m)
  batch(jacket)
  const kit = group(pelvis)
  belt(kit, m)
  ball(kit, m.canvas, [0, -0.043, 0], [0.184, 0.145, 0.136])
  batch(kit)
  const tails = group(pelvis)
  skirt(tails, legs, m)
  return tails
}
