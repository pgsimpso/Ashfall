import { clamp, distance, type Point } from './math.ts'

export const areas = {
  street: 'Engine 7 · Floodline', steps: 'St. Jude Steps', quay: 'The Spillway',
  descent: 'Flood Control', intake: 'The Intake', bridge: 'Chainwalk',
  foundry: 'The Forebay', cistern: 'Cistern of Mercy', lift: 'Service Lift',
  gallery: 'West Cloister', porch: 'The Narthex', nave: 'St. Jude Parish',
}

export type Area = keyof typeof areas
export type GateState = { doors: boolean; sluice: boolean; lift: number; veil: boolean }
export type Place = Point & { y: number }
export const engine = { x: -5.15, y: -3, z: 27.6 }
export const bowl = { x: 25, y: -9, z: -42 }
export const hoist = { x: 0, z: -42 }
// Both pairs have a flared plinth projecting into the doorway approaches.
export const entryPier = { x: 3.38, z: .29, clearance: 1.04 }
export const veilPier = { x: 3.65, z: -8.19, clearance: 1.14 }

// Shared by the simulation and architecture. Rectangles meet at open edges.
// The walkable area is inset from railings by the investigator's body radius.
export const lanterns = [
  { x: -2.46, z: 32, y: -3, name: 'Engine 7', spawn: [0, 35, 0] },
  { x: 21, z: -9.5, y: -9, name: 'The Intake', spawn: [23.6, -8.1, 0] },
  { x: 4.2, z: -4.6, y: 0, name: 'The Narthex', spawn: [2.6, -4.4, 0] },
] as const

export const evidence = [
  {
    x: -2.43, z: 24.7, y: -3, name: 'Split coupling', reward: '+1 healing flask',
    text: 'Someone cut Engine 7’s line from the inside. The hose runs east, down the spillway stairs.',
  },
  {
    x: 46.7, z: -21.5, y: -9, name: 'Votive glass', reward: '+20% axe damage',
    text: 'A saint’s red halo, still hot under the water. The forebay crew tried to seal the fire below the nave.',
  },
  {
    x: -22, z: -32.6, y: 0, name: 'Bell wire', reward: '+35% lantern damage',
    text: 'Copper from a bell pull. Each toll carried fire down the wire to the pumps. The bell keeper started the blaze.',
  },
] as const

export const enemies = {
  road: { x: 20, z: 18.5, y: -3, yaw: -Math.PI / 2, kind: 'hound', name: 'Glassback Hound' },
  east: { x: 44, z: -16.5, y: -9, yaw: Math.PI, kind: 'watch', name: 'Sluice Watchman' },
  west: { x: -19.8, z: -18, y: 0, yaw: 0, kind: 'choir', name: 'Choir Watchman' },
  fiend: { x: 25, z: -44.4, y: -9, yaw: Math.PI, kind: 'fiend', name: 'Ash Fiend' },
  bell: { x: 0, z: -23, y: 0, yaw: Math.PI, kind: 'bell', name: 'The Bell Keeper' },
} as const
export type EnemyId = keyof typeof enemies
export const enemyIds = Object.keys(enemies) as EnemyId[]
export const roadPack = [
  enemies.road,
  { x: 22.7, y: -3, z: 21.8, yaw: 2.55 },
  { x: 23.4, y: -3, z: 15.65, yaw: -.74 },
] as const

// Departure times in seconds from the start of a circuit. Stagger the
// turns so the player can learn the gaps and the long tails clear each other.
export const patrolPeriod = 20
export const houndRounds = [
  [
    { ...roadPack[0], leave: .65 },
    { x: 17.9, z: 18.28, yaw: -1.29, leave: 4.9 },
    { x: 22.5, z: 18.56, yaw: 1.5, leave: 14.35 },
  ],
  [
    { ...roadPack[1], leave: 1.85 },
    { x: 24.35, z: 21.6, yaw: 2.18, leave: 5.4 },
    { x: 19.2, z: 21.9, yaw: -1.83, leave: 12.8 },
  ],
  [
    { ...roadPack[2], leave: 4 },
    { x: 19.6, z: 15.52, yaw: -1.87, leave: 9.6 },
    { x: 24.66, z: 15.37, yaw: .16, leave: 16.9 },
  ],
] as const

export function inside(p: Point, x1: number, x2: number, z1: number, z2: number) {
  return p.x >= x1 && p.x <= x2 && p.z >= z1 && p.z <= z2
}

// The walks stay on the open stone floors. A watchman who has chased the
// player onto a bridge or around a corner navigates back before resuming.
const forebay = (p: Point) => inside(p, 40, 49, -27, -4)
const cloister = (p: Point) => inside(p, -24, -15.8, -40, -1.54)
export const watchPeriod = 26
export const watchRounds = {
  watch: {
    floor: forebay, pace: 1.28,
    stops: [
      { ...enemies.east, leave: .75 },
      { x: 44.1, z: -12.4, yaw: -2.68, leave: 6.35 },
      { x: 45.7, z: -13.35, yaw: 1.53, leave: 13.65 },
      { x: 44, z: -19.5, yaw: -1.04, leave: 21.25 },
    ],
  },
  choir: {
    floor: cloister, pace: 1.36,
    stops: [
      { ...enemies.west, leave: .95 },
      { x: -20.4, z: -22.65, yaw: .12, leave: 6.95 },
      { x: -21.2, z: -20.1, yaw: -1.7, leave: 14.45 },
      { x: -19.85, z: -14.4, yaw: 2.65, leave: 21.15 },
    ],
  },
} as const

