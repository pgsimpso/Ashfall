import {
  Color, ConeGeometry, DataTexture, DoubleSide, DynamicDrawUsage, InstancedMesh, LinearFilter, LinearMipmapLinearFilter,
  MeshStandardMaterial, Object3D, SRGBColorSpace, TorusGeometry, Vector3, type Group,
} from 'three'
import { clamp, lerp, ramp, randomSource } from '../game/math.ts'
import { halo } from '../view/flame.ts'
import type { Materials } from './materials.ts'
import { ball, batch, cylinder, grid, group, hoop, link, loft, mesh, sweep, tau, type XYZ } from './model.ts'
import { rig, type Limb } from './rig.ts'

type Clock = { value: number }

function castBell(head: Group, m: Materials) {
  const bell = group(head)
  const metal = m.bronze.clone()
  metal.metalness = .59
  metal.roughness = .47
  metal.vertexColors = true
  metal.color.set(0xffffff)
  const profile = [
    [-.053, .606], [-.039, .643], [-.007, .65], [.036, .645], [.085, .577],
    [.164, .522], [.285, .465], [.45, .412], [.69, .37], [.78, .352],
    [.824, .347], [.892, .326], [.956, .246], [.989, .141], [.995, 0],
  ]
  const brass = new Color(0xb58c55), patina = new Color(0x38665e)
  const color = new Color()
  const casting = loft(bell, metal, profile.map(([y, r]) => [y, r, r]), 80)
  const positions = casting.geometry.getAttribute('position')
  const colors = positions.clone()
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i)
    const tarnish = Math.sin(x * 22 + z * 9) + Math.sin(z * 16 - y * 9) + .38 * Math.cos(58 * x + y * 34)
    color.copy(brass).lerp(patina, ramp(.24, 1.82, tarnish)).multiplyScalar(.76 + .19 * Math.cos(14 * y))
    colors.setXYZ(i, color.r, color.g, color.b)
  }
  casting.geometry.setAttribute('color', colors)
  // Give the mouth a rolled edge and a dark, recessed interior.
  loft(bell, m.black, [[.78, .01, .01], [.73, .301, .301], [.35, .384, .384],
    [.12, .495, .495], [-.052, .607, .607]], 48)
  for (const [y, radius, thickness] of [[-.031, .632, .022], [.045, .627, .016], [.144, .534, .026],
    [.182, .513, .009], [.762, .359, .014], [.806, .357, .016], [.974, .214, .026], [1, .142, .035]]) {
    hoop(bell, m.brass, [0, y, 0], radius, thickness, 48).rotation.x = Math.PI / 2
  }
  for (let i = 0; i < 12; i++) {
    const panel = group(bell)
    panel.rotation.y = i * tau / 12
    // Raised lancet tracery, with a narrow trefoil and a little votive cross.
    for (const s of [-1, 1]) {
      sweep(panel, m.brass, [
        [s * .106, .17, .51, .017], [s * .086, .395, .416, .014],
        [s * .068, .615, .37, .013], [s * .046, .703, .361, .011], [0, .75, .366, .008],
      ], 5, 11)
    }
    link(panel, m.brass, [0, .258, .474], [0, .56, .394], .011, .013, 6)
    link(panel, m.brass, [-.045, .465, .421], [.045, .465, .421], .012, .012, 6)
    hoop(panel, m.brass, [0, .611, .389], .033, .008, 10).rotation.x = -.18
    for (const x of [-.094, 0, .094]) ball(panel, m.brass, [x, .085, .574], [.017, .018, .021], 7)
  }
  hoop(bell, m.bronze, [0, 1.115, 0], .132, .043, 22)
  hoop(bell, m.brass, [0, 1.115, 0], .123, .018, 22)
  cylinder(bell, m.iron, [0, .19, -.157], .041, .054, .69)
  ball(bell, m.brass, [0, -.164, -.157], [.10, .139, .10])
  hoop(bell, m.heart, [0, -.18, -.157], .093, .007).rotation.x = Math.PI / 2
  batch(bell)
  return halo(head, [0, -.16, -.158], 0xff9c36, .87, .93)
}

