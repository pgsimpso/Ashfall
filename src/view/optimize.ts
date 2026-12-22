import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { contactShadowInstMat, contactShadowPlane } from './atmosphere.ts'
import { flameInstFrag, flameInstVert, flamePlane, flowTex, glowTex } from './flame.ts'
import { createUberPbr, type UberPbrContext } from './uberPbr.ts'

const _m0 = new T.Matrix4()
const _m1 = new T.Matrix4()
const _v0 = new T.Vector3()
const _s0 = new T.Sphere()
const _s1 = new T.Sphere()
const _b0 = new T.Box3()
const _b1 = new T.Box3()
const _frustum = new T.Frustum()
const _projScreen = new T.Matrix4()

const DEFAULT_COMPILE = T.Material.prototype.onBeforeCompile
const HIDDEN_LAYER = 31

export function isEffectiveVisible(obj: T.Object3D): boolean {
  for (let p: T.Object3D | null = obj; p; p = p.parent) {
    if (!p.visible) return false
  }
  return true
}

function isCustomShader(mat: T.Material): boolean {
  if (mat instanceof T.ShaderMaterial) return true
  if (mat.onBeforeCompile !== DEFAULT_COMPILE && !mat.userData?.ditherTag) return true
  return false
}

export function canMergeMaterial(mat: T.Material): boolean {
  if (mat.userData?.dynamicMat) return false
  if (mat.transparent) return false
  if (isCustomShader(mat)) return false
  return mat instanceof T.MeshStandardMaterial || mat instanceof T.MeshBasicMaterial
}

function texKey(tex: T.Texture | null | undefined): string {
  return tex ? tex.uuid : ''
}

export function areMaterialsCompatible(a: T.Material, b: T.Material, uber?: UberPbrContext | null): boolean {
  if (uber && uber.canUse(a) && uber.canUse(b)) {
    return uber.bucketKey(a) === uber.bucketKey(b)
  }
  if (a === b) return true
  if (!canMergeMaterial(a) || !canMergeMaterial(b)) return false
  if (uber && (uber.canUse(a) || uber.canUse(b))) return false
  if (a.type !== b.type) return false
  if (a.side !== b.side || a.depthWrite !== b.depthWrite || a.depthTest !== b.depthTest) return false
  if (Math.abs(a.alphaTest - b.alphaTest) > 1e-4) return false
  if ((a.userData?.ditherTag ?? '') !== (b.userData?.ditherTag ?? '')) return false

  if (a instanceof T.MeshBasicMaterial && b instanceof T.MeshBasicMaterial) {
    return a.fog === b.fog && texKey(a.map) === texKey(b.map)
  }

  if (a instanceof T.MeshStandardMaterial && b instanceof T.MeshStandardMaterial) {
    if (a.fog !== b.fog || a.flatShading !== b.flatShading) return false
    if (
      texKey(a.map) !== texKey(b.map) ||
      texKey(a.normalMap) !== texKey(b.normalMap) ||
      texKey(a.roughnessMap) !== texKey(b.roughnessMap) ||
      texKey(a.metalnessMap) !== texKey(b.metalnessMap) ||
      texKey(a.bumpMap) !== texKey(b.bumpMap) ||
      texKey(a.emissiveMap) !== texKey(b.emissiveMap)
    ) {
      return false
    }
    if (a.bumpMap && Math.abs(a.bumpScale - b.bumpScale) > 1e-4) return false
    if (a.normalMap && (Math.abs(a.normalScale.x - b.normalScale.x) > 0.12 || Math.abs(a.normalScale.y - b.normalScale.y) > 0.12)) {
      return false
    }
    if (a.emissive.getHex() !== b.emissive.getHex()) return false
    if (a.emissive.getHex() !== 0 && Math.abs(a.emissiveIntensity - b.emissiveIntensity) > 1e-3) return false
    if (Math.abs(a.envMapIntensity - b.envMapIntensity) > 0.06) return false
    if (Math.abs(a.roughness - b.roughness) > 0.09) return false
    if (Math.abs(a.metalness - b.metalness) > 0.05) return false
    return true
  }
  return false
}

function materialUsesUv(mat: T.Material): boolean {
  if (mat instanceof T.MeshBasicMaterial) return !!mat.map
  if (mat instanceof T.MeshStandardMaterial) {
    return !!(mat.map || mat.normalMap || mat.roughnessMap || mat.metalnessMap || mat.bumpMap || mat.emissiveMap)
  }
  return true
}

function splitGeometryByGroup(geo: T.BufferGeometry, mats: T.Material | T.Material[]): Array<{ geo: T.BufferGeometry; mat: T.Material }> {
  if (!Array.isArray(mats)) return [{ geo: geo.clone(), mat: mats }]
  if (!geo.groups.length) return [{ geo: geo.clone(), mat: mats[0] }]

  const srcIdx = geo.index
  const posAttr = geo.attributes.position
  const vCount = posAttr.count
  const attrNames = Object.keys(geo.attributes)
  const out: Array<{ geo: T.BufferGeometry; mat: T.Material }> = []

  for (const grp of geo.groups) {
    const mat = mats[grp.materialIndex ?? 0]
    if (!mat || grp.count <= 0) continue
    const oldToNew = new Int32Array(vCount).fill(-1)
    const used: number[] = []
    const newIdx = new Uint32Array(grp.count)
    for (let i = 0; i < grp.count; i++) {
      const orig = srcIdx ? srcIdx.getX(grp.start + i) : grp.start + i
      let mapped = oldToNew[orig]
      if (mapped === -1) {
        mapped = used.length
        oldToNew[orig] = mapped
        used.push(orig)
      }
      newIdx[i] = mapped
    }
    const sub = new T.BufferGeometry()
    const uCount = used.length
    for (const name of attrNames) {
      const a = geo.attributes[name]
      if (!(a instanceof T.BufferAttribute)) continue
      const itemSize = a.itemSize
      const src = a.array
      const Ctor = src.constructor as new (len: number) => T.TypedArray
      const dst = new Ctor(uCount * itemSize)
      for (let i = 0; i < uCount; i++) {
        const o = used[i] * itemSize
        const d = i * itemSize
        for (let k = 0; k < itemSize; k++) dst[d + k] = src[o + k]
      }
      sub.setAttribute(name, new T.BufferAttribute(dst, itemSize, a.normalized))
    }
    sub.setIndex(new T.BufferAttribute(uCount < 65536 ? new Uint16Array(newIdx) : newIdx, 1))
    out.push({ geo: sub, mat })
  }
  return out
}

function ensureIndexed(geo: T.BufferGeometry): void {
  if (geo.index) return
  const cnt = geo.attributes.position.count
  const arr = cnt < 65536 ? new Uint16Array(cnt) : new Uint32Array(cnt)
  for (let i = 0; i < cnt; i++) arr[i] = i
  geo.setIndex(new T.BufferAttribute(arr, 1))
}

