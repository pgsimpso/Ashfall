import assert from 'node:assert/strict'
import test from 'node:test'
import { controls } from '../src/game/controls.ts'
import { DEFAULT_LOADOUT_MODS, Duel, loadoutModsFor, still } from '../src/game/duel.ts'
import { offset } from '../src/game/math.ts'
import { actions, burstSplashReach, rollEnd, tick } from '../src/game/moves.ts'
import { newCase, Parish } from '../src/game/parish.ts'
import { hints } from '../src/ui/hints.ts'

function advance(duel, time, input = still) {
  for (let i = 0; i < Math.round(time / tick); i++) duel.step(input)
}

function nearbyDuel() {
  const d = new Duel()
  d.hero.x = d.fiend.x = 0
  d.hero.z = 0
  d.fiend.z = -2
  d.hero.yaw = 0
  d.fiend.yaw = Math.PI
  d.fiend.cooldown = 20
  return d
}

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

test('LoadoutMods defaults match identity values and loadoutModsFor resolves all 5 reserve items', () => {
  assert.deepEqual(loadoutModsFor(), DEFAULT_LOADOUT_MODS)
  assert.deepEqual(loadoutModsFor({ rhand: 'axe', lhand: 'lantern', armor: 'sallet' }), DEFAULT_LOADOUT_MODS)

  const pike = loadoutModsFor({ rhand: 'pike_pole' })
  assert.equal(pike.meleeDmgMult, 0.85)
  assert.equal(pike.staminaCostMult, 0.78)
  assert.equal(pike.poiseBreakMult, 0.78)
  assert.equal(pike.backstabMult, 1.25)
  assert.equal(pike.reachMult, 1.25)

  const sledge = loadoutModsFor({ rhand: 'sledge' })
  assert.equal(sledge.meleeDmgMult, 1.32)
  assert.equal(sledge.staminaCostMult, 1.35)
  assert.equal(sledge.poiseBreakMult, 1.55)
  assert.equal(sledge.backstabMult, 1.1)
  assert.equal(sledge.reachMult, 0.92)

  const thurible = loadoutModsFor({ lhand: 'thurible' })
  assert.equal(thurible.burstDmgMult, 1.15)
  assert.equal(thurible.burstSplashReachMult, 1.45)

  const choir = loadoutModsFor({ armor: 'coat_choir' })
  assert.equal(choir.dmgTakenMult, 1.12)
  assert.equal(choir.rollCostMult, 0.78)
  assert.equal(choir.rollIFrameDelta, 0.04)

  const plate = loadoutModsFor({ armor: 'plate_bell' })
  assert.equal(plate.dmgTakenMult, 0.78)
  assert.equal(plate.rollCostMult, 1.28)
  assert.equal(plate.rollIFrameDelta, -0.04)
})

test('pike_pole and sledge apply melee damage, stamina cost, poise break, reach, and backstab multipliers in Duel', () => {
  // Light damage, stamina cost, poise break
  for (const [rhand, dmg, cost, poise] of [
    ['axe', 29, 16, 12],
    ['pike_pole', Math.round(29 * 0.85), Math.round(16 * 0.78), 12 * 0.78],
    ['sledge', Math.round(29 * 1.32), Math.round(16 * 1.35), 12 * 1.55],
  ]) {
    const d = nearbyDuel()
    d.setLoadout(loadoutModsFor({ rhand }))
    d.command('light')
    // Step right past contact (0.12s) before stamina regen begins
    advance(d, 0.14)
    assert.equal(d.fiend.maxHealth - d.fiend.health, dmg, `${rhand} light damage`)
    assert.equal(100 - d.hero.stamina, cost, `${rhand} light stamina cost`)
    assert.ok(Math.abs(d.fiend.poise - poise) < 0.2, `${rhand} light poise (${d.fiend.poise} vs ${poise})`)
  }

  // Reach: hero steps ~0.61m forward during light windup;
  // at z = -3.05 (> ~2.81m axe, <= ~3.36m pike), axe misses and pike hits
  const dAxeFar = nearbyDuel()
  dAxeFar.fiend.z = -3.05
  dAxeFar.command('light')
  advance(dAxeFar, 0.2)
  assert.equal(dAxeFar.stats.hits, 0)

  const dPikeFar = nearbyDuel()
  dPikeFar.fiend.z = -3.05
  dPikeFar.setLoadout(loadoutModsFor({ rhand: 'pike_pole' }))
  dPikeFar.command('light')
  advance(dPikeFar, 0.2)
  assert.equal(dPikeFar.stats.hits, 1)

  // Reach: at z = -2.85 (<= ~2.81m+0.21m axe, > ~2.63m+0.21m sledge), axe hits and sledge misses
  const dAxeMid = nearbyDuel()
  dAxeMid.fiend.z = -2.85
  dAxeMid.command('light')
  advance(dAxeMid, 0.2)
  assert.equal(dAxeMid.stats.hits, 1)

  const dSledgeMid = nearbyDuel()
  dSledgeMid.fiend.z = -2.85
  dSledgeMid.setLoadout(loadoutModsFor({ rhand: 'sledge' }))
  dSledgeMid.command('light')
  advance(dSledgeMid, 0.2)
  assert.equal(dSledgeMid.stats.hits, 0)

  // Backstab multiplier on Parish world foe
  for (const [rhand, expected] of [
    ['axe', 200],
    ['pike_pole', 250],
    ['sledge', 220],
  ]) {
    const p = new Parish()
    p.setLoadout(loadoutModsFor({ rhand }))
    const guard = p.duel.foes.find(f => f.kind === 'watch')
    assert.ok(guard)
    guard.alerted = false
    Object.assign(p.hero, offset(guard, guard.yaw, -1.35), { yaw: guard.yaw })
    p.duel.viewYaw = guard.yaw
    p.duel.locked = false
    const startHp = guard.health
    p.command('light')
    advance(p, actions.backstab.contact + 0.05)
    assert.equal(startHp - guard.health, expected, `${rhand} backstab damage`)
  }
})

