import { ramp } from '../game/math.ts'
import { actions, backstabRelease } from '../game/moves.ts'
import { curve, pose, pulse, type Pose } from './motion.ts'

const { contact, duration } = actions.backstab

// Cock the axe outside the helmet, drive the edge in, lean on it, then wrench it loose.
const coil = pose(.797, -.31,-.58,.08, .22,.53,-.06, -.25,.25,-.69, .57,.44,.17, .09,.31,-1.35)
const raised = pose(.886, -.08,-.63,.15, -.06,.54,-.15, -.28,.42,-.76, .48,.67,.016, .12,.86,.31)
const strike = pose(.79, -.45,.32,-.07, .35,-.29,.09, -.61,.17,-.31, .078,.115,-.64, 0,1.53,-.46)
const sunk = pose(.735, -.61,.42,-.13, .48,-.36,.11, -.68,.18,-.16, .031,.13,-.603, 0,1.55,-.51)
const brace = pose(.69, -.68,.53,-.108, .57,-.41,.09, -.58,.33,-.53, -.01,.14,-.742, 0,1.56,-.68)
const yank = pose(.871, .127,-.436,.12, -.35,.415,-.14, -.22,.44,-.82, .492,.236,-.01, .12,.907,-1.46)
const follow = pose(.806, -.153,-.64,.057, .046,.56,-.084, -.31,.18,-.64, .578,.032,.311, -.44,.49,-1.79)

export function backstabSwing(t:number, start:Pose, idle:Pose) {
  return curve(t,[0,start],[.117,coil],[.228,raised],
    [.294,{...raised,torso:[-.24,-.18,.05],right:[.32,.56,-.46],grip:[.06,1.36,.08]}],
    [contact,strike],[contact+.085,sunk],[backstabRelease-.066,brace],[backstabRelease,sunk],
    [backstabRelease+.116,yank],[1.002,follow],[duration,idle])
}

// The guard pitches forward against the axe. Keep the polearm out to the right
// as the free hand flies open and the knees start to give.
const shock = pose(.944, .108,-.11,-.087, .34,.28,-.195, -.68,.37,-.19, .54,.205,-.27, -1.39,.77,0)
const buckle = pose(.826, -.368,.105,.14, -.186,-.18,.11, -.545,.14,-.65, .508,.077,-.48, -1.53,.687,0)
const wrench = pose(.838, -.136,.164,.21, .29,-.12,.18, -.67,.25,-.471, .48,.12,-.465, -1.55,.68,0)

export function backstabReaction(t:number, start:Pose) {
  return curve(t,[contact,start],[contact+.059,shock],[backstabRelease-.066,buckle],[backstabRelease,wrench])
}

export function backstabStep(t:number, side:number, advance:number) {
  const lead = side < 0
  const plant = lead ? ramp(.02,.205,t) : ramp(.16,.314,t)
  const reset = lead ? ramp(.88,1.12,t) : ramp(1.08,duration,t)
  const weight = plant*(1-reset)
  return {
    z: side*.136 + advance*(1-plant) + side*(lead?.19:.142)*weight,
    lift: .64*Math.sin(Math.PI*plant)+.36*Math.sin(Math.PI*reset),
    width: .057*weight, turn: -.09*weight, keep: 1-plant,
  }
}

export const backstabLean = (t:number) => pulse(.23,.38,backstabRelease-.057,backstabRelease+.11,t)
  - .67*pulse(backstabRelease,backstabRelease+.14,.94,duration,t)
