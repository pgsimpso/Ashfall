import { actions, backstabRelease } from '../game/moves.ts'
import { curve, pose, pulse, type Pose } from './motion.ts'

const { contact } = actions.backstab

// Lift the drive to the Fiend's taller back without changing the wind-up or recovery.
export function fiendBackstab(p:Pose, t:number):Pose {
  const drive = pulse(.228,contact,backstabRelease,backstabRelease+.116,t)
  p.right[1] += .4*drive
  p.right[2] -= .18*drive
  return p
}

const shock = pose(1.38, .02,-.14,-.08, .32,.2,-.15, -.79,.09,-.3, .80,.13,-.29, -.12,.32,-1.86)
const buckle = pose(1.13, -.435,.16,.13, -.16,-.1,.15, -.66,.02,-.8, .67,-.11,-.62, -.14,.4,-1.86)
const wrench = pose(1.21, -.105,.11,.2, .23,-.08,.18, -.78,.11,-.47, .77,.02,-.48, -.15,.35,-1.79)

export function fiendBackstabReaction(t:number, start:Pose) {
  return curve(t,[contact,start],[contact+.059,shock],[backstabRelease-.066,buckle],[backstabRelease,wrench])
}
