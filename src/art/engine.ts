import {
  ExtrudeGeometry, LatheGeometry, Shape, Vector2, type Group, type Material,
} from 'three'
import { engine } from '../game/layout.ts'
import type { storm } from '../view/storm.ts'
import { decal, paint, undercarriageShade, weather, type PumperPaint } from './enginePaint.ts'
import type { Materials } from './materials.ts'
import { batch, box, grid, group, hoop, link, mesh, plate, sweep, tau } from './model.ts'
import { pumpBody } from './pumpBody.ts'

const frontAxle = 2.41
const rearAxle = -2.15

// All wheel sections are drawn from the chassis outwards. Rotate the entire
// left wheel around Y so the dish and tyre normals stay outward on both sides.
function wheel(root: Group, p: PumperPaint, side: number, z: number) {
  const axle = group(root, 0, .56, z)
  if (side < 0) axle.rotation.y = Math.PI
  const dual = z === rearAxle
  const hub = group(axle, 1.067)
  const revolve = (surface: Material, profile: number[][], n = 36) => {
    const points = profile.map(([r, x]) => new Vector2(r, x))
    return mesh(hub, new LatheGeometry(points, n), surface).rotateZ(-Math.PI / 2)
  }
  const tread = [[.304, -.14], [.42, -.176], [.51, -.16], [.544, -.138]]
  for (const x of [-.072, 0, .072]) {
    tread.push([.56, x - .01], [.54, x], [.56, x + .01])
  }
  tread.push([.544, .138], [.51, .16], [.47, .169], [.465, .177], [.45, .173],
    [.39, .177], [.369, .172], [.356, .164], [.332, .165], [.306, .147])
  revolve(p.tire, tread)
  if (dual) revolve(p.rubber, [[.3, -.538], [.506, -.53], [.56, -.483],
    [.56, -.252], [.506, -.204], [.31, -.191]], 24)
  // Recessed drive rims, convex steering hubs, valve ports and ten lug nuts.
  const dish = dual ? -.032 : .129
  revolve(p.chrome, [[.319, -.156], [.323, .153], [.319, .166], [.302, .169], [.292, .152],
    [.278, dish], [.253, dish - .012], [.197, dish - .002], [.167, dish + .016],
    [.114, dish + .016], [.102, dish + .024], [.096, dish + .083], [.074, dish + .097], [0, dish + .097]])
  link(hub, p.black, [dual ? -.534 : -.15, 0, 0], [dish - .02, 0, 0], .302)
  for (let i = 0; i < 10; i++) {
    const angle = tau * i / 10
    const y = Math.cos(angle), z = Math.sin(angle)
    link(hub, p.black, [dish - .022, y * .233, z * .233], [dish - .001, y * .233, z * .233], .034, .032, 8)
    link(hub, p.steel, [dish, y * .143, z * .143], [dish + .048, y * .143, z * .143], .023, .017, 6)
  }
  // A rolled chrome edge turns into a black liner behind each wheel.
  const arch = (surface: Material, profile: number[][]) => {
    mesh(axle, grid(24, profile.length - 1, (u, v, point) => {
      const a = (1 - u) * Math.PI
      const [x, r] = profile[Math.round(v * (profile.length - 1))]
      point.set(x, r * Math.sin(a), r * Math.cos(a))
    }), surface)
  }
  arch(p.chrome, [[1.224, .713], [1.282, .717], [1.299, .704], [1.309, .658], [1.296, .646]])
  arch(p.black, [[1.301, .663], [1.288, .628], [.648, .628], [.641, .717]])
  box(root, p.rubber, [side * 1.048, .373, z - .673], [.461, .492, .029])
  box(root, p.steel, [side * 1.048, .172, z - .696], [.415, .043, .026])
}

function chassis(root: Group, p: PumperPaint) {
  for (const s of [-1, 1]) {
    box(root, p.black, [s * .47, .555, -.07], [.213, .23, 7.97])
    for (const z of [frontAxle, rearAxle]) wheel(root, p, s, z)
  }
  for (const z of [frontAxle, rearAxle]) {
    link(root, p.black, [-1.02, .559, z], [1.02, .559, z], .127)
    box(root, p.black, [0, .915, z], [1.284, .71, 1.61])
  }
  link(root, p.black, [0, .51, frontAxle], [0, .51, rearAxle], .076)
}

