import {
  AdditiveBlending, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry,
  ShaderMaterial, Vector3, type Group,
} from 'three'
import type { Rig } from '../art/rig.ts'
import { group } from '../art/model.ts'
import { areaAt, elevation } from '../game/layout.ts'
import { clamp, randomSource } from '../game/math.ts'
import { hall } from '../game/moves.ts'
import type { Parish } from '../game/parish.ts'
import { descent, steps } from '../game/stairs.ts'

const floorVertex = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const plane = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
const soft = new ShaderMaterial({
  transparent: true, depthWrite: false, vertexShader: floorVertex,
  fragmentShader: `
    varying vec2 vUv;
    void main() {
      float r = length(vUv - 0.5) * 2.;
      gl_FragColor = vec4(0., 0., 0., 0.8 * pow(max(1. - r*r,0.), 3.0));
    }
  `,
})

function shadow(root: Group, w: number, h: number) {
  const disc = new Mesh(plane, soft)
  disc.scale.set(w, 1, h)
  disc.renderOrder = 1
  root.add(disc)
  return disc
}

export function contactShadows(ground: Group, rig: Rig, scale: number, quadruped = false, parish?: Parish) {
  const container = group(ground, 0, .012)
  const body = shadow(container, 1.86 * scale, 1.34 * scale)
  const legs = quadruped ? [...rig.legs, rig.left, rig.right] : rig.legs
  const feet = legs.map(() => shadow(container, 0.77 * scale, 0.97 * scale))
  const toe = new Vector3()
  return () => {
    container.visible = rig.root.visible
    if (!container.visible) return
    const { x, y, z } = rig.root.position
    const flight = parish && [steps, descent].find(f => Math.abs(x - f.x) < f.width / 2 &&
      z > f.z1 - .94 && z < f.z2 + .94)
    const level = flight ? parish.height : 0
    const clear = flight ? clamp(Math.max(flight.z1 - z, z - flight.z2) / .94) : 1
    body.visible = clear > 0
    body.scale.set(1.86 * scale * clear, 1, 1.34 * scale * clear)
    body.position.set(x, y, z)
    body.rotation.y = rig.root.rotation.y
    for (let i = 0; i < legs.length; i++) {
      const foot = feet[i]
      const boot = legs[i].end
      boot.localToWorld(toe.set(0, -0.09 * scale, -0.085 * scale))
      const surface = flight ? flight.height(toe.z) - level : y
      const weight = clamp(1 - (toe.y - surface) * 2.3)
      foot.visible = weight > 0.05
      if (flight) {
        // Centre each soft footprint on its own tread. A single horizontal
        // shadow across both boots would hang over the stair nosing.
        const index = Math.floor((toe.z - flight.z1) / flight.run)
        const landing = Math.max(flight.z1 - toe.z, toe.z - flight.z2)
        const centre = landing >= 0 ? toe.z : flight.z1 + (index + .5) * flight.run
        foot.position.set(toe.x, surface, centre)
        foot.rotation.y = 0
        foot.scale.set(.66 * weight, 1, (landing >= 0 ? Math.min(1, landing * 2) : flight.run) * weight)
      } else {
        foot.position.set(toe.x, surface, toe.z)
        foot.rotation.y = rig.root.rotation.y
        foot.scale.set(.74 * weight * scale, 1, weight * scale)
      }
    }
  }
}

function instances(count: number) {
  const geometry = new InstancedBufferGeometry()
  geometry.setIndex(plane.index)
  geometry.setAttribute('position', plane.getAttribute('position'))
  geometry.setAttribute('uv', plane.getAttribute('uv'))
  geometry.instanceCount = count
  return geometry
}

