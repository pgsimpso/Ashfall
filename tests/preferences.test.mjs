import assert from 'node:assert/strict'
import test from 'node:test'
import { still } from '../src/game/duel.ts'
import { Parish, newCase } from '../src/game/parish.ts'

globalThis.matchMedia = () => ({ matches: false })
const saved = new Map()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: { getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) },
})
const { duration, progress, record, loadCase, saveCase } = await import('../src/ui/preferences.ts')

test('case progress survives a reload and invalid saves cannot strand the investigator', () => {
  const clean = loadCase()
  saved.set('ashfall.case.1', '{corrupt')
  assert.deepEqual(loadCase(), clean)
  saved.set('ashfall.case.1', '{"rest":2,"doors":true,"clues":10}')
  assert.deepEqual(loadCase(), { ...clean, clues: 2 })
  const state = { ...clean, rest: 2, fiend: true, sluice: true, doors: true, elapsed: 193, deaths: 3, clues: 7 }
  saveCase(state)
  assert.deepEqual(loadCase(), state)
})

test('opening the sluice and reaching the narthex do not require a Fiend kill', () => {
  const game = new Parish(newCase(), saveCase)
  Object.assign(game.hero, { x: 18.6, z: -42 })
  assert.equal(game.prompt()?.use, 'gate')
  game.interact()
  const reopened = new Parish(loadCase(), saveCase)
  assert.equal(reopened.gates.sluice, true)
  assert.ok(reopened.alive('fiend'))
  Object.assign(reopened.hero, { x: 3, z: -4.5 })
  reopened.interact()
  const savedRest = new Parish(loadCase())
  assert.equal(savedRest.file.rest, 2)
  assert.equal(savedRest.gates.lift, 0)
  assert.ok(savedRest.alive('fiend'))
})

test('a Fiend kill saves once, stays dead after rest and reload, and never ends exploration', () => {
  const writes = []
  const game = new Parish(newCase(), file => {
    writes.push({ ...file })
    saveCase(file)
  })
  const world = game.duel
  const fiend = world.foes.find(f => f.id === 'fiend')
  Object.assign(fiend, { x: 24.4, z: -40.8, yaw: 2.9, health: 1 })
  Object.assign(game.hero, { x: fiend.x, z: fiend.z + 2 })
  game.acquire()
  game.command('light')
  for (let i = 0; i < 120; i++) game.step(still)
  assert.equal(writes.length, 1)
  assert.equal(writes[0].fiend, true)
  const fall = { x: fiend.x, z: fiend.z, yaw: fiend.yaw }
  assert.deepEqual(writes[0].fallen, { fiend: fall })
  assert.equal(writes[0].sluice, false)
  assert.equal(game.duel, world)
  assert.equal(world.result, null)
  assert.ok(!game.signals.includes('victory'))
  const restored = new Parish(loadCase())
  assert.equal(restored.alive('fiend'), false)
  const body = restored.duel.foes.find(f => f.id === 'fiend')
  const location = () => ({ x: body.x, z: body.z, yaw: body.yaw })
  assert.deepEqual(location(), fall)
  Object.assign(restored.hero, { x: 22, z: -8.5 })
  restored.interact()
  assert.equal(restored.file.rest, 1)
  assert.equal(restored.alive('fiend'), false)
  assert.deepEqual(location(), fall)
})

test('the Bell Keeper alone suspends the world, and winning preserves living pursuers', () => {
  const game = new Parish({ ...newCase(), sluice: true, rest: 2 }, saveCase)
  const world = game.duel
  const guard = world.foes.find(f => f.id === 'west')
  Object.assign(guard, { x: -8, z: -5, health: 47 })
  Object.assign(game.hero, { x: 0, z: -6.9 })
  game.interact()
  Object.assign(game.hero, { z: -10.2 })
  game.step(still)
  assert.equal(game.enemy, 'bell')
  assert.equal(game.duel.locked, true)
  const keeper = game.duel.fiend
  Object.assign(keeper, { x: 1.55, z: -21, health: 1 })
  game.hero.x = keeper.x
  game.hero.z = game.duel.fiend.z + 2
  game.command('light')
  for (let i = 0; i < 120; i++) game.step(still)
  assert.equal(game.duel.result, 'win')
  assert.equal(game.signals.filter(s => s === 'victory').length, 1)
  game.leaveBattle()
  assert.equal(game.duel, world)
  assert.equal(world.locked, false)
  assert.equal(guard.health, 47)
  assert.equal(guard.x, -8)
  const restored = new Parish(loadCase())
  assert.equal(restored.alive('bell'), false)
  assert.deepEqual(restored.file.fallen.bell, { x: keeper.x, z: keeper.z, yaw: keeper.yaw })
  assert.equal(restored.gates.veil, true)
  assert.equal(restored.alive('fiend'), true)
  assert.ok(restored.newGamePlus())
  assert.deepEqual(restored.file.fallen, {})
})

test('old or malformed locations never invent a body or undo a victory', () => {
  const good = { x: 24, z: -40, yaw: .27 }
  for (const fallen of [undefined, null, { fiend: { ...good, z: 900 }, bell: good },
    { fiend: { ...good, x: null }, bell: { x: 0, z: -22, yaw: '0' } }]) {
    saved.set('ashfall.case.1', JSON.stringify({ fiend: true, bell: true, sluice: true, fallen }))
    const file = loadCase()
    assert.ok(file.bell && file.fiend)
    assert.deepEqual(file.fallen, {})
  }
  saved.set('ashfall.case.1', JSON.stringify({ fallen: { fiend: good, bell: { x: 0, z: -18, yaw: 2 } } }))
  assert.deepEqual(loadCase(), newCase())
})

test('reclosing the veil leaves a fallen pursuer in the threshold', () => {
  const fiend = { x: 0, z: -8.33, yaw: 1 }
  saveCase({ ...newCase(), sluice: true, rest: 2, fiend: true, fallen: { fiend } })
  const game = new Parish(loadCase())
  assert.equal(game.gates.veil, false)
  assert.deepEqual(game.file.fallen.fiend, fiend)
  const body = game.duel.foes.find(f => f.id === 'fiend')
  assert.equal(body.z, fiend.z)
  assert.equal(body.health, 0)
})

test('only victories unlock the next vigil and improve that vigil’s best time', () => {
  assert.equal(progress.unlocked, 1)
  assert.equal(record(1, 22, false).best, 0)
  assert.equal(progress.unlocked, 1)
  assert.equal(record(1, 35, true).best, 35)
  assert.equal(progress.unlocked, 2)
  progress.selected = 2
  assert.equal(progress.selected, 2)
  assert.equal(record(2, 28, true).best, 28)
  assert.deepEqual(record(1, 19, true), { best: 19, improved: true })
  assert.equal(record(2, 5, false).best, 28)
  assert.equal(progress.unlocked, 3)
  assert.equal(duration(59.98), '1:00.0')
})

test('a browser that denies storage still has a working session', () => {
  Object.defineProperty(globalThis, 'localStorage', { get() { throw new Error('storage denied') } })
  assert.equal(progress.selected, 1)
  record(1, 15, true)
  progress.selected = 2
  assert.equal(progress.selected, 2)
  assert.equal(record(1, 20, true).best, 15)
})
