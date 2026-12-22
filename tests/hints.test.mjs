import assert from 'node:assert/strict'
import test from 'node:test'
import { controls } from '../src/game/controls.ts'
import { Duel } from '../src/game/duel.ts'
import { Parish, newCase } from '../src/game/parish.ts'
import { hints } from '../src/ui/hints.ts'
import { createDarkSoulsMenu } from '../src/ui/menu.ts'

function classList() {
  const set = new Set()
  return {
    toggle(name, force) {
      if (force === undefined) return set.has(name) ? (set.delete(name), false) : (set.add(name), true)
      if (force) set.add(name)
      else set.delete(name)
      return !!force
    },
    contains: name => set.has(name),
    values: () => [...set],
  }
}

function makeKbd(binding, extraDataset = {}) {
  return { dataset: { b: binding, ...extraDataset }, textContent: '' }
}

function makeDom({ hudButtons = [], menuRoot = null } = {}) {
  let queryCalls = 0
  let idCalls = 0
  const body = { classList: classList(), dataset: {} }
  const doc = {
    body,
    activeElement: null,
    fullscreenEnabled: false,
    hasFocus: () => true,
    getElementById(id) {
      idCalls++
      if (id === 'pn') return menuRoot?.pn ?? null
      return null
    },
    querySelectorAll(sel) {
      queryCalls++
      if (sel === '[data-b]') return [...hudButtons, ...(menuRoot?.buttons ?? [])]
      return []
    },
    get counts() { return { queryCalls, idCalls } },
  }
  return doc
}

function makeMenuRoot() {
  let pn = null
  let buttons = []
  let html = ''
  return {
    get pn() { return pn },
    get buttons() { return buttons },
    get innerHTML() { return html },
    set innerHTML(value) {
      html = value
      pn = value.includes('id=pn') || value.includes('id="pn"') ? { textContent: '' } : null
      buttons = [...value.matchAll(/<kbd\b([^>]*)>/g)]
        .map(([, attrs]) => {
          const b = attrs.match(/\bdata-b=(?:"([^"]+)"|([^\s>]+))/)
          if (!b) return null
          const extra = /\bdata-u\b/.test(attrs) ? { u: '' } : {}
          return makeKbd(b[1] ?? b[2], extra)
        })
        .filter(Boolean)
    },
    contains: () => false,
    addEventListener: () => {},
    querySelector(sel) {
      if (sel === '#pn') return pn
      return null
    },
    querySelectorAll(sel) {
      if (sel === '[data-b]') return buttons
      return []
    },
  }
}

test('switching to a controller does not throw when #pn is not mounted in the DOM', () => {
  const start = makeKbd('start')
  const interact = makeKbd('start', { u: '' })
  const roll = makeKbd('roll')
  const heal = makeKbd('heal')
  const burst = makeKbd('burst')
  const light = makeKbd('light')
  const heavy = makeKbd('heavy')
  const lock = makeKbd('lock')
  const alt = makeKbd('alt')
  const doc = makeDom({ hudButtons: [start, interact, roll, heal, burst, light, heavy, lock, alt] })
  globalThis.document = doc

  const device = hints()
  device('keyboard')
  assert.equal(doc.body.classList.contains('P'), false)
  assert.equal(doc.body.classList.contains('m'), false)
  assert.equal(doc.body.dataset.i, 'keyboard')
  assert.equal(start.textContent, 'Enter')
  assert.equal(interact.textContent, 'E')
  assert.equal(alt.textContent, '')

  // Repeated calls for the same device must stay a fast per-frame no-op.
  const beforeRepeat = doc.counts
  for (let i = 0; i < 60; i++) device('keyboard')
  assert.deepEqual(doc.counts, beforeRepeat)

  // Controller activation with #pn absent must not crash the animation loop.
  device('xbox')
  assert.equal(doc.body.classList.contains('P'), true)
  assert.equal(doc.body.classList.contains('m'), false)
  assert.equal(doc.body.dataset.i, 'xbox')
  assert.equal(start.textContent, 'A')
  assert.equal(interact.textContent, 'A')
  assert.equal(roll.textContent, 'B')
  assert.equal(heal.textContent, 'X')
  assert.equal(burst.textContent, 'Y')
  assert.equal(light.textContent, 'RB')
  assert.equal(heavy.textContent, 'RT')
  assert.equal(lock.textContent, 'RS')
  assert.equal(alt.textContent, 'LB')

  device('playstation')
  assert.equal(doc.body.classList.contains('P'), true)
  assert.equal(doc.body.dataset.i, 'playstation')
  assert.equal(start.textContent, '×')
  assert.equal(roll.textContent, '○')
  assert.equal(heal.textContent, '□')
  assert.equal(burst.textContent, '△')
  assert.equal(alt.textContent, 'L1')

  device('nintendo')
  assert.equal(doc.body.classList.contains('P'), true)
  assert.equal(doc.body.dataset.i, 'nintendo')
  assert.equal(start.textContent, 'B')
  assert.equal(roll.textContent, 'A')
  assert.equal(alt.textContent, 'L')

  device('touch')
  assert.equal(doc.body.classList.contains('P'), false)
  assert.equal(doc.body.classList.contains('m'), true)
  assert.equal(doc.body.dataset.i, 'touch')
  assert.equal(interact.textContent, 'E')
  assert.equal(alt.textContent, '')
})

