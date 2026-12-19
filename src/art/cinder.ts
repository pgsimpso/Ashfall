import { type Group, type Vector3 } from 'three'
import { randomSource } from '../game/math.ts'
import { halo } from '../view/flame.ts'
import type { Materials } from './materials.ts'
import { ball, batch, group, loft, sweep } from './model.ts'

export function rough(p: Vector3, a: number, v: number) {
  const r = 0.009 * Math.sin(a * 9 - v * 8) + 0.006 * Math.cos(a * 5 - v * 13)
  p.x += r * Math.sin(a)
  p.z += r * Math.cos(a)
  p.y += 0.016 * Math.sin(4 * a + 3 * v)
}
export function ribbed(a: number, v: number) {
  return 1 + Math.sin(7 * a + 5 * v) * 0.083 + 0.051 * Math.sin(a * 3 + 26 * v)
}

function breastplate(model: Group, m: Materials, s: number) {
  const pec = group(model, s * 0.19, 0.657, -0.159)
  pec.rotation.z = s * 0.23
  loft(pec, m.armor, [
    [-0.118, 0.103, 0.059], [-0.099, 0.167, 0.09], [-0.049, 0.187, 0.122],
    [0.021, 0.207, 0.113], [0.122, 0.184, 0.099], [0.178, 0.105, 0.063],
  ], 24, rough)
  for (let k = 0; k < 3; k++) {
    const seam = group(model, 0, -k * 0.097, 0)
    const w = 1 - 0.078 * k
    sweep(seam, m.hot, [
      [s * 0.023, 0.56, -0.246, 0.008], [s * 0.155 * w, 0.506, -0.261, 0.015],
      [s * 0.264 * w, 0.509, -0.198, 0.011], [s * 0.344 * w, 0.57, -0.105, 0.004],
    ], 7, 11)
    sweep(seam, m.armor, [
      [s * 0.028, 0.531, -0.233, 0.011], [s * 0.125 * w, 0.47, -0.237, 0.042],
      [s * 0.237 * w, 0.451, -0.19, 0.059], [s * 0.337 * w, 0.528, -0.093, 0.071],
      [s * 0.328 * w, 0.574, 0.078, 0.054], [s * 0.376 * w, 0.614, 0.18, 0.001],
    ], 11, 16, ribbed)
    sweep(seam, m.horn, [
      [s * 0.024, 0.843 - k * 0.037, -0.215, 0.006],
      [s * 0.144, 0.796, -0.239, 0.024], [s * 0.311, 0.824, -0.18, 0.041],
      [s * 0.432, 0.871, -0.083, 0.017],
    ], 8, 11, ribbed)
    sweep(seam, m.armor, [
      [0, 0.642, 0.216, 0.042], [s * 0.199, 0.689, 0.196, 0.07],
      [s * 0.321, 0.77, 0.132, 0.073], [s * 0.389, 0.873, 0.207, 0.018],
    ], 9, 12, ribbed)
  }
  sweep(model, m.horn, [
    [0, 0.799, -0.181, 0.069], [s * 0.201, 0.91, -0.081, 0.076],
    [s * 0.316, 1.018, 0.124, 0.055], [s * 0.379, 1.216, 0.233, 0.002],
  ], 11, 13, ribbed)
  for (let i = 0; i < 3; i++) {
    const y = 0.338 - i * 0.096
    ball(model, m.ash, [s * 0.084, y, -0.15], [0.111, 0.087, 0.089], 14)
    sweep(model, m.horn, [
      [s * 0.018, y, -0.227, 0.011], [s * 0.107, y - 0.014, -0.23, 0.029],
      [s * 0.155, y + 0.026, -0.212, 0.025], [s * 0.23, y + 0.103, -0.162, 0.001],
    ], 8, 8)
  }
}

export function shell(parent: Group, m: Materials) {
  const model = group(parent)
  loft(model, m.ash, [
    [-0.092, 0.211, 0.18], [0.095, 0.234, 0.194], [0.265, 0.244, 0.197],
    [0.367, 0.288, 0.205], [0.49, 0.342, 0.221], [0.61, 0.386, 0.238],
    [0.7, 0.435, 0.248], [0.78, 0.416, 0.217], [0.866, 0.325, 0.189],
    [0.915, 0.246, 0.185, -0.013], [1.108, 0.15, 0.163, -0.098],
  ], 32, rough)
  for (const s of [-1, 1]) breastplate(model, m, s)
  sweep(model, m.hot, [
    [0, 0.114, -0.202, 0.003], [0, 0.291, -0.229, 0.011], [0, 0.513, -0.236, 0.016],
    [0, 0.588, -0.262, 0.047], [0, 0.687, -0.263, 0.031], [0, 0.85, -0.219, 0.005],
  ], 11, 24, ribbed)
  for (let i = 0; i < 6; i++) {
    const x = i % 2 === 0 ? 1 : -1
    const y = 0.546 + i * 0.046
    sweep(model, i % 2 === 0 ? m.heart : m.hot, [
      [0, y, -0.258, 0.019], [x * 0.061, y + 0.028, -0.268, 0.012],
      [x * 0.071, y + 0.02, -0.281, 0.01], [x * 0.148, y + 0.066, -0.294, 0.005],
      [x * 0.194, y + 0.068, -0.275, 0.001],
    ], 6, 9)
  }
  ball(model, m.heart, [0, 0.594, -0.297], [0.018, 0.067, 0.015], 9)
  for (let i = 0; i < 9; i++) {
    const bone = group(model, 0, 0.227 + 0.084 * i, 0.196)
    sweep(bone, m.armor, [[0, -0.052, 0, 0.081], [0, 0, 0.074, 0.057], [0, 0.084, 0.132 + i * 0.018, 0.003]],
      8, 6, ribbed)
    ball(bone, m.hot, [0, 0.025, 0.069], [0.065, 0.016, 0.03], 8)
  }
  batch(model)
  halo(parent, [0, 0.604, -0.317], 0xff3d02, 0.62, 0.23)
}

export function faulds(parent: Group, m: Materials) {
  const model = group(parent)
  ball(model, m.ash, [0, -0.056, 0], [0.289, 0.235, 0.214])
  loft(model, m.iron, [[-0.052, 0.317, 0.24], [0.041, 0.302, 0.232], [0.123, 0.261, 0.202]], 28, rough)
  const rand = randomSource(317)
  for (let i = 0; i < 11; i++) {
    const layer = group(model)
    layer.rotation.y = (i - 5) * 0.571 + Math.PI
    const h = i === 5 ? 0.45 : 0.19 + 0.15 * rand()
    sweep(layer, m.armor, [
      [0, 0.044, 0.162, 0.105], [0, -0.055, 0.213, 0.086],
      [0, -h * 0.62, 0.296, 0.068], [0, -h, 0.351, 0.001],
    ], 8, 11, ribbed)
    sweep(layer, m.horn, [
      [0, 0.045, 0.226, 0.037], [0, -0.082, 0.289, 0.024],
      [0, -h * 0.69, 0.369, 0.002],
    ], 8, 9)
  }
  for (const s of [-1, 1]) {
    sweep(model, m.horn, [
      [0, -0.092, -0.304, 0.021], [s * 0.128, 0.044, -0.234, 0.051],
      [s * 0.289, 0.105, -0.138, 0.067], [s * 0.36, 0.26, -0.098, 0.002],
    ], 9, 12, ribbed)
  }
  batch(model)
}
