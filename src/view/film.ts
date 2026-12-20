import {
  DepthTexture, HalfFloatType, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry, Scene,
  ShaderMaterial, UnsignedByteType, Vector2, WebGLRenderTarget, type DirectionalLight,
  type PerspectiveCamera, type WebGLRenderer,
} from 'three'
import { fogMaterial, gatherFog, updateFog } from './fog.ts'

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`

// Half-resolution highlights, then progressively wider diffusion around light sources.
const diffusion = `
  varying vec2 vUv;
  uniform sampler2D inputMap;
  uniform vec2 tap;
  uniform bool first;
  void main() {
    vec3 c = texture2D(inputMap, vUv + tap).rgb;
    c += texture2D(inputMap, vUv - tap).rgb;
    c += texture2D(inputMap, vUv + tap * vec2(1., -1.)).rgb;
    c += texture2D(inputMap, vUv + tap * vec2(-1., 1.)).rgb;
    c *= 0.25;
    if (first) c = min(c, vec3(9.0)) * smoothstep(0.33, 1.5, max(c.r, max(c.g, c.b)));
    gl_FragColor = vec4(c, 1.);
  }
`

const composite = `
  varying vec2 vUv;
  uniform sampler2D image, halo1, halo2, halo3, halo4;
  uniform float hurt, flash, clock, vignette;
  uniform vec2 texel;
  ${gatherFog}

  // Short-range ambient occlusion in view space. The radius is in metres,
  // so changing the camera's near plane at a wall doesn't change its reach.
  uniform vec2 lens;
  uniform bool occlusion;
  vec3 positionAt(vec2 uv) {
    return vec3((uv * 2. - 1.) * lens, -1.) * depthAt(uv);
  }
  float corners(vec2 uv) {
    vec3 p = positionAt(uv);
    vec3 normal = normalize(cross(dFdx(p), dFdy(p)));
    if (-p.z > 32.) return 0.;
    vec2 size = .5 / (-p.z * lens);
    vec2 direction = vec2(.84, .54);
    float blocked = 0.;
    for (int i = 0; i < 12; ++i) {
      direction = mat2(-.73737,.67549,-.67549,-.73737) * direction;
      float t = (float(i) + .5) / 12.;
      vec3 delta = positionAt(uv + direction * size * (.035 + .58 * t * t)) - p;
      float d = max(.001, length(delta));
      blocked += max(0., dot(normal, delta) / d - .119) * (1. - smoothstep(.12, .73, d));
    }
    return min(.46, .145 * blocked) * (1. - smoothstep(15., 32., -p.z));
  }

  vec3 screen(vec2 p) { return texture2D(image, p).rgb; }
  float luma(vec3 rgb) { return dot(rgb, vec3(0.299, 0.587, 0.114)); }
  vec3 antialias(vec2 p) {
    vec3 c = screen(p);
    float a = luma(screen(p - texel * 0.7));
    float b = luma(screen(p + texel * vec2(0.7, -0.7)));
    float d = luma(screen(p + texel * vec2(-0.7, 0.7)));
    float e = luma(screen(p + texel * 0.7));
    float high = max(max(a,b), max(d,e));
    float low = min(min(a,b), min(d,e));
    if (high - low < max(0.008, high * 0.2)) return c;
    vec2 dir = vec2(-a - b + d + e, a + d - b - e);
    dir *= texel / max(length(dir), 0.01);
    return c * 0.4 + 0.3 * (screen(p + dir * 0.71) + screen(p - dir * 0.71));
  }
  void main() {
    vec2 p = vUv;
    vec2 uv = p * 2. - 1.;
    float radial = dot(uv,uv);
    vec3 c = antialias(p);
    if (occlusion) c *= 1. - corners(p) * (1. - smoothstep(.18, 1., luma(c)));
    vec4 fog = fogAt(p);
    c = c * (1. - fog.a) + fog.rgb;
    c += texture2D(halo1,p).rgb * 0.14 + texture2D(halo2,p).rgb * 0.16;
    c += texture2D(halo3,p).rgb * 0.23 + texture2D(halo4,p).rgb * 0.25;
    c *= 1.0 - vignette * smoothstep(0.12, 2.05, radial);
    c += (0.06 + radial * radial) * hurt * vec3(0.29, 0.006, 0.001);
    c += flash * vec3(0.19, 0.58, 1.0);
    c = max(vec3(0.), c);
    // Film curve with a cool toe, preserving the saturation of hot embers.
    c = (c * (2.25 * c + 0.09)) / (c * (2.20 * c + 0.68) + 0.18);
    c = mix(vec3(luma(c)), c, 0.92);
    c = pow(clamp(c, 0., 1.), vec3(0.4545));
    c += vec3(0.008, 0.014, 0.019) * (1.0 - c);
    float noise = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(0.06711,0.0058388)) + clock * 0.01));
    gl_FragColor = vec4(c + (noise - 0.5) * 0.017, 1.0);
  }
