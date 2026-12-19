import { CanvasTexture, DoubleSide, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, type Group, type Material } from 'three'
import type { Materials } from './materials.ts'
import { tile } from './masonry.ts'
import { batch, box, cylinder, group, link, mesh, type XYZ } from './model.ts'

export function paving(parent: Group, surface: Material, x: number, y: number, z: number, w: number, d: number) {
  const shape = new PlaneGeometry(w, d)
  tile(shape, w / 3, d / 3)
  const panel = mesh(parent, shape, surface, [x, y, z])
  panel.rotation.x = -Math.PI / 2
  panel.castShadow = false
  return panel
}

export function block(parent: Group, surface: Material, at: XYZ, size: XYZ) {
  const p = box(parent, surface, at, size)
  tile(p.geometry, Math.max(size[0], size[2]) / 3.6, size[1] / 3.6)
  return p
}

export function sign(parent: Group, at: XYZ, text: string, width: number, color = '#fff1ba', bg = '#2a241e') {
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = 160
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 768, 160)
  ctx.strokeStyle = color
  ctx.lineWidth = 4
  ctx.strokeRect(9, 9, 750, 142)
  ctx.textAlign = 'center'
  ctx.fillStyle = color
  ctx.font = 'bold 86px Georgia'
  ctx.fillText(text, 384, 108, 698)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  return mesh(parent, new PlaneGeometry(width, width / 4.8), new MeshBasicMaterial({ map, side: DoubleSide }), at)
}

export function rail(root: Group, m: Materials, start: XYZ, end: XYZ, fence = false) {
  const [x, y, z] = start
  const [a, b, c] = end
  const steps = Math.ceil(Math.hypot(a - x, c - z) / (fence ? 0.29 : 2.2))
  for (let i = 0; i <= steps; i++) {
    const u = i / steps
    const px = x + (a - x) * u, py = y + (b - y) * u, pz = z + (c - z) * u
    const main = !fence || i % 7 === 0
    cylinder(root, m.iron, [px, py + 0.52, pz], main ? 0.054 : 0.021, main ? 0.049 : 0.019, 1.11, 6)
    if (fence) cylinder(root, m.iron, [px, py + 1.13, pz], main ? 0.097 : 0.051, 0.001, main ? 0.32 : 0.17, 4)
  }
  for (const h of [0.37, 1.02]) link(root, fence ? m.iron : m.brass, [x, y + h, z], [a, b + h, c], 0.048, 0.048, 8)
}

export function stairs(root: Group, m: Materials, x: number, z1: number, z2: number, y1: number, y2: number, w: number) {
  const n = Math.ceil(Math.abs(y2 - y1) / 0.134)
  const dz = (z2 - z1) / n
  for (let i = 0; i < n; i++) {
    const y = y1 + (y2 - y1) * (i + 0.5) / n
    const z = z1 + dz * (i + 0.5)
    const slab = box(root, m.cut, [x, y - 0.18, z], [w, 0.36, dz + 0.025], 0.019)
    tile(slab.geometry, w / 2, 0.24)
    box(root, m.bronze, [x, y - 0.014, z + Math.sign(y1 - y2) * dz / 2], [w, 0.021, 0.019])
  }
  for (const side of [-1, 1]) {
    const edge = x + (w / 2 - 0.11) * side
    rail(root, m, [edge, y1, z1], [edge, y2, z2])
  }
}

export function doorPair(root: Group, m: Materials, z: number, width: number, height: number, red: Material) {
  return [-1, 1].map(side => {
    const hinge = group(root, side * width, 0, z)
    const x = -side * width / 2
    box(hinge, red, [x, height / 2, 0], [width, height, 0.23], 0.03)
    for (let i = 0; i < 5; i++) {
      box(hinge, red, [x + (i - 2) * width / 5, height / 2, 0], [width * 0.19, height - 0.1, 0.29], 0.022)
    }
    for (const y of [0.22, 1.27, height - 1, height - 0.17]) {
      box(hinge, m.bronze, [x, y, 0], [width, 0.137, 0.33])
      for (let i = 0; i < 6; i++) {
        cylinder(hinge, m.brass, [-side * (i + 0.5) * width / 6, y, 0], 0.039, 0.039, 0.39, 8).rotation.x = 1.57
      }
    }
    return batch(hinge)
  })
}