test('dynamic Bindings panel populates #pn and [data-b] on mount and updates live across device switches', () => {
  const hudLight = makeKbd('light')
  const root = makeMenuRoot()
  const doc = makeDom({ hudButtons: [hudLight], menuRoot: root })
  globalThis.document = doc

  const device = hints()

  // Syncing before the first device() call is a safe no-op.
  root.innerHTML = '<div id=pn></div><kbd data-b=light></kbd><kbd data-b=alt></kbd><kbd data-b=start data-u></kbd>'
  device.sync(root)
  assert.equal(root.pn.textContent, '')
  assert.equal(root.buttons[0].textContent, '')

  // Clear menu root so #pn is absent again when the user first picks up a controller.
  root.innerHTML = ''
  device('keyboard')
  device('xbox')
  assert.equal(hudLight.textContent, 'RB')

  // Opening System -> Bindings mounts #pn and [data-b] into #ds-root; onRender calls device.sync(root).
  const controlsMarkup = '<div id=pn></div><div class=R><kbd data-b=sprint></kbd><kbd data-b=light></kbd><kbd data-b=alt class=O></kbd><kbd data-b=pause></kbd><kbd data-b=start data-u></kbd></div>'
  const menu = createDarkSoulsMenu(root, controlsMarkup, () => {}, () => {}, () => 1, () => 1, () => true, undefined, () => device.sync(root))
  menu.openTab('system', 'controls')
  assert.equal(root.pn.textContent, 'Xbox')
  assert.deepEqual(root.buttons.map(b => b.textContent), ['LS', 'RB', 'LB', 'Menu', 'A'])

  // Switching controllers while Bindings is open updates both HUD and Bindings live.
  device('playstation')
  assert.equal(hudLight.textContent, 'R1')
  assert.equal(root.pn.textContent, 'PlayStation')
  assert.deepEqual(root.buttons.map(b => b.textContent), ['L3', 'R1', 'L1', 'Options', '×'])

  // Switching back to keyboard clears #pn and unmapped controller-only bindings.
  device('keyboard')
  assert.equal(hudLight.textContent, 'J')
  assert.equal(root.pn.textContent, '')
  assert.deepEqual(root.buttons.map(b => b.textContent), ['Shift', 'J', '', 'Esc', 'E'])

  // Switching away from Bindings removes #pn; subsequent controller changes remain crash-free.
  menu.openTab('equipment')
  assert.equal(root.pn, null)
  device('nintendo')
  assert.equal(hudLight.textContent, 'R')
  menu.openTab('system', 'controls')
  assert.equal(root.pn.textContent, 'Nintendo')
  assert.deepEqual(root.buttons.map(b => b.textContent), ['LS', 'R', 'L', '+', 'B'])
})

