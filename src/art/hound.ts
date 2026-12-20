import {
  Bone, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial, OctahedronGeometry, Shape, ShapeGeometry,
  Skeleton, SkinnedMesh, Uint16BufferAttribute, type Group, type Material, type Object3D,
} from 'three'
import { clamp, randomSource } from '../game/math.ts'
import { halo } from '../view/flame.ts'
import type { Materials } from './materials.ts'
import { ball, batch, group, hoop, link, loft, mesh, sweep } from './model.ts'
import { rig, type Limb } from './rig.ts'

// A longitudinal loft. Rows describe z, height, half-width, half-depth.
function hide(parent: Group, surface: Material, rows: [number, number, number, number][]) {
  loft(parent, surface, rows.map(([z, y, w, h]) => [z, w, h, -y]), 22, (p, a, v) => {
    p.x *= 1 + .034 * Math.sin(a * 7 + v * 15) + .021 * Math.sin(a * 13 + v * 7)
    p.z += .006 * Math.sin(a * 6 + v * 32)
  }).rotation.x = Math.PI / 2
}

// Separate hinged mandible. The teeth interleave instead of meeting tip-to-tip.
function muzzle(head: Group, m: Materials, tooth: Material) {
  const upper = group(head)
  const jaw = group(head)
  hide(upper, m.horn, [
    [-.714, .052, .016, .014], [-.694, .059, .067, .045], [-.65, .064, .079, .056],
    [-.569, .052, .067, .034], [-.42, .061, .074, .045], [-.26, .084, .094, .069],
    [-.172, .101, .139, .088], [-.09, .107, .151, .106], [.04, .068, .157, .137],
    [.158, .057, .121, .101], [.232, .052, .042, .035],
  ])
  hide(jaw, m.horn, [
    [-.69, -.039, .027, .011], [-.664, -.049, .063, .027], [-.546, -.064, .061, .023],
    [-.29, -.07, .086, .03], [-.129, -.057, .11, .045], [.04, -.037, .126, .069],
    [.123, -.009, .065, .039],
  ])
  ball(jaw, m.black, [0, -.032, -.312], [.069, .014, .342], 12)
  ball(upper, m.black, [0, .023, -.374], [.072, .014, .302], 12)
  const rng = randomSource(28)
  for (const s of [-1, 1]) {
    ball(upper, m.black, [s * .043, .088, -.676], [.023, .015, .026], 9)
    ball(upper, m.black, [s * .119, .135, -.158], [.045, .045, .063], 12)
    ball(upper, m.eye, [s * .133, .137, -.192], [.022, .019, .028], 12)
    sweep(upper, m.armor, [
      [s*.047,.096,-.436,.008], [s*.077,.151,-.23,.022], [s*.137,.187,-.118,.033],
      [s*.144,.157,.035,.049], [s*.161,.164,.153,.012], [s*.188,.198,.203,.001],
    ])
    sweep(upper, m.horn, [
      [s*.09,.036,-.29,.014], [s*.128,.043,-.17,.026],
      [s*.171,.059,-.042,.039], [s*.148,.095,.066,.057], [s*.159,.073,.193,.002],
    ])
    for (let i = 0; i < 16; i++) {
      const z = -.676 + i * .031
      const x = s * (.069 + .03 * (i / 15) ** 2)
      const fang = i === 2 || i === 11
      link(upper, tooth, [x, .032, z], [x * 1.07, fang ? -.093 : -.032 - rng() * .036, z + .016],
        fang ? .023 : .014, .001, 6)
      link(jaw, tooth, [x * .84, -.054, z + .014], [x * .89, .003 + rng() * .045, z + .007], .012, .001, 6)
    }
    for (let j = 0; j < 6; j++) {
      const z = -.59 + j * .085, x = s * (.049 + .041 * rng())
      const length = .132 + .13 * rng()
      sweep(jaw, m.ash, [[x,-.05,z,.009],[x,-.11,z+.018,.006],
        [x+.014,-length*.92,z+.011,.004],[x,-length,z+.024,.001]], 5, 7)
    }
    for (let j = 0; j < 4; j++) {
      const z = -.136 + .058 * j
      sweep(upper, m.bronze, [[s*.05,.174,z,.023],[s*.062,.204,z+.046,.035],[s*.079,.266,z+.136,.001]], 6)
    }
  }
  batch(upper)
  batch(jaw)
  const tip = group(head, 0, .018, -.697)
  const flare = halo(tip, [0, 0, -.054], 0xff7d28, 1.14, 3.4)
  return { tip, jaw, flare }
}

