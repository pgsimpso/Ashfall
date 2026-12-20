import type { Object3D } from 'three'
import { uniform } from './coat.ts'
import { halligan, lantern } from './equipment.ts'
import { fieldGear } from './gear.ts'
import { helmet } from './helmet.ts'
import type { Materials } from './materials.ts'
import { ball, batch, box, cylinder, group, hoop, link, loft, sweep } from './model.ts'
import { clothLimb } from './turnout.ts'
import { rig, type Limb } from './rig.ts'

function glove(arm: Limb, m: Materials, side: number) {
  const hand = group(arm.end)
  // The lantern hangs from a horizontal bail, the axe from a vertical haft.
  const grip = group(hand)
  if (side < 0) grip.rotation.z = Math.PI / 2
  ball(grip, m.hide, [side * .019, 0, .012], [.044, .06, .046])
  for (let i = 0; i < 4; i++) {
    const y = (i - 1.5) * .024
    const r = i === 0 ? .012 : .014
    sweep(grip, m.rubber, [
      [side * .045, y, .018, r * 1.2], [side * .045, y, -.025, r * 1.1],
      [side * .017, y, -.045, r], [-side * (.023 + i * .003), y, -.035, r],
      [-side * .037, y + .002, -.012, r * .48],
    ], 8, 12)
    ball(grip, m.trim, [side * .047, y, -.014], [.016, r, .019], 9)
  }
  sweep(grip, m.hide, [
    [side * .016, .018, .033, .025], [-side * .034, .041, .034, .023],
    [-side * .052, .036, .003, .018], [-side * .038, .018, -.039, .014],
    [-side * .03, .017, -.044, .004],
  ])
  batch(hand)
}

function sleeve(arm: Limb, m: Materials, side: number) {
  const upper = group(arm.upper)
  clothLimb(arm, m.coat, false, side, .73, m)
  // Let the shoulder cap rotate with the arm. Its rolled lip hugs the deltoid.
  const cap = group(upper, side * .006)
  loft(cap, m.iron, [
    [-.117, .076, .085], [-.109, .084, .091], [-.052, .09, .099],
    [.004, .088, .094], [.041, .075, .08], [.069, .051, .056], [.08, .003, .003],
  ], 32, (p, a) => { p.y += .019 * side * Math.sin(a) })
  loft(cap, m.bronze, [[-.114, .084, .091], [-.102, .086, .094]], 32,
    (p, a) => { p.y += .019 * side * Math.sin(a) })
  const patch = group(cap, side * .091, -.006, 0)
  patch.rotation.y = side * Math.PI / 2
  hoop(patch, m.bronze, [0, 0, 0], .038, .003)
  for (let i = 0; i < 5; i++) {
    const tip = group(patch)
    tip.rotation.z = i * Math.PI * .4
    cylinder(tip, m.brass, [0, .013, .004], .012, .002, .035, 4)
  }
  batch(upper)

  const cuff = group(arm.lower)
  loft(cuff, m.hide, [[-.319, .043, .045], [-.289, .053, .053], [-.257, .056, .057]], 24)
  cylinder(cuff, m.rubber, [0, -.278, 0], .055, .058, .018, 22)
  box(cuff, m.bronze, [side * .055, -.278, 0], [.011, .024, .031], .003)
  ball(cuff, m.rubber, [0, -.32, 0], [.047, .061, .046])
  batch(cuff)
  glove(arm, m, side)
}

