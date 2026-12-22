import {
  box,
  capsule,
  compound,
  ConstraintSpace,
  distanceConstraint,
  hingeConstraint,
  MotionType,
  rigidBody,
  sphere,
  swingTwistConstraint,
  updateWorld,
  type BodyId,
  type DistanceConstraint,
  type HingeConstraint,
  type Shape,
  type SwingTwistConstraint,
} from 'crashcat'
import { Euler, Matrix4, Quaternion, Vector3, type Group, type Object3D } from 'three'
import type { Rig } from '../art/rig.ts'
import type { Duel, Foe } from '../game/duel.ts'
import { clamp, lerp, ramp } from '../game/math.ts'
import type { GateState } from '../game/layout.ts'
import { createRagdollWorld, ragdollGroupBit, type RagdollPhysicsWorld } from './ragdollWorld.ts'

export type RagdollModel = Rig & {
  weapon: {
    tip: Group
    mesh?: Group
    socket?: Group
    swing?: (target: Vector3) => void
    power?: Object3D
    aura?: { material: { opacity: number } }
    light?: { intensity: number }
  }
  jaw?: Group
  tail?: { bones: Object3D[]; flare?: Object3D }
  flare?: Object3D
  hem?: Group
  tabs?: Group[]
  heat?: (value: number) => void
  furnace?: { intensity: number }
  blaze?: Object3D
  animate?: (t: number, p: number, q: number, life: number, ragdoll?: boolean) => void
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
  weaponPos?: Vector3
  weaponQuat?: Quaternion
  time: number
}

interface SavedLocal {
  node: Group
  pos: Vector3
  quat: Quaternion
  scale: Vector3
}

interface DetachedWeapon {
  bodyId: BodyId
  node: Group
  origParent: Object3D
  origPos: Vector3
  origQuat: Quaternion
  origScale: Vector3
  tipNode?: Group
  tipOrigParent?: Object3D
  tipOrigPos?: Vector3
  tipOrigQuat?: Quaternion
  tipOrigScale?: Vector3
  localCenter: Vector3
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
  censerBodyId?: BodyId
  censerConstraint?: DistanceConstraint
  weapon?: DetachedWeapon
  savedLocals: SavedLocal[]
  savedRootRot: Euler
  age: number
  sleepingFar: boolean
  tailPhase: number
  bannerSettled: boolean
}

const Q_ID = new Quaternion()
const Q_HORIZ_Z = new Quaternion().setFromEuler(new Euler(-Math.PI / 2, 0, 0))
const V_TMP1 = new Vector3()
const V_TMP2 = new Vector3()
const V_TMP3 = new Vector3()
const V_TMP4 = new Vector3()
const V_TMP5 = new Vector3()
const V_TMP6 = new Vector3()
const Q_TMP1 = new Quaternion()
const Q_TMP2 = new Quaternion()
const Q_TMP3 = new Quaternion()
const M_TMP = new Matrix4()
const M_TMP2 = new Matrix4()
const S_TMP = new Vector3()

interface WeaponPhysicsSpec {
  shape: Shape
  localCenter: Vector3
  comLocal: Vector3
  probes: readonly [number, number, number, number][]
  mass: number
  friction: number
  restitution: number
}