function packUberAttributes(geo: T.BufferGeometry, mat: T.MeshStandardMaterial, uber: UberPbrContext, isBack = false): void {
  const cnt = geo.attributes.position.count
  const { pbr, tex } = uber.encodeBytes(mat, isBack)
  const pbrArr = new Uint8Array(cnt * 4)
  const texArr = new Uint8Array(cnt * 2)
  for (let i = 0; i < cnt; i++) {
    const i4 = i * 4
    pbrArr[i4] = pbr[0]
    pbrArr[i4 + 1] = pbr[1]
    pbrArr[i4 + 2] = pbr[2]
    pbrArr[i4 + 3] = pbr[3]
    const i2 = i * 2
    texArr[i2] = tex[0]
    texArr[i2 + 1] = tex[1]
  }
  geo.setAttribute('aUberPbr', new T.BufferAttribute(pbrArr, 4, true))
  geo.setAttribute('aUberTex', new T.BufferAttribute(texArr, 2, false))
}

/**
 * Duplicates a DoubleSide geometry's triangles with flipped winding, negated normals,
 * and the Uber back-face TBN parity bit so it renders identically under FrontSide culling
 * without spawning separate DOUBLE_SIDED shader programs or draw calls.
 */
function expandDoubleSidedUber(geo: T.BufferGeometry): T.BufferGeometry {
  ensureIndexed(geo)
  const idx = geo.index!
  const vCount = geo.attributes.position.count
  const iCount = idx.count
  const out = new T.BufferGeometry()

  for (const name of Object.keys(geo.attributes)) {
    const a = geo.attributes[name]
    if (!(a instanceof T.BufferAttribute)) continue
    const itemSize = a.itemSize
    const src = a.array
    const Ctor = src.constructor as new (len: number) => T.TypedArray
    const dst = new Ctor(vCount * 2 * itemSize)
    dst.set(src, 0)
    dst.set(src, vCount * itemSize)
    if (name === 'normal') {
      const start = vCount * itemSize
      for (let i = start; i < dst.length; i++) dst[i] = -dst[i]
    } else if (name === 'aUberTex') {
      const start = vCount * 2
      for (let i = start; i < dst.length; i += 2) dst[i + 1] = (dst[i + 1] | 16)
    }
    out.setAttribute(name, new T.BufferAttribute(dst, itemSize, a.normalized))
  }

  const totalV = vCount * 2
  const srcIdx = idx.array
  const newIdx = totalV < 65536 ? new Uint16Array(iCount * 2) : new Uint32Array(iCount * 2)
  newIdx.set(srcIdx, 0)
  for (let i = 0; i < iCount; i += 3) {
    newIdx[iCount + i] = srcIdx[i] + vCount
    newIdx[iCount + i + 1] = srcIdx[i + 2] + vCount
    newIdx[iCount + i + 2] = srcIdx[i + 1] + vCount
  }
  out.setIndex(new T.BufferAttribute(newIdx, 1))
  geo.dispose()
  return out
}

function bakeVertexColors(geo: T.BufferGeometry, mat: T.Material): void {
  const cnt = geo.attributes.position.count
  const m = mat as T.MeshStandardMaterial | T.MeshBasicMaterial
  const col = m.color
  const mr = col ? col.r : 1
  const mg = col ? col.g : 1
  const mb = col ? col.b : 1
  const existing = m.vertexColors ? geo.attributes.color : undefined
  const dst = new Float32Array(cnt * 3)
  if (existing) {
    for (let i = 0; i < cnt; i++) {
      dst[i * 3] = existing.getX(i) * mr
      dst[i * 3 + 1] = existing.getY(i) * mg
      dst[i * 3 + 2] = existing.getZ(i) * mb
    }
  } else {
    for (let i = 0; i < cnt; i++) {
      dst[i * 3] = mr
      dst[i * 3 + 1] = mg
      dst[i * 3 + 2] = mb
    }
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(dst, 3))
}

function normalizeGeometryForMerge(
  geo: T.BufferGeometry,
  mat: T.Material,
  needsUv: boolean,
  bakeColor: boolean,
  keepExistingVCol: boolean,
  isSkinned: boolean,
  uber?: UberPbrContext | null,
): T.BufferGeometry {
  ensureIndexed(geo)
  const cnt = geo.attributes.position.count
  if (!geo.attributes.normal) geo.computeVertexNormals()

  const useUber = !!(uber && uber.canUse(mat))
  if (needsUv || useUber) {
    if (!geo.attributes.uv) {
      geo.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(cnt * 2), 2))
    }
  } else if (geo.attributes.uv) {
    geo.deleteAttribute('uv')
  }

  if (bakeColor || useUber) {
    bakeVertexColors(geo, mat)
  } else if (keepExistingVCol) {
    if (!geo.attributes.color) {
      const dst = new Float32Array(cnt * 3).fill(1)
      geo.setAttribute('color', new T.Float32BufferAttribute(dst, 3))
    }
  } else if (geo.attributes.color) {
    geo.deleteAttribute('color')
  }

  if (useUber) {
    packUberAttributes(geo, mat as T.MeshStandardMaterial, uber!)
  }

  const keep = new Set(['position', 'normal'])
  if (needsUv || useUber) keep.add('uv')
  if (bakeColor || useUber || keepExistingVCol) keep.add('color')
  if (useUber) {
    keep.add('aUberPbr')
    keep.add('aUberTex')
  }
  if (isSkinned) {
    keep.add('skinIndex')
    keep.add('skinWeight')
  }
  for (const key of Object.keys(geo.attributes)) {
    if (!keep.has(key)) geo.deleteAttribute(key)
  }
  geo.clearGroups()

  if (useUber && mat.side === T.DoubleSide) {
    return expandDoubleSidedUber(geo)
  }
  return geo
}

function makeMergedMaterial(rep: T.Material, mats: T.Material[], bakeColor: boolean, uber?: UberPbrContext | null): T.Material {
  if (uber && uber.canUse(rep)) {
    return uber.getMaterial(rep)
  }
  // Never clone single-material buckets (especially dynamicMat with vertexColors like Hound glass!).
  if (!bakeColor) return rep
  const clone = rep.clone() as T.MeshStandardMaterial | T.MeshBasicMaterial
  clone.color.setRGB(1, 1, 1)
  clone.vertexColors = true
  if (rep instanceof T.MeshStandardMaterial && clone instanceof T.MeshStandardMaterial) {
    let rSum = 0
    let mSum = 0
    for (const m of mats) {
      const sm = m as T.MeshStandardMaterial
      rSum += sm.roughness
      mSum += sm.metalness
    }
    clone.roughness = rSum / mats.length
    clone.metalness = mSum / mats.length
  }
  if (rep.userData?.ditherTag) {
    clone.onBeforeCompile = rep.onBeforeCompile
    clone.customProgramCacheKey = rep.customProgramCacheKey
    clone.userData = { ...rep.userData }
  }
  clone.needsUpdate = true
  return clone
}

