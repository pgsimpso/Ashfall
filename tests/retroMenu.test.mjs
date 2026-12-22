import assert from 'node:assert/strict'
import test from 'node:test'
import { controls } from '../src/game/controls.ts'
import { flaskHealth } from '../src/game/moves.ts'
import { Parish, newCase } from '../src/game/parish.ts'
import { ITEMS, MAX_EQUIP_LOAD, equipWeight } from '../src/ui/lore.ts'
import { createDarkSoulsMenu } from '../src/ui/menu.ts'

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

  // Modal confirmation/ending dialogs (without .ds-live) must NOT fire pack shortcuts L/Q/E
  panel.classList = { contains: c => c !== 'ds-live' }
  requests.length = 0
  key('KeyL')
  key('KeyQ')
  key('KeyE')
  assert.deepEqual(requests, [])

  // Live pack menu (.ds-live) re-enables L/Q/E while blocking canvas clicks
  panel.classList = { contains: c => c === 'ds-live' }
  key('KeyL')
  assert.deepEqual(requests, ['lore'])
})

test('Dark Souls live item parameter rows expose liveKey for flasks and focus', () => {
  const game = new Parish(newCase())
  const flask = ITEMS.find(i => i.id === 'flask')
  const lantern = ITEMS.find(i => i.id === 'lantern')
  assert.ok(flask.stats(game, game.duel).some(s => s.liveKey === 'fl'))
  assert.ok(lantern.stats(game, game.duel).some(s => s.liveKey === 'fp'))
})

test('sallet Equip Weight row updates dynamically as Evidence relics are collected and matches menu totalWeight', () => {
  const sallet = ITEMS.find(i => i.id === 'sallet')
  const weightRow = (pa, d) => sallet.stats(pa, d).find(s => s.label === 'Equip Weight')?.value

  // Practice Duel (no Parish): base starting kit 8.5 + 3.2 + 1.0 + 0.4 + 21.1 = 34.2
  assert.equal(equipWeight(undefined, undefined), '34.2')
  assert.equal(weightRow(undefined, undefined), `34.2 / ${MAX_EQUIP_LOAD.toFixed(1)}`)

  const cases = [
    [0, '34.2'], // base kit
    [1, '35.8'], // + Split Brass Coupling (1.6)
    [2, '35.1'], // + Votive Stained Glass (0.9)
    [3, '36.7'], // + clues 0 & 1
    [5, '36.5'], // + clues 0 & 2 (0.7)
    [7, '37.4'], // all 3 evidence relics
  ]
  for (const [clues, expected] of cases) {
    const pa = new Parish({ ...newCase(), clues, fiend: clues === 7, bell: clues === 7 })
    assert.equal(equipWeight(pa, pa.duel), expected, `equipWeight mismatch for clues=${clues}`)
    assert.equal(weightRow(pa, pa.duel), `${expected} / ${MAX_EQUIP_LOAD.toFixed(1)}`, `sallet Equip Weight mismatch for clues=${clues}`)
  }

  // Verify createDarkSoulsMenu renders the exact same dynamic load across Equipment header, Status pane, and Sallet stats
  const paRich = new Parish({ ...newCase(), clues: 7, fiend: true, bell: true })
  const root = {
    innerHTML: '',
    contains: () => false,
    addEventListener: () => {},
    querySelector: () => null,
    querySelectorAll: () => [],
  }
  globalThis.document = { activeElement: null, fullscreenEnabled: false, getElementById: () => null }
  const menu = createDarkSoulsMenu(root, '', () => {}, () => {}, () => 1, () => 1, () => true, paRich)
  menu.state.selectedId = 'sallet'
  menu.render(paRich.duel)
  assert.ok(root.innerHTML.includes('LOAD 37.4 / 60.0'), 'Equipment header did not reflect dynamic load')
  assert.ok(root.innerHTML.includes('<span>Equip Weight</span><b>37.4 / 60.0</b>'), 'Sallet side-panel did not reflect dynamic load')
  menu.openTab('status')
  assert.ok(root.innerHTML.includes('37.4 / 60.0 (Mid)'), 'Status pane did not reflect dynamic load')
  assert.ok(root.innerHTML.includes(`<span>Crimson Flasks (+${flaskHealth})</span><b data-live="fl">4 / 4</b>`), 'Status flask live row should keep heal bonus outside data-live target')

  // Lantern focus stat formatting matches tickLive (2.0 / 2.0) even before duel attaches
  const lantern = ITEMS.find(i => i.id === 'lantern')
  const focusRow = lantern.stats(undefined, undefined).find(s => s.liveKey === 'fp')
  assert.equal(focusRow.value, '2.0 / 2.0')
})

test('Dark Souls menu focus restoration falls back cleanly when the previously focused button becomes disabled', () => {
  class FakeHTMLElement {
    constructor(dataset = {}, disabled = false) {
      this.dataset = dataset
      this.disabled = disabled
      this.focused = false
    }
    focus() {
      this.focused = true
      document.activeElement = this
    }
  }
  globalThis.HTMLElement = FakeHTMLElement
  const prevDrinkBtn = new FakeHTMLElement({ dsUse: 'heal' }, false)
  const disabledDrinkBtn = new FakeHTMLElement({ dsUse: 'heal' }, true)
  const fallbackSlot = new FakeHTMLElement({ dsItem: 'axe' }, false)
  const root = {
    innerHTML: '',
    contains: el => el === prevDrinkBtn,
    addEventListener: () => {},
    querySelector: sel => {
      if (sel === '[data-ds-use="heal"]') return disabledDrinkBtn
      if (sel.includes('[autofocus]:not(:disabled)')) return fallbackSlot
      return null
    },
    querySelectorAll: () => [],
  }
  globalThis.document = { activeElement: prevDrinkBtn, fullscreenEnabled: false, getElementById: () => null }
  const menu = createDarkSoulsMenu(root, '', () => {}, () => {}, () => 1, () => 1, () => true)
  menu.toggleLore()
  assert.equal(disabledDrinkBtn.focused, false)
  assert.equal(fallbackSlot.focused, true)
  assert.equal(document.activeElement, fallbackSlot)
})
