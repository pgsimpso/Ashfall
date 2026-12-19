import {
  AdditiveBlending, Color, DataTexture, DoubleSide, LinearFilter, Mesh, PlaneGeometry,
  ShaderMaterial, Sprite, SpriteMaterial, type Object3D,
} from 'three'
import type { XYZ } from '../art/model.ts'

function haloTexture() {
  const pixels = new Uint8Array(128 * 128 * 4)
  for (let i = 0; i < pixels.length / 4; i++) {
    const radius = Math.hypot((i % 128) - 63.5, Math.floor(i / 128) - 63.5) / 64
    const strength = Math.max(0, 1 - radius)
    pixels.set([255, 255, 255, 255 * strength ** 2.3], i * 4)
  }
  const tex = new DataTexture(pixels, 128, 128)
  tex.minFilter = tex.magFilter = LinearFilter
  tex.needsUpdate = true
  return tex
}

const glowMap = haloTexture()

export function halo(parent: Object3D, xyz: XYZ, color: number, size: number, intensity: number) {
  const surface = new SpriteMaterial({
    map: glowMap, color: new Color(color).multiplyScalar(intensity),
    depthWrite: false, transparent: true, blending: AdditiveBlending,
  })
  const light = new Sprite(surface)
  light.position.set(...xyz)
  light.scale.set(size, size, 1)
  light.renderOrder = 6
  parent.add(light)
  return light
}

export const noiseGLSL = `
  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  float noise(vec2 p) {
    vec2 a = floor(p);
    vec2 f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(hash12(a), hash12(a + vec2(1.,0.)), f.x),
               mix(hash12(a + vec2(0.,1.)), hash12(a + 1.), f.x), f.y);
  }
  float fbm(vec2 p) {
    return noise(p) * 0.53 + noise(p * 2.05) * 0.27 + noise(p * 4.16) * 0.14 + noise(p * 8.42) * 0.06;
  }
`

const flameVertex = `
  varying vec2 vUv;
  uniform vec2 size;
  uniform float drift;
  void main() {
    vUv = uv;
    vec4 center = modelViewMatrix * vec4(0., 0., 0., 1.);
    center.xy += size * vec2(position.x + drift * uv.y * uv.y, uv.y - 0.09);
    gl_Position = projectionMatrix * center;
  }
`

const flameFragment = `
  varying vec2 vUv;
  uniform float clock, seed, blue;
  ${noiseGLSL}
  void main() {
    float time = 2.6 * clock + seed;
    vec2 p = vUv;
    float h = p.y;
    float x = (p.x - 0.5) * 2.;
    float curl = fbm(vec2(x * 2.1 + seed, h * 4.2 - time));
    x += (curl - 0.5) * (0.31 + h * 1.16);
    float n = fbm(vec2(x * 3.25 + seed, h * 3.5 - time * 1.37 + curl));
    float edge = 0.73 - abs(x) * (0.87 + 0.57 * h) - h * 0.94;
    float fire = edge + (n - 0.47) * 1.32 + 0.31 * (curl - 0.5);
    fire -= 0.94 * (1. - smoothstep(0., 0.17, h));
    float alpha = smoothstep(0., 0.24, fire) * (1. - smoothstep(0.76, 1., h));
    alpha *= smoothstep(0., 0.18, min(vUv.x, 1. - vUv.x));
    vec3 ember = mix(vec3(1.1, 0.044, 0.003), vec3(0.01, 0.25, 1.98), blue);
    vec3 center = mix(vec3(6.0, 1.50, 0.176), vec3(0.23, 2.67, 6.0), blue);
    vec3 c = mix(ember, center, smoothstep(0., 0.55, fire));
    c += smoothstep(0.31, 0.65, fire) * vec3(3.6, 3.35, 2.95);
    gl_FragColor = vec4(c, alpha);
  }
`

const plane = new PlaneGeometry(1, 1)

export function flame(parent: Object3D, xyz: XYZ, width: number, height: number,
  clock: { value: number }, seed = 0, blue = false) {
  const shader = new ShaderMaterial({
    uniforms: {
      size: { value: [width, height] }, seed: { value: seed }, clock,
      drift: { value: 0 }, blue: { value: blue ? 1 : 0 },
    },
    side: DoubleSide, forceSinglePass: true, depthWrite: false, transparent: true,
    vertexShader: flameVertex, fragmentShader: flameFragment,
  })
  const fire = new Mesh(plane, shader)
  fire.frustumCulled = false
  fire.position.set(...xyz)
  fire.renderOrder = 4
  parent.add(fire)
  return fire
}