test('thurible applies burst damage and splash reach multipliers', () => {
  const setupBurst = lhand => {
    const d = new Duel(1, 'hound', undefined, [
      { x: 0, z: -2.2, yaw: Math.PI },
      { x: 0, z: -9.5, yaw: Math.PI },
    ])
    d.setLoadout(loadoutModsFor({ lhand }))
    d.hero.x = 0
    d.hero.z = 0
    d.hero.yaw = 0
    d.locked = true
    d.foes.forEach(f => { f.cooldown = 20; f.alerted = true })
    d.command('burst')
    advance(d, actions.burst.contact + 0.04)
    return d
  }

  // Distance between hero (0,0) and secondary foe (0, -9.5) is ~9.4m (> 7.5m, <= 7.5*1.45 = 10.875m)
  assert.ok(9.3 > burstSplashReach)
  assert.ok(9.5 <= burstSplashReach * 1.45)

  const dLantern = setupBurst('lantern')
  assert.equal(dLantern.foes[0].maxHealth - dLantern.foes[0].health, 54)
  assert.equal(dLantern.foes[1].maxHealth - dLantern.foes[1].health, 0)

  const dThurible = setupBurst('thurible')
  assert.equal(dThurible.foes[0].maxHealth - dThurible.foes[0].health, Math.round(54 * 1.15))
  assert.equal(dThurible.foes[1].maxHealth - dThurible.foes[1].health, Math.round(54 * 1.15 * 0.5))
})

test('coat_choir and plate_bell apply damage taken, roll cost, and roll i-frame deltas, and preserve across enterFrom/Parish', () => {
  for (const [armor, rollCost, dmgMult] of [
    ['sallet', 21, 1],
    ['coat_choir', Math.round(21 * 0.78), 1.12],
    ['plate_bell', Math.round(21 * 1.28), 0.78],
  ]) {
    const d = nearbyDuel()
    d.setLoadout(loadoutModsFor({ armor }))
    d.command('roll')
    advance(d, 0.02)
    assert.equal(100 - d.hero.stamina, rollCost, `${armor} roll cost`)

    const dHit = nearbyDuel()
    dHit.setLoadout(loadoutModsFor({ armor }))
    dHit.waves.push({ x: dHit.hero.x, z: dHit.hero.z - 0.1, radius: 0.1, hit: false, foe: dHit.fiend })
    dHit.step()
    assert.equal(100 - dHit.hero.health, Math.round(26 * dmgMult), `${armor} damage taken`)
  }

  // Late roll window: wave hits around roll time ~0.30s (> rollEnd 0.278, <= 0.318 for coat_choir)
  const testFrame = (armor, hitDelay) => {
    const d = nearbyDuel()
    d.setLoadout(loadoutModsFor({ armor }))
    d.command('roll')
    advance(d, hitDelay)
    d.waves.push({ x: d.hero.x, z: d.hero.z - 0.1, radius: 0.1, hit: false, foe: d.fiend })
    d.step()
    return d.stats.dodges === 1
  }
  assert.equal(testFrame('sallet', rollEnd + 0.02), false)
  assert.equal(testFrame('coat_choir', rollEnd + 0.02), true)
  assert.equal(testFrame('sallet', rollEnd - 0.02), true)
  assert.equal(testFrame('plate_bell', rollEnd - 0.02), false)

  // enterFrom preserves loadout; Parish preserves across respawn and NG+ and resets on resetProgress
  const r = new Duel()
  r.setLoadout(loadoutModsFor({ rhand: 'sledge', lhand: 'thurible', armor: 'plate_bell' }))
  const target = new Duel()
  target.enterFrom(r)
  assert.deepEqual(target.loadout, r.loadout)

  const parish = new Parish({ ...newCase(), bell: true, sluice: true, doors: true, fiend: true })
  parish.setLoadout(loadoutModsFor({ rhand: 'pike_pole', armor: 'coat_choir' }))
  parish.respawn()
  assert.equal(parish.duel.loadout.meleeDmgMult, 0.85)
  assert.equal(parish.duel.loadout.rollIFrameDelta, 0.04)
  parish.newGamePlus()
  assert.equal(parish.duel.loadout.meleeDmgMult, 0.85)
  parish.resetProgress()
  assert.deepEqual(parish.duel.loadout, DEFAULT_LOADOUT_MODS)
})

