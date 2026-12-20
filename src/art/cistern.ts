import { CircleGeometry, PointLight, type Group } from 'three'
import { bowl } from '../game/layout.ts'
import type { Parish } from '../game/parish.ts'
import { ramp } from '../game/math.ts'
import { flame, halo } from '../view/flame.ts'
import type { WetFloor } from '../view/wetFloor.ts'
import { block, paving, rail } from './construction.ts'
import { shell } from './vault.ts'
import { pipework } from './services.ts'
import { spillways } from './outlets.ts'
import { pierLights } from './waterworks.ts'
import { arch, tile } from './masonry.ts'
import type { Materials } from './materials.ts'
import { batch, box, cylinder, group, hoop, link, loft, mesh, tau, type XYZ } from './model.ts'

// Trace each bank in one coordinate frame so the catwalks and circular
// platform share corner posts, including at the two asymmetric junctions.
export function pumpRails(deck: Group, m: Materials) {
  type Corner = [x: number, z: number]
  function run(path: Corner[], close = false) {
    if (close) path.push(path[0])
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1], [u, v] = path[i]
      const posts = i === 1 ? 'all' : close && i === path.length - 1 ? 'interior' : 'skipFirst'
      rail(deck, m, [x, 0, z], [u, 0, v], false, posts)
    }
  }
  const radius = 10.16
  const entry = Math.asin(2.32 / radius), exit = Math.asin(2.22 / radius)
  function rim(start: number, end: number): Corner[] {
    const n = Math.ceil(Math.abs(end - start) * radius / 1.52)
    return Array.from({ length: n + 1 }, (_, i) => {
      const a = start + (end - start) * i / n
      return [bowl.x + radius * Math.sin(a), bowl.z + radius * Math.cos(a)]
    })
  }
  run([[18.56, -2.98], [18.56, -14.42], [22.68, -14.42],
    ...rim(-entry, -Math.PI / 2 + exit), [15, -39.78]])
  run([[15, -44.22], ...rim(tau * .75 - exit, entry), [27.32, -26.11],
    [39.56, -26.11], [39.56, -27.44], [49.44, -27.44], [49.44, -3.56],
    [39.56, -3.56], [39.56, -5.89], [31.44, -5.89], [31.44, -2.98]])
  run([[31.44, -10.11], [39.56, -10.11], [39.56, -21.89],
    [27.32, -21.89], [27.32, -14.42], [31.44, -14.42]], true)
  for (const z of [-44.22, -39.78]) run([[2.34, z], [14.4, z]])
}

