import type { Group, Object3D, Vector3 } from 'three'
import { uniform } from './coat.ts'
import { halligan, lantern } from './equipment.ts'
import { helmet } from './helmet.ts'
import type { Materials } from './materials.ts'
import { ball, batch, box, cylinder, group, hoop, loft } from './model.ts'
import { rig, type Limb } from './rig.ts'

function fold(p: Vector3, a: number, v: number) {
  const wrinkling = 0.006 * Math.sin(a * 7 + v * 8) + 0.004 * Math.cos(a * 13 - v * 6)
    + 0.005 * Math.sin(a * 4 + v * 27)
  p.x += Math.sin(a) * wrinkling
  p.z += Math.cos(a) * wrinkling
  p.y += Math.sin(3 * a + v * 4) * 0.011 + Math.sin(5 * a - v * 5) * 0.005
}

function safetyBand(parent: Group, m: Materials, y: number, radius: number, h: number) {
  for (const [start, end, mat] of [
    [0, 0.28, m.stripe], [0.28, 0.73, m.tape], [0.73, 1, m.stripe],
  ] as const) {
    loft(parent, mat, [
      [y + h * start, radius, radius], [y + h * end, radius, radius],
    ], 30, (p, a) => {
      p.y += Math.sin(a * 2) * 0.007
      p.x += 0.003 * Math.sin(7 * a)
    })
  }
}

function sleeve(arm: Limb, m: Materials, side: number) {
  const upper = group(arm.upper)
  loft(upper, m.coat, [
    [-0.366, 0.059, 0.06], [-0.338, 0.083, 0.087], [-0.31, 0.085, 0.081],
    [-0.295, 0.071, 0.076], [-0.271, 0.091, 0.086], [-0.235, 0.087, 0.084],
    [-0.21, 0.088, 0.085], [-0.143, 0.091, 0.092], [-0.073, 0.096, 0.105],
    [0, 0.11, 0.107], [0.059, 0.081, 0.086], [0.093, 0.017, 0.026],
  ], 28, fold)
  ball(upper, m.coat, [0, -0.015, 0], [0.115, 0.123, 0.129], 24)
  loft(upper, m.rubber, [
    [-0.12, 0.118, 0.128], [-0.094, 0.117, 0.129], [-0.005, 0.121, 0.129],
    [0.064, 0.093, 0.102], [0.094, 0.057, 0.052], [0.11, 0.016, 0.019],
  ], 28, (p, a) => { p.y += 0.028 * side * Math.sin(a) })
  const patch = group(upper, side * 0.119, 0.003, 0)
  patch.rotation.y = side * Math.PI / 2
  hoop(patch, m.bronze, [0, 0, 0], 0.051, 0.0038)
  for (let i = 0; i < 5; i++) {
    const tip = group(patch)
    tip.rotation.z = i * Math.PI * 0.4
    cylinder(tip, m.brass, [0, 0.018, 0.004], 0.017, 0.002, 0.047, 4)
  }
  safetyBand(upper, m, -0.216, 0.096, 0.062)
  ball(upper, m.rubber, [0, -0.319, 0.03], [0.08, 0.096, 0.058])
  batch(upper)

  const cuff = group(arm.lower)
  loft(cuff, m.coat, [
    [-0.302, 0.065, 0.062], [-0.291, 0.088, 0.079], [-0.26, 0.077, 0.071],
    [-0.235, 0.074, 0.074], [-0.211, 0.075, 0.075], [-0.169, 0.077, 0.079],
    [-0.145, 0.084, 0.085], [-0.121, 0.076, 0.071], [-0.098, 0.09, 0.078],
    [-0.069, 0.082, 0.082], [-0.034, 0.089, 0.078], [0.017, 0.073, 0.067],
  ], 28, fold)
  safetyBand(cuff, m, -0.237, 0.082, 0.057)
  cylinder(cuff, m.hide, [0, -0.292, 0], 0.074, 0.081, 0.048, 20)
  box(cuff, m.bronze, [side * 0.079, -0.292, 0], [0.01, 0.038, 0.036], 0.004)
  ball(cuff, m.rubber, [0, -0.323, 0], [0.062, 0.079, 0.063])
  batch(cuff)

  const hand = group(arm.end)
  ball(hand, m.hide, [0, 0, 0], [0.068, 0.083, 0.063], 16)
  for (let i = 0; i < 4; i++) {
    const y = (i - 1.5) * 0.032
    const finger = box(hand, m.rubber, [side * 0.013, y, -0.046], [0.101, 0.034, 0.042], 0.014)
    finger.rotation.z = side * 0.07
    ball(hand, m.trim, [side * 0.049, y, -0.022], [0.027, 0.019, 0.03], 10)
  }
  ball(hand, m.hide, [-side * 0.047, 0.017, -0.017], [0.023, 0.057, 0.043]).rotation.x = 0.6
  batch(hand)
}

