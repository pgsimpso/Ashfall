import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { controls } from '../src/game/controls.ts'
import { Duel, still } from '../src/game/duel.ts'
import { tick } from '../src/game/moves.ts'
import { Parish, newCase } from '../src/game/parish.ts'
import {
  ALL_ITEMS,
  DEFAULT_EQUIPPED,
  ITEMS,
  ITEM_SVG_ICONS,
  RESERVE_ITEMS,
  STAT_EXPLANATIONS,
  compareGrade,
  compareStat,
  equippedWeight,
  loadTier,
} from '../src/ui/lore.ts'
import { createDarkSoulsMenu } from '../src/ui/menu.ts'

globalThis.matchMedia ??= () => ({ matches: false })
const storage = new Map()
if (!globalThis.localStorage) {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      get length() { return storage.size },
      key: i => [...storage.keys()][i] ?? null,
      getItem: k => storage.get(k) ?? null,
      setItem: (k, v) => storage.set(k, v),
      removeItem: k => storage.delete(k),
    },
  })
}

const { createSound } = await import('../src/audio/mix.ts')

function makeClassList() {
  const set = new Set()
  return {
    add: (...c) => c.forEach(x => set.add(x)),
    remove: (...c) => c.forEach(x => set.delete(x)),
    toggle: (name, force) => (force === undefined ? (set.has(name) ? (set.delete(name), false) : (set.add(name), true)) : (force ? set.add(name) : set.delete(name), !!force)),
    contains: name => set.has(name),
    values: () => [...set],
  }
}

function makeFakeRoot() {
  const listeners = new Map()
  const parentClassList = makeClassList()
  let html = ''
  const root = {
    parentElement: { classList: parentClassList },
    get innerHTML() { return html },
    set innerHTML(v) { html = v },
    contains: () => false,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, [])
      listeners.get(type).push(fn)
    },
    emit(type, evt) {
      for (const fn of listeners.get(type) ?? []) fn(evt)
    },
    querySelector: () => null,
    querySelectorAll: () => [],
  }
  return { root, parentClassList }
}

test('item data schema provides >=5 richly structured items across weapons, armor, consumables, and keys with scaling and multi-paragraph lore', () => {
  const fresh = new Parish(newCase())
  const unlocked = ALL_ITEMS.filter(it => it.unlocked(fresh, fresh.duel))
  assert.ok(unlocked.length >= 10, `expected at least 10 starting items, got ${unlocked.length}`)
  assert.ok(RESERVE_ITEMS.length >= 5, 'expected reserve swappable gear dataset')

  const categories = new Set(unlocked.map(it => it.category))
  for (const required of ['arms', 'attire', 'consumables', 'keys']) {
    assert.ok(categories.has(required), `missing required item category: ${required}`)
  }

  const validGrades = new Set(['S', 'A', 'B', 'C', 'D', 'E', '-'])
  for (const item of ALL_ITEMS) {
    assert.ok(item.id && item.name, `missing id/name on ${item.id}`)
    assert.ok(item.icon && (item.icon.kind === 'atlas' || item.icon.kind === 'svg'), `invalid icon on ${item.id}`)
    if (item.icon.kind === 'svg') {
      assert.ok(ITEM_SVG_ICONS[item.icon.id]?.includes('<svg'), `missing SVG art for ${item.id}`)
    }
    assert.ok(item.shortDescription.length >= 16 && item.shortDescription.length <= 160, `shortDescription length out of bounds on ${item.id}`)
    assert.ok(item.loreText.includes('\n\n'), `loreText must be multi-paragraph on ${item.id}`)
    assert.equal(item.loreText, item.lore.join('\n\n'), `loreText must match lore paragraphs on ${item.id}`)
    for (const axis of ['str', 'dex', 'int', 'fth']) {
      assert.ok(validGrades.has(item.scaling[axis]), `invalid scaling grade ${item.scaling[axis]} on ${item.id}.${axis}`)
    }
    assert.ok(item.stats(fresh, fresh.duel).length >= 3, `insufficient stat rows on ${item.id}`)
  }
})

test('stat comparison helpers and real-time Blue/Red/White comparison deltas work for weapons, catalysts, and armor', () => {
  assert.equal(compareStat(100, 150), 'up')
  assert.equal(compareStat(100, 80), 'down')
  assert.equal(compareStat(100, 100), 'same')
  assert.equal(compareStat(10, 6, true), 'up')
  assert.equal(compareStat(10, 14, true), 'down')
  assert.equal(compareGrade('B', 'S'), 'up')
  assert.equal(compareGrade('A', 'C'), 'down')
  assert.equal(compareGrade('-', '-'), 'same')

  assert.equal(loadTier(17.5), 'Fast')
  assert.equal(loadTier(34.2), 'Mid')
  assert.equal(loadTier(42.9), 'Heavy')

  const { root } = makeFakeRoot()
  globalThis.document = { activeElement: null, fullscreenEnabled: false, getElementById: () => null }
  const duel = new Duel()
  const menu = createDarkSoulsMenu(root, '', () => {}, () => {}, () => 1, () => 1, () => true)

  // Open Inventory -> select Cathedral Breaching Maul while Halligan Axe is equipped
  menu.openTab('inventory', undefined, duel)
  menu.state.selectedId = 'sledge'
  menu.render(duel)

  // Must show real-time comparison banner and Blue/Red/White deltas
  assert.ok(root.innerHTML.includes('COMPARING VS'))
  assert.ok(root.innerHTML.includes('Ember-Forged Halligan Axe'))
  // Physical Atk 118 -> 158 (Blue = up)
  assert.ok(root.innerHTML.includes('data-delta="up"'))
  assert.ok(root.innerHTML.includes('ds-val-up">118 <i class="ds-arr">→</i> 158</b>'))
  // Fire Atk 42 -> 0 (Red = down)
  assert.ok(root.innerHTML.includes('ds-val-down">42 <i class="ds-arr">→</i> 0</b>'))
  // Stamina Cost 16 -> 24 (Red = down, heavier stamina cost)
  assert.ok(root.innerHTML.includes('ds-val-down">16 <i class="ds-arr">→</i> 24</b>'))
  // Scaling STR B -> S (Blue = up) and DEX D -> E (Red = down)
  assert.ok(root.innerHTML.includes('ds-grade ds-val-up"><em class="ds-gr-prev">B→</em>S</b>'))
  assert.ok(root.innerHTML.includes('ds-grade ds-val-down"><em class="ds-gr-prev">D→</em>E</b>'))

  // Select Charred Ash-Hook Pike: FTH '-' -> '-' stays White (same), Weight 8.5 -> 5.2 is Blue (lighter)
  menu.state.selectedId = 'pike_pole'
  menu.render(duel)
  assert.ok(root.innerHTML.includes('ds-val-up">8.5 <i class="ds-arr">→</i> 5.2</b>'))
  assert.ok(root.innerHTML.includes('ds-grade ds-val-same">-</b>'))

  // No automatic browser tooltips (title="...") on item grid cells
  assert.equal(root.innerHTML.includes('class="ds-cell" title='), false)
  assert.equal(/<button[^>]*data-ds-item=[^>]*title=/.test(root.innerHTML), false)
})