// Punched sheet metal with a radiused opening. The same section forms the
// window seals and the overhanging lip around the recessed radiator.
function bezel(root: Group, surface: Material, w: number, h: number, rim: number, depth: number,
  radius: number, z = 0) {
  const outline = (w: number, h: number, r: number) => {
    const a = w / 2, b = h / 2
    const shape = new Shape()
    shape.moveTo(-a + r, b)
    shape.lineTo(a - r, b).quadraticCurveTo(a, b, a, b - r)
    shape.lineTo(a, -b + r).quadraticCurveTo(a, -b, a - r, -b)
    shape.lineTo(-a + r, -b).quadraticCurveTo(-a, -b, -a, -b + r)
    shape.lineTo(-a, b - r).quadraticCurveTo(-a, b, -a + r, b)
    return shape
  }
  const shape = outline(w, h, radius)
  shape.holes.push(outline(w - 2 * rim, h - 2 * rim, Math.max(.03, radius - rim)))
  const geo = new ExtrudeGeometry(shape, { depth, curveSegments: 4, bevelEnabled: false })
  mesh(root, geo, surface, [0, 0, z - depth])
}

function pane(root: Group, p: PumperPaint, w: number, h: number, front = false) {
  bezel(root, p.white, w, h, .043, .082, .027)
  bezel(root, p.black, w - .064, h - .064, .042, .048, .097, .007)
  mesh(root, grid(14, 4, (u, v, point) => {
    const x = u - .5, y = v - .5
    const curve = (front ? .114 : .043) * x * x + .025 * y * y
    point.set(x * (w - .091), y * (h - .091), -.009 - curve)
  }), p.glass)
  if (!front) return
  link(root, p.black, [-.39, -.487, .024], [-.062, -.317, .039], .017)
  link(root, p.black, [-.441, -.354, .03], [.38, -.266, .03], .014)
  link(root, p.steel, [-.243, -.322, .044], [.127, -.284, .044], .008)
}

function cab(root: Group, p: PumperPaint) {
  // Wheel cutouts are part of the side sheets. The interior sits above the
  // arches, leaving a clear line of sight through the split windscreen.
  const sidePanel = [[.831, .568]]
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI * i / 24
    sidePanel.push([frontAxle - .673 * Math.cos(a), .56 + .673 * Math.sin(a)])
  }
  sidePanel.push([3.657, .56], [3.657, 1.754], [.831, 1.754])
  box(root, p.red, [0, 1.154, 3.55], [2.483, 1.218, .562], .113)
  box(root, p.rubber, [0, 1.623, .798], [2.367, 2.06, .122])
  box(root, p.red, [0, 1.132, .868], [2.462, 1.156, .092], .027)
  box(root, p.black, [0, 1.434, 2.275], [2.326, .38, 2.91])
  box(root, p.black, [0, 1.712, 3.477], [2.366, .167, .517], .049)
  box(root, p.white, [0, 2.254, .884], [2.441, 1.122, .154], .047)
  box(root, p.black, [0, 2.241, .961], [2.332, 1.042, .052])
  box(root, p.black, [0, 2.693, 2.303], [2.337, .057, 2.728])
  box(root, p.white, [0, 2.779, 2.256], [2.511, .19, 2.918], .086)
  box(root, p.chrome, [0, 2.75, 2.258], [2.539, .022, 2.942], .01)
  box(root, p.white, [0, 2.921, 1.62], [2.433, .235, 1.57], .107)
  for (const s of [-1, 1]) {
    const wall = plate(root, p.red, sidePanel, .111, .009)
    wall.position.x = s * 1.185
    wall.rotation.y = -Math.PI / 2
    const glass = group(root, s * .593, 2.237, 3.756)
    glass.rotation.x = -.119
    pane(glass, p, 1.186, 1.002, true)
    box(root, p.white, [s * 1.173, 2.224, 3.629], [.145, 1.06, .204], .038).rotation.x = -.119
    // Front and rear doors, fixed quarter light and central louvres.
    for (const [z, w] of [[1.394, .996], [3.036, 1.126]]) {
      const door = group(root, s * 1.247, 2.228, z)
      door.rotation.y = s * Math.PI / 2
      pane(door, p, w, .994)
    }
    box(root, p.white, [s * 1.185, 2.223, 2.181], [.124, .998, .584])
    box(root, p.black, [s * 1.249, 2.235, 2.181], [.036, .681, .379], .017)
    for (let i = 0; i < 11; i++) {
      box(root, p.steel, [s * 1.275, 1.95 + i * .056, 2.181], [.046, .017, .338]).rotation.z = -s * .58
    }
    box(root, p.black, [s * 1.222, 2.22, 3.208], [.042, .865, .038])
    // High-backed turnout seats, cushioned headrests and belt webbing.
    for (const z of [1.121, 2.67]) {
      box(root, p.rubber, [s * .756, 1.947, z], [.538, .797, .195], .067).rotation.x = -.14
      box(root, p.black, [s * .756, 2.368, z - .051], [.36, .21, .168], .064)
      box(root, p.hose, [s * .766, 1.983, z + .116], [.053, .723, .012]).rotation.set(-.18, 0, -s * .69)
    }
    doorTrim(root, p, s)
  }
  link(root, p.black, [.73, 1.701, 3.407], [.73, 1.944, 3.216], .041)
  hoop(root, p.black, [.73, 1.944, 3.216], .213, .019).rotation.x = .91
  link(root, p.black, [.529, 1.944, 3.216], [.931, 1.944, 3.216], .019)
  // Amber tell-tales sit under the hood of the radio console.
  box(root, p.rubber, [.067, 1.893, 3.399], [.497, .238, .227], .034)
  box(root, p.black, [.067, 1.995, 3.417], [.541, .047, .273], .017)
  for (let i = 0; i < 6; i++) {
    box(root, i < 2 ? p.lensRed : p.lensAmber, [i * .046 - .128, 1.926, 3.514], [.033, .011, .011])
  }
  box(root, p.steel, [.207, 1.911, 3.519], [.096, .072, .023])
}

