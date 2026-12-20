import { type Group, type MeshBasicMaterial } from 'three'
import { block } from './construction.ts'
import type { Materials } from './materials.ts'
import { arch, archWall, lancet, tile } from './masonry.ts'
import { ball, box, cylinder, group, hoop, link, loft, plate, tau } from './model.ts'

export const eave = 16, ridge = 23.75
const pitch = (ridge - eave) / 15
const roofLine = (x: number) => ridge - pitch * Math.abs(x)

// A single outline keeps the arms and the three lobes of each terminal
// continuous. The gold fillet is inset from the edges of the iron casting.
function crossOutline(w: number) {
  const edge = [[-w * 1.4, -1.57], [w * 1.4, -1.57], [w, -.43]]
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a)
    const points = [[1.12, 0], [1.04, .84], [.966, .77], [.991, 1.41], [.958, 1.99],
      [.89, 2.18], [.807, 1.98], [.78, 1.38], [.716, 1.38], [.701, 1], [.32, 1], [.17, 1.5]]
    const turn = (x: number, y: number) => [c * x - s * y * w, s * x + c * y * w]
    for (let j = points.length - 1; j > 0; j--) edge.push(turn(points[j][0], -points[j][1]))
    for (const [x, y] of points) edge.push(turn(x, y))
  }
  edge.push([-w, -.43])
  return edge
}

export function ridgeCross(parent: Group, m: Materials) {
  const socket = group(parent, 0, ridge, 0)
  // The saddle straddles both roof planes. The shaft starts in the bronze
  // ferrule a full metre higher, clear of both the ridge and the coping.
  plate(socket, m.cut, [[-.74, .16 - pitch * .74], [0, .16], [.74, .16 - pitch * .74],
    [.74, .39], [-.74, .39]], 1.43, .024)
  plate(socket, m.stone, [[-.35, -.78], [.35, -.78], [.6, -.13], [0, .18], [-.6, -.13]], .73,
    .016).position.z = .34
  box(socket, m.stone, [0, .48, 0], [1.62, .18, 1.54], .027)
  cylinder(socket, m.cut, [0, .79, 0], .65, .42, .44, 8)
  cylinder(socket, m.stone, [0, 1.06, 0], .52, .53, .14, 8)
  cylinder(socket, m.bronze, [0, 1.22, 0], .34, .245, .2, 8)
  const cross = group(socket, 0, 2.88)
  plate(cross, m.iron, crossOutline(.112), .234, .018)
  hoop(cross, m.bronze, [0, 0, 0], .425, .041, 28)
  for (const face of [-1, 1]) {
    const fillet = plate(cross, m.brass, crossOutline(.054), .026, .006)
    fillet.position.z = face * .147
    fillet.scale.set(.95, .95, 1)
    cylinder(cross, m.bronze, [0, 0, face * .176], .174, .174, .058, 12).rotation.x = Math.PI / 2
    ball(cross, m.brass, [0, 0, face * .216], [.124, .124, .06], 12)
  }
  return cross
}

function pinnacle(parent: Group, m: Materials, height: number) {
  cylinder(parent, m.cut, [0, .45, 0], .47, .38, .92, 8)
  cylinder(parent, m.stone, [0, .98, 0], .45, .44, .17, 8)
  const tip = height - .63
  cylinder(parent, m.cut, [0, (.99 + tip) / 2, 0], .39, .055, tip - .99, 8)
  for (const r of [.15, .44, .7]) {
    const radius = .45 - r * .36
    cylinder(parent, m.cut, [0, 1 + r * (tip - 1), 0], radius, radius - .046, .12, 8)
  }
  cylinder(parent, m.bronze, [0, tip + .24, 0], .072, .036, .56, 6)
  ball(parent, m.brass, [0, tip + .16, 0], [.12, .15, .12], 8)
  cylinder(parent, m.bronze, [0, height - .14, 0], .117, .002, .36, 6)
}

