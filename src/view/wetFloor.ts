import {
  Color, Group, HalfFloatType, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry,
  Texture, UnsignedByteType, Vector2, Vector3, WebGLRenderTarget, type Scene, type WebGLRenderer,
} from 'three'
import { mesh } from '../art/model.ts'
import { hall } from '../game/moves.ts'
import type { Maps } from '../art/materials.ts'

// The reflected pass sees the nave from beneath the floor. The wet material breaks
// that reflection up with two scales of relief and the height of the individual slabs.
export class WetFloor {
  readonly ground = new Group()
  readonly stone: MeshStandardMaterial
  readonly slate: MeshStandardMaterial
  private readonly mirror = new PerspectiveCamera()
  private readonly target: WebGLRenderTarget
  private readonly size = new Vector2()
  private readonly enabled = { value: 1 }
  private readonly direction = new Vector3()
  private readonly time = { value: 0 }

  constructor(scene: Scene, maps: Maps, hdr: boolean, chapel = true) {
    this.target = new WebGLRenderTarget(1, 1, { type: hdr ? HalfFloatType : UnsignedByteType })
    scene.add(this.ground)
    this.stone = this.makeMaterial(maps('flagstone'), maps('flagstone-n'), maps)
    this.slate = this.makeMaterial(maps('slate'), maps('slate-n'), maps)
    if (!chapel) return
    const strip = (material: MeshStandardMaterial, x: number, width: number, u: number, v: number) => {
      const shape = new PlaneGeometry(width * hall.width, 27 * hall.length)
      const uv = shape.getAttribute('uv')
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u * hall.width, uv.getY(i) * v * hall.length)
      const slab = mesh(this.ground, shape, material, [x * hall.width, 0, 0])
      slab.rotation.x = -Math.PI / 2
      slab.castShadow = false
    }
    strip(this.stone, 0, 5.4, 2, 14)
    for (const side of [-1, 1]) strip(this.slate, side * 6.7, 8, 1.9, 7)
  }

  resize(width: number, height: number, reflect: boolean) {
    this.size.set(width, height)
    this.target.setSize(Math.ceil(width * 0.42), Math.ceil(height * 0.42))
    this.enabled.value = reflect ? 1 : 0
  }

  render(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, time: number) {
    this.time.value = time
    if (!this.enabled.value) return
    this.mirror.copy(camera)
    this.mirror.position.y *= -1
    camera.getWorldDirection(this.direction)
    this.direction.y *= -1
    this.mirror.lookAt(this.direction.add(this.mirror.position))
    this.ground.visible = false
    renderer.shadowMap.autoUpdate = false
    renderer.setRenderTarget(this.target)
    renderer.render(scene, this.mirror)
    renderer.shadowMap.autoUpdate = true
    this.ground.visible = true
  }

  private makeMaterial(map: Texture, normalMap: Texture, maps: Maps) {
    const mat = new MeshStandardMaterial({
      map, normalMap, color: new Color(0xa9b5c0), roughness: 0.34, metalness: 0.1,
      normalScale: new Vector2(0.84, 0.84), envMapIntensity: 0.08,
    })
    mat.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, {
        tMirror: { value: this.target.texture }, tRelief: { value: maps('flagstone-height') },
        tNoise: { value: maps('basalt-n') }, uScreen: { value: this.size }, uReflection: this.enabled, uTime: this.time,
      })
      shader.fragmentShader = `
        uniform sampler2D tMirror, tRelief, tNoise;
        uniform vec2 uScreen;
        uniform float uReflection, uTime;
      ` + shader.fragmentShader
        .replace('#include <roughnessmap_fragment>', `
          #include <roughnessmap_fragment>
          float low = texture2D(tRelief, vMapUv).r;
          vec2 grain = texture2D(tNoise, vMapUv * 0.38).xy - 0.5;
          float wet = 1.0 - smoothstep(0.36, 0.72, low + grain.x * 0.4);
          roughnessFactor = mix(0.42, 0.15, wet);
          diffuseColor.rgb *= 0.86 + 0.48 * grain.y - wet * 0.31;
        `)
        .replace('#include <opaque_fragment>', `
          vec2 distort = texture2D(normalMap, vNormalMapUv).xy - 0.5;
          vec2 coords = gl_FragCoord.xy / uScreen;
          coords.y = 1.0 - coords.y;
          vec2 ripple = texture2D(tNoise, vMapUv * 4. + vec2(-0.009, 0.014) * uTime).xy - 0.5;
          coords += (distort * vec2(0.23, 0.7) + 0.024 * grain + 0.007 * ripple) * (1.0 - wet * 0.45);
          float grazing = 1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);
          vec3 reflected = texture2D(tMirror, clamp(coords, 0.001, 0.999)).rgb;
          float weight = (0.035 + 0.42 * pow(grazing, 2.4)) * (0.30 + wet * 0.83);
          outgoingLight -= reflectedLight.directSpecular * (0.91 - wet * 0.28);
          outgoingLight -= reflectedLight.indirectSpecular * 0.998;
          outgoingLight += min(vec3(3.5), reflected) * weight * uReflection;
          #include <opaque_fragment>
        `)
    }
    return mat
  }
}