function trousers(leg: Limb, m: Materials, side: number) {
  const thigh = group(leg.upper)
  loft(thigh, m.canvas, [
    [-0.472, 0.073, 0.076], [-0.44, 0.092, 0.091], [-0.4, 0.093, 0.088],
    [-0.372, 0.097, 0.093], [-0.344, 0.089, 0.094], [-0.299, 0.107, 0.117],
    [-0.263, 0.113, 0.116], [-0.171, 0.11, 0.127], [-0.118, 0.123, 0.126],
    [-0.07, 0.12, 0.139], [0.04, 0.107, 0.135],
  ], 26, fold)
  box(thigh, m.trim, [side * 0.103, -0.25, 0], [0.057, 0.177, 0.152], 0.028)
  box(thigh, m.canvas, [side * 0.122, -0.201, 0], [0.043, 0.07, 0.157], 0.018)
  ball(thigh, m.rubber, [0, -0.438, -0.03], [0.107, 0.117, 0.101])
  batch(thigh)
  const shin = group(leg.lower)
  loft(shin, m.canvas, [
    [-0.374, 0.102, 0.104], [-0.349, 0.103, 0.101], [-0.325, 0.091, 0.093],
    [-0.301, 0.099, 0.097], [-0.27, 0.094, 0.088], [-0.194, 0.095, 0.096],
    [-0.154, 0.104, 0.1], [-0.133, 0.086, 0.081], [-0.088, 0.106, 0.096],
    [-0.046, 0.095, 0.096], [0.019, 0.081, 0.081],
  ], 26, fold)
  safetyBand(shin, m, -0.277, 0.104, 0.068)
  cylinder(shin, m.rubber, [0, -0.382, 0], 0.092, 0.089, 0.092)
  batch(shin)
  const boot = group(leg.end)
  box(boot, m.rubber, [0, -0.074, -0.054], [0.176, 0.065, 0.324], 0.026)
  box(boot, m.hide, [0, -0.009, -0.069], [0.172, 0.114, 0.293], 0.047)
  ball(boot, m.black, [0, -0.032, -0.145], [0.088, 0.066, 0.084])
  ball(boot, m.rubber, [0, 0.021, 0], [0.091, 0.101, 0.097])
  for (let i = 0; i < 4; i++) box(boot, m.trim, [0, 0.051 + i * 0.009, -0.117 + i * 0.023], [0.12, 0.011, 0.014])
  batch(boot)
}

export function investigator(scene: Object3D, m: Materials, clock: { value: number }) {
  const body = rig(scene, [0.28, 0.51, 0], [0.326, 0.361], 0.121, [0.444, 0.442], [0, 0.594, -0.034])
  const tails = uniform(body.chest, body.pelvis, m)
  helmet(body.head, m)
  sleeve(body.left, m, -1)
  sleeve(body.right, m, 1)
  trousers(body.legs[0], m, -1)
  trousers(body.legs[1], m, 1)
  const axe = halligan(body.right.end, m, clock)
  const lamp = lantern(body.left.end, m, clock)
  return { ...body, tails, axe, lamp }
}

export type Investigator = ReturnType<typeof investigator>

export function idleHero(hero: Investigator, t: number) {
  const breath = Math.sin(t * 2.3)
  hero.pelvis.position.y = 0.95 + 0.004 * breath
  hero.chest.rotation.set(-0.102 + 0.015 * breath, 0.034, 0.015)
  hero.head.rotation.y = -0.23
  hero.legs[0].pose([-0.181, -0.84, -0.14], [-0.19, 0, -1], [0, 0.26, 0])
  hero.legs[1].pose([0.19, -0.84, 0.16], [0.25, 0, -1], [0, -0.32, 0])
  hero.left.pose([-0.59, 0.04 + 0.02 * breath, 0.033], [-0.16, -0.63, 1], [0, 0.43, 0])
  hero.right.pose([0.445, -0.074 + 0.018 * breath, -0.17], [0.32, -0.44, 1], [0.04, 1.21, -1.69 + breath * 0.04])
  hero.lamp.hanger.rotation.z = Math.sin(t * 1.9) * 0.06
  hero.axe.light.intensity = 2.3 + 0.21 * Math.sin(12 * t) + 0.17 * Math.cos(21.5 * t)
}