`

export class Film {
  readonly input: WebGLRenderTarget
  private readonly levels: WebGLRenderTarget[]
  private readonly scene = new Scene()
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 2)
  private readonly blur = new ShaderMaterial({
    vertexShader, fragmentShader: diffusion, depthTest: false, depthWrite: false,
    uniforms: { inputMap: { value: null }, tap: { value: new Vector2() }, first: { value: false } },
  })
  private readonly quad = new Mesh(new PlaneGeometry(2, 2), this.blur)
  private readonly final: ShaderMaterial
  private readonly air: ShaderMaterial
  private readonly haze: WebGLRenderTarget

  constructor(hdr: boolean, district: boolean) {
    const type = hdr ? HalfFloatType : UnsignedByteType
    const depth = new DepthTexture(1, 1)
    this.input = new WebGLRenderTarget(1, 1, { type, depthTexture: depth })
    this.haze = new WebGLRenderTarget(1, 1, { type, depthBuffer: false })
    this.air = fogMaterial(vertexShader, depth, district)
    this.levels = Array.from({ length: 5 }, () => new WebGLRenderTarget(1, 1, {
      minFilter: LinearFilter, magFilter: LinearFilter, type, depthBuffer: false,
    }))
    this.final = new ShaderMaterial({
      vertexShader, fragmentShader: composite, depthTest: false, depthWrite: false,
      uniforms: {
        image: { value: this.input.texture }, texel: { value: new Vector2() },
        sceneDepth: { value: depth }, clip: this.air.uniforms.clip,
        lens: this.air.uniforms.lens, occlusion: { value: true },
        haze: { value: this.haze.texture }, hazeSize: { value: new Vector2() },
        halo1: { value: this.levels[1].texture }, halo2: { value: this.levels[2].texture },
        halo3: { value: this.levels[3].texture }, halo4: { value: this.levels[4].texture },
        hurt: { value: 0 }, flash: { value: 0 }, clock: { value: 0 }, vignette: { value: 0.58 },
      },
    })
    this.quad.frustumCulled = false
    this.scene.add(this.quad)
  }

  resize(w: number, h: number, low: boolean) {
    this.input.setSize(w, h)
    this.final.uniforms.occlusion.value = !low
    this.final.uniforms.texel.value.set(1 / w, 1 / h)
    const ratio = Math.min(low ? .25 : .5, Math.sqrt((low ? 64000 : 342000) / (w * h)))
    this.haze.setSize(Math.ceil(w * ratio), Math.ceil(h * ratio))
    this.air.uniforms.samples.value = low ? 11 : 22
    this.final.uniforms.hazeSize.value.set(this.haze.width, this.haze.height)
    for (const target of this.levels) {
      w = Math.max(1, Math.ceil(w / 2))
      h = Math.max(1, Math.ceil(h / 2))
      target.setSize(w, h)
    }
  }

  finish(renderer: WebGLRenderer, camera: PerspectiveCamera, moon: DirectionalLight, elevation: number,
    time: number, hurt: number, flash: number, lightning: number) {
    updateFog(this.air, camera, moon, elevation, time, lightning)
    this.quad.material = this.air
    renderer.setRenderTarget(this.haze)
    renderer.render(this.scene, this.camera)
    this.quad.material = this.blur
    let source = this.input
    for (const target of this.levels) {
      const tap = source === this.input ? 0.5 : 0.93
      this.blur.uniforms.inputMap.value = source.texture
      this.blur.uniforms.tap.value.set(tap / source.width, tap / source.height)
      this.blur.uniforms.first.value = source === this.input
      renderer.setRenderTarget(target)
      renderer.render(this.scene, this.camera)
      source = target
    }
    this.quad.material = this.final
    this.final.uniforms.clock.value = time
    this.final.uniforms.hurt.value = hurt
    this.final.uniforms.flash.value = flash
    renderer.setRenderTarget(null)
    renderer.render(this.scene, this.camera)
  }
}