test('Perfect Dodge grants 0.035s hitstop and +30% next-melee counterEdge (cleared on hit or miss, untouched by burst/heal)', () => {
  const triggerPerfectDodge = () => {
    const d = nearbyDuel()
    d.command('roll')
    advance(d, 0.1)
    d.waves.push({ x: d.hero.x, z: d.hero.z - 0.1, radius: 0.1, hit: false, foe: d.fiend })
    d.step()
    assert.equal(d.stats.dodges, 1)
    assert.equal(d.hitStop, 0.035)
    assert.equal(d.hero.counterEdge, true)
    return d
  }

  // 1. Burst and heal do not consume counterEdge or gain the melee bonus
  const d1 = triggerPerfectDodge()
  advance(d1, 0.45) // finish hitstop & roll
  d1.hero.health = 50
  d1.command('heal')
  advance(d1, actions.heal.duration + 0.05)
  assert.equal(d1.hero.counterEdge, true)
  const hpBeforeBurst = d1.fiend.health
  d1.command('burst')
  advance(d1, actions.burst.duration + 0.05)
  assert.equal(hpBeforeBurst - d1.fiend.health, 54)
  assert.equal(d1.hero.counterEdge, true)
  // Let burst stagger wear off so only counterEdge (+30%) modifies the melee strike
  advance(d1, 1.8)
  d1.fiend.cooldown = 20

  // Next melee strike gets +30% damage and clears counterEdge
  const hpBeforeLight = d1.fiend.health
  d1.command('light')
  advance(d1, actions.light.duration + 0.05)
  assert.equal(hpBeforeLight - d1.fiend.health, Math.round(29 * 1.3))
  assert.equal(d1.hero.counterEdge, false)

  // Subsequent melee strike (after comboWindow expires) is normal 29 damage
  d1.fiend.cooldown = 20
  advance(d1, 0.45)
  d1.fiend.cooldown = 20
  d1.fiend.attack = null
  const hpBeforeSecond = d1.fiend.health
  d1.command('light')
  advance(d1, actions.light.duration + 0.05)
  assert.equal(hpBeforeSecond - d1.fiend.health, 29)

  // 2. Missed melee strike clears counterEdge
  const d2 = triggerPerfectDodge()
  advance(d2, 0.45)
  d2.fiend.z = -10
  d2.command('light')
  advance(d2, actions.light.duration + 0.05)
  assert.equal(d2.events.some(e => e.kind === 'miss'), true)
  assert.equal(d2.hero.counterEdge, false)
})

test('useQuick binds KeyC and Gamepad D-pad 13, preserves F heal and menu navigation, and supports iframe gamepad polling', () => {
  const panel = { open: false, querySelectorAll: () => [] }
  const pad = { id: 'Xbox', mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }
  const win = new EventTarget()
  globalThis.window = win
  const doc = { querySelector: () => panel, hasFocus: () => true, hidden: false }
  globalThis.document = doc
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => [pad] } })

  const requests = []
  const input = controls(new EventTarget(), r => requests.push(r))

  // KeyC in gameplay dispatches useQuick; KeyF still dispatches heal
  const key = (code, mods = {}) => win.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { code, ...mods }))
  key('KeyC')
  key('KeyF')
  key('KeyC', { repeat: true })
  key('KeyC', { ctrlKey: true })
  assert.deepEqual(requests, ['useQuick', 'heal'])

  // In menu, KeyC does not dispatch useQuick
  panel.open = true
  key('KeyC')
  assert.deepEqual(requests, ['useQuick', 'heal'])
  panel.open = false

  // Gamepad D-pad Down (13) dispatches useQuick in gameplay and X (2) still dispatches heal
  pad.buttons[13].pressed = true
  input.poll(true)
  pad.buttons[13].pressed = false
  pad.buttons[2].pressed = true
  input.poll(true)
  pad.buttons[2].pressed = false
  input.poll(true)
  assert.deepEqual(requests, ['useQuick', 'heal', 'useQuick', 'heal'])

  // Node mock without window.self: hasFocus=false blocks gamepad polling on fresh controls
  const reqNode = []
  const inputNode = controls(new EventTarget(), r => reqNode.push(r))
  doc.hasFocus = () => false
  pad.buttons[13].pressed = true
  assert.equal(inputNode.poll(true), 'keyboard')
  assert.deepEqual(reqNode, [])
  pad.buttons[13].pressed = false
  inputNode.poll(true)

  // Iframe context (window.self !== window.top && !document.hidden): polls even when hasFocus=false
  win.self = { name: 'frame' }
  win.top = { name: 'parent' }
  doc.hidden = false
  pad.buttons[13].pressed = true
  assert.equal(inputNode.poll(true), 'xbox')
  assert.deepEqual(reqNode, ['useQuick'])

  // Hidden iframe stops firing gameplay actions
  doc.hidden = true
  pad.buttons[13].pressed = false
  inputNode.poll(true)
  pad.buttons[13].pressed = true
  inputNode.poll(true)
  assert.deepEqual(reqNode, ['useQuick'])
})

