import {
  AdditiveBlending, BufferGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute,
  Mesh, PlaneGeometry, RingGeometry, ShaderMaterial, Vector3, type Group, type Scene,
} from 'three'
import { clamp } from '../game/math.ts'
import type { Duel } from '../game/duel.ts'
import { attacks, knellDelay, isRing } from '../game/moves.ts'
import { group } from '../art/model.ts'
import { noiseGLSL } from './flame.ts'

const standardVertex = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`

export class Shockwave {
  readonly root: Group
  readonly intensity = { value: 0 }

  constructor(scene: Scene, clock: { value: number }, blue: boolean) {
    this.root = group(scene)
    const uniforms = { clock, power: this.intensity, blue: { value: blue ? 1 : 0 } }
    const fire = new ShaderMaterial({
      vertexShader: standardVertex, uniforms, side: DoubleSide, transparent: true, forceSinglePass: true,
      depthWrite: false, blending: AdditiveBlending,
      fragmentShader: `
        varying vec2 vUv;
        uniform float clock, power, blue;
        ${noiseGLSL}
        void main() {
          vec2 coords = vec2(vUv.x * 95., vUv.y * 2. - 5. * clock);
          float heat = fbm(coords + vec2(fbm(coords * 1.62), 0.));
          float h = vUv.y;
          float a = smoothstep(-.17, .38, heat * 1.1 - h - 0.07) * (1. - h);
          vec3 light = mix(vec3(2.8, 0.25, 0.013), vec3(0.04, 0.68, 3.3), blue);
          gl_FragColor = vec4(light + (1. - smoothstep(0., .31, h)) * vec3(1.3,1.25,0.41), power * a);
        }
      `,
    })
    const sheet = new Mesh(new CylinderGeometry(1.01, 1, 1, 128, 1, true), fire)
    sheet.position.y = 0.5
    sheet.renderOrder = 4
    this.root.add(sheet)
    const edge = new Mesh(new RingGeometry(0.69, 1.16, 128), new ShaderMaterial({
      vertexShader: standardVertex, uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending,
      fragmentShader: `
        varying vec2 vUv;
        uniform float power, blue;
        void main() {
          float r = length(vUv - 0.5) * 2.32;
          float a = 1. - smoothstep(.0, .145, abs(r - 1.0));
          vec3 color = mix(vec3(2.4,.29,.025), vec3(.18,1.31,3.69), blue);
          gl_FragColor = vec4(color, power * (0.28 * a + 0.72 * pow(a, 7.)));
        }
      `,
    }))
    edge.rotation.x = -Math.PI / 2
    edge.renderOrder = 4
    this.root.add(edge)
    this.root.visible = false
  }

  show(x: number, z: number, radius: number, strength: number, height: number) {
    this.intensity.value = strength
    this.root.visible = strength > 0
    this.root.position.set(x, 0.02, z)
    this.root.scale.set(radius, height, radius)
  }
}

/** An eruption can start while a previous wave is still crossing the floor. */
export function fireRings(scene: Scene, clock: { value: number }) {
  const warning = new Shockwave(scene, clock, false)
  const rings: Shockwave[] = []
  return ({ fiend, waves, result }: Duel) => {
    warning.root.visible = false
    if (!result && fiend.attack && isRing(fiend.attack)) {
      const spec = attacks[fiend.attack]
      const echo = fiend.attack === 'knell' && fiend.phase === 2 && fiend.time >= spec.contact
      const t = echo ? (fiend.time - spec.contact) / knellDelay : fiend.time / spec.contact
      if (t < 1) warning.show(fiend.x, fiend.z, spec.reach, t * 0.6, 0.14 + 0.23 * t)
    }
    while (rings.length < waves.length) rings.push(new Shockwave(scene, clock, false))
    for (let i = 0; i < rings.length; i++) {
      const wave = waves[i]
      if (wave && !result) rings[i].show(wave.x, wave.z, wave.radius, 1, 0.87)
      else rings[i].root.visible = false
    }
  }
}

const samples = 36
export class WeaponTrail {
  private readonly points = Array.from({ length: samples }, () => ({
    tip: new Vector3(), inside: new Vector3(), time: -10,
  }))
  private readonly position = new Float32BufferAttribute(new Float32Array(samples * 6), 3)
  private readonly uv = new Float32BufferAttribute(new Float32Array(samples * 4), 2)
  private readonly ribbon: Mesh
  private readonly geometry = new BufferGeometry()

  constructor(scene: Scene, enemy = false) {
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
          float n = fbm(vUv * vec2(5., 9.));
          float band = 1. - abs(vUv.y - .18) * 1.59;
          float a = smoothstep(.05, .8, band + n - .5) * smoothstep(0., .14, vUv.y) * t;
          vec3 c = mix(vec3(3.7,.72,.062), vec3(2.6,.074,.015), red);
          gl_FragColor = vec4(c * (0.62 + 0.68*n), a);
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
      const p = this.points.pop()!
      p.tip.copy(tip).lerp(grip, -0.21)
      p.inside.copy(tip).lerp(grip, 0.43)
      p.time = now
      this.points.unshift(p)
    }
    let n = 0
    for (const p of this.points) {
      const weight = clamp(1 - (now - p.time) / 0.187)
      if (!weight) break
      this.position.setXYZ(2 * n, p.tip.x, p.tip.y, p.tip.z)
      this.position.setXYZ(2 * n + 1, p.inside.x, p.inside.y, p.inside.z)
      this.uv.setXY(2 * n, weight, 0)
      this.uv.setXY(2 * n + 1, weight, 1)
      n++
    }
    this.ribbon.visible = n > 1
    this.geometry.setDrawRange(0, Math.max(0, n - 1) * 6)
    this.position.needsUpdate = this.uv.needsUpdate = true
  }

  clear() {
    for (const p of this.points) p.time = -10
  }
}

export function soulFire(scene: Scene) {
  const mat = new ShaderMaterial({
    uniforms: { progress: { value: 0 } }, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(0.,0.,0.,1.);
        mv.xy += position.xy;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float progress;
      ${noiseGLSL}
      void main() {
        vec2 p = vUv * 2. - 1.;
        float t = progress;
        float d = length(p);
        vec2 dir = p / max(d, 0.01);
        float n = fbm(6. * p - dir * t * 5. + 0.38 * fbm(p * 9. - t * 4.));
        float rim = 1. - smoothstep(0.005, .275, abs(d + (n - .5) * .47 - sqrt(t) * .94));
        float cloud = pow(max(0., 1. - d), 2.) * (1. + 1.7 * n);
        float streak = pow(max(0., 1. - abs(p.y)), 93.) * (1. - smoothstep(0.,1.,d));
        vec3 c = mix(vec3(.018,.317,1.39),vec3(.55,2.8,4.3),smoothstep(.28,.77,n));
        c = (rim * rim + cloud) * c + streak * vec3(.59,1.32,2.);
        c += vec3(0.49,1.18,3.) * cloud * cloud;
        float low = smoothstep(-.34, -.12, p.y);
        gl_FragColor = vec4(c, low * pow(1. - t, 2.1) * (1. - smoothstep(.78,1.,d)));
      }
    `,
  })
  const shell = new Mesh(new PlaneGeometry(6.98, 6.98), mat)
  shell.renderOrder = 8
  shell.visible = false
  scene.add(shell)
  return shell
}
