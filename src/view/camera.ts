import { Vector3, type PerspectiveCamera } from 'three'
import { angleDelta, bearing, clamp, distance, lerp, offset, ramp } from '../game/math.ts'
import { attacks, hall, type Action } from '../game/moves.ts'
import type { Duel } from '../game/duel.ts'

const up = new Vector3(0, 1, 0)

/** Lock-on framing. Swing farther to the side at close range so the hero does not
 * cover the fiend's hands. The first input eases from the low shoulder view. */
export class ChaseCamera {
  private yaw = 0
  private close = 0
  private combat = 0
  private rise = 0
  private pack = 0
  private selected?: Duel['fiend']
  private last: Duel | undefined
  private shake = 0
  private impactAge = 0
  private strike?: Action
  private locked = true
  private transition = 0
  private readonly from = new Vector3()
  private readonly previous = new Vector3()
  private previousYaw = 0
  private previousPitch = 0
  private fromYaw = 0
  private fromPitch = 0
  private fromFov = 0
  private turn = 0
  reducedMotion = false
  district = false

  kick(size: number, action?: Action) {
    if (size < this.shake) return
    this.shake = size
    this.impactAge = 0
    this.strike = action
  }

  update(camera: PerspectiveCamera, duel: Duel, dt: number, t: number, endTime: number, opening = 0) {
    const h = duel.hero, f = duel.fiend
    const target = bearing(h, f)
    const turnTime = duel.foes.length > 1 ? .35 : .26
    if (this.last !== duel) {
      const blend = this.district && this.last && distance(this.last.hero, h) < 1.1
      this.last = duel
      this.shake = 0
      this.yaw = target
      this.selected = f
      this.pack = 0
      this.close = this.combat = this.rise = 0
      if (!blend) this.locked = duel.locked
      this.transition = 0
    }
    if (this.locked !== duel.locked || (duel.locked && this.selected !== f)) {
      this.selected = f
      this.locked = duel.locked
      // Retargeting reapplies Sightline's rail correction. Releasing lock
      // instead needs the final on-screen direction to avoid a jump.
      this.fromYaw = duel.locked ? this.previousYaw : camera.rotation.y
      this.fromPitch = this.previousPitch
      this.fromFov = camera.fov
      this.turn = 0
      this.from.copy(this.previous).applyAxisAngle(up, -this.fromYaw)
      this.transition = this.reducedMotion ? 0 : turnTime
      this.yaw = target
    }
    if (duel.locked) this.follow(camera, duel, dt, endTime)
    else {
      this.pack = 0
      this.free(camera, duel, t, opening)
    }
    if (this.transition > 0) {
      this.transition -= dt
      const weight = ramp(0, turnTime, this.transition)
      // Blend in shoulder space. A straight line between opposite views would
      // take the lens through the player when a foe approaches from behind.
      const eye = camera.position
      eye.x -= h.x
      eye.z -= h.z
      eye.applyAxisAngle(up, -camera.rotation.y).lerp(this.from, weight)
      this.turn += angleDelta(this.fromYaw + this.turn, camera.rotation.y)
      camera.rotation.y = this.fromYaw + this.turn * (1 - weight)
      camera.rotation.x = lerp(camera.rotation.x, this.fromPitch, weight)
      camera.fov = lerp(camera.fov, this.fromFov, weight)
      eye.applyAxisAngle(up, camera.rotation.y)
      eye.x += h.x
      eye.z += h.z
    }
    this.shake *= Math.exp(-dt * 13)
    this.impactAge += dt
    // Clear the exterior wall if the shoulder camera travels outside the nave.
    const over = camera.position
    // Save the requested orbit before Sightline pulls it in. Starting a
    // switch from the adjusted pose would apply that correction twice.
    this.previous.set(over.x - h.x, over.y, over.z - h.z)
    this.previousYaw = camera.rotation.y
    this.previousPitch = camera.rotation.x
    camera.near = this.district ? 0.065 : Math.max(0.065, (Math.abs(over.x) - 8.3 * hall.width) * 1.4,
      (Math.abs(over.z) - 10.54 * hall.length) * 1.4)
    camera.updateProjectionMatrix()
  }

  private free(camera: PerspectiveCamera, duel: Duel, t: number, opening: number) {
    const { hero, viewYaw, viewPitch } = duel
    const narrow = 1 - ramp(0.45, 1.35, camera.aspect)
    const back = 4.57 + narrow * 0.86
    const focus = offset(hero, viewYaw + Math.PI / 2, 0.73 - narrow * 0.39)
    const over = offset(focus, viewYaw, -back * Math.cos(viewPitch))
    const trauma = this.reducedMotion ? 0 : this.shake
    const height = Math.max(0.48, 1.36 + back * Math.sin(viewPitch))
    // Leave room for both spires until the view settles onto the hose.
    camera.fov = 61 + 10 * narrow + trauma * 18 + (this.reducedMotion ? 0 : 8 * (1 - narrow) * opening)
    camera.position.set(over.x, height + trauma * Math.sin(t * 105), over.z)
    camera.rotation.set(-viewPitch + trauma * 0.43 * Math.cos(t * 119), -viewYaw, 0, 'YXZ')
  }

