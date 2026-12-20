type N = number
const a = (cost: N, contact: N, duration: N, reach = 0, step = 0, damage = 0, poise = 0) => ({ cost, contact, duration, reach, step, damage, poise }),
  k = (contact: N, duration: N, damage: N, reach = 2.25, arc = Math.PI, step = 0) => ({ contact, duration, reach, arc, step, damage })
const light = a(16, .12, .355, 2.2, .72, 29, 12)
// The beam has a step of travel beyond lock acquisition for patrol movement during the wind-up.
export const lockRange = 12, burstSplashReach = 7.5
export const actions = {
  backstab: a(light.cost, .35, 1.24, light.reach, 0, 200),
  light, return: a(17, .138, .396, 2.28, .54, 34, 16),
  cleave: a(21, .225, .53, 2.42, .7, 45, 28), heavy: a(32, .325, .69, 2.52, 1, 68, 46),
  burst: a(0, .235, .62, lockRange + 1, 0, 54, 100), heal: a(0, .545, .89), roll: a(21, 0, .4, 0, 2.86), hurt: a(0, 0, .327),
}, attacks = {
  slam: k(.96, 2.16, 31, 3.45, .52, 1.14), sweep: k(.735, 1.64, 24, 3.22, 1.95, .55), return: k(.635, 1.78, 25, 3.15, 1.7, .65),
  leap: k(1.18, 2.48, 36, 2.78, 1.25, 5.2), nova: k(1.46, 2.85, 32), rage: k(1.92, 3.06, 30),
  jab: k(.56, 1.18, 20, 2.46, .68, .84), harpoon: k(1.06, 2.31, 29, 2.77, .355, 4.15), hook: k(1.125, 2.04, 26, 3.23, 1.66, 1.38),
  pounce: k(.87, 1.66, 20, 2.1, .64, 3.82), maul: k(.52, 1.21, 13, 2.2, .82, .68), tail: k(.76, 1.48, 18, 2.78, 2.4, .24),
  lash: k(1.32, 2.48, 34, 4.97, .38, 1.12), reap: k(1.04, 2.03, 26, 4.13, 2.04, .47), knell: k(1.59, 3.13, 29),
}
export type Action = keyof typeof actions
export type Command = Exclude<Action, 'hurt' | 'return' | 'cleave' | 'backstab'>
export const backstabRelease = .73, backstabDistance = 1.3
export type Attack = keyof typeof attacks
export const isRing = (x: Attack) => /^(rage|nova|knell)$/.test(x),
  isSweep = (x: Attack) => /^(sweep|return|reap|tail|hook)$/.test(x),
  comboWindow = .39, knellDelay = 1.07, rollStart = .017, rollEnd = .278, staggerDuration = 1.64,
  hall = { width: 1.58, height: 1.78, length: 1.54 }, arena = { x: 7.84, z: 11.75 }, maxFlasks = 3, maxFocus = 2, flaskHealth = 45, tick = 1 / 120
