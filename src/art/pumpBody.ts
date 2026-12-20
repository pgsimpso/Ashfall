import { CanvasTexture, CircleGeometry, MeshBasicMaterial, SRGBColorSpace, type Group, type Material } from 'three'
import { decal, type PumperPaint } from './enginePaint.ts'
import type { Materials } from './materials.ts'
import { box, group, link, mesh, plate, sweep, tau } from './model.ts'

function gaugeFace(fallback: Material) {
  if (typeof document === 'undefined') return fallback
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#d6cfb5'
  ctx.fillRect(0, 0, 256, 256)
  ctx.translate(128, 128)
  ctx.textAlign = 'center'
  ctx.font = 'bold 20px Arial'
  ctx.fillStyle = '#242529'
  for (let i = 0; i <= 30; i++) {
    const a = (i / 30 - .5) * tau * .74
    const x = Math.sin(a), y = -Math.cos(a)
    const major = i % 5 === 0
    ctx.strokeStyle = ctx.fillStyle = i >= 25 ? '#b41d10' : '#17181a'
    ctx.lineWidth = major ? 5 : 2
    ctx.beginPath()
    ctx.moveTo(116 * x, 116 * y)
    const r = major ? 91 : 103
    ctx.lineTo(r * x, r * y)
    ctx.stroke()
    if (major) ctx.fillText(String(i * 10), 71 * x, 71 * y + 6)
  }
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  return new MeshBasicMaterial({ map, color: 0xbbb4a5 })
}

// All pump controls face +Z in panel space. The plumbed side sits at world +X.
function controls(g: Group, m: Materials, p: PumperPaint, dial: Material, connected: boolean) {
  const { red, chrome, steel, black } = p
  const knob = (mat: Material, x: number, y: number, z: number, r: number, depth: number, n = 12) =>
    link(g, mat, [x, y, z], [x, y, z + depth], r, r, n)
  box(g, chrome, [0, 1.54, .009], [1.28, 1.89, .042], .02)
  box(g, black, [0, 1.54, .031], [1.21, 1.82, .02])
  box(g, steel, [0, 1.08, .042], [1.17, .87, .02])
  for (const side of [-1, 1]) {
    const x = side * .65
    link(g, chrome, [x, .74, .111], [x, 2.21, .111], .018)
    for (const y of [.74, 2.21]) knob(chrome, x, y, 0, .03, .13)
  }
  function gauge(x: number, y: number, r: number, reading: number) {
    knob(chrome, x, y, .04, r, .038, 20)
    knob(black, x, y, .077, r * .91, .007, 20)
    mesh(g, new CircleGeometry(r * .84, 24), dial, [x, y, .085])
    link(g, red, [x, y, .087], [x + r * .67 * Math.sin(reading), y + r * .67 * Math.cos(reading), .087], .006, .002, 5)
    knob(black, x, y, .087, r * .106, .01)
  }
  gauge(-.34, 2.164, .189, -.57)
  gauge(.104, 2.164, .189, .29)
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * .19
    gauge(x, 1.84, .078, Math.sin(i * 3.8) * 1.49)
    const mat = [red, p.gold, p.white][i % 3]
    box(g, mat, [x, 1.71, .05], [.136, .025, .022])
    knob(chrome, x, 1.613, .041, .022, .077)
    knob(mat, x, 1.613, .115, .047, .026)
    knob(black, x, 1.613, .14, .026, .005)
    box(g, i < 4 ? p.lensAmber : p.steel, [.447, 2.03 + i * .057, .05], [.117, .033, .02])
  }
  for (const x of [-.34, .042, .39]) {
    knob(black, x, 1.09, .052, .177, .023)
    knob(chrome, x, 1.09, .072, .156, .035, 16)
    if (x === -.34 && connected) {
      // A downturned discharge elbow keeps the hanging line tight to the
      // panel. The coupling centre is (-3.683, -2.14, 28) on the street.
      knob(m.brass, x, 1.09, .106, .128, .041)
      sweep(g, m.brass, [[x, 1.09, .107, .091], [x, 1.071, .169, .091],
        [x, 1.031, .204, .091], [x, .982, .217, .091], [x, .924, .217, .092]], 14, 10)
      link(g, m.brass, [x, .954, .217], [x, .866, .217], .111, .115, 10)
      link(g, black, [x, .867, .217], [x, .852, .217], .104)
      continue
    }
    knob(m.brass, x, 1.09, .106, .126, .123)
    for (let i = 0; i < 6; i++) {
      const a = i * tau / 6
      box(g, m.brass, [x + .13 * Math.cos(a), 1.09 + .13 * Math.sin(a), .17], [.033, .042, .082]).rotation.z = a
    }
    knob(steel, x, 1.09, .218, .105, .032)
    knob(m.brass, x, 1.09, .247, .048, .026, 6)
    sweep(g, black, [[x + .088, 1.06, .26, .007], [x + .04, .84, .21, .007], [x - .128, .95, .059, .007]], 5, 8)
  }
  for (const x of [-.34, .042, .39]) {
    knob(black, x, 1.371, .046, .045, .094)
    box(g, red, [x, 1.371, .141], [.197, .029, .025]).rotation.z = x === -.34 ? .4 : -.1
    knob(chrome, x, 1.371, .15, .025, .018, 6)
    knob(m.brass, x, .774, .052, .029, .051, 6)
    link(g, chrome, [x, .774, .103], [x, .686, .103], .014)
  }
  link(g, m.brass, [-.51, .686, .103], [.51, .686, .103], .016)
  for (const side of [-1, 1]) {
    const x = side * .514
    knob(chrome, x, .686, .052, .023, .065, 6)
    knob(chrome, x, 1.366, .052, .023, .065, 6)
  }
  link(g, chrome, [-.514, 1.366, .103], [.514, 1.366, .103], .018)
  if (connected) {
    const step = plate(g, p.plate, [[-.68, -.15], [.68, -.15], [.68, .22], [-.21, .22],
      [-.21, .067], [-.47, .067], [-.47, .22], [-.68, .22]], .08, .009)
    step.rotation.x = Math.PI / 2
    step.position.y = .483
  } else box(g, p.plate, [0, .483, .039], [1.37, .098, .38], .02)
  box(g, chrome, [0, 2.495, .04], [1.34, .049, .202])
  box(g, p.lensClear, [0, 2.456, .11], [.97, .03, .039])
}

