import { actions, backstabRelease } from '../game/moves.ts'
import { mix3, pulse, type Pose } from './motion.ts'

const { contact } = actions.backstab

// Lower the axe and the hound's hips on the same beat, then release the weight into the fall.
export const houndImpact = (t: number) => pulse(contact, contact + .085, backstabRelease, backstabRelease + .22, t)

export function houndBackstab(p: Pose, t: number): Pose {
  const weight = pulse(contact - .085, contact, backstabRelease, backstabRelease + .105, t)
  if (!weight) return p
  const sink = houndImpact(t)
  p.height -= .06 * weight
  p.torso[0] -= .22 * weight
  p.head[0] -= .12 * weight
  p.right = mix3(p.right, [.03, .44 - .095 * sink, -.722 - .054 * sink], weight)
  p.grip = mix3(p.grip, [0, 1.55, -1.16], weight)
  return p
}