test('hints() binds quick to C on keyboard and D-Down on controllers', () => {
  const kbdQuick = { dataset: { b: 'quick' }, textContent: '' }
  const kbdHeal = { dataset: { b: 'heal' }, textContent: '' }
  globalThis.document = {
    body: { classList: classList(), dataset: {} },
    getElementById: () => null,
    querySelectorAll: sel => (sel === '[data-b]' ? [kbdHeal, kbdQuick] : []),
  }
  const device = hints()
  device('keyboard')
  assert.equal(kbdHeal.textContent, 'F')
  assert.equal(kbdQuick.textContent, 'C')
  device('xbox')
  assert.equal(kbdHeal.textContent, 'X')
  assert.equal(kbdQuick.textContent, 'D-Down')
  device('playstation')
  assert.equal(kbdQuick.textContent, 'D-Down')
  device('nintendo')
  assert.equal(kbdQuick.textContent, 'D-Down')
})

test('hud() keeps hl as Crimson Tincture (F) and renders oil_vial on its own quick-use slot (.qk / #ov)', async () => {
  globalThis.matchMedia = () => ({ matches: false })
  globalThis.HTMLElement = class {}
  globalThis.window = Object.assign(new EventTarget(), { setTimeout: () => 1, clearTimeout: () => {} })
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
  const makeEl = (id = '') => {
    const attrs = new Map()
    const props = new Map()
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
      style: { setProperty: (k, v) => props.set(k, v), getPropertyValue: k => props.get(k) ?? '', cssText: '' },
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
  for (const id of ['h', 'hd', 'rs', 'r', 'hp', 'sp', 'fp', 'fl', 'cg', 'ov', 'bh', 'n', 'd', 't', 's', 'u', 'f', 'sw', 'panel', 'p', 'credits', 'restart', 'wipe', 'cycle', 'loading', 'ds-root']) {
    ids.set(id, makeEl(id))
  }
  const qkEl = makeEl('qk')
  const hlEl = makeEl('hl')
  const selectorTargets = new Map([
    ['body>svg', makeEl('svg')],
    ['.l', hlEl],
    ['.q', makeEl('q')],
    ['.qk', qkEl],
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
  const duel = new Duel()
  duel.hero.flasks = 2
  duel.hero.stamina = 50
  const ui = hud(() => {}, { right: 0, forward: 0, sprint: false })

  // Default quick slot ('flask'): hl shows Crimson Tincture (F), qk is hidden
  ui.update(duel, 1, true, { x: 0, y: 0, z: 0 }, [], false, still)
  assert.equal(hlEl.title, 'Crimson Tincture Flask (F)')
  assert.equal(ids.get('fl').textContent, '2')
  assert.equal(qkEl.hidden, true)

  // Equip oil_vial via onEquip-equivalent UI path: hl stays Crimson Tincture (F), qk appears with (C) & count
  const uiOil = hud(() => {}, { right: 0, forward: 0, sprint: false }, undefined, undefined, undefined, { quick: 'oil_vial' })
  uiOil.update(duel, 1, true, { x: 0, y: 0, z: 0 }, [], false, still)
  assert.equal(hlEl.title, 'Crimson Tincture Flask (F)')
  assert.equal(ids.get('fl').textContent, '2')
  assert.equal(qkEl.hidden, false)
  assert.equal(qkEl.title, 'Bitter Ash-Salt Phial (C)')
  assert.equal(ids.get('ov').textContent, '3')

  assert.equal(uiOil.useQuick(duel, 1.5), true)
  assert.equal(duel.hero.stamina, 80)
  uiOil.update(duel, 1.6, true, { x: 0, y: 0, z: 0 }, [], false, still)
  assert.equal(ids.get('ov').textContent, '2')
  assert.equal(ids.get('fl').textContent, '2')
})