test('Compact / Hard-Swap view collapses stat panel, docks left, and enables mid-combat weapon & armor swapping', () => {
  const { root, parentClassList } = makeFakeRoot()
  globalThis.document = { activeElement: null, fullscreenEnabled: false, getElementById: () => null }
  const events = []
  const hooks = {
    onCursorMove: () => events.push('cursor'),
    onConfirm: () => events.push('confirm'),
    onCancel: () => events.push('cancel'),
    onTabSwitch: () => events.push('tab'),
  }
  const duel = new Duel()
  const menu = createDarkSoulsMenu(root, '', () => {}, () => {}, () => 1, () => 1, () => true, undefined, undefined, hooks)
  menu.render(duel)

  // Full view shows side panel
  assert.ok(root.innerHTML.includes('<aside class="ds-side"'))
  assert.equal(parentClassList.contains('ds-is-compact'), false)

  // Toggle Compact View (Tab / R3)
  menu.toggleCompact()
  assert.equal(menu.state.compactMode, true)
  assert.equal(parentClassList.contains('ds-is-compact'), true)
  assert.ok(root.innerHTML.includes('ds-shell ds-compact'))
  assert.equal(root.innerHTML.includes('<aside class="ds-side"'), false, 'side panel must collapse in compact view')

  // Enter R. HAND Hard-Swap Picker via Confirm -> move to Cathedral Breaching Maul -> Confirm swap
  menu.confirm()
  assert.equal(menu.state.pickerSlot, 'rhand')
  menu.move('right') // pike_pole
  menu.move('right') // sledge
  assert.equal(menu.state.selectedId, 'sledge')
  assert.ok(root.innerHTML.includes('ds-compact-strip'))
  assert.ok(root.innerHTML.includes('PHYS 118→158'))
  assert.ok(root.innerHTML.includes('ds-val-up'))
  assert.ok(root.innerHTML.includes('ds-val-down'))

  menu.confirm()
  assert.equal(menu.state.pickerSlot, null)
  assert.equal(menu.state.equipped.rhand, 'sledge')
  assert.equal(equippedWeight(menu.state.equipped), '39.7')
  assert.ok(root.innerHTML.includes('LOAD 39.7 / 60.0'))

  // Hard-swap armor to Belfry Iron Plate -> Heavy tier; then swap pike + oilskin -> Fast tier
  menu.move('right') // lhand
  menu.move('right') // armor (sallet)
  assert.equal(menu.state.selectedId, 'sallet')
  menu.confirm()
  assert.equal(menu.state.pickerSlot, 'armor')
  menu.move('right') // coat_choir
  menu.move('right') // plate_bell
  menu.confirm()
  assert.equal(menu.state.equipped.armor, 'plate_bell')
  assert.equal(loadTier(parseFloat(equippedWeight(menu.state.equipped))), 'Heavy')

  // Expand back out of Compact Mode
  menu.toggleCompact()
  assert.equal(menu.state.compactMode, false)
  assert.equal(parentClassList.contains('ds-is-compact'), false)
  assert.ok(root.innerHTML.includes('<aside class="ds-side"'))

  // Audio hooks fired distinctly for tab, confirm, cursor
  assert.ok(events.includes('tab'))
  assert.ok(events.includes('confirm'))
  assert.ok(events.includes('cursor'))
})