// Bones share a fluted, fire-scarred surface. The two strands of each
// forearm stay separate all the way down to the wrist.
function sinew(a: number, v: number) {
  return 1 + .11 * Math.sin(5 * a + v * 2) + .046 * Math.cos(9 * a - v * 6)
}

function bones(limb: Limb, m: Materials, side: number, arm: boolean) {
  const upper = group(limb.upper), lower = group(limb.lower), end = group(limb.end)
  const a = -limb.lower.position.y, b = -limb.end.position.y
  const r = arm ? .113 : .145
  sweep(upper, m.horn, [
    [0, .07, 0, r * 1.21], [0, -.12, 0, r * 1.34], [side * .037, -.33, .027, r],
    [side * .041, -.64, .065, r * .72], [.025 * side, -.84, .022, r * .66], [0, -a, 0, r],
  ], 11, 14, sinew)
  sweep(upper, m.ash, [
    [0, -.04, -.08, .076], [-side * .076, -.26, -.087, r * .46],
    [-side * .035, -.54, -.024, r * .31], [-.038 * side, -.92, -.066, .021],
  ], 6, 8)
  ball(upper, m.ash, [0, -a, 0], [r * 1.15, r * 1.27, r * 1.18], 11)
  for (const s of [-1, 1]) {
    const x = side * s
    ball(upper, m.horn, [x * r * .72, -a, 0], [r * .68, r, r * .88], 10)
    sweep(lower, s < 0 ? m.horn : m.ash, [
      [x * .043, .031, 0, r * .71], [x * .066, -.122, .021, r * .68],
      [x * .066, -.37, s * .061, r * .53], [x * .042, -.74, s * .048, r * .39],
      [x * .014, -b + .127, 0, r * .47], [x * .022, -b, 0, r * .58],
    ], 9, 12, sinew)
  }
  for (let j = 0; j < 3; j++) {
    const y = -.116 - j * .072
    const band = hoop(upper, m.bronze, [0, y, .013], r * (1.36 - j * .08), .019, 12)
    band.rotation.x = 1.44 + j * .15
    band.rotation.y = side * .12
  }
  for (let i = 0; i < 4; i++) {
    const x = side * (i - 1.5) * .033
    sweep(lower, m.horn, [[x, -.03, -.074, .038], [x + .03, -.41, -.063, .022],
      [x * .47, -.84, -.049, .018], [x, -b, -.054, .023]], 5, 8)
  }
  if (arm) {
    ball(end, m.horn, [0, -.093, -.016], [.143, .211, .102], 14)
    for (let j = 0; j < 4; j++) {
      const d = j - 1.5, x = side * d
      const spread = 1 - .35 * Math.abs(d)
      const p: XYZ = [x * .088, -.25 - spread * .04, -.043]
      sweep(end, m.ash, [[x * .034, .015, .024, .044], [x * .074, -.14, -.026, .041],
        [...p, .051]], 7, 7)
      ball(end, m.horn, p, [.051, .064, .051], 8)
      const length = .487 + spread * .23
      if (side < 0) {
        // Trailing, open talons.
        sweep(end, m.horn, [[...p, .046], [x * .131, -.399, -.08, .039],
          [x * .163, -.474, -.13, .046], [x * .153, -length + .053, -.145, .032],
          [x * .119, -length, -.076, .002]], 7, 13, sinew)
      } else {
        // The other hand closes around the first link of the chain.
        sweep(end, m.horn, [[...p, .047], [x * .094, -.325, -.16, .043],
          [x * .087, -.267, -.251, .036], [x * .064, -.15, -.215, .007]], 7, 10)
      }
    }
    sweep(end, m.horn, [[-side * .083, -.06, -.021, .065], [-side * .18, -.11, -.108, .054],
      [-side * .193, -.19, -.2, .043], [-side * .107, -.243, -.263, .006]], 8, 9, sinew)
    for (const y of [-b + .086, -b + .15]) {
      hoop(lower, m.bronze, [0, y, 0], .099, .023, 13).rotation.x = 1.56
    }
  } else {
    ball(end, m.ash, [0, -.018, .008], [.128, .131, .172], 12)
    for (let i = -1; i <= 1; i++) {
      const z = -.45 + Math.abs(i) * .072
      sweep(end, m.horn, [[i * .06, .037, -.055, .065], [i * .112, -.04, -.184, .076],
        [i * .135, -.083, z + .077, .053], [i * .171, -.158, z, .003]], 8, 9, sinew)
    }
    sweep(end, m.horn, [[0, .015, .074, .07], [0, -.036, .182, .055], [0, -.15, .261, .005]], 7, 7)
  }
  batch(upper)
  batch(lower)
  batch(end)
}

