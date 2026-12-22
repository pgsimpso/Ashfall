import {
  addBroadphaseLayer,
  addObjectLayer,
  box,
  capsule,
  createWorld,
  createWorldSettings,
  enableCollision,
  MotionType,
  registerAll,
  rigidBody,
  type RigidBody,
  type World,
} from 'crashcat'
import type { Box3 } from 'three'
import type { GateState } from '../game/layout.ts'
import { descent, steps, type Flight } from '../game/stairs.ts'
import { gateBoxes, staticBoxes } from './sightline.ts'

let registered = false
function ensureRegistered() {
  if (!registered) {
    registerAll()
    registered = true
  }
}

export const GROUP_STATIC = 1 << 0
export const GROUP_PLAYER = 1 << 1
export const ragdollGroupBit = (slotIndex: number) => 1 << (2 + (slotIndex % 20))

export interface RagdollPhysicsWorld {
  world: World
  isParish: boolean
  layerStatic: number
  layerPlayer: number
  layerRagdoll: number
  playerBodyId: number
  liftBodyId: number | null
  gateBodyIds: { doors: number; sluice: number; veil: number } | null
  syncWorld(gates: GateState | undefined, heroX: number, heroY: number, heroZ: number, dt: number): void
  waterSurfaceAt(x: number, z: number): number | null
  stairSurfaceAt(x: number, z: number): number | null
}

function addStaticBox(
  world: World,
  layerStatic: number,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  minZ: number,
  maxZ: number,
  friction = 0.72,
  restitution = 0.05,
): RigidBody {
  const hx = Math.max(0.02, (maxX - minX) * 0.5)
  const hy = Math.max(0.02, (maxY - minY) * 0.5)
  const hz = Math.max(0.02, (maxZ - minZ) * 0.5)
  return rigidBody.create(world, {
    shape: box.create({ halfExtents: [hx, hy, hz] }),
    objectLayer: layerStatic,
    motionType: MotionType.STATIC,
    position: [(minX + maxX) * 0.5, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5],
    friction,
    restitution,
    collisionGroups: GROUP_STATIC,
    collisionMask: 0xffffffff,
  })
}

function addBox3(world: World, layerStatic: number, b: Box3, friction = 0.7): RigidBody {
  return addStaticBox(world, layerStatic, b.min.x, b.max.x, b.min.y, b.max.y, b.min.z, b.max.z, friction)
}

function addFlightColliders(world: World, layerStatic: number, f: Flight) {
  const hw = f.width * 0.5
  const slabThick = 0.65
  // Every stair tread becomes an exact stepped rigid block with low-moderate friction so corpses tumble downhill!
  for (let i = 0; i < f.count; i++) {
    const topY = f.tread(i)
    const zMin = f.z1 + i * f.run - 0.015
    const zMax = f.z1 + (i + 1) * f.run + 0.015
    addStaticBox(world, layerStatic, f.x - hw, f.x + hw, topY - slabThick, topY, zMin, zMax, 0.36, 0.06)
  }
  // Low stair cheeks / rail bases along both edges of the stairs so bodies funnel down the chute.
  const yLo = Math.min(f.y1, f.y2) - 0.5
  const yHi = Math.max(f.y1, f.y2) + 1.05
  addStaticBox(world, layerStatic, f.x - hw - 0.28, f.x - hw + 0.04, yLo, yHi, f.z1 - 0.1, f.z2 + 0.1, 0.42)
  addStaticBox(world, layerStatic, f.x + hw - 0.04, f.x + hw + 0.28, yLo, yHi, f.z1 - 0.1, f.z2 + 0.1, 0.42)
}