interface MergeItem {
  geo: T.BufferGeometry
  mat: T.Material
  castShadow: boolean
  receiveShadow: boolean
}

interface MergeBucket {
  rep: T.Material
  castShadow: boolean
  receiveShadow: boolean
  items: MergeItem[]
}

function bucketItems(items: MergeItem[], uber?: UberPbrContext | null): MergeBucket[] {
  const buckets: MergeBucket[] = []
  for (const item of items) {
    let found: MergeBucket | undefined
    for (const b of buckets) {
      if (b.castShadow === item.castShadow && b.receiveShadow === item.receiveShadow && areMaterialsCompatible(b.rep, item.mat, uber)) {
        found = b
        break
      }
    }
    if (found) found.items.push(item)
    else buckets.push({ rep: item.mat, castShadow: item.castShadow, receiveShadow: item.receiveShadow, items: [item] })
  }
  return buckets
}

function finalizeBucket(bucket: MergeBucket, isSkinned: boolean, uber?: UberPbrContext | null): { geo: T.BufferGeometry; mat: T.Material } | null {
  const useUber = !!(uber && uber.canUse(bucket.rep))
  const uniqueMats = new Set(bucket.items.map(i => i.mat))
  const repVCol = !!(bucket.rep as T.MeshStandardMaterial | T.MeshBasicMaterial).vertexColors
  const bakeColor = useUber || uniqueMats.size > 1
  const keepExistingVCol = !bakeColor && repVCol
  const needsUv = useUber || materialUsesUv(bucket.rep)
  const geos = bucket.items.map(i => normalizeGeometryForMerge(i.geo, i.mat, needsUv, bakeColor, keepExistingVCol, isSkinned, uber))
  const merged = geos.length > 1 ? mergeGeometries(geos, false) : geos[0]
  if (!merged) return null
  if (geos.length > 1) {
    for (const g of geos) g.dispose()
  }
  const mat = makeMergedMaterial(bucket.rep, [...uniqueMats], bakeColor, uber)
  return { geo: merged, mat }
}

function isExcludedByAncestry(obj: T.Object3D, excluded: Set<T.Object3D>): boolean {
  for (let p: T.Object3D | null = obj; p; p = p.parent) {
    if (excluded.has(p)) return true
  }
  return false
}

function isSpecialMesh(obj: T.Object3D): boolean {
  if (obj instanceof T.InstancedMesh) return true
  const ud = obj.userData
  return !!(ud?.flame || ud?.halo || ud?.contactShadow || ud?.dynamicGeo)
}

/**
 * Merges an articulated character rig's rigid meshes and compatible garment SkinnedMeshes
 * into minimal unified SkinnedMeshes sharing a single Skeleton attached to the animated Groups.
 */
export function mergeRig(
  root: T.Object3D,
  exclude: T.Object3D[] = [],
  uber?: UberPbrContext | null,
): { skeleton: T.Skeleton; meshes: T.SkinnedMesh[] } {
  root.updateWorldMatrix(true, true)
  const invRoot = _m0.copy(root.matrixWorld).invert().clone()
  const exclSet = new Set<T.Object3D>(exclude)

  const bones: T.Bone[] = []
  const nodeToBone = new Map<T.Object3D, number>()
  const ensureBone = (parentNode: T.Object3D): number => {
    const prev = nodeToBone.get(parentNode)
    if (prev !== undefined) return prev
    const b = new T.Bone()
    parentNode.add(b)
    b.updateWorldMatrix(true, false)
    const idx = bones.length
    bones.push(b)
    nodeToBone.set(parentNode, idx)
    return idx
  }

  const candidates: T.Mesh[] = []
  root.traverse(obj => {
    if (!(obj instanceof T.Mesh)) return
    if (isSpecialMesh(obj) || isExcludedByAncestry(obj, exclSet)) return
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
    if (mats.some(m => m.transparent || isCustomShader(m))) return
    if (obj instanceof T.SkinnedMesh) {
      const sk = obj.skeleton
      if (!sk || !sk.bones.length) return
      for (const bone of sk.bones) {
        if (!bone.parent) return
        if (bone.position.lengthSq() > 1e-8 || Math.abs(bone.quaternion.w - 1) > 1e-6) return
        let inside = false
        for (let p: T.Object3D | null = bone.parent; p; p = p.parent) {
          if (p === root) {
            inside = true
            break
          }
        }
        if (!inside) return
      }
    }
    candidates.push(obj)
  })

  if (candidates.length <= 1) {
    return { skeleton: new T.Skeleton([]), meshes: [] }
  }

  const items: MergeItem[] = []
  const oldBonesToRemove = new Set<T.Bone>()
  const meshesToRemove: T.Mesh[] = []

  for (const m of candidates) {
    if (m instanceof T.SkinnedMesh) {
      const boneMap = m.skeleton.bones.map(orig => {
        oldBonesToRemove.add(orig)
        return ensureBone(orig.parent!)
      })
      const rel = _m1.multiplyMatrices(invRoot, m.bindMatrix)
      const parts = splitGeometryByGroup(m.geometry, m.material)
      for (const part of parts) {
        part.geo.applyMatrix4(rel)
        const si = part.geo.attributes.skinIndex
        const sw = part.geo.attributes.skinWeight
        const cnt = part.geo.attributes.position.count
        const newSi = new Uint16Array(cnt * 4)
        const newSw = new Float32Array(cnt * 4)
        for (let i = 0; i < cnt; i++) {
          const w0 = sw.getX(i), w1 = sw.getY(i), w2 = sw.getZ(i), w3 = sw.getW(i)
          newSi[i * 4] = w0 > 0 ? boneMap[si.getX(i)] : 0
          newSi[i * 4 + 1] = w1 > 0 ? boneMap[si.getY(i)] : 0
          newSi[i * 4 + 2] = w2 > 0 ? boneMap[si.getZ(i)] : 0
          newSi[i * 4 + 3] = w3 > 0 ? boneMap[si.getW(i)] : 0
          newSw[i * 4] = w0
          newSw[i * 4 + 1] = w1
          newSw[i * 4 + 2] = w2
          newSw[i * 4 + 3] = w3
        }
        part.geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(newSi, 4))
        part.geo.setAttribute('skinWeight', new T.Float32BufferAttribute(newSw, 4))
        items.push({ geo: part.geo, mat: part.mat, castShadow: m.castShadow, receiveShadow: m.receiveShadow })
      }
      meshesToRemove.push(m)
    } else {
      const bIdx = ensureBone(m.parent!)
      const rel = _m1.multiplyMatrices(invRoot, m.matrixWorld)
      const parts = splitGeometryByGroup(m.geometry, m.material)
      for (const part of parts) {
        part.geo.applyMatrix4(rel)
        const cnt = part.geo.attributes.position.count
        const si = new Uint16Array(cnt * 4)
        const sw = new Float32Array(cnt * 4)
        for (let i = 0; i < cnt; i++) {
          si[i * 4] = bIdx
          sw[i * 4] = 1
        }
        part.geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4))
        part.geo.setAttribute('skinWeight', new T.Float32BufferAttribute(sw, 4))
        items.push({ geo: part.geo, mat: part.mat, castShadow: m.castShadow, receiveShadow: m.receiveShadow })
      }
      meshesToRemove.push(m)
    }
  }

  const newBoneSet = new Set(bones)
  for (const m of meshesToRemove) {
    m.parent?.remove(m)
    m.geometry.dispose()
  }
  for (const ob of oldBonesToRemove) {
    if (!newBoneSet.has(ob)) ob.parent?.remove(ob)
  }

  root.updateWorldMatrix(true, true)
  const skeleton = new T.Skeleton(bones)
  const buckets = bucketItems(items, uber)
  const created: T.SkinnedMesh[] = []

  for (const bucket of buckets) {
    const res = finalizeBucket(bucket, true, uber)
    if (!res) continue
    const sm = new T.SkinnedMesh(res.geo, res.mat)
    sm.castShadow = bucket.castShadow
    sm.receiveShadow = bucket.receiveShadow
    sm.boundingSphere = new T.Sphere(new T.Vector3(0, 1.5, 0), 6.5)
    sm.frustumCulled = true
    root.add(sm)
    sm.updateWorldMatrix(true, false)
    sm.bind(skeleton)
    created.push(sm)
  }

  for (const ex of exclude) {
    if (ex instanceof T.Group) consolidateGroupMaterials(ex, [ex], false, uber)
  }

  return { skeleton, meshes: created }
}

