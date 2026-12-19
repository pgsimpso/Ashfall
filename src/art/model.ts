import {
  BoxGeometry, BufferGeometry, CatmullRomCurve3, CylinderGeometry, ExtrudeGeometry,
  Float32BufferAttribute, Group, Matrix4, Mesh, Object3D, Shape, SphereGeometry,
  TorusGeometry, Vector3, type Material,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { lerp } from '../game/math.ts'

export type XYZ = [number, number, number]
export const tau = Math.PI * 2

export function group(parent: Object3D, x = 0, y = 0, z = 0) {
  const node = new Group()
  node.position.set(x, y, z)
  parent.add(node)
  return node
}

export function mesh(parent: Object3D, shape: BufferGeometry, surface: Material, xyz: XYZ = [0, 0, 0]) {
  const part = new Mesh(shape, surface)
  part.position.set(...xyz)
  part.castShadow = part.receiveShadow = true
  parent.add(part)
  return part
}

export function box(parent: Object3D, surface: Material, xyz: XYZ, size: XYZ, bevel = 0) {
  const geometry = bevel > 0 ? new RoundedBoxGeometry(...size, 1, bevel) : new BoxGeometry(...size)
  return mesh(parent, geometry, surface, xyz)
}

export function ball(parent: Object3D, surface: Material, xyz: XYZ, radius: XYZ, segments = 16) {
  const part = mesh(parent, new SphereGeometry(1, segments, Math.max(5, segments / 1.55)), surface, xyz)
  part.scale.set(...radius)
  return part
}

export function cylinder(parent: Object3D, surface: Material, xyz: XYZ, bottom: number,
  top: number, height: number, sides = 16) {
  return mesh(parent, new CylinderGeometry(top, bottom, height, sides), surface, xyz)
}

export function link(parent: Object3D, surface: Material, a: XYZ, b: XYZ,
  radius: number, endRadius = radius, sides = 10) {
  const start = new Vector3(...a), end = new Vector3(...b)
  const axis = end.clone().sub(start)
  const middle = end.lerp(start, 0.5)
  const part = cylinder(parent, surface, middle.toArray(), radius, endRadius, axis.length(), sides)
  part.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), axis.normalize())
  return part
}

export function hoop(parent: Object3D, surface: Material, xyz: XYZ, radius: number, thickness: number, sides = 24) {
  return mesh(parent, new TorusGeometry(radius, thickness, 6, sides), surface, xyz)
}

// Outline in the local XY plane, with a bevel on both sides.
export function plate(parent: Object3D, surface: Material, pts: number[][], thickness: number, bevel = 0.006) {
  const outline = new Shape()
  pts.forEach(([x, y], i) => (i ? outline.lineTo(x, y) : outline.moveTo(x, y)))
  outline.closePath()
  const geometry = new ExtrudeGeometry(outline, {
    depth: thickness, bevelEnabled: bevel > 0, bevelSegments: 2, bevelSize: bevel, bevelThickness: bevel,
  })
  geometry.translate(0, 0, -thickness * 0.5)
  return mesh(parent, geometry, surface)
}

/** Join rows of a parametric surface, duplicating the UV seam. */
export function grid(cols: number, rows: number, point: (u: number, v: number, p: Vector3) => void, closed = false) {
  const vertices: number[] = [], indices: number[] = [], uvs: number[] = []
  const p = new Vector3()
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const u = i / cols, v = j / rows
      point(u, v, p)
      vertices.push(p.x, p.y, p.z)
      uvs.push(u, v)
      if (i && j) {
        const k = j * (cols + 1) + i
        indices.push(k - cols - 2, k - cols - 1, k, k - cols - 2, k, k - 1)
      }
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  if (closed) {
    const n = geo.getAttribute('normal')
    for (let j = 0; j <= rows; j++) {
      const i = j * (cols + 1)
      p.fromBufferAttribute(n, i).add(new Vector3().fromBufferAttribute(n, i + cols)).normalize()
      n.setXYZ(i, p.x, p.y, p.z)
      n.setXYZ(i + cols, p.x, p.y, p.z)
    }
  }
  return geo
}

type Row = [height: number, width: number, depth: number, z?: number, x?: number]
type ShapePoint = (p: Vector3, angle: number, v: number) => void

// Elliptical cross-sections run from hem to collar. The callback sculpts folds and edges.
export function loft(parent: Object3D, surface: Material, profile: Row[], sides = 32, sculpt?: ShapePoint) {
  const geometry = grid(sides, profile.length - 1, (u, v, p) => {
    const [y, w, d, z = 0, x = 0] = profile[Math.round(v * (profile.length - 1))]
    const a = u * tau
    p.set(x + Math.sin(a) * w, y, z + Math.cos(a) * d)
    sculpt?.(p, a, v)
  }, true)
  return mesh(parent, geometry, surface)
}

type Node = [x: number, y: number, z: number, r: number]

/** A curved, tapered tube for claws, ridged horns, hoses and seams. */
export function sweep(parent: Object3D, surface: Material, nodes: Node[], sides = 9, rows = nodes.length * 2,
  relief?: (a: number, v: number) => number) {
  const path = new CatmullRomCurve3(nodes.map(([x, y, z]) => new Vector3(x, y, z)))
  const frame = path.computeFrenetFrames(rows, false)
  return mesh(parent, grid(sides, rows, (u, v, p) => {
    const j = Math.round(v * rows)
    const f = v * (nodes.length - 1), i = Math.min(Math.floor(f), nodes.length - 2)
    const a = tau * u
    const r = lerp(nodes[i][3], nodes[i + 1][3], f - i) * (relief?.(a, v) ?? 1)
    path.getPointAt(v, p)
    p.addScaledVector(frame.normals[j], Math.cos(a) * r)
    p.addScaledVector(frame.binormals[j], Math.sin(a) * r)
  }, true), surface)
}

// Collapse rigid pieces sharing a material. Animated joints are separate groups and
// are attached after batching, so moving a finger never rebuilds the whole model.
export function batch(root: Group) {
  root.updateWorldMatrix(true, true)
  const inverse = root.matrixWorld.clone().invert()
  const parts = new Map<Material, BufferGeometry[]>()
  root.traverse(node => {
    if (!(node instanceof Mesh)) return
    // mergeGeometries needs a consistent index format. Preserve shared vertices
    // on curved surfaces instead of expanding every triangle for every pass.
    const geo = new BufferGeometry().copy(node.geometry)
    if (!geo.index) geo.setIndex(Array.from({ length: geo.getAttribute('position').count }, (_, i) => i))
    geo.applyMatrix4(new Matrix4().multiplyMatrices(inverse, node.matrixWorld))
    if (!parts.has(node.material)) parts.set(node.material, [])
    parts.get(node.material)!.push(geo)
  })
  root.clear()
  for (const [surface, shapes] of parts) {
    const geo = shapes.length === 1 ? shapes[0] : mergeGeometries(shapes)
    const part = mesh(root, geo, surface)
    part.castShadow = !surface.transparent && surface.type !== 'MeshBasicMaterial'
    part.receiveShadow = part.castShadow
  }
  return root
}
