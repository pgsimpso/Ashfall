import type { Group } from 'three'
import { halo } from '../view/flame.ts'
import type { Materials } from './materials.ts'
import { ball, batch, box, cylinder, grid, group, hoop, loft, mesh, plate, sweep, tau } from './model.ts'

function shield(front: Group, m: Materials) {
  const platePoints = [[-0.101, -0.022], [-0.079, 0.088], [-0.043, 0.118], [0, 0.16],
    [0.043, 0.118], [0.079, 0.088], [0.101, -0.022]]
  plate(front, m.bronze, platePoints, 0.014, 0.004)
  const badge = plate(front, m.hide, platePoints, 0.012, 0.003)
  badge.scale.set(0.92, 0.94, 1)
  badge.position.z = -0.007
  // Raised numeral and a small compass rose on the leather shield.
  const seven = plate(front, m.brass, [[.035,.077],[-.033,.077],[-.033,.067],[.004,.002],
    [.021,.002],[-.016,.064],[.024,.064],[.026,.056],[.035,.056]], .005, .0015)
  seven.position.z = -.018
  const star = plate(front, m.brass, [[0,.137],[.006,.115],[.022,.109],[.006,.103],
    [0,.086],[-.006,.103],[-.022,.109],[-.006,.115]], .005, .0015)
  star.position.z = -.018
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      ball(front, m.brass, [side * (.076 - i * .007), .001 + i * .03, -.016], [.005, .005, .004])
    }
  }
}

function cap(parent: Group, m: Materials) {
  const hat = group(parent, 0, 0.221, 0.005)
  hat.rotation.x = 0.049
  const profile = (a: number, v: number, offset: number) => {
    const t = v * 1.57
    return [Math.sin(a) * Math.cos(t) * (0.151 + offset),
      Math.sin(t) * (0.166 + offset), Math.cos(a) * Math.cos(t) * (0.177 + offset)] as const
  }
  mesh(hat, grid(64, 24, (u, v, p) => p.set(...profile(u * tau, v, 0)), true), m.helm)
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) * Math.PI / 4
    const raised = grid(10, 18, (u, v, p) => {
      const radius = 0.01 * Math.sin(u * Math.PI) ** 0.6
      p.set(...profile(a + 0.105 * (u - 0.5), v, radius))
    })
    mesh(hat, raised, m.black)
    if (i % 2 === 0 || i === 5) {
      const reflective = grid(12, 10, (u, v, p) => {
        p.set(...profile(a - Math.PI / 8 + (u - 0.5) * (0.55 - v * 0.17), 0.13 + v * 0.27, 0.001))
      })
      mesh(hat, reflective, m.stripe)
    }
  }
  const brim = (a: number, r: number) => {
    const z = Math.cos(a), x = Math.sin(a)
    return [x * (0.137 + 0.064 * r), 0.008 * Math.cos(a * 2) - r * z * 0.024 + r * r * 0.018 * x * x,
      z * (0.16 + 0.093 * r) + 0.032 * r] as const
  }
  const lip = mesh(hat, grid(72, 8, (u, v, p) => p.set(...brim(u * tau, v)), true), m.coat)
  lip.castShadow = true
  sweep(hat, m.black, Array.from({ length: 49 }, (_, i) => [...brim(tau * i / 48, 1), 0.009]), 9, 84)
  sweep(hat, m.bronze, Array.from({ length: 49 }, (_, i) => {
    const [x, y, z] = brim(tau * i / 48, 0.94)
    return [x, y + 0.003, z, 0.0017]
  }), 6, 64)
  loft(hat, m.rubber, [[-0.008, 0.154, 0.177], [0.028, 0.156, 0.18], [0.034, 0.153, 0.177]], 48)
  for (let i = 0; i < 12; i++) {
    const a = tau * i / 12
    ball(hat, m.bronze, [0.156 * Math.sin(a), 0.019, 0.18 * Math.cos(a)], [0.006, 0.006, 0.006], 9)
  }
  cylinder(hat, m.bronze, [0, 0.167, 0], 0.03, 0.019, 0.009)
  const front = group(hat, 0, .045, -.18)
  front.scale.setScalar(.89)
  front.rotation.x = 0.32
  shield(front, m)
  box(hat, m.bronze, [0, -0.015, 0.279], [0.034, 0.014, 0.032], 0.004)
  hoop(hat, m.bronze, [0, -0.04, 0.286], 0.018, 0.004)
}