/**
 * Recursively splits large static meshes along their longest X/Y/Z axis into tight spatial
 * tiles so shadow, planar reflection, and main cameras frustum-cull off-screen architecture
 * and Three.js front-to-back sorting maximizes hardware Early-Z rejection.
 */
function splitStaticSpatial(geo: T.BufferGeometry, depth = 0): T.BufferGeometry[] {
  const idx = geo.index
  const pos = geo.attributes.position
  if (!idx || !pos || depth >= 3) {
    geo.computeBoundingSphere()
    return [geo]
  }
  const triCount = (idx.count / 3) | 0
  geo.computeBoundingBox()
  const bb = geo.boundingBox
  if (!bb) return [geo]
  const sx = bb.max.x - bb.min.x
  const sy = bb.max.y - bb.min.y
  const sz = bb.max.z - bb.min.z
  const spans = [sx, sy, sz]
  const maxSpan = Math.max(sx, sy, sz)
  const shouldSplit = (triCount >= 7500 && maxSpan >= 16) || (triCount >= 18000 && maxSpan >= 10)
  if (!shouldSplit) {
    geo.computeBoundingSphere()
    return [geo]
  }

  // Try axes longest-first using the triangle-centroid mean so lopsided spires/towers still split evenly.
  const axes = [0, 1, 2].sort((a, b) => spans[b] - spans[a])
  const pa = pos.array
  const ia = idx.array
  const minHalfIndices = Math.min(3600, Math.max(600, Math.floor(triCount * 0.15) * 3))
  let halves: number[][] | null = null

  for (const axis of axes) {
    if (spans[axis] < 10) continue
    let sum = 0
    for (let t = 0; t < triCount; t++) {
      const t3 = t * 3
      sum += (pa[ia[t3] * 3 + axis] + pa[ia[t3 + 1] * 3 + axis] + pa[ia[t3 + 2] * 3 + axis]) / 3
    }
    const splitVal = sum / triCount
    const cand: number[][] = [[], []]
    for (let t = 0; t < triCount; t++) {
      const t3 = t * 3
      const i0 = ia[t3], i1 = ia[t3 + 1], i2 = ia[t3 + 2]
      const c = (pa[i0 * 3 + axis] + pa[i1 * 3 + axis] + pa[i2 * 3 + axis]) / 3
      cand[c < splitVal ? 0 : 1].push(i0, i1, i2)
    }
    if (cand[0].length >= minHalfIndices && cand[1].length >= minHalfIndices) {
      halves = cand
      break
    }
  }
  if (!halves) {
    geo.computeBoundingSphere()
    return [geo]
  }

  const vCount = pos.count
  const attrNames = Object.keys(geo.attributes)
  const out: T.BufferGeometry[] = []
  for (const tris of halves) {
    const map = new Int32Array(vCount).fill(-1)
    const used: number[] = []
    const newIdx = new Uint32Array(tris.length)
    for (let i = 0; i < tris.length; i++) {
      const orig = tris[i]
      let m = map[orig]
      if (m === -1) {
        m = used.length
        map[orig] = m
        used.push(orig)
      }
      newIdx[i] = m
    }
    const sub = new T.BufferGeometry()
    const uCount = used.length
    for (const name of attrNames) {
      const a = geo.attributes[name]
      if (!(a instanceof T.BufferAttribute)) continue
      const itemSize = a.itemSize
      const src = a.array
      const Ctor = src.constructor as new (len: number) => T.TypedArray
      const dst = new Ctor(uCount * itemSize)
      for (let i = 0; i < uCount; i++) {
        const o = used[i] * itemSize
        const d = i * itemSize
        for (let k = 0; k < itemSize; k++) dst[d + k] = src[o + k]
      }
      sub.setAttribute(name, new T.BufferAttribute(dst, itemSize, a.normalized))
    }
    sub.setIndex(new T.BufferAttribute(uCount < 65536 ? new Uint16Array(newIdx) : newIdx, 1))
    out.push(...splitStaticSpatial(sub, depth + 1))
  }
  geo.dispose()
  return out
}

/**
 * Consolidates opaque non-dynamic meshes across one or more static groups into `targetHost`,
 * merging compatible (or Uber-PBR) materials and optionally freezing `matrixAutoUpdate`.
 */