// The wind carries a periodic volume of rain through parish coordinates. Only
// the outer, fully faded shell wraps as the camera moves or the lift rises.
function rain(ground: Group, clock: { value: number }, parish?: Parish) {
  const rnd = randomSource(7198)
  const count = parish ? 11400 : 2400
  const geometry = instances(count)
  const drift = new Vector3()
  const wind = new Vector3(.98, 0, .27)
  const volume = new Vector3(38, 32, 38)
  const seeds = new Float32Array(count * 4)
  for (let i = 0; i < seeds.length; i++) seeds[i] = rnd()
  geometry.setAttribute('seed', new InstancedBufferAttribute(seeds, 4))
  const drops = new ShaderMaterial({
    uniforms: { clock, drift: { value: drift }, wind: { value: wind }, volume: { value: volume } },
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `
      uniform float clock;
      uniform vec3 drift, wind, volume;
      attribute vec4 seed;
      varying vec2 vUv;
      varying float vWeight;
      void main() {
        vUv = uv;
        vec3 eye = cameraPosition - modelMatrix[3].xyz;
        vec3 fall = vec3(0., 10. + 4. * seed.w, 0.);
        vec3 travel = drift + fall * clock;
        vec3 delta = (fract(seed.xyz - (travel + eye) / volume) - .5) * volume;
        vec3 drop = eye + delta;
        float distanceToEye = length(delta);
        float fade = smoothstep(1., 2.6, distanceToEye) * (1. - smoothstep(5., 16., distanceToEye));
        ${parish ? `
          // The church shelters the nave and narthex. Rain reaches the
          // uncovered cloister, the quay and the exposed part of the steps.
          bool openSky = drop.z > .51 || drop.x < -15.4 || (drop.z < -37. && drop.x < 14.);
          float floorY = drop.z < .51 ? 0. : -3.7;
          if (abs(drop.x - 25.) < 2.85 && drop.z < 13.) floorY = -9. + .375 * (drop.z + 3.);
          if (abs(drop.x) < 5.4) floorY = -3. * clamp((drop.z - 4.) / 10., 0., 1.);
          fade *= openSky ? smoothstep(floorY, floorY + .18, drop.y) : 0.;
        ` : `
          fade *= step(drop.z, ${-11.96 * hall.length}) * smoothstep(0., .18, drop.y);
        `}
        if (fade <= 0.) {
          gl_Position = vec4(2., 2., 2., 1.);
          vWeight = 0.;
          return;
        }
        vec3 p = drop + (wind + fall) * (.012 + .017 * fract(seed.x * 47.)) * uv.y;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        vec3 slope = mat3(modelViewMatrix) * (wind + fall);
        vec2 axis = normalize(slope.xy - mv.xy * slope.z / min(mv.z, -.01));
        mv.xy += vec2(axis.y, -axis.x) * (uv.x - .5) * .0038 * -mv.z;
        gl_Position = projectionMatrix * mv;
        vWeight = fade * (.066 + .226 * seed.w * seed.w);
      }
    `,
    fragmentShader: `
      varying float vWeight;
      varying vec2 vUv;
      void main() {
        float width = 1. - abs(vUv.x * 2. - 1.);
        float tail = (1. - vUv.y) * smoothstep(0., .12, vUv.y);
        gl_FragColor = vec4(.36, .48, .58, vWeight * width * tail);
      }
    `,
  })
  const streaks = new Mesh(geometry, drops)
  streaks.frustumCulled = false
  ground.add(streaks)
  // Follow a sparse subset of actual drops as they cross either outdoor
  // deck. Take the same periodic image as the vertex shader, close to hand.
  const wrap = (v: number, span: number) => v - span * Math.round(v / span)
  function update(dt: number, ripples: Ripples) {
    const t = clock.value
    wind.x = .98 + .54 * .83 * Math.sin(t * .83)
    drift.set(.98 * t - .54 * Math.cos(t * .83), 0, wind.z * t)
    if (!parish || !streaks.visible) return
    streaks.position.y = -parish.height
    const { x, z } = parish.hero
    if (parish.height < -3 && z < -3) return
    for (let i = 0; i < seeds.length; i += 4 * 13) {
      const speed = 10 + 4 * seeds[i + 3]
      const y = wrap((seeds[i + 1] - .5) * volume.y - speed * t, volume.y)
      const deck = y < -2 ? -3 : 0
      const since = (deck - y) / speed
      if (since < 0 || since >= dt) continue
      const dx = wrap((seeds[i] - .5) * volume.x - drift.x - x, volume.x) + wind.x * since
      const dz = wrap((seeds[i + 2] - .5) * volume.z - drift.z - z, volume.z) + wind.z * since
      if (Math.abs(dx) > 9.5 || Math.abs(dz) > 9.5 || deck !== (z + dz > steps.z1 ? -3 : 0)) continue
      ripples.spawn(x + dx, z + dz, .13 + .18 * seeds[i + 3], true)
    }
  }
  return { streaks, update }
}

