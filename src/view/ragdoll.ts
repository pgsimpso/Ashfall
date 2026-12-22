import {
  capsule,
  ConstraintSpace,
  hingeConstraint,
  MotionType,
  rigidBody,
  swingTwistConstraint,
  updateWorld,
  type BodyId,
  type HingeConstraint,
  type SwingTwistConstraint,
} from 'crashcat'
import { Euler, Matrix4, Quaternion, Vector3, type Group, type Object3D } from 'three'
import type { Rig } from '../art/rig.ts'
import type { Duel, Foe } from '../game/duel.ts'
import { clamp, lerp, ramp } from '../game/math.ts'
import type { GateState } from '../game/layout.ts'
import { createRagdollWorld, ragdollGroupBit, type RagdollPhysicsWorld } from './ragdollWorld.ts'

export type RagdollModel = Rig & {
  weapon: { tip: Group; socket?: Group; swing?: (target: Vector3) => void }
  jaw?: Group
  tail?: { bones: Object3D[] }
  hem?: Group
  tabs?: Group[]
  heat?: (value: number) => void
  furnace?: { intensity: number }
  blaze?: Object3D
  animate?: (t: number, p: number, q: number, life: number) => void
}

type PartName =
  | 'pelvis'
  | 'chest'
  | 'head'
  | 'lUpper'
  | 'lLower'
  | 'rUpper'
  | 'rLower'
  | 'lThigh'
  | 'lShin'
  | 'rThigh'
  | 'rShin'

interface PartDef {
  name: PartName
  parent: PartName | null
  node: Group
  localCenter: Vector3
  localRot: Quaternion
  localRotInv: Quaternion
  radius: number
  halfHeight: number
  mass: number
  joint: 'none' | 'swingTwist' | 'hinge'
  swingNormal?: number
  swingPlane?: number
  twistMin?: number
  twistMax?: number
  hingeAxisLocal?: Vector3
  hingeNormalLocal?: Vector3
  hingeMin?: number
  hingeMax?: number
  frictionTorque?: number
}

interface PoseSnap {
  pos: Map<PartName, Vector3>
  quat: Map<PartName, Quaternion>
  time: number
}

interface SavedLocal {
  node: Group
  pos: Vector3
  quat: Quaternion
  scale: Vector3
}

interface ActiveRagdoll {
  foe: Foe
  slotKey: string
  slotIndex: number
  model: RagdollModel
  kind: Foe['kind']
  spawnElevation: number
  parts: PartDef[]
  bodyIds: Map<PartName, BodyId>
  constraints: (SwingTwistConstraint | HingeConstraint)[]
  savedLocals: SavedLocal[]
  savedRootRot: Euler
  age: number
  sleepingFar: boolean
  tailPhase: number
  savedCenserPos?: Vector3
}

const Q_ID = new Quaternion()
const Q_HORIZ_Z = new Quaternion().setFromEuler(new Euler(-Math.PI / 2, 0, 0))
const V_TMP1 = new Vector3()
const V_TMP2 = new Vector3()
const V_TMP3 = new Vector3()
const V_TMP4 = new Vector3()
const Q_TMP1 = new Quaternion()
const Q_TMP2 = new Quaternion()
const Q_TMP3 = new Quaternion()
const M_TMP = new Matrix4()
const S_TMP = new Vector3()

function limbLength(_parent: Group, child: Group, fallback: number): number {
  const len = Math.abs(child.position.y)
  return len > 0.05 ? len : fallback
}

