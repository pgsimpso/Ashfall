import type { Group, Object3D } from 'three'
import { uniform } from './coat.ts'
import { halligan, lantern } from './equipment.ts'
import { fieldGear } from './gear.ts'
import { helmet } from './helmet.ts'
import type { Materials } from './materials.ts'
import { ball, batch, box, cylinder, group, hoop, loft } from './model.ts'
import { clothLimb } from './turnout.ts'
import { rig, type Limb } from './rig.ts'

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
  clothLimb(arm, m.coat, false, side)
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
  batch(upper)

  const cuff = group(arm.lower)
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
  clothLimb(leg, m.canvas, true, side)
  box(thigh, m.trim, [side * 0.103, -0.25, 0], [0.057, 0.177, 0.152], 0.028)
  box(thigh, m.canvas, [side * 0.122, -0.201, 0], [0.043, 0.07, 0.157], 0.018)
  ball(thigh, m.rubber, [0, -0.438, -0.03], [0.107, 0.117, 0.101])
  batch(thigh)
  const shin = group(leg.lower)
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
  const body = rig(scene, [0.251, 0.5, -0.017], [0.326, 0.361], 0.11, [0.444, 0.442], [0, 0.594, -0.034])
  body.root.scale.set(.92, 1, .966)
  const tails = uniform(body.chest, body.pelvis, m)
  const mantle = fieldGear(body.chest, m)
  helmet(body.head, m)
  sleeve(body.left, m, -1)
  sleeve(body.right, m, 1)
  trousers(body.legs[0], m, -1)
  trousers(body.legs[1], m, 1)
  const axe = halligan(body.right.end, m, clock)
  const lamp = lantern(body.left.end, m, clock)
  return { ...body, tails, mantle, axe, lamp }
}

export type Investigator = ReturnType<typeof investigator>