export function consolidateGroupMaterials(
  targetHost: T.Object3D,
  sources: T.Object3D[] = [targetHost],
  freezeStatic = true,
  uber?: UberPbrContext | null,
): number {
  targetHost.updateWorldMatrix(true, true)
  const invTarget = _m0.copy(targetHost.matrixWorld).invert().clone()
  const candidates: T.Mesh[] = []

  for (const src of sources) {
    src.updateWorldMatrix(true, true)
    src.traverse(obj => {
      if (!(obj instanceof T.Mesh) || obj instanceof T.SkinnedMesh || isSpecialMesh(obj)) return
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
      if (mats.some(m => !canMergeMaterial(m))) return
      candidates.push(obj)
    })
  }

  if (!candidates.length) return 0
  const anyUber = !!(uber && candidates.some(m => !Array.isArray(m.material) && uber.canUse(m.material)))
  if (candidates.length === 1 && !anyUber) {
    if (freezeStatic) {
      candidates[0].updateMatrix()
      candidates[0].matrixAutoUpdate = false
    }
    return 1
  }

  const items: MergeItem[] = []
  for (const m of candidates) {
    const rel = _m1.multiplyMatrices(invTarget, m.matrixWorld)
    const parts = splitGeometryByGroup(m.geometry, m.material)
    for (const part of parts) {
      part.geo.applyMatrix4(rel)
      items.push({ geo: part.geo, mat: part.mat, castShadow: m.castShadow, receiveShadow: m.receiveShadow })
    }
  }

  const buckets = bucketItems(items, uber)
  if (!anyUber && buckets.length >= candidates.length && candidates.every(m => m.parent === targetHost)) {
    for (const item of items) item.geo.dispose()
    if (freezeStatic) {
      for (const m of candidates) {
        m.updateMatrix()
        m.matrixAutoUpdate = false
      }
    }
    return candidates.length
  }

  for (const m of candidates) {
    m.parent?.remove(m)
    m.geometry.dispose()
  }

  let created = 0
  for (const bucket of buckets) {
    const res = finalizeBucket(bucket, false, uber)
    if (!res) continue
    const pieces = freezeStatic ? splitStaticSpatial(res.geo) : [res.geo]
    // Re-center static chunks to their bounding-box center so Three.js painterSortStable draws front-to-back for Early-Z
    // (skip `-h` fire-hose dither which reads local `position.x`).
    const canRecenter = freezeStatic && res.mat.userData?.ditherTag !== '-h'
    for (const geo of pieces) {
      const mesh = new T.Mesh(geo, res.mat)
      mesh.castShadow = bucket.castShadow
      mesh.receiveShadow = bucket.receiveShadow
      if (targetHost.userData?.staticRenderOrder) mesh.renderOrder = targetHost.userData.staticRenderOrder
      if (canRecenter) {
        geo.computeBoundingBox()
        const bb = geo.boundingBox
        if (bb && !bb.isEmpty()) {
          bb.getCenter(_v0)
          if (_v0.lengthSq() > 1e-4) {
            geo.translate(-_v0.x, -_v0.y, -_v0.z)
            mesh.position.copy(_v0)
          }
        }
      }
      geo.computeBoundingSphere()
      targetHost.add(mesh)
      if (freezeStatic) {
        mesh.updateMatrix()
        mesh.matrixAutoUpdate = false
      }
      created++
    }
  }
  return created
}

function consolidateWetFloorPaving(scene: T.Scene): void {
  scene.updateMatrixWorld(true)
  const groups = new Map<string, T.Mesh[]>()
  scene.traverse(obj => {
    if (!(obj instanceof T.Mesh) || obj instanceof T.SkinnedMesh || obj instanceof T.InstancedMesh) return
    const mat = obj.material
    if (Array.isArray(mat) || !(mat instanceof T.MeshStandardMaterial)) return
    if (mat.onBeforeCompile === DEFAULT_COMPILE || mat.userData?.ditherTag || mat.userData?.uberPbr) return
    if (!obj.parent) return
    const key = `${obj.parent.uuid}|${obj.userData?.zone ?? ''}|${mat.uuid}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}`
    let arr = groups.get(key)
    if (!arr) {
      arr = []
      groups.set(key, arr)
    }
    arr.push(obj)
  })

  for (const arr of groups.values()) {
    if (arr.length < 2) {
      arr[0].updateMatrix()
      arr[0].matrixAutoUpdate = false
      continue
    }
    const first = arr[0]
    const parent = first.parent!
    const invParent = _m0.copy(parent.matrixWorld).invert().clone()
    const geos: T.BufferGeometry[] = []
    for (const m of arr) {
      const g = m.geometry.clone()
      ensureIndexed(g)
      g.applyMatrix4(_m1.multiplyMatrices(invParent, m.matrixWorld))
      geos.push(g)
    }
    const merged = mergeGeometries(geos, false)
    for (const g of geos) g.dispose()
    if (!merged) continue
    first.geometry.dispose()
    first.geometry = merged
    first.position.set(0, 0, 0)
    first.rotation.set(0, 0, 0)
    first.scale.set(1, 1, 1)
    first.updateMatrix()
    first.matrixAutoUpdate = false
    for (let i = 1; i < arr.length; i++) {
      arr[i].parent?.remove(arr[i])
      arr[i].geometry.dispose()
    }
  }
}

export interface InstancedGroupMeta {
  list: T.InstancedMesh[]
  staticBounds?: boolean
}

function computeInstancedBoundingSphere(im: T.InstancedMesh): void {
  im.geometry.computeBoundingBox()
  const gbb = im.geometry.boundingBox
  if (!gbb) return
  _b0.makeEmpty()
  for (let i = 0; i < im.count; i++) {
    im.getMatrixAt(i, _m0)
    const e = _m0.elements
    if (e[0] === 0 && e[5] === 0 && e[10] === 0) continue
    _b1.copy(gbb).applyMatrix4(_m0)
    _b0.union(_b1)
  }
  if (!_b0.isEmpty()) {
    im.boundingSphere = new T.Sphere()
    _b0.getBoundingSphere(im.boundingSphere)
    im.frustumCulled = true
  }
}

/**
 * Merges multi-material sibling InstancedMeshes that share identical per-instance matrices
 * (e.g. Chapel pews, piers, braziers, sconces) into a single Uber-PBR InstancedMesh,
 * updating the caller's live `meta.list` array in place so visibility/sway updates stay exact.
 */
function consolidateInstancedGroups(scene: T.Scene, uber: UberPbrContext | null): void {
  const seen = new Set<InstancedGroupMeta>()
  scene.traverse(obj => {
    const meta = obj.userData?.instGroup as InstancedGroupMeta | undefined
    if (meta && !seen.has(meta)) seen.add(meta)
  })

  for (const meta of seen) {
    const list = meta.list
    if (!list.length) continue
    if (uber && list.length > 1) {
      const parent = list[0].parent
      if (parent) {
        const groups = new Map<string, T.InstancedMesh[]>()
        const kept: T.InstancedMesh[] = []
        for (const im of list) {
          const mat = im.material
          if (!Array.isArray(mat) && uber.canUse(mat)) {
            const key = `${im.castShadow ? 1 : 0}|${im.receiveShadow ? 1 : 0}|${uber.bucketKey(mat)}`
            let arr = groups.get(key)
            if (!arr) { arr = []; groups.set(key, arr) }
            arr.push(im)
          } else {
            kept.push(im)
          }
        }
        for (const arr of groups.values()) {
          if (arr.length < 2) { kept.push(arr[0]); continue }
          const first = arr[0]
          const items: MergeItem[] = arr.map(im => ({
            geo: im.geometry.clone(),
            mat: im.material as T.Material,
            castShadow: im.castShadow,
            receiveShadow: im.receiveShadow,
          }))
          const res = finalizeBucket({ rep: first.material as T.Material, castShadow: first.castShadow, receiveShadow: first.receiveShadow, items }, false, uber)
          if (!res) { kept.push(...arr); continue }
          const merged = new T.InstancedMesh(res.geo, res.mat, first.count)
          merged.castShadow = first.castShadow
          merged.receiveShadow = first.receiveShadow
          merged.frustumCulled = first.frustumCulled
          merged.instanceMatrix.copy(first.instanceMatrix)
          merged.instanceMatrix.setUsage(first.instanceMatrix.usage)
          merged.instanceMatrix.needsUpdate = true
          parent.add(merged)
          for (const old of arr) {
            old.parent?.remove(old)
            old.geometry.dispose()
          }
          kept.push(merged)
        }
        list.length = 0
        list.push(...kept)
      }
    }
    if (meta.staticBounds) {
      for (const im of list) computeInstancedBoundingSphere(im)
    }
  }
}