// A hollow rack of ribs above a narrow waist. Leave space between them
// so the votive can be seen through the cage even from the side.
function reliquary(chest: Group, m: Materials) {
  const body = group(chest)
  loft(body, m.ash, [
    [-.21, .1, .12], [-.085, .365, .225], [.116, .368, .214], [.25, .156, .12, .046],
    [.53, .095, .082, .112], [.865, .091, .11, .144], [1.12, .144, .127, .11], [1.39, .079, .092, -.097],
  ], 28, (p, a, v) => { p.x *= sinew(a, v) })
  for (const side of [-1, 1]) {
    sweep(body, m.horn, [[0, 1.06, .045, .127], [side * .25, 1.07, .028, .102],
      [side * .53, 1.157, 0, .085], [side * .727, 1.15, -.045, .159]], 12, 11, sinew)
    sweep(body, m.horn, [[0, .39, .097, .083], [side * .25, .82, .145, .091],
      [side * .43, 1.018, .15, .075], [side * .70, 1.173, -.018, .069]], 8, 10, sinew)
    for (let i = 0; i < 7; i++) {
      const y = .384 + i * .105, w = side * (.246 + .174 * Math.sin(i * .368))
      const d = .224 + i * .021
      sweep(body, m.bronze, [[0, y + .085, .182, .061], [w * .73, y + .09, .203, .046],
        [w, y, .037, .039], [w * .9, y - .047, -d * .64, .034],
        [w * .57, y - .061, -d, .027], [side * .021, y + .067, -d, .026]], 8, 18, sinew)
      ball(body, m.brass, [side * .038, y + .067, -d], [.042, .043, .043], 8)
    }
    for (let i = 0; i < 4; i++) {
      const y = .17 - i * .051
      sweep(body, m.hide, [[0, y, .19, .043], [.379 * side, y - .03, 0, .056],
        [.203 * side, y - .097, -.237, .057], [0, y - .165, -.253, .035]], 8, 11)
    }
  }
  link(body, m.bronze, [0, .32, -.231], [0, 1.09, -.355], .032, .059)
  for (let j = 0; j < 6; j++) {
    ball(body, m.horn, [0, .19 + j * .109, .177 + j * .014], [.124, .07, .069], 8)
  }
  hoop(body, m.brass, [0, .356, -.31], .123, .027)
  ball(body, m.heart, [0, .356, -.31], [.085, .104, .078])
  ball(body, m.eye, [0, .356, -.356], [.061, .075, .059])
  batch(body)
  return halo(chest, [0, .356, -.443], 0xff9126, 1.26, .92)
}

