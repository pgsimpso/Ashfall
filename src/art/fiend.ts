import { PointLight, type Group, type Object3D } from 'three'
import { flame, halo } from '../view/flame.ts'
import { faulds, ribbed, rough, shell } from './cinder.ts'
import type { Materials } from './materials.ts'
import { ball, batch, cylinder, group, hoop, loft, plate, sweep, tau } from './model.ts'
import { rig, type Limb } from './rig.ts'
import { skull } from './skull.ts'

function spikes(shoulder: Group, m: Materials, side: number) {
  for (let i = 0; i < 7; i++) {
    const a = ((i - 3) / 3) * 1.63
    const blade = group(shoulder, side * 0.08, 0, 0.02)
    blade.rotation.y = -side * a
    const h = i % 2 ? 0.27 : 0.415
    sweep(blade, m.armor, [
      [0, -0.057, 0, 0.119], [side * 0.071, 0.109, 0.018, 0.096],
      [side * 0.188, h * 0.57, 0.043, 0.056], [side * 0.234, h * 0.79, 0.062, 0.029],
      [side * 0.263, h, 0.07, 0.002],
    ], 10, 13, ribbed)
    if (i % 2 === 0) sweep(blade, m.horn, [
      [side * 0.103, 0.111, -0.066, 0.02], [side * 0.18, h * 0.6, -0.013, 0.011],
      [side * 0.244, h * 0.89, 0.034, 0.001],
    ], 6, 7)
  }
}

function gauntlet(arm: Limb, m: Materials, s: number) {
  const shoulder = group(arm.upper)
  loft(shoulder, m.ash, [
    [-0.57, 0.085, 0.091], [-0.46, 0.129, 0.112], [-0.296, 0.151, 0.169, -0.03],
    [-0.157, 0.161, 0.176], [0.069, 0.145, 0.15],
  ], 21, rough)
  ball(shoulder, m.armor, [0, 0.02, 0], [0.211, 0.19, 0.235])
  for (let i = 0; i < 3; i++) {
    const pad = group(shoulder, s * 0.045, -i * 0.083)
    const r = 0.243 - i * 0.016
    loft(pad, m.armor, [[-0.117, r, r], [-0.056, r, r], [0.054, r - 0.064, r - 0.042],
      [0.124, 0.081, 0.098]], 21, (p, a, v) => {
      rough(p, a, v)
      p.y += Math.sin(a) * s * (v - 1) * 0.067
    })
    sweep(pad, m.horn, [
      [s * 0.113, -0.098, -r + 0.026, 0.034], [s * r, -0.129, -0.031, 0.046],
      [s * 0.324, -0.055, 0.048, 0.02], [s * 0.366, 0.026, 0.096, 0.001],
    ], 8, 10, ribbed)
  }
  spikes(shoulder, m, s)
  sweep(shoulder, m.hot, [
    [s * 0.035, -0.175, -0.197, 0.01], [s * 0.117, -0.266, -0.132, 0.007],
    [s * 0.074, -0.32, -0.172, 0.011], [s * 0.095, -0.33, -0.164, 0.003],
    [s * 0.038, -0.442, -0.109, 0.004],
  ], 7, 10)
  ball(shoulder, m.ash, [0, -0.505, 0], [0.142, 0.14, 0.139])
  batch(shoulder)
  const wrist = group(arm.lower)
  loft(wrist, m.armor, [
    [-0.555, 0.088, 0.087], [-0.476, 0.095, 0.102], [-0.293, 0.13, 0.153],
    [-0.191, 0.15, 0.154], [-0.136, 0.147, 0.148], [0.008, 0.105, 0.129],
  ], 20, rough)
  for (let i = 0; i < 3; i++) {
    const splint = group(wrist, 0, i * -0.119, 0)
    sweep(splint, m.horn, [
      [s * 0.07, -0.292, -0.03, 0.026], [s * 0.132, -0.144, -0.031, 0.061],
      [s * 0.21, -0.034, 0.018, 0.036], [s * 0.233, 0.029, 0.064, 0.001],
    ], 10, 12, ribbed)
  }
  for (const [y, r] of [[-0.46, 0.1], [-0.411, 0.108], [-0.229, 0.154]]) {
    hoop(wrist, m.iron, [0, y, 0], r, 0.019, 16).rotation.x = 1.66
  }
  batch(wrist)
  const hand = group(arm.end)
  const open = s < 0
  ball(hand, m.ash, [0, -0.015, 0], [0.105, 0.145, 0.114])
  for (let i = 0; i < 4; i++) {
    const z = (i - 1.5) * 0.055
    const finger = group(hand, 0, 0, z)
    finger.rotation.x = (1.5 - i) * 0.15
    if (open) {
      sweep(finger, m.horn, [
        [s * 0.054, -0.063, 0, 0.04], [s * 0.106, -0.164, 0, 0.038],
        [s * 0.099, -0.243, 0, 0.023], [s * 0.069, -0.313, 0, 0.016],
        [-s * 0.038, -0.361 + i * 0.017, 0, 0.001],
      ], 8, 10, ribbed)
    } else {
      finger.position.set(0.002, z, -0.005)
      sweep(finger, m.horn, [
        [s * 0.102, 0, 0, 0.038], [s * 0.06, 0, -0.088, 0.041],
        [-s * 0.036, 0, -0.099, 0.035], [-s * 0.106, 0, -0.029, 0.013],
      ], 8, 9)
    }
  }
  sweep(hand, m.horn, [
    [0, 0.066, -0.065, 0.064], [-s * 0.098, -0.017, -0.126, 0.056],
    [-s * 0.143, -0.131, -0.131, 0.033], [-s * 0.113, -0.219, -0.101, 0.002],
  ], 9, 12)
  batch(hand)
}

