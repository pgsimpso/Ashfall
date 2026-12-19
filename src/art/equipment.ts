import { Color, MeshStandardMaterial, PointLight, type Group } from 'three'
import { flame, halo } from '../view/flame.ts'
import type { Materials } from './materials.ts'
import { ball, batch, box, cylinder, group, hoop, link, loft, plate, sweep, tau } from './model.ts'

export function halligan(hand: Group, m: Materials, clock: { value: number }) {
  const head = group(hand, 0.032, 0.648, 0)
  const axe = group(hand)
  sweep(axe, m.wood, [
    [-0.033, -0.247, 0, 0.035], [-0.008, -0.157, 0, 0.03], [0, 0.04, 0, 0.026],
    [0, 0.23, 0, 0.03], [0.025, 0.436, 0, 0.026], [0.032, 0.708, 0, 0.038],
  ], 14, 32)
  cylinder(axe, m.iron, [0.032, 0.56, 0], 0.031, 0.049, 0.26, 12)
  for (let i = 0; i < 13; i++) {
    const y = -0.21 + i * 0.028
    const wrap = cylinder(axe, m.hide, [-Math.max(-y - 0.1, 0) * 0.17, y, 0], 0.034, 0.032, 0.028, 12)
    wrap.rotation.z = -0.19
  }
  cylinder(axe, m.bronze, [0.028, 0.446, 0], 0.033, 0.043, 0.04, 12)
  ball(axe, m.iron, [-0.035, -0.239, 0], [0.045, 0.044, 0.038])
  hoop(axe, m.bronze, [-0.041, -0.281, 0], 0.027, 0.007)
  const blade = group(axe, 0.032, 0.648)
  plate(blade, m.steel, [
    [-0.255, 0.019], [-0.197, 0.064], [-0.104, 0.092], [0.054, 0.076], [0.165, 0.09],
    [0.251, 0.124], [0.244, 0.034], [0.224, -0.066], [0.165, -0.169],
    [0.116, -0.103], [0.032, -0.055], [-0.07, -0.047], [-0.091, -0.018], [-0.171, 0.012],
  ], 0.048, 0.008)
  const bladeFire = new MeshStandardMaterial({
    map: m.map('iron'), color: 0xd89a7a, emissive: new Color(0xff5411), emissiveIntensity: 2.2,
    normalMap: m.map('basalt-n'), roughness: 0.3, metalness: 0.62,
  })
  plate(blade, bladeFire, [
    [0.256, 0.123], [0.258, 0.04], [0.245, -0.02], [0.215, -0.1], [0.168, -0.18],
    [0.147, -0.135], [0.183, -0.075], [0.208, 0.035], [0.222, 0.104],
  ], 0.049, 0.005)
  box(blade, m.iron, [0, 0.018, 0], [0.105, 0.155, 0.099], 0.01)
  for (const side of [-1, 1]) {
    const face = group(blade, 0, 0, side * 0.051)
    hoop(face, m.bronze, [0, 0.018, 0], 0.041, 0.006)
    box(face, m.hot, [0, 0.011, 0], [0.007, 0.072, 0.002])
    box(face, m.hot, [0, 0.026, 0], [0.045, 0.007, 0.002])
    for (let i = 0; i < 4; i++) {
      ball(blade, m.bronze, [0.078 + i * 0.04, 0.048, side * 0.031], [0.011, 0.011, 0.006], 8)
    }
    sweep(blade, m.hot, [
      [0.114, 0.046, side * 0.033, 0.001], [0.125, 0.01, side * 0.033, 0.004],
      [0.152, -0.014, side * 0.033, 0.005], [0.142, -0.034, side * 0.033, 0.003],
      [0.169, -0.103, side * 0.033, 0.007],
    ])
  }
  batch(axe)
  const fires = [
    flame(head, [0.205, -0.035, 0], 0.32, 0.53, clock, 19),
    flame(head, [0.182, 0.102, 0.026], 0.29, 0.39, clock, 52),
    flame(head, [0.137, -0.115, 0.035], 0.33, 0.38, clock, 86),
    flame(head, [0.091, 0.015, -0.036], 0.21, 0.32, clock, 81),
  ]
  const edge = group(head, 0.195, 0.03)
  const light = new PointLight(0xff6926, 2.52, 3.4, 1.6)
  edge.add(light)
  halo(edge, [0, 0, 0], 0xff5716, 1.3, 0.31)
  return { head, edge, fires, light }
}

export function lantern(hand: Group, m: Materials, clock: { value: number }) {
  const hanger = group(hand)
  const lamp = group(hanger, 0, -0.264, 0)
  const frame = group(lamp)
  hoop(frame, m.bronze, [0, 0.211, 0], 0.062, 0.009)
  cylinder(frame, m.bronze, [0, 0.151, 0], 0.038, 0.028, 0.05)
  loft(frame, m.iron, [
    [0.077, 0.126, 0.126], [0.095, 0.131, 0.131], [0.106, 0.098, 0.098],
    [0.14, 0.044, 0.044], [0.155, 0.022, 0.022],
  ], 6)
  for (const y of [-0.132, -0.103, 0.096]) {
    cylinder(frame, m.bronze, [0, y, 0], 0.12, 0.121, 0.014, 6)
  }
  cylinder(frame, m.iron, [0, -0.119, 0], 0.126, 0.115, 0.027, 6)
  cylinder(frame, m.iron, [0, -0.15, 0], 0.02, 0.115, 0.043, 6)
  cylinder(frame, m.bronze, [0, -0.183, 0], 0, 0.03, 0.056, 6)
  for (let i = 0; i < 6; i++) {
    const upright = group(frame)
    upright.rotation.y = i * tau / 6
    cylinder(upright, m.iron, [0, -0.016, 0.104], 0.012, 0.01, 0.251, 8)
    ball(upright, m.bronze, [0, 0.092, 0.126], [0.014, 0.014, 0.014], 9)
    for (const side of [-1, 1]) {
      link(upright, m.bronze, [0, 0.02, 0.105], [side * 0.046, 0.081, 0.084], 0.004, 0.008, 6)
      link(upright, m.bronze, [0, -0.062, 0.105], [side * 0.06, -0.11, 0.084], 0.004, 0.008, 6)
    }
  }
  batch(frame)
  const glass = m.aqua.clone()
  glass.transparent = true
  glass.opacity = 0.14
  glass.depthWrite = false
  cylinder(lamp, glass, [0, -0.01, 0], 0.098, 0.105, 0.187, 6)
  const core = group(lamp)
  flame(core, [0, -0.11, 0], 0.155, 0.26, clock, 622, true)
  const light = new PointLight(0x2c96ff, 1.7, 3.2, 1.55)
  core.add(light)
  const aura = halo(lamp, [0, 0, 0], 0x208cff, 0.99, 0.87)
  return { hanger, lamp, light, core, aura, glass }
}