function needle(parent: Group, m: Materials, h: number) {
  // Lead-covered octagon with a flared skirt and standing seams. The
  // geometry of every seam follows the same changing pitch as the roof.
  const profile = [[0, 2.74], [.61, 2.28], [h * .48, 1.17], [h, .112]]
  for (let i = 1; i < profile.length; i++) {
    const [y, r] = profile[i - 1], [top, end] = profile[i]
    const roof = cylinder(parent, m.iron, [0, (y + top) / 2, 0], r, end, top - y, 8)
    tile(roof.geometry, 4, (top - y) / 3)
    for (let j = 0; j < 8; j++) {
      const a = j * tau / 8
      link(parent, m.bronze, [r * Math.sin(a), y, r * Math.cos(a)],
        [end * Math.sin(a), top, end * Math.cos(a)], .062, .046, 6)
    }
    cylinder(parent, m.bronze, [0, y + .047, 0], r + .08, r + .042, .121, 8)
  }
  for (let i = 0; i < 8; i++) {
    const gable = group(parent)
    gable.rotation.y = (i + .5) * tau / 8
    const height = h * (i % 2 === 0 ? .24 : .18)
    const bay = group(gable, 0, 0, 1.96)
    plate(bay, m.cut, [[-.59, 0], [.59, 0], [.59, height * .59], [0, height], [-.59, height * .59]], 1.18, 0)
    plate(bay, m.black, [[-.32, .12], [.32, .12], [.32, height * .52], [0, height * .79],
      [-.32, height * .52]], .036, 0).position.z = .6
    for (const side of [-1, 1]) {
      link(bay, m.cut, [side * .68, height * .56, .63], [0, height, .63], .094, .077, 6)
      box(bay, m.bronze, [side * .125, height * .29, .63], [.046, height * .53, .06])
    }
    cylinder(bay, m.brass, [0, height + .14, .63], .082, .004, .44, 6)
  }
  cylinder(parent, m.bronze, [0, h + .74, 0], .086, .037, 1.54, 8)
  ball(parent, m.brass, [0, h + .15, 0], [.21, .22, .21], 8)
  box(parent, m.bronze, [0, h + 1.02, 0], [.73, .085, .086])
}

function belfry(parent: Group, m: Materials, west: boolean) {
  const height = west ? 5.94 : 3.38
  block(parent, m.cut, [0, -.13, 0], [6.61, .38, 6.61])
  block(parent, m.cut, [0, height + .14, 0], [6.28, .39, 6.28])
  block(parent, m.stone, [0, height + .43, 0], [6.59, .19, 6.59])
  for (let i = 0; i < 4; i++) {
    const face = group(parent)
    face.rotation.y = i * Math.PI / 2
    const bay = group(face, 0, 0, 2.83)
    for (const side of [-1, 1]) {
      const window = group(bay, side * 1.39)
      archWall(window, m.stone, 2.78, height, 1, height * .48, height * .41)
      arch(window, m.cut, 1, height * .48, height * .41, .23, .46, 0, 5)
    }
    block(bay, m.cut, [0, height * .23, 0], [.72, height * .54, .5])
    block(bay, m.stone, [2.83, height / 2, 0], [.91, height, .91])
    for (const y of [.22, height * .48, height - .28]) {
      box(bay, m.cut, [2.83, y, 0], [1.05, .21, 1.05])
    }
    pinnacle(group(bay, 2.83, height + .51, 0), m, west ? 5.11 : 4.39)
  }
  const bell = group(parent, 0, height * .3, 0)
  if (west) bell.scale.setScalar(1.42)
  loft(bell, m.bronze, [[0, 1.12, 1.12], [.17, 1.15, 1.15], [.31, .92, .92],
    [.66, .69, .69], [1.64, .53, .53], [1.82, .36, .36], [1.89, .07, .07]], 12)
  cylinder(bell, m.iron, [0, .86, 0], .072, .072, 2.16, 8)
  ball(bell, m.iron, [0, -.23, 0], [.17, .21, .17], 8)
  const yoke = bell.position.y + 1.97 * bell.scale.y
  box(parent, m.wood, [0, yoke, 0], [5.68, .29, .42])
  for (const side of [-1, 1]) box(parent, m.iron, [side * .19, yoke - .05, 0], [.09, .41, .49])
  needle(group(parent, 0, height + .52, 0), m, west ? 13.5 : 6.44)
}