function buildPartDefs(model: RagdollModel, kind: Foe['kind']): PartDef[] {
  const isHound = kind === 'hound'
  const isFiend = kind === 'fiend'
  const isBell = kind === 'bell'
  const scale = isBell ? 1.85 : isFiend ? 1.32 : isHound ? 1.0 : 1.0

  const la0 = limbLength(model.left.upper, model.left.lower, 0.36 * scale)
  const la1 = limbLength(model.left.lower, model.left.end, 0.37 * scale)
  const ra0 = limbLength(model.right.upper, model.right.lower, 0.36 * scale)
  const ra1 = limbLength(model.right.lower, model.right.end, 0.37 * scale)
  const ll0 = limbLength(model.legs[0].upper, model.legs[0].lower, 0.46 * scale)
  const ll1 = limbLength(model.legs[0].lower, model.legs[0].end, 0.46 * scale)
  const rl0 = limbLength(model.legs[1].upper, model.legs[1].lower, 0.46 * scale)
  const rl1 = limbLength(model.legs[1].lower, model.legs[1].end, 0.46 * scale)

  const make = (
    name: PartName,
    parent: PartName | null,
    node: Group,
    localCenter: Vector3,
    localRot: Quaternion,
    radius: number,
    length: number,
    mass: number,
    joint: PartDef['joint'],
    extra: Partial<PartDef> = {},
  ): PartDef => ({
    name,
    parent,
    node,
    localCenter,
    localRot: localRot.clone(),
    localRotInv: localRot.clone().invert(),
    radius,
    halfHeight: Math.max(0.025, length * 0.5 - radius * 0.85),
    mass,
    joint,
    ...extra,
  })

  if (isHound) {
    // Quadruped Glassback Hound: horizontal torso & muzzle along -Z, 4 articulated legs
    const rLeg = 0.085
    return [
      make('pelvis', null, model.pelvis, new Vector3(0, 0.03, 0.02), Q_HORIZ_Z, 0.16, 0.36, 18, 'none'),
      make('chest', 'pelvis', model.chest, new Vector3(0, 0.08, -0.62), Q_HORIZ_Z, 0.21, 0.86, 26, 'swingTwist', {
        swingNormal: 0.55,
        swingPlane: 0.65,
        twistMin: -0.45,
        twistMax: 0.45,
        frictionTorque: 4.5,
      }),
      make('head', 'chest', model.head, new Vector3(0, 0.0, -0.30), Q_HORIZ_Z, 0.14, 0.48, 8, 'swingTwist', {
        swingNormal: 0.72,
        swingPlane: 0.72,
        twistMin: -0.55,
        twistMax: 0.55,
        frictionTorque: 2.2,
      }),
      // Forelegs (model.left / model.right)
      make('lUpper', 'chest', model.left.upper, new Vector3(0, -la0 * 0.5, 0), Q_ID, rLeg, la0, 6.5, 'swingTwist', {
        swingNormal: 1.05,
        swingPlane: 0.85,
        twistMin: -0.4,
        twistMax: 0.4,
        frictionTorque: 1.8,
      }),
      make('lLower', 'lUpper', model.left.lower, new Vector3(0, -la1 * 0.5, 0), Q_ID, rLeg * 0.82, la1, 4.5, 'hinge', {
        hingeAxisLocal: new Vector3(1, 0, 0),
        hingeNormalLocal: new Vector3(0, -1, 0),
        hingeMin: -0.25,
        hingeMax: 2.05,
        frictionTorque: 1.1,
      }),
      make('rUpper', 'chest', model.right.upper, new Vector3(0, -ra0 * 0.5, 0), Q_ID, rLeg, ra0, 6.5, 'swingTwist', {
        swingNormal: 1.05,
        swingPlane: 0.85,
        twistMin: -0.4,
        twistMax: 0.4,
        frictionTorque: 1.8,
      }),
      make('rLower', 'rUpper', model.right.lower, new Vector3(0, -ra1 * 0.5, 0), Q_ID, rLeg * 0.82, ra1, 4.5, 'hinge', {
        hingeAxisLocal: new Vector3(1, 0, 0),
        hingeNormalLocal: new Vector3(0, -1, 0),
        hingeMin: -0.25,
        hingeMax: 2.05,
        frictionTorque: 1.1,
      }),
      // Hindlegs (model.legs[0] / model.legs[1])
      make('lThigh', 'pelvis', model.legs[0].upper, new Vector3(0, -ll0 * 0.5, 0), Q_ID, rLeg * 1.05, ll0, 7.5, 'swingTwist', {
        swingNormal: 1.05,
        swingPlane: 0.78,
        twistMin: -0.35,
        twistMax: 0.35,
        frictionTorque: 2.0,
      }),
      make('lShin', 'lThigh', model.legs[0].lower, new Vector3(0, -ll1 * 0.5, 0), Q_ID, rLeg * 0.82, ll1, 4.8, 'hinge', {
        hingeAxisLocal: new Vector3(1, 0, 0),
        hingeNormalLocal: new Vector3(0, -1, 0),
        hingeMin: -2.05,
        hingeMax: 0.25,
        frictionTorque: 1.2,
      }),
      make('rThigh', 'pelvis', model.legs[1].upper, new Vector3(0, -rl0 * 0.5, 0), Q_ID, rLeg * 1.05, rl0, 7.5, 'swingTwist', {
        swingNormal: 1.05,
        swingPlane: 0.78,
        twistMin: -0.35,
        twistMax: 0.35,
        frictionTorque: 2.0,
      }),
      make('rShin', 'rThigh', model.legs[1].lower, new Vector3(0, -rl1 * 0.5, 0), Q_ID, rLeg * 0.82, rl1, 4.8, 'hinge', {
        hingeAxisLocal: new Vector3(1, 0, 0),
        hingeNormalLocal: new Vector3(0, -1, 0),
        hingeMin: -2.05,
        hingeMax: 0.25,
        frictionTorque: 1.2,
      }),
    ]
  }

  // Humanoid biped (Watchman / Choir Watchman, Ash Fiend, Bell Keeper)
  const headY = Math.max(0.55, model.head.position.y)
  const chestH = headY * 0.88
  const headRad = isBell ? 0.42 : isFiend ? 0.19 : 0.14
  const headCenterY = isBell ? 0.42 : isFiend ? 0.17 : 0.14
  const torsoR = isBell ? 0.36 : isFiend ? 0.25 : 0.17
  const pelvisR = isBell ? 0.30 : isFiend ? 0.22 : 0.15
  const armR = isBell ? 0.13 : isFiend ? 0.11 : 0.078
  const legR = isBell ? 0.16 : isFiend ? 0.13 : 0.092
  const mScale = isBell ? 2.6 : isFiend ? 1.65 : 1.0

  return [
    make('pelvis', null, model.pelvis, new Vector3(0, 0.04 * scale, 0), Q_ID, pelvisR, 0.24 * scale, 22 * mScale, 'none'),
    make('chest', 'pelvis', model.chest, new Vector3(0, headY * 0.52, model.head.position.z * 0.25), Q_ID, torsoR, chestH, 28 * mScale, 'swingTwist', {
      swingNormal: 0.62,
      swingPlane: 0.55,
      twistMin: -0.48,
      twistMax: 0.48,
      frictionTorque: 6.5 * mScale,
    }),
    make('head', 'chest', model.head, new Vector3(0, headCenterY, 0), Q_ID, headRad, headRad * 2.1, 9 * mScale, 'swingTwist', {
      swingNormal: 0.65,
      swingPlane: 0.65,
      twistMin: -0.65,
      twistMax: 0.65,
      frictionTorque: 2.8 * mScale,
    }),
    make('lUpper', 'chest', model.left.upper, new Vector3(0, -la0 * 0.5, 0), Q_ID, armR, la0, 6 * mScale, 'swingTwist', {
      swingNormal: 1.25,
      swingPlane: 1.05,
      twistMin: -0.75,
      twistMax: 0.75,
      frictionTorque: 2.2 * mScale,
    }),
    make('lLower', 'lUpper', model.left.lower, new Vector3(0, -la1 * 0.5, 0), Q_ID, armR * 0.85, la1, 4.5 * mScale, 'hinge', {
      hingeAxisLocal: new Vector3(1, 0, 0),
      hingeNormalLocal: new Vector3(0, -1, 0),
      hingeMin: -0.1,
      hingeMax: 2.25,
      frictionTorque: 1.3 * mScale,
    }),
    make('rUpper', 'chest', model.right.upper, new Vector3(0, -ra0 * 0.5, 0), Q_ID, armR, ra0, 6.5 * mScale, 'swingTwist', {
      swingNormal: 1.25,
      swingPlane: 1.05,
      twistMin: -0.75,
      twistMax: 0.75,
      frictionTorque: 2.4 * mScale,
    }),
    make('rLower', 'rUpper', model.right.lower, new Vector3(0, -ra1 * 0.5, 0), Q_ID, armR * 0.85, ra1, 5.2 * mScale, 'hinge', {
      hingeAxisLocal: new Vector3(1, 0, 0),
      hingeNormalLocal: new Vector3(0, -1, 0),
      hingeMin: -0.1,
      hingeMax: 2.25,
      frictionTorque: 1.5 * mScale,
    }),
    make('lThigh', 'pelvis', model.legs[0].upper, new Vector3(0, -ll0 * 0.5, 0), Q_ID, legR, ll0, 10 * mScale, 'swingTwist', {
      swingNormal: 1.05,
      swingPlane: 0.78,
      twistMin: -0.45,
      twistMax: 0.45,
      frictionTorque: 3.2 * mScale,
    }),
    make('lShin', 'lThigh', model.legs[0].lower, new Vector3(0, -ll1 * 0.5, 0), Q_ID, legR * 0.85, ll1, 6.5 * mScale, 'hinge', {
      hingeAxisLocal: new Vector3(1, 0, 0),
      hingeNormalLocal: new Vector3(0, -1, 0),
      hingeMin: -2.25,
      hingeMax: 0.1,
      frictionTorque: 1.8 * mScale,
    }),
    make('rThigh', 'pelvis', model.legs[1].upper, new Vector3(0, -rl0 * 0.5, 0), Q_ID, legR, rl0, 10 * mScale, 'swingTwist', {
      swingNormal: 1.05,
      swingPlane: 0.78,
      twistMin: -0.45,
      twistMax: 0.45,
      frictionTorque: 3.2 * mScale,
    }),
    make('rShin', 'rThigh', model.legs[1].lower, new Vector3(0, -rl1 * 0.5, 0), Q_ID, legR * 0.85, rl1, 6.5 * mScale, 'hinge', {
      hingeAxisLocal: new Vector3(1, 0, 0),
      hingeNormalLocal: new Vector3(0, -1, 0),
      hingeMin: -2.25,
      hingeMax: 0.1,
      frictionTorque: 1.8 * mScale,
    }),
  ]
}

