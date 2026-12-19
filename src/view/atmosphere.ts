import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group,
  LineBasicMaterial, LineSegments, Mesh, PlaneGeometry, ShaderMaterial, Vector3, type Scene,
} from 'three'
import type { Rig } from '../art/rig.ts'
import { group } from '../art/model.ts'
import { clamp, randomSource } from '../game/math.ts'
import { hall } from '../game/moves.ts'
import { noiseGLSL } from './flame.ts'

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

export function contactShadows(ground: Group, rig: Rig, scale: number, quadruped = false) {
  const container = group(ground, 0, 0.016)
  const body = shadow(container, 1.86 * scale, 1.34 * scale)
  const legs = quadruped ? [...rig.legs, rig.left, rig.right] : rig.legs
  const feet = legs.map(() => shadow(container, 0.77 * scale, 0.97 * scale))
  const toe = new Vector3()
  return () => {
    container.visible = rig.root.visible
    if (!container.visible) return
    const { x, y, z } = rig.root.position
    container.position.y = y + .016
    body.position.set(x, 0, z)
    body.rotation.y = rig.root.rotation.y
    for (let i = 0; i < legs.length; i++) {
      const foot = feet[i]
      const boot = legs[i].end
      boot.localToWorld(toe.set(0, -0.09 * scale, -0.085 * scale))
      const weight = clamp(1 - (toe.y - y) * 2.3)
      foot.visible = weight > 0.05
      foot.position.set(toe.x, 0, toe.z)
      foot.rotation.y = rig.root.rotation.y
      foot.scale.set(0.74 * weight * scale, 1, weight * scale)
    }
  }
}

// Long strands are outside the doorway. A much lighter fall drifts through
// breaks in the vaulted roof. The geometry is static, animated on the GPU.
function rain(scene: Scene, clock: { value: number }) {
  const rnd = randomSource(7198)
  const points: number[] = [], alpha: number[] = []
  for (let i = 0; i < 2600; i++) {
    const outer = i < 1260
    const x = (rnd() - 0.5) * (outer ? 8 : 13.9)
    const z = outer ? -11 - rnd() * 13 : rnd() * 22 - 11
    const seed = rnd()
    const value = outer ? 0.145 : 0.051 + rnd() * 0.098
    points.push(x, seed, z, x, seed, z)
    alpha.push(value, 0)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3))
  geometry.setAttribute('weight', new Float32BufferAttribute(alpha, 1))
  const drops = new ShaderMaterial({
    uniforms: { clock, outside: { value: 1 } }, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `
      uniform float clock, outside;
      attribute float weight;
      varying float vWeight;
      void main() {
        float y = fract(position.y - clock * (1.04 + 0.26 * fract(position.x * 12.5))) * 10.3;
        float stretch = weight > 0. ? 0. : 0.13 + 0.172 * position.y;
        vec3 p = vec3(position.x + 0.038 * (y + stretch), y + stretch, position.z);
        vec4 mv = modelViewMatrix * vec4(p,1.);
        vWeight = weight * outside * smoothstep(0., 0.4, y) * smoothstep(1.5, 4.2, -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying float vWeight;
      void main() { gl_FragColor = vec4(0.33,0.51,0.7,vWeight); }
    `,
  })
  const streaks = new LineSegments(geometry, drops)
  streaks.frustumCulled = false
  scene.add(streaks)
  return streaks
}