// The broken windows use real cut glass silhouettes. Each pane samples
// a different part of the church lancet and has a hammered metal surround.
function windowShard(root: Group, m: Materials, glass: MeshBasicMaterial, width: number, height: number,
  lean: number, side: number, tint: number, centre: number, cant = 0) {
  const pane = group(root)
  pane.rotation.set(-side * .31, -Math.PI / 2 + side * .34, -lean, 'YXZ')
  pane.rotateY(cant)
  const outline = [
    [-.48,0],[-.49,.23],[-.433,.474],[-.342,.651],[-.187,.827],[.198,1],
    [.275,.764],[.393,.629],[.298,.56],[.432,.542],[.476,.31],[.451,0],
  ].map(([x, y]) => [x * width, y * height])
  const shape = new Shape()
  outline.forEach(([x, y], i) => i ? shape.lineTo(x, y) : shape.moveTo(x, y))
  shape.closePath()
  const geo = new ShapeGeometry(shape)
  const uv = geo.getAttribute('uv')
  const colors: number[] = []
  const color = new Color(tint)
  for (let i = 0; i < uv.count; i++) {
    const x = uv.getX(i) / width, y = uv.getY(i) / height
    uv.setXY(i, centre + .54 * x, centre === .5 ? .31 + y * .682 : .03 + .72 * y)
    colors.push(color.r, color.g, color.b)
  }
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  mesh(pane, geo, glass)
  const radius = .012 * (height + .52)
  for (let i = 1; i < outline.length; i++) {
    const [x, y] = outline[i - 1], [a, b] = outline[i]
    link(pane, m.bronze, [x, y, 0], [a, b, 0], radius, radius, 6)
    if (i % 2 === 0) mesh(pane, new OctahedronGeometry(radius * 1.6), m.brass, [a, b, 0])
  }
  const [x, y] = outline[5]
  link(pane, m.armor, [x, y - .024, 0], [x + width * .11, y + height * .108, 0], .018, .001, 6)
}

function ribs(chest: Group, m: Materials, bone: Material, slot: number) {
  const trunk = group(chest)
  const glass = new MeshBasicMaterial({ map: m.map('angel'), side: DoubleSide, vertexColors: true })
  hide(trunk, m.ash, [
    [-1.39,.123,.087,.094],[-1.24,.132,.139,.141],[-1.09,.139,.16,.179],
    [-.91,.116,.205,.218],[-.78,.095,.216,.235],[-.65,.078,.202,.253],
    [-.46,.064,.187,.216],[-.292,.072,.131,.144],[-.154,.086,.111,.122],
    [-.034,.058,.152,.129],[.102,.05,.157,.146],[.192,.03,.055,.064],
  ])
  const rng = randomSource(215)
  // A slanted collar, with chain loops running down the dewlap.
  for (let i = 0; i < 23; i++) {
    const a = i * 2 * Math.PI / 23
    const ring = hoop(trunk, m.bronze, [.168 * Math.sin(a), .06 + .275 * Math.cos(a),
      -1.115 + .079 * Math.cos(a)], .036, .011, 10)
    ring.rotation.set(.28, i % 2 ? .1 : 1.38, -a, 'XZY')
    ring.scale.x = 1.35
  }
  for (const s of [-1, 1]) {
    // Extensor tendons running from the occiput to the shoulder blade.
    sweep(trunk, m.horn, [[s*.068,.176,-1.36,.047],[s*.121,.182,-1.113,.065],
      [s*.154,.244,-.847,.075],[s*.193,.195,-.67,.058],[s*.183,.172,-.47,.006]], 9)
    for (let i = 0; i < 7; i++) {
      const z = -.714 + i * .078
      const w = .155 + .087 * Math.sin(1.61 + i * .317)
      const y = .289 - .011 * i
      sweep(trunk, bone, [
        [s*.033,y,z,.019],[s*w*.88,y-.087,z+.086,.037],
        [s*w,.011,z+.097,.029],[s*w*.77,-w*.63,z+.064,.02],[s*.023,-w*.82,z+.014,.009],
      ], 7, 12)
    }
    // Catenary chain with alternating links and barnacle-like encrustation.
    for (let i = 0; i <= 18; i++) {
      const u = i / 18
      const ring = hoop(trunk, m.bronze, [s*(.18+.085*Math.sin(u*Math.PI)),
        -.043 - .283 * Math.sin(Math.PI * u), -.956 + .822 * u], .029, .0082, 9)
      ring.rotation.set(Math.atan(1.08*Math.cos(Math.PI*u)), Math.PI/2, i%2 ? 1.31 : .09, 'XZY')
      ring.scale.x = 1.38
    }
    for (let i = 0; i < 30; i++) {
      const z = -1.308 + rng() * 1.46
      const x = s * (.078 + rng() * .053)
      const end = -.231 - .26 * rng()
      const drift = rng() * .196 - .056
      sweep(trunk, m.ash, [[x,.064,z,.022],[x + s*.047,-.086,z+.033,.017],
        [x,-.12,z+.068,.012],[x+.015,end*.81,z+drift,.006],[x-.036,end,z+drift-.019,.001]], 5, 9)
    }
  }
  for (let i = 0; i < 15; i++) {
    const z = -1.22 + i * .097
    const y = .211 + .103 * Math.sin(.763 + i * .202)
    link(trunk, m.armor, [0,y-.069,z], [0,y+.116,z+.135], .077, .002, 7)
  }
  // The outer pair cant away from the spine so the glass remains visible
  // head-on when the animal is facing a locked-on player.
  for (const s of [-1, 1]) {
    windowShard(group(trunk, s*.092,.242,-.963), m, glass, .275,.42,.32,s,0x88aaff,.29)
    windowShard(group(trunk, s*.114,.23,-.579), m, glass, .34,.556,.51,s,0xffc884,.5)
    windowShard(group(trunk, s*.092,.174,-.171), m, glass, .25,.352,.68,s,0xfc6d42,.722)
  }
  // A chipped crown on one flank and a swept-back crest on the other.
  const crown = slot === 1 ? .425 : .712
  const rake = slot === 2 ? .58 : .24
  for (const [z, y, w, h, tilt, tint, centre, cant] of [
    [-1.203,.214,.197,.269,.445,0xcc8464,.708,-.42],[-.976,.256,.26,.479,.31,0xffb36b,.286,.54],
    [-.732,.261,.396,crown,rake,0xffcb9f,.5,-.65],[-.436,.219,.314,.556,.54,0xa4c0ff,.5,.69],
    [-.2,.166,.287,.421,.757,0xffc868,.307,-.35],[.025,.11,.28,.38,.924,0xf4794b,.72,.42],
  ]) windowShard(group(trunk, 0, y, z), m, glass, w, h, tilt, 0, tint, centre, cant)
  batch(trunk)
  return glass
}

