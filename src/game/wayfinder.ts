import { evidence, hoist } from './layout.ts'
import type { Parish } from './parish.ts'

// Point down the next walkable stretch, including the turns around the fire
// engine and the offset catwalks. A bearing straight to the boss hits a wall.
export function waypoint(game: Parish) {
  const { file, hero: { x, z }, gates } = game
  const mark = (label: string, x: number, z: number) => ({ label, x, z })
  if (game.enemy || game.riding || game.gesture) return null
  if (file.bell) {
    const nearby = evidence.find((point, i) => !(file.clues & (1 << i)) && point.y === game.height &&
      Math.hypot(x - point.x, z - point.z) < 8)
    return nearby ? mark('Evidence', nearby.x, nearby.z) : null
  }
  switch (game.area) {
    case 'street':
      if (x < -6.97 && z > 21) return mark('Floodline', -8, 20)
      if (x < -1 && z > 32.15) return mark('Floodline', 0, 34)
      if (file.doors) return Math.abs(x) > 3 ? mark('Steps', 0, 16) : mark('Parish', 0, 1)
      if (z > 21 || x < -1) return mark('Follow yellow hose', 0, 19)
      return mark('Spillway', 25, 19)
    case 'steps':
      if (file.doors && Math.abs(x) > 1.88) return mark('Parish', 0, 3.5)
      return file.doors ? mark('Parish', 0, -4) : mark('Spillway', 0, 19)
    case 'quay':
      return Math.abs(x - 25) > 1.65 ? mark('Spillway', 25, 18) : mark('Intake', 25, -8)
    case 'descent':
      return mark('Intake', 25, -8)
    case 'intake':
      return Math.abs(x - 25) > 1.32 ? mark('Chainwalk', 25, -11) : mark('Cistern', 25, -42)
    case 'foundry':
      if (!(file.clues & 2)) {
        if (x < 41.5) return mark('Forebay', 44, z < -16 ? -24 : -8)
        return mark('Evidence', evidence[1].x, evidence[1].z)
      }
      return Math.abs(z + 24) > 1.1 ? mark('Chainwalk', 44, -24) : mark('Chainwalk', 25, -24)
    case 'bridge':
      return mark('Cistern', 25, -42)
    case 'cistern':
      if (!file.fiend) return mark('Ash Fiend', 25, -44.4)
      if (!file.sluice) return mark('Brass wheel', 16.9, -40.7)
      if (Math.abs(z + 42) > 1.4) return mark('Lift', 20, -42)
      return mark('Lift', hoist.x, hoist.z)
    case 'lift':
      return gates.lift === 0 ? mark('Cloister', -20, -42) : null
    case 'gallery':
      return x > -16 && z < -39 ? mark('Cloister', -20, -42) : Math.abs(z + 4.5) > 1.1
        ? mark('Side entrance', -20, -4.5) : mark('Side entrance', 0, -4.5)
    case 'porch':
      if (Math.abs(x) > 2.2) return mark('Narthex', 0, -4.5)
      if (!file.doors && !gates.veil) return mark('Open shortcut', 0, -1.3)
      return gates.veil ? mark('Nave', 0, -17) : mark('Veil', 0, -7)
    case 'nave':
      return mark('Bell Keeper', 0, -23)
  }
}