export function cistern(parent: Group, ground: Group, m: Materials, floor: WetFloor, clock: { value: number }, parish: Parish) {
  const structure = group(parent)
  const deck = group(structure, 0, -9, 0)
  paving(ground, floor.slate, 25, -9, -8.8, 13.2, 11.6)
  paving(ground, floor.slate, 44.5, -9, -15.5, 10.2, 24.2)
  const disc = new CircleGeometry(10.26, 96)
  tile(disc, 7, 7)
  mesh(ground, disc, floor.stone, [bowl.x, -9, bowl.z]).rotation.x = -Math.PI / 2
  const platform = group(deck, bowl.x, 0, bowl.z)
  for (const [h, width, radius] of [[-5.23, 10.28, 9.82], [-0.38, 0.66, 10.14], [-1.2, 0.41, 10.1]]) {
    const rim = cylinder(platform, m.iron, [0, h, 0], radius, radius, width, 72)
    tile(rim.geometry, 20, 4)
  }
  for (const r of [4.15, 4.25, 9.64, 9.85]) hoop(platform, m.brass, [0, 0, 0], r, 0.024, 72).rotation.x = Math.PI / 2
  pumpRails(deck, m)
  for (const x of [18.56, 31.44]) {
    for (const h of [.37, 1.02]) link(deck, m.bronze, [x, h, -2.97], [x, h, -3.13], .154, .091)
  }
  function walkway(x: number, z: number, length: number, width: number, heading = 0) {
    const b = group(deck, x, 0, z)
    b.rotation.y = Math.PI * heading / 2
    const d = length / 2
    const w = width / 2
    // Recess the tread between the load-bearing bars. Brass joints and
    // diagonal stringers break up long runs when seen from the opposite bank.
    const plate = box(b, m.iron, [0, -.17, 0], [width, .22, length])
    tile(plate.geometry, width / 2, length / 2)
    for (let i = -9; i <= 9; i++) box(b, m.iron, [i * .21, -.03, 0], [.046, .073, length])
    for (let i = -d + .09; i < d; i += .18) box(b, m.steel, [0, -.03, i], [width, .08, .035])
    const bays = Math.ceil(length / 2.8), pitch = length / bays
    for (let j = 0; j < bays; j++) {
      const start = j * pitch - d
      box(b, m.bronze, [0, -.014, start + .07], [width, .069, .14])
      for (const side of [-1, 1]) {
        const x = side * (w - .18)
        const foot: XYZ = [x, -1.34, start + pitch / 2]
        box(b, m.iron, foot, [.28, .18, pitch])
        for (const z of [start, start + pitch]) link(b, m.steel, [x, -.34, z], foot, .087, .087, 4)
        box(b, m.brass, [x * .85, .022, start + .07], [.081, .023, .08])
      }
    }
    for (const s of [-1, 1]) {
      const edge = s * (w - 0.1)
      box(b, m.bronze, [edge, -0.11, 0], [0.23, 0.32, length])
      box(b, m.iron, [edge * 0.92, -0.32, 0], [0.17, 0.67, length])
    }
  }
  walkway(25, -23.32, 17.48, 4.84)
  walkway(35.5, -8, 7.84, 4.42, 1)
  walkway(33.41, -24, 12.04, 4.42, 1)
  walkway(8.78, -42, 12.96, 4.64, 1)
  for (const [x, z, width, depth] of [[25, -8.8, 13.2, 11.6], [44.5, -15.5, 10.2, 24.2]]) {
    block(deck, m.stone, [x, -4.1, z], [width, 8.14, depth])
  }
  // Suspended signs hang clear of the deck. Square guides keep the moving
  // grate on its tracks even after the player has raised it.
  for (const side of [-1, 1]) {
    const z = -42 + side * 2.57
    box(deck, m.cut, [14.7, 1, z], [.62, 13.4, .62])
    for (const h of [.34, 4.2, 7.18]) box(deck, m.bronze, [14.7, h, z], [.84, .23, .74])
    link(deck, m.iron, [14.55, 4.14, z], [11.8, 7.35, z], .12)
    for (const x of [14.5, 14.9]) box(deck, m.iron, [x, 3.66, z - side * .34], [.14, 7.4, .17])
  }
  // A divided header lets the grate slide up between the two faces.
  for (const x of [14.41, 14.99]) box(deck, m.iron, [x, 4.37, -42], [.31, .27, 5.66])
  const grate = group(parent, 14.7, -9, -42)
  for (let i = -7; i <= 7; i++) cylinder(grate, m.iron, [0, 2.13, i * 0.29], 0.058, 0.058, 4.24, 6)
  for (const y of [0.16, 1.31, 3.1, 3.94]) box(grate, m.bronze, [0, y, 0], [0.19, 0.119, 4.38])
  batch(grate)
  const valveZ = -39.08
  const valve = group(parent, 15.23, -7.25, valveZ)
  valve.rotation.y = Math.PI / 2
  hoop(valve, m.brass, [0, 0, 0], .49, .069)
  for (let i = 0; i < 6; i++) {
    const a = i * tau / 6
    link(valve, m.brass, [0, 0, 0], [.49 * Math.sin(a), .49 * Math.cos(a), 0], .034)
  }
  batch(valve)
  box(deck, m.iron, [14.7, 1.75, -38.94], [.52, .72, 1])
  link(deck, m.bronze, [14.91, 1.75, valveZ], [15.32, 1.75, valveZ], .13)
  const glow = halo(parent, [15.48, -7.25, valveZ], 0xffbd44, 2.7, 0.8)
  const lift = group(parent, 0, -9, -42)
  box(lift, m.iron, [0, -0.22, 0], [4.54, 0.44, 4.78])
  for (const r of [1.4, 1.5, 1.99]) hoop(lift, m.brass, [0, 0.01, 0], r, 0.037, 64).rotation.x = 1.57
  for (const side of [-1, 1]) {
    rail(lift, m, [-2.22, 0, side * 2.32], [2.22, 0, side * 2.32])
    const z = -42 + side * 2.82
    box(structure, m.iron, [0, 8.68, z], [5.28, .64, .9])
    box(structure, m.iron, [side * 2.27, 8.68, -42], [.68, .56, 5.64])
    for (const s of [-1, 1]) {
      // Fixed guide rods end at the overhead frame. Only the shoes move.
      cylinder(structure, m.cut, [s * 2.27, -4, z], .35, .31, 25.3, 12)
      cylinder(structure, m.iron, [s * 1.78, -.78, z], .068, .068, 19, 10)
      box(lift, m.bronze, [s * 1.78, -.22, side * 2.63], [.32, .38, .71])
    }
  }
  batch(lift)

  // Repeating structural bays above the water. Leave the playable decks clear.
  const litStone = pierLights(deck, m)
  for (const x of [16.1, 34.35]) for (const z of [-15.9, -31.17, -51.9]) {
    const col = cylinder(deck, litStone, [x, 1.21, z], 1, .895, 14.5, 15)
    tile(col.geometry, 2.5, 5)
    for (const y of [-1.77, 1.2]) cylinder(deck, m.iron, [x, y, z], 1.07, 1.07, .24)
    if (x < 20) arch(group(deck, 25.2, 0, z), m.cut, 8.58, 8.47, 8.23, 1, 1.4, 0, 11)
  }
  shell(deck, m)
  pipework(deck, m)
  spillways(deck, m)

  const brazier = group(platform, 0, 6.25, 0)
  loft(brazier, m.bronze, [[-1, .41, .41], [-.62, 1, 1], [0, 2.4, 2.4], [.22, 2.7, 2.7],
    [1.55, 3.25, 3.25], [1.88, 3.61, 3.61], [2, 3.66, 3.66]], 64)
  for (const [y, r] of [[-0.68, 1.03], [0.22, 2.76], [1.61, 3.38], [2, 3.68]]) {
    hoop(brazier, m.brass, [0, y, 0], r, 0.096, 64).rotation.x = 1.57
  }
  for (let i = 0; i < 32; i++) {
    const rib = group(brazier)
    rib.rotation.y = i * tau / 32
    link(rib, m.brass, [0, 0.13, 2.64], [0, 1.57, 3.29], 0.066, 0.135, 6)
    if (i % 8 !== 4) continue
    for (let j = 0; j < 22; j++) {
      const ring = hoop(rib, m.iron, [0, 2 + j * 0.426, 3.41 + j * 0.068], 0.21, 0.073, 9)
      ring.scale.y = 1.38
      ring.rotation.y = (j % 2) * 1.57
    }
  }
  cylinder(brazier, m.candle, [0, 1.98, 0], 3.51, 3.51, 0.077, 42)
  batch(structure)
  for (let i = 0; i < 14; i++) {
    const a = i * tau / 14
    flame(parent, [25 + Math.sin(a) * 2.4, -.81, -42 + 2.4 * Math.cos(a)], 2.85, 2.6 + Math.cos(a * 5), clock, 80 * i)
  }
  halo(parent, [25, 0.14, -42], 0xffbc72, 13, .72)
  const light = new PointLight(0xffbc6b, 135, 18, 1.7)
  light.position.set(25, -3.88, -42)
  parent.add(light)
  return () => {
    lift.position.y = parish.gates.lift
    const raised = parish.sluiceProgress
    grate.position.y = -9 + ramp(0, 1, raised) * 4.6
    valve.rotation.z = raised * tau * 1.5
    glow.visible = parish.file.fiend && !parish.file.sluice
    glow.material.opacity = .7 + .3 * Math.sin(clock.value * 3)
  }
}