function limbShape(limb: Limb, side: number, fore: boolean, m: Materials, bone: Materials['horn'],
  skin: Materials['ash']) {
  const thigh = group(limb.upper)
  const shin = group(limb.lower)
  const paw = group(limb.end)
  const a = -limb.lower.position.y, b = -limb.end.position.y
  const heft = fore ? .103 : .129
  const hock = fore ? .04 : .232
  loft(thigh, m.ash, [
    [-a-.046,.02,.022],[-a,.064,.061],[-a+.082,.047,.056],
    [-.309,.054,.079],[-.171,heft,heft*1.27],[-.042,heft*1.09,heft*1.42],
    [.07,heft*.86,heft*1.1],[.121,.048,.1],[.147,.024,.014],
  ], 15, (p, angle, v) => { p.x += .011 * Math.sin(angle * 4 + v * 8) })
  sweep(thigh, bone, [
    [side*.03,.076,.103,.012],[side*heft,.022,.053,.041],[side*heft,-.094,-.04,.027],
    [side*.056,-a+.084,-.023,.019],[side*.023,-a,.006,.047],
  ])
  ball(shin, bone, [0,0,0], [.071,.072,.074], 10)
  sweep(shin, m.ash, [
    [0,.042,0,.045],[0,-.074,hock*.067,.056],[0,-.202,hock*.37,.043],
    [0,-b*.58,hock,.057],[0,-b*.72,hock*.61,.036],[0,-b,0,.046],
  ], 11, 19)
  sweep(shin, bone, [
    [side*.036,0,0,.028],[side*.036,-b*.38,hock*.611,.014],
    [side*.029,-b*.58,hock,.034],[side*.033,-b*.76,hock*.55,.016],[side*.021,-b,.02,.032],
  ], 7, 14)
  link(shin, m.ash, [0,-b*.08,.028], [0,-b*.58,hock+.065], .019, .014, 6)
  if (!fore) link(shin, bone, [0,-b*.59,hock], [0,-b*.524,hock+.114], .046, .002, 7)
  ball(paw, m.ash, [0,-.014,-.03], [.083,.076,.121], 11)
  for (const i of [-1.46, -.52, .52, 1.46]) {
    const x = i * .062, reach = (fore ? .287 : .233) - .056 * Math.abs(i)
    sweep(paw, m.ash, [[x*.26,.01,-.01,.036],[x*.77,-.022,-.092,.037],
      [x,-.043,-reach+.052,.022],[x,-.052,-reach+.033,.019]], 7, 7)
    sweep(paw, bone, [[x,-.054,-reach+.066,.021],[x,-.047,-reach+.023,.026],
      [x*1.12,-.068,-reach-.011,.015],[x*1.15,-.101,-reach-.02,.001]], 7, 7)
  }
  // Bake the bone tint into each segment to halve limb draw calls across the pack.
  for (const section of [thigh, shin, paw]) {
    for (const part of section.children) {
      if (!(part instanceof Mesh)) continue
      const color = part.material === bone ? bone.color : m.ash.color
      const count = part.geometry.getAttribute('position').count
      const rgb = new Float32Array(count * 3)
      for (let i = 0; i < count; i++) color.toArray(rgb, i * 3)
      part.geometry.setAttribute('color', new Float32BufferAttribute(rgb, 3))
      part.material = skin
    }
    batch(section)
  }
}

