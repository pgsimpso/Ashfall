import { CircleGeometry, PointLight, type Group } from 'three'
import { bowl } from '../game/layout.ts'
import type { Parish } from '../game/parish.ts'
import { ramp } from '../game/math.ts'
import { flame, halo } from '../view/flame.ts'
import type { WetFloor } from '../view/wetFloor.ts'
import { block, paving, rail, sign } from './construction.ts'
import { shell } from './vault.ts'
import { pipework } from './services.ts'
import { spillways } from './outlets.ts'
import { pierLights } from './waterworks.ts'
import { arch, tile } from './masonry.ts'
import type { Materials } from './materials.ts'
import { batch, box, cylinder, group, hoop, link, loft, mesh, tau, type XYZ } from './model.ts'

export function cistern(parent: Group, ground: Group, m: Materials, floor: WetFloor, clock: { value: number }, parish: Parish) {
  const structure = group(parent)
  const deck = group(structure, 0, -9, 0)
  paving(ground, floor.slate, 25, -9, -8.5, 13, 11.3)
  paving(ground, floor.slate, 44.5, -9, -15.5, 10.1, 24.1)
  const disc = new CircleGeometry(10.17, 96)
  tile(disc, 7, 7)
  mesh(ground, disc, floor.stone, [bowl.x, -9, bowl.z]).rotation.x = -Math.PI / 2
  const platform = group(deck, bowl.x, 0, bowl.z)
  for (const [h, width, radius] of [[-5.23, 10.28, 9.82], [-0.38, 0.66, 10.14], [-1.2, 0.41, 10.1]]) {
    const rim = cylinder(platform, m.iron, [0, h, 0], radius, radius, width, 72)
    tile(rim.geometry, 20, 4)
  }
  for (const r of [4.15, 4.25, 9.64, 9.85]) hoop(platform, m.brass, [0, 0, 0], r, 0.024, 72).rotation.x = Math.PI / 2
  for (let i = 0; i < 48; i++) {
    const angle = (i + 0.5) * tau / 48
    const path = (a: number): XYZ => [10 * Math.sin(a), 0, 10 * Math.cos(a)]
    if (Math.cos(angle) > 0.963 || -Math.sin(angle) > 0.963) continue
    rail(platform, m, path(angle - tau / 96), path(angle + tau / 96))
  }
  function walkway(x: number, z: number, length: number, width: number, heading = 0, gap = 0) {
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
      if (s > 0 && gap) {
        rail(b, m, [edge, 0, -d], [edge, 0, gap - 2])
        rail(b, m, [edge, 0, gap + 2], [edge, 0, d])
      } else rail(b, m, [edge, 0, -d], [edge, 0, d])
    }
  }
  walkway(25, -23.15, 18.36, 4.56, 0, -0.85)
  walkway(35.55, -8, 8.13, 4.22, 1)
  walkway(33.37, -24, 12.53, 4.22, 1)
  walkway(8.69, -42, 12.9, 4.42, 1)
  rail(deck, m, [18.79, 0, -3], [18.79, 0, -14])
  rail(deck, m, [18.79, 0, -14], [22.81, 0, -14])
  rail(deck, m, [27.2, 0, -14], [31.3, 0, -14])
  rail(deck, m, [49.37, 0, -3.5], [49.37, 0, -27.45])
  for (const z of [-3.67, -27.33]) rail(deck, m, [39.6, 0, z], [49.4, 0, z])
  for (const [x, start, end] of [
    [31.32, -14, -10.04], [31.32, -5.99, -3], [39.63, -27.33, -26],
    [39.63, -22, -10], [39.63, -6, -3.67],
  ]) rail(deck, m, [x, 0, start], [x, 0, end])
  rail(deck, m, [18.79, 0, -3], [22.26, 0, -3])
  rail(deck, m, [27.74, 0, -3], [31.32, 0, -3])
  for (const [x, z, w] of [[25, -8.5, 11.3], [44.5, -15.5, 24.1]]) {
    block(deck, m.stone, [x, -4.1, z], [x === 25 ? 13 : 10.1, 8.14, w])
  }
  // Suspended signs hang clear of the deck. Square guides keep the moving
  // grate on its tracks even after the player has raised it.
  for (const z of [-44.38, -39.62]) {
    box(deck, m.cut, [14.7, 2.7, z], [.62, 16.8, .62])
    box(deck, m.iron, [14.7, 4.4, z + (z < -42 ? .29 : -.29)], [.32, 9, .23])
    for (const h of [.34, 4.2, 8.86]) box(deck, m.bronze, [14.7, h, z], [.84,.23,.84])
    for (const h of [4.14,8.36]) link(deck, m.iron, [14.7,h,z], [11.8,h+1.1,z], .12)
  }
  for (const h of [4.37, 9.06]) box(deck, m.iron, [14.7,h,-42], [.67,.27,5.31])
  const grate = group(parent, 14.7, -9, -42)
  for (let i = -7; i <= 7; i++) cylinder(grate, m.iron, [0, 2.13, i * 0.29], 0.058, 0.058, 4.24, 6)
  for (const y of [0.16, 1.31, 3.1, 3.94]) box(grate, m.bronze, [0, y, 0], [0.19, 0.119, 4.38])
  batch(grate)
  const valve = group(parent, 15.8, -7.76, -39.1)
  valve.rotation.y = 1.57
  hoop(valve, m.brass, [0, 0, 0], 0.53, 0.069)
  for (let i = 0; i < 6; i++) {
    const a = i * tau / 6
    link(valve, m.brass, [0, 0, 0], [0.53 * Math.sin(a), 0.53 * Math.cos(a), 0], 0.034)
  }
  batch(valve)
  cylinder(deck, m.bronze, [15.7, 0.668, -39.1], 0.141, 0.123, 1.34)
  const glow = halo(parent, [16.07, -7.77, -39.1], 0xffbd44, 2.7, 0.8)
  const lift = group(parent, 0, -9, -42)
  box(lift, m.iron, [0, -0.22, 0], [4.6, 0.44, 4.76])
  for (const r of [1.4, 1.5, 1.99]) hoop(lift, m.brass, [0, 0.01, 0], r, 0.037, 64).rotation.x = 1.57
  for (const side of [-1, 1]) {
    rail(lift, m, [-2.22, 0, side * 2.23], [2.22, 0, side * 2.23])
    for (const s of [-1, 1]) {
      cylinder(lift, m.iron, [s * 2.09, 11, side * 2.27], 0.065, 0.065, 22, 10)
      cylinder(structure, m.cut, [s * 2.27, -4, -42 + side * 2.69], 0.35, 0.31, 26, 12)
    }
  }
  batch(lift)
  sign(deck, [20.3, 1.85, -13.87], 'CHAINWALK', 2.57)
  sign(deck, [29.51, 1.68, -13.89], 'FOREBAY  ›', 2.64)
  for (const [x, y] of [[20.3, 1.85], [29.51, 1.68]]) {
    for (const s of [-.96, .96]) cylinder(deck, m.iron, [x + s, y/2, -13.91], .041, .041, y)
  }
  for (const offset of [-1.44,1.44]) link(deck, m.iron, [14.26,3.72,-42+offset], [14.26,4.52,-42+offset], .034)
  box(deck, m.iron, [14.26,3.68,-42], [.08,.86,3.88])
  const liftLabel = sign(deck, [14.305, 3.68, -42], 'SERVICE LIFT', 3.7)
  liftLabel.rotation.y = 1.57

  // Repeating structural bays above the water. Leave the playable decks clear.
  for (const x of [16.1, 34.35]) for (const z of [-15.9, -31.17, -51.9]) {
    const col = cylinder(deck, m.stone, [x, 4.1, z], 1.04, 0.82, 29, 15)
    tile(col.geometry, 2.5, 10)
    for (const y of [-1.77, 1.2, 8, 8.36, 10.6, 15.2]) cylinder(deck, m.iron, [x, y, z], 1.07, 1.07, 0.24)
    if (x < 20) arch(group(deck, 25.2, 0, z), m.cut, 8.58, 8.47, 8.23, 1, 1.4, 0, 11)
  }
  shell(deck, m)
  pipework(deck, m)
  spillways(deck, m)
  pierLights(deck, m)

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
    for (let j = 0; j < 36; j++) {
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
