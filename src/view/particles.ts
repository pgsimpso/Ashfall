import {
  AdditiveBlending, Color, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry,
  Mesh, PlaneGeometry, ShaderMaterial, Vector3, type Object3D,
} from 'three'
import { floorAt, type GateState } from '../game/layout.ts'
import { randomSource } from '../game/math.ts'

const count = 2200
const rnd = randomSource(942)
const geo = new PlaneGeometry(1, 1)

// Bright cutting sparks, tumbling fragments, cooling motes.
const debris = {
  glass: [0xa8f5ff, 0x3ba5eb, 0xff9d38],
  iron: [0xffde9a, 0xafd0e5, 0xff6820],
  fire: [0xffb339, 0xff6220, 0xff3709],
  hurt: [0xff551a, 0xc9250c, 0xf5230b],
  stone: [0xffcd6f, 0xbe8756, 0xfa4e11],
}

class Particle {
  position = new Vector3()
  velocity = new Vector3()
  color = new Color()
  gravity = 0
  floor = 0
  drag = 0
  age = 0
  life = 0
  size = 0
  trail = 0
  shape: 'spark' | 'chip' | 'dust' = 'spark'
}

// One draw call for ballistic sparks, cinders, drifting ash and splashes. Tail
// length follows the particle's projected velocity rather than the frame rate.
export class Particles {
  private pool = Array.from({ length: count }, () => new Particle())
  private origin = new InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage)
  private speed = new InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage)
  private rgb = new InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage)
  private sprite = new InstancedBufferAttribute(new Float32Array(count * 2), 2).setUsage(DynamicDrawUsage)
  private geometry = new InstancedBufferGeometry()
  private next = 0

  constructor(scene: Object3D) {
    const g = this.geometry
    g.setIndex(geo.index)
    g.setAttribute('position', geo.getAttribute('position'))
    g.setAttribute('uv', geo.getAttribute('uv'))
    g.setAttribute('origin', this.origin)
    g.setAttribute('speed', this.speed)
    g.setAttribute('rgb', this.rgb)
    g.setAttribute('sprite', this.sprite)
    const sprites = new Mesh(g, new ShaderMaterial({
      transparent: true, side: DoubleSide, forceSinglePass: true, depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: `
        attribute vec3 origin, speed, rgb;
        attribute vec2 sprite;
        varying vec2 vUv;
        varying vec3 vLight;
        varying float stretch, facet;
        void main() {
          vec4 eye = modelViewMatrix * vec4(origin,1.);
          vec2 v = (viewMatrix * vec4(speed,0.)).xy;
          float tail = length(v);
          vec2 dir = tail > .0001 ? v / tail : vec2(0.,1.);
          vec2 across = vec2(-dir.y, dir.x);
          float width = max(sprite.x, -eye.z * 0.0022);
          facet = sprite.y;
          stretch = tail / max(.0001, width + tail);
          eye.xy += across * position.x * width + dir * (position.y * width + (position.y - .5) * tail);
          gl_Position = projectionMatrix * eye;
          vLight = rgb * smoothstep(0.25,1.45,-eye.z);
          vUv = uv;
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        varying vec3 vLight;
        varying float stretch, facet;
        void main() {
          vec2 d = vUv * 2. - 1.;
          if (facet > 0.) {
            // Two facets catch light as the fragment turns end over end.
            float seam = d.x + .27 * d.y;
            float cut = abs(seam) + abs(d.y);
            float shine = seam < 0. ? facet : 1. - facet;
            gl_FragColor = vec4(vLight * (.15 + shine * shine), 1. - smoothstep(.59, .92, cut));
            return;
          }
          // Low-speed motes stay round. At speed the hottest point is at the
          // leading end and the tail thins as it cools.
          float head = 1. - stretch;
          d.y = max(d.y - stretch, 0.) / max(.08, head)
              + min(d.y - stretch, 0.) / (1. + stretch);
          d.x *= 1. - .94 * min(0.,d.y) * stretch;
          float a = max(1. - dot(d,d), 0.);
          vec3 glint = .12 * stretch * a*a * vec3(max(max(vLight.r,vLight.g),vLight.b));
          gl_FragColor = vec4(vLight + glint, a*a);
        }
      `,
    }))
    sprites.frustumCulled = false
    sprites.renderOrder = 8
    scene.add(sprites)
  }

  emit(position: Vector3, color: number, brightness: number, size: number, life: number,
    gravity: number, trail: number, drag = 0.6) {
    const p = this.pool[this.next]
    this.next = (this.next + 1) % count
    p.position.copy(position)
    p.color.setHex(color).multiplyScalar(brightness)
    p.size = size
    p.shape = 'spark'
    p.age = 0
    p.life = life
    p.gravity = gravity
    p.floor = 0
    p.trail = trail
    p.drag = drag
    return p
  }

  impact(at: Vector3, direction: Vector3, floor: number, material: keyof typeof debris, heavy: boolean, reduced: boolean) {
    const [spark, chip, ember] = debris[material]
    const low = at.y - floor < .32
    const strength = (heavy ? 1.25 : 1) * (reduced ? .7 : 1)
    const n = Math.round((heavy ? 98 : 68) * (reduced ? .45 : 1))
    for (let i = 0; i < n; i++) {
      // A fast, tight fan along the cut. Heavier fragments scatter to the
      // sides and fall, then a few sparks hang in the disturbed air.
      const slicing = i < n * .45, falling = !slicing && i < n * .75
      const p = slicing
        ? this.emit(at, spark, 3 + 6 * rnd(), .017 + .027 * rnd(), .14 + rnd() * .28, 9, .027 + .035 * rnd(), 3.8)
        : falling
          ? this.emit(at, chip, 2 + 4 * rnd(), .045 + .071 * rnd(), .37 + rnd() * .48, 15, .018, 1.86)
          : this.emit(at, ember, 3 + 4 * rnd(), .016 + .019 * rnd(), .48 + rnd() * .65, .55, .023, 3.2)
      p.floor = floor
      if (falling) p.shape = 'chip'
      const spread = slicing ? .38 + rnd() * .92 : 1.6
      p.velocity.set(rnd() - .5, rnd() - .41, rnd() - .5).multiplyScalar(spread)
      const thrust = slicing ? (i % 5 ? 1 : -.52) : .25
      p.velocity.addScaledVector(direction, thrust).normalize()
      if (low) p.velocity.y = Math.abs(p.velocity.y) * .65 + .12
      const speed = slicing ? 8 + 10 * rnd() : falling ? 2.1 + 5.2 * rnd() : 1 + 4.4 * rnd()
      p.velocity.multiplyScalar(speed * strength)
      if (!slicing) p.velocity.y += falling ? 1.92 : 1.15
    }
    // A small expanding dust veil at the contact point, strongest on stone.
    for (let i = 0; i < (low ? 10 : 5); i++) {
      const p = this.emit(at, material === 'glass' ? 0x9dcde1 : 0xcf9975,
        .14 * strength, .42 + rnd() * .54, .21 + rnd() * .23, .13, 0, 4)
      p.shape = 'dust'
      p.floor = floor
      p.velocity.set((rnd() - .5) * 6, rnd() * 2, (rnd() - .5) * 6).addScaledVector(direction, 1.65)
    }
  }

  burst(at: Vector3, n: number, color: number, velocity: number, gravity: number, size: number, duration: number, floor = 0) {
    for (let i = 0; i < n; i++) {
      const p = this.emit(at, color, 1.5 + rnd() * 6, size * (0.38 + 0.83 * rnd()),
        duration * (0.24 + rnd() * 0.81), gravity, 0.017 + rnd() * 0.029, 1.59)
      p.floor = floor
      const angle = rnd() * Math.PI * 2
      const y = at.y - floor < 0.3 ? 0.15 + rnd() * 0.85 : rnd() * 1.61 - 0.56
      const r = Math.sqrt(Math.max(0, 1 - y * y))
      p.velocity.set(r * Math.sin(angle), y, r * Math.cos(angle)).multiplyScalar(velocity * (0.35 + 0.8 * rnd()))
    }
  }

  cinder(at: Vector3, blue = false) {
    const p = this.emit(at, blue ? 0x57c5ff : rnd() < 0.54 ? 0xffb64d : 0xff5c0b,
      2 + rnd() * 6, rnd() * 0.017 + 0.004, 0.25 + rnd() * 1.11, -0.46, 0.026)
    p.position.x += rnd() * 0.19 - 0.095
    p.position.y += rnd() * 0.25
    p.velocity.set(rnd() * 1.36 - 0.48, 0.28 + rnd() * 1.61, rnd() * 0.92 - 0.46)
  }

  update(dt: number, gates?: GateState) {
    let n = 0
    for (const p of this.pool) {
      if (p.age >= p.life) continue
      p.age += dt
      p.velocity.y -= dt * p.gravity
      p.position.addScaledVector(p.velocity, dt)
      // Sparks bounce at their own elevation, even after the camera has
      // climbed a flight. Retire them at a wall or a discontinuous ledge.
      if (gates && p.gravity > 0) {
        const floor = floorAt(p.position, gates)
        if (floor === undefined || Math.abs(floor - p.floor) > .4) {
          p.life = 0
          continue
        }
        p.floor = floor
      }
      if (p.position.y < p.floor + 0.015 && p.velocity.y < 0) {
        p.position.y = p.floor + 0.015
        p.velocity.y *= -0.36
        p.velocity.multiplyScalar(0.8)
      }
      p.velocity.multiplyScalar(Math.max(0, 1 - dt * p.drag))
      const f = Math.max(0, 1 - p.age / p.life)
      const lum = f * (0.83 + 0.17 * Math.cos(p.age * 35))
      this.origin.setXYZ(n, p.position.x, p.position.y, p.position.z)
      this.rgb.setXYZ(n, p.color.r * lum, p.color.g * lum, p.color.b * lum)
      const trail = Math.min(p.age, p.trail)
      this.speed.setXYZ(n, p.velocity.x * trail, p.velocity.y * trail, p.velocity.z * trail)
      const scale = p.shape === 'dust' ? 1.5 - f : .33 + .67 * f
      const facet = p.shape === 'chip' ? .51 + .49 * Math.cos((p.age + p.size) * 47) : 0
      this.sprite.setXY(n, p.size * scale, facet)
      n++
    }
    this.geometry.instanceCount = n
    for (const data of [this.origin, this.rgb, this.speed, this.sprite]) {
      data.clearUpdateRanges()
      data.addUpdateRange(0, n * data.itemSize)
      data.needsUpdate = true
    }
  }

  clear() {
    for (const p of this.pool) p.life = 0
  }
}