  private follow(camera: PerspectiveCamera, duel: Duel, dt: number, endTime: number) {
    const h = duel.hero, f = duel.fiend
    const target = bearing(h, f)
    const d = distance(h, f)
    const damp = 1 - Math.exp(-dt * 8.6)
    // Distant patrols, sleeping foes and enemies behind walls must not
    // widen the view. Ease out as the nearest flanker approaches.
    let flanked = 0
    for (const foe of duel.foes) {
      if (foe === f || foe.health <= 0) continue
      const range = distance(h, foe)
      if (range < 10 && (!duel.inWorld || (foe.alerted && duel.targetable(foe)))) {
        flanked = Math.max(flanked, ramp(10, 7, range))
      }
    }
    this.pack = lerp(this.pack, flanked, 1 - Math.exp(-dt * 5))
    const pack = ramp(0, 1, this.pack)
    this.yaw += angleDelta(this.yaw, target) * damp
    this.close = lerp(this.close, ramp(5.1, 1.26, d), damp)
    // Keep the mace in shot if the player rushes forward during the opening.
    this.combat = Math.max(this.combat, ramp(0.43, 1.57, duel.elapsed), ramp(5.22, 1.88, d))
    const combat = this.district ? 1 : this.combat
    // Anticipate the overhead arc so the flare remains visible until the downswing.
    const overhead = f.attack === 'leap' || f.attack === 'lash'
    const at = f.time - (f.attack === 'lash' ? attacks.lash.contact : attacks.leap.contact)
    const jump = overhead && !duel.result ? ramp(-1.14, -0.67, at) * (1 - ramp(-0.29, 0.04, at)) : 0
    this.rise = lerp(this.rise, jump, damp)
    const rise = this.rise * ramp(7.5, 3, d)
    const near = this.close
    const narrow = 1 - ramp(0.47, 1.52, camera.aspect)
    const portrait = 1 - ramp(0.54, 1, camera.aspect)
    const flail = duel.kind === 'bell' && !this.reducedMotion ? rise : 0
    const defeat = duel.result === 'lose' ? ramp(0, 2, endTime) : 0
    // Offset the two silhouettes in melee. Smaller opponents can share a
    // tighter view until flankers need the edges of a phone screen.
    const side = lerp(1.81 - narrow * .93, 1.8 + near * (duel.regular ? 1.42 : 1.7) - narrow * .69, combat)
      - pack * portrait * .72
    const back = lerp(3.39 + narrow * 1.25,
      4.82 - near * (duel.regular ? 2.64 : 2.33) + portrait + flail * (.65 + portrait), combat)
      + pack * (.78 + portrait * 2.72)
    const over = offset(offset(h, this.yaw, -back), this.yaw + Math.PI / 2, side)
    const height = lerp(1.65 + narrow * .47, 2.35 + .23 * near + portrait * .53, combat) - defeat * .46 + pack * 1.02
    const bossAngle = bearing(over, f)
    const separation = angleDelta(bearing(over, h), bossAngle)
    const centre = clamp(separation * 0.43, 0.035, 0.156)
    // On phones, aim just past the nearest hound to leave room on the
    // right for the other runners as the camera swings out to the side.
    const yaw = bossAngle - lerp(.095 - narrow * .041, centre, combat) * (1 - pack * (.5 + portrait * near))
    const heroPitch = Math.atan2(height - 1.11 + defeat * 0.53, distance(over, h))
    const focus = duel.kind === 'bell' ? 2.36 : duel.kind === 'hound' ? .93
      : duel.kind === 'watch' || duel.kind === 'choir' ? 1.18 : 1.554
    const elevation = duel.height(f) - duel.height(h)
    const fiendPitch = Math.atan2(height - elevation - focus - rise * 0.68 - flail * .74, distance(over, f))
    const pitch = lerp(0.022 + narrow * 0.092, lerp(heroPitch, fiendPitch, 0.56) + 0.005, combat)
    // Follow the cut through contact, rebound once, then settle. The
    // direction and timing of a hit shouldn't depend on the world clock.
    const swing = this.strike === 'light' ? 1 : this.strike === 'return' ? -1 : 0
    const impulse = this.reducedMotion ? 0 : this.shake * (1 - 1.65 * ramp(0, swing ? .078 : .12, this.impactAge))
    const tilt = swing ? -.08 : this.strike ? -.34 : .29
    camera.fov = lerp(53, duel.regular ? 56 + 1.5 * near : 59 + 5.5 * near, combat)
      + 11 * narrow + lerp(9, 8 * pack - 2, combat) * portrait + rise * 5
    if (duel.kind === 'bell') camera.fov += 5 * near + flail * 4
    camera.fov += pack * 8 + impulse * (this.strike ? -7 : 7)
    camera.position.set(over.x, height, over.z)
    camera.rotation.set(-pitch + impulse * tilt, -yaw + impulse * swing * .31, 0, 'YXZ')
  }
}