/**
 * Converts remaining standalone eligible Mesh / InstancedMesh / SkinnedMesh objects
 * (e.g. doors, lift, pews, piers, cages, hound tail) onto the shared Uber-PBR materials
 * so they reuse the exact same WebGL shader programs and slash startup compile time.
 */
function upgradeRemainingToUberPbr(scene: T.Object3D, uber: UberPbrContext): void {
  const geoRefCount = new Map<T.BufferGeometry, number>()
  scene.traverse(obj => {
    if (obj instanceof T.Mesh) {
      geoRefCount.set(obj.geometry, (geoRefCount.get(obj.geometry) ?? 0) + 1)
    }
  })

  scene.traverse(obj => {
    if (!(obj instanceof T.Mesh)) return
    if (obj.layers.mask === ((1 << HIDDEN_LAYER) >>> 0)) return
    const ud = obj.userData
    if (ud?.flame || ud?.halo || ud?.contactShadow || ud?.dynamicGeo) return
    const mat = obj.material
    if (Array.isArray(mat) || mat.userData?.uberPbr) return
    if (!uber.canUse(mat)) return

    let geo = obj.geometry
    if ((geoRefCount.get(geo) ?? 0) > 1) {
      geoRefCount.set(geo, (geoRefCount.get(geo) ?? 1) - 1)
      geo = geo.clone()
      obj.geometry = geo
    }

    const cnt = geo.attributes.position.count
    if (!geo.attributes.normal) geo.computeVertexNormals()
    if (!geo.attributes.uv) geo.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(cnt * 2), 2))
    bakeVertexColors(geo, mat)
    packUberAttributes(geo, mat, uber)
    if (mat.side === T.DoubleSide) {
      obj.geometry = expandDoubleSidedUber(geo)
    }
    obj.material = uber.getMaterial(mat)
  })
}

export function consolidateStaticZones(scene: T.Scene, uber?: UberPbrContext | null): void {
  scene.updateMatrixWorld(true)
  const zoneMap = new Map<string, T.Object3D[]>()
  scene.traverse(obj => {
    const z = obj.userData?.staticZone
    if (typeof z === 'string' && z.length > 0) {
      let arr = zoneMap.get(z)
      if (!arr) {
        arr = []
        zoneMap.set(z, arr)
      }
      arr.push(obj)
    }
  })

  for (const [zone, objs] of zoneMap) {
    let target = objs[0]
    if (zone === 'chapel') {
      const unscaled = objs.find(o => {
        const e = o.matrixWorld.elements
        return Math.abs(e[0] - 1) < 1e-4 && Math.abs(e[5] - 1) < 1e-4 && Math.abs(e[10] - 1) < 1e-4
      })
      if (unscaled) target = unscaled
    }
    consolidateGroupMaterials(target, objs, true, uber)
  }

  consolidateWetFloorPaving(scene)
}

interface TrackedFlame {
  mesh: T.Mesh
  s: [number, number, number, number]
  drift: { value: number }
}

/**
 * Renders every flame billboard in the scene in a single instanced draw call while keeping
 * original flame meshes attached on hidden layer 31 so scale/drift/visibility code stays exact.
 */
export class FlameBatch {
  readonly items: TrackedFlame[] = []
  readonly mesh: T.InstancedMesh | null = null
  private aS: T.InstancedBufferAttribute | null = null
  private aD: T.InstancedBufferAttribute | null = null

  constructor(scene: T.Scene, clock: { value: number }) {
    scene.traverse(obj => {
      if (!(obj instanceof T.Mesh) || !obj.userData?.flame) return
      const mat = obj.material as T.ShaderMaterial
      if (!mat?.uniforms?.S || !mat?.uniforms?.drift) return
      obj.layers.set(HIDDEN_LAYER)
      this.items.push({
        mesh: obj,
        s: mat.uniforms.S.value as [number, number, number, number],
        drift: mat.uniforms.drift as { value: number },
      })
    })
    const maxCount = this.items.length
    if (!maxCount) return

    const geo = flamePlane.clone()
    this.aS = new T.InstancedBufferAttribute(new Float32Array(maxCount * 4), 4).setUsage(T.DynamicDrawUsage)
    this.aD = new T.InstancedBufferAttribute(new Float32Array(maxCount), 1).setUsage(T.DynamicDrawUsage)
    geo.setAttribute('aS', this.aS)
    geo.setAttribute('aD', this.aD)

    const instMat = new T.ShaderMaterial({
      uniforms: {
        ...T.UniformsUtils.clone(T.UniformsLib.fog),
        clock,
        F: { value: flowTex },
      },
      side: T.DoubleSide,
      forceSinglePass: true,
      depthWrite: false,
      transparent: true,
      fog: true,
      vertexShader: flameInstVert,
      fragmentShader: flameInstFrag,
    })

    const im = new T.InstancedMesh(geo, instMat, maxCount)
    im.frustumCulled = false
    im.renderOrder = 4
    im.instanceMatrix.setUsage(T.DynamicDrawUsage)
    im.count = 0
    im.visible = true
    scene.add(im)
    this.mesh = im
  }

  get count(): number {
    return this.mesh ? this.mesh.count : 0
  }

  update(): void {
    const im = this.mesh
    if (!im || !this.aS || !this.aD) return
    const sArr = this.aS.array as Float32Array
    const dArr = this.aD.array as Float32Array
    const matArr = im.instanceMatrix.array as Float32Array
    let n = 0
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i]
      const m = it.mesh
      if (!isEffectiveVisible(m)) continue
      const e = m.matrixWorld.elements
      if (e[0] * e[0] + e[1] * e[1] + e[2] * e[2] < 1e-8 && e[4] * e[4] + e[5] * e[5] + e[6] * e[6] < 1e-8) continue
      matArr.set(e, n * 16)
      const n4 = n * 4
      sArr[n4] = it.s[0]
      sArr[n4 + 1] = it.s[1]
      sArr[n4 + 2] = it.s[2]
      sArr[n4 + 3] = it.s[3]
      dArr[n] = it.drift.value
      n++
    }
    im.count = n
    im.visible = n > 0
    if (n > 0) {
      im.instanceMatrix.clearUpdateRanges()
      im.instanceMatrix.addUpdateRange(0, n * 16)
      im.instanceMatrix.needsUpdate = true
      this.aS.clearUpdateRanges()
      this.aS.addUpdateRange(0, n * 4)
      this.aS.needsUpdate = true
      this.aD.clearUpdateRanges()
      this.aD.addUpdateRange(0, n)
      this.aD.needsUpdate = true
    }
  }
}