function workBoot(leg: Limb, m: Materials, side: number) {
  const boot = group(leg.end)
  // Widen the forefoot, narrow the arch and roll the toe up off the tread.
  loft(boot, m.rubber, [
    [-.106, 0, 0, -.067], [-.106, .058, .147, -.067], [-.099, .063, .151, -.067],
    [-.074, .063, .15, -.067], [-.068, .061, .149, -.067],
  ], 40, (p, a) => {
    p.x *= 1 + .14 * Math.cos(a * 2) - .13 * Math.cos(a)
    p.y += .009 * Math.max(0, -Math.cos(a)) ** 8
  })
  loft(boot, m.hide, [
    [-.082, .057, .145, -.067], [-.056, .061, .146, -.067], [-.035, .061, .137, -.059],
    [-.017, .056, .109, -.039], [.011, .052, .081, -.014], [.052, .056, .067, -.006],
    [.101, .06, .065, -.003], [.117, .053, .057],
  ], 36)
  loft(boot, m.black, [
    [-.077, .058, .065, -.146], [-.056, .061, .07, -.145],
    [-.035, .055, .058, -.14], [-.02, .034, .037, -.132], [-.014, .002, .002, -.127],
  ], 30)
  for (let i = 0; i < 4; i++) {
    const y = -.013 + i * .021, z = -.116 + i * .021 - .003 * i * i
    for (const s of [-1, 1]) {
      link(boot, m.trim, [s * .037, y, z + .008], [0, y + .009, z - .009], .005)
    }
  }
  box(boot, m.trim, [side * .053, .042, .012], [.014, .095, .048], .006)
  batch(boot)
}

function trousers(leg: Limb, m: Materials, side: number) {
  const thigh = group(leg.upper)
  clothLimb(leg, m.canvas, true, side, .77, m)
  const pocket = group(thigh, side * .081, -.246, .004)
  pocket.rotation.z = -side * .084
  box(pocket, m.trim, [0, 0, 0], [.039, .146, .117], .019)
  box(pocket, m.canvas, [side * .016, .043, 0], [.027, .052, .122], .011)
  for (const s of [-1, 1]) ball(pocket, m.bronze, [side * .029, .031, s * .034], [.004, .006, .006], 8)
  batch(thigh)
  const shin = group(leg.lower)
  // Leather cups hug the joint and taper into the shin guard.
  loft(shin, m.rubber, [
    [-.109, .032, .036, -.046], [-.088, .055, .056, -.046], [-.019, .074, .063, -.043],
    [.031, .072, .056, -.046], [.063, .052, .041, -.046], [.08, .02, .026, -.042],
  ], 24)
  for (const y of [-.066, -.022, .022]) {
    const depth = y < -.04 ? -.104 : -.111
    sweep(shin, m.trim, [[-.056, y, depth + .033, .005], [0, y + .004, depth, .008], [.056, y, depth + .033, .005]])
  }
  cylinder(shin, m.rubber, [0, -.374, 0], .06, .067, .081, 24)
  batch(shin)
  workBoot(leg, m, side)
}

export function investigator(scene: Object3D, m: Materials, clock: { value: number }) {
  const body = rig(scene, [.219, .5, -.017], [.326, .361], .101, [.444, .442], [0, .594, -.034])
  body.root.scale.set(.92, 1, .966)
  const waist = group(body.pelvis)
  const tails = uniform(body.chest, waist, body.legs, m)
  // The belt and hip sockets turn together. Keep the legs in pelvis space
  // so the planted boot targets remain independent of that turn.
  const hips = body.legs.map(leg => leg.upper.position.clone())
  function shiftWeight(yaw: number, bank: number) {
    waist.rotation.set(0, yaw, bank, 'YXZ')
    body.legs.forEach((leg, i) => leg.upper.position.copy(hips[i]).applyQuaternion(waist.quaternion))
  }
  const mantle = fieldGear(body.chest, body.head, m)
  helmet(body.head, m)
  sleeve(body.left, m, -1)
  sleeve(body.right, m, 1)
  trousers(body.legs[0], m, -1)
  trousers(body.legs[1], m, 1)
  const axe = halligan(body.right.end, m, clock)
  const lamp = lantern(body.left.end, m, clock)
  return { ...body, tails, shiftWeight, mantle, axe, lamp }
}

export type Investigator = ReturnType<typeof investigator>
