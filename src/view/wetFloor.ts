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
    // Use the walkable surface as the mirror's near plane. Without this the
    // reflected camera looks into the solid foundations beneath the parish.
    this.mirror.updateMatrixWorld()
    const world = this.mirror.matrixWorld.elements
    const projection = this.mirror.projectionMatrix.elements
    // Row two of the camera transform gives world height in view coordinates.
    // Scale it to the far corner of the frustum (oblique near-plane clipping).
    const span = Math.abs(world[1] / projection[0]) + Math.abs(world[5] / projection[5])
      - world[9] + world[13] / camera.far
    if (span <= 0) return // The entire floor is below the view.
    const scale = 2 / span
    projection[2] = world[1] * scale
    projection[6] = world[5] * scale
    projection[10] = world[9] * scale + 1
    projection[14] = world[13] * scale
    this.mirror.projectionMatrixInverse.copy(this.mirror.projectionMatrix).invert()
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
        // The flat areas of the slate map are centred on 136/255, not 128/255.
        uSlopeBias: { value: normalMap.name === 'slate-n' ? 0.055 : 0 },
      })
      shader.vertexShader = 'varying float vFloorHeight;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vFloorHeight = (modelMatrix * vec4(position, 1.)).y;
      `)
      shader.fragmentShader = `
        varying float vFloorHeight;
        uniform sampler2D tMirror, tRelief, tNoise;
        uniform vec2 uScreen;
        uniform float uReflection, uTime, uSlopeBias;
      ` + shader.fragmentShader
        .replace('#include <roughnessmap_fragment>', `
          #include <roughnessmap_fragment>
          float low = texture2D(tRelief, vMapUv).r;
          vec2 grain = texture2D(tNoise, vMapUv * 0.38).xy - 0.5;
          float wet = 1.0 - smoothstep(0.43, 0.72, low + grain.x * 0.48);
          roughnessFactor = mix(0.44, 0.16, wet);
          diffuseColor.rgb *= 0.86 + 0.48 * grain.y - wet * 0.31;
        `)
        .replace('#include <normal_fragment_maps>', `
          #include <normal_fragment_maps>
          normal = normalize(normal - (tbn[0] + tbn[1]) * uSlopeBias);
        `)
        .replace('#include <opaque_fragment>', `
          outgoingLight -= reflectedLight.directSpecular * (0.91 - wet * 0.28);
          outgoingLight -= reflectedLight.indirectSpecular * 0.998;
          // Avoid projecting the near deck onto a different storey across
          // the stairwell or lift shaft.
          float onDeck = 1. - smoothstep(.02, .42, abs(vFloorHeight));
          if (uReflection > 0.) {
            vec2 coords = gl_FragCoord.xy / uScreen;
            coords.y = 1. - coords.y;
            // Project the perturbed reflection back through the flat mirror.
            // Highlights follow the slab normals as the camera turns.
            vec3 view = normalize(vViewPosition);
            vec3 bend = reflect(reflect(-view, normal), nonPerturbedNormal) + view;
            vec2 ripple = texture2D(tNoise, vMapUv * 4. + vec2(-0.009, 0.014) * uTime).xy - 0.5;
            vec2 offset = bend.xy * vec2(.35 * uScreen.y / uScreen.x, -.21) + .018 * grain + .008 * ripple;
            offset = clamp(offset, -.065, .065) * (1. - wet * .62);
            coords += offset * smoothstep(vec2(0.), vec2(.08), min(coords, 1. - coords));
            // A short vertical lobe softens bright subpixel lights on rough stone.
            vec2 blur = vec2(0., roughnessFactor * .014);
            vec3 reflected = texture2D(tMirror, coords).rgb * .5
              + (texture2D(tMirror, coords - blur).rgb + texture2D(tMirror, coords + blur).rgb) * .25;
            float grazing = 1. - clamp(dot(view, normal), 0., 1.);
            float weight = (.038 + .42 * pow(grazing, 2.4)) * (.25 + wet * .86);
            outgoingLight += min(vec3(2.8), reflected) * weight * onDeck;
          }
          #include <opaque_fragment>
        `)
    }
    return mat
  }
}