function doorTrim(root: Group, p: PumperPaint, s: number) {
  box(root, p.white, [s * 1.252, 1.54, 2.27], [.012, .17, 2.85])
  for (const y of [1.431, 1.649]) box(root, p.gold, [s * 1.252, y, 2.27], [.013, .016, 2.85])
  for (const [z, base] of [[.913, .57], [1.885, 1.056], [2.474, 1.269], [3.573, .57]]) {
    box(root, p.black, [s * 1.259, (2.67 + base) / 2, z], [.011, 2.67 - base, .012])
  }
  for (const z of [1.719, 2.645]) {
    box(root, p.chrome, [s * 1.276, 1.353, z], [.053, .101, .214], .02)
    box(root, p.black, [s * 1.301, 1.353, z], [.013, .061, .166])
    link(root, p.chrome, [s * 1.324, 1.358, z - .083], [s * 1.324, 1.358, z + .083], .016)
    for (const end of [-.08, .08]) {
      link(root, p.chrome, [s * 1.286, 1.358, z + end], [s * 1.324, 1.358, z + end], .015)
    }
  }
  for (const [z, w] of [[1.275, .818], [3.427, .603]]) {
    box(root, p.plate, [s * 1.202, .599, z], [.182, .19, w])
    box(root, p.black, [s * 1.086, .435, z], [.093, .22, w])
    box(root, p.plate, [s * 1.191, .351, z], [.317, .064, w], .014)
    box(root, p.chrome, [s * 1.351, .351, z], [.018, .045, w])
    box(root, p.lensAmber, [s * 1.298, .605, z], [.032, .062, .133], .013)
  }
  sweep(root, p.chrome, [[s * 1.246, 1.243, 1.976, .022], [s * 1.319, 1.293, 1.976, .022],
    [s * 1.319, 1.768, 1.976, .022], [s * 1.246, 1.818, 1.976, .022]], 8)
  decal(root, p, 'number', [s * 1.253, 1.047, 1.296], .622, s)
  decal(root, p, 'badge', [s * 1.254, 1.078, 3.326], .492, s)
  // Folding mirrors with a separate lower blind-spot reflector.
  for (const y of [1.893, 2.404]) {
    link(root, p.chrome, [s * 1.207, y, 3.568], [s * 1.477, y, 3.742], .02)
  }
  const mirror = group(root, s * 1.448, 2.148, 3.739)
  mirror.rotation.y = -s * .3
  box(mirror, p.chrome, [0, 0, 0], [.215, .526, .101], .043)
  box(mirror, p.black, [0, 0, -.043], [.202, .504, .044], .019)
  box(mirror, p.steel, [0, .079, -.065], [.177, .321, .021], .01)
  box(mirror, p.steel, [0, -.171, -.065], [.177, .13, .021], .01)
}

