import * as T from 'three'

const DEFAULT_COMPILE = T.Material.prototype.onBeforeCompile

const MAP_384 = ['ashlar', 'slate', 'basalt', 'iron'] as const
const MAP_512 = ['cloth', 'wood'] as const
const NORM_384 = ['ashlar-n', 'slate-n', 'basalt-n', 'iron-n'] as const
const NORM_512 = ['cloth-n', 'wood-n', 'grain-n'] as const

const MAP_ID = new Map<string, number>([
  ['ashlar', 1],
  ['slate', 2],
  ['basalt', 3],
  ['iron', 4],
  ['cloth', 5],
  ['wood', 6],
])

const NORM_ID = new Map<string, number>([
  ['ashlar-n', 1],
  ['slate-n', 2],
  ['basalt-n', 3],
  ['iron-n', 4],
  ['cloth-n', 5],
  ['wood-n', 6],
  ['grain-n', 7],
])

function hasDefaultUvTransform(tex: T.Texture | null | undefined): boolean {
  if (!tex) return true
  return (
    Math.abs(tex.repeat.x - 1) < 1e-4 &&
    Math.abs(tex.repeat.y - 1) < 1e-4 &&
    Math.abs(tex.offset.x) < 1e-4 &&
    Math.abs(tex.offset.y) < 1e-4 &&
    Math.abs(tex.rotation) < 1e-4
  )
}

function buildArrayTexture(
  textures: (T.Texture | undefined)[],
  w: number,
  h: number,
  srgb: boolean,
  fallbackRGBA: [number, number, number, number],
): T.DataArrayTexture {
  const depth = textures.length
  const data = new Uint8Array(w * h * 4 * depth)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!

  for (let layer = 0; layer < depth; layer++) {
    const tex = textures[layer]
    const img = tex?.image as CanvasImageSource | undefined
    const off = layer * w * h * 4
    if (img && (('width' in img && (img as HTMLImageElement).width > 0) || ('naturalWidth' in img && (img as HTMLImageElement).naturalWidth > 0))) {
      ctx.save()
      ctx.setTransform(1, 0, 0, -1, 0, h)
      ctx.clearRect(0, 0, w, h)
      ctx.drawImage(img, 0, 0, w, h)
      ctx.restore()
      data.set(ctx.getImageData(0, 0, w, h).data, off)
    } else {
      for (let i = 0; i < w * h * 4; i += 4) {
        data[off + i] = fallbackRGBA[0]
        data[off + i + 1] = fallbackRGBA[1]
        data[off + i + 2] = fallbackRGBA[2]
        data[off + i + 3] = fallbackRGBA[3]
      }
    }
  }

  const arr = new T.DataArrayTexture(data, w, h, depth)
  arr.format = T.RGBAFormat
  arr.type = T.UnsignedByteType
  arr.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace
  arr.wrapS = arr.wrapT = T.RepeatWrapping
  arr.magFilter = T.NearestFilter
  arr.minFilter = T.LinearMipmapNearestFilter
  arr.anisotropy = 2
  arr.generateMipmaps = true
  arr.flipY = false
  arr.needsUpdate = true
  return arr
}

export interface UberPbrContext {
  uMap384: T.DataArrayTexture
  uMap512: T.DataArrayTexture
  uNorm384: T.DataArrayTexture
  uNorm512: T.DataArrayTexture
  clothImg: unknown
  cache: Map<string, T.MeshStandardMaterial>
  canUse(mat: T.Material): mat is T.MeshStandardMaterial
  /**
   * Encodes compact Uint8 attributes:
   * - pbr = [rough/2, metal, normScale/2, useRoughMap] (0..255)
   * - tex = [albedoId + (flatShading ? 16 : 0), normalId + (isBackFace ? 16 : 0)]
   */
  encodeBytes(mat: T.MeshStandardMaterial, isBackFace?: boolean): { pbr: [number, number, number, number]; tex: [number, number] }
  bucketKey(mat: T.MeshStandardMaterial): string
  getMaterial(rep: T.MeshStandardMaterial): T.MeshStandardMaterial
}

const UBER_TBN_GLSL = `
uniform highp sampler2DArray uMap384;
uniform highp sampler2DArray uMap512;
uniform highp sampler2DArray uNorm384;
uniform highp sampler2DArray uNorm512;
varying vec4 vUberPbr;
varying vec2 vUberTex;
varying vec2 vUberUv;
mat3 uberTangentFrame( vec3 q0, vec3 q1, vec2 st0, vec2 st1, vec3 N ) {
  vec3 q1perp = cross( q1, N );
  vec3 q0perp = cross( N, q0 );
  vec3 T = q1perp * st0.x + q0perp * st1.x;
  vec3 B = q1perp * st0.y + q0perp * st1.y;
  float det = max( dot( T, T ), dot( B, B ) );
  float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
  return mat3( T * scale, B * scale, N );
}
`