const HALO_VERT = `
attribute vec4 aCol;
varying vec2 vUv;
varying vec4 vCol;
varying float vFogDepth;
void main() {
  vUv = uv;
  vCol = aCol;
  mat4 wm = modelMatrix * instanceMatrix;
  vec4 mvPosition = (viewMatrix * wm)[3];
  vec2 scale = vec2(length(wm[0].xyz), length(wm[1].xyz));
  mvPosition.xy += position.xy * scale;
  gl_Position = projectionMatrix * mvPosition;
  vFogDepth = -mvPosition.z;
}
`

const HALO_FRAG = `
uniform sampler2D map;
#ifdef FOG_EXP2
uniform float fogDensity;
#endif
varying vec2 vUv;
varying vec4 vCol;
varying float vFogDepth;
void main() {
  vec4 tex = texture2D(map, vUv);
  float a = vCol.a * tex.a;
  #ifdef USE_FOG
  a *= smoothstep(.35, 1.85, vFogDepth);
  #ifdef FOG_EXP2
  float d = fogDensity * vFogDepth;
  a *= exp(-d * d);
  #endif
  #endif
  gl_FragColor = vec4(vCol.rgb * tex.rgb, a);
}
`

/**
 * Renders every additive glow halo sprite in the scene in a single instanced draw call
 * with exact SpriteMaterial billboard math, scale extraction, and exponential fog fade.
 */
export class HaloBatch {
  readonly items: T.Sprite[] = []
  readonly mesh: T.InstancedMesh | null = null
  private aCol: T.InstancedBufferAttribute | null = null

  constructor(scene: T.Scene) {
    scene.traverse(obj => {
      if (!(obj instanceof T.Sprite) || !obj.userData?.halo) return
      obj.layers.set(HIDDEN_LAYER)
      this.items.push(obj)
    })
    const maxCount = this.items.length
    if (!maxCount) return

    const geo = flamePlane.clone()
    this.aCol = new T.InstancedBufferAttribute(new Float32Array(maxCount * 4), 4).setUsage(T.DynamicDrawUsage)
    geo.setAttribute('aCol', this.aCol)

    const instMat = new T.ShaderMaterial({
      uniforms: {
        ...T.UniformsUtils.clone(T.UniformsLib.fog),
        map: { value: glowTex },
      },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      fog: true,
      vertexShader: HALO_VERT,
      fragmentShader: HALO_FRAG,
    })

    const im = new T.InstancedMesh(geo, instMat, maxCount)
    im.frustumCulled = false
    im.renderOrder = 6
    im.instanceMatrix.setUsage(T.DynamicDrawUsage)
    im.count = 0
    im.visible = true
    scene.add(im)
    this.mesh = im
  }

  get count(): number {
    return this.mesh ? this.mesh.count : 0
  }

  update(): void {
    const im = this.mesh
    if (!im || !this.aCol) return
    const cArr = this.aCol.array as Float32Array
    const matArr = im.instanceMatrix.array as Float32Array
    let n = 0
    for (let i = 0; i < this.items.length; i++) {
      const sp = this.items[i]
      if (!isEffectiveVisible(sp)) continue
      const op = sp.material.opacity
      if (op <= 0.001) continue
      matArr.set(sp.matrixWorld.elements, n * 16)
      const col = sp.material.color
      const n4 = n * 4
      cArr[n4] = col.r
      cArr[n4 + 1] = col.g
      cArr[n4 + 2] = col.b
      cArr[n4 + 3] = op
      n++
    }
    im.count = n
    im.visible = n > 0
    if (n > 0) {
      im.instanceMatrix.clearUpdateRanges()
      im.instanceMatrix.addUpdateRange(0, n * 16)
      im.instanceMatrix.needsUpdate = true
      this.aCol.clearUpdateRanges()
      this.aCol.addUpdateRange(0, n * 4)
      this.aCol.needsUpdate = true
    }
  }
}

/**
 * Renders every ground contact shadow decal in 1 instanced draw call on layer 1
 * (rendered by main camera, automatically skipped by reflection camera on layer 0).
 */
export class ContactShadowBatch {
  readonly items: T.Mesh[] = []
  readonly mesh: T.InstancedMesh | null = null

  constructor(scene: T.Scene) {
    scene.traverse(obj => {
      if (!(obj instanceof T.Mesh) || !obj.userData?.contactShadow) return
      obj.layers.set(HIDDEN_LAYER)
      this.items.push(obj)
    })
    const maxCount = this.items.length
    if (!maxCount) return

    const im = new T.InstancedMesh(contactShadowPlane, contactShadowInstMat, maxCount)
    im.layers.set(1)
    im.frustumCulled = false
    im.renderOrder = 1
    im.instanceMatrix.setUsage(T.DynamicDrawUsage)
    im.count = 0
    im.visible = true
    scene.add(im)
    this.mesh = im
  }

  get count(): number {
    return this.mesh ? this.mesh.count : 0
  }

  update(): void {
    const im = this.mesh
    if (!im) return
    const matArr = im.instanceMatrix.array as Float32Array
    let n = 0
    for (let i = 0; i < this.items.length; i++) {
      const m = this.items[i]
      if (!isEffectiveVisible(m)) continue
      matArr.set(m.matrixWorld.elements, n * 16)
      n++
    }
    im.count = n
    im.visible = n > 0
    if (n > 0) {
      im.instanceMatrix.clearUpdateRanges()
      im.instanceMatrix.addUpdateRange(0, n * 16)
      im.instanceMatrix.needsUpdate = true
    }
  }
}

interface LightCandidate {
  light: T.PointLight
  x: number
  y: number
  z: number
  score: number
}

/**
 * Caps active shader PointLights at a fixed budget K while keeping every original PointLight
 * attached on hidden layer 31. Prioritizes on-screen and hero-adjacent lights over lights
 * behind the camera so every visible fixture retains full illumination.
 */
export class LightPool {
  readonly originals: T.PointLight[] = []
  readonly pooled: T.PointLight[] = []
  private candidates: LightCandidate[] = []
  activeCount = 0

  constructor(scene: T.Scene, maxLights: number) {
    scene.traverse(obj => {
      if (!(obj instanceof T.PointLight)) return
      obj.layers.set(HIDDEN_LAYER)
      obj.userData.pooled = true
      this.originals.push(obj)
    })
    const count = Math.min(maxLights, this.originals.length)
    for (let i = 0; i < count; i++) {
      const p = new T.PointLight(0xffffff, 0, 0.0001, 2)
      p.layers.set(0)
      scene.add(p)
      this.pooled.push(p)
    }
    this.candidates = this.originals.map(light => ({ light, x: 0, y: 0, z: 0, score: 0 }))
  }

