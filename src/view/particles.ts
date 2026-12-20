import {
  AdditiveBlending, Color, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry,
  Mesh, PlaneGeometry, ShaderMaterial, Vector3, type Object3D,
} from 'three'
import { floorAt, type GateState } from '../game/layout.ts'
import { randomSource } from '../game/math.ts'

const count = 2200
const rnd = randomSource(942)
const geo = new PlaneGeometry(1, 1)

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
}

// One draw call for ballistic sparks, cinders, drifting ash and splashes. Tail
// length follows the particle's projected velocity rather than the frame rate.
export class Particles {
  private pool = Array.from({ length: count }, () => new Particle())
  private origin = new InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage)
  private speed = new InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage)
  private rgb = new InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage)
  private size = new InstancedBufferAttribute(new Float32Array(count), 1).setUsage(DynamicDrawUsage)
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
    g.setAttribute('size', this.size)
    const sprites = new Mesh(g, new ShaderMaterial({
      transparent: true, side: DoubleSide, forceSinglePass: true, depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: `
        attribute vec3 origin, speed, rgb;
        attribute float size;
        varying vec2 vUv;
        varying vec3 vLight;
        varying float stretch;
        void main() {
          vec4 eye = modelViewMatrix * vec4(origin,1.);
          vec2 v = (viewMatrix * vec4(speed,0.)).xy;
          float tail = length(v);
          vec2 dir = tail > .0001 ? v / tail : vec2(0.,1.);
          vec2 across = vec2(-dir.y, dir.x);
          float width = max(size, -eye.z * 0.0022);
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
        varying float stretch;
        void main() {
          vec2 d = vUv * 2. - 1.;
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
    p.age = 0
    p.life = life
    p.gravity = gravity
    p.floor = 0
    p.trail = trail
    p.drag = drag
    return p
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
      this.size.setX(n, p.size * (0.33 + 0.67 * f))
      n++
    }
    this.geometry.instanceCount = n
    for (const data of [this.origin, this.rgb, this.speed, this.size]) {
      data.clearUpdateRanges()
      data.addUpdateRange(0, n * data.itemSize)
      data.needsUpdate = true
    }
  }

  clear() {
    for (const p of this.pool) p.life = 0
  }
}