function tapers(chest: Group, m: Materials, clock: Clock) {
  const wax = new MeshStandardMaterial({
    color: 0xffdfb7, roughness: .68, emissive: 0x642308, normalMap: m.coat.normalMap,
  })
  const shelf = group(chest)
  const rand = randomSource(319)
  const wicks: XYZ[] = []
  const lights: ReturnType<typeof halo>[] = []
  for (const side of [-1, 1]) {
    const x = side * .753
    ball(shelf, m.bronze, [x, 1.198, -.04], [.385, .123, .346])
    // Uneven melted wax lip with a fringe of solidified drips.
    loft(shelf, wax, [[1.124, .372, .341, -.04, x], [1.207, .397, .346, -.04, x], [1.266, .402, .357, -.04, x],
      [1.32, .314, .296, -.04, x], [1.35, 0, 0, -.04, x]], 72, (p, a, v) => {
      p.y += .079 * side * Math.sin(a) + .036 * Math.sin(9 * a) + .013 * Math.sin(19 * a)
      if (!v) p.y -= .08 * Math.cos(a * 11) ** 8
      p.z += .012 * Math.cos(16 * a + 2 * v)
    })
    for (let j = 0; j < 26; j++) {
      const angle = tau * j / 26
      const dx = .367 * Math.sin(angle), z = .334 * Math.cos(angle) - .04
      const y = 1.25 + .079 * side * Math.sin(angle)
      const h = .137 + .55 * rand() ** 2
      sweep(shelf, wax, [[x + dx, y, z, .041], [x + dx * 1.07, y - .087, z, .034],
        [x + dx * 1.08, y - .7 * h, z, .011], [x + dx * 1.08, y - h, z, .004]], 6, 8)
      ball(shelf, wax, [x + dx * 1.08, y - h + .01, z], [.011, .017, .011], 6)
    }
    for (let j = 0; j < 13; j++) {
      const a = j * 2.4, r = .085 * Math.sqrt(j)
      const cx = x + r * Math.sin(a), z = r * Math.cos(a) - .04
      const y = 1.238 + .29 * (cx - x) * side
      const h = .228 + .36 * rand() + .094 * (1 - j / 12)
      const width = .035 + .024 * rand()
      cylinder(shelf, wax, [cx, y + h * .5, z], width * 1.27, width, h, 10)
      for (let i = 0; i < 4; i++) {
        const drop = .022 + rand() * .094
        ball(shelf, wax, [cx + width * Math.sin(a + i * 1.6), y + h - drop, z + width * Math.cos(a + i * 1.6)],
          [.019, drop + .019, .018], 6)
      }
      cylinder(shelf, m.black, [cx, y + h + .022, z], .007, .006, .067, 5)
      if (j !== 4 && j !== 8) wicks.push([cx, y + h + .035, z])
    }
    lights.push(halo(chest, [x, 1.732, -.231], 0xff9229, 1.42, .47))
  }
  batch(shelf)
  const flames = new InstancedMesh(new ConeGeometry(.026, .127, 7).translate(0, .051, 0), m.candle, wicks.length)
  flames.instanceMatrix.setUsage(DynamicDrawUsage)
  chest.add(flames)
  const pose = new Object3D()
  return (heat: number) => {
    wax.emissiveIntensity = .73 + heat * 1.7
    for (const light of lights) light.material.opacity = .65 + .35 * heat
    wicks.forEach((wick, i) => {
      const a = clock.value * 14 + i * 4.32
      pose.position.set(...wick)
      pose.rotation.z = .145 * Math.sin(a)
      pose.scale.setScalar(1 + .213 * Math.sin(a * 1.32) + heat * .72)
      pose.updateMatrix()
      flames.setMatrixAt(i, pose.matrix)
    })
    flames.instanceMatrix.needsUpdate = true
  }
}

// Faded gilt-thread crosses, diamonds and paired stripes on blue-black silk.
function brocade(m: Materials) {
  const w = 96, h = 576, pixels = new Uint8Array(w * h * 4)
  const rand = randomSource(613)
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const x = Math.abs(i - w * .5), y = Math.abs(j % 144 - 72)
      const edge = x > 41 || Math.abs(x - 36) < 1.4
      const ornament = Math.abs(x + y * .51 - 29) < 2 || Math.abs(x + y - 11) < 2 ||
        (x < 2 && y < 48) || (y < 2 && x < 21) || Math.abs(x + y - 20) < 1
      const c = edge || ornament ? [239, 186, 82] : [49, 72, 79]
      const wear = .53 + .47 * rand()
      const torn = j > h - (8 + 86 * (x / 48) ** 2 + 21 * Math.cos(i * .58) + 11 * Math.sin(i * 1.13))
      pixels.set([c[0] * wear, c[1] * wear, c[2] * wear, torn ? 0 : 255], (j * w + i) * 4)
    }
  }
  const map = new DataTexture(pixels, w, h)
  map.colorSpace = SRGBColorSpace
  map.minFilter = LinearMipmapLinearFilter
  map.magFilter = LinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return new MeshStandardMaterial({ map, side: DoubleSide, alphaTest: .53, roughness: .79,
    normalMap: m.canvas.normalMap, metalness: .25 })
}