function impulseForAction(action: string | undefined): { speed: number; lift: number; bone: PartName } {
  switch (action) {
    case 'heavy':
      return { speed: 7.4, lift: 2.4, bone: 'chest' }
    case 'cleave':
      return { speed: 6.8, lift: 2.1, bone: 'chest' }
    case 'burst':
      return { speed: 8.6, lift: 2.8, bone: 'chest' }
    case 'backstab':
      return { speed: 5.8, lift: 1.4, bone: 'pelvis' }
    case 'return':
      return { speed: 5.1, lift: 1.5, bone: 'chest' }
    default:
      return { speed: 4.6, lift: 1.35, bone: 'chest' }
  }
}

export class RagdollSystem {
  readonly physics: RagdollPhysicsWorld
  private active = new Map<string, ActiveRagdoll>()
  private snapshots = new Map<string, PoseSnap>()
  private lastKill = new Map<Foe, { dirX: number; dirZ: number; action: string }>()
  private accumulator = 0
  private lastResets = -1
  private lastDuel: Duel | null = null
  private slotCounter = 0

  constructor(isParish: boolean) {
    this.physics = createRagdollWorld(isParish)
  }

  get activeCount(): number {
    return this.active.size
  }

  has(slotKey: string): boolean {
    return this.active.has(slotKey)
  }