export function createRagdollWorld(isParish: boolean): RagdollPhysicsWorld {
  ensureRegistered()
  const settings = createWorldSettings()
  settings.gravity = [0, -11.4, 0] // Slightly weighty Havok-style Souls gravity

  const bpStatic = addBroadphaseLayer(settings)
  const bpMoving = addBroadphaseLayer(settings)

  const layerStatic = addObjectLayer(settings, bpStatic)
  const layerPlayer = addObjectLayer(settings, bpMoving)
  const layerRagdoll = addObjectLayer(settings, bpMoving)

  enableCollision(settings, layerRagdoll, layerStatic)
  enableCollision(settings, layerRagdoll, layerPlayer)
  enableCollision(settings, layerRagdoll, layerRagdoll)

  const world = createWorld(settings)

  // Kinematic hero capsule for Dark Souls 1 "Corpse Bowling" (walking/rolling nudges & wakes corpses).
  const playerBody = rigidBody.create(world, {
    shape: capsule.create({ halfHeightOfCylinder: 0.55, radius: 0.38 }),
    objectLayer: layerPlayer,
    motionType: MotionType.KINEMATIC,
    position: [0, 1.0, 0],
    friction: 0.35,
    restitution: 0.08,
    collisionGroups: GROUP_PLAYER,
    collisionMask: ~GROUP_STATIC,
  })

  let liftBodyId: number | null = null
  let gateBodyIds: { doors: number; sluice: number; veil: number } | null = null

  if (isParish) {
    // 1. Seed directly from sightline.ts static world colliders W (clamping sub-floor slabs flush to y=0 so corpses never hover above North Gallery)
    for (const b of staticBoxes) {
      const maxY = b.min.y < -5 && b.max.y > 0.005 && b.max.y < 0.35 ? 0 : b.max.y
      addStaticBox(world, layerStatic, b.min.x, b.max.x, b.min.y, maxY, b.min.z, b.max.z, 0.58)
    }

    // 2. Dynamic gates (doors, sluice, veil) — toggled cleanly via collisionMask
    const doorsBody = addBox3(world, layerStatic, gateBoxes.doors, 0.65)
    const sluiceBody = addBox3(world, layerStatic, gateBoxes.sluice, 0.65)
    const veilBody = addBox3(world, layerStatic, gateBoxes.veil, 0.65)
    gateBodyIds = { doors: doorsBody.id, sluice: sluiceBody.id, veil: veilBody.id }

    // 3. Walkable floor decks (1.0m thick solid slabs at unshifted true world elevation Y)
    // Street & Quay (y = -3) — leave the Descent Stairwell mouth (x: 22.1..27.9, z < 13.0) open so no lip protrudes above top treads!
    addStaticBox(world, layerStatic, -10.8, 11.2, -4.0, -3.0, 13.4, 40.7, 0.68)
    addStaticBox(world, layerStatic, 10.6, 30.7, -4.0, -3.0, 13.0, 24.7, 0.68)
    addStaticBox(world, layerStatic, 10.6, 22.1, -4.0, -3.0, 12.2, 13.0, 0.68)
    addStaticBox(world, layerStatic, 27.9, 30.7, -4.0, -3.0, 12.2, 13.0, 0.68)
    // Basilica upper terrace, porch, nave (y = 0)
    addStaticBox(world, layerStatic, -10.8, 10.8, -1.0, 0.0, 0.0, 4.15, 0.68)
    addStaticBox(world, layerStatic, -15.4, 15.4, -1.0, 0.0, -37.2, 0.3, 0.68)
    // West Cloister, side entry, North Gallery (y = 0)
    addStaticBox(world, layerStatic, -24.7, -14.8, -1.0, 0.0, -45.1, -0.9, 0.68)
    addStaticBox(world, layerStatic, -15.9, -2.25, -1.0, 0.0, -45.1, -39.0, 0.68)
    // Sluice roof bridge (y = 0, east of lift shaft)
    addStaticBox(world, layerStatic, 2.3, 15.2, -1.0, 0.0, -45.9, -38.1, 0.68)

    // Cistern decks (y = -9) — leave water channels open so knocked foes can plunge into the cistern basin!
    addStaticBox(world, layerStatic, 18.7, 31.3, -10.0, -9.0, -14.2, -2.9, 0.66) // Intake
    addStaticBox(world, layerStatic, 22.9, 27.1, -10.0, -9.0, -34.2, -13.9, 0.66) // Chainwalk
    addStaticBox(world, layerStatic, 30.8, 40.2, -10.0, -9.0, -9.8, -6.2, 0.66) // Forebay N bridge
    addStaticBox(world, layerStatic, 39.8, 49.4, -10.0, -9.0, -27.3, -3.8, 0.66) // Forebay deck
    addStaticBox(world, layerStatic, 26.7, 40.2, -10.0, -9.0, -25.8, -22.2, 0.66) // Forebay S bridge
    // Cistern bowl (circular deck radius ~9.74m around (25, -42) built as cross-overlapping slabs)
    addStaticBox(world, layerStatic, 15.4, 34.6, -10.0, -9.0, -49.5, -34.5, 0.66)
    addStaticBox(world, layerStatic, 17.5, 32.5, -10.0, -9.0, -51.6, -32.4, 0.66)
    // Sluice lower bridge (y = -9)
    addStaticBox(world, layerStatic, 2.25, 16.2, -10.0, -9.0, -43.9, -40.1, 0.66)

    // Deep basin slate floor (y = -14.13) & outer floodwater bed (y = -4.6, cut around the Descent Stairwell chute so it never blocks tumbling bodies!)
    addStaticBox(world, layerStatic, -30, 62, -15.3, -14.13, -64, 5, 0.85)
    addStaticBox(world, layerStatic, -45, 21.6, -5.8, -4.6, 5, 55, 0.85)
    addStaticBox(world, layerStatic, 28.4, 50, -5.8, -4.6, 5, 55, 0.85)
    addStaticBox(world, layerStatic, 21.6, 28.4, -5.8, -4.6, 13.4, 55, 0.85)

    // 4. Stepped staircases (Front Steps & 45-riser Descent Stairwell)
    addFlightColliders(world, layerStatic, steps)
    addFlightColliders(world, layerStatic, descent)

    // 5. Missing Cistern / Lift Shaft solid walls & upper terrace / gallery fences (from research Section 5B)
    addStaticBox(world, layerStatic, 56.5, 57.5, -15.0, 6.0, -58.0, -2.0) // Cistern East Wall
    addStaticBox(world, layerStatic, 14.3, 15.1, -15.0, 2.0, -37.9, -2.29) // Cistern West Wall south of sluice
    addStaticBox(world, layerStatic, -3.2, -2.5, -16.0, -0.09, -46.01, -37.99) // Lift Shaft West Wall
    // Upper terrace fences (z = 3.86)
    addStaticBox(world, layerStatic, -10.42, -4.94, 0.0, 1.35, 3.74, 3.98)
    addStaticBox(world, layerStatic, 4.94, 10.42, 0.0, 1.35, 3.74, 3.98)
    // Sluice roof fences & North Gallery inner rail
    addStaticBox(world, layerStatic, -2.27, 14.38, 0.0, 1.2, -46.0, -45.78)
    addStaticBox(world, layerStatic, -2.27, 14.38, 0.0, 1.2, -38.22, -38.0)
    addStaticBox(world, layerStatic, -15.15, -2.27, 0.0, 1.05, -39.3, -39.06)

    // Low curbs along open Cistern rails (0.28m tall — keeps sliding corpses on catwalk unless launched!)
    addStaticBox(world, layerStatic, 22.7, 23.0, -9.0, -8.72, -34.0, -14.0)
    addStaticBox(world, layerStatic, 27.0, 27.3, -9.0, -8.72, -34.0, -14.0)
    addStaticBox(world, layerStatic, 49.1, 49.4, -9.0, -8.72, -27.2, -3.9)

    // 6. Moving Lift Platform (kinematic)
    const liftBody = rigidBody.create(world, {
      shape: box.create({ halfExtents: [2.32, 0.45, 2.08] }),
      objectLayer: layerStatic,
      motionType: MotionType.KINEMATIC,
      position: [0, -9.45, -42],
      friction: 0.72,
      restitution: 0.04,
      collisionGroups: GROUP_STATIC,
      collisionMask: 0xffffffff,
    })
    liftBodyId = liftBody.id
  } else {
    // Duel Mode Chapel (?duel): flat stone floor y = 0, outer walls x = ±14.54, z = ±17.71 + side pew rows
    addStaticBox(world, layerStatic, -16, 16, -1.0, 0.0, -19, 19, 0.68)
    addStaticBox(world, layerStatic, -15.4, -14.2, 0, 14, -18.5, 18.5)
    addStaticBox(world, layerStatic, 14.2, 15.4, 0, 14, -18.5, 18.5)
    addStaticBox(world, layerStatic, -15.4, 15.4, 0, 14, -18.5, -17.3)
    addStaticBox(world, layerStatic, -15.4, 15.4, 0, 14, 17.3, 18.5)
    // Side cathedral pew banks outside combat zone (|x| > 8.6)
    addStaticBox(world, layerStatic, -13.2, -8.6, 0, 1.05, -11.0, 11.0, 0.65)
    addStaticBox(world, layerStatic, 8.6, 13.2, 0, 1.05, -11.0, 11.0, 0.65)
  }

  let prevHeroX = 0
  let prevHeroY = 0
  let prevHeroZ = 0
  let hasPrevHero = false

  return {
    world,
    isParish,
    layerStatic,
    layerPlayer,
    layerRagdoll,
    playerBodyId: playerBody.id,
    liftBodyId,
    gateBodyIds,
    syncWorld(gates, heroX, heroY, heroZ, dt) {
      // Update dynamic gates
      if (gateBodyIds && gates) {
        const setGate = (id: number, open: boolean) => {
          const b = rigidBody.get(world, id)
          if (b) b.collisionMask = open ? 0 : 0xffffffff
        }
        setGate(gateBodyIds.doors, gates.doors)
        setGate(gateBodyIds.sluice, gates.sluice)
        setGate(gateBodyIds.veil, gates.veil)
      }
      if (liftBodyId !== null && gates) {
        const lift = rigidBody.get(world, liftBodyId)
        if (lift) {
          rigidBody.moveKinematic(lift, [0, gates.lift - 0.45, -42], [0, 0, 0, 1], Math.max(1 / 120, dt))
        }
      }
      // Move kinematic hero capsule smoothly so rolling/running kicks corpses (Corpse Bowling!)
      const pb = rigidBody.get(world, playerBody.id)
      if (pb) {
        const ty = heroY + 0.92
        const dist = hasPrevHero ? Math.hypot(heroX - prevHeroX, ty - prevHeroY, heroZ - prevHeroZ) : 99
        if (!hasPrevHero || dist > 2.5 || dt <= 0) {
          rigidBody.setPosition(world, pb, [heroX, ty, heroZ], false)
        } else {
          rigidBody.moveKinematic(pb, [heroX, ty, heroZ], [0, 0, 0, 1], Math.max(1 / 120, dt))
        }
        prevHeroX = heroX
        prevHeroY = ty
        prevHeroZ = heroZ
        hasPrevHero = true
      }
    },
    waterSurfaceAt(x: number, z: number): number | null {
      if (!isParish) return null
      // Cistern water surface sits at y = -12.65
      if (x > 14 && x < 57 && z < -2 && z > -58) return -12.65
      // Dry enclosed Descent Stairwell descending from Quay (y=-3) to Intake (y=-9)
      if (x > 21.6 && x < 28.4 && z > -3.5 && z < 13.2) return null
      // Exterior floodwater sits at y = -3.18 outside elevated street/quay/basilica
      if (z > 12 || x < -14 || x > 14) return -3.18
      return null
    },
    stairSurfaceAt(x: number, z: number): number | null {
      if (!isParish) return null
      if (Math.abs(x - steps.x) <= steps.width * 0.5 && z >= steps.z1 && z <= steps.z2) return steps.height(z)
      if (Math.abs(x - descent.x) <= descent.width * 0.5 && z >= descent.z1 && z <= descent.z2) return descent.height(z)
      return null
    },
  }
}
