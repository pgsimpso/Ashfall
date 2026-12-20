import { Color, type Object3D } from 'three'
import { hound } from '../art/hound.ts'
import type { Materials } from '../art/materials.ts'
import { tau } from '../art/model.ts'
import type { Duel } from '../game/duel.ts'
import { angleDelta, clamp, lerp, ramp } from '../game/math.ts'
import { attacks, staggerDuration, type Attack } from '../game/moves.ts'

export function createHound(scene: Object3D, m: Materials, clock: { value: number }, slot = 0) {
  const { model, target, jaw, glass, flare, tip, tail } = hound(scene, m, slot)
  const tint = new Color([0xffffff, 0x98d5ff, 0xff955e][slot])
  const paws = [model.left, model.right, ...model.legs]
  let previous: Duel | undefined, attack: Attack | null = null
  let phase = 0, trot = 0, at = 0, forward = 1, right = 0

  function update(duel: Duel, time: number, dt: number, endTime: number) {
    const f = duel.foes[slot]
    const t = time + slot * .637
    if (duel !== previous) {
      previous = duel
      phase = trot = 0
      forward = 1
      right = 0
      attack = null
    }
    // Freeze an interrupted strike and drop out of it, even halfway through a spin.
    const dead = f.health <= 0
    const down = dead || f.stun > 0
    const age = dead ? endTime : staggerDuration - f.stun
    if (!down) {
      attack = f.attack
      if (attack) at = f.time + endTime - attacks[attack].contact
    }
    const weight = down ? 1 - ramp(0, .245, age) : 1
    const fall = down ? ramp(0, .31, age) * (dead ? 1 : 1 - ramp(1.13, staggerDuration, age)) : 0
    const collapse = dead ? ramp(.31, .71, age) : 0
    const flinch = down ? 0 : Math.sin(Math.PI * f.flinch / .24)
    const breath = Math.sin(t * 3.4)
    const speed = attack || down || duel.result ? 0 : Math.hypot(f.vx, f.vz)
    // The outer hounds circle with jaws facing in. Shorten lateral strides
    // and widen the stance so the paws never cross under the ribcage.
    if (speed > .1) {
      const c = Math.cos(f.yaw), s = Math.sin(f.yaw)
      const blend = trot ? 1 - Math.exp(-dt * 22) : 1
      forward = lerp(forward, (f.vx * s - f.vz * c) / speed, blend)
      right = lerp(right, (f.vx * c + f.vz * s) / speed, blend)
    }
    const stepLength = .77 - .26 * Math.abs(right)
    const last = Math.floor(phase)
    phase += dt * speed / stepLength
    trot = lerp(trot, clamp(speed / 1.8), 1 - Math.exp(-dt * 15))

    let crouch = 0, spring = 0, snap = 0, gape = 0, turn = 0, lash = 0
    const pulse = (a: number, b: number, c: number, d: number) =>
      weight * ramp(a, b, at) * (1 - ramp(c, d, at))
    if (attack === 'pounce') {
      crouch = pulse(-.87, -.57, -.48, -.3)
      spring = Math.sin(Math.PI * clamp((at + .48) / .48)) * weight
      gape = pulse(-.53, -.32, -.091, .006)
      snap = pulse(-.22, .014, .13, .68)
    } else if (attack === 'maul') {
      crouch = pulse(-.52, -.29, -.21, -.06)
      gape = pulse(-.43, -.23, -.117, .013)
      snap = pulse(-.19, .025, .12, .58)
    } else if (attack === 'tail') {
      crouch = pulse(-.76, -.45, -.29, -.12)
      lash = pulse(-.59, -.27, .22, .62)
      const spin = tau * ramp(-.29, .29, at)
      turn = angleDelta(0, spin) * weight
    }
    const warning = attack && !down ? pulse(-.42, -.21, .012, .17) : 0
    flare.material.opacity = attack === 'tail' ? 0 : warning
    tail.flare.material.opacity = attack === 'tail' ? warning : 0
    flare.visible = flare.material.opacity > 0
    tail.flare.visible = tail.flare.material.opacity > 0
    model.weapon.tip = attack === 'tail' ? tail.tip : tip
    const pulseLight = .15 * Math.sin(clock.value * 4.9 + slot)
    glass.color.copy(tint).multiplyScalar((1.58 + pulseLight + warning * 3) * (1 - collapse))

    const hop = .21 * Math.sin(Math.PI * ramp(-.29, .29, at)) * lash
    const lift = .63 * spring + hop
    const height = 1.105 + .011 * breath - .06 * trot * Math.cos(Math.PI * phase) ** 2
      - .24 * crouch - .167 * snap - .486 * fall - .21 * collapse
    const shift = .22 * crouch - .372 * snap
    model.root.position.set(f.x, 0, f.z)
    model.root.rotation.y = turn - f.yaw
    model.pelvis.position.set(0, height + lift, .39 + shift)
    model.chest.rotation.set(
      -.086 + .018 * breath - .185 * crouch + .226 * spring + .134 * flinch - .071 * fall + .135 * collapse,
      .061 * trot * Math.sin(Math.PI * phase) - .26 * crouch + .075 * snap + .25 * lash,
      -.207 * flinch - .2 * fall - .63 * collapse, 'YXZ')
    model.head.rotation.set(
      -.172 + .42 * gape + .177 * flinch + .154 * snap + .145 * fall,
      .12 * Math.sin(t * 1.63) * (1 - snap) - model.chest.rotation.y,
      .17 * Math.sin(t * 1.1) + .58 * snap - .32 * fall, 'YXZ')
    jaw.rotation.x = -.032 - .025 * breath - (attack === 'maul' ? .645 : .89) * gape - .137 * flinch

    // Alternating diagonals. In stance, cancel the body's exact forward travel.
    // The elbows fold back and the rear knees fold forward.
    for (const [i, paw] of paws.entries()) {
      const front = i < 2, side = i % 2 ? 1 : -1
      const pair = i === 0 || i === 3 ? 0 : 1
      const cycle = (phase + pair) % 2
      let up = Math.sin(Math.PI * Math.max(0, cycle - 1)) * trot
      const stride = (cycle <= 1 ? cycle - .5 : .5 - ramp(1, 2, cycle)) * stepLength * trot
      let travel = stride * forward
      if (attack === 'maul') {
        const step = clamp((at + .33) / .165 - pair)
        up += Math.sin(Math.PI * step) * weight
        travel += (ramp(-.33, 0, at) - ramp(0, 1, step)) * f.stride * weight
      }
      const span = (front ? .29 : .22) + .13 * spring + .26 * fall + .15 * Math.abs(right) * trot
      const x = side * span - stride * right
      const y = .105 - height + .195 * up + (front ? .527 : .186) * spring + .33 * hop
      const stance = (1 - trot) * (1 - spring) * side * (front ? .102 : -.179)
      const z = (front ? -1.05 : .19) + travel + stance - shift + (front ? -.612 : .51) * spring
      paw.pose([x, y, z], [side * .19, 0, front ? 1 : -1],
        [-.43 * up - .79 * spring, -side * .108, 0])
    }

    // Absolute segment slopes define the droop. Straighten the vertebrae
    // horizontally during the whip so the tip clears the road at full reach.
    let pitch = 0, yaw = 0
    for (const [i, bone] of tail.bones.entries()) {
      const u = i / (tail.bones.length - 1)
      const wave = Math.sin(t * 4 - u * 4.5)
      const slope = .15 + .76 * Math.sin(Math.PI * u) - .53 * ramp(.62, 1, u)
      const bend = lerp(slope * (height - .21) - .24 * spring, .254, lash)
      const sway = (.26 + .55 * u) * wave * (1 - lash) + .24 * u * lash * Math.sin(turn)
      bone.rotation.set(bend - pitch, sway - yaw, 0, 'YXZ')
      pitch = bend
      yaw = sway
    }
    return speed && last !== Math.floor(phase) ? (Math.floor(phase) % 2 ? -1 : 1) : 0
  }
  return { model, target, update }
}
