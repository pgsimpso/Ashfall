import {
  AdditiveBlending, BufferGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute,
  Mesh, PlaneGeometry, ShaderMaterial, Vector3, type Object3D,
} from 'three'
import { clamp, type Point } from '../game/math.ts'
import type { Duel } from '../game/duel.ts'
import { arena, attacks, knellDelay, isRing } from '../game/moves.ts'
import { floorAt, type GateState } from '../game/layout.ts'
import { clearFraction } from '../game/navigation.ts'
import { noiseGLSL } from './flame.ts'

const standardVertex = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`

// Four strips form a low trailing wake, a swept-back crest and a bright lip.
// Offsets stay in metres so the danger line never widens as the wave expands.
const sectors = 192
const offsets = [.25, 0, -.27, -.13, -.97]
const directions = Array.from({ length: sectors + 1 }, (_, i) => ({
  x: Math.cos(i * Math.PI * 2 / sectors), z: Math.sin(i * Math.PI * 2 / sectors),
}))
function shockwave(scene: Object3D, clock: { value: number }, district: boolean) {
  const waveMesh = new PlaneGeometry(1, 1, sectors, offsets.length - 1)
  const terrain = new Float32BufferAttribute(waveMesh.attributes.position.count * 2, 2).setUsage(DynamicDrawUsage)
  waveMesh.setAttribute('terrain', terrain)
  for (let i = 0; i < directions.length; i++) {
    const dir = directions[i]
    for (let j = 0; j < offsets.length; j++) {
      waveMesh.attributes.position.setXYZ(j * directions.length + i, dir.x, offsets[j], dir.z)
    }
  }
  const power = { value: 0 }
  const wave = new Mesh(waveMesh, new ShaderMaterial({
    uniforms: { clock, power },
    transparent: true, side: DoubleSide, forceSinglePass: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `
      varying vec2 ground, profile;
      attribute vec2 terrain;
      varying float depth, margin;
      void main() {
        float h = uv.y == .5 ? 1. : 0.;
        profile = vec2(position.y, h);
        vec4 world = modelMatrix * vec4(position.x, h, position.z, 1.);
        world.xz += position.xz * position.y;
        world.y += terrain.x;
        margin = terrain.y;
        ground = world.xz;
        vec4 mv = viewMatrix * world;
        depth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float clock, power;
      varying vec2 ground, profile;
      varying float depth, margin;
      ${noiseGLSL}
      void main() {
        float fade = smoothstep(0., .42, margin) * smoothstep(.6, 1.8, depth);
        float h = profile.y;
        vec2 v = ground * 2.3 + vec2(h * 1.8, h * 2.7 - clock * 2.8);
        float n = fbm(v + noise(v * .83 + clock));
        float x = profile.x + (n - .5) * .115;
        float edge = 1. - smoothstep(.0, .076 + fwidth(x), abs(x));
        if (fade <= 0.) discard;
        float fire = smoothstep(h * .61 + .18, h * .61 + .52, n) * (1. - h);
        float wake = (1. - smoothstep(.02, x < 0. ? .89 : .24, abs(x)));
        float ash = smoothstep(.5, .72, n) * (1. - smoothstep(.0, .095, abs(x + .42 + n * .24)));
        vec3 light = vec3(1.1,.046,.003) * (wake * (.09 + fire) + ash);
        light += vec3(2.4,.43,.025) * fire * (1. - smoothstep(.1, .35, abs(x)));
        light += vec3(2.8,1.2,.32) * edge * (1. - smoothstep(.0,.21,h));
        gl_FragColor = vec4(light, power * fade * (1. - smoothstep(.25, .94, h)));
      }
    `,
  }))
  wave.frustumCulled = false
  wave.renderOrder = 4
  wave.visible = false
  scene.add(wave)
  // A wave has a stationary origin. Trace each spoke once with the same
  // obstruction test used by damage, and drape its moving edge over the floor.
  const reach = new Float64Array(directions.length)
  const sample = { x: 0, z: 0 }
  let state = ''
  return { wave, show(at: Point, radius: number, strength: number, height: number, gates?: GateState) {
    const { x, z } = at
    const key = gates ? [gates.doors, gates.sluice, gates.veil, gates.lift].join() : ''
    const moved = x !== wave.position.x || z !== wave.position.z
    if (gates && (moved || key !== state)) {
      for (let i = 0; i < directions.length; i++) {
        const dir = directions[i]
        sample.x = x + 20 * dir.x
        sample.z = z + 20 * dir.z
        reach[i] = 20 * clearFraction(at, sample, gates)
      }
    }
    if (moved || key !== state || radius !== wave.scale.x) {
      const nave = district && !gates
      const base = gates ? floorAt(at, gates) ?? 0 : 0
      for (let i = 0; i < directions.length; i++) {
        const dir = directions[i]
        let limit = reach[i]
        // At a silhouette, the 20 cm path samples can straddle a sharp
        // corner. Recheck the leading edge at this exact damage radius.
        if (gates && ((reach[(i + sectors - 1) % sectors] >= radius) !== (limit >= radius)
          || (reach[(i + 1) % sectors] >= radius) !== (limit >= radius))) {
          sample.x = x + radius * dir.x
          sample.z = z + radius * dir.z
          const t = clearFraction(at, sample, gates)
          limit = t < 1 ? radius * t : Math.max(limit, radius)
        }
        for (let j = 0; j < offsets.length; j++) {
          const r = radius + offsets[j]
          // Keep even the faded vertices on this side of the wall. An
          // off-deck sample must never stretch a triangle up to street level.
          const d = gates ? Math.min(Math.max(0, limit - .001), r) : r
          sample.x = x + d * dir.x
          sample.z = z + d * dir.z
          const y = gates ? floorAt(sample, gates) ?? base : 0
          const margin = gates ? limit - r + .31 : nave
            ? Math.min(9.91 - Math.abs(sample.x), 12.19 - Math.abs(sample.z + 21))
            : Math.min(arena.x + .65 - Math.abs(sample.x), arena.z + .65 - Math.abs(sample.z))
          terrain.setXY(j * directions.length + i, y, margin)
        }
      }
      terrain.needsUpdate = true
      state = key
    }
    power.value = strength
    wave.visible = strength > 0
    wave.position.set(x, .024, z)
    wave.scale.set(radius, height, radius)
  } }
}

/** An eruption can start while a previous wave is still crossing the floor. */
export function fireRings(scene: Object3D, clock: { value: number }, gates?: GateState) {
  // Give the shader warmup a ring before the first telegraph.
  const rings = [shockwave(scene, clock, !!gates)]
  const ring = (i: number) => rings[i] ??= shockwave(scene, clock, !!gates)
  return ({ foes, waves, result, inWorld }: Duel) => {
    const world = inWorld ? gates : undefined
    let count = 0
    for (const foe of foes) {
      if (result || !foe.health || !foe.attack || !isRing(foe.attack)) continue
      const spec = attacks[foe.attack]
      const echo = foe.attack === 'knell' && foe.phase === 2 && foe.time >= spec.contact
      const t = echo ? (foe.time - spec.contact) / knellDelay : foe.time / spec.contact
      if (t < 1) ring(count++).show(foe, spec.reach, t * .68, .18 + .29 * t, world)
    }
    if (!result) for (const wave of waves) ring(count++).show(wave, wave.radius, 1, 1.13, world)
    for (let i = count; i < rings.length; i++) rings[i].wave.visible = false
  }
}

const samples = 36
const trailLife = .18
export class WeaponTrail {
  private readonly points = Array.from({ length: samples }, () => ({
    tip: new Vector3(), inside: new Vector3(), time: -10,
  }))
  private readonly position = new Float32BufferAttribute(samples * 6, 3).setUsage(DynamicDrawUsage)
  private readonly uv = new Float32BufferAttribute(samples * 4, 2).setUsage(DynamicDrawUsage)
  private readonly outer = new Vector3()
  private readonly inner = new Vector3()
  private readonly ribbon: Mesh
  private readonly geometry = new BufferGeometry()
  private drawing = false

  constructor(scene: Object3D, enemy = false) {
    const indices = []
    for (let i = 0; i < (samples - 1) * 2; i += 2) indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3)
    this.geometry.setIndex(indices)
    this.geometry.setAttribute('position', this.position)
    this.geometry.setAttribute('uv', this.uv)
    const mat = new ShaderMaterial({
      transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true, blending: AdditiveBlending,
      vertexShader: standardVertex, uniforms: { red: { value: enemy ? 1 : 0 } },
      fragmentShader: `
        varying vec2 vUv;
        uniform float red;
        ${noiseGLSL}
        void main() {
          float t = vUv.x;
          float n = fbm(vUv * vec2(3.5, 14.));
          float y = vUv.y + .12 * (n - .5);
          float band = 1. - smoothstep(.02, .59, abs(y - .32));
          float core = 1. - smoothstep(.01, .082 + fwidth(y), abs(y - .23));
          float wisps = smoothstep(.49,.8,n) * smoothstep(.30,.58,y);
          float a = smoothstep(0.,.18,vUv.y) * (1. - smoothstep(.69,1.,vUv.y)) * t;
          vec3 c = mix(vec3(3.1,.55,.037), vec3(1.72,.044,.011), red);
          vec3 hot = mix(vec3(3.2,1.7,.41), vec3(2.9,.41,.065), red);
          gl_FragColor = vec4(c * (band * (.13 + n) + wisps) + hot * core, a);
        }
      `,
    })
    this.ribbon = new Mesh(this.geometry, mat)
    this.ribbon.frustumCulled = false
    this.ribbon.visible = false
    this.ribbon.renderOrder = 5
    scene.add(this.ribbon)
  }

  update(now: number, drawing: boolean, grip: Vector3, tip: Vector3) {
    if (drawing) {
      if (!this.drawing) this.clear()
      const p = this.points.pop()!
      p.tip.copy(tip).lerp(grip, -.11)
      p.inside.copy(tip).lerp(grip, .38)
      p.time = now
      this.points.unshift(p)
    }
    this.drawing = drawing
    let count = 0
    while (count < samples && now - this.points[count].time < trailLife) count++
    this.ribbon.visible = count > 1
    if (!this.ribbon.visible) return
    // Sample a quadratic B-spline on both edges, even on slow frames.
    // Repeating its endpoints keeps the leading edge on the weapon.
    for (let i = 0; i < samples; i++) {
      const s = i * count / (samples - 1)
      const j = Math.min(count - 1, Math.floor(s)), t = s - j
      const a = this.points[Math.max(j - 1, 0)], b = this.points[j], c = this.points[Math.min(j + 1, count - 1)]
      const u = .5 * (1 - t) ** 2, w = .5 * t ** 2, v = 1 - u - w
      const age = now - (u * a.time + v * b.time + w * c.time)
      const weight = clamp(1 - age / trailLife)
      const outer = this.outer.copy(a.tip).multiplyScalar(u).addScaledVector(b.tip, v).addScaledVector(c.tip, w)
      const inner = this.inner.copy(a.inside).multiplyScalar(u).addScaledVector(b.inside, v).addScaledVector(c.inside, w)
      inner.lerp(outer, 1 - weight)
      this.position.setXYZ(2 * i, outer.x, outer.y, outer.z)
      this.position.setXYZ(2 * i + 1, inner.x, inner.y, inner.z)
      this.uv.setXY(2 * i, weight, 0)
      this.uv.setXY(2 * i + 1, weight, 1)
    }
    this.position.needsUpdate = this.uv.needsUpdate = true
  }

  clear() {
    this.ribbon.visible = this.drawing = false
    for (const p of this.points) p.time = -10
  }
}

export function soulFire(scene: Object3D) {
  const progress = { value: 0 }, floor = { value: 0 }
  const source = new Vector3(), destination = new Vector3()
  // Extrude a tapered ribbon between the physical lantern and the point
  // of impact. The width is measured in camera space, not screen pixels.
  const arc = new Mesh(new PlaneGeometry(1, 1, 32, 1), new ShaderMaterial({
    uniforms: { progress, source: { value: source }, destination: { value: destination } },
    transparent: true, side: DoubleSide, forceSinglePass: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `
      uniform vec3 source, destination;
      varying vec2 vUv;
      void main() {
        vec4 start = modelViewMatrix * vec4(source, 1.);
        vec4 end = modelViewMatrix * vec4(destination, 1.);
        vec4 p = mix(start, end, uv.x);
        vec2 axis = end.xy * start.z - start.xy * end.z;
        vec2 normal = vec2(-axis.y, axis.x) / max(length(axis), .001);
        p.xy += normal * position.y * (.29 + .65 * sin(uv.x * 3.14159));
        gl_Position = projectionMatrix * p;
        vUv = uv;
      }
    `,
    fragmentShader: `
      uniform float progress;
      varying vec2 vUv;
      ${noiseGLSL}
      void main() {
        float x = vUv.x;
        float y = vUv.y * 2. - 1.;
        float t = progress * 13.;
        float ripple = fbm(vec2(x * 11. - t, t * 1.3)) - .5;
        float line = .34 * sin(x * 17. - t * 2.) + .58 * ripple;
        float dist = abs(y - line);
        float hot = 1. - smoothstep(.015, .087 + fwidth(dist), dist);
        float curl = 1. - smoothstep(.0, .071 + fwidth(y), abs(y + line * .81 - .21 * ripple));
        vec3 c = vec3(.07,.87,2.6) * (1. - smoothstep(.0, .86, abs(y)));
        c += vec3(1.3,2.7,3.9) * hot + vec3(.15,.69,1.42) * curl;
        float a = (1. - smoothstep(.025,.32,progress)) * smoothstep(.0,.05,x);
        gl_FragColor = vec4(c, a * (1. - smoothstep(.78,1.,abs(y))));
      }
    `,
  }))
  arc.frustumCulled = false
  arc.renderOrder = 7
  arc.visible = false
  const mat = new ShaderMaterial({
    uniforms: { progress, clearance: { value: 0 } }, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `
      uniform float clearance;
      varying vec2 vUv;
      varying float height;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(0.,0.,0.,1.);
        vec2 offset = position.xy * modelMatrix[0].x;
        mv.xy += offset;
        height = clearance + dot(offset, viewMatrix[1].xy);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying float height;
      uniform float progress;
      ${noiseGLSL}
      void main() {
        vec2 p = vUv * 2. - 1.;
        float t = progress;
        float d = length(p);
        vec2 dir = p / max(d, 0.01);
        float n = fbm(6. * p - dir * t * 5. + 0.38 * fbm(p * 9. - t * 4.));
        float rim = 1. - smoothstep(.006, .14, abs(d + (n - .5) * .55 - sqrt(t) * .94));
        float core = pow(max(0., 1. - d), 4.) * (1. - smoothstep(.03, .31, t));
        float rays = pow(fbm(13. * dir + t), 5.) * (1. - smoothstep(.2,.93,d));
        vec3 c = mix(vec3(.018,.19,1.07),vec3(.24,1.45,2.85),smoothstep(.28,.77,n));
        c *= rim * rim + 2.8 * rays + 1.5 * core;
        float fade = smoothstep(.0,.32,height) * (1. - smoothstep(.72,1.,d));
        gl_FragColor = vec4(c, fade * (1. - smoothstep(.04,.8,t)));
      }
    `,
  })
  const shell = new Mesh(new PlaneGeometry(4.2, 4.2), mat)
  shell.renderOrder = 8
  shell.visible = false
  scene.add(arc, shell)
  return { source, destination, floor, update(age: number, scale: number) {
    progress.value = clamp(age / .74)
    mat.uniforms.clearance.value = destination.y - floor.value
    shell.position.copy(destination)
    shell.scale.setScalar(scale)
    shell.visible = progress.value < .8
    arc.visible = progress.value < .32
  } }
}