function compartments(g: Group, p: PumperPaint, side: number) {
  for (const [offset, width, bottom] of [[1.048, .786, .683], [2.15, 1.269, 1.349], [3.45, 1.18, .683]]) {
    const x = offset * side, h = 2.404 - bottom, y = bottom + h / 2
    box(g, p.black, [x, y, .003], [width, h, .023])
    box(g, p.red, [x, y, .018], [width - .025, h - .024, .024], .01)
    for (const edge of [-1, 1]) {
      box(g, p.chrome, [x + edge * (width / 2 - .027), y, .03], [.019, h - .04, .018])
      box(g, p.steel, [x + edge * (width / 2 - .061), 2.26, .043], [.047, .133, .022])
    }
    const handle = bottom > 1 ? 1.79 : bottom + .136
    box(g, p.black, [x, handle, .032], [.247, .118, .029], .012)
    box(g, p.chrome, [x, handle, .049], [.2, .074, .03])
    box(g, p.black, [x, handle - .014, .062], [.148, .028, .013])
    for (const dy of [-.109, 0, .109]) {
      box(g, dy ? p.gold : p.white, [x, 1.54 + dy, .035], [width - .08, dy ? .016 : .17, .008])
    }
    if (bottom > 1) continue
    box(g, p.plate, [x, .588, .01], [width, .13, .119])
    for (let i = 0; i < 4; i++) {
      box(g, p.black, [x, .93 + i * .041, .033], [width * .55, .021, .012])
      box(g, p.red, [x, .942 + i * .041, .04], [width * .56, .019, .025])
    }
    box(g, p.lensAmber, [x, .589, .079], [.147, .053, .028])
    if (offset > 3) decal(g, p, 'number', [x, 1.953, .043], .497)
  }
  box(g, p.chrome, [side * 2.38, 2.443, .02], [3.41, .044, .102])

  // A hard suction line, with threaded ends held clear of the equipment doors.
  const line = group(g, 1.75 * side, 2.715, .088)
  link(line, p.rubber, [-2.01, 0, 0], [2.01, 0, 0], .084, .084, 14)
  for (let i = -26; i <= 26; i++) {
    const x = i * .072
    link(line, p.black, [x - .015, 0, 0], [x + .015, 0, 0], .09, .09, 8)
  }
  for (const end of [-1, 1]) {
    const x = end * 2.01
    link(line, p.steel, [x, 0, 0], [x - end * .104, 0, 0], .101)
    link(line, p.gold, [x, 0, 0], [x + end * .153, 0, 0], .12, .12, 8)
    link(line, p.black, [x + end * .152, 0, 0], [x + end * .16, 0, 0], .085)
  }
  for (const x of [-1.78, 0, 1.78]) {
    box(line, p.steel, [x, 0, -.079], [.12, .311, .076])
    link(line, p.chrome, [x - .04, 0, 0], [x + .04, 0, 0], .114)
    box(line, p.red, [x, 0, .113], [.058, .066, .025])
  }
}

