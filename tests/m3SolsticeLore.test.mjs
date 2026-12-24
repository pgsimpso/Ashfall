import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { Duel } from '../src/game/duel.ts'
import { RESERVE_ITEMS, findItem } from '../src/ui/lore.ts'
import { createDarkSoulsMenu } from '../src/ui/menu.ts'
import { atmosphere } from '../src/view/atmosphere.ts'

globalThis.matchMedia ??= () => ({ matches: false })
const store = new Map()
if (!globalThis.localStorage) {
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
}

const { clearProgress, preferences, toggle } = await import('../src/ui/preferences.ts')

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
  }
}

test('solsticeVigil preference defaults to false, toggles cleanly, persists, and survives clearProgress', () => {
  const initial = preferences.solsticeVigil
  assert.equal(initial, false)

  toggle('solsticeVigil')
  assert.equal(preferences.solsticeVigil, true)
  assert.equal(globalThis.localStorage.getItem('ashfall.solsticeVigil'), 'true')

  clearProgress()
  assert.equal(preferences.solsticeVigil, true)

  toggle('solsticeVigil')
  assert.equal(preferences.solsticeVigil, false)
  assert.equal(globalThis.localStorage.getItem('ashfall.solsticeVigil'), 'false')
})

test('System -> Display renders Solstice Vigil toggle and atmosphere.solstice(on) switches shader mode cleanly', () => {
  const root = {
    parentElement: { classList: classList() },
    innerHTML: '',
    contains: () => false,
    addEventListener: () => {},
    querySelector: () => null,
    querySelectorAll: () => [],
  }
  globalThis.document = { activeElement: null, fullscreenEnabled: false, body: { classList: classList() }, getElementById: () => null }
  const menu = createDarkSoulsMenu(root, '', () => {}, () => {}, () => 1, () => 1, () => true)

  menu.openTab('system', 'display', new Duel())
  assert.ok(root.innerHTML.includes('data-a="solsticeVigil"'))
  assert.ok(root.innerHTML.includes('Storm Rain'))

  toggle('solsticeVigil')
  menu.render(new Duel())
  assert.ok(root.innerHTML.includes('Ash-Snow &amp; Candlelight'))
  toggle('solsticeVigil')

  const g = new T.Group()
  const clk = { value: 0 }
  const air = atmosphere(g, clk)
  const precipMesh = g.children.find(c => c instanceof T.Mesh && c.material?.uniforms?.sv)
  assert.ok(precipMesh, 'precipitation mesh should expose sv uniform')
  assert.equal(precipMesh.material.uniforms.sv.value, 0)
  air.solstice(true)
  assert.equal(precipMesh.material.uniforms.sv.value, 1)
  air.update(0.016)
  air.solstice(false)
  assert.equal(precipMesh.material.uniforms.sv.value, 0)
})

test('reserve items weave deadpan gothicized group-lore nods without breaking tone isolation', () => {
  const thurible = findItem('thurible')
  const sledge = findItem('sledge')
  const coat = findItem('coat_choir')
  const key = findItem('parish_key')
  const plate = findItem('plate_bell')

  assert.ok(thurible?.loreText.includes('Prayer > spells.'))
  assert.ok(sledge?.loreText.includes('dropped a wrench upon one’s own brow'))
  assert.ok(coat?.loreText.includes('the Flat Cornfield Realm'))
  assert.ok(key?.loreText.includes('Midnight Lace'))
  assert.ok(plate?.loreText.includes('Dying Is Harder Than I Expected'))

  const allLore = RESERVE_ITEMS.map(i => `${i.name} ${i.shortDescription} ${i.loreText}`).join('\n').toLowerCase()
  for (const banned of [/\bsanta\b/, /\bcandy cane\b/, /\belves?\b/, /\breindeer\b/, /\bho ho\b/]) {
    assert.equal(banned.test(allLore), false, `unexpected goofy holiday prop "${banned}"`)
  }
})

test('hud() displays deadpan Asterisk Victory * and defeat subtitles on Result screens', async () => {
  globalThis.HTMLElement = class {}
  globalThis.window = Object.assign(new EventTarget(), { setTimeout: () => 1, clearTimeout: () => {} })
  const makeEl = (id = '') => {
    const attrs = new Map()
    return Object.assign(new EventTarget(), {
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
  }
  const ids = new Map()
  for (const id of ['h', 'hd', 'sub', 'rs', 'r', 'hp', 'sp', 'fp', 'fl', 'cg', 'ov', 'bh', 'n', 'd', 't', 's', 'u', 'f', 'sw', 'panel', 'p', 'credits', 'restart', 'wipe', 'cycle', 'loading', 'ds-root']) {
    ids.set(id, makeEl(id))
  }
  const selectorTargets = new Map([
    ['body>svg', makeEl('svg')],
    ['.l', makeEl()],
    ['.q', makeEl()],
    ['.qk', makeEl()],
    ['h1', makeEl()],
    ['.z', makeEl()],
    ['.z b', makeEl()],
    ['[data-a=mute]', makeEl()],
    ['[data-a=fullscreen]', makeEl()],
    ['[data-a=lock]', makeEl()],
    ['#panel .A', makeEl()],
    ['.w', makeEl()],
  ])
  globalThis.document = Object.assign(new EventTarget(), {
    body: { classList: classList(), dataset: {} },
    head: { append() {} },
    activeElement: null,
    fullscreenEnabled: false,
    fullscreenElement: null,
    createElement: () => makeEl(),
    getElementById: id => ids.get(id) ?? null,
    querySelector: sel => selectorTargets.get(sel) ?? null,
    querySelectorAll: () => [],
  })

  const { hud } = await import('../src/ui/hud.ts')
  const ui = hud(() => {}, { right: 0, forward: 0, sprint: false })

  const winDuel = new Duel()
  winDuel.result = 'win'
  ui.finish(winDuel)
  assert.equal(ids.get('sub').hidden, false)
  assert.ok(ids.get('sub').textContent.includes('Asterisk Victory *'))

  const loseDuel = new Duel()
  loseDuel.result = 'lose'
  loseDuel.hero.health = 0
  ui.finish(loseDuel)
  assert.equal(ids.get('sub').hidden, false)
  assert.ok(ids.get('sub').textContent.includes('Dying Is Harder Than I Expected'))

  ui.page('wipe')
  assert.equal(ids.get('sub').hidden, true)
})
