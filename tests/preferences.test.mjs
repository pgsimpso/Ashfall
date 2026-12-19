import assert from 'node:assert/strict'
import test from 'node:test'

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
