import { Group, PointLight, Vector3, type Scene } from 'three'
import type { Rig } from '../art/rig.ts'
import type { Actor } from './enemies.ts'
import type { Investigator } from '../art/investigator.ts'
import type { XYZ } from '../art/model.ts'
import type { Cue, Duel } from '../game/duel.ts'
import { clamp, distance, lerp, ramp, randomSource } from '../game/math.ts'
import { actions, attacks, isSweep } from '../game/moves.ts'
import type { Ripples } from './atmosphere.ts'
import type { ChaseCamera } from './camera.ts'
import { flame, halo } from './flame.ts'
import { Particles } from './particles.ts'
import { fireRings, Shockwave, soulFire, WeaponTrail } from './spells.ts'

const orange = 0xff912a, ice = 0x50c5ff, gold = 0xffca6c
const rnd = randomSource(9081)
const point = new Vector3()
const hand = new Vector3()
const blade = new Vector3()

export function makeEffects(scene: Scene, camera: ChaseCamera, time: { value: number },
  sources: XYZ[], ripples: Ripples, hero: Investigator) {
  const sparks = new Particles(scene)
  const axeTrail = new WeaponTrail(scene)
  const maceTrail = new WeaponTrail(scene, true)
  const blast = soulFire(scene)
  const blueRing = new Shockwave(scene, time, true)
  const drawFireRings = fireRings(scene, time)
  const light = new PointLight(0xff902c, 0, 6)
  const shatter = new PointLight(0x198cff, 0, 9)
  const smolder = new Group()
  const flare = halo(scene, [0, 0, 0], 0xff8e19, 1.62, 2)
  scene.add(light, smolder, shatter)
  for (let i = 0; i < 9; i++) {
    flame(smolder, [rnd() * 1.07 - 0.54, rnd() * 0.86, rnd() * 0.9 - 0.45],
      0.92, 1.43 + rnd() * 1.17, time, 349 * i)
  }
  const blank = new Vector3()
  let damage = 0, blue = 5, burstX = 0, burstZ = 0
  let previous: Duel | null = null
  let emberTime = 0, ashTime = 0

  function flash(at: Vector3, color: number, intensity: number) {
    light.color.setHex(color)
    light.intensity = intensity
    light.position.copy(at)
    flare.position.copy(at)
    flare.material.color.copy(light.color).multiplyScalar(1.27)
    flare.material.opacity = intensity / 7
  }

  function cue(event: Cue, duel: Duel) {
    if (!('at' in event)) return
    const { x, z } = event.at
    const at = point.set(x, 0.135, z)
    switch (event.kind) {
      case 'impact': {
        if (isSweep(event.attack) || event.attack === 'maul' || event.attack === 'jab') return
        if (event.attack === 'pounce') {
          sparks.burst(at, 52, 0x9ec5d8, 3.8, 11, .042, .48)
          ripples.spawn(x, z, 1.06)
          camera.kick(.044)
          return
        }
        sparks.burst(at, 118, orange, 7.2, 13, 0.061, 0.69)
        sparks.burst(at, 68, 0xfce7cd, 4.7, 13, 0.037, 0.39)
        ripples.spawn(x, z, 1.43)
        flash(at, 0xff6a27, 8)
        camera.kick(clamp(0.15 - distance(duel.hero, event.at) * 0.026, 0.02, 0.13))
        break
      }
      case 'strike':
        if (event.action === 'burst') return
        at.y = duel.kind === 'hound' ? .91 : duel.fiend.stun ? 1.135 : 1.51
        sparks.burst(at, 89, orange, 6.8, 8, 0.052, 0.6)
        sparks.burst(at, 35, gold, 4.5, 14, 0.089, 0.32)
        flash(at, 0xff8c24, 16)
        camera.kick(event.action === 'heavy' ? 0.091 : 0.048)
        break
      case 'damage':
        at.y = 1.02
        sparks.burst(at, 61, 0xff5015, 4.73, 7, 0.045, 0.48)
        flash(at, 0xff3e15, 4.6)
        damage = 1
        camera.kick(0.151)
        break
      case 'evade':
        sparks.burst(at, 38, ice, 3.7, 7, 0.034, 0.7)
        ripples.spawn(x, z, 0.78)
        break
      case 'heal':
        at.y = 0.88
        sparks.burst(at, 91, gold, 1.82, -1.3, 0.036, 1.2)
        flash(at, gold, 10)
        break
      case 'burst': {
        burstX = x
        burstZ = z
        blue = 0
        const target = duel.locked || duel.events.some(e => e.kind === 'strike' && e.action === 'burst')
          ? duel.fiend : { x: x + Math.sin(duel.hero.yaw) * actions.burst.reach, z: z - Math.cos(duel.hero.yaw) * actions.burst.reach }
        const dir = blank.set(target.x - x, 0, target.z - z)
        const range = Math.min(dir.length(), actions.burst.reach)
        dir.normalize()
        blast.position.set(x, 1.29, z).addScaledVector(dir, range - 0.26)
        shatter.position.copy(blast.position)
        sparks.burst(blast.position, 350, ice, 8.8, 3.77, 0.061, 1.54)
        sparks.burst(blast.position, 216, 0x168cff, 11.5, 1.7, 0.091, 0.74)
        hero.lamp.lamp.getWorldPosition(at)
        sparks.burst(at, 60, 0xa7fbff, 3.65, 2.7, 0.062, 0.74)
        camera.kick(0.123)
        break
      }
      case 'stagger':
        at.y = duel.kind === 'hound' ? 1 : 1.75
        sparks.burst(at, 104, blue < 0.5 ? ice : 0xff5211, 4.34, 5.1, 0.038, 0.9)
        break
      case 'rage':
      case 'win':
        at.y = 1.25
        sparks.burst(at, 184, 0xff4920, 5.34, -1.7, 0.041, 1.7)
        break
    }
  }

  function footfall(rig: Rig, step: number) {
    if (!step) return
    const boot = rig.legs[step === 1 ? 1 : 0].end
    boot.getWorldPosition(point)
    point.y = 0.043
    ripples.spawn(point.x, point.z, rig === hero ? 0.46 : 0.623)
    sparks.burst(point, rig === hero ? 12 : 22, 0x59788c, 1.8, 10, 0.02, 0.275)
  }

  function draw(duel: Duel, dt: number, endTime: number, actor?: Actor) {
    if (duel !== previous) {
      previous = duel
      damage = light.intensity = flare.material.opacity = 0
      blue = 5
      axeTrail.clear()
      maceTrail.clear()
      sparks.clear()
    }
    const h = duel.hero, f = duel.fiend, now = time.value
    damage *= Math.exp(-dt * 4.2)
    light.intensity *= Math.exp(-dt * 13)
    flare.material.opacity *= Math.exp(-dt * 18)
    blue += dt
    for (const event of duel.events) cue(event, duel)

    drawFireRings(duel)
    blueRing.show(burstX, burstZ, 0.35 + Math.sqrt(clamp(blue / 0.76)) * actions.burst.reach,
      1.24 * (1 - ramp(0.225, 1.16, blue)), 0.87)
    blast.visible = blue < 0.84
    blast.material.uniforms.progress.value = clamp(blue / 0.84)
    shatter.intensity = 33 * (1 - ramp(0.06, 0.745, blue)) ** 2
    if (blue < 0.4) shatter.position.lerpVectors(hero.lamp.lamp.getWorldPosition(point), blast.position, ramp(0, 0.146, blue))

    const striking = h.action && actions[h.action].step > 0 && h.action !== 'roll'
      && Math.abs(h.time - actions[h.action].contact) < 0.144 && !duel.result
    hero.axe.edge.getWorldPosition(blade)
    axeTrail.update(now, !!striking, hero.right.end.getWorldPosition(hand), blade)
    emberTime += dt
    while (emberTime > 0.017) {
      emberTime -= 0.017
      sparks.cinder(blade)
      if (striking) sparks.cinder(blade)
      if (h.action === 'roll') {
        point.set(h.x, 0.07, h.z)
        sparks.burst(point, 4, 0x628fb0, 2.36, 7.82, 0.034, 0.23)
      }
      if (f.phase === 2 && !duel.result) sparks.cinder(point.set(f.x + (rnd() - 0.5) * 1.2, 1.89, f.z))
      if (h.action === 'heal') sparks.cinder(hero.lamp.lamp.getWorldPosition(point))
    }
    const swinging = actor && !duel.result && f.attack && Math.abs(f.time - attacks[f.attack].contact) < 0.197
    if (swinging) {
      actor.model.weapon.tip.getWorldPosition(blade)
      actor.model.right.end.getWorldPosition(hand)
      // Keep the Keeper's ribbon on the ball, clear of the slack chain.
      if (duel.kind === 'bell') hand.lerp(blade, .64)
    }
    maceTrail.update(now, !!swinging && duel.kind !== 'hound', hand, blade)
    ashTime += dt
    while (ashTime > 0.012) {
      ashTime -= 0.012
      if (sources.length) sparks.cinder(point.set(...sources[Math.floor(rnd() * sources.length)]))
      if (swinging) sparks.cinder(blade)
      if (rnd() < 0.49) {
        point.set(h.x + rnd() * 13 - 6.5, 0.33 + rnd() * 5.4, h.z + rnd() * 20 - 10)
        const dust = sparks.emit(point, rnd() < 0.57 ? 0xff842a : 0xc0e2ff, 0.106 + rnd() ** 5 * 2.09,
          0.004 + rnd() * 0.012, 3 + rnd() * 3.44, -0.019, 0.016, 0.1)
        dust.velocity.set(0.08 + rnd() * 0.35, rnd() * 0.46 - 0.17, rnd() * 0.25)
      }
    }

    smolder.visible = duel.result === 'win' && endTime > 0.28 && endTime < 2.32
    if (smolder.visible) {
      smolder.position.set(f.x, -ramp(1.58, 2.3, endTime) * 3.12, f.z)
      const blaze = lerp(0, 22, ramp(0.32, 1.48, endTime)) * (1 - ramp(1.54, 2.32, endTime))
      light.color.setHex(0xff641b)
      light.position.set(f.x, 1.07, f.z)
      light.intensity = blaze
      if (endTime < 1.75) sparks.burst(light.position, Math.round(190 * dt), orange, 3.19, -1.4, 0.045, 1.36)
    }
    sparks.update(dt)
    return { hurt: damage * (camera.reducedMotion ? 0.35 : 1), flash: camera.reducedMotion ? 0 : 0.14 * Math.exp(-14 * blue) }
  }
  return { draw, footfall }
}
