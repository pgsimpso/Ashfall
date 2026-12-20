import {
  AdditiveBlending, Color, DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, Mesh, PlaneGeometry,
  RepeatWrapping, ShaderMaterial, Sprite, SpriteMaterial, UniformsLib, UniformsUtils, type Object3D,
} from 'three'
import type { XYZ } from '../art/model.ts'
import { randomSource } from '../game/math.ts'

function haloTexture() {
  const pixels = new Uint8Array(128 * 128 * 4)
  for (let i = 0; i < pixels.length / 4; i++) {
    const radius = Math.hypot((i % 128) - 63.5, Math.floor(i / 128) - 63.5) / 64
    // Keep hot pinpoints distinct from the softer scattering around them.
    const scatter = Math.max(0, 1 - radius)
    const strength = .79 * scatter ** 3.2 + .21 * Math.exp(-radius * radius * 64)
    pixels.set([255, 255, 255, 255 * strength], i * 4)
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
  // Attenuate additive light to avoid counting the fog colour twice.
  // Fade as the camera passes through a torch or checkpoint.
  surface.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', `
      #ifdef USE_FOG
        gl_FragColor.a *= smoothstep(.35, 1.85, vFogDepth);
        #ifdef FOG_EXP2
          gl_FragColor.a *= exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
        #endif
      #endif
    `)
  }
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
  varying float visibility;
  uniform vec2 size;
  uniform float drift, blue;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #endif
  void main() {
    vUv = uv;
    vec4 center = modelViewMatrix[3];
    visibility = smoothstep(.32, 1.45, -center.z);
    #ifdef FOG_EXP2
      visibility *= exp(-fogDensity * fogDensity * center.z * center.z);
    #endif
    // Rise along gravity on the brazier and moving axe. The lamp wick
    // instead stays inside its tilted cage. Respect parent scale in both.
    vec3 up = mix(viewMatrix[1].xyz * length(modelMatrix[1].xyz), modelViewMatrix[1].xyz, blue);
    vec2 right = vec2(up.y, -up.x) / max(length(up.xy), .001);
    center.xyz += up * size.y * (uv.y - .088);
    center.xy += right * size.x * length(modelMatrix[0].xyz) * (position.x + drift * uv.y * uv.y);
    gl_Position = projectionMatrix * center;
  }
`

// Four independent fields in a single, shared mipmapped tile. Even the small
// flames on a distant sconce sample a filtered curl instead of shimmering.
function turbulence() {
  const random = randomSource(8821)
  const bytes = Uint8Array.from({ length: 128 * 128 * 4 }, () => random() * 256)
  const tile = new DataTexture(bytes, 128, 128)
  tile.wrapS = tile.wrapT = RepeatWrapping
  tile.generateMipmaps = true
  tile.minFilter = LinearMipmapLinearFilter
  tile.magFilter = LinearFilter
  tile.needsUpdate = true
  return tile
}
const flow = turbulence()

const flameFragment = `
  varying vec2 vUv;
  varying float visibility;
  uniform sampler2D flow;
  uniform float clock, seed, blue;
  vec4 field(vec2 p) {
    // Give the advected ridges a continuous slope across texel boundaries.
    p += vec2(seed, seed * 1.618);
    vec2 f = fract(p);
    p += f * (1. - f) * (2. * f - 1.);
    return texture2D(flow, (p + .5) / 128.) - .5;
  }
  void main() {
    float h = vUv.y, x = vUv.x * 2. - 1.;
    float t = clock * (2.17 - .4 * blue);
    // A slow swaying plume carries thinner, faster tongues upward.
    vec4 plume = field(vec2(x * 1.34 + h * .67, h * 3.7 - t));
    float bend = plume.r * (.19 + h * 1.04);
    vec2 p = vec2((x + bend) * 4.3, h * 5.4 - t * 1.74) + plume.gb * 1.31;
    vec4 curl = field(p);
    vec4 detail = field(p * vec2(2.7, 1.9) + curl.rg * 1.84);
    float wisps = field(p * 5.4 + detail.rg * 2.).a;
    float folds = .27 * plume.a + .43 * curl.b + .27 * detail.b + .09 * wisps;
    float width = abs(x + bend + .23 * curl.g + .05 * detail.r);
    float heat = .84 - width * (.90 + h * .39) - h * (.9 + h * .24) + folds;
    heat -= .85 * (1. - smoothstep(.01, .17, h + curl.b * .044));
    float alpha = smoothstep(-.03, .19, heat) * smoothstep(0., .32, 1. - abs(x));
    alpha *= smoothstep(0., .09, h) * (1. - smoothstep(.68, 1., h));
    vec3 ember = mix(vec3(1.33, .038, .002), vec3(.01, .14, 1.8), blue);
    vec3 body = mix(vec3(4.82, .82, .045), vec3(.048, 1.67, 4.2), blue);
    vec3 core = mix(vec3(7.3, 3.87, .92), vec3(1.28, 3.69, 6.15), blue);
    vec3 fire = mix(ember, body, smoothstep(.025, .36, heat));
    fire = mix(fire, core, smoothstep(.32, .66, heat + detail.g * .29));
    gl_FragColor = vec4(fire, alpha * visibility);
  }
`

const plane = new PlaneGeometry(1, 1)

export function flame(parent: Object3D, xyz: XYZ, width: number, height: number,
  clock: { value: number }, seed = 0, blue = false) {
  const shader = new ShaderMaterial({
    uniforms: {
      ...UniformsUtils.clone(UniformsLib.fog),
      size: { value: [width, height] }, seed: { value: seed }, clock, flow: { value: flow },
      drift: { value: 0 }, blue: { value: blue ? 1 : 0 },
    },
    side: DoubleSide, forceSinglePass: true, depthWrite: false, transparent: true, fog: true,
    vertexShader: flameVertex, fragmentShader: flameFragment,
  })
  const fire = new Mesh(plane, shader)
  fire.frustumCulled = false
  fire.position.set(...xyz)
  fire.renderOrder = 4
  parent.add(fire)
  return fire
}
