import { MeshBasicMaterial, type Group } from 'three'
import { block, rail } from './construction.ts'
import { arch } from './masonry.ts'
import type { Materials } from './materials.ts'
import { box, cylinder, group, hoop, link, plate } from './model.ts'

// [x, z, yaw, bay width] at each retaining wall. Water travels along local +Z.
export const outlets = [
  [25, -57.16, 0, 20], [45, -57.16, 0, 20],
  [56.02, -41.6, -Math.PI / 2, 20.74], [56.02, -23.53, -Math.PI / 2, 15.27],
  [15.21, -23.53, Math.PI / 2, 15.27],
] as const
export const outletWidth = 8.4
export const sillHeight = -1.05 // relative to the pump deck

// Match the pointed profile of the stone arch so the vertical bars meet it.
function profile(r: number, sill: number, base: number, rise: number) {
  const crown = (x: number) => {
    const u = Math.sqrt(1 - Math.abs(x / r))
    return base + rise * u * (1.32 - .32 * u)
  }
  const outline = [[-r, sill], [r, sill]]
  for (let i = 16; i >= -16; i--) {
    const x = i * r / 16
    outline.push([x, crown(x)])
  }
  return { crown, outline }
}

function sluice(wall: Group, m: Materials) {
  const r = outletWidth / 2, rise = 3.66, base = 2.58
  const { crown, outline } = profile(r, sillHeight, base, rise)
  // The retaining wall stays solid behind the recess even under the water.
  plate(wall, m.black, outline, .16, 0).position.z = .13
  arch(wall, m.stone, r, base, rise, .69, .96, .41, 10)
  arch(wall, m.brass, r, base, rise, .095, .14, .85, 8)
  for (const side of [-1, 1]) {
    const post = group(wall, side * (r + .38), 0, .43)
    block(post, m.stone, [0, -1.55, 0], [.78, 8.26, .94])
    for (const y of [base - .2, sillHeight - .12, -3.7]) {
      box(post, m.cut, [0, y, 0], [1.13, .37, 1.24])
      box(post, m.bronze, [0, y - .23, 0], [1, .1, 1.14])
    }
  }
  block(wall, m.cut, [0, sillHeight - .24, .47], [2 * r, .48, 1])
  for (let i = -10; i <= 10; i++) {
    const x = i * r / 11, top = crown(x)
    cylinder(wall, m.steel, [x, (top + sillHeight) / 2, .45], .083, .083, top - sillHeight, 6)
    if (i % 2 === 0) box(wall, m.brass, [x, .29, .607], [.08, .08, .06])
  }
  for (const y of [.29, base]) box(wall, m.brass, [0, y, .5], [2 * r, .16, .16])
}

// Old inspection balconies below the clerestory. Their braces anchor the
// machinery to the perimeter, well above the playable decks.
function balcony(wall: Group, m: Materials, span: number) {
  block(wall, m.cut, [0, 7.25, .72], [span, .39, 1.64])
  box(wall, m.iron, [0, 7, 1.33], [span, .17, .22])
  rail(wall, m, [-span / 2, 7.44, 1.41], [span / 2, 7.44, 1.41])
  for (const side of [-1, 1]) {
    for (const x of [5.36, span / 2 - .42]) {
      link(wall, m.iron, [side * x, 5.21, 0], [side * x, 7, 1.38], .12, .12, 6)
    }
  }
}

export function spillways(deck: Group, m: Materials) {
  const glass = new MeshBasicMaterial({ color: 0xd1e8dc })
  for (const [x, z, yaw, width] of outlets) {
    const wall = group(deck, x, 0, z)
    wall.rotation.y = yaw
    sluice(wall, m)
    balcony(wall, m, width)
  }
  // Keep the end windows inside the two vaults. The sills over the stairs
  // are high enough to preserve the entire entrance arch.
  for (const z of [-57.16, -2.98]) {
    for (const x of [25.22, 45.14]) {
      const wall = group(deck, x, 8.56, z)
      if (z > -3) wall.rotation.y = Math.PI
      for (const offset of [-3.02, 0, 3.02]) {
        const window = group(wall, offset)
        const h = offset ? 3.34 : 5.16
        // Distant clerestory tracery reads in silhouette. Use a single stone
        // surround per window instead of modelling each bevel and voussoir.
        plate(window, m.cut, profile(1.26, -.23, h, 2.1).outline, .36, 0)
        plate(window, glass, profile(1, 0, h, 1.86).outline, .05, 0).position.z = .21
        box(window, m.cut, [0, -.12, .14], [2.84, .32, .49])
        box(window, m.iron, [0, h / 2, .26], [.1, h, .12])
        for (let j = 1; j <= 4; j++) box(window, m.iron, [0, j * h / 4, .26], [2, .062, .12])
        hoop(window, m.iron, [0, h + .61, .26], .55, .072, 14)
      }
      if (z > -3) continue
      for (const side of [-1, 1]) {
        const pier = group(wall, side * 6.67, 0, .17)
        block(pier, m.stone, [0, -3.8, 0], [1.14, 18.64, .49])
        for (const h of [-6.21, -.46, 3.34]) box(pier, m.cut, [0, h, 0], [1.45, .27, .75])
      }
    }
  }
}