function buildWeaponSpec(kind: Foe['kind']): WeaponPhysicsSpec | null {
  if (kind === 'watch' || kind === 'choir') {
    const isChoir = kind === 'choir'
    // Shaft capsule + flat blade/harpoon head box so the polearm clatters and topples flat onto flagstones without blade clipping.
    const shape = compound.create({
      children: [
        { position: [0, 0.48, 0], quaternion: [0, 0, 0, 1], shape: capsule.create({ halfHeightOfCylinder: 1.16, radius: 0.045 }) },
        { position: [isChoir ? 0.035 : 0, 1.38, 0], quaternion: [0, 0, 0, 1], shape: box.create({ halfExtents: [isChoir ? 0.185 : 0.155, 0.28, 0.042] }) },
      ],
    })
    return {
      shape,
      localCenter: new Vector3(0, 0, 0),
      comLocal: new Vector3(shape.centerOfMass[0], shape.centerOfMass[1], shape.centerOfMass[2]),
      probes: [
        [0, -0.73, 0, 0.045],
        [0, 1.69, 0, 0.045],
        [isChoir ? 0.22 : 0.16, 1.35, 0, 0.042],
        [-0.155, 1.35, 0, 0.042],
      ],
      mass: 7.5,
      friction: 0.54,
      restitution: 0.12,
    }
  }
  if (kind === 'fiend') {
    // Cathedral mace: shaft capsule + flared head capsule covering full 0.30m flange radius so COM biases toward the heavy head and flanges never clip flagstones.
    const shape = compound.create({
      children: [
        { position: [0, 0.44, 0], quaternion: [0, 0, 0, 1], shape: capsule.create({ halfHeightOfCylinder: 1.2, radius: 0.06 }) },
        { position: [0, 1.31, 0], quaternion: [0, 0, 0, 1], shape: capsule.create({ halfHeightOfCylinder: 0.19, radius: 0.295 }) },
      ],
    })
    return {
      shape,
      localCenter: new Vector3(0, 0, 0),
      comLocal: new Vector3(shape.centerOfMass[0], shape.centerOfMass[1], shape.centerOfMass[2]),
      probes: [
        [0, -0.82, 0, 0.06],
        [0, 1.12, 0, 0.295],
        [0, 1.5, 0, 0.295],
        [0, 1.71, 0, 0.06],
      ],
      mass: 24,
      friction: 0.58,
      restitution: 0.1,
    }
  }
  return null
}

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
        swingNormal: 0.65,
        swingPlane: 0.72,
        twistMin: -0.55,
        twistMax: 0.55,
        frictionTorque: 1.4,
      }),
      make('head', 'chest', model.head, new Vector3(0, 0.0, -0.30), Q_HORIZ_Z, 0.14, 0.48, 8, 'swingTwist', {
        swingNormal: 0.78,
        swingPlane: 0.78,
        twistMin: -0.6,
        twistMax: 0.6,
        frictionTorque: 0.75,
      }),
      // Forelegs (model.left / model.right)
      make('lUpper', 'chest', model.left.upper, new Vector3(0, -la0 * 0.5, 0), Q_ID, rLeg, la0, 6.5, 'swingTwist', {
        swingNormal: 1.15,
        swingPlane: 0.95,
        twistMin: -0.45,
        twistMax: 0.45,
        frictionTorque: 0.65,
      }),
      make('lLower', 'lUpper', model.left.lower, new Vector3(0, -la1 * 0.5, 0), Q_ID, rLeg * 0.82, la1, 4.5, 'hinge', {
        hingeAxisLocal: new Vector3(1, 0, 0),
        hingeNormalLocal: new Vector3(0, -1, 0),
        hingeMin: -0.25,
        hingeMax: 2.1,
        frictionTorque: 0.45,
      }),
      make('rUpper', 'chest', model.right.upper, new Vector3(0, -ra0 * 0.5, 0), Q_ID, rLeg, ra0, 6.5, 'swingTwist', {
        swingNormal: 1.15,
        swingPlane: 0.95,
        twistMin: -0.45,
        twistMax: 0.45,
        frictionTorque: 0.65,
      }),
      make('rLower', 'rUpper', model.right.lower, new Vector3(0, -ra1 * 0.5, 0), Q_ID, rLeg * 0.82, ra1, 4.5, 'hinge', {
        hingeAxisLocal: new Vector3(1, 0, 0),
        hingeNormalLocal: new Vector3(0, -1, 0),
        hingeMin: -0.25,
        hingeMax: 2.1,
        frictionTorque: 0.45,
      }),
      // Hindlegs (model.legs[0] / model.legs[1])
      make('lThigh', 'pelvis', model.legs[0].upper, new Vector3(0, -ll0 * 0.5, 0), Q_ID, rLeg * 1.05, ll0, 7.5, 'swingTwist', {
        swingNormal: 1.15,
        swingPlane: 0.88,
        twistMin: -0.4,
        twistMax: 0.4,
        frictionTorque: 0.75,
      }),
      make('lShin', 'lThigh', model.legs[0].lower, new Vector3(0, -ll1 * 0.5, 0), Q_ID, rLeg * 0.82, ll1, 4.8, 'hinge', {
        hingeAxisLocal: new Vector3(1, 0, 0),
        hingeNormalLocal: new Vector3(0, -1, 0),
        hingeMin: -2.1,
        hingeMax: 0.25,
        frictionTorque: 0.45,
      }),
      make('rThigh', 'pelvis', model.legs[1].upper, new Vector3(0, -rl0 * 0.5, 0), Q_ID, rLeg * 1.05, rl0, 7.5, 'swingTwist', {
        swingNormal: 1.15,
        swingPlane: 0.88,
        twistMin: -0.4,
        twistMax: 0.4,
        frictionTorque: 0.75,
      }),
      make('rShin', 'rThigh', model.legs[1].lower, new Vector3(0, -rl1 * 0.5, 0), Q_ID, rLeg * 0.82, rl1, 4.8, 'hinge', {
        hingeAxisLocal: new Vector3(1, 0, 0),
        hingeNormalLocal: new Vector3(0, -1, 0),
        hingeMin: -2.1,
        hingeMax: 0.25,
        frictionTorque: 0.45,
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
      swingNormal: 0.72,
      swingPlane: 0.65,
      twistMin: -0.55,
      twistMax: 0.55,
      frictionTorque: 1.6 * mScale,
    }),
    make('head', 'chest', model.head, new Vector3(0, headCenterY, 0), Q_ID, headRad, headRad * 2.1, 9 * mScale, 'swingTwist', {
      swingNormal: 0.75,
      swingPlane: 0.75,
      twistMin: -0.7,
      twistMax: 0.7,
      frictionTorque: 0.8 * mScale,
    }),
    make('lUpper', 'chest', model.left.upper, new Vector3(0, -la0 * 0.5, 0), Q_ID, armR, la0, 6 * mScale, 'swingTwist', {
      swingNormal: 1.35,
      swingPlane: 1.15,
      twistMin: -0.85,
      twistMax: 0.85,
      frictionTorque: 0.65 * mScale,
    }),
    make('lLower', 'lUpper', model.left.lower, new Vector3(0, -la1 * 0.5, 0), Q_ID, armR * 0.85, la1, 4.5 * mScale, 'hinge', {
      hingeAxisLocal: new Vector3(1, 0, 0),
      hingeNormalLocal: new Vector3(0, -1, 0),
      hingeMin: -0.1,
      hingeMax: 2.3,
      frictionTorque: 0.45 * mScale,
    }),
    make('rUpper', 'chest', model.right.upper, new Vector3(0, -ra0 * 0.5, 0), Q_ID, armR, ra0, 6.5 * mScale, 'swingTwist', {
      swingNormal: 1.35,
      swingPlane: 1.15,
      twistMin: -0.85,
      twistMax: 0.85,
      frictionTorque: 0.7 * mScale,
    }),
    make('rLower', 'rUpper', model.right.lower, new Vector3(0, -ra1 * 0.5, 0), Q_ID, armR * 0.85, ra1, 5.2 * mScale, 'hinge', {
      hingeAxisLocal: new Vector3(1, 0, 0),
      hingeNormalLocal: new Vector3(0, -1, 0),
      hingeMin: -0.1,
      hingeMax: 2.3,
      frictionTorque: 0.5 * mScale,
    }),
    make('lThigh', 'pelvis', model.legs[0].upper, new Vector3(0, -ll0 * 0.5, 0), Q_ID, legR, ll0, 10 * mScale, 'swingTwist', {
      swingNormal: 1.15,
      swingPlane: 0.88,
      twistMin: -0.5,
      twistMax: 0.5,
      frictionTorque: 0.9 * mScale,
    }),
    make('lShin', 'lThigh', model.legs[0].lower, new Vector3(0, -ll1 * 0.5, 0), Q_ID, legR * 0.85, ll1, 6.5 * mScale, 'hinge', {
      hingeAxisLocal: new Vector3(1, 0, 0),
      hingeNormalLocal: new Vector3(0, -1, 0),
      hingeMin: -2.3,
      hingeMax: 0.1,
      frictionTorque: 0.55 * mScale,
    }),
    make('rThigh', 'pelvis', model.legs[1].upper, new Vector3(0, -rl0 * 0.5, 0), Q_ID, legR, rl0, 10 * mScale, 'swingTwist', {
      swingNormal: 1.15,
      swingPlane: 0.88,
      twistMin: -0.5,
      twistMax: 0.5,
      frictionTorque: 0.9 * mScale,
    }),
    make('rShin', 'rThigh', model.legs[1].lower, new Vector3(0, -rl1 * 0.5, 0), Q_ID, legR * 0.85, rl1, 6.5 * mScale, 'hinge', {
      hingeAxisLocal: new Vector3(1, 0, 0),
      hingeNormalLocal: new Vector3(0, -1, 0),
      hingeMin: -2.3,
      hingeMax: 0.1,
      frictionTorque: 0.55 * mScale,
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
  private partCache = new WeakMap<RagdollModel, PartDef[]>()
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
    const yShift = trueElevation - model.root.position.y
    model.root.updateMatrixWorld(true)

    let defs = this.partCache.get(model)
    if (!defs) {
      defs = buildPartDefs(model, kind)
      this.partCache.set(model, defs)
    }
    let snap = this.snapshots.get(slotKey)
    if (!snap) {
      snap = { pos: new Map(), quat: new Map(), time: now }
      this.snapshots.set(slotKey, snap)
    }
    for (const def of defs) {
      def.node.matrixWorld.decompose(V_TMP1, Q_TMP1, S_TMP)
      const bodyPos = V_TMP2.copy(def.localCenter).multiply(S_TMP).applyQuaternion(Q_TMP1).add(V_TMP1)
      bodyPos.y += yShift
      const bodyQuat = Q_TMP2.copy(Q_TMP1).multiply(def.localRot)
      const p = snap.pos.get(def.name) ?? new Vector3()
      const q = snap.quat.get(def.name) ?? new Quaternion()
      p.copy(bodyPos)
      q.copy(bodyQuat)
      snap.pos.set(def.name, p)
      snap.quat.set(def.name, q)
    }
    if ((kind === 'watch' || kind === 'choir' || kind === 'fiend') && model.weapon.mesh) {
      model.weapon.mesh.matrixWorld.decompose(V_TMP1, Q_TMP1, S_TMP)
      V_TMP1.y += yShift
      snap.weaponPos = (snap.weaponPos ?? new Vector3()).copy(V_TMP1)
      snap.weaponQuat = (snap.weaponQuat ?? new Quaternion()).copy(Q_TMP1)
    }
    snap.time = now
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
      // Lift slightly above true floor (or local stair tread) on spawn so inset feet/knees don't start embedded in flagstones or uphill risers
      const limbStairY = this.physics.stairSurfaceAt(bodyPos.x, bodyPos.z)
      const limbFloorY = limbStairY !== null ? Math.max(trueElevation, limbStairY) : trueElevation
      const minY = limbFloorY + def.radius + 0.02
      if (bodyPos.y < minY) bodyPos.y = minY
      const bodyQuat = Q_TMP2.copy(Q_TMP1).multiply(def.localRot).normalize()

      const body = rigidBody.create(world, {
        shape: capsule.create({ halfHeightOfCylinder: def.halfHeight, radius: def.radius }),
        objectLayer: this.physics.layerRagdoll,
        motionType: MotionType.DYNAMIC,
        position: [bodyPos.x, bodyPos.y, bodyPos.z],
        quaternion: [bodyQuat.x, bodyQuat.y, bodyQuat.z, bodyQuat.w],
        mass: def.mass,
        linearDamping: 0.06,
        angularDamping: 0.09,
        friction: 0.42,
        restitution: 0.08,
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

    // Create anatomical SwingTwist + Hinge constraints with TRUE parent-vs-child neutral reference axes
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
        // Parent frame defines anatomical neutral cone center; child frame carries the limb's actual axis.
        const localTwist = def.localCenter.lengthSq() > 1e-6 ? V_TMP1.copy(def.localCenter).normalize() : V_TMP1.set(0, 1, 0)
        const localPlane = Math.abs(localTwist.z) < 0.85 ? V_TMP2.set(0, 0, 1) : V_TMP2.set(1, 0, 0)
        localPlane.addScaledVector(localTwist, -localPlane.dot(localTwist)).normalize()

        const twistA = V_TMP3.copy(localTwist).applyQuaternion(parentQ).normalize()
        const planeA = V_TMP4.copy(localPlane).applyQuaternion(parentQ).normalize()
        const twistB = V_TMP5.copy(localTwist).applyQuaternion(childQ).normalize()
        const planeB = V_TMP6.copy(localPlane).applyQuaternion(childQ).normalize()

        // Ensure death poses with raised arms/bent torso stay inside cone bounds without explosive spawn pop.
        const curSwing = Math.acos(clamp(twistA.dot(twistB), -1, 1))
        const swingNormal = Math.min(Math.PI * 0.88, Math.max(def.swingNormal ?? 0.8, curSwing + 0.14))
        const swingPlane = Math.min(Math.PI * 0.88, Math.max(def.swingPlane ?? 0.7, curSwing + 0.14))

        const c = swingTwistConstraint.create(world, {
          bodyIdA: parentId,
          bodyIdB: childId,
          position1: [pivot.x, pivot.y, pivot.z],
          position2: [pivot.x, pivot.y, pivot.z],
          twistAxis1: [twistA.x, twistA.y, twistA.z],
          planeAxis1: [planeA.x, planeA.y, planeA.z],
          twistAxis2: [twistB.x, twistB.y, twistB.z],
          planeAxis2: [planeB.x, planeB.y, planeB.z],
          space: ConstraintSpace.WORLD,
          normalHalfConeAngle: swingNormal,
          planeHalfConeAngle: swingPlane,
          twistMinAngle: def.twistMin ?? -0.5,
          twistMaxAngle: def.twistMax ?? 0.5,
          maxFrictionTorque: def.frictionTorque ?? 1.2,
          constraintPriority: priority,
          numVelocityStepsOverride: 10,
          numPositionStepsOverride: 6,
        })
        constraints.push(c)
      } else if (def.joint === 'hinge') {
        const axL = def.hingeAxisLocal ?? new Vector3(1, 0, 0)
        const nmL = def.hingeNormalLocal ?? new Vector3(0, -1, 0)
        // Align both hinge axes along parent's hinge axis (zero twist snap), while measuring true angle between parent neutral & child normal!
        const axW = V_TMP3.copy(axL).applyQuaternion(parentQ).normalize()
        const nmA = V_TMP4.copy(nmL).applyQuaternion(parentQ)
        nmA.addScaledVector(axW, -nmA.dot(axW)).normalize()
        const nmB = V_TMP5.copy(nmL).applyQuaternion(childQ)
        nmB.addScaledVector(axW, -nmB.dot(axW))
        if (nmB.lengthSq() < 1e-6) nmB.copy(nmA)
        else nmB.normalize()

        // Measure current signed hinge angle so limits include the spawn pose cleanly.
        const sinA = V_TMP6.crossVectors(nmA, nmB).dot(axW)
        const cosA = clamp(nmA.dot(nmB), -1, 1)
        const curAngle = Math.atan2(sinA, cosA)
        const limMin = Math.max(-Math.PI * 0.92, Math.min(def.hingeMin ?? -0.1, curAngle - 0.08))
        const limMax = Math.min(Math.PI * 0.92, Math.max(def.hingeMax ?? 2.2, curAngle + 0.08))

        const c = hingeConstraint.create(world, {
          bodyIdA: parentId,
          bodyIdB: childId,
          pointA: [pivot.x, pivot.y, pivot.z],
          pointB: [pivot.x, pivot.y, pivot.z],
          hingeAxisA: [axW.x, axW.y, axW.z],
          hingeAxisB: [axW.x, axW.y, axW.z],
          normalAxisA: [nmA.x, nmA.y, nmA.z],
          normalAxisB: [nmB.x, nmB.y, nmB.z],
          space: ConstraintSpace.WORLD,
          limitsMin: limMin,
          limitsMax: limMax,
          maxFrictionTorque: def.frictionTorque ?? 0.6,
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
    const sideSign = slotIndex % 2 ? 1 : -1
    if (targetBody) {
      const m = targetBody.massProperties.mass
      rigidBody.addImpulse(world, targetBody, [dirX * speed * m * 0.78, lift * m * 0.48, dirZ * speed * m * 0.78])
      // Asymmetric tumble torque so corpses roll onto their side/shoulders rather than falling like stiff boards
      rigidBody.addAngularImpulse(world, targetBody, [dirZ * m * 0.75, sideSign * m * 0.42, -dirX * m * 0.75])
    }
    const pelvisBody = rigidBody.get(world, bodyIds.get('pelvis')!)
    if (pelvisBody && targetBody !== pelvisBody) {
      const pm = pelvisBody.massProperties.mass
      rigidBody.addImpulse(world, pelvisBody, [dirX * speed * pm * 0.36, lift * pm * 0.24, dirZ * speed * pm * 0.36])
    }

    // Bell Keeper: spawn a real dynamic physics sphere for the 19-link bronze censer tethered to right hand!
    let censerBodyId: BodyId | undefined
    let censerConstraint: DistanceConstraint | undefined
    if (foe.kind === 'bell' && model.weapon.socket && model.weapon.swing) {
      const censerWorld = model.weapon.tip.getWorldPosition(V_TMP1.clone())
      const sockWorld = model.weapon.socket.getWorldPosition(V_TMP2.clone())
      const minCY = trueElevation + 0.34
      if (censerWorld.y < minCY) censerWorld.y = minCY
      const rLowerId = bodyIds.get('rLower')
      const censerBody = rigidBody.create(world, {
        shape: sphere.create({ radius: 0.34 }),
        objectLayer: this.physics.layerRagdoll,
        motionType: MotionType.DYNAMIC,
        position: [censerWorld.x, censerWorld.y, censerWorld.z],
        mass: 22,
        linearDamping: 0.08,
        angularDamping: 0.14,
        friction: 0.48,
        restitution: 0.14,
        allowSleeping: true,
        collisionGroups: groupBit,
        collisionMask: mask,
      })
      rigidBody.addImpulse(world, censerBody, [dirX * 38 + sideSign * 22, 12, dirZ * 38])
      censerBodyId = censerBody.id
      if (rLowerId !== undefined) {
        censerConstraint = distanceConstraint.create(world, {
          bodyIdA: rLowerId,
          bodyIdB: censerBody.id,
          pointA: [sockWorld.x, sockWorld.y, sockWorld.z],
          pointB: [censerWorld.x, censerWorld.y, censerWorld.z],
          minDistance: 0.35,
          maxDistance: 2.95,
          space: ConstraintSpace.WORLD,
          constraintPriority: 5,
        })
      }
    }

    // Watchman / Choir polearm & Ash Fiend cathedral mace: detach into dynamic crashcat rigid bodies so weapons clatter onto flagstones instead of clipping through them!
    let weapon: DetachedWeapon | undefined
    const wSpec = buildWeaponSpec(foe.kind)
    const wNode = model.weapon.mesh
    const origParent = wNode?.parent
    if (wSpec && wNode && origParent) {
      const origPos = wNode.position.clone()
      const origQuat = wNode.quaternion.clone()
      const origScale = wNode.scale.clone()

      const wWorldPos = new Vector3()
      const wWorldQuat = new Quaternion()
      const wWorldScale = new Vector3()
      wNode.matrixWorld.decompose(wWorldPos, wWorldQuat, wWorldScale)
      wWorldQuat.normalize()

      // Ensure neither end nor flared blade/flanges of the weapon start embedded below trueElevation or uphill stair treads (e.g., Fiend killed mid-slam or Watchman thrusting uphill)
      let liftY = 0
      for (const [px, py, pz, pr] of wSpec.probes) {
        V_TMP1.set(px * wWorldScale.x, py * wWorldScale.y, pz * wWorldScale.z).applyQuaternion(wWorldQuat)
        const probeX = wWorldPos.x + V_TMP1.x
        const probeY = wWorldPos.y + V_TMP1.y
        const probeZ = wWorldPos.z + V_TMP1.z
        const stairY = this.physics.stairSurfaceAt(probeX, probeZ)
        const floorY = stairY !== null ? Math.max(trueElevation, stairY) : trueElevation
        const deficit = floorY + pr + 0.02 - probeY
        if (deficit > liftY) liftY = deficit
      }
      if (liftY > 0) wWorldPos.y += Math.min(liftY, 1.35)

      const bodyPos = V_TMP2.copy(wSpec.localCenter).multiply(wWorldScale).applyQuaternion(wWorldQuat).add(wWorldPos)
      const wBody = rigidBody.create(world, {
        shape: wSpec.shape,
        objectLayer: this.physics.layerRagdoll,
        motionType: MotionType.DYNAMIC,
        position: [bodyPos.x, bodyPos.y, bodyPos.z],
        quaternion: [wWorldQuat.x, wWorldQuat.y, wWorldQuat.z, wWorldQuat.w],
        mass: wSpec.mass,
        linearDamping: 0.05,
        angularDamping: 0.08,
        friction: wSpec.friction,
        restitution: wSpec.restitution,
        maxLinearVelocity: 16,
        maxAngularVelocity: 12,
        allowSleeping: true,
        collisionGroups: groupBit,
        collisionMask: mask,
      })

      // Inherit real swing momentum from the last animated living pose (or right forearm velocity fallback)
      let angX = 0
      let angY = 0
      let angZ = 0
      if (prevSnap?.weaponPos && prevSnap.weaponQuat && snapDt > 0) {
        const com0 = V_TMP3.copy(wSpec.comLocal).multiply(wWorldScale).applyQuaternion(prevSnap.weaponQuat).add(prevSnap.weaponPos)
        const com1 = V_TMP4.copy(wSpec.comLocal).multiply(wWorldScale).applyQuaternion(wWorldQuat).add(wWorldPos)
        rigidBody.setLinearVelocity(world, wBody, [
          clamp((com1.x - com0.x) / snapDt, -6, 6) * 0.75,
          clamp((com1.y - com0.y) / snapDt, -4, 4) * 0.55,
          clamp((com1.z - com0.z) / snapDt, -6, 6) * 0.75,
        ])
        Q_TMP3.copy(wWorldQuat).multiply(Q_TMP1.copy(prevSnap.weaponQuat).invert()).normalize()
        if (Q_TMP3.w < 0) Q_TMP3.set(-Q_TMP3.x, -Q_TMP3.y, -Q_TMP3.z, -Q_TMP3.w)
        const angle = 2 * Math.acos(clamp(Q_TMP3.w, -1, 1))
        const s = Math.sqrt(Math.max(1e-8, 1 - Q_TMP3.w * Q_TMP3.w))
        if (angle > 1e-4 && s > 1e-4) {
          const scaleW = clamp(angle / snapDt, -6, 6) * 0.55
          angX = (Q_TMP3.x / s) * scaleW
          angY = (Q_TMP3.y / s) * scaleW
          angZ = (Q_TMP3.z / s) * scaleW
        }
      } else {
        const rLowerId = bodyIds.get('rLower')
        const rLowerBody = rLowerId !== undefined ? rigidBody.get(world, rLowerId) : undefined
        if (rLowerBody) {
          const lv = rLowerBody.motionProperties.linearVelocity
          rigidBody.setLinearVelocity(world, wBody, [lv[0], lv[1], lv[2]])
        }
      }

      // Disarm toss + controlled tumble spin so dropped melee weapons separate from the hand and clatter onto flagstones
      const isFiend = foe.kind === 'fiend'
      const wMass = wBody.massProperties.mass
      const impScale = isFiend ? 0.32 : 0.44
      const liftPop = isFiend ? 0.6 : 0.95
      const latPop = isFiend ? 0.85 : 1.35
      rigidBody.addImpulse(world, wBody, [
        (dirX * speed * impScale + sideSign * latPop) * wMass,
        (lift * impScale + liftPop) * wMass,
        (dirZ * speed * impScale - sideSign * latPop * 0.45) * wMass,
      ])
      const spin = isFiend ? 2.4 : 3.5
      rigidBody.setAngularVelocity(world, wBody, [
        clamp(angX + dirZ * spin, -8, 8),
        clamp(angY + sideSign * spin * 0.65, -8, 8),
        clamp(angZ - dirX * spin, -8, 8),
      ])

      // If weapon.tip is a sibling under right.end (Ash Fiend mace flames/light), parent it onto wNode while detached
      let tipNode: Group | undefined
      let tipOrigParent: Object3D | undefined
      let tipOrigPos: Vector3 | undefined
      let tipOrigQuat: Quaternion | undefined
      let tipOrigScale: Vector3 | undefined
      const tip = model.weapon.tip
      if (tip.parent && tip.parent !== wNode) {
        tipNode = tip
        tipOrigParent = tip.parent
        tipOrigPos = tip.position.clone()
        tipOrigQuat = tip.quaternion.clone()
        tipOrigScale = tip.scale.clone()
        M_TMP2.copy(wNode.matrixWorld).invert().multiply(tip.matrixWorld)
        M_TMP2.decompose(tip.position, tip.quaternion, tip.scale)
        wNode.add(tip)
      }

      model.root.add(wNode)
      wNode.scale.copy(wWorldScale)
      wNode.quaternion.copy(wWorldQuat)
      wNode.position.set(wWorldPos.x - foe.x, wWorldPos.y - trueElevation, wWorldPos.z - foe.z)
      wNode.updateMatrixWorld(true)

      weapon = {
        bodyId: wBody.id,
        node: wNode,
        origParent,
        origPos,
        origQuat,
        origScale,
        tipNode,
        tipOrigParent,
        tipOrigPos,
        tipOrigQuat,
        tipOrigScale,
        localCenter: wSpec.localCenter,
      }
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
      censerBodyId,
      censerConstraint,
      weapon,
      savedLocals,
      savedRootRot,
      age: 0,
      sleepingFar: false,
      tailPhase: 0,
      bannerSettled: false,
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
          if (rag.censerBodyId !== undefined) {
            const cb = rigidBody.get(world, rag.censerBodyId)
            if (cb) {
              if (far) rigidBody.sleep(world, cb)
              else rigidBody.wake(world, cb)
            }
          }
          if (rag.weapon) {
            const wb = rigidBody.get(world, rag.weapon.bodyId)
            if (wb) {
              if (far) rigidBody.sleep(world, wb)
              else rigidBody.wake(world, wb)
            }
          }
        }
        if (far) continue

        // Classic Dark Souls 1 "Corpse Bowling": walking or rolling over a fallen body wakes & kicks it (only on same floor!)
        const dy = Math.abs(pelv.position[1] - heroY)
        if (distSq < 1.35 * 1.35 && dy < 2.2 && (heroSpeed > 1.2 || heroRolling)) {
          const dist = Math.sqrt(distSq) || 0.1
          const push = (heroRolling ? 2.8 : 1.25) * clamp(heroSpeed / 4.2, 0.35, 1.4)
          const nx = dx / dist
          const nz = dz / dist
          for (const id of rag.bodyIds.values()) {
            const b = rigidBody.get(world, id)
            if (!b) continue
            const bx = b.position[0] - heroX
            const bz = b.position[2] - heroZ
            if (bx * bx + bz * bz < 1.15 * 1.15 && Math.abs(b.position[1] - heroY) < 2.2) {
              const m = b.massProperties.mass
              rigidBody.addImpulse(world, b, [nx * push * m * fixedDt * 18, 0.65 * push * m * fixedDt * 12, nz * push * m * fixedDt * 18])
            }
          }
        }
        if (rag.weapon && (heroSpeed > 1.2 || heroRolling)) {
          const wb = rigidBody.get(world, rag.weapon.bodyId)
          if (wb) {
            // Check both grip origin and compound COM (blade/mace head) so rolling over either end of a 2.5m weapon bowls it cleanly!
            const gx = wb.position[0] - heroX
            const gz = wb.position[2] - heroZ
            const cx = wb.centerOfMassPosition[0] - heroX
            const cz = wb.centerOfMassPosition[2] - heroZ
            const gDistSq = gx * gx + gz * gz
            const cDistSq = cx * cx + cz * cz
            const useCom = cDistSq < gDistSq
            const wx = useCom ? cx : gx
            const wy = (useCom ? wb.centerOfMassPosition[1] : wb.position[1]) - heroY
            const wz = useCom ? cz : gz
            const wDistSq = useCom ? cDistSq : gDistSq
            if (wDistSq < 1.25 * 1.25 && Math.abs(wy) < 2.0) {
              const wDist = Math.sqrt(wDistSq) || 0.1
              const push = (heroRolling ? 2.4 : 1.1) * clamp(heroSpeed / 4.2, 0.35, 1.4)
              const m = wb.massProperties.mass
              rigidBody.addImpulse(world, wb, [(wx / wDist) * push * m * fixedDt * 16, 0.55 * push * m * fixedDt * 10, (wz / wDist) * push * m * fixedDt * 16])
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
        if (rag.weapon) {
          const wb = rigidBody.get(world, rag.weapon.bodyId)
          if (wb && !wb.sleeping) {
            const com = wb.centerOfMassPosition
            const wWaterY = this.physics.waterSurfaceAt(com[0], com[2])
            if (wWaterY !== null && com[1] < wWaterY) {
              const lv = wb.motionProperties.linearVelocity
              const av = wb.motionProperties.angularVelocity
              rigidBody.setLinearVelocity(world, wb, [lv[0] * 0.88, lv[1] * 0.84, lv[2] * 0.88])
              rigidBody.setAngularVelocity(world, wb, [av[0] * 0.86, av[1] * 0.86, av[2] * 0.86])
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

    if (rag.weapon) {
      const wb = rigidBody.get(world, rag.weapon.bodyId)
      if (wb) {
        const wNode = rag.weapon.node
        wNode.quaternion.set(wb.quaternion[0], wb.quaternion[1], wb.quaternion[2], wb.quaternion[3]).normalize()
        V_TMP1.copy(rag.weapon.localCenter).multiply(wNode.scale).applyQuaternion(wNode.quaternion)
        wNode.position.set(
          wb.position[0] - V_TMP1.x - rootX,
          wb.position[1] - V_TMP1.y - rootY,
          wb.position[2] - V_TMP1.z - rootZ,
        )
        wNode.updateMatrixWorld(true)
      }
    }

    // Morphology-specific death visual polish (lights out, gravity-projected hound tail droop, keeper banners & dynamic censer)
    const life = 1 - ramp(0, 0.42, age)
    if (kind === 'hound') {
      if (model.flare) model.flare.visible = false
      if (model.tail?.flare) model.tail.flare.visible = false
      if (model.jaw) model.jaw.rotation.x = lerp(model.jaw.rotation.x, -0.34, 0.14)
      if (model.tail?.bones) {
        // Project world gravity (-Y) into the ragdolled pelvis frame so the 14-bone tail ALWAYS drapes downward onto the ground!
        model.pelvis.getWorldQuaternion(Q_TMP1)
        const downLocal = V_TMP1.set(0, -1, 0).applyQuaternion(Q_TMP1.invert()).normalize()
        // For bones extending along +Z: +X rotation pitches +Z toward -Y; +Y rotation yaws +Z toward +X.
        const maxPerBoneX = clamp(-downLocal.y * 0.16, -0.18, 0.18)
        const maxPerBoneY = clamp(downLocal.x * 0.16, -0.18, 0.18)
        const settleAmp = Math.exp(-age * 1.8)
        const bones = model.tail.bones
        for (let i = 0; i < bones.length; i++) {
          const u = i / Math.max(1, bones.length - 1)
          const fade = 1 - u * 0.62
          // Bend toward floor on early segments, flatten slightly along ground toward the tip
          const targetX = maxPerBoneX * fade + (u > 0.45 ? -maxPerBoneX * 0.35 : 0)
          const targetY = maxPerBoneY * fade + Math.sin(age * 2.4 + i * 0.42) * 0.03 * settleAmp
          bones[i].rotation.x = lerp(bones[i].rotation.x, targetX, 0.14)
          bones[i].rotation.y = lerp(bones[i].rotation.y, targetY, 0.14)
          bones[i].rotation.z = lerp(bones[i].rotation.z, 0, 0.14)
        }
      }
    } else if (kind === 'fiend') {
      model.heat?.(life)
      if (model.blaze) model.blaze.visible = life > 0.02
      if (model.furnace) model.furnace.intensity = life * 0.45
      if (model.weapon.power) model.weapon.power.visible = life > 0.04
      if (model.weapon.aura) model.weapon.aura.material.opacity = life * 0.4
      if (model.weapon.light) model.weapon.light.intensity = life * 1.6
    } else if (kind === 'bell') {
      const chestBody = rigidBody.get(world, bodyIds.get('chest')!)
      const asleep = age > 4 && life <= 0 && pelvBody.sleeping && (!chestBody || chestBody.sleeping)
      if (!asleep || !rag.bannerSettled) {
        model.animate?.(clockTime, 0, 0, life, true)
        rag.bannerSettled = asleep
      }
      if (model.weapon.swing && rag.censerBodyId !== undefined) {
        const cb = rigidBody.get(world, rag.censerBodyId)
        if (cb && (!cb.sleeping || !asleep)) {
          // Convert unshifted world censer position directly into root-local space (immune to originElevation shifts)
          model.weapon.swing(V_TMP3.set(cb.position[0] - rootX, cb.position[1] - rootY, cb.position[2] - rootZ))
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
    if (rag.censerConstraint) distanceConstraint.remove(world, rag.censerConstraint)
    if (rag.censerBodyId !== undefined) {
      const cb = rigidBody.get(world, rag.censerBodyId)
      if (cb) rigidBody.remove(world, cb)
    }
    if (rag.weapon) {
      const wb = rigidBody.get(world, rag.weapon.bodyId)
      if (wb) rigidBody.remove(world, wb)
      const w = rag.weapon
      w.origParent.add(w.node)
      w.node.position.copy(w.origPos)
      w.node.quaternion.copy(w.origQuat)
      w.node.scale.copy(w.origScale)
      if (w.tipNode && w.tipOrigParent) {
        w.tipOrigParent.add(w.tipNode)
        w.tipNode.position.copy(w.tipOrigPos!)
        w.tipNode.quaternion.copy(w.tipOrigQuat!)
        w.tipNode.scale.copy(w.tipOrigScale!)
      }
    }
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
    rag.model.root.updateMatrixWorld(true)
    this.active.delete(slotKey)
    this.snapshots.delete(slotKey)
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

  /** Helper for tests: read world-space detached melee weapon body position of an active ragdoll. */
  weaponPosition(slotKey: string): Vector3 | null {
    const rag = this.active.get(slotKey)
    if (!rag?.weapon) return null
    const b = rigidBody.get(this.physics.world, rag.weapon.bodyId)
    return b ? new Vector3(b.position[0], b.position[1], b.position[2]) : null
  }
}