test('Explanation Mode locks focus onto stat labels, cycles terse definitions in footer box, and cancels cleanly without closing menu', () => {
  const { root } = makeFakeRoot()
  globalThis.document = { activeElement: null, fullscreenEnabled: false, getElementById: () => null }
  const events = []
  const hooks = {
    onCursorMove: () => events.push('cursor'),
    onConfirm: () => events.push('confirm'),
    onCancel: () => events.push('cancel'),
    onTabSwitch: () => events.push('tab'),
  }
  const duel = new Duel()
  const menu = createDarkSoulsMenu(root, '', () => {}, () => {}, () => 1, () => 1, () => true, undefined, undefined, hooks)
  menu.render(duel)

  // No explanation box by default
  assert.equal(root.innerHTML.includes('ds-explain-box'), false)

  // Even if user was in Lore + Compact mode, entering Explanation Mode reveals stats and locks onto index 0
  menu.toggleCompact()
  menu.toggleLore()
  menu.toggleExplain()
  assert.equal(menu.state.explainMode, true)
  assert.equal(menu.state.showLore, false)
  assert.equal(menu.state.compactMode, false)
  assert.equal(menu.state.explainIndex, 0)
  assert.ok(root.innerHTML.includes('ds-explain-box'))
  assert.ok(root.innerHTML.includes(STAT_EXPLANATIONS.scaleStr.desc))

  // Step through stat labels with layout-accurate 2D directional navigation
  menu.move('right') // STR (0) -> DEX (1) on 4-col scaling row
  assert.equal(menu.state.explainIndex, 1)
  assert.ok(root.innerHTML.includes(STAT_EXPLANATIONS.scaleDex.desc))
  assert.equal(events.at(-1), 'cursor')

  menu.move('down') // DEX (row 0, col 1/4) -> Light/Return (row 1, col 0/2 = idx 4)
  assert.equal(menu.state.explainIndex, 4)
  assert.ok(root.innerHTML.includes(STAT_EXPLANATIONS.physAtk.desc))

  menu.move('down') // Light/Return (row 1, col 0/2 = idx 4) -> Backstab Crit (row 2, col 0/2 = idx 6)
  assert.equal(menu.state.explainIndex, 6)
  assert.ok(root.innerHTML.includes(STAT_EXPLANATIONS.crit.desc))

  menu.move('up') // Back up directly to Light/Return (idx 4)
  assert.equal(menu.state.explainIndex, 4)

  // Cancel exits Explanation Mode and returns true (keeps menu open)
  assert.equal(menu.cancel(), true)
  assert.equal(menu.state.explainMode, false)
  assert.equal(root.innerHTML.includes('ds-explain-box'), false)
  assert.equal(events.at(-1), 'cancel')

  // In 1-column Comparison view, vertical Down steps row-by-row without skipping Fire Atk
  menu.openTab('inventory', undefined, duel)
  menu.state.selectedId = 'sledge'
  menu.render(duel)
  menu.toggleExplain()
  assert.equal(menu.state.explainIndex, 0) // STR
  menu.move('down') // Physical Atk (idx 4)
  assert.equal(menu.state.explainIndex, 4)
  assert.ok(root.innerHTML.includes(STAT_EXPLANATIONS.physAtk.desc))
  menu.move('down') // Fire Atk (idx 5 — must NOT skip!)
  assert.equal(menu.state.explainIndex, 5)
  assert.ok(root.innerHTML.includes(STAT_EXPLANATIONS.fireAtk.desc))
  menu.move('down') // Backstab Crit (idx 6)
  assert.equal(menu.state.explainIndex, 6)
  assert.equal(menu.cancel(), true)

  // Multi-ledger Status tab: Down steps row-by-row in ledger 0, Right jumps across to ledger 1
  menu.openTab('status', undefined, duel)
  menu.toggleExplain()
  assert.equal(menu.state.explainIndex, 0) // Order (ledger 0, row 0)
  menu.move('down') // Current Zone (ledger 0, row 1)
  assert.equal(menu.state.explainIndex, 1)
  assert.ok(root.innerHTML.includes(STAT_EXPLANATIONS.area.desc))
  menu.move('right') // Jumps across to Stamina in ledger 1 (row 1)
  assert.ok(root.innerHTML.includes(STAT_EXPLANATIONS.sp.desc))
  assert.equal(menu.cancel(), true)

  // Top-level cancel returns false (signals caller to close menu) and still triggers onCancel
  assert.equal(menu.cancel(), false)
  assert.equal(events.at(-1), 'cancel')
})

test('nested navigation handles Inventory sub-categories, empty Remnants register, Lore toggle, and live consumables', () => {
  const { root } = makeFakeRoot()
  globalThis.document = { activeElement: null, fullscreenEnabled: false, getElementById: () => null }
  const dispatched = []
  const events = []
  const hooks = {
    onCursorMove: () => events.push('cursor'),
    onConfirm: () => events.push('confirm'),
    onCancel: () => events.push('cancel'),
    onTabSwitch: () => events.push('tab'),
  }
  const fresh = new Parish(newCase())
  const duel = fresh.duel
  duel.hero.stamina = 40
  duel.hero.health = 65

  const menu = createDarkSoulsMenu(root, '', r => dispatched.push(r), () => {}, () => 1, () => 1, () => true, fresh, undefined, hooks)

  // Switch to Inventory via top-level category step
  menu.stepCategory(1)
  assert.equal(menu.state.tab, 'inventory')
  assert.equal(menu.state.invFilter, 'all')

  // Bumper sub-category cycling (Q/E / LB/RB) steps through Inventory filters
  menu.stepTab(1)
  assert.equal(menu.state.invFilter, 'arms')
  menu.stepTab(1)
  assert.equal(menu.state.invFilter, 'attire')
  menu.stepTab(1)
  assert.equal(menu.state.invFilter, 'consumables')

  // Use Bitter Ash-Salt Phial in live combat: restores +30 stamina and decrements count
  menu.state.selectedId = 'oil_vial'
  menu.render(duel)
  // First confirm equips oil_vial into Quick slot; second confirm consumes 1 phial live!
  menu.confirm()
  assert.equal(menu.state.equipped.quick, 'oil_vial')
  menu.confirm()
  assert.equal(duel.hero.stamina, 70)
  assert.equal(menu.state.consumableCounts.oil_vial, 2)

  // Toggle Lore View (F / L / X) on Rusted Narthex Passkey
  menu.stepTab(1)
  assert.equal(menu.state.invFilter, 'keys')
  assert.equal(menu.state.selectedId, 'parish_key')
  menu.toggleLore()
  assert.equal(menu.state.showLore, true)
  assert.ok(root.innerHTML.includes('sexton'))

  // Step into Remnants (empty on fresh save): renders empty register cleanly without stale weapon bleed
  menu.stepTab(1)
  assert.equal(menu.state.invFilter, 'remnants')
  assert.ok(root.innerHTML.includes('Empty Register'))
  assert.ok(root.innerHTML.includes('NO ITEM SELECTED'))
  const beforeEq = { ...menu.state.equipped }
  menu.confirm() // must be safe no-op on empty category
  assert.deepEqual(menu.state.equipped, beforeEq)

  // Step to System sub-tabs and verify Q/E cycles Session -> Display -> Bindings
  menu.openTab('system', 'session', duel)
  menu.state.focusZone = 'grid'
  menu.stepTab(1)
  assert.equal(menu.state.sysSub, 'display')
  menu.stepTab(1)
  assert.equal(menu.state.sysSub, 'controls')

  // Activating Explanation Mode on Bindings auto-switches to Session so telemetry rows are inspectable
  menu.toggleExplain()
  assert.equal(menu.state.explainMode, true)
  assert.equal(menu.state.sysSub, 'session')
  assert.ok(root.innerHTML.includes('ds-explain-box'))
})