const UBER_MAP_GLSL = `
int uberRawX = int( floor( vUberTex.x + 0.5 ) );
int uberRawY = int( floor( vUberTex.y + 0.5 ) );
int uberMId = uberRawX - ( uberRawX / 16 ) * 16;
bool uberFlat = uberRawX >= 16;
int uberNId = uberRawY - ( uberRawY / 16 ) * 16;
bool uberBack = uberRawY >= 16;
if ( uberMId >= 1 ) {
  diffuseColor *= ( uberMId <= 4 )
    ? texture( uMap384, vec3( vUberUv, float( uberMId - 1 ) ) )
    : texture( uMap512, vec3( vUberUv, float( uberMId - 5 ) ) );
}
`

const UBER_ROUGH_GLSL = `
float roughnessFactor = vUberPbr.x * 2.0;
if ( vUberPbr.w > 0.5 ) {
  roughnessFactor *= texture( uNorm512, vec3( vUberUv, 3.0 ) ).g;
}
`

const UBER_METAL_GLSL = `
float metalnessFactor = vUberPbr.y;
`

// Compute screen-space derivatives in uniform control flow ONCE, then apply flat shading (if flagged)
// and tangent-space normal mapping (with exact back-face TBN parity matching Three.js DOUBLE_SIDED).
const UBER_NORM_GLSL = `
vec3 uberQ0 = dFdx( - vViewPosition );
vec3 uberQ1 = dFdy( - vViewPosition );
vec2 uberSt0 = dFdx( vUberUv );
vec2 uberSt1 = dFdy( vUberUv );
if ( uberFlat ) {
  normal = normalize( cross( uberQ0, uberQ1 ) );
}
if ( uberNId >= 1 ) {
  mat3 uberTbn = uberTangentFrame( uberQ0, uberQ1, uberSt0, uberSt1, normal );
  vec3 uberMapN = ( ( uberNId <= 4 )
    ? texture( uNorm384, vec3( vUberUv, float( uberNId - 1 ) ) ).xyz
    : texture( uNorm512, vec3( vUberUv, float( uberNId - 5 ) ) ).xyz ) * 2.0 - 1.0;
  uberMapN.xy *= vUberPbr.z * ( uberBack ? -2.0 : 2.0 );
  normal = normalize( uberTbn * uberMapN );
}
`

const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)))

/**
 * Builds native-resolution WebGL2 `DataArrayTexture`s (384x384 and 512x512, zero resampling)
 * from the textures already present on the scene's materials, unifying smooth/flat and
 * front/double-sided opaque retro PBR materials onto a single FrontSide Uber-PBR shader.
 */