function nose(root: Group, p: PumperPaint) {
  const grille = group(root, 0, 1.129, 3.954)
  box(grille, p.black, [0, 0, -.098], [1.195, .864, .084], .04)
  bezel(grille, p.chrome, 1.249, .89, .047, .163, .112)
  bezel(grille, p.steel, 1.18, .812, .018, .048, .069, -.007)
  for (let i = -13; i <= 13; i++) {
    box(grille, p.steel, [i * .0414, 0, -.034], [.01, .758, .028])
  }
  for (let i = -9; i <= 9; i++) {
    box(grille, p.chrome, [0, i * .04, -.021], [1.122, i % 3 ? .008 : .015, .022]).rotation.x = .39
  }
  box(grille, p.chrome, [0, 0, -.008], [.03, .813, .031])
  box(grille, p.chrome, [0, .514, -.137], [1.257, .036, .075], .017)
  const shield = [[-.157, .548], [.157, .548], [.144, .332], [0, .236], [-.144, .332]]
  plate(grille, p.gold, shield, .046, .008).position.z = .011
  const enamel = plate(grille, p.red, shield, .006, .002)
  enamel.scale.set(.91, .91, 1)
  enamel.position.set(0, .036, .046)
  decal(grille, p, 'number', [0, .415, .053], .304)

  // The bumper carries the siren, twin tow eyes and a pair of air horns.
  box(root, p.chrome, [0, .508, 3.959], [2.584, .319, .443], .065)
  box(root, p.plate, [0, .676, 3.947], [2.544, .026, .379], .012)
  decal(root, p, 'chevrons', [0, .505, 4.182], 2.357)
  box(root, p.black, [0, .511, 4.196], [.405, .205, .043], .012)
  decal(root, p, 'license', [0, .51, 4.22], .347)
  for (const s of [-1, 1]) {
    const x = s * .916
    const pod = group(root, x, 1.138, 3.847)
    box(pod, p.chrome, [0, 0, 0], [.479, .548, .119], .049)
    box(pod, p.black, [0, 0, .056], [.432, .489, .041], .02)
    for (const [y, lens] of [[.17, p.lensRed], [.009, p.lensClear], [-.151, p.lensAmber]] as const) {
      box(pod, p.chrome, [0, y, .079], [.423, .142, .035], .016)
      box(pod, lens, [0, y, .091], [.394, .116, .053], .025)
      box(pod, p.chrome, [0, y, .117], [.019, .128, .01])
      for (const edge of [-1, 1]) {
        box(pod, p.white, [edge * .108, y + .025, .118], [.111, .009, .004])
      }
    }
    box(root, p.white, [x, 1.54, 3.83], [.475, .17, .021])
    for (const y of [1.431, 1.649]) box(root, p.gold, [x, y, 3.83], [.475, .016, .023])
    box(root, p.chrome, [s * 1.232, 1.147, 3.655], [.061, .211, .121], .026)
    box(root, p.lensRed, [s * 1.262, 1.147, 3.655], [.042, .182, .087], .019)
    hoop(root, p.red, [s * .534, .319, 4.105], .078, .023, 16)
    link(root, p.chrome, [x, .509, 4.157], [x, .509, 4.221], .088, .114, 22)
    link(root, p.black, [x, .509, 4.216], [x, .509, 4.226], .1, .1, 22)
    hoop(root, p.chrome, [x, .509, 4.23], .067, .006, 18)
  }
  const siren = group(root, -.584, .841, 4.09)
  box(siren, p.steel, [0, -.129, -.033], [.148, .091, .118])
  link(siren, p.chrome, [0, 0, -.121], [0, 0, .139], .127, .139, 24)
  link(siren, p.black, [0, 0, .139], [0, 0, .145], .119, .119, 24)
  for (let i = -3; i <= 3; i++) {
    box(siren, p.chrome, [0, i * .029, .149], [.25 - i * i * .009, .013, .013])
  }
}

function roof(root: Group, p: PumperPaint) {
  for (const s of [-1, 1]) {
    box(root, p.black, [s * .749, 2.896, 3.362], [.17, .082, .225])
    for (const x of [.987, 1.118]) {
      const horn = group(root, x * s, 2.955, 2.743)
      link(horn, p.chrome, [0, 0, -.308], [0, 0, .083], .022, .032)
      link(horn, p.chrome, [0, 0, .083], [0, 0, .216], .032, .064)
      link(horn, p.black, [0, 0, .214], [0, 0, .219], .057, .057)
      box(horn, p.steel, [0, -.041, -.109], [.041, .115, .061])
    }
  }
  box(root, p.chrome, [0, 2.941, 3.376], [2.267, .06, .351], .028)
  box(root, p.black, [0, 3.025, 3.376], [2.192, .126, .314], .04)
  for (let i = -5; i <= 5; i++) {
    box(root, Math.abs(i) === 3 ? p.lensClear : p.lensRed, [i * .203, 3.029, 3.376],
      [.196, .114, .33], .027)
  }
  box(root, p.chrome, [0, 3.09, 3.376], [2.251, .021, .349], .01)
  for (const x of [-1.023, -.213, 0, .213, 1.023]) {
    box(root, p.chrome, [x, 2.805, 3.707], [.133, .079, .047], .021)
    box(root, p.lensAmber, [x, 2.805, 3.734], [.11, .057, .048], .022)
  }
  link(root, p.steel, [.788, 3.013, 1.443], [.788, 3.108, 1.443], .051, .024)
  link(root, p.black, [.788, 3.09, 1.443], [.788, 3.65, 1.341], .009, .003, 6)
}

export function pumper(root: Group, m: Materials, sky?: ReturnType<typeof storm>) {
  const truck = group(root, engine.x, engine.y, engine.z)
  const p = paint(m.iron.map, sky)
  chassis(truck, p)
  cab(truck, p)
  nose(truck, p)
  roof(truck, p)
  pumpBody(truck, m, p)
  weather(batch(truck))
  undercarriageShade(truck, frontAxle, rearAxle)
}