  /** Record killblow impulse direction & action from duel events before they are cleared. */
  observeEvents(d: Duel) {
    if (this.lastDuel !== d || this.lastResets !== d.worldResets) {
      this.clearAll()
      this.lastDuel = d
      this.lastResets = d.worldResets
    }
    const h = d.hero
    for (const ev of d.events) {
      if (ev.kind === 'strike' && ev.foe) {
        const dx = ev.foe.x - h.x
        const dz = ev.foe.z - h.z
        const len = Math.hypot(dx, dz) || 1
        this.lastKill.set(ev.foe, { dirX: dx / len, dirZ: dz / len, action: ev.action })
      } else if (ev.kind === 'extract' && ev.foe) {
        const dx = ev.foe.x - h.x
        const dz = ev.foe.z - h.z
        const len = Math.hypot(dx, dz) || 1
        this.lastKill.set(ev.foe, { dirX: dx / len, dirZ: dz / len, action: 'backstab' })
      }
    }
  }

  /** Capture living world-space bone poses (in unshifted world Y) so ragdoll launch inherits real momentum. */
  recordLivingPose(slotKey: string, model: RagdollModel, kind: Foe['kind'], trueElevation: number, now: number) {
    const prevY = model.root.position.y
    model.root.position.y = trueElevation
    model.root.updateMatrixWorld(true)

    const defs = buildPartDefs(model, kind)
    let snap = this.snapshots.get(slotKey)
    if (!snap) {
      snap = { pos: new Map(), quat: new Map(), time: now }
      this.snapshots.set(slotKey, snap)
    }
    for (const def of defs) {
      def.node.matrixWorld.decompose(V_TMP1, Q_TMP1, S_TMP)
      const bodyPos = V_TMP2.copy(def.localCenter).multiply(S_TMP).applyQuaternion(Q_TMP1).add(V_TMP1)
      const bodyQuat = Q_TMP2.copy(Q_TMP1).multiply(def.localRot)
      const p = snap.pos.get(def.name) ?? new Vector3()
      const q = snap.quat.get(def.name) ?? new Quaternion()
      p.copy(bodyPos)
      q.copy(bodyQuat)
      snap.pos.set(def.name, p)
      snap.quat.set(def.name, q)
    }
    snap.time = now
    model.root.position.y = prevY
  }