test('live world simulation ticks unpaused while menu is open and hit flash updates via tickLive', () => {
  const { root } = makeFakeRoot()
  const hpEl = { textContent: '' }
  const tensionEl = { textContent: '' }
  const shellClasses = makeClassList()
  root.querySelector = sel => (sel === '.ds-shell' ? { classList: shellClasses } : null)
  root.querySelectorAll = sel => {
    if (sel === '[data-live="hp"]') return [hpEl]
    if (sel === '[data-live="tension"]') return [tensionEl]
    return []
  }
  globalThis.document = { activeElement: null, fullscreenEnabled: false, getElementById: () => null }

  const duel = new Duel()
  const menu = createDarkSoulsMenu(root, '', () => {}, () => {}, () => 1, () => 1, () => true)
  menu.render(duel)

  const startElapsed = duel.elapsed
  let tookDamage = false
  for (let i = 0; i < 6 / tick && !duel.result; i++) {
    duel.step(still)
    if (duel.events.some(e => e.kind === 'damage')) {
      tookDamage = true
      menu.tickLive(duel)
      break
    }
    duel.events.length = 0
  }
  assert.ok(duel.elapsed > startElapsed + 0.5, 'live duel must continue ticking while menu is open')
  assert.equal(tookDamage, true, 'enemy must still strike player while menu is open')
  assert.ok(duel.hero.health < 100)
  assert.equal(hpEl.textContent, `${Math.ceil(duel.hero.health)} / 100`)
  assert.equal(shellClasses.contains('ds-hit'), true)
  assert.equal(tensionEl.textContent, 'STRUCK IN PACK · WORLD LIVE')
})

test('controls() routes all keyboard and gamepad inputs for .ds-live menu without leaking combat commands', () => {
  globalThis.HTMLButtonElement = class {}
  const panel = {
    open: true,
    classList: { contains: c => c === 'ds-live' },
    querySelectorAll: () => [],
  }
  const pad = { id: 'Xbox', mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }
  globalThis.window = new EventTarget()
  globalThis.document = { querySelector: () => panel, hasFocus: () => true, activeElement: null }
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => [pad] } })
  const requests = []
  const input = controls(new EventTarget(), r => requests.push(r))

  const key = (code, extra = {}) =>
    window.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { code, ...extra }))

  for (const [code, extra] of [
    ['Tab', {}],
    ['KeyH', {}],
    ['KeyF', {}],
    ['KeyL', {}],
    ['KeyQ', {}],
    ['KeyE', {}],
    ['BracketLeft', {}],
    ['BracketRight', {}],
    ['ArrowUp', {}],
    ['ArrowDown', {}],
    ['ArrowLeft', {}],
    ['ArrowRight', {}],
    ['Enter', { key: 'Enter' }],
    ['Enter', { key: 'Enter', repeat: true }], // repeat must be ignored
    ['Escape', {}],
    ['KeyJ', {}], // combat attack must NOT leak
    ['KeyK', {}], // combat heavy must NOT leak
  ]) {
    key(code, extra)
  }

  assert.deepEqual(requests, [
    'compact',
    'explain',
    'lore',
    'lore',
    'tabPrev',
    'tabNext',
    'catPrev',
    'catNext',
    'menuUp',
    'menuDown',
    'menuLeft',
    'menuRight',
    'menuConfirm',
    'menuCancel',
  ])

  // Gamepad buttons in .ds-live: D-pad (12-15), LB/RB (4/5), LT/RT (6/7), X (2), Select (8), R3 (11), A (0), B (1), Start (9)
  requests.length = 0
  for (const idx of [12, 13, 14, 15, 4, 5, 6, 7, 2, 8, 11, 0, 1, 9]) {
    pad.buttons[idx].pressed = true
    input.poll(false)
    pad.buttons[idx].pressed = false
    input.poll(false)
  }
  assert.deepEqual(requests, [
    'menuUp',
    'menuDown',
    'menuLeft',
    'menuRight',
    'tabPrev',
    'tabNext',
    'catPrev',
    'catNext',
    'lore',
    'explain',
    'compact',
    'menuConfirm',
    'menuCancel',
    'pause',
  ])
})