// Hang each stole in root space from a moving collar. Bias its path over
// the corresponding knee during the stride; pool the long back panel on the floor.
function vestments(body: ReturnType<typeof rig>, m: Materials) {
  const cloth = brocade(m)
  const cols = 14, rows = 30
  const knee = new Vector3(), point = new Vector3(), anchor = new Vector3()
  const panels = [-1, 1, 0].map(side => {
    const shape = grid(cols, rows, (u, v, p) => p.set(u, v, 0))
    const pos = shape.getAttribute('position')
    mesh(body.root, shape, cloth)
    return (t: number, speed: number) => {
      const front = side !== 0
      const sign = front ? -1 : 1
      const leg = body.legs[side < 0 ? 0 : 1]
      body.root.worldToLocal(leg.lower.getWorldPosition(knee))
      anchor.set(.446 * side, 1.243, .305 * sign)
      body.root.worldToLocal(body.chest.localToWorld(anchor))
      for (let j = 0; j <= rows; j++) {
        const v = j / rows
        const fall = (front ? 2.793 : 3.613) * v
        const y = anchor.y - fall
        const swing = (.091 + speed * .209) * Math.sin(t * 3.7 - v * 5 + side)
        const weight = ramp(.108, .60, v)
        const x = .342 * side + swing * v
        const z = front ? Math.min(-.328, knee.z - .22) : .435 + speed * .58
        const trail = Math.max(0, .05 - y)
        for (let i = 0; i <= cols; i++) {
          const u = i / cols - .5
          const across = u * (front ? .273 : .618)
          const fold = .024 * Math.sin(u * 17 + v * 11) + .023 * Math.cos(u * 8 - v * 8)
          point.set(.446 * side + across, 1.243 - fall, sign * (.305 + .195 * ramp(0, .31, v) + fold))
          point.applyQuaternion(body.chest.quaternion).add(body.chest.position)
          point.applyQuaternion(body.pelvis.quaternion).add(body.pelvis.position)
          point.x = lerp(point.x, x + across + .32 * side * trail, weight)
          point.z = lerp(point.z, z + sign * (fold + trail) + v * .034 * Math.sin(t * 4 - v * 9), weight)
          point.y = Math.max(.046, lerp(point.y, y + .04 * Math.cos(i * 7) * v ** 4, weight))
          pos.setXYZ(j * (cols + 1) + i, point.x, point.y, point.z)
        }
      }
      pos.needsUpdate = true
      shape.computeVertexNormals()
      shape.computeBoundingSphere()
    }
  })
  return (t: number, speed: number) => {
    for (const panel of panels) panel(t, speed)
  }
}