  /** Launch a Havok-style articulated capsule ragdoll from the enemy's current animated pose. */
  spawn(slotKey: string, model: RagdollModel, foe: Foe, trueElevation: number, now: number): boolean {
    if (this.active.has(slotKey)) return true
    const world = this.physics.world
    const slotIndex = this.slotCounter++
    const groupBit = ragdollGroupBit(slotIndex)
    // Collide with STATIC, PLAYER, and OTHER ragdolls, never with self limbs!
    const mask = ~groupBit

    const defs = buildPartDefs(model, foe.kind)
    // Save clean local transforms before ragdoll takes over so reset/respawn restores exact rig state.
    const savedLocals: SavedLocal[] = defs.map(d => ({
      node: d.node,
      pos: d.node.position.clone(),
      quat: d.node.quaternion.clone(),
      scale: d.node.scale.clone(),
    }))
    const savedRootRot = model.root.rotation.clone()

    // Put model.root at unshifted true world Y for exact spawn extraction
    model.root.position.set(foe.x, trueElevation, foe.z)
    model.root.updateMatrixWorld(true)

    const prevSnap = this.snapshots.get(slotKey)
    const snapDt = prevSnap ? Math.max(1 / 120, Math.min(0.1, now - prevSnap.time)) : 0
    const bodyIds = new Map<PartName, BodyId>()
    const spawnWorldQuats = new Map<PartName, Quaternion>()
    const spawnNodePos = new Map<PartName, Vector3>()
    const constraints: (SwingTwistConstraint | HingeConstraint)[] = []

    for (const def of defs) {
      def.node.matrixWorld.decompose(V_TMP1, Q_TMP1, S_TMP)
      spawnNodePos.set(def.name, V_TMP1.clone())
      spawnWorldQuats.set(def.name, Q_TMP1.clone())

      const bodyPos = V_TMP2.copy(def.localCenter).multiply(S_TMP).applyQuaternion(Q_TMP1).add(V_TMP1)
      // Lift slightly above true floor on spawn so inset feet/knees don't start embedded in flagstones
      const minY = trueElevation + def.radius + 0.02
      if (bodyPos.y < minY) bodyPos.y = minY
      const bodyQuat = Q_TMP2.copy(Q_TMP1).multiply(def.localRot).normalize()

      const body = rigidBody.create(world, {
        shape: capsule.create({ halfHeightOfCylinder: def.halfHeight, radius: def.radius }),
        objectLayer: this.physics.layerRagdoll,
        motionType: MotionType.DYNAMIC,
        position: [bodyPos.x, bodyPos.y, bodyPos.z],
        quaternion: [bodyQuat.x, bodyQuat.y, bodyQuat.z, bodyQuat.w],
        mass: def.mass,
        linearDamping: 0.11,
        angularDamping: 0.18,
        friction: 0.56,
        restitution: 0.06,
        maxLinearVelocity: 16,
        maxAngularVelocity: 14,
        allowSleeping: true,
        collisionGroups: groupBit,
        collisionMask: mask,
      })
      bodyIds.set(def.name, body.id)

      // Inherit living bone linear + angular velocity from the last animated frame
      if (prevSnap && snapDt > 0) {
        const p0 = prevSnap.pos.get(def.name)
        const q0 = prevSnap.quat.get(def.name)
        if (p0) {
          const vx = clamp((bodyPos.x - p0.x) / snapDt, -5, 5)
          const vy = clamp((bodyPos.y - p0.y) / snapDt, -4, 4)
          const vz = clamp((bodyPos.z - p0.z) / snapDt, -5, 5)
          rigidBody.setLinearVelocity(world, body, [vx * 0.72, vy * 0.55, vz * 0.72])
        }
        if (q0) {
          Q_TMP3.copy(bodyQuat).multiply(Q_TMP1.copy(q0).invert()).normalize()
          if (Q_TMP3.w < 0) Q_TMP3.set(-Q_TMP3.x, -Q_TMP3.y, -Q_TMP3.z, -Q_TMP3.w)
          const angle = 2 * Math.acos(clamp(Q_TMP3.w, -1, 1))
          const s = Math.sqrt(Math.max(1e-8, 1 - Q_TMP3.w * Q_TMP3.w))
          if (angle > 1e-4 && s > 1e-4) {
            const scaleW = clamp(angle / snapDt, -6, 6) * 0.5
            rigidBody.setAngularVelocity(world, body, [
              (Q_TMP3.x / s) * scaleW,
              (Q_TMP3.y / s) * scaleW,
              (Q_TMP3.z / s) * scaleW,
            ])
          }
        }
      }
    }

    // Create anatomical SwingTwist + Hinge constraints connecting child -> parent at world pivot
    for (let i = 0; i < defs.length; i++) {
      const def = defs[i]
      if (!def.parent || def.joint === 'none') continue
      const parentId = bodyIds.get(def.parent)
      const childId = bodyIds.get(def.name)
      const pivot = spawnNodePos.get(def.name)
      const parentQ = spawnWorldQuats.get(def.parent)
      const childQ = spawnWorldQuats.get(def.name)
      if (parentId === undefined || childId === undefined || !pivot || !parentQ || !childQ) continue

      const priority = 20 - i
      if (def.joint === 'swingTwist') {
        // Align twist axis along the child bone's primary axis in world space
        const localTwist = def.localCenter.lengthSq() > 1e-6 ? V_TMP1.copy(def.localCenter).normalize() : V_TMP1.set(0, 1, 0)
        const localPlane = Math.abs(localTwist.z) < 0.85 ? V_TMP2.set(0, 0, 1) : V_TMP2.set(1, 0, 0)
        localPlane.addScaledVector(localTwist, -localPlane.dot(localTwist)).normalize()

        const twistW = V_TMP3.copy(localTwist).applyQuaternion(childQ).normalize()
        const planeW = V_TMP4.copy(localPlane).applyQuaternion(childQ).normalize()

        const c = swingTwistConstraint.create(world, {
          bodyIdA: parentId,
          bodyIdB: childId,
          position1: [pivot.x, pivot.y, pivot.z],
          position2: [pivot.x, pivot.y, pivot.z],
          twistAxis1: [twistW.x, twistW.y, twistW.z],
          planeAxis1: [planeW.x, planeW.y, planeW.z],
          twistAxis2: [twistW.x, twistW.y, twistW.z],
          planeAxis2: [planeW.x, planeW.y, planeW.z],
          space: ConstraintSpace.WORLD,
          normalHalfConeAngle: def.swingNormal ?? 0.8,
          planeHalfConeAngle: def.swingPlane ?? 0.7,
          twistMinAngle: def.twistMin ?? -0.5,
          twistMaxAngle: def.twistMax ?? 0.5,
          maxFrictionTorque: def.frictionTorque ?? 2.5,
          constraintPriority: priority,
          numVelocityStepsOverride: 10,
          numPositionStepsOverride: 6,
        })
        constraints.push(c)
      } else if (def.joint === 'hinge') {
        const axL = def.hingeAxisLocal ?? new Vector3(1, 0, 0)
        const nmL = def.hingeNormalLocal ?? new Vector3(0, -1, 0)
        const axW = V_TMP3.copy(axL).applyQuaternion(childQ).normalize()
        const nmW = V_TMP4.copy(nmL).applyQuaternion(childQ).normalize()
        const c = hingeConstraint.create(world, {
          bodyIdA: parentId,
          bodyIdB: childId,
          pointA: [pivot.x, pivot.y, pivot.z],
          pointB: [pivot.x, pivot.y, pivot.z],
          hingeAxisA: [axW.x, axW.y, axW.z],
          hingeAxisB: [axW.x, axW.y, axW.z],
          normalAxisA: [nmW.x, nmW.y, nmW.z],
          normalAxisB: [nmW.x, nmW.y, nmW.z],
          space: ConstraintSpace.WORLD,
          limitsMin: def.hingeMin ?? -0.1,
          limitsMax: def.hingeMax ?? 2.2,
          maxFrictionTorque: def.frictionTorque ?? 1.5,
          constraintPriority: priority,
          numVelocityStepsOverride: 10,
          numPositionStepsOverride: 6,
        })
        constraints.push(c)
      }
    }

    // Apply juicy Havok-style killblow directional impulse along the fatal strike vector
    const kill = this.lastKill.get(foe)
    const dirX = kill ? kill.dirX : -Math.sin(foe.yaw)
    const dirZ = kill ? kill.dirZ : Math.cos(foe.yaw)
    const { speed, lift, bone } = impulseForAction(kill?.action)
    const targetId = bodyIds.get(bone) ?? bodyIds.get('pelvis')!
    const targetBody = rigidBody.get(world, targetId)
    if (targetBody) {
      const m = targetBody.massProperties.mass
      rigidBody.addImpulse(world, targetBody, [dirX * speed * m * 0.68, lift * m * 0.42, dirZ * speed * m * 0.68])
      // Slight spin torque for dramatic Souls tumble
      rigidBody.addAngularImpulse(world, targetBody, [dirZ * m * 0.48, (slotIndex % 2 ? 1 : -1) * m * 0.25, -dirX * m * 0.48])
    }
    const pelvisBody = rigidBody.get(world, bodyIds.get('pelvis')!)
    if (pelvisBody && targetBody !== pelvisBody) {
      const pm = pelvisBody.massProperties.mass
      rigidBody.addImpulse(world, pelvisBody, [dirX * speed * pm * 0.28, lift * pm * 0.22, dirZ * speed * pm * 0.28])
    }

    const entry: ActiveRagdoll = {
      foe,
      slotKey,
      slotIndex,
      model,
      kind: foe.kind,
      spawnElevation: trueElevation,
      parts: defs,
      bodyIds,
      constraints,
      savedLocals,
      savedRootRot,
      age: 0,
      sleepingFar: false,
      tailPhase: 0,
    }
    if (foe.kind === 'bell') {
      entry.savedCenserPos = model.weapon.tip.getWorldPosition(new Vector3())
    }
    this.active.set(slotKey, entry)
    return true
  }