test('frame loop polling controls() into hints() survives gamepad activation, gameplay, and menu sync', () => {
  const hudStart = makeKbd('start')
  const root = makeMenuRoot()
  const panel = { open: false, querySelectorAll: () => [] }
  const doc = Object.assign(makeDom({ hudButtons: [hudStart], menuRoot: root }), {
    querySelector: sel => (sel === '#panel' ? panel : null),
  })
  globalThis.window = new EventTarget()
  globalThis.document = doc
  const pad = {
    id: 'Xbox Wireless Controller',
    mapping: 'standard',
    connected: true,
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
  }
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => [pad] } })

  const requests = []
  const input = controls(new EventTarget(), r => requests.push(r))
  const device = hints()
  const menu = createDarkSoulsMenu(
    root,
    '<div id=pn></div><kbd data-b=start></kbd><kbd data-b=roll></kbd>',
    r => requests.push(r),
    () => {},
    () => 1,
    () => 1,
    () => true,
    undefined,
    () => device.sync(root),
  )

  // Initial keyboard frames
  for (let i = 0; i < 5; i++) device(input.poll(false, true))
  assert.equal(doc.body.dataset.i, 'keyboard')
  assert.equal(hudStart.textContent, 'Enter')

  // First controller input: stick tilt + dodge
  pad.axes[0] = 0.85
  pad.buttons[1].pressed = true
  device(input.poll(false, true))
  assert.equal(doc.body.dataset.i, 'xbox')
  assert.equal(doc.body.classList.contains('P'), true)
  assert.equal(hudStart.textContent, 'A')
  assert.deepEqual(requests, ['move', 'roll'])

  // Open Bindings tab while controller is active and continue polling frames
  panel.open = true
  pad.buttons[1].pressed = false
  menu.openTab('system', 'controls')
  device(input.poll(false, true))
  assert.equal(root.pn.textContent, 'Xbox')
  assert.deepEqual(root.buttons.map(b => b.textContent), ['A', 'B'])
})

