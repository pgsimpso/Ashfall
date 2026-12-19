import type { PerspectiveCamera } from 'three'
import { angleDelta, bearing, clamp, distance, lerp, offset, ramp } from '../game/math.ts'
import type { Duel } from '../game/duel.ts'

/** Lock-on framing. Swing farther to the side at close range so the hero does not
 * cover the fiend's hands. The first input eases from the low shoulder view. */
export class ChaseCamera {
  private yaw = 0
  private close = 0
  private combat = 0
  private last: Duel | undefined
  private shake = 0
  reducedMotion = false

  kick(size: number) {
    this.shake = Math.max(this.shake, size)
  }

  update(camera: PerspectiveCamera, duel: Duel, dt: number, t: number, endTime: number) {
    const h = duel.hero, f = duel.fiend
    const target = bearing(h, f)
    const d = distance(h, f)
    if (this.last !== duel) {
      this.last = duel
      this.shake = 0
      this.yaw = target
      this.close = this.combat = 0
    }
    const damp = 1 - Math.exp(-dt * 8.6)
    this.yaw += angleDelta(this.yaw, target) * damp
    this.close = lerp(this.close, ramp(5.1, 1.26, d), damp)
    // Keep the mace in shot if the player rushes forward during the opening.
    this.combat = Math.max(this.combat, ramp(0.43, 1.57, duel.elapsed), ramp(5.22, 1.88, d))
    const combat = this.combat
    const near = this.close
    const narrow = 1 - ramp(0.47, 1.52, camera.aspect)
    const portrait = 1 - ramp(0.54, 1, camera.aspect)
    const defeat = duel.result === 'lose' ? ramp(0, 2, endTime) : 0
    const side = lerp(1.594 - narrow * 0.93, 1.48 + near * 1.18 - narrow * 0.57, combat)
    const back = lerp(2.149 + narrow * 1.25, 3.59 - near * 1.27 + portrait, combat)
    const over = offset(offset(h, this.yaw, -back), this.yaw + Math.PI / 2, side)
    const height = lerp(1.309 + narrow * 0.47, 1.93 + 0.7 * near + portrait * 0.79, combat) - defeat * 0.46
    const bossAngle = bearing(over, f)
    const separation = angleDelta(bearing(over, h), bossAngle)
    const centre = clamp(separation * 0.43, 0.035, 0.156)
    const yaw = bossAngle - lerp(0.095 - narrow * 0.041, centre, combat)
    const heroPitch = Math.atan2(height - 1.11 + defeat * 0.53, distance(over, h))
    const fiendPitch = Math.atan2(height - 1.554, distance(over, f))
    const pitch = lerp(0.022 + narrow * 0.092, lerp(heroPitch, fiendPitch, 0.56) + 0.005, combat)
    const trauma = this.reducedMotion ? 0 : this.shake
    this.shake *= Math.exp(-dt * 13)
    camera.fov = lerp(46, 53 + 5.5 * near, combat) + 11 * narrow + 9 * portrait + trauma * 21
    camera.position.set(over.x, height + trauma * Math.sin(t * 105), over.z)
    camera.rotation.set(-pitch + trauma * 0.51 * Math.cos(t * 119), -yaw + trauma * 0.27 * Math.sin(t * 92), 0, 'YXZ')
    // Slice away the backs of pillars when the camera is behind the arcade.
    const outer = Math.max(ramp(4.38, 5.61, Math.abs(over.x)), ramp(8.12, 9.4, Math.abs(over.z)))
    camera.near = lerp(0.065, Math.hypot(back, side) - 0.84, outer)
    camera.updateProjectionMatrix()
  }
}