export function areaAt(p: Point, gates: GateState): Area | undefined {
  if (inside(p, -10, 11, 14, 40)) {
    if (inside(p, engine.x - 1.82, engine.x + 1.82, engine.z - 4.55, engine.z + 4.55)) return
    return 'street'
  }
  if (inside(p, -4.36, 4.36, 0.58, 14)) return 'steps'
  if (inside(p, 11, 30, 13, 24)) return 'quay'
  if (inside(p, 22.63, 27.37, -3, 13)) return 'descent'
  if (inside(p, 19, 31, -14, -3.35) || inside(p, 22.63, 27.37, -3.35, -3)) return 'intake'
  if (inside(p, 23.13, 26.87, -34, -14)) return 'bridge'
  if (inside(p, 31, 40, -9.67, -6.33) || forebay(p)
    || inside(p, 26.87, 40, -25.67, -22.33)) return 'foundry'
  if (distance(p, bowl) <= 9.74) return 'cistern'
  if (gates.sluice && inside(p, 2.3, 16, -43.77, -40.23)) return 'cistern'
  if (inside(p, -2.3, 2.3, -44.05, -39.95)) return 'lift'
  if (inside(p, -24, -2.3, -44, -40) || cloister(p)) return 'gallery'
  if (inside(p, -15.8, -6.3, -6.16, -2.84)) return 'porch'
  if (inside(p, -9.45, 9.45, -7.53, -0.58)) return 'porch'
  if (gates.doors && inside(p, -1.88, 1.88, -0.59, 0.59)) return 'porch'
  if (gates.veil && inside(p, -2.56, 2.56, -9.05, -7.52)) return 'nave'
  if (inside(p, -9.45, 9.45, -32.9, -9)) return 'nave'
}

export function elevation(area: Area, z: number, gates: GateState) {
  switch (area) {
    case 'steps': return -3 * clamp((z - 4) / 10)
    case 'quay':
    case 'street': return -3
    case 'descent': return -9 + 6 * clamp((z + 3) / 16)
    case 'bridge':
    case 'foundry':
    case 'cistern':
    case 'intake': return -9
    case 'lift': return gates.lift
    default: return 0
  }
}

export function floorAt(p: Point, gates: GateState) {
  const area = areaAt(p, gates)
  return area ? elevation(area, p.z, gates) : undefined
}

// The opened leaves project out over the steps from hinges at ±2.42 m.
function inOpenDoor(p: Point) {
  return p.z >= 0 && p.z < 2.9 && Math.abs(Math.abs(p.x) - 2.42) < 0.54
}

/** Shared clearance tests for bodies and pathfinding. */
export function walkable(p: Point, gates: GateState, height?: number) {
  const area = areaAt(p, gates)
  if (area === undefined) return false
  const y = elevation(area, p.z, gates)
  if (height !== undefined && Math.abs(height - y) > (area === 'lift' ? 0 : 0.09)) return false
  if (gates.doors && inOpenDoor(p)) return false
  if (y === 0) {
    const x = Math.abs(p.x)
    if (Math.hypot(x - entryPier.x, p.z - entryPier.z) < entryPier.clearance
      || Math.hypot(x - veilPier.x, p.z - veilPier.z) < veilPier.clearance) return false
  }
  return !lanterns.some(lamp => y === lamp.y && distance(p, lamp) < 0.71)
}

/** A pursuer standing outside the shortcut must yield to a swinging door. */
export function clearDoor(p: Point, gates: GateState) {
  if (!inOpenDoor(p)) return
  const side = Math.sign(p.x)
  const outer = { x: side * 2.97, z: p.z }
  p.x = Math.abs(p.x) > 2.42 && walkable(outer, gates) ? outer.x : side * 1.87
}

/** Slide along rails and walls. Only the lift can move between the two landings. */
export function constrain(p: Point, before: Point, gates: GateState) {
  const height = floorAt(before, gates)
  if (height === undefined) throw new Error('No floor beneath actor')
  // The west side of the cage faces a solid wall below the upper landing.
  if (gates.lift < 0 && before.x < 0 && areaAt(before, gates) === 'lift') p.x = Math.max(p.x, -1.76)
  const z = p.z
  p.z = before.z
  if (!walkable(p, gates, height)) p.x = before.x
  p.z = z
  if (!walkable(p, gates, height)) p.z = before.z
}

export function bellBoundary(p: Point) {
  p.x = clamp(p.x, -9.38, 9.38)
  p.z = clamp(p.z, -32.6, -9.34)
}