// The grates, lift and stepped surfaces aren't puddles. Query the rendered
// deck at the contact point, not the floor currently occupied by the hero.
function puddle(parish: Parish, x: number, z: number, rain: boolean) {
  const area = areaAt({ x, z }, parish.gates)
  if (!area || area === 'descent' || area === 'bridge' || area === 'lift') return
  if ((area === 'steps' && z > steps.z1) || (area === 'foundry' && x < 40) || (area === 'cistern' && x < 16)) return
  if (rain && area !== 'street' && area !== 'steps' && area !== 'quay' && area !== 'gallery') return
  return elevation(area, z, parish.gates)
}

export class Ripples {
  private readonly parish?: Parish
  private readonly events = new InstancedBufferAttribute(new Float32Array(60 * 4), 4)
  private readonly phases = new InstancedBufferAttribute(new Float32Array(this.events.count).fill(1), 1)
  private readonly mesh: Mesh
  private next = 0

  constructor(ground: Group, parish?: Parish) {
    this.parish = parish
    const geometry = instances(this.events.count)
    geometry.setAttribute('contact', this.events)
    geometry.setAttribute('age', this.phases)
    const surface = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      vertexShader: `
        attribute vec4 contact;
        attribute float age;
        varying vec2 offset;
        varying float phase, power;
        void main() {
          phase = age;
          offset = 2. * uv - 1.;
          power = mix(.12, .34, smoothstep(.16, .55, contact.w));
          float radius = age < 1. ? sqrt(age) * contact.w : 0.;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(contact.xyz + position * radius * 2., 1.);
        }
      `,
      fragmentShader: `
        varying vec2 offset;
        varying float phase, power;
        void main() {
          float r = length(offset);
          float wave = .027 * sin(offset.x * 16. + offset.y * 9. + phase * 5.);
          float width = max(.032, fwidth(r));
          float crest = 1. - smoothstep(0., width, abs(r + wave - .86));
          float echo = 1. - smoothstep(0., width, abs(r - wave - .58));
          float light = .64 + .36 * sin(offset.x * 8. + offset.y * 4.);
          float strength = power * light * (1. - phase) * (1. - phase) * min(1., .12 / width);
          strength *= 1. - smoothstep(.88, 1., r);
          gl_FragColor = vec4(.46, .66, .86, (crest + echo * .52) * strength);
        }
      `,
    })
    this.mesh = new Mesh(geometry, surface)
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    ground.add(this.mesh)
  }

  spawn(x: number, z: number, size: number, rain = false) {
    let y = 0
    if (this.parish) {
      const surface = puddle(this.parish, x, z, rain)
      if (surface === undefined) return false
      y = surface
      // Keep the whole ring on one deck, including by the lift or stair lip.
      for (const side of [-size, size]) {
        if (puddle(this.parish, x + side, z, rain) !== y || puddle(this.parish, x, z + side, rain) !== y) return false
      }
    }
    this.events.setXYZW(this.next, x, y + .01, z, size)
    this.events.needsUpdate = true
    this.phases.setX(this.next, 0)
    this.next = (this.next + 1) % this.events.count
    return true
  }

  update(dt: number) {
    this.mesh.position.y = -(this.parish?.height ?? 0)
    this.mesh.visible = false
    for (let i = 0; i < this.events.count; i++) {
      const age = this.phases.getX(i)
      if (age >= 1) continue
      const phase = Math.min(1, age + dt * 1.85)
      this.phases.setX(i, phase)
      this.mesh.visible = true
    }
    this.phases.needsUpdate = this.mesh.visible
  }
}

export function atmosphere(ground: Group, clock: { value: number }, parish?: Parish) {
  const drops = rain(ground, clock, parish)
  const ripples = new Ripples(ground, parish)
  if (!parish) {
    const fixtures = group(ground)
    fixtures.scale.set(hall.width, 1, hall.length)
    for (const side of [-1, 1]) {
      for (const [x, z] of [[3.48, -9.8], [4.14, 8.57]]) shadow(fixtures, 2, 1.8).position.set(side * x, 0.017, z)
      for (const z of [-10, -5, 0, 5, 10]) shadow(fixtures, 4.4, 4.4).position.set(side * 6, 0.018, z)
    }
  }
  return {
    ripples,
    update(dt: number) {
      drops.update(dt, ripples)
      ripples.update(dt)
    },
    quality(enabled: boolean) {
      drops.streaks.visible = enabled
    },
  }
}
