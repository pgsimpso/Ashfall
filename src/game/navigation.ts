import { areaAt, elevation, walkable, type GateState } from './layout.ts'
import { distance, type Point } from './math.ts'

// Sample the same inset floor as constrain(). A 20 cm step rises at most
// 7.5 cm on the spillway. Crossing a lift edge requires an exact landing.
export function clearFraction(a: Point, b: Point, gates: GateState) {
  if (!walkable(a, gates)) return 0
  const n = Math.max(1, Math.ceil(distance(a, b) / .2))
  const p = { x: a.x, z: a.z }
  let area = areaAt(a, gates)!
  let height = elevation(area, a.z, gates)
  for (let i = 1; i <= n; i++) {
    p.x = i === n ? b.x : a.x + (b.x - a.x) * i / n
    p.z = i === n ? b.z : a.z + (b.z - a.z) * i / n
    if (!walkable(p, gates, height)) return (i - 1) / n
    const next = areaAt(p, gates)!
    const y = elevation(next, p.z, gates)
    if ((area === 'lift' || next === 'lift') && height !== y) return (i - 1) / n
    area = next
    height = y
  }
  return 1
}

export function visible(a: Point, b: Point, gates: GateState) {
  return clearFraction(a, b, gates) === 1
}

// A one-metre lattice covers the parish, with a border of empty cells.
// Validate every edge, even between adjacent cells on different landings.
const minX = -25, minZ = -53, width = 76, count = width * 96
const points = Array.from({ length: count }, (_, i) => ({
  x: minX + i % width + .5, z: minZ + Math.floor(i / width) + .5,
}))

function build(gates: GateState, state: number) {
  const edges = points.map((): number[] => [])
  for (let i = 0; i < count; i++) {
    if (!walkable(points[i], gates)) continue
    for (const j of [i - 1, i - width]) {
      if (!visible(points[i], points[j], gates)) continue
      edges[i].push(j)
      edges[j].push(i)
    }
  }
  return { state, edges, routes: new WeakMap<Point, Int16Array>() }
}

const maps = new WeakMap<GateState, ReturnType<typeof build>>()

function anchor(p: Point, gates: GateState) {
  const center = Math.floor(p.x) - minX + (Math.floor(p.z) - minZ) * width
  if (visible(p, points[center], gates)) return center
  let best = -1, length = Infinity
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      const next = center + i + j * width
      const d = distance(p, points[next])
      if (d < length && visible(p, points[next], gates)) {
        best = next
        length = d
      }
    }
  }
  return best
}

// Search backward so everyone chasing the same moving target shares a
// route field. Rebuild only when the target changes cells or a gate moves.
function routesTo(goal: number, edges: number[][]) {
  const route = new Int16Array(count).fill(-1)
  route[goal] = goal
  const queue = [goal]
  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i]
    for (const next of edges[cell]) {
      if (route[next] !== -1) continue
      route[next] = cell
      queue.push(next)
    }
  }
  return route
}

export function nextStep(foe: Point, target: Point, gates: GateState): Point | null {
  if (visible(foe, target, gates)) return target
  if (!walkable(foe, gates) || !walkable(target, gates)) return null
  const state = (gates.doors ? 1 : 0) + (gates.sluice ? 2 : 0) + (gates.veil ? 4 : 0) +
    (gates.lift === 0 ? 8 : gates.lift === -9 ? 16 : 0)
  let map = maps.get(gates)
  if (map?.state !== state) {
    map = build(gates, state)
    maps.set(gates, map)
  }
  const goal = anchor(target, gates)
  let cell = anchor(foe, gates)
  if (goal < 0 || cell < 0) return null
  let route = map.routes.get(target)
  if (route?.[goal] !== goal) {
    route = routesTo(goal, map.edges)
    map.routes.set(target, route)
  }
  if (route[cell] < 0) return null
  // Look ahead across the lattice to round corners without cutting them.
  for (let i = 0; i < 5 && cell !== goal; i++) {
    const next = route[cell]
    if (!visible(foe, points[next], gates)) break
    cell = next
  }
  return points[cell]
}