function greave(leg: Limb, m: Materials, s: number) {
  const thigh = group(leg.upper)
  loft(thigh, m.ash, [
    [-0.64, 0.112, 0.124], [-0.531, 0.147, 0.148], [-0.413, 0.154, 0.171],
    [-0.287, 0.192, 0.207], [-0.191, 0.194, 0.21], [-0.044, 0.156, 0.167],
    [0.039, 0.124, 0.16],
  ], 22, rough)
  for (let i = 0; i < 3; i++) {
    const shield = group(thigh, s * 0.088, -i * 0.128, 0)
    sweep(shield, m.armor, [
      [0, -0.315, -0.126, 0.021], [s * 0.082, -0.193, -0.091, 0.094],
      [s * 0.101, -0.128, 0.036, 0.085], [s * 0.153, -0.03, 0.214, 0.002],
    ], 9, 11, ribbed)
  }
  sweep(thigh, m.hot, [
    [0, -0.174, -0.201, 0.005], [s * 0.053, -0.288, -0.201, 0.008],
    [s * 0.011, -0.337, -0.201, 0.005], [s * 0.035, -0.489, -0.154, 0.003],
  ])
  ball(thigh, m.armor, [0, -0.589, 0], [0.153, 0.164, 0.151])
  batch(thigh)
  const shin = group(leg.lower)
  loft(shin, m.armor, [
    [-0.602, 0.119, 0.114], [-0.552, 0.116, 0.113], [-0.401, 0.095, 0.12],
    [-0.318, 0.125, 0.147], [-0.182, 0.152, 0.183, 0.031], [-0.098, 0.166, 0.154],
    [0.039, 0.106, 0.129],
  ], 20, rough)
  sweep(shin, m.horn, [
    [0, -0.56, -0.087, 0.021], [0, -0.136, -0.126, 0.053],
    [0, 0, -0.173, 0.095], [0, 0.211, -0.244, 0.002],
  ], 10, 13, ribbed)
  for (const side of [-1, 1]) {
    sweep(shin, m.armor, [
      [side * 0.063, -0.259, -0.11, 0.013], [side * 0.109, -0.099, -0.121, 0.062],
      [side * 0.137, 0.018, -0.063, 0.066], [side * 0.167, 0.132, 0.012, 0.001],
    ], 9, 9)
  }
  for (let i = 0; i < 3; i++) hoop(shin, m.iron, [0, -0.427 - i * 0.05, 0], 0.116, 0.019).rotation.x = 1.65
  batch(shin)
  const foot = group(leg.end)
  ball(foot, m.ash, [0, -0.026, -0.054], [0.129, 0.134, 0.207], 16)
  for (let i = -1; i <= 1; i++) {
    sweep(foot, m.horn, [
      [i * 0.064, 0.007, -0.07, 0.062], [i * 0.088, -0.077, -0.203, 0.078],
      [i * 0.104, -0.09, -0.289, 0.052], [i * 0.122, -0.144, -0.4 + 0.05 * Math.abs(i), 0.002],
    ], 9, 11, ribbed)
  }
  batch(foot)
}

