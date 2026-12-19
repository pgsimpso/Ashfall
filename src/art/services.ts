import type { Group } from 'three'
import type { Materials } from './materials.ts'
import { box, cylinder, link, sweep, tau } from './model.ts'

// All positions are relative to the -9 m pump deck. Keep the risers in the
// sump between platforms and the flanges above both the hero and chase camera.
export function pipework(deck: Group, m: Materials) {
  const pipe = m.iron.clone()
  pipe.color.set(0xaf7953)
  pipe.metalness = .48
  pipe.roughness = .54
  const flange = m.iron
  for (const [x, y] of [[16.81, 4.31], [35.97, 5.64], [51, 3.87]]) {
    for (let i = 0; i < 3; i++) {
      const px = x + i * 1.1, r = i === 1 ? .42 : .33
      const h = y + (i === 1 ? .12 : 0)
      const end = x < 20 ? -27.5 : -36
      sweep(deck, pipe, [
        [px, -6, -1.55, r], [px, h - 1.4, -1.55, r], [px, h - .39, -1.95, r],
        [px, h, -3, r], [px, h, -5, r], [px, h, end + 3.5, r], [px, h, end + 1.4, r],
        [px, h - .41, end + .36, r], [px, h - 1.44, end, r], [px, -6, end, r],
      ], 16, 108)
      for (let z = -5; z > end + 1.6; z -= 4) {
        for (const offset of [-.065,.065]) {
          cylinder(deck, flange, [px, h, z + offset], r + .078, r + .078, .101).rotation.x = Math.PI / 2
        }
        for (let j = 0; j < 8; j++) {
          const angle = tau * j / 8
          cylinder(deck, m.bronze, [px + (r + .042) * Math.cos(angle), h + (r + .042) * Math.sin(angle), z],
            .029,.029,.29,6).rotation.x = Math.PI / 2
        }
        if (i === 1 && z % 8 === -5) {
          box(deck, flange, [px, y - .53, z], [3.93, .19, .22])
          for (const side of [-1, 1]) {
            link(deck, flange, [px + side * 1.86, y - .53, z], [px + side * 1.86, 15.8, z], .053)
          }
        }
      }
      for (const z of [-1.55, end]) for (const high of [-1, 1.65]) {
        cylinder(deck, flange, [px, high, z], r + .078, r + .078, .18)
      }
    }
  }
}
