import assert from 'node:assert/strict'
import test from 'node:test'
import { controls } from '../src/game/controls.ts'
import { Parish, newCase } from '../src/game/parish.ts'
import { ITEMS } from '../src/ui/lore.ts'

globalThis.matchMedia = () => ({ matches: false })
const store = new Map()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    get length() { return store.size },
    key: i => [...store.keys()][i] ?? null,
    getItem: k => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
    removeItem: k => store.delete(k),
  },
})

const { clearProgress, cycleRetroScale, preferences, toggle } = await import('../src/ui/preferences.ts')

test('retro display and ragdoll preferences default cleanly, cycle, and survive clearProgress', () => {
  assert.equal(preferences.retroScale, '540p')
  assert.equal(preferences.dither, true)
  assert.equal(preferences.ragdolls, true)

  assert.equal(cycleRetroScale(1), '720p')
  assert.equal(cycleRetroScale(1), 'native')
  assert.equal(cycleRetroScale(1), '480p')
  assert.equal(cycleRetroScale(1), '540p')

  toggle('dither')
  toggle('ragdolls')
  assert.equal(preferences.dither, false)
  assert.equal(preferences.ragdolls, false)

  clearProgress()
  assert.equal(preferences.dither, false)
  assert.equal(preferences.ragdolls, false)
  assert.equal(preferences.retroScale, '540p')

  // Restore defaults
  toggle('dither')
  toggle('ragdolls')
})

test('Dark Souls lore catalog unlocks evidence relics and boss remnants dynamically with scaled stats', () => {
  const game = new Parish(newCase())
  const unlockedFresh = ITEMS.filter(i => i.unlocked(game, game.duel)).map(i => i.id)
  assert.deepEqual(unlockedFresh, ['axe', 'lantern', 'flask', 'badge', 'sallet'])

  // Every item has multi-paragraph lore and numerical stats
  for (const item of ITEMS) {
    assert.ok(item.lore.length >= 2, `item ${item.id} needs rich lore`)
    assert.ok(item.stats(game, game.duel).length >= 3, `item ${item.id} needs dense stat rows`)
  }

  // Collecting all 3 evidence relics + slaying both bosses unlocks the full pack & upgrades stat values
  const rich = new Parish({ ...newCase(2), clues: 7, sluice: true, fiend: true, bell: true })
  const unlockedRich = ITEMS.filter(i => i.unlocked(rich, rich.duel)).map(i => i.id)
  assert.equal(unlockedRich.length, ITEMS.length)

  const axe = ITEMS.find(i => i.id === 'axe')
  const backstabStat = axe.stats(rich, rich.duel).find(s => s.label === 'Backstab Crit')
  assert.equal(backstabStat.value, '240')

  const lantern = ITEMS.find(i => i.id === 'lantern')
  const beamStat = lantern.stats(rich, rich.duel).find(s => s.label === 'Primary Beam')
  assert.equal(beamStat.value, '73')
})

test('Dark Souls menu shortcuts (L lore toggle, Q/E tabs, gamepad X/LB/RB) work while blocking combat leakage', () => {
  globalThis.HTMLButtonElement = class {}
  const panel = { open: true, querySelectorAll: () => [] }
  const pad = { id: 'Xbox', mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }
  globalThis.window = new EventTarget()
  globalThis.document = { querySelector: () => panel, hasFocus: () => true }
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => [pad] } })
  const requests = []
  const input = controls(new EventTarget(), r => requests.push(r))

  const key = code => window.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { code }))
  key('KeyL')
  key('KeyQ')
  key('KeyE')
  // Combat swings must not leak while menu is open
  key('KeyJ')
  key('KeyK')
  key('Space')
  assert.deepEqual(requests, ['lore', 'tabPrev', 'tabNext'])

  // Gamepad X (2), LB (4), RB (5) toggle lore and tabs in menu
  for (const idx of [2, 4, 5]) {
    pad.buttons[idx].pressed = true
    input.poll(false)
    pad.buttons[idx].pressed = false
    input.poll(false)
  }
  assert.deepEqual(requests, ['lore', 'tabPrev', 'tabNext', 'lore', 'tabPrev', 'tabNext'])
})