test('procedural Web Audio menu SFX synthesizes distinct heavy cues for cursor, confirm, cancel, and tab while honoring mute', () => {
  const win = new EventTarget()
  const doc = Object.assign(new EventTarget(), { hidden: false })
  const prefs = { muted: false, reduced: false, low: false }
  let ctx = null

  class MockParam {
    value = 0
    calls = []
    constructor(v = 0) { this.value = v }
    setValueAtTime(v, t) { this.value = v; this.calls.push(['set', v, t]); return this }
    linearRampToValueAtTime(v, t) { this.value = v; this.calls.push(['lin', v, t]); return this }
    exponentialRampToValueAtTime(v, t) { this.value = v; this.calls.push(['exp', v, t]); return this }
    setTargetAtTime(v, t, k) { this.value = v; this.calls.push(['target', v, t, k]); return this }
    cancelScheduledValues() { return this }
    cancelAndHoldAtTime() { return this }
  }
  class MockNode {
    connect(d) { return d }
  }
  class MockAudioContext extends EventTarget {
    sampleRate = 48000
    currentTime = 0
    state = 'running'
    destination = new MockNode()
    oscillators = []
    bufferSources = []
    constructor() { super(); ctx = this }
    createGain() { return Object.assign(new MockNode(), { gain: new MockParam(1) }) }
    createConvolver() { return Object.assign(new MockNode(), { buffer: null }) }
    createDynamicsCompressor() {
      return Object.assign(new MockNode(), {
        threshold: new MockParam(), knee: new MockParam(), ratio: new MockParam(),
        attack: new MockParam(), release: new MockParam(),
      })
    }
    createBiquadFilter() { return Object.assign(new MockNode(), { type: 'lowpass', frequency: new MockParam() }) }
    createStereoPanner() { return Object.assign(new MockNode(), { pan: new MockParam() }) }
    createPeriodicWave() { return {} }
    createBuffer(ch, len, sr) {
      const data = Array.from({ length: ch }, () => new Float32Array(len))
      return { getChannelData: i => data[i] }
    }
    createBufferSource() {
      const n = Object.assign(new MockNode(), { buffer: null, loop: false, playbackRate: new MockParam(1), start() {} })
      this.bufferSources.push(n)
      return n
    }
    createOscillator() {
      const n = Object.assign(new MockNode(), {
        frequency: new MockParam(440), setPeriodicWave() {}, start() {}, stop() {},
      })
      this.oscillators.push(n)
      return n
    }
    decodeAudioData() { return Promise.resolve(null) }
    resume() { this.state = 'running'; return Promise.resolve() }
    suspend() { this.state = 'suspended'; return Promise.resolve() }
  }

  const audio = createSound(() => Promise.resolve(null), {
    AudioContext: MockAudioContext,
    window: win,
    document: doc,
    preferences: prefs,
  })
  audio.sync(false)

  const signatures = {}
  for (const kind of ['cursor', 'confirm', 'cancel', 'tab']) {
    const o0 = ctx.oscillators.length
    const b0 = ctx.bufferSources.length
    audio.menu(kind)
    const freqs = ctx.oscillators.slice(o0).map(o => o.frequency.calls[0][1])
    const noises = ctx.bufferSources.length - b0
    assert.ok(freqs.length > 0 && noises > 0, `menu SFX "${kind}" must synthesize layered tone + noise`)
    signatures[kind] = `${freqs.join(',')}|n=${noises}`
  }

  // Every cue must have a distinct sonic signature
  assert.equal(new Set(Object.values(signatures)).size, 4, `expected 4 distinct SFX signatures: ${JSON.stringify(signatures)}`)

  // Muting suppresses all menu SFX
  prefs.muted = true
  const oMuted = ctx.oscillators.length
  const bMuted = ctx.bufferSources.length
  audio.menu('confirm')
  assert.equal(ctx.oscillators.length, oMuted)
  assert.equal(ctx.bufferSources.length, bMuted)

  audio.dispose()
})