function tower(parent: Group, m: Materials, glass: MeshBasicMaterial, side: number) {
  const root = group(parent, side * 10.36)
  block(root, m.stone, [0, 10.3, 1.36], [6.23, 20.6, 2.7])
  // A sloping return sits directly on the cathedral roof behind the tower.
  const rise = plate(root, m.stone, [[-3.115, roofLine(root.position.x - 3.115)],
    [3.115, roofLine(root.position.x + 3.115)], [3.115, 20.6], [-3.115, 20.6]], 3.28, 0)
  rise.position.z = -1.62
  tile(rise.geometry, .25, .25)
  for (const y of [.48, 8.49, 9.24, 17.41, 20.01]) {
    block(root, m.cut, [0, y, 1.46], [6.52, .24, 2.89])
  }
  for (const s of [-1, 1]) {
    for (const y of [1.23, 9.95]) lancet(group(root, s * 1.19, y, 2.71), m, glass, .85, 4.23, 2.04)
    const buttress = group(root, s * 2.84, 0, 2.7)
    for (const [bottom, top, width] of [[0, 8.47, 1.19], [8.47, 17.52, .99], [17.52, 20.57, .83]]) {
      block(buttress, m.stone, [0, (bottom + top) / 2, 0], [width, top - bottom, width])
      block(buttress, m.cut, [0, bottom + .23, 0], [width + .16, .46, width + .16])
      block(buttress, m.cut, [0, top - .18, 0], [width + .16, .24, width + .16])
    }
  }
  belfry(group(root, 0, 20.6, -.08), m, side < 0)
}

function slates(parent: Group, m: Materials, lip: number) {
  const slate = m.iron.clone()
  slate.map = m.map('slate')
  slate.normalMap = m.map('slate-n')
  slate.normalScale.setScalar(.74)
  slate.metalness = .08
  slate.roughness = .62
  slate.color.set(0x8098b4)
  // Use one continuous strip per course. Offset alternate rows by half a
  // slate and lift their lower edge to give each lap a narrow shadow.
  const step = lip / 36, rake = pitch - .047
  for (const side of [-1, 1]) for (let row = 0; row < 36; row++) {
    const x = side * (row + .5) * step
    const shingle = box(parent, slate, [x, roofLine(x) + .216, -18.25],
      [step * Math.hypot(1, rake) + .017, .063, 37.22])
    shingle.rotation.z = -side * Math.atan(rake)
    const uv = shingle.geometry.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (row + uv.getX(i)) * .1, uv.getY(i) * 6.7 + (row % 2) * .05)
    }
  }
  for (let i = 0; i < 27; i++) {
    const cap = plate(parent, m.cut, [[-.41, 0], [0, .24], [.41, 0], [.41, .17],
      [0, .424], [-.41, .17]], 1.32, .012)
    cap.position.set(0, ridge, -1.39 - i * 1.34)
  }
  for (const side of [-1, 1]) {
    for (const z of [-5, -11, -17, -23, -29, -35]) {
      link(parent, m.iron, [side * .28, roofLine(.28) + .25, z],
        [side * lip, roofLine(lip) + .25, z], .084, .084, 8)
    }
    link(parent, m.bronze, [side * lip, roofLine(lip) + .14, .38],
      [side * lip, roofLine(lip) + .14, -36.9], .127)
  }
}

export function cathedralRoof(parent: Group, m: Materials, glass: MeshBasicMaterial) {
  const lip = 15.38, height = roofLine(lip)
  const roof = plate(parent, m.iron, [[-lip, height - .18], [0, ridge - .18], [lip, height - .18],
    [lip, height + .18], [0, ridge + .18], [-lip, height + .18]], 37.25, 0)
  roof.position.z = -18.25
  tile(roof.geometry, .15, .15)
  slates(parent, m, lip)
  for (const side of [-1, 1]) {
    tower(parent, m, glass, side)
    link(parent, m.cut, [side * 7.35, roofLine(7.35), .32], [side * .54, roofLine(.54), .32], .31)
    link(parent, m.bronze, [side * 7.35, roofLine(7.35) - .25, .54], [side * .54, roofLine(.54) - .25, .54], .067)
    for (const x of [1.52, 2.89, 4.26, 5.63]) {
      const bud = group(parent, side * x, roofLine(x) + .19, .34)
      cylinder(bud, m.cut, [0, .18, 0], .116, .069, .4, 6)
      cylinder(bud, m.cut, [0, .44, 0], .143, .01, .27, 6)
    }
  }
  return ridgeCross(parent, m)
}