// A single skinned mesh lets the hooked vertebrae, ragged tendons and
// taper of the tail follow the same travelling bend with no joint gaps.
function tailSkin(parent: Group, m: Materials) {
  const tail = group(parent, 0, .068, .097)
  const n = 13, length = 2.207, spacing = length / n
  const build = group(tail)
  const radius = (u: number) => .1 * (1 - u) ** 1.7 + .016
  const contour: [number, number, number, number][] = []
  for (let i = 0; i <= 42; i++) {
    const u = i / 42, r = radius(u) * (i % 2 === 0 ? 1.12 : .94)
    contour.push([u*length,0,r,r])
  }
  hide(build, m.horn, contour)
  for (let i = 0; i < 20; i++) {
    const u = i / 20, z = u * length, r = radius(u)
    link(build,m.horn,[0,.43*r,z],[0,1.77*r,z+.17*(1-u*.57)],r*.67,.001,6)
    const x = (i % 2 ? 1 : -1)*r*.53
    link(build,m.horn,[x,0,z],[x*1.25,-2.2*r,z+.043],r*.23,.001,5)
  }
  link(build,m.horn,[0,0,length-.093],[0,.043,length+.131],.032,.001,6)
  batch(build)
  const shape = (build.children[0] as Mesh).geometry
  tail.remove(build)
  const vertices = shape.getAttribute('position')
  const indices: number[] = [], weights: number[] = []
  for (let i = 0; i < vertices.count; i++) {
    const u = clamp(vertices.getZ(i) / spacing, 0, n)
    const index = Math.min(n - 1, Math.floor(u))
    const t = u - index
    indices.push(index, index + 1, 0, 0)
    weights.push(1 - t, t, 0, 0)
  }
  shape.setAttribute('skinIndex', new Uint16BufferAttribute(indices, 4))
  shape.setAttribute('skinWeight', new Float32BufferAttribute(weights, 4))
  const skin = new SkinnedMesh(shape, m.horn)
  const bones: Bone[] = []
  tail.add(skin)
  for (let i = 0; i <= n; i++) {
    const bone = new Bone()
    const source = i === 0 ? skin : bones[i-1]
    if (i > 0) bone.position.z = spacing
    source.add(bone)
    bones.push(bone)
  }
  tail.updateWorldMatrix(true, true)
  skin.bind(new Skeleton(bones))
  skin.frustumCulled = false
  skin.castShadow = skin.receiveShadow = true
  const tip = group(bones[n], 0, 0, .104)
  const flare = halo(tip, [0,0,0], 0xffab42, 1.27, 3.4)
  return { bones, flare, tip }
}

export function hound(scene: Object3D, m: Materials, slot = 0) {
  const body = rig(scene, [.214,.101,-.82], [.538,.772], .166, [.517,.797], [0,.096,-1.343])
  const bone = m.horn.clone()
  bone.color.set(0xd7b585)
  bone.roughness = .51
  const tooth = m.tape.clone()
  tooth.color.set(0xffebbf)
  tooth.roughnessMap = null
  tooth.roughness = .61
  const skin = m.ash.clone()
  skin.color.set(0xffffff)
  skin.vertexColors = true
  const glass = ribs(body.chest, m, bone, slot)
  const { jaw, tip, flare } = muzzle(body.head, m, tooth)
  const tail = tailSkin(body.pelvis, m)
  for (const [i, side] of [-1, 1].entries()) {
    limbShape(i ? body.right : body.left, side, true, m, bone, skin)
    limbShape(body.legs[i], side, false, m, bone, skin)
  }
  const model = { ...body, weapon: { tip } }
  const target = group(body.chest, 0, .078, -.763)
  return { model, target, jaw, glass, flare, tip, tail }
}