function respirator(parent: Group, m: Materials) {
  ball(parent, m.rubber, [0, 0.115, -0.079], [0.116, 0.139, 0.099], 28)
  const lens = m.glass.clone()
  lens.color.set(0x635343)
  for (const side of [-1, 1]) {
    const eye = group(parent, side * 0.057, 0.146, -0.159)
    eye.rotation.y = -side * 0.42
    eye.scale.set(1.07, .84, 1)
    eye.rotation.z = side * .13
    cylinder(eye, m.iron, [0, 0, 0.015], 0.056, 0.051, 0.048, 24).rotation.x = Math.PI / 2
    hoop(eye, m.bronze, [0, 0, -0.015], 0.044, 0.006)
    hoop(eye, m.black, [0, 0, -0.014], 0.035, 0.005)
    ball(eye, lens, [0, 0, -0.017], [0.036, 0.036, 0.009], 20)
    ball(eye, m.steel, [0.011, 0.012, -0.026], [0.008, 0.005, 0.002], 10)
    const filter = group(parent, side * 0.102, 0.05, -0.106)
    filter.rotation.y = -side * 1.19
    cylinder(filter, m.black, [0, 0, 0.015], 0.05, 0.046, 0.056, 20).rotation.x = Math.PI / 2
    for (let i = 0; i < 5; i++) hoop(filter, m.steel, [0, 0, -0.014], 0.01 + i * 0.009, 0.0027, 18)
    const strap = box(parent, m.hide, [0.126 * side, 0.136, -0.024], [0.023, 0.202, 0.049], 0.008)
    strap.rotation.x = 0.34
    box(parent, m.bronze, [0.134 * side, 0.127, -0.026], [0.017, 0.044, 0.06], 0.005)
  }
  const mouth = group(parent, 0, 0.05, -0.175)
  mouth.rotation.x = -0.31
  cylinder(mouth, m.iron, [0, 0, 0], 0.056, 0.067, 0.082, 24).rotation.x = Math.PI / 2
  for (let i = 0; i < 5; i++) hoop(mouth, m.black, [0, 0, -i * 0.01], 0.065 - i * 0.002, 0.005)
  for (let i = -3; i <= 3; i++) {
    box(mouth, m.black, [0, i * 0.013, -0.043], [0.092 - i * i * 0.004, 0.007, 0.006], 0.001)
  }
}

export function helmet(head: Group, m: Materials) {
  // Fit the shell around a 17 cm wide hood. Keep its brim at the rig's
  // brow height and extend the neck gaiter down into the raised collar.
  const model = group(head, 0, .041)
  model.scale.setScalar(.79)
  ball(model, m.canvas, [0, 0.128, 0.014], [0.118, 0.166, 0.137], 28)
  loft(model, m.trim, [
    [-.126, .124, .136, .051], [-.04, .117, .123, .045], [.023, .108, .119, .036],
    [.073, .109, .126, .041], [.184, .124, .142, .027],
  ], 40, (p, a, v) => {
    p.z += (Math.sin(a * 11) * 0.01 + Math.sin(a * 5 + v * 3) * 0.01) * (1 - v)
    p.y += Math.sin(a * 4) * 0.017 * (1 - v)
  })
  cap(model, m)
  respirator(model, m)
  batch(model)
  for (const side of [-1, 1]) halo(model, [side * .075, .144, -.193], 0xffcf89, .065, .11)
}
