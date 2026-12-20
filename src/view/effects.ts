import { Group, PointLight, Vector3, type Object3D, type Scene } from 'three'
import type { Rig } from '../art/rig.ts'
import type { Actor } from './enemies.ts'
import type { Investigator } from '../art/investigator.ts'
import type { XYZ } from '../art/model.ts'
import type { Cue, Duel } from '../game/duel.ts'
import { bearing, clamp, distance, lerp, offset, ramp, randomSource } from '../game/math.ts'
import { actions, attacks, isRing, isSweep, knellDelay } from '../game/moves.ts'
import { floorAt } from '../game/layout.ts'
import { clearFraction, visible } from '../game/navigation.ts'
import type { Parish } from '../game/parish.ts'
import type { Ripples } from './atmosphere.ts'
import type { ChaseCamera } from './camera.ts'
import { flame, halo } from './flame.ts'
import { Particles } from './particles.ts'
import { fireRings, soulFire, WeaponTrail } from './spells.ts'

const orange = 0xff912a, ice = 0x50c5ff, gold = 0xffca6c
const rnd = randomSource(9081)
const point = new Vector3()
const hand = new Vector3()
const blade = new Vector3()
const direction = new Vector3()
const inward = new Vector3()
const adjustment = new Vector3()

export function makeEffects(scene: Scene, camera: ChaseCamera, time: { value: number },
  sources: XYZ[], ripples: Ripples, hero: Investigator, parish?: Parish) {
  // Store all trails and particles in map coordinates. Only their common
  // parent shifts vertically as the player changes elevation.
  const layer = new Group()
  scene.add(layer)
  const sparks = new Particles(layer)
  const axeTrail = new WeaponTrail(layer)
  const trails: WeaponTrail[] = []
  const blast = soulFire(layer)
  const drawFireRings = fireRings(layer, time, parish?.gates)
  const light = new PointLight(0xff902c, 0, 6)
  const shatter = new PointLight(0x198cff, 0, 9)
  const smolder = new Group()
  const flare = halo(layer, [0, 0, 0], 0xff8e19, 1.07, 2)
  layer.add(light, smolder, shatter)
  for (let i = 0; i < 9; i++) {
    flame(smolder, [rnd() * 1.07 - 0.54, rnd() * 0.86, rnd() * 0.9 - 0.45],
      0.92, 1.43 + rnd() * 1.17, time, 349 * i)
  }
  let damage = 0, blue = 5, burstScale = 1
  let previous: Duel | null = null
  let emberTime = 0, ashTime = 0

  function mapPosition(node: Object3D, out: Vector3) {
    node.getWorldPosition(out)
    out.y -= layer.position.y
    return out
  }

  function flash(at: Vector3, color: number, intensity: number) {
    if (intensity < light.intensity) return
    light.color.setHex(color)
    light.intensity = intensity
    light.position.copy(at)
    flare.position.copy(at)
    flare.material.color.copy(light.color).multiplyScalar(1.72)
    flare.material.opacity = intensity / (camera.reducedMotion ? 23 : 11)
  }

  function trace(trail: WeaponTrail, swinging: boolean, floor: number) {
    trail.update(time.value, swinging, blade, hand, camera.reducedMotion)
    if (trail.travel === 0 || camera.reducedMotion) return
    // Space embers by blade travel so they appear between frames too.
    const n = Math.min(20, Math.floor(trail.travel * 7 + rnd()))
    for (let i = 0; i < n; i++) {
      point.lerpVectors(trail.from, trail.to, (i + rnd()) / n)
      const p = sparks.emit(point, rnd() < .5 ? gold : 0xff5619, 4 + rnd() * 3,
        .013 + .017 * rnd(), .19 + rnd() * .45, 1.4, .028, 3.7)
      p.floor = floor
      p.velocity.set(rnd() - .5, rnd() * 1.52, rnd() - .5).addScaledVector(trail.velocity, .018 + .054 * rnd())
    }
  }

  function contact(at: Vector3, trail: WeaponTrail | undefined, yaw: number, onArmour = false) {
    inward.set(Math.sin(yaw), 0, -Math.cos(yaw))
    if (!trail?.travel) return inward
    // The nearest point on this frame's cut. Keep it close to the actual
    // victim even when one wide swing registers on several bodies.
    direction.copy(trail.velocity).normalize()
    const t = clamp(adjustment.subVectors(at, trail.from).dot(direction), 0, trail.travel)
    adjustment.copy(trail.from).addScaledVector(direction, t).sub(at)
    if (onArmour) {
      // Slide along the armour instead of flashing inside the body.
      adjustment.projectOnPlane(inward)
      at.addScaledVector(inward, -.1)
      direction.addScaledVector(inward, -1.28 * Math.max(0, direction.dot(inward))).normalize()
    }
    at.add(adjustment.clampLength(0, onArmour ? .32 : .4))
    return direction
  }

  function burst(duel: Duel) {
    blue = 0
    const { source, destination, floor } = blast
    const h = duel.hero
    mapPosition(hero.lamp.lamp, source)
    // Selection can already have changed if this cast killed its target.
    let strongest = 0
    burstScale = .58
    for (const hit of duel.events) {
      if (hit.kind !== 'strike' || hit.action !== 'burst' || hit.damage <= strongest) continue
      const foe = hit.foe ?? duel.fiend
      strongest = hit.damage
      floor.value = duel.height(foe)
      destination.set(hit.at.x, floor.value + (foe.kind === 'hound' ? .91 : 1.29), hit.at.z)
      burstScale = foe.kind === 'hound' ? .76 : foe.kind === 'watch' || foe.kind === 'choir' ? .88 : 1
    }
    if (!strongest) {
      // On a miss, trace to the edge of the floor so the bolt cannot jump
      // through a closed door or light up the far side of a wall.
      const yaw = duel.locked ? bearing(h, duel.fiend) : h.yaw
      const end = offset(h, yaw, actions.burst.reach)
      if (duel.inWorld && parish) {
        const t = clearFraction(h, end, parish.gates)
        end.x = lerp(h.x, end.x, t)
        end.z = lerp(h.z, end.z, t)
      } else duel.boundary(end, h)
      floor.value = duel.height(end)
      destination.set(end.x, floor.value + 1.29, end.z)
    }
    sparks.burst(destination, 138, ice, 8.8 * burstScale, 3.77, .051, 1.04, floor.value)
    sparks.burst(destination, 102, 0x168cff, 11.5 * burstScale, 1.7, .077, .74, floor.value)
    sparks.burst(source, 39, 0xa7fbff, 3.65, 2.7, .047, .74, duel.height(h))
    camera.kick(.095)
  }

  function cue(event: Cue, duel: Duel, actors: readonly (Actor | undefined)[]) {
    if (!('at' in event)) return
    const foe = event.foe ?? duel.fiend
    const at = point.set(event.at.x, 0, event.at.z)
    if (event.kind === 'impact') {
      // The wave expands from the caster. Chips, flash and ripples follow
      // the actual weapon head, including its shorter reach down stairs.
      const mace = foe.kind === 'fiend' && (event.attack === 'slam' || event.attack === 'leap')
      if (isRing(event.attack) || mace) {
        const actor = actors[duel.foes.indexOf(foe)]
        if (!actor) return
        mapPosition(actor.model.weapon.tip, at)
      }
      if (duel.inWorld && parish) {
        const t = clearFraction(foe, at, parish.gates)
        at.x = lerp(foe.x, at.x, t)
        at.z = lerp(foe.z, at.z, t)
      }
    }
    const { x, z } = at
    const floor = duel.height(event.kind === 'strike' ? foe : at)
    at.y = floor + .135
    switch (event.kind) {
      case 'impact': {
        if (isSweep(event.attack) || event.attack === 'maul' || event.attack === 'jab' || event.attack === 'harpoon') return
        const gap = distance(duel.hero, at)
        const close = gap < 6 && (!duel.inWorld || !parish || visible(duel.hero, at, parish.gates))
        if (event.attack === 'pounce') {
          sparks.burst(at, 52, 0x9ec5d8, 3.8, 11, .042, .48, floor)
          ripples.spawn(x, z, 1.06)
          if (close) camera.kick(.044)
          return
        }
        const radial = isRing(event.attack)
        const yaw = radial ? bearing(foe, at) : foe.yaw
        direction.set(Math.sin(yaw), .18, -Math.cos(yaw))
        sparks.impact(at, direction, floor, 'stone', !radial, camera.reducedMotion)
        ripples.spawn(x, z, 1.43)
        if (close) {
          flash(at, 0xff6a27, 8)
          camera.kick(clamp(0.15 - gap * 0.026, 0.02, 0.13))
        }
        break
      }
      case 'strike': {
        at.y = floor + (foe.kind === 'hound' ? .91 : foe.stun ? 1.135 : 1.51)
        if (event.action === 'burst') {
          if (distance(at, blast.destination) > .01) sparks.burst(at, 75, ice, 5.1, 4.5, .049, .74, floor)
          return
        }
        const material = foe.kind === 'hound' ? 'glass' : foe.kind === 'fiend' ? 'fire' : 'iron'
        const cut = contact(at, axeTrail, bearing(duel.hero, foe), true)
        sparks.impact(at, cut, floor, material, event.action === 'heavy' || event.action === 'cleave', camera.reducedMotion)
        flash(at, material === 'glass' ? 0x8cdfff : 0xffa644, 12)
        camera.kick(event.action === 'heavy' ? 0.091 : 0.048, event.action)
        break
      }
      case 'damage': {
        at.y = floor + 1.02
        const cut = contact(at, trails[duel.foes.indexOf(foe)], bearing(foe, at))
        sparks.impact(at, cut, floor, 'hurt', false, camera.reducedMotion)
        flash(at, 0xff3e15, 4.6)
        damage = 1
        camera.kick(0.151)
        break
      }
      case 'evade':
        sparks.burst(at, 38, ice, 3.7, 7, 0.034, 0.7, floor)
        ripples.spawn(x, z, 0.78)
        break
      case 'heal':
        at.y = floor + .88
        sparks.burst(at, 91, gold, 1.82, -1.3, 0.036, 1.2, floor)
        flash(at, gold, 10)
        break
      case 'burst':
        burst(duel)
        break
      case 'stagger':
        at.y = floor + (foe.kind === 'hound' ? 1 : 1.75)
        sparks.burst(at, 52, blue < .5 || foe.kind === 'hound' ? ice : 0xff5211, 4.34, 5.1, .038, .9, floor)
        break
      case 'rage':
      case 'win':
        at.y = floor + 1.25
        sparks.burst(at, 184, 0xff4920, 5.34, -1.7, 0.041, 1.7, floor)
        break
      case 'down':
        at.y = floor + (foe.kind === 'hound' ? .91 : 1.25)
        sparks.burst(at, 96, 0xff6020, 4.1, -2.2, .045, 1.32, floor)
        sparks.burst(at, 42, 0xffd985, 5.65, 9.6, .074, .84, floor)
        break
    }
  }

  function footfall(rig: Rig, step: number) {
    if (!step) return
    const boot = rig.legs[step === 1 ? 1 : 0].end
    boot.getWorldPosition(point)
    if (!ripples.spawn(point.x, point.z, rig === hero ? 0.46 : 0.623)) return
    const floor = parish ? floorAt(point, parish.gates) ?? parish.height : 0
    point.y = floor + .043
    sparks.burst(point, rig === hero ? 12 : 22, 0x59788c, 1.8, 10, 0.02, 0.275, floor)
  }

  function draw(duel: Duel, dt: number, endTime: number, actors: readonly (Actor | undefined)[]) {
    if (duel !== previous) {
      previous = duel
      damage = light.intensity = flare.material.opacity = 0
      blue = 5
      axeTrail.clear()
      trails.forEach(trail => trail.clear())
      sparks.clear()
    }
    const h = duel.hero
    const ground = duel.height(h), gates = duel.inWorld ? parish?.gates : undefined
    layer.position.y = -ground
    damage *= Math.exp(-dt * 4.2)
    light.intensity *= Math.exp(-dt * 19)
    flare.material.opacity *= Math.exp(-dt * 29)
    blue += dt

    // Leave the backswing clean. On victory the duel clock stops but the
    // animation plays through the cut, then lowers the axe.
    const swingTime = h.time + (duel.result === 'win' ? endTime : 0)
    const striking = h.action && actions[h.action].step > 0 && h.action !== 'roll' && duel.result !== 'lose'
      && swingTime > Math.max(.05, actions[h.action].contact - .12) && swingTime < actions[h.action].contact + .10
    if (striking) {
      // Tip and heel of the hot bevel, in halligan head coordinates.
      hero.axe.head.localToWorld(blade.set(.256, .123, 0))
      hero.axe.head.localToWorld(hand.set(.168, -.18, 0))
      blade.y += ground
      hand.y += ground
    }
    trace(axeTrail, !!striking, ground)
    mapPosition(hero.axe.edge, blade)
    emberTime += dt
    const embers = Math.floor(emberTime / .017)
    emberTime -= embers * .017
    for (let k = 0; k < embers; k++) {
      sparks.cinder(blade)
      if (h.action === 'roll') {
        point.set(h.x, ground + .07, h.z)
        sparks.burst(point, 4, 0x628fb0, 2.36, 7.82, 0.034, 0.23, ground)
      }
      if (h.action === 'heal') sparks.cinder(mapPosition(hero.lamp.lamp, point))
      if (!duel.result) for (const wave of duel.waves) {
        // Lift ash out of the wake, only on the arena side of the railing.
        for (let i = 0; i < wave.radius; i++) {
          const a = rnd() * Math.PI * 2, radius = wave.radius - .22
          const x = wave.x + Math.cos(a) * radius, z = wave.z + Math.sin(a) * radius
          point.set(x, 0, z)
          if (gates) {
            if (!visible(wave, point, gates)) continue
          } else {
            duel.boundary(point, wave)
            if (point.x !== x || point.z !== z) continue
          }
          const floor = duel.height(point)
          point.y = floor + .17
          const ash = sparks.emit(point, orange, 6.2, .025 + .022 * rnd(), .28 + .33 * rnd(), 5, .023)
          ash.floor = floor
          ash.velocity.set(rnd() - .5, 1.64 + rnd() * 3.32, rnd() - .5)
        }
      }
    }
    // A lock change must never join two unrelated weapon paths.
    for (let i = 0; i < duel.foes.length; i++) {
      const foe = duel.foes[i], actor = actors[i]
      const active = actor && foe.health > 0 && !duel.result
      const sinceHit = foe.attack ? foe.time - attacks[foe.attack].contact : Infinity
      const swinging = active && (Math.abs(sinceHit) < .197 ||
        (foe.attack === 'knell' && foe.phase === 2 && Math.abs(sinceHit - knellDelay) < .197))
      if (swinging) {
        mapPosition(actor.model.weapon.tip, blade)
        for (let k = 0; k < embers; k++) sparks.cinder(blade, foe.kind === 'hound')
        if (foe.kind !== 'hound') {
          mapPosition(actor.model.right.end, hand)
          // The polearms terminate at the tip. The flail and mace mark
          // the middle of the head, so keep the ribbon off the chain.
          if (foe.kind === 'bell' || foe.kind === 'fiend') {
            direction.subVectors(blade, hand).normalize()
            hand.copy(blade).addScaledVector(direction, -.25)
            blade.addScaledVector(direction, .24)
          } else hand.lerp(blade, .74)
          trails[i] ??= new WeaponTrail(layer, true)
        }
      }
      if (trails[i]) trace(trails[i], !!swinging && foe.kind !== 'hound', duel.height(foe))
      if (active && foe.phase === 2) {
        const y = duel.height(foe) + 1.89
        for (let k = 0; k < embers; k++) sparks.cinder(point.set(foe.x + (rnd() - .5) * 1.2, y, foe.z))
      }
    }
    // Resolve hits against the weapon position sampled for this very frame.
    for (const event of duel.events) cue(event, duel, actors)
    drawFireRings(duel)
    blast.update(blue, burstScale)
    shatter.intensity = 19 * burstScale * (1 - ramp(.052, .58, blue)) ** 2
    shatter.position.lerpVectors(blast.source, blast.destination, ramp(0, .088, blue))

    ashTime += dt
    while (ashTime > 0.012) {
      ashTime -= 0.012
      if (sources.length) sparks.cinder(point.set(...sources[Math.floor(rnd() * sources.length)]))
      if (rnd() < 0.49) {
        point.set(h.x + rnd() * 13 - 6.5, ground + .33 + rnd() * 5.4, h.z + rnd() * 20 - 10)
        const dust = sparks.emit(point, rnd() < 0.57 ? 0xff842a : 0xc0e2ff, 0.106 + rnd() ** 5 * 2.09,
          0.004 + rnd() * 0.012, 3 + rnd() * 3.44, -0.019, 0.016, 0.1)
        dust.floor = ground
        dust.velocity.set(0.08 + rnd() * 0.35, rnd() * 0.46 - 0.17, rnd() * 0.25)
      }
    }

    smolder.visible = !duel.inWorld && duel.result === 'win' && endTime > 0.28 && endTime < 2.32
    if (smolder.visible) {
      const f = duel.fiend
      smolder.position.set(f.x, -ramp(1.58, 2.3, endTime) * 3.12, f.z)
      const blaze = lerp(0, 22, ramp(0.32, 1.48, endTime)) * (1 - ramp(1.54, 2.32, endTime))
      light.color.setHex(0xff641b)
      light.position.set(f.x, 1.07, f.z)
      light.intensity = blaze
      if (endTime < 1.75) sparks.burst(light.position, Math.round(190 * dt), orange, 3.19, -1.4, 0.045, 1.36)
    }
    sparks.update(dt, gates)
    return { hurt: damage * (camera.reducedMotion ? 0.35 : 1), flash: camera.reducedMotion ? 0 : .045 * Math.exp(-14 * blue) }
  }
  return { draw, footfall }
}