function mist(scene: Scene, clock: { value: number }) {
  const mist = new Group()
  scene.add(mist)
  const fog = new ShaderMaterial({
    side: DoubleSide, forceSinglePass: true, depthWrite: false, transparent: true, uniforms: { clock },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 world;
      varying float depth;
      void main() {
        vUv = uv;
        world = (modelMatrix * vec4(position,1.)).xyz;
        vec4 mv = modelViewMatrix * vec4(position,1.);
        depth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 world;
      varying float depth;
      uniform float clock;
      varying vec2 vUv;
      ${noiseGLSL}
      void main() {
        vec2 p = vec2(world.x * .61 + world.z * .71, world.y * 1.22);
        vec2 wind = vec2(-clock * 0.157, clock * 0.035);
        float density = fbm(p * 0.87 + wind + fbm(p + wind * 1.7));
        float a = smoothstep(.28,.78,density) * smoothstep(1.6, 8., depth);
        a *= smoothstep(0., .12, vUv.y) * (1. - smoothstep(.16, 1., vUv.y));
        a *= 1. - smoothstep(.08, .5, abs(vUv.x-.5));
        float cold = 1. - smoothstep(0.8,9.,abs(world.x));
        vec3 color = mix(vec3(.23,.145,.085),vec3(.203,.337,.46),cold);
        gl_FragColor = vec4(color, a * .28);
      }
    `,
  })
  const geo = new PlaneGeometry(1, 1)
  for (const [x, z, w, h, yaw] of [
    [0, -11.36, 19, 4.8, 0], [0, -8.44, 17, 2.75, 0.08], [0, -5.7, 21, 1.67, -0.124],
    [-5.3, 0, 24, 1.9, 1.51], [5.27, 0, 26, 1.64, -1.64], [0, 7.61, 20, 1.49, -0.12],
  ]) {
    const bank = new Mesh(geo, fog)
    bank.scale.set(w, h, 1)
    bank.position.set(x, h * 0.5 - 0.23, z)
    bank.rotation.y = yaw
    bank.renderOrder = 2
    mist.add(bank)
  }
  return mist
}

const rippleGeometry = new BufferGeometry()
const points = new Float32Array(24 * 2 * 3)
for (let i = 0; i < 24; i++) {
  for (let j = 0; j < 2; j++) {
    const a = (i + j) * Math.PI / 12
    points.set([Math.cos(a), 0, Math.sin(a)], i * 6 + j * 3)
  }
}
rippleGeometry.setAttribute('position', new BufferAttribute(points, 3))

export class Ripples {
  private rings: { mesh: LineSegments<BufferGeometry, LineBasicMaterial>; size: number; age: number }[] = []
  private next = 0
  constructor(ground: Group) {
    for (let i = 0; i < 22; i++) {
      const mesh = new LineSegments(rippleGeometry, new LineBasicMaterial({
        transparent: true, depthWrite: false, blending: AdditiveBlending, color: new Color(0xbaddff),
      }))
      mesh.visible = false
      this.rings.push({ mesh, age: 1, size: 1 })
      ground.add(mesh)
    }
  }

  spawn(x: number, z: number, size: number) {
    const ring = this.rings[this.next]
    this.next = (this.next + 1) % this.rings.length
    ring.age = 0
    ring.size = size
    ring.mesh.position.set(x, 0.014, z)
  }

  update(dt: number) {
    for (const ring of this.rings) {
      ring.age += dt * 1.8
      ring.mesh.visible = ring.age < 1
      if (!ring.mesh.visible) continue
      ring.mesh.scale.setScalar(Math.sqrt(ring.age) * ring.size)
      ring.mesh.material.opacity = (1 - ring.age) ** 2 * 0.124
    }
  }
}

export function atmosphere(scene: Scene, ground: Group, clock: { value: number }, district = false) {
  const drops = rain(scene, clock)
  const haze = mist(scene, clock)
  const ripples = new Ripples(ground)
  const rand = randomSource(471)
  if (!district) {
    const fixtures = group(ground)
    fixtures.scale.set(hall.width, 1, hall.length)
    drops.scale.copy(fixtures.scale)
    haze.scale.copy(fixtures.scale)
    for (const side of [-1, 1]) {
      for (const [x, z] of [[3.48, -9.8], [4.14, 8.57]]) shadow(fixtures, 2, 1.8).position.set(side * x, 0.017, z)
      for (const z of [-10, -5, 0, 5, 10]) shadow(fixtures, 4.4, 4.4).position.set(side * 6, 0.018, z)
    }
  }
  let next = 0
  return {
    ripples,
    update(dt: number, x = 0, z = 0, outside = 1) {
      const rain = drops.material.uniforms.outside
      rain.value += (outside - rain.value) * (1 - Math.exp(-dt * 4.7))
      drops.position.set(x, 0, z)
      haze.position.set(x, 0, z)
      if (rain.value > .18) next -= dt
      if (next < 0) {
        ripples.spawn(x + rand() * 9.6 - 4.8, z + rand() * 17 - 8.5, 0.15 + 0.21 * rand())
        next += 0.064
      }
      ripples.update(dt)
    },
    quality(enabled: boolean) {
      drops.visible = enabled
      haze.visible = enabled
    },
  }
}