function hoseBed(g: Group, p: PumperPaint) {
  box(g, p.plate, [0, 2.51, -1.7], [2.49, .099, 4.88])
  for (const x of [-1.19, -.51, .53, 1.19]) {
    box(g, p.red, [x, 2.722, -1.7], [.092, .37, 4.88], .018)
    box(g, p.chrome, [x, 2.919, -1.7], [.11, .026, 4.88])
  }
  // Nested extension ladder and four bundles of folded supply line.
  for (let i = 0; i < 2; i++) {
    const y = 2.613 + i * .107, width = .477 - i * .118
    for (const side of [-1, 1]) box(g, p.chrome, [.86 + side * width / 2, y, -1.7], [.042, .107, 4.7])
    for (let j = 0; j < 16; j++) link(g, p.steel, [.86 - width / 2, y, -3.93 + j * .294],
      [.86 + width / 2, y, -3.93 + j * .294], .016)
  }
  for (const x of [-.852, -.286, .006, .298]) {
    for (let i = 0; i < 5; i++) {
      const w = x < -.5 ? .466 : .267
      box(g, x < -.5 ? p.white : p.hose, [x, 2.602 + i * .078, -1.72 + (i % 2) * .041],
        [w, .079, 4.73], .038)
    }
  }
  for (const z of [-3.74, -1.89, .3]) {
    box(g, p.black, [-.333, 2.97, z], [1.705, .028, .098])
    for (const x of [-1.16, .502]) box(g, p.steel, [x, 2.934, z], [.06, .113, .129])
    box(g, p.black, [.86, 2.794, z], [.61, .047, .118])
  }
}

function tailboard(g: Group, p: PumperPaint) {
  box(g, p.plate, [0, .428, .045], [2.57, .171, .417], .033)
  box(g, p.black, [0, 1.52, .02], [1.74, 1.835, .047])
  box(g, p.red, [0, 1.52, .046], [1.693, 1.783, .025])
  // Clip each reflective stripe at the top and bottom of the access door.
  for (const s of [-1, 1]) {
    for (let y = .66; y < 3.23; y += .436) {
      let strip = [[0, y], [.833, y - .833], [.833, y - .621], [0, y + .212]]
      for (const [limit, sign] of [[.646, 1], [2.405, -1]]) {
        const within = (h: number) => (h - limit) * sign >= 0
        const clipped = []
        for (const [i, [x, h]] of strip.entries()) {
          const [nx, nh] = strip[(i + 1) % strip.length]
          if (within(h)) clipped.push([x, h])
          if (within(h) !== within(nh)) clipped.push([x + (nx - x) * (limit - h) / (nh - h), limit])
        }
        strip = clipped
      }
      if (strip.length) plate(g, p.gold, strip.map(([x, h]) => [s * x, h]), .005, 0).position.z = .061
    }
    box(g, p.chrome, [s * 1.04, 1.05, .061], [.264, .82, .138], .04)
    for (const [i, lens] of [p.lensRed, p.lensAmber, p.lensClear, p.lensRed].entries()) {
      box(g, lens, [s * 1.04, .761 + i * .189, .137], [.208, .146, .047], .023)
    }
    box(g, p.chrome, [s * 1.173, 2.711, .017], [.144, .244, .107], .028)
    box(g, p.lensRed, [s * 1.173, 2.711, .077], [.11, .203, .061], .019)
    link(g, p.chrome, [s * .93, 1.53, .136], [s * .93, 2.384, .136], .022)
    for (const y of [1.53, 2.384]) link(g, p.chrome, [s * .93, y, 0], [s * .93, y, .136], .024)
  }
  box(g, p.black, [0, .783, .078], [.34, .146, .046])
  box(g, p.chrome, [0, .783, .103], [.274, .063, .043])
  decal(g, p, 'license', [-.516, .428, .256], .274)
  decal(g, p, 'badge', [0, 1.636, .067], .582)
  for (const y of [1.681, 2.012, 2.343]) box(g, p.plate, [1.096, y, .057], [.212, .062, .294])
}

export function pumpBody(root: Group, m: Materials, p: PumperPaint) {
  const dial = gaugeFace(p.white)
  // Extrude the actual arch through the tank and close the recessed wheel wells at the chassis.
  const outline = [[-.76, .56]]
  for (let i = 0; i <= 24; i++) {
    const a = i * Math.PI / 24
    outline.push([2.15 - .672 * Math.cos(a), .56 + .672 * Math.sin(a)])
  }
  outline.push([4.15, .56], [4.15, 2.484], [-.76, 2.484])
  plate(root, p.red, outline, 2.476, .011).rotation.y = Math.PI / 2
  box(root, p.black, [0, .925, -2.15], [1.38, .74, 1.384])
  for (const side of [-1, 1]) {
    const g = group(root, 1.25 * side, 0, 0)
    g.rotation.y = side * Math.PI / 2
    compartments(g, p, side)
    controls(group(g, -.06 * side), m, p, dial, side > 0)
  }
  hoseBed(root, p)
  const rear = group(root, 0, 0, -4.15)
  rear.rotation.y = Math.PI
  tailboard(rear, p)
}