  update(cam: T.Camera, heroPos?: { x: number; z: number }): void {
    const k = this.pooled.length
    if (!k) return
    cam.updateMatrixWorld()
    _projScreen.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
    _frustum.setFromProjectionMatrix(_projScreen)

    const ce = cam.matrixWorld.elements
    const fx = -ce[8]
    const fy = -ce[9]
    const fz = -ce[10]
    const cx = cam.position.x
    const cy = cam.position.y
    const cz = cam.position.z
    const hx = heroPos ? heroPos.x : cx
    const hz = heroPos ? heroPos.z : cz

    let n = 0
    for (let i = 0; i < this.originals.length; i++) {
      const orig = this.originals[i]
      if (orig.intensity <= 0.005 || !isEffectiveVisible(orig)) continue
      const e = orig.matrixWorld.elements
      const lx = e[12]
      const ly = e[13]
      const lz = e[14]
      const rad = orig.distance > 0 ? orig.distance : 50

      _s0.center.set(lx, ly, lz)
      _s0.radius = rad
      let inView = _frustum.intersectsSphere(_s0)
      if (!inView) {
        _s1.center.set(lx, -ly, lz)
        _s1.radius = rad
        inView = _frustum.intersectsSphere(_s1)
      }
      if (!inView) continue

      _v0.set(lx, ly, lz)
      const centerInView = _frustum.containsPoint(_v0)
      const dx = lx - cx
      const dy = ly - cy
      const dz = lz - cz
      const dotFwd = dx * fx + dy * fy + dz * fz
      const dCamSq = dx * dx + dy * dy + dz * dz
      const dHeroSq = (lx - hx) * (lx - hx) + (lz - hz) * (lz - hz)

      // Heavily favor lights actually visible on screen or directly on the hero over rear lights grazing the near plane.
      const viewBoost = centerInView ? 12.0 : dotFwd > 0 ? 3.0 : 0.12
      const heroBoost = dHeroSq < 20 ? 5.0 : 1.0
      const score = (orig.intensity * Math.min(rad, 20) * viewBoost * heroBoost) / Math.max(4.0, Math.min(dCamSq, dHeroSq + 4.0))

      const c = this.candidates[n++]
      c.light = orig
      c.x = lx
      c.y = ly
      c.z = lz
      c.score = score
    }

    const use = Math.min(k, n)
    for (let i = 0; i < use; i++) {
      let best = i
      let bestScore = this.candidates[i].score
      for (let j = i + 1; j < n; j++) {
        if (this.candidates[j].score > bestScore) {
          bestScore = this.candidates[j].score
          best = j
        }
      }
      if (best !== i) {
        const tmp = this.candidates[i]
        this.candidates[i] = this.candidates[best]
        this.candidates[best] = tmp
      }
      const c = this.candidates[i]
      const dst = this.pooled[i]
      dst.position.set(c.x, c.y, c.z)
      dst.color.copy(c.light.color)
      dst.intensity = c.light.intensity
      dst.distance = c.light.distance
      dst.decay = c.light.decay
    }
    for (let i = use; i < k; i++) {
      const dst = this.pooled[i]
      dst.intensity = 0
      dst.distance = 0.0001
    }
    this.activeCount = use
  }
}

interface RigSkinEntry {
  root: T.Object3D
  pelvis: T.Object3D | null
  skins: T.SkinnedMesh[]
}

export function optimizeScene(scene: T.Scene, clock: { value: number }, isParish: boolean) {
  scene.updateMatrixWorld(true)

  // 0. Build native-resolution WebGL2 DataArrayTexture Uber-PBR context when running in WebGL2 browser.
  const uber = createUberPbr(scene)

  // 1. Batch all flames, halos, and contact shadows into 1 instanced draw call each.
  const flames = new FlameBatch(scene, clock)
  const halos = new HaloBatch(scene)
  const shadows = new ContactShadowBatch(scene)

  // 2. Pool PointLights to a fixed budget K (8 in Parish covers 4 Nave braziers + hero + hit/burst flashes with zero popping; 10 in Chapel).
  const lights = new LightPool(scene, isParish ? 8 : 10)

  // 3. Merge every tagged character rig into minimal unified SkinnedMeshes.
  const rigEntries: RigSkinEntry[] = []
  const rigRoots: Array<{ root: T.Object3D; exclude: T.Object3D[] }> = []
  scene.traverse(obj => {
    const meta = obj.userData?.rigMeta as { exclude?: T.Object3D[] } | undefined
    if (meta) rigRoots.push({ root: obj, exclude: meta.exclude ?? [] })
  })
  for (const { root, exclude } of rigRoots) {
    const { meshes } = mergeRig(root, exclude, uber)
    if (meshes.length) {
      const pelvis = root.children.find(c => c instanceof T.Group) ?? null
      rigEntries.push({ root, pelvis, skins: meshes })
    }
  }

  // 4. Consolidate static architectural zones & WetFloor paving, freezing static local matrices.
  consolidateStaticZones(scene, uber)

  // 5. Merge multi-material InstancedMesh prototypes (e.g. Chapel pews/piers/braziers/sconces) & compute tight culling spheres.
  consolidateInstancedGroups(scene, uber)

  // 6. Upgrade remaining eligible Mesh / InstancedMesh / SkinnedMesh objects onto the shared Uber-PBR shaders.
  if (uber) upgradeRemainingToUberPbr(scene, uber)

  return {
    uber,
    flames,
    halos,
    shadows,
    lights,
    rigEntries,
    prepareGroup(root: T.Object3D) {
      consolidateGroupMaterials(root, [root], false, uber)
      if (uber) upgradeRemainingToUberPbr(root, uber)
    },
    async compileAsync(renderer: T.WebGLRenderer, cam: T.Camera) {
      // Three.js compile() ignores layers and compiles hidden layer-31 originals unless their materials are temporarily detached.
      const hidden: Array<{ obj: T.Mesh | T.Sprite; mat: T.Material | T.Material[] }> = []
      const mask = (1 << HIDDEN_LAYER) >>> 0
      scene.traverse(obj => {
        if ((obj instanceof T.Mesh || obj instanceof T.Sprite) && obj.layers.mask === mask && obj.material) {
          hidden.push({ obj, mat: obj.material })
          ;(obj as { material: T.Material | T.Material[] | null }).material = null
        }
      })
      try {
        await renderer.compileAsync(scene, cam)
      } finally {
        for (const h of hidden) h.obj.material = h.mat as never
      }
    },
    update(cam: T.Camera, heroPos?: { x: number; z: number }) {
      scene.updateMatrixWorld()
      for (let i = 0; i < rigEntries.length; i++) {
        const entry = rigEntries[i]
        if (!entry.root.visible || !entry.pelvis) continue
        const p = entry.pelvis.position
        for (let j = 0; j < entry.skins.length; j++) {
          const bs = entry.skins[j].boundingSphere
          if (bs) bs.center.set(p.x, p.y + 0.5, p.z)
        }
      }
      lights.update(cam, heroPos)
      flames.update()
      halos.update()
      shadows.update()
    },
  }
}
