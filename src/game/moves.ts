// All distances in metres, times in seconds. Animation and simulation share contact times.
export const actions = {
  light:  { cost: 16, contact: 0.12, duration: 0.355, reach: 2.20, step: 0.72, damage: 29, poise: 12 },
  return: { cost: 17, contact: 0.138, duration: 0.396, reach: 2.28, step: 0.54, damage: 34, poise: 16 },
  cleave: { cost: 21, contact: 0.225, duration: 0.53, reach: 2.42, step: 0.70, damage: 45, poise: 28 },
  heavy:  { cost: 32, contact: 0.325, duration: 0.69, reach: 2.52, step: 1.00, damage: 68, poise: 46 },
  burst:  { cost: 0, contact: 0.235, duration: 0.62, reach: 7.5, step: 0, damage: 54, poise: 100 },
  heal:   { cost: 0, contact: 0.545, duration: 0.89, reach: 0, step: 0, damage: 0, poise: 0 },
  roll:   { cost: 21, contact: 0, duration: 0.4, reach: 0, step: 2.86, damage: 0, poise: 0 },
  hurt:   { cost: 0, contact: 0, duration: 0.327, reach: 0, step: 0, damage: 0, poise: 0 },
}
export type Action = keyof typeof actions
export type Command = Exclude<Action, 'hurt' | 'return' | 'cleave'>
export const comboWindow = 0.39

export const attacks = {
  slam:   { contact: 0.96, duration: 2.16, reach: 3.45, arc: 0.52, step: 1.14, damage: 31 },
  sweep:  { contact: 0.735, duration: 1.64, reach: 3.22, arc: 1.95, step: 0.55, damage: 24 },
  return: { contact: 0.635, duration: 1.78, reach: 3.15, arc: 1.70, step: 0.65, damage: 25 },
  leap:   { contact: 1.18, duration: 2.48, reach: 2.78, arc: 1.25, step: 5.2, damage: 36 },
  nova:   { contact: 1.46, duration: 2.85, reach: 2.25, arc: Math.PI, step: 0, damage: 32 },
  rage:   { contact: 1.92, duration: 3.06, reach: 2.25, arc: Math.PI, step: 0, damage: 30 },
  jab:    { contact: 0.56, duration: 1.18, reach: 2.46, arc: 0.68, step: 0.84, damage: 20 },
  harpoon: { contact: 1.06, duration: 2.31, reach: 2.77, arc: 0.355, step: 4.15, damage: 29 },
  hook:   { contact: 1.125, duration: 2.04, reach: 3.23, arc: 1.66, step: 1.38, damage: 26 },
  pounce: { contact: 0.87, duration: 1.66, reach: 2.10, arc: 0.64, step: 3.82, damage: 20 },
  maul:   { contact: 0.52, duration: 1.21, reach: 2.20, arc: 0.82, step: 0.68, damage: 13 },
  tail:   { contact: 0.76, duration: 1.48, reach: 2.78, arc: 2.40, step: 0.24, damage: 18 },
  lash:   { contact: 1.32, duration: 2.48, reach: 4.97, arc: 0.38, step: 1.12, damage: 34 },
  reap:   { contact: 1.04, duration: 2.03, reach: 4.13, arc: 2.04, step: 0.47, damage: 26 },
  knell:  { contact: 1.59, duration: 3.13, reach: 2.25, arc: Math.PI, step: 0, damage: 29 },
}
export type Attack = keyof typeof attacks
export const isRing = (attack: Attack) => attack === 'rage' || attack === 'nova' || attack === 'knell'
export const isSweep = (attack: Attack) => attack === 'sweep' || attack === 'return' || attack === 'reap' || attack === 'tail' || attack === 'hook'
export const knellDelay = 1.07
export const rollStart = 0.017
export const rollEnd = 0.278
export const staggerDuration = 1.64
export const hall = { width: 1.58, height: 1.78, length: 1.54 }
export const arena = { x: 7.84, z: 11.75 }
export const maxFlasks = 3
export const maxFocus = 2
export const flaskHealth = 45
export const tick = 1 / 120
