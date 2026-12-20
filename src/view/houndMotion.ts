import { Color, type Object3D } from 'three'
import { hound } from '../art/hound.ts'
import type { Materials } from '../art/materials.ts'
import { tau } from '../art/model.ts'
import type { Duel } from '../game/duel.ts'
import { angleDelta, bearing, clamp, distance, lerp, ramp } from '../game/math.ts'
import { attacks, staggerDuration, type Attack } from '../game/moves.ts'
import { descent, steps } from '../game/stairs.ts'

export function createHound(scene: Object3D, m: Materials, clock: { value: number }, slot = 0) {
  const { model, target, jaw, glass, flare, tip, tail } = hound(scene, m, slot)
  const tint = new Color([0xffffff, 0x98d5ff, 0xff955e][slot])
  const paws = [model.left, model.right, ...model.legs]
  const plants = paws.map(() => ({ x: 0, z: 0, yaw: 0, swing: 0, planted: false }))
  const lead = slot === 1 ? -1 : 1
  const tempo = slot === 1 ? 1.14 : slot === 2 ? .87 : 1
  let previous: Duel | undefined, attack: Attack | null = null
  let worldResets = 0
  let phase = 0, trot = 0, at = 0, forward = 1, right = 0
  let facing = 0, bank = 0, pivot = 0, attention = 0

  function update(duel: Duel, time: number, dt: number, endTime: number, f = duel.foes[slot]) {
    const t = time * tempo + slot * .637
    // Resting at a lantern respawns the pack in the same world.
    if (duel !== previous || duel.worldResets !== worldResets) {
      previous = duel
      worldResets = duel.worldResets
      phase = trot = bank = pivot = 0
      for (const plant of plants) plant.planted = false
      facing = f.yaw
      attention = f.alerted ? 1 : 0
      forward = 1
      right = 0
      attack = null
    }
    // Freeze an interrupted strike and drop out of it, even halfway through a spin.
    const dead = f.health <= 0
    const down = dead || f.stun > 0
    // Each animal lifts its head quickly when it notices the hunter, then
    // returns to scenting slowly once the pursuit ends.
    if (!dead) attention = clamp(attention + dt * (f.alerted || f.attack ? 1 / .15 : -1 / .62))
    const resting = ramp(1, 0, attention)
    const stagger = staggerDuration - f.stun
    const age = dead ? endTime + (f.stun > 0 ? Math.min(stagger, .31) : 0) : stagger
    if (!down) {
      attack = f.attack
      if (attack) at = f.time + endTime - attacks[attack].contact
    }
    const weight = down ? 1 - ramp(0, .245, age) : 1
    const fall = down ? ramp(0, .31, age) * (dead ? 1 : 1 - ramp(1.13, staggerDuration, age)) : 0
    const collapse = dead ? ramp(.31, .71, age) : 0
    const flinch = down ? 0 : Math.sin(Math.PI * f.flinch / .24)
    const breath = Math.sin(t * 3.4) * (1 - collapse)
    const walking = !attack && !down && !duel.result
    const speed = walking ? Math.hypot(f.vx, f.vz) : 0
    const spin = dt && walking ? clamp(angleDelta(facing, f.yaw) / dt, -5.7, 5.7) : 0
    facing = f.yaw
    bank = lerp(bank, spin / 5.7, 1 - Math.exp(-dt * 10))
    // Drive in-place turns by the distance the paws travel around the hips.
    const pace = Math.hypot(speed, .84 * spin)
    // Leave stair contacts to the tread solver.
    const stair = duel.inWorld && [steps, descent].find(s => Math.abs(f.x - s.x) < s.width / 2 + .65)
    const overlap = stair ? ramp(.65, 0, Math.abs(f.x - stair.x) - stair.width / 2) : 0
    const stairs = stair ? overlap * ramp(-1.75, -.44, Math.min(f.z - stair.z1, stair.z2 - f.z)) : 0
    const patrol = walking ? resting * (1 - ramp(0, .2, stairs)) : 0
    const cos = Math.cos(f.yaw), sin = Math.sin(f.yaw)
    // The outer hounds circle with jaws facing in. Shorten lateral strides
    // and widen the stance so the paws never cross under the ribcage.
    if (pace > .1) {
      const blend = trot ? 1 - Math.exp(-dt * 22) : 1
      forward = lerp(forward, (f.vx * sin - f.vz * cos) / pace, blend)
      right = lerp(right, (f.vx * cos + f.vz * sin) / pace, blend)
      pivot = lerp(pivot, spin / pace, blend)
    }
    const stepLength = (.77 - .26 * Math.abs(right) - (.17 + .11 * patrol) * Math.abs(pivot))
      / Math.sqrt(tempo) * (1 - .14 * patrol)
    // Slow stalking shortens both the stride and the cadence. Their product
    // must still equal ground speed during the planted half of the cycle.
    const amount = Math.sqrt(clamp(pace / 1.8))
    const last = Math.floor(phase)
    if (amount) phase += dt * pace / (stepLength * amount)
    trot = lerp(trot, amount, 1 - Math.exp(-dt * 15))
    const strideWave = trot * Math.sin(Math.PI * phase) * (1 - .29 * patrol)
    const stalk = Math.min(1, Math.abs(right) * trot + Math.abs(bank))

    let crouch = 0, spring = 0, snap = 0, gape = 0, turn = 0, lash = 0
    let launch = 0, brace = 0, recoil = 0, twist = 0
    const pulse = (a: number, b: number, c: number, d: number) =>
      weight * ramp(a, b, at) * (1 - ramp(c, d, at))
    if (attack === 'pounce') {
      // Fold the hindquarters, throw the shoulders first, then drive off
      // with the hind feet. The spine dives before the hips hit the ground.
      crouch = pulse(-.87, -.55, -.48, -.365)
      launch = pulse(-.52, -.393, -.314, -.115)
      spring = Math.sin(Math.PI * clamp((at + .455) / .52)) * weight
      gape = pulse(-.493, -.33, -.09, .013)
      snap = pulse(-.212, .012, .07, .53)
      brace = pulse(-.09, .078, .124, .333)
      recoil = pulse(.12, .3, .346, .69)
      twist = -.18 * crouch + .12 * launch - .15 * recoil
    } else if (attack === 'maul') {
      crouch = pulse(-.52, -.29, -.21, -.06)
      gape = pulse(-.43, -.23, -.117, .013)
      snap = pulse(-.171, .019, .08, .49)
      brace = pulse(-.013, .063, .097, .22)
      recoil = pulse(.075, .211, .28, .61)
      twist = -.4 * pulse(-.52, -.231, -.16, 0) + .345 * pulse(0, .119, .22, .51)
    } else if (attack === 'tail') {
      crouch = pulse(-.76, -.45, -.29, -.12)
      lash = pulse(-.59, -.27, .22, .62)
      const sweep = tau * ramp(-.29, .29, at)
      turn = lead * angleDelta(0, sweep) * weight
      twist = -.51 * crouch + .44 * lash + .17 * pulse(.23, .33, .36, .645)
      brace = pulse(.2, .296, .34, .56)
    }
    const warning = attack && !down ? pulse(-.42, -.21, .012, .17) : 0
    flare.material.opacity = attack === 'tail' ? 0 : warning
    tail.flare.material.opacity = attack === 'tail' ? warning : 0
    flare.visible = flare.material.opacity > 0
    tail.flare.visible = tail.flare.material.opacity > 0
    model.weapon.tip = attack === 'tail' ? tail.tip : tip
    const pulseLight = .15 * Math.sin(clock.value * 4.9 + slot)
    glass.color.copy(tint).multiplyScalar((1.58 - .68 * resting + pulseLight + warning * 3) * (1 - collapse))

    const hop = .21 * Math.sin(Math.PI * ramp(-.29, .29, at)) * lash
    const lift = .588 * spring + hop
    // Stair IK already lowers the hips over the supporting feet. Reserve
    // clearance for the jaws, hanging chains and tail across several treads.
    const landing = stair ? overlap * ramp(2.9, .72, Math.abs(f.z - (stair.rise > 0 ? stair.z1 : stair.z2))) : 0
    // Rock onto the haunches and turn the muzzle aside as the hunter closes.
    // This starts before hit-stop, but releases for the hound's own strike.
    const crowd = ramp(2.55, 1.85, distance(f, duel.hero)) * ramp(.44, .94, Math.cos(f.yaw - bearing(f, duel.hero)))
    const tuck = crowd * (attack ? 1 - pulse(-.34, -.15, .09, .38) : 1) * (1 - collapse) * (1 - crouch)
    const reaction = down ? age : attack ? f.time : 0
    const sniff = resting * (1 - ramp(0, .12, reaction)) * (1 - .48 * trot) * (1 - crowd) * (1 - stairs)
    const load = strideWave * .06 - .067 * bank + lead * (.09 * crouch - .087 * brace + .12 * flinch)
    const height = 1.105 + .017 * breath - .11 * stalk - (.078 - .034 * patrol) * trot * Math.cos(Math.PI * phase) ** 2
      - (attack === 'pounce' ? .299 : .234) * crouch - .117 * snap - .158 * brace + .05 * recoil
      + stairs * (.175 * crouch + .143 * brace + .12 * fall) + .063 * landing * crouch
      - .414 * fall - .21 * collapse - .047 * tuck * (1 - fall)
    const shift = .247 * crouch - .397 * snap + .115 * recoil + .118 * flinch - .086 * launch + .202 * tuck
    model.root.position.set(f.x, 0, f.z)
    model.root.rotation.y = turn - f.yaw
    model.pelvis.position.set(load, height + lift, .39 + shift)
    model.chest.rotation.set(
      -.086 + .019 * breath - .096 * stalk - .145 * crouch + .283 * launch - .095 * brace
        + .103 * recoil + .137 * flinch - .071 * fall + .135 * collapse - .128 * sniff,
      .12 * strideWave - .19 * bank + lead * (twist + .05 * snap),
      .098 * strideWave - .226 * bank + lead * (.148 * twist - .267 * flinch) - .2 * fall - .63 * collapse, 'YXZ')
    model.head.rotation.set(
      -.172 + .415 * gape + .177 * flinch + .114 * snap + .144 * fall + .09 * stalk - .147 * recoil - .112 * tuck
        - (.243 + .052 * Math.sin(8.4 * t)) * sniff,
      .105 * Math.sin(t * 1.63) * (1 - snap) * (1 - fall) * (1 - .82 * tuck)
        - model.chest.rotation.y - .23 * bank * patrol + lead * (.264 * recoil + .14 * flinch + .49 * tuck),
      .14 * Math.sin(t * 1.1) * (1 - fall) + lead * (.65 * snap - .32 * recoil) - .32 * fall, 'YXZ')
    jaw.rotation.x = -.032 - .025 * breath - (attack === 'maul' ? .645 : .89) * gape - .137 * flinch - .145 * recoil

    function touch(plant: typeof plants[number], x: number, z: number, yaw: number) {
      plant.x = f.x + cos * x - sin * z
      plant.z = f.z + cos * z + sin * x
      plant.yaw = f.yaw - yaw
      plant.swing = 0
      plant.planted = true
    }

    // Alternate diagonals at a trot. Patrols place each paw independently below.
    let landingSide = 0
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
      // The leading claw takes the impact first. The trailing pair reaches
      // forward under the belly while both shoulders absorb the landing.
      let flight = 0
      if (attack === 'pounce') {
        const start = front ? -.483 : -.416
        const end = (front ? -.023 : .085) + (side === lead ? 0 : .026)
        flight = Math.sin(Math.PI * clamp((at - start) / (end - start))) * weight
      }
      const span = (front ? .29 : .22) + .141 * flight + .26 * fall + .15 * Math.abs(right) * trot
        + .122 * Math.abs(pivot) * patrol * trot
      const x = side * span - stride * right
      const stance = (1 - trot) * (1 - flight) * side * (front ? .102 : -.179)
      const reach = front ? -.57 + .164 * side * lead : .61 - .18 * side * lead - .96 * ramp(-.264, .02, at)
      const z = (front ? -.66 : .58) + travel + stance + reach * flight
      let rotation = pivot * stride
      const c = Math.cos(rotation), s = Math.sin(rotation)
      let px = c * x + s * z, pz = c * z - s * x
      // On patrol keep the actual footprint until the body moves past it.
      // Step over to a spot just ahead, leaving the other paw supporting
      // the shoulders or hips. An abrupt stop still finishes the last step.
      const plant = plants[i]
      if (!patrol) {
        plant.planted = false
        plant.swing = 0
      } else {
        if (!plant.planted || distance(plant, f) > 1.5) touch(plant, px, pz, rotation)
        const dx = plant.x - f.x, dz = plant.z - f.z
        let ax = cos * dx + sin * dz, az = cos * dz - sin * dx, angle = angleDelta(plant.yaw, f.yaw)
        const hip = front ? -.66 : .58
        const drift = Math.hypot(ax - side * span, az - hip)
        if (plant.swing || (!plants[i ^ 1].swing && (drift > .255 || side * ax < .192))) {
          plant.swing += dt * (3.9 + 1.95 * pace + .6 * Math.abs(spin)) * Math.sqrt(tempo)
          const blend = ramp(0, 1, plant.swing)
          const ahead = (.235 - .058 * Math.abs(pivot)) * trot
          const yaw = -pivot * ahead
          const u = side * span + right * ahead, v = hip - forward * ahead
          ax = lerp(ax, Math.cos(yaw) * u + Math.sin(yaw) * v, blend)
          az = lerp(az, Math.cos(yaw) * v - Math.sin(yaw) * u, blend)
          angle = lerp(angle, yaw, blend)
          if (plant.swing > .996) {
            touch(plant, ax, az, angle)
            if (!front) landingSide = side
          }
        }
        up = lerp(up, .5 * Math.sin(Math.PI * plant.swing), patrol)
        px = lerp(px, ax, patrol)
        pz = lerp(pz, az, patrol)
        rotation = lerp(rotation, angle, patrol)
      }
      const y = .105 - height - lift + .19 * up + (front ? 1.16 : .701) * flight + .54 * hop
      paw.pose([px - load, y, pz - .39 - shift], [side * .19, 0, front ? 1 : -1],
        [-.43 * up - .79 * flight - .87 * hop, rotation - side * .108, 0])
    }

    // Absolute segment slopes define the droop. Straighten the vertebrae
    // horizontally during the whip so the tip clears the road at full reach.
    const trail = .78 * bank + .17 * strideWave + lead * (.82 * twist - .6 * recoil)
    let pitch = 0, yaw = 0
    for (const [i, bone] of tail.bones.entries()) {
      const u = i / (tail.bones.length - 1)
      const wave = Math.sin(t * 3.6 - u * 4.5) * (1 - fall)
      const slope = .15 + .76 * Math.sin(Math.PI * u) - .53 * ramp(.62, 1, u)
      const ripple = attack === 'pounce' ? pulse(-.5 + u * .22, -.362 + u * .22, -.24 + u * .2, .15 + u * .2) : 0
      const bend = lerp(slope * (height - .21 - .21 * stairs) - .47 * ripple - .2 * crouch, .254, lash) - .235 * landing
      const sway = ((.26 + .55 * u) * wave + trail * (1 - u * .68)) * (1 - lash) + .65 * u * lash * Math.sin(turn)
      bone.rotation.set(bend - pitch, sway - yaw, 0, 'YXZ')
      pitch = bend
      yaw = sway
    }
    // Footstep sounds and water ripples follow the hind paws (model.legs).
    if (patrol > .5) return landingSide
    return pace && last !== Math.floor(phase) ? (Math.floor(phase) % 2 ? -1 : 1) : 0
  }
  return { model, target, update }
}