test('pointer hover comparison, click delegation, scoped SVG IDs, and onClose transient reset work cleanly', () => {
  const { root, parentClassList } = makeFakeRoot()
  globalThis.document = { activeElement: null, fullscreenEnabled: false, getElementById: () => null }
  const events = []
  const hooks = {
    onCursorMove: () => events.push('cursor'),
    onConfirm: () => events.push('confirm'),
    onCancel: () => events.push('cancel'),
    onTabSwitch: () => events.push('tab'),
  }
  const duel = new Duel()
  const menu = createDarkSoulsMenu(root, '', () => {}, () => {}, () => 1, () => 1, () => true, undefined, undefined, hooks)

  // Hovering an equippable item in Inventory updates comparison preview immediately without click
  menu.openTab('inventory', undefined, duel)
  const hoverTarget = { closest: () => ({ dataset: { dsItem: 'pike_pole' } }) }
  root.emit('mouseover', { target: hoverTarget })
  assert.equal(menu.state.selectedId, 'pike_pole')
  assert.equal(events.at(-1), 'cursor')
  assert.ok(root.innerHTML.includes('COMPARING VS'))

  // Blender-photographed 3D armory atlas icon renders in both grid and side panel with zero duplicate DOM IDs
  const pikeAtlasMatches = [...root.innerHTML.matchAll(/class="ds-ico ds-ar[^"]*" style="--ic-x:0%;--ic-y:0%"/g)]
  assert.ok(pikeAtlasMatches.length >= 2, `expected armory atlas icon for pike_pole in grid and side panel, got ${pikeAtlasMatches.length}`)
  const allIds = [...root.innerHTML.matchAll(/\bid="([^"]+)"/g)].map(m => m[1])
  assert.equal(new Set(allIds).size, allIds.length, `duplicate DOM IDs found: ${allIds.join(', ')}`)

  // Clicking a selected equippable item in Inventory equips it immediately
  const clickTarget = { closest: () => ({ dataset: { dsItem: 'pike_pole' } }) }
  root.emit('click', { target: clickTarget })
  assert.equal(menu.state.equipped.rhand, 'pike_pole')
  assert.equal(events.at(-1), 'confirm')

  // Clicking an explainable stat row in Explanation Mode moves focus & updates footer box
  menu.toggleExplain()
  const exClick = { closest: () => ({ dataset: { dsExplainIdx: '2' } }) }
  root.emit('click', { target: exClick })
  assert.equal(menu.state.explainIndex, 2)
  assert.equal(events.at(-1), 'cursor')

  // onClose clears transient modes (explainMode, pickerSlot, parent compact class) while keeping equipped gear
  menu.toggleCompact()
  assert.equal(parentClassList.contains('ds-is-compact'), true)
  menu.onClose()
  assert.equal(menu.state.explainMode, false)
  assert.equal(menu.state.pickerSlot, null)
  assert.equal(parentClassList.contains('ds-is-compact'), false)
  assert.equal(menu.state.equipped.rhand, 'pike_pole')
})

test('full 17-item inventory renders without truncation, partial bottom row accepts Down, and zero duplicate DOM IDs appear across all tabs', () => {
  const { root } = makeFakeRoot()
  globalThis.document = { activeElement: null, fullscreenEnabled: false, getElementById: () => null }
  const rich = new Parish({ ...newCase(2), clues: 7, sluice: true, fiend: true, bell: true })
  const menu = createDarkSoulsMenu(root, '', () => {}, () => {}, () => 1, () => 1, () => true, rich)

  // All 17 items unlocked -> Inventory 'all' must render all 17 items (20 cells, 4 uniform rows of 5)
  menu.openTab('inventory', undefined, rich.duel)
  assert.ok(root.innerHTML.includes('data-ds-item="oil_vial"'), 'item 16 (oil_vial) must not be truncated')
  assert.ok(root.innerHTML.includes('data-ds-item="parish_key"'), 'item 17 (parish_key) must not be truncated')

  // Partial bottom row (row 3 has indices 15, 16): pressing Down from row 2 col 3 (index 13) clamps to item 16
  menu.state.selectedId = ALL_ITEMS[13].id
  menu.render(rich.duel)
  menu.move('down')
  assert.equal(menu.state.selectedId, 'parish_key')

  // Check System tabs emit zero duplicate #p / #rs IDs that would collide with hud.ts modal dialog
  for (const sysSub of ['session', 'display', 'controls']) {
    menu.openTab('system', sysSub, rich.duel)
    assert.equal(root.innerHTML.includes('id="p"'), false, `System.${sysSub} must not emit duplicate id="p"`)
    assert.equal(root.innerHTML.includes('id="rs"'), false, `System.${sysSub} must not emit duplicate id="rs"`)
  }
})

test('quick-slot comparison deltas, synced side LIVE VITALS, scroll preservation, focus-zone sync, and non-item tab guards work cleanly', () => {
  const mainMock = { scrollTop: 0 }
  const { root } = makeFakeRoot()
  root.querySelector = sel => (sel === '.ds-main' ? mainMock : null)
  globalThis.document = {
    activeElement: null,
    fullscreenEnabled: false,
    body: { classList: makeClassList() },
    getElementById: () => null,
  }
  const events = []
  const hooks = {
    onCursorMove: () => events.push('cursor'),
    onConfirm: () => events.push('confirm'),
    onCancel: () => events.push('cancel'),
    onTabSwitch: () => events.push('tab'),
  }
  const duel = new Duel()
  const menu = createDarkSoulsMenu(root, '', () => {}, () => {}, () => 1, () => 1, () => true, undefined, undefined, hooks)

  // Quick-slot comparison (oil_vial vs flask) renders HP/SP/Carried deltas in full & compact modes
  menu.openTab('inventory', undefined, duel)
  menu.state.selectedId = 'oil_vial'
  menu.render(duel)
  assert.ok(root.innerHTML.includes('HP Restored'))
  assert.ok(root.innerHTML.includes('Stamina Surge'))
  menu.toggleCompact()
  assert.ok(root.innerHTML.includes('HP 45→0'))
  assert.ok(root.innerHTML.includes('SP 0→30'))
  menu.toggleCompact()

  // Equipping sledge updates side-panel LIVE VITALS (Backstab 180, matching Status pane)
  menu.state.selectedId = 'sledge'
  menu.render(duel)
  menu.confirm()
  assert.equal(menu.state.equipped.rhand, 'sledge')
  assert.ok(root.innerHTML.includes('<span>Backstab</span><b class="ds-amber">180</b>'))

  // Scroll position in .ds-main is preserved across same-view hover re-renders and resets on tab switch
  mainMock.scrollTop = 145
  menu.state.focusZone = 'subtabs'
  const hoverTarget = { closest: () => ({ dataset: { dsItem: 'pike_pole' } }) }
  root.emit('mouseover', { target: hoverTarget })
  assert.equal(mainMock.scrollTop, 145, 'hover re-render must preserve .ds-main scrollTop')
  assert.equal(menu.state.focusZone, 'grid', 'hovering inventory grid must sync focusZone to grid')

  // Touch mode (body.m) suppresses synthesized mouseover auto-selection
  document.body.classList.add('m')
  const hoverTouch = { closest: () => ({ dataset: { dsItem: 'thurible' } }) }
  root.emit('mouseover', { target: hoverTouch })
  assert.equal(menu.state.selectedId, 'pike_pole', 'touch mode must ignore synthesized mouseover')
  document.body.classList.remove('m')

  // Pressing toggleCompact or toggleLore on Status/System does not silently mutate hidden state
  menu.openTab('status', undefined, duel)
  assert.equal(mainMock.scrollTop, 145) // querySelector returned same mock, prevMainScroll reset to 0 on tab switch
  menu.toggleCompact()
  assert.equal(menu.state.compactMode, false)
  assert.equal(events.at(-1), 'cancel')
  menu.toggleLore()
  assert.equal(menu.state.showLore, false)
  assert.equal(events.at(-1), 'cancel')

  // Clicking non-explain tab/subtab while in Explanation Mode exits Explanation Mode cleanly
  menu.openTab('system', 'session', duel)
  menu.toggleExplain()
  assert.equal(menu.state.explainMode, true)
  const clickBindings = { closest: () => ({ dataset: { dsSys: 'controls' } }) }
  root.emit('click', { target: clickBindings })
  assert.equal(menu.state.sysSub, 'controls')
  assert.equal(menu.state.explainMode, false, 'clicking Bindings while explaining must exit Explanation Mode')
})

test('async AudioContext.resume() delivers first menu SFX upon unlock and reuses shared UI reverb gain node', async () => {
  const win = new EventTarget()
  const doc = Object.assign(new EventTarget(), { hidden: false })
  const prefs = { muted: false, reduced: false, low: false }
  let ctx = null
  let resolveResume = null

  class MockParam {
    value = 0
    constructor(v = 0) { this.value = v }
    setValueAtTime(v) { this.value = v; return this }
    linearRampToValueAtTime(v) { this.value = v; return this }
    exponentialRampToValueAtTime(v) { this.value = v; return this }
    setTargetAtTime(v) { this.value = v; return this }
    cancelScheduledValues() { return this }
    cancelAndHoldAtTime() { return this }
  }
  class MockNode {
    connect(d) { return d }
  }
  class AsyncAudioContext extends EventTarget {
    sampleRate = 48000
    currentTime = 0
    state = 'suspended'
    destination = new MockNode()
    gains = []
    oscillators = []
    bufferSources = []
    constructor() { super(); ctx = this }
    createGain() {
      const n = Object.assign(new MockNode(), { gain: new MockParam(1) })
      this.gains.push(n)
      return n
    }
    createConvolver() { return Object.assign(new MockNode(), { buffer: null }) }
    createDynamicsCompressor() {
      return Object.assign(new MockNode(), {
        threshold: new MockParam(), knee: new MockParam(), ratio: new MockParam(),
        attack: new MockParam(), release: new MockParam(),
      })
    }
    createBiquadFilter() { return Object.assign(new MockNode(), { type: 'lowpass', frequency: new MockParam(), Q: new MockParam(1) }) }
    createStereoPanner() { return Object.assign(new MockNode(), { pan: new MockParam() }) }
    createPeriodicWave() { return {} }
    createBuffer(ch, len) {
      const data = Array.from({ length: ch }, () => new Float32Array(len))
      return { getChannelData: i => data[i] }
    }
    createBufferSource() {
      const n = Object.assign(new MockNode(), { buffer: null, loop: false, playbackRate: new MockParam(1), start() {} })
      this.bufferSources.push(n)
      return n
    }
    createOscillator() {
      const n = Object.assign(new MockNode(), { frequency: new MockParam(440), setPeriodicWave() {}, start() {}, stop() {} })
      this.oscillators.push(n)
      return n
    }
    decodeAudioData() { return Promise.resolve(null) }
    resume() {
      return new Promise(r => {
        resolveResume = () => {
          this.state = 'running'
          r()
        }
      })
    }
    suspend() { this.state = 'suspended'; return Promise.resolve() }
  }

  const audio = createSound(() => Promise.resolve(null), {
    AudioContext: AsyncAudioContext,
    window: win,
    document: doc,
    preferences: prefs,
  })
  audio.sync(false)

  // Fire menu('confirm') while AudioContext is still asynchronously resuming
  audio.menu('confirm')
  assert.equal(ctx.oscillators.length, 0)
  resolveResume()
  await Promise.resolve()
  await Promise.resolve()
  assert.ok(ctx.oscillators.length >= 3, 'pending menu SFX must fire once async resume() resolves')

  // Repeated cursor cues reuse one shared reverb gain node (2 gains per cursor tick = 2 voices, not 4)
  const g0 = ctx.gains.length
  audio.menu('cursor')
  const delta1 = ctx.gains.length - g0
  const g1 = ctx.gains.length
  audio.menu('cursor')
  const delta2 = ctx.gains.length - g1
  assert.equal(delta1, 2)
  assert.equal(delta2, 2)
  audio.dispose()
})

test('FromSoft full-screen veil syncs body.ds-menu-compact cleanly across compact toggle, non-compact tabs, and onClose, with semantic slot labels', () => {
  const { root, parentClassList } = makeFakeRoot()
  const bodyClasses = makeClassList()
  globalThis.document = {
    activeElement: null,
    fullscreenEnabled: false,
    body: { classList: bodyClasses },
    getElementById: () => null,
  }
  const duel = new Duel()
  const menu = createDarkSoulsMenu(root, '', () => {}, () => {}, () => 1, () => 1, () => true)
  menu.render(duel)

  // Full menu renders clean semantic slot names, Equip Load gauge, and omits boxy CSS corner-bracket/SaaS dot scaffolding
  assert.ok(root.innerHTML.includes('Halligan Axe'))
  assert.ok(root.innerHTML.includes('Parish Lantern'))
  assert.ok(root.innerHTML.includes('Crimson Flask'))
  assert.ok(root.innerHTML.includes('Bureau Crest'))
  assert.ok(root.innerHTML.includes('ds-load-panel'))
  assert.ok(root.innerHTML.includes('MID ROLL'))
  assert.ok(root.innerHTML.includes('data-mb="start"'))
  assert.ok(root.innerHTML.includes('data-mb="roll"'))
  assert.equal(root.innerHTML.includes('ds-corner'), false)
  assert.equal(root.innerHTML.includes('ds-live-dot'), false)
  assert.equal(bodyClasses.contains('ds-menu-compact'), false)

  // Entering Simple/Compact view sets both parent ds-is-compact and body ds-menu-compact, omitting redundant mini vitals
  menu.toggleCompact()
  assert.equal(parentClassList.contains('ds-is-compact'), true)
  assert.equal(bodyClasses.contains('ds-menu-compact'), true)
  assert.equal(root.innerHTML.includes('ds-live-stat'), false, 'compact view should not duplicate HUD vitals')
  assert.equal(root.innerHTML.includes('ds-load-panel'), false, 'compact view keeps panel lean')

  // Stepping to Status (non-compact tab) clears ds-menu-compact while preserving compactMode preference
  menu.openTab('status', undefined, duel)
  assert.equal(parentClassList.contains('ds-is-compact'), false)
  assert.equal(bodyClasses.contains('ds-menu-compact'), false)
  assert.ok(root.innerHTML.includes('ds-live-stat'))

  // System -> Display & Physics does not falsely highlight Close Menu with .primary
  menu.openTab('system', 'display', duel)
  assert.equal(root.innerHTML.includes('ds-sys-btn primary" data-a="pause"'), false)

  // Stepping back to Inventory restores compact body class so HUD returns immediately
  menu.openTab('inventory', undefined, duel)
  assert.equal(parentClassList.contains('ds-is-compact'), true)
  assert.equal(bodyClasses.contains('ds-menu-compact'), true)

  // Closing clears transient body & parent compact classes
  menu.onClose()
  assert.equal(parentClassList.contains('ds-is-compact'), false)
  assert.equal(bodyClasses.contains('ds-menu-compact'), false)
})

test('all 17 items use unique Blender-photographed 3D atlas cells and Bloodborne cold-pewter typography with zero Cinzel', () => {
  assert.equal(ALL_ITEMS.length, 17)
  const seen = new Set()
  for (const item of ALL_ITEMS) {
    assert.equal(item.icon.kind, 'atlas', `${item.id} should use photographed atlas icon, not 2D SVG`)
    const maxCell = item.icon.atlas === 'ar' ? 8 : 3
    assert.ok(item.icon.cell >= 0 && item.icon.cell <= maxCell, `out-of-range cell ${item.icon.cell} on ${item.id}`)
    const key = `${item.icon.atlas}:${item.icon.cell}`
    assert.equal(seen.has(key), false, `duplicate atlas cell ${key} on ${item.id}`)
    seen.add(key)
  }

  // Verify 3x3 armory atlas CSS percentages map cleanly across all 9 cells in Inventory
  const { root } = makeFakeRoot()
  globalThis.document = { activeElement: null, fullscreenEnabled: false, getElementById: () => null }
  const rich = new Parish({ ...newCase(2), clues: 7, sluice: true, fiend: true, bell: true })
  const menu = createDarkSoulsMenu(root, '', () => {}, () => {}, () => 1, () => 1, () => true, rich)
  menu.openTab('inventory', undefined, rich.duel)
  assert.ok(root.innerHTML.includes('class="ds-ico ds-ar " style="--ic-x:50%;--ic-y:50%"'), 'center armory cell (plate_bell) must map to 50% 50%')
  assert.ok(root.innerHTML.includes('class="ds-ico ds-ar " style="--ic-x:100%;--ic-y:100%"'), 'bottom-right armory cell (remnant_bell) must map to 100% 100%')
  assert.ok(root.innerHTML.includes('class="ds-side-sub"'), 'side inspection header must display italic item subtitle')

  // All photographed WebP atlases and condensed WOFF webfonts exist on disk
  for (const asset of [
    'src/assets/equipment.webp',
    'src/assets/relics.webp',
    'src/assets/armory.webp',
    'src/assets/ashfall-display.woff',
    'src/assets/ashfall-serif.woff',
    'src/assets/ashfall-serif-italic.woff',
  ]) {
    assert.ok(fs.existsSync(asset), `missing asset ${asset}`)
    assert.ok(fs.statSync(asset).size > 10000, `asset ${asset} unexpectedly small`)
  }

  // Materials loader excludes armory.webp from 3D texture loading; Cinzel is eliminated from UI CSS & HUD credits
  const matSrc = fs.readFileSync('src/art/materials.ts', 'utf8')
  assert.ok(matSrc.includes('!../assets/armory.webp'), 'materials.ts must exclude armory.webp from world textures')
  const cssSrc = fs.readFileSync('src/styles.css', 'utf8')
  assert.equal(/cinzel/i.test(cssSrc), false, 'styles.css must not reference Cinzel')
  assert.equal(cssSrc.includes('mix-blend-mode:screen'), false, 'RGBA Blender photos must use normal alpha, not screen blend')
  assert.ok(cssSrc.includes('.ds-slot .ds-slot-art .ds-ico{width:100%;height:100%}'), 'slot icons must scale cleanly inside .ds-slot-art across normal, compact, narrow & touch breakpoints')
  assert.ok(cssSrc.includes('#panel.d :is(#r,.D,.N){position:relative;z-index:2}'), 'death screen stats & buttons must stack above fixed #panel.d h2 vignette')
  assert.ok(cssSrc.includes('#h .t.e .S{'), 'empty quick-slot dimming must override #h .S ID specificity')
  assert.ok(cssSrc.includes('#h .t.e b{'), 'empty quick-slot count tint must override #h .t b ID specificity')
  assert.ok(cssSrc.includes('#panel:not(.ds-live) .C div{'), 'non-live result modals must override warm-gold .C stats')
  const hudSrc = fs.readFileSync('src/ui/hud.ts', 'utf8')
  assert.equal(/cinzel/i.test(hudSrc), false, 'hud.ts credits must not reference Cinzel')

  // Lore view must not duplicate subtitle below .ds-side-sub, and swap mark uses native Ashfall Display glyph ↔
  menu.openTab('equipment', undefined, rich.duel)
  assert.equal(root.innerHTML.includes('⇄'), false, 'must not emit missing U+21C4 fallback glyph')
  assert.ok(root.innerHTML.includes('class="ds-swap-mark" aria-hidden="true">↔</i>'), 'swap indicator must use native ↔ glyph')
  menu.toggleLore()
  const subCount = root.innerHTML.split(ALL_ITEMS[0].subtitle).length - 1
  assert.equal(subCount, 1, `expected item subtitle once in Lore view, got ${subCount}`)
})