function censer(root: Group, hand: Group, m: Materials) {
  const socket = group(hand, 0, -.19, -.14)
  const tip = group(root)
  ball(tip, m.bronze, [0, 0, 0], [.328, .331, .328], 24)
  loft(tip, m.bronze, [[.005, .337, .337], [.138, .297, .297], [.257, .198, .198],
    [.31, .121, .121], [.372, .121, .121], [.383, .002, .002]], 28)
  for (const [y, r] of [[-.179, .272], [.015, .338], [.121, .302], [.293, .151], [.371, .124]]) {
    hoop(tip, m.brass, [0, y, 0], r, .019).rotation.x = Math.PI / 2
  }
  for (let i = 0; i < 12; i++) {
    const face = group(tip)
    face.rotation.y = i * tau / 12
    ball(face, m.brass, [0, -.082, .319], [.035, .035, .032], 7)
    link(face, m.brass, [0, .12, .304], [0, .286, .157], .012)
    ball(face, m.heart, [0, .065, .324], [.014, .022, .011], 6)
  }
  hoop(tip, m.bronze, [0, .443, 0], .085, .029)
  batch(tip)
  // Space interlocked links by distance, so curvature and floor contact
  // don't tear the chain apart. The last half metre is the censer itself.
  const count = 19, samples = 48, step = (3 - .474) / count
  const chain = new InstancedMesh(new TorusGeometry(.052, .021, 6, 12), m.bronze, count)
  chain.instanceMatrix.setUsage(DynamicDrawUsage)
  chain.castShadow = chain.receiveShadow = true
  root.add(chain)
  const points = Array.from({ length: samples + 1 }, () => new Vector3())
  const arc = new Float32Array(samples + 1)
  const axis = new Vector3(), up = new Vector3(0, 1, 0), bow = new Vector3()
  const pose = new Object3D()
  function swing(target: Vector3) {
    const start = root.worldToLocal(socket.getWorldPosition(points[0]))
    const endpoint = tip.position.copy(target)
    const span = start.distanceTo(endpoint)
    if (span > 3) endpoint.lerp(start, 1 - 3 / span)
    // Hang straight down at rest and let the chain sag as it uncoils.
    bow.set(-.09, -.38, .15).multiplyScalar(ramp(.32, 1.8, span) * (1 - ramp(1.8, 3, span)))
    for (let i = 1; i <= samples; i++) {
      const u = i / samples
      const p = points[i].lerpVectors(start, endpoint, u).addScaledVector(bow, 4 * u * (1 - u))
      p.y = Math.max(.059, p.y)
      arc[i] = arc[i - 1] + p.distanceTo(points[i - 1])
    }
    let j = 1
    function at(d: number, p: Vector3) {
      // The Keeper feeds links through its fist on the wind-up. Spare chain
      // hangs from the back of the fist and trails along the paving.
      if (d < 0) {
        const drop = Math.max(0, start.y - .07)
        p.set(start.x - .13 * Math.min(1, -d), Math.max(.07, start.y + d),
          start.z + .19 * ramp(0, .19, -d) + Math.max(0, -d - drop))
        return
      }
      while (j < samples && arc[j] < d) j++
      const fraction = (d - arc[j - 1]) / Math.max(.0001, arc[j] - arc[j - 1])
      p.lerpVectors(points[j - 1], points[j], clamp(fraction))
    }
    const slack = count * step - (arc[samples] - .474)
    for (let i = 0; i < count; i++) {
      at((i + .5) * step - slack, pose.position)
      at((i + 1) * step - slack, axis)
      axis.sub(pose.position).normalize()
      pose.quaternion.setFromUnitVectors(up, axis)
      if (i % 2) pose.rotateY(Math.PI / 2)
      pose.scale.y = (step + .044) / .104
      pose.updateMatrix()
      chain.setMatrixAt(i, pose.matrix)
    }
    at(arc[samples] - .474, axis)
    tip.quaternion.setFromUnitVectors(up, axis.sub(endpoint).normalize())
    chain.instanceMatrix.needsUpdate = true
    chain.computeBoundingSphere()
  }
  return { tip, socket, swing }
}

export function keeper(scene: Object3D, m: Materials, clock: Clock) {
  const body = rig(scene, [.71, 1.15, -.045], [1.05, 1.095], .238, [1.05, .985], [0, 1.28, -.245])
  const clapper = castBell(body.head, m)
  const heart = reliquary(body.chest, m)
  const candles = tapers(body.chest, m, clock)
  const cloth = vestments(body, m)
  bones(body.left, m, -1, true)
  bones(body.right, m, 1, true)
  bones(body.legs[0], m, -1, false)
  bones(body.legs[1], m, 1, false)
  const weapon = censer(body.root, body.right.end, m)
  const target = group(body.chest, 0, .612, -.32)
  function animate(t: number, speed: number, heat: number) {
    clapper.material.opacity = .39 + .61 * heat
    heart.material.opacity = .65 + .21 * Math.sin(t * 4) + .14 * heat
    candles(heat)
    cloth(t, speed)
  }
  return { ...body, weapon, target, animate }
}

export type Keeper = ReturnType<typeof keeper>