function mace(hand: Group, m: Materials, clock: { value: number }) {
  const weapon = group(hand)
  cylinder(weapon, m.iron, [0, 0.484, 0], 0.043, 0.058, 2.24, 12)
  for (let i = 0; i < 13; i++) {
    cylinder(weapon, m.hide, [0, -0.427 + 0.063 * i, 0], 0.052, 0.054, 0.062, 10).rotation.z = 0.08
  }
  for (const y of [-0.603, -0.407, 0.41, 0.94, 1.002]) {
    cylinder(weapon, m.steel, [0, y, 0], 0.074, 0.071, 0.052, 10)
  }
  cylinder(weapon, m.armor, [0, -0.695, 0], 0.001, 0.11, 0.258, 6)
  const head = group(weapon, 0, 1.287, 0)
  loft(head, m.iron, [
    [-0.251, 0.071, 0.071], [-0.174, 0.125, 0.125], [0.182, 0.143, 0.143],
    [0.303, 0.092, 0.092], [0.469, 0.002, 0.002],
  ], 8)
  for (let i = 0; i < 7; i++) {
    const flange = group(head)
    flange.rotation.y = tau * i / 7
    plate(flange, m.armor, [
      [0.064, -0.304], [0.231, -0.293], [0.208, -0.203], [0.327, -0.14],
      [0.235, -0.047], [0.239, 0.072], [0.36, 0.19], [0.256, 0.216],
      [0.257, 0.336], [0.109, 0.262], [0.068, 0.31],
    ], 0.048, 0.012)
    sweep(flange, m.horn, [
      [0.313, -0.14, 0, 0.013], [0.239, -0.051, 0, 0.021],
      [0.242, 0.065, 0, 0.021], [0.354, 0.193, 0, 0.004],
    ], 7, 10)
  }
  batch(weapon)
  const tip = group(hand, 0, 1.36, 0)
  const power = group(tip)
  const aura = halo(power, [0, 0, 0], 0xff1802, 1.44, 1.92)
  const light = new PointLight(0xff3811, 0, 4)
  power.add(light)
  for (const s of [-1, 1]) flame(power, [s * 0.183, 0, 0.043], 0.49, 0.8, clock, s * 67)
  return { tip, power, aura, light }
}

export function fiend(scene: Object3D, m: Materials, clock: { value: number }) {
  const body = rig(scene, [0.429, 0.752, -0.012], [0.5, 0.558], 0.181, [0.606, 0.58], [0, 0.887, -0.153])
  skull(body.head, m)
  shell(body.chest, m)
  faulds(body.pelvis, m)
  gauntlet(body.left, m, -1)
  gauntlet(body.right, m, 1)
  greave(body.legs[0], m, -1)
  greave(body.legs[1], m, 1)
  const weapon = mace(body.right.end, m, clock)
  const furnace = new PointLight(0xff4915, 1.1, 2.7, 1.7)
  furnace.position.set(0, 0.633, -0.445)
  body.chest.add(furnace)
  const blaze = group(body.chest)
  for (const s of [-1, 1]) flame(blaze, [s * 0.435, 0.853, 0.069], 0.549, 0.927, clock, 349 + s)
  return { ...body, weapon, furnace, blaze }
}

export type Fiend = ReturnType<typeof fiend>

export function idleFiend(f: Fiend, t: number) {
  const breath = Math.sin(t * 2.1)
  f.pelvis.position.y = 1.261 + breath * 0.01
  f.chest.rotation.set(-0.154 + breath * 0.03, 0.179, 0.03)
  f.head.rotation.set(0.062, -0.156, -0.038)
  f.legs[0].pose([-0.324, -1.095, -0.155], [-0.4, 0, -1], [0, 0.255, 0])
  f.legs[1].pose([0.366, -1.095, 0.218], [0.4, 0, -1], [0, -0.31, 0])
  f.right.pose([0.566, 0.046 + breath * 0.037, -0.47], [0.64, -0.29, 1], [-0.13, 0.45, -1.65 + 0.032 * breath])
  f.left.pose([-0.695, -0.129 + breath * 0.021, -0.46], [-0.69, -0.35, 1], [0.28, 0.15, 0.11])
  f.weapon.power.visible = false
  f.blaze.visible = false
  f.furnace.intensity = 0.28 + 0.06 * Math.sin(7 * t)
}
