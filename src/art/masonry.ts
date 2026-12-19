import {
  DoubleSide, MeshBasicMaterial, PlaneGeometry, Shape, ShapeGeometry,
  type BufferGeometry, type Group, type Material,
} from 'three'
import { box, cylinder, group, hoop, link, mesh, plate, tau } from './model.ts'
import type { Materials } from './materials.ts'

export function tile(geo: BufferGeometry, width: number, height: number) {
  const uv = geo.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * width, uv.getY(i) * height)
}

export function wall(parent: Group, surface: Material, width: number, height: number) {
  const panel = new PlaneGeometry(width, height)
  tile(panel, width / 3.9, height / 3.9)
  return mesh(parent, panel, surface, [0, height / 2, 0])
}

function shoulder(w: number, height: number, u: number) {
  return [w * (1 - u * u), height * u * (1.32 - 0.32 * u)]
}

function archShape(half: number, base: number, rise: number) {
  const s = new Shape()
  s.moveTo(half, 0)
  for (const side of [1, -1]) {
    for (let i = 0; i <= 18; i++) {
      const [x, y] = shoulder(half, rise, side === 1 ? i / 18 : 1 - i / 18)
      s.lineTo(side * x, base + y)
    }
  }
  s.lineTo(-half, 0)
  return s
}

export function archWall(parent: Group, mat: Material, width: number, height: number,
  half: number, base: number, rise: number) {
  const s = archShape(half, base, rise)
  s.lineTo(-width / 2, 0)
  s.lineTo(-width / 2, height)
  s.lineTo(width / 2, height)
  s.lineTo(width / 2, 0)
  s.closePath()
  const shape = new ShapeGeometry(s)
  // The shape has world-space coordinates, so the stones line up across the spandrel.
  tile(shape, 1 / 3.9, 1 / 3.9)
  const wall = mesh(parent, shape, mat)
  wall.material.side = DoubleSide
}

export function arch(parent: Group, mat: Material, half: number, base: number, rise: number,
  trim: number, depth: number, z: number, count = 10) {
  const frame = group(parent, 0, base, z)
  for (const side of [1, -1]) {
    const point = (u: number, r: number) => {
      const [x, y] = shoulder(half + r, rise + r, u)
      return [x * side, y]
    }
    for (let i = 0; i < count; i++) {
      const a = (i + 0.009) / count, b = (i + 0.991) / count
      const brick = plate(frame, mat, [point(a, 0), point(a, trim), point(b, trim), point(b, 0)],
        depth, Math.min(0.011, trim / 14))
      tile(brick.geometry, 0.55, 0.55)
    }
  }
}

export function pier(parent: Group, m: Materials, x: number, z: number, height: number, scale = 1) {
  const column = group(parent, x, 0, z)
  column.scale.set(scale, 1, scale)
  for (const [y, h, r1, r2] of [
    [0, 0.16, 0.82, 0.82], [0.16, 0.07, 0.82, 0.71], [0.23, 0.1, 0.71, 0.68],
    [0.33, 0.35, 0.64, 0.64], [0.68, 0.08, 0.7, 0.7], [0.76, 0.12, 0.69, 0.52],
    [0.88, 0.08, 0.55, 0.55], [0.96, height - 1.56, 0.48, 0.43],
    [height - 0.6, 0.1, 0.56, 0.56], [height - 0.50, 0.36, 0.51, 0.71],
    [height - 0.14, 0.06, 0.74, 0.75], [height - 0.08, 0.08, 0.8, 0.8],
  ]) {
    const c = cylinder(column, m.cut, [0, y + h / 2, 0], r1, r2, h, h > 1 ? 16 : 12)
    tile(c.geometry, 1.4, h * 0.6)
  }
  for (let i = 0; i < 8; i++) {
    const rib = group(column)
    rib.rotation.y = tau * i / 8
    const heightMid = (height + 0.32) / 2
    cylinder(rib, m.cut, [0, heightMid, 0.427], 0.122, 0.107, height - 1.48, 9)
    for (const y of [0.98, 1.05, height - 0.66, height - 0.59]) {
      cylinder(rib, i % 2 === 0 ? m.cut : m.iron, [0, y, 0.43], 0.14, 0.15, 0.058, 10)
    }
    for (const k of [-1, 1]) {
      link(rib, m.cut, [0, height - 0.53, 0.54], [k * 0.13, height - 0.13, 0.7], 0.03, 0.083, 6)
    }
    const scroll = hoop(rib, m.cut, [0, height - 0.24, 0.679], 0.085, 0.035, 10)
    scroll.rotation.x = -0.28
  }
}

export function lancet(parent: Group, m: Materials, glass: MeshBasicMaterial, w: number, base: number, rise: number) {
  const shape = new ShapeGeometry(archShape(w, base, rise))
  const uv = shape.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + uv.getX(i) / (w * 2), uv.getY(i) / (base + rise))
  mesh(parent, shape, glass, [0, 0, 0.055])
  arch(parent, m.cut, w, base, rise, 0.18, 0.24, 0.09, 7)
  arch(parent, m.iron, w - 0.039, base, rise, 0.055, 0.1, 0.103, 5)
  for (const side of [1, -1]) {
    const small = group(parent, side * w * 0.5, 0, 0.11)
    arch(small, m.iron, w * 0.5 - 0.04, base * 0.89, w * 0.72, 0.048, 0.065, 0, 5)
    cylinder(parent, m.cut, [side * (w + 0.1), base * 0.5, 0.12], 0.118, 0.118, base, 10)
  }
  const bar = base * 0.89
  box(parent, m.iron, [0, bar / 2, 0.111], [0.063, bar, 0.085])
  for (let i = 1; i < 6; i++) box(parent, m.iron, [0, bar * i / 5, 0.113], [w * 2, 0.026, 0.05])
  hoop(parent, m.iron, [0, base + rise * 0.45, 0.11], w * 0.29, 0.036)
  box(parent, m.cut, [0, -0.115, 0.115], [2 * w + 0.68, 0.23, 0.5], 0.04)
}
