import { Euler, Group, Quaternion, Vector3, type Object3D } from 'three'
import { clamp } from '../game/math.ts'
import { group, type XYZ } from './model.ts'

const down = new Vector3(0, -1, 0)
const rotation = new Euler()
const inverse = new Quaternion()
const direction = new Vector3()
const elbow = new Vector3()
const origin = new Vector3()

// Solve against a pole vector so the elbows and knees keep bending the right way.
// Targets and terminal orientations are relative to the pelvis, including for arms.
export class Limb {
  upper: Group
  lower: Group
  end: Group
  private a: number
  private b: number
  private parent: Group | null

  constructor(root: Group, pivot: XYZ, lengths: [number, number], onChest: boolean) {
    this.parent = onChest ? root : null
    this.a = lengths[0]
    this.b = lengths[1]
    this.upper = group(root, ...pivot)
    this.lower = group(this.upper, 0, -this.a, 0)
    this.end = group(this.lower, 0, -this.b, 0)
  }

  pose(target: XYZ, pole: XYZ, angles: XYZ, order: Euler['order'] = 'YXZ') {
    origin.copy(this.upper.position)
    if (this.parent) origin.applyQuaternion(this.parent.quaternion).add(this.parent.position)
    direction.set(...target).sub(origin)
    const d = clamp(direction.length(), Math.abs(this.a - this.b) + 0.001, this.a + this.b - 0.0001)
    direction.normalize()
    const along = (this.a * this.a - this.b * this.b + d * d) / (2 * d)
    const bend = Math.sqrt(Math.max(0, this.a * this.a - along * along))
    elbow.set(...pole)
    elbow.addScaledVector(direction, -direction.dot(elbow)).normalize().multiplyScalar(bend)
    elbow.addScaledVector(direction, along)
    direction.multiplyScalar(d).sub(elbow)
    this.upper.quaternion.setFromUnitVectors(down, elbow.normalize())
    this.lower.quaternion.setFromUnitVectors(down, direction.normalize())
    this.end.quaternion.setFromEuler(rotation.set(...angles, order))
    this.end.quaternion.premultiply(inverse.copy(this.lower.quaternion).invert())
    this.lower.quaternion.premultiply(inverse.copy(this.upper.quaternion).invert())
    if (this.parent) this.upper.quaternion.premultiply(inverse.copy(this.parent.quaternion).invert())
  }
}

export function rig(scene: Object3D, shoulders: XYZ, arms: [number, number], hips: number,
  legs: [number, number], neck: XYZ) {
  const root = group(scene)
  const pelvis = group(root)
  const chest = group(pelvis)
  const head = group(chest, ...neck)
  const arm = (sign: number) => new Limb(chest, [shoulders[0] * sign, shoulders[1], shoulders[2]], arms, true)
  const leg = (sign: number) => new Limb(pelvis, [sign * hips, 0, 0], legs, false)
  return { root, pelvis, chest, head, left: arm(-1), right: arm(1), legs: [leg(-1), leg(1)] }
}

export type Rig = ReturnType<typeof rig>