export function createUberPbr(scene: T.Scene): UberPbrContext | null {
  if (typeof document === 'undefined') return null

  const byName = new Map<string, T.Texture>()
  const inspect = (tex: T.Texture | null | undefined) => {
    if (tex?.name && tex.image && !byName.has(tex.name)) byName.set(tex.name, tex)
  }
  scene.traverse(obj => {
    if (!(obj instanceof T.Mesh)) return
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
    for (const mat of mats) {
      if (mat instanceof T.MeshStandardMaterial) {
        inspect(mat.map)
        inspect(mat.normalMap)
        inspect(mat.roughnessMap)
      }
    }
  })

  const sample = byName.get('iron') ?? byName.get('ashlar') ?? byName.get('cloth')
  const img = sample?.image as { naturalWidth?: number; width?: number } | undefined
  if (!img || !((img.naturalWidth ?? img.width ?? 0) >= 64)) return null

  const uMap384 = buildArrayTexture(MAP_384.map(n => byName.get(n)), 384, 384, true, [255, 255, 255, 255])
  const uMap512 = buildArrayTexture(MAP_512.map(n => byName.get(n)), 512, 512, true, [255, 255, 255, 255])
  const uNorm384 = buildArrayTexture(NORM_384.map(n => byName.get(n)), 384, 384, false, [128, 128, 255, 255])
  const uNorm512 = buildArrayTexture(
    [...NORM_512.map(n => byName.get(n)), byName.get('cloth')],
    512,
    512,
    false,
    [128, 128, 255, 255],
  )
  const clothImg = byName.get('cloth')?.image ?? null
  const cache = new Map<string, T.MeshStandardMaterial>()

  const canUse = (mat: T.Material): mat is T.MeshStandardMaterial => {
    if (!(mat instanceof T.MeshStandardMaterial)) return false
    if (mat.side === T.BackSide) return false
    if (mat.userData?.dynamicMat || mat.transparent || mat.alphaTest > 1e-4) return false
    if (mat.onBeforeCompile !== DEFAULT_COMPILE && !mat.userData?.ditherTag) return false
    if (mat.emissive.getHex() !== 0 || mat.emissiveMap || mat.bumpMap || mat.metalnessMap || mat.alphaMap) return false
    if (!mat.fog || !mat.depthWrite || !mat.depthTest) return false
    if (mat.roughness < 0 || mat.roughness > 2.0 || mat.metalness < 0 || mat.metalness > 1.0) return false
    if (mat.normalMap && (mat.normalScale.x < 0 || mat.normalScale.x > 2.0 || Math.abs(mat.normalScale.x - mat.normalScale.y) > 1e-4)) {
      return false
    }
    if (mat.map && (!MAP_ID.has(mat.map.name) || !hasDefaultUvTransform(mat.map))) return false
    if (mat.normalMap && (!NORM_ID.has(mat.normalMap.name) || !hasDefaultUvTransform(mat.normalMap))) return false
    if (mat.roughnessMap) {
      const sameCloth = (clothImg && mat.roughnessMap.image === clothImg) || mat.roughnessMap.name === 'cloth'
      if (!sameCloth || !hasDefaultUvTransform(mat.roughnessMap)) return false
    }
    return true
  }

  const encodeBytes = (mat: T.MeshStandardMaterial, isBackFace = false) => {
    const mId = (mat.map ? (MAP_ID.get(mat.map.name) ?? 0) : 0) + (mat.flatShading ? 16 : 0)
    const nId = (mat.normalMap ? (NORM_ID.get(mat.normalMap.name) ?? 0) : 0) + (isBackFace ? 16 : 0)
    const nScale = mat.normalMap ? mat.normalScale.x : 0
    const rMap = mat.roughnessMap ? 255 : 0
    return {
      pbr: [byte(mat.roughness * 0.5), byte(mat.metalness), byte(nScale * 0.5), rMap] as [number, number, number, number],
      tex: [mId, nId] as [number, number],
    }
  }

  // Flat-shading and DoubleSide are both encoded per-vertex/geometry so ALL opaque Uber materials
  // with the same envMapIntensity & ditherTag collapse onto 1 single FrontSide shader program!
  const bucketKey = (mat: T.MeshStandardMaterial): string => {
    const tag = mat.userData?.ditherTag ?? ''
    const env = Math.round(mat.envMapIntensity * 100)
    return `uber|${env}|${tag}`
  }

  const getMaterial = (rep: T.MeshStandardMaterial): T.MeshStandardMaterial => {
    const key = bucketKey(rep)
    const existing = cache.get(key)
    if (existing) return existing

    const mat = new T.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.1,
      envMapIntensity: rep.envMapIntensity,
      flatShading: false,
      side: T.FrontSide,
      vertexColors: true,
    })
    const ditherTag = rep.userData?.ditherTag as string | undefined
    const ditherCompile = ditherTag ? rep.onBeforeCompile : null
    const ditherKey = ditherTag ? rep.customProgramCacheKey() : ''
    if (ditherTag) mat.userData.ditherTag = ditherTag
    mat.userData.uberPbr = true

    mat.customProgramCacheKey = () => `uberPbr:${ditherKey}`
    mat.onBeforeCompile = (shader, renderer) => {
      if (ditherCompile) ditherCompile.call(mat, shader, renderer)
      Object.assign(shader.uniforms, {
        uMap384: { value: uMap384 },
        uMap512: { value: uMap512 },
        uNorm384: { value: uNorm384 },
        uNorm512: { value: uNorm512 },
      })
      shader.vertexShader =
        'attribute vec4 aUberPbr;\nattribute vec2 aUberTex;\nvarying vec4 vUberPbr;\nvarying vec2 vUberTex;\nvarying vec2 vUberUv;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvUberPbr = aUberPbr;\nvUberTex = aUberTex;\nvUberUv = uv;',
        )
      shader.fragmentShader =
        UBER_TBN_GLSL +
        shader.fragmentShader
          .replace('#include <map_fragment>', UBER_MAP_GLSL)
          .replace('#include <roughnessmap_fragment>', UBER_ROUGH_GLSL)
          .replace('#include <metalnessmap_fragment>', UBER_METAL_GLSL)
          .replace('#include <normal_fragment_maps>', UBER_NORM_GLSL)
    }

    cache.set(key, mat)
    return mat
  }

  return { uMap384, uMap512, uNorm384, uNorm512, clothImg, cache, canUse, encodeBytes, bucketKey, getMaterial }
}