test('hud() death-screen Controls preserves back navigation through nested wipe/plus modals and syncs live dead stats', async () => {
  globalThis.matchMedia = () => ({ matches: false })
  globalThis.HTMLElement = class {}
  globalThis.window = Object.assign(new EventTarget(), {
    setTimeout: () => 1,
    clearTimeout: () => {},
  })
  const makeEl = (id = '') => {
    const attrs = new Map()
    const el = Object.assign(new EventTarget(), {
      id,
      hidden: false,
      open: false,
      scrollTop: 0,
      textContent: '',
      title: '',
      tabIndex: 0,
      innerHTML: '',
      dataset: {},
      style: { setProperty() {}, cssText: '' },
      classList: classList(),
      children: [],
      lastChild: { textContent: '' },
      firstChild: { innerHTML: '' },
      setAttribute: (k, v) => attrs.set(k, v),
      getAttribute: k => attrs.get(k) ?? null,
      querySelector: () => null,
      querySelectorAll: () => [],
      contains: () => false,
      focus() { document.activeElement = this },
      blur() {},
      remove() {},
      show() { this.open = true },
      showModal() { this.open = true },
      close() { this.open = false },
    })
    return el
  }

  const ids = new Map()
  for (const id of ['h', 'hd', 'rs', 'r', 'fl', 'cg', 'bh', 'n', 'd', 't', 's', 'u', 'f', 'sw', 'panel', 'p', 'credits', 'restart', 'wipe', 'cycle', 'loading']) {
    ids.set(id, makeEl(id))
  }
  const menuRoot = makeMenuRoot()
  const dsRoot = Object.assign(makeEl('ds-root'), {
    querySelector: sel => menuRoot.querySelector(sel),
    querySelectorAll: sel => menuRoot.querySelectorAll(sel),
  })
  Object.defineProperties(dsRoot, {
    pn: { get: () => menuRoot.pn },
    buttons: { get: () => menuRoot.buttons },
    innerHTML: { get: () => menuRoot.innerHTML, set: v => { menuRoot.innerHTML = v } },
  })
  ids.set('ds-root', dsRoot)

  const hudKbds = [makeKbd('start'), makeKbd('roll')]
  const selectorTargets = new Map([
    ['body>svg', makeEl('svg')],
    ['.l', makeEl()],
    ['.q', makeEl()],
    ['h1', makeEl()],
    ['.z', makeEl()],
    ['.z b', makeEl()],
    ['[data-a=mute]', makeEl()],
    ['[data-a=fullscreen]', makeEl()],
    ['[data-a=lock]', makeEl()],
    ['#panel .A', makeEl()],
    ['.w', makeEl()],
  ])
  const doc = Object.assign(new EventTarget(), {
    body: { classList: classList(), dataset: {} },
    head: { append() {} },
    activeElement: null,
    fullscreenEnabled: false,
    fullscreenElement: null,
    createElement: () => makeEl(),
    getElementById: id => (id === 'pn' ? dsRoot.pn : ids.get(id) ?? null),
    querySelector: sel => selectorTargets.get(sel) ?? null,
    querySelectorAll: sel => (sel === '[data-b]' ? [...hudKbds, ...dsRoot.buttons] : []),
  })
  globalThis.document = doc

  const { hud } = await import('../src/ui/hud.ts')
  const parish = new Parish({ ...newCase(), bell: true, sluice: true, doors: true, fiend: true })
  const deadDuel = new Duel()
  deadDuel.hero.health = 0
  deadDuel.result = 'lose'

  const ui = hud(() => {}, { right: 0, forward: 0, sprint: false }, parish)
  ui.device('keyboard')
  ui.device('xbox')
  assert.equal(doc.body.dataset.i, 'xbox')

  // Opening Controls from death screen populates #pn, [data-b], and real 0/100 HP (not stale 100/100).
  ui.finish(deadDuel)
  assert.equal(ui.screen, 'result')
  ui.page('help')
  assert.equal(ui.screen, 'help')
  assert.equal(ids.get('panel').classList.contains('ds-live'), true)
  assert.equal(dsRoot.pn?.textContent, 'Xbox')
  assert.ok(dsRoot.buttons.length > 0 && dsRoot.buttons.every(b => b.textContent.length > 0))
  assert.ok(dsRoot.innerHTML.includes('HP <b data-live="hp-mini">0/100</b>'))

  // Nested modal from death-screen Controls: result -> help -> plus -> back -> help -> back -> result (never soft-locks!)
  ui.page('plus')
  assert.equal(ui.screen, 'plus')
  assert.equal(ui.back(), true)
  assert.equal(ui.screen, 'help')
  assert.equal(ui.back(), true)
  assert.equal(ui.screen, 'result')
  assert.equal(ui.back(), false)

  // Same for result -> help -> wipe -> back -> help -> back -> result!
  ui.page('help')
  ui.page('wipe')
  assert.equal(ui.screen, 'wipe')
  assert.equal(ui.back(), true)
  assert.equal(ui.screen, 'help')
  assert.equal(ui.back(), true)
  assert.equal(ui.screen, 'result')

  // close() clears any stale back history (e.g. dying while wipe modal is open).
  ui.pause(true, 'pause', 1, deadDuel)
  assert.equal(doc.body.classList.contains('ds-menu-open'), true)
  ui.page('wipe')
  assert.equal(doc.body.classList.contains('ds-menu-open'), false)
  assert.equal(doc.body.classList.contains('ds-menu-compact'), false)
  ui.close()
  assert.equal(doc.body.classList.contains('ds-menu-open'), false)
  assert.equal(doc.body.classList.contains('ds-menu-compact'), false)
  assert.equal(ui.back(), false)
})

test('live menu [data-mb] prompts synchronize accurately across Xbox, PlayStation, and Nintendo controllers', () => {
  const menuKbds = ['start', 'roll', 'heal', 'lock', 'lb', 'rb', 'lt', 'rt', 'back'].map(mb => ({
    dataset: { mb },
    textContent: '',
  }))
  const body = { classList: classList(), dataset: {} }
  const doc = {
    body,
    activeElement: null,
    fullscreenEnabled: false,
    hasFocus: () => true,
    getElementById: () => null,
    querySelectorAll(sel) {
      if (sel === '[data-mb]') return menuKbds
      return []
    },
  }
  globalThis.document = doc
  const device = hints()

  device('xbox')
  assert.deepEqual(menuKbds.map(k => k.textContent), ['A', 'B', 'X', 'RS', 'LB', 'RB', 'LT', 'RT', 'View'])

  device('playstation')
  assert.deepEqual(menuKbds.map(k => k.textContent), ['×', '○', '□', 'R3', 'L1', 'R1', 'L2', 'R2', 'Pad'])

  device('nintendo')
  assert.deepEqual(menuKbds.map(k => k.textContent), ['B', 'A', 'Y', 'RS', 'L', 'R', 'ZL', 'ZR', '-'])
})