  /** Step crashcat physics at fixed 60 Hz with corpse-bowling & water drag, then sync Three.js rigs. */
  step(dt: number, gates: GateState | undefined, heroX: number, heroY: number, heroZ: number, heroSpeed: number, heroRolling: boolean) {
    if (this.active.size === 0) return

    const clampedDt = Math.min(0.05, Math.max(0, dt))
    const fixedDt = 1 / 60
    this.accumulator += clampedDt
    const world = this.physics.world

    let stepsRun = 0
    while (this.accumulator >= fixedDt && stepsRun < 4) {
      this.accumulator -= fixedDt
      stepsRun++

      this.physics.syncWorld(gates, heroX, heroY, heroZ, fixedDt)

      // Apply distance sleeping, water drag/sinking, and active corpse-bowling nudges
      for (const rag of this.active.values()) {
        rag.age += fixedDt
        const pelv = rigidBody.get(world, rag.bodyIds.get('pelvis')!)
        if (!pelv) continue
        const dx = pelv.position[0] - heroX
        const dz = pelv.position[2] - heroZ
        const distSq = dx * dx + dz * dz
        const far = distSq > 44 * 44
        if (far !== rag.sleepingFar) {
          rag.sleepingFar = far
          for (const id of rag.bodyIds.values()) {
            const b = rigidBody.get(world, id)
            if (b) {
              if (far) rigidBody.sleep(world, b)
              else rigidBody.wake(world, b)
            }
          }
        }
        if (far) continue

        // Classic Dark Souls 1 "Corpse Bowling": walking or rolling over a fallen body wakes & kicks it!
        if (distSq < 1.35 * 1.35 && (heroSpeed > 1.2 || heroRolling)) {
          const dist = Math.sqrt(distSq) || 0.1
          const push = (heroRolling ? 2.6 : 1.15) * clamp(heroSpeed / 4.2, 0.35, 1.4)
          const nx = dx / dist
          const nz = dz / dist
          for (const id of rag.bodyIds.values()) {
            const b = rigidBody.get(world, id)
            if (!b) continue
            const bx = b.position[0] - heroX
            const bz = b.position[2] - heroZ
            if (bx * bx + bz * bz < 1.15 * 1.15) {
              const m = b.massProperties.mass
              rigidBody.addImpulse(world, b, [nx * push * m * fixedDt * 18, 0.65 * push * m * fixedDt * 12, nz * push * m * fixedDt * 18])
            }
          }
        }

        // Water buoyancy / heavy drag if corpse plunges into floodwater or cistern water
        const waterY = this.physics.waterSurfaceAt(pelv.position[0], pelv.position[2])
        if (waterY !== null && pelv.position[1] < waterY) {
          for (const id of rag.bodyIds.values()) {
            const b = rigidBody.get(world, id)
            if (!b || b.sleeping) continue
            if (b.position[1] < waterY) {
              const lv = b.motionProperties.linearVelocity
              const av = b.motionProperties.angularVelocity
              rigidBody.setLinearVelocity(world, b, [lv[0] * 0.88, lv[1] * 0.84, lv[2] * 0.88])
              rigidBody.setAngularVelocity(world, b, [av[0] * 0.86, av[1] * 0.86, av[2] * 0.86])
            }
          }
        }
      }

      updateWorld(world, undefined, fixedDt)
    }
  }

  /** Write simulated physics transforms back into Three.js parent-local rig hierarchy (with origin shift -b). */
  syncVisual(slotKey: string, originElevation: number, clockTime: number, adjustWatch?: (y: number, w: number, light: number) => void) {
    const rag = this.active.get(slotKey)
    if (!rag) return
    const { model, parts, bodyIds, kind, age } = rag
    const world = this.physics.world
    const pelvBody = rigidBody.get(world, bodyIds.get('pelvis')!)
    if (!pelvBody) return

    // Keep model.root anchored at (foe.x, spawnElevation - originElevation, foe.z) so contact shadows & origin shifts stay exact.
    const rootX = rag.foe.x
    const rootY = rag.spawnElevation
    const rootZ = rag.foe.z
    model.root.position.set(rootX, rootY - originElevation, rootZ)
    model.root.rotation.set(0, 0, 0)
    model.root.quaternion.identity()
    model.root.updateMatrixWorld(false)

    // Write transforms in parent-to-child order so every child inherits exact updated parentWorldQuat
    for (const def of parts) {
      const b = rigidBody.get(world, bodyIds.get(def.name)!)
      if (!b) continue
      const bodyQ = Q_TMP1.set(b.quaternion[0], b.quaternion[1], b.quaternion[2], b.quaternion[3]).normalize()
      // Recover node world orientation: nodeWorldQuat = bodyQuat * inv(localRot)
      const nodeWorldQ = Q_TMP2.copy(bodyQ).multiply(def.localRotInv).normalize()

      if (def.name === 'pelvis') {
        // Recover pelvis pivot relative to anchored root: localPos = worldPivot - rootUnshiftedPos
        V_TMP1.copy(def.localCenter).multiply(def.node.scale).applyQuaternion(nodeWorldQ)
        def.node.position.set(
          b.position[0] - V_TMP1.x - rootX,
          b.position[1] - V_TMP1.y - rootY,
          b.position[2] - V_TMP1.z - rootZ,
        )
        def.node.quaternion.copy(nodeWorldQ)
        def.node.updateMatrixWorld(false)
      } else {
        const parent = def.node.parent
        if (parent) {
          parent.updateMatrixWorld(false)
          M_TMP.copy(parent.matrixWorld).decompose(V_TMP1, Q_TMP3, S_TMP)
          // Local rotation = inv(parentWorldQuat) * nodeWorldQuat — keeps joint positions 100% locked with zero stretch!
          def.node.quaternion.copy(Q_TMP3.invert().multiply(nodeWorldQ)).normalize()
          def.node.updateMatrixWorld(false)
        }
      }
    }

    // Morphology-specific death visual polish (lights out, hound jaw/tail droop, keeper banners & censer)
    const life = 1 - ramp(0, 0.42, age)
    if (kind === 'hound') {
      if (model.jaw) model.jaw.rotation.x = lerp(model.jaw.rotation.x, -0.34, 0.14)
      if (model.tail?.bones) {
        const bones = model.tail.bones
        for (let i = 0; i < bones.length; i++) {
          const u = i / Math.max(1, bones.length - 1)
          const targetX = -0.14 * (1 - u) - 0.08 * u
          const targetY = Math.sin(age * 2.2 + i * 0.45) * 0.04 * Math.exp(-age * 1.4)
          bones[i].rotation.x = lerp(bones[i].rotation.x, targetX, 0.12)
          bones[i].rotation.y = lerp(bones[i].rotation.y, targetY, 0.12)
        }
      }
    } else if (kind === 'fiend') {
      model.heat?.(life)
      if (model.blaze) model.blaze.visible = life > 0.02
      if (model.furnace) model.furnace.intensity = life * 0.45
    } else if (kind === 'bell') {
      model.animate?.(clockTime, 0, 0, life)
      if (model.weapon.swing && model.weapon.socket) {
        model.weapon.socket.getWorldPosition(V_TMP1)
        const target = V_TMP2.set(V_TMP1.x + 0.65, Math.max(0.34, V_TMP1.y - 0.45), V_TMP1.z + 0.35)
        if (rag.savedCenserPos) {
          rag.savedCenserPos.lerp(target, 0.14)
          rag.savedCenserPos.y = Math.max(0.33, rag.savedCenserPos.y - 0.04)
          model.weapon.swing(model.root.worldToLocal(V_TMP3.copy(rag.savedCenserPos)))
        }
      }
    } else if (kind === 'watch' || kind === 'choir') {
      adjustWatch?.(0, 0, life)
      if (model.hem) {
        model.hem.rotation.x = lerp(model.hem.rotation.x, -0.45, 0.1)
        model.hem.rotation.z = lerp(model.hem.rotation.z, 0, 0.1)
      }
      if (model.tabs) {
        for (const tab of model.tabs) tab.rotation.x = lerp(tab.rotation.x, -0.5, 0.1)
      }
    }
  }

  /** Despawn a single ragdoll and restore its exact original rig local transforms. */
  release(slotKey: string) {
    const rag = this.active.get(slotKey)
    if (!rag) return
    const world = this.physics.world
    for (const c of rag.constraints) {
      if ('normalHalfConeAngle' in c) swingTwistConstraint.remove(world, c)
      else hingeConstraint.remove(world, c)
    }
    for (const id of rag.bodyIds.values()) {
      const b = rigidBody.get(world, id)
      if (b) rigidBody.remove(world, b)
    }
    rag.model.root.rotation.copy(rag.savedRootRot)
    for (const s of rag.savedLocals) {
      s.node.position.copy(s.pos)
      s.node.quaternion.copy(s.quat)
      s.node.scale.copy(s.scale)
    }
    this.active.delete(slotKey)
  }

  clearAll() {
    for (const key of [...this.active.keys()]) this.release(key)
    this.snapshots.clear()
    this.lastKill.clear()
    this.accumulator = 0
  }

  /** Helper for tests: read world-space pelvis position of an active ragdoll. */
  pelvisPosition(slotKey: string): Vector3 | null {
    const rag = this.active.get(slotKey)
    if (!rag) return null
    const b = rigidBody.get(this.physics.world, rag.bodyIds.get('pelvis')!)
    return b ? new Vector3(b.position[0], b.position[1], b.position[2]) : null
  }
}
