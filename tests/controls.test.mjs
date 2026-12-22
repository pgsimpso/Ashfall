import assert from 'node:assert/strict'
import test from 'node:test'
import { controls } from '../src/game/controls.ts'
import { Duel, still } from '../src/game/duel.ts'

function controller(id = 'Xbox') {
  return { id, mapping: 'standard', axes: [0.12, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }
}

function setup(canSwitch) {
  const panel = { open: false }
  const pad = controller(), pads = [null, pad]
  globalThis.window = new EventTarget()
  globalThis.document = { querySelector: () => panel, hasFocus: () => true }
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => pads } })
  const d = new Duel()
  const requests = []
  const canvas = new EventTarget()
  const input = controls(canvas, action => {
    requests.push(action)
    if (action === 'roll') d.command(action)
  }, undefined, canSwitch)
  return { pad, pads, panel, input, d, requests, canvas }
}

function menu() {
  const state = setup()
  const { panel, pad, input } = state
  const clicks = []
  function button(name, attrs = {}) {
    return {
      offsetWidth: 100, ...attrs,
      focus() { document.activeElement = this },
      click() { clicks.push(name) },
    }
  }
  const primary = button('primary', { autofocus: true }), secondary = button('secondary')
  const hidden = button('hidden', { offsetWidth: 0 }), disabled = button('disabled', { disabled: true })
  panel.open = true
  panel.querySelectorAll = () => [button('settings'), primary, hidden, disabled, secondary]
  function press(index) {
    pad.buttons[index].pressed = true
    input.poll(false)
    pad.buttons[index].pressed = false
    input.poll(false)
  }
  return { ...state, clicks, primary, secondary, hidden, disabled, press }
}

test('refocusing and clicking the pause backdrop select Resume and the first A activates it', () => {
  const { panel, primary, clicks, press } = menu()
  for (const event of ['focus', 'click']) {
    document.activeElement = panel
    window.dispatchEvent(new Event(event))
    assert.equal(document.activeElement, primary)
  }
  assert.deepEqual(clicks, [])
  press(0)
  assert.deepEqual(clicks, ['primary'])
})

test('A falls back to the primary action, while D-pad and focus preserve a deliberate choice', () => {
  const { panel, hidden, disabled, secondary, clicks, press } = menu()
  for (const target of [hidden, disabled, panel, { offsetWidth: 100 }]) {
    document.activeElement = target
    press(0)
  }
  assert.deepEqual(clicks, Array(4).fill('primary'))
  press(15)
  assert.equal(document.activeElement, secondary)
  window.dispatchEvent(new Event('focus'))
  press(0)
  assert.equal(clicks.at(-1), 'secondary')
  press(14)
  press(0)
  assert.equal(clicks.at(-1), 'primary')
})

test('D-pad and A fall back to the first visible enabled button when a menu tab has no autofocus button', () => {
  const { panel, clicks, press } = menu()
  const first = { offsetWidth: 100, focus() { document.activeElement = this }, click() { clicks.push('first') } }
  const second = { offsetWidth: 100, focus() { document.activeElement = this }, click() { clicks.push('second') } }
  const disabled = { offsetWidth: 100, disabled: true, focus() { document.activeElement = this }, click() { clicks.push('disabled') } }
  panel.querySelectorAll = () => [disabled, first, second]
  document.activeElement = panel
  press(15)
  assert.equal(document.activeElement, second)
  press(0)
  assert.deepEqual(clicks, ['second'])
  document.activeElement = panel
  press(0)
  assert.deepEqual(clicks, ['second', 'first'])
})

test('non-standard pads and truncated button/axis arrays do not break standard controller polling', () => {
  const { input, pad, pads, requests } = setup()
  const nonStandard = {
    id: 'Generic DirectInput Pad',
    mapping: '',
    connected: true,
    axes: [1, -1],
    buttons: [{ pressed: true }],
  }
  const shortStandard = {
    id: 'Compact Standard Pad',
    mapping: 'standard',
    connected: true,
    axes: [0.9, -0.5],
    buttons: Array.from({ length: 6 }, () => ({ pressed: false })),
  }
  pads[0] = nonStandard
  pads[1] = shortStandard
  shortStandard.buttons[5].pressed = true
  assert.equal(input.poll(true), 'xbox')
  assert.deepEqual(requests, ['light'])
  assert.deepEqual(input.move(), { ...still, right: 0.9, forward: 0.5 })

  // Disconnecting the compact pad and switching to the full pad stays clean.
  shortStandard.connected = false
  assert.equal(input.poll(true), 'keyboard')
  pads[1] = pad
  pad.buttons[1].pressed = true
  assert.equal(input.poll(true), 'xbox')
  assert.deepEqual(requests, ['light', 'roll'])
})

test('a transient gamepad error while away or just after return does not disable A or Menu', () => {
  const { clicks, input, press, pads, requests } = menu()
  document.hasFocus = () => false
  navigator.getGamepads = () => { throw new Error('unavailable') }
  input.poll(false)
  document.hasFocus = () => true
  window.dispatchEvent(new Event('focus'))
  input.poll(false)
  navigator.getGamepads = () => pads
  press(0)
  press(9)
  assert.deepEqual(clicks, ['primary'])
  assert.deepEqual(requests, ['pause'])
})

test('G and View are unbound in play and menus while Menu still pauses and resumes', () => {
  const { requests, input, pad, panel } = setup()
  for (const open of [false, true]) {
    panel.open = open
    const key = Object.assign(new Event('keydown', { cancelable: true }), { code: 'KeyG' })
    assert.ok(window.dispatchEvent(key))
    for (const button of [8, 9]) {
      pad.buttons[button].pressed = true
      input.poll(!open)
      pad.buttons[button].pressed = false
      input.poll(!open)
    }
  }
  assert.deepEqual(requests, ['pause', 'pause'])
})

test('holding confirm cannot activate the next menu or overwrite a completed save', () => {
  const { requests, panel } = setup()
  globalThis.HTMLButtonElement = class {}
  panel.open = true
  for (const code of ['Enter', 'NumpadEnter', 'Space']) {
    for (const repeat of [false, true]) {
      const key = Object.assign(new Event('keydown', { cancelable: true }), {
        key: code === 'Space' ? ' ' : 'Enter', code, repeat,
      })
      Object.defineProperty(key, 'target', { value: new HTMLButtonElement() })
      assert.equal(window.dispatchEvent(key), !repeat)
    }
  }
  assert.deepEqual(requests, [])
})

test('right stick flicks switch once per tilt and require a fresh input after unlocking', () => {
  let locked = true
  const { requests, input, pad, panel } = setup(() => locked)
  const tilt = x => { pad.axes[2] = x; input.poll(true) }
  for (const x of [.2, .5, .81, 1, .59, .88, .2, -.85]) tilt(x)
  assert.deepEqual(requests, ['next', 'previous'])
  locked = false
  tilt(0)
  tilt(.95)
  locked = true
  tilt(.95)
  panel.open = true
  tilt(0)
  tilt(-1)
  panel.open = false
  tilt(-1)
  assert.equal(requests.length, 2)
  tilt(0)
  tilt(1)
  assert.equal(requests.at(-1), 'next')
})

test('Tab stays available in menus, and wheel and touch switch only during a pack lock', () => {
  let locked = false
  const { requests, canvas, panel } = setup(() => locked)
  globalThis.HTMLButtonElement = class {}
  canvas.setPointerCapture = () => {}
  const tab = shiftKey => window.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }),
    { code: 'Tab', shiftKey }))
  const wheel = () => canvas.dispatchEvent(Object.assign(new Event('wheel', { cancelable: true }), { deltaY: 1 }))
  const touch = (type, clientX) => canvas.dispatchEvent(Object.assign(new Event(type),
    { pointerId: 42, pointerType: 'touch', button: 0, clientY: 200, clientX }))
  assert.ok(tab(false) && wheel())
  locked = true
  panel.open = true
  assert.ok(tab(false) && wheel())
  panel.open = false
  assert.equal(tab(false), false)
  assert.equal(tab(true), false)
  assert.equal(wheel(), false)
  touch('pointerdown', 120)
  for (const dx of [110, 80, 60, 40]) touch('pointermove', dx)
  assert.deepEqual(requests, ['next', 'previous', 'next', 'previous'])
})

test('a deliberate stick tilt engages and steers a simultaneous first dodge', () => {
  const { pad, panel, input, d, requests } = setup()
  input.poll(false)
  assert.deepEqual(requests, [])
  pad.axes[0] = 1
  pad.buttons[1].pressed = true
  input.poll(false)
  assert.deepEqual(requests, ['move', 'roll'])
  const start = d.hero.x
  for (let i = 0; i < 60; i++) d.step(input.move())
  assert.ok(d.hero.x > start + 2)
  input.poll(true)
  assert.equal(requests.length, 2)

  panel.open = true
  input.poll(false)
  assert.deepEqual(input.move(), still)
  panel.open = false
  document.hasFocus = () => false
  input.poll(true)
  assert.deepEqual(input.move(), still)
})

test('a stick click arms sprint at rest and toggles it once per press while moving', () => {
  const { input, pad, requests } = setup()
  pad.buttons[10].pressed = true
  assert.equal(input.poll(false), 'xbox')
  pad.buttons[10].pressed = false
  input.poll(false)
  assert.deepEqual(input.move(), still)
  assert.deepEqual(requests, [])
  pad.axes[1] = -1
  input.poll(false)
  assert.deepEqual(requests, ['move'])
  assert.equal(input.move().sprint, true)
  pad.buttons[10].pressed = true
  for (let i = 0; i < 3; i++) {
    input.poll(true)
    assert.equal(input.move().sprint, false)
  }
  pad.buttons[10].pressed = false
  input.poll(true)
  pad.buttons[10].pressed = true
  input.poll(true)
  assert.equal(input.move().sprint, true)
  pad.axes[1] = -0.18
  input.poll(true)
  assert.deepEqual(input.move(), still)
  pad.axes[1] = -1
  input.poll(true)
  assert.equal(input.move().sprint, false)
})

test('combat exhaustion cancels sprint through recovery, while roaming keeps its free sprint', () => {
  for (const kind of ['fiend', 'roam']) {
    const { input, pad } = setup()
    const duel = new Duel(1, kind)
    duel.fiend.cooldown = 100
    if (kind === 'fiend') duel.hero.stamina = 5
    pad.axes[0] = 1
    pad.buttons[10].pressed = true
    let exhausted = false
    for (let i = 0; i < 240; i++) {
      input.poll(true, duel.canSprint)
      if (i === 0) assert.equal(input.move().sprint, true)
      if (!duel.canSprint) exhausted = true
      if (exhausted) assert.equal(input.move().sprint, false)
      duel.step(input.move())
    }
    assert.equal(exhausted, kind === 'fiend')
    assert.ok(duel.canSprint)
    assert.equal(input.move().sprint, kind === 'roam')
    if (kind === 'roam') assert.equal(duel.hero.stamina, 100)
  }
})

test('menus, blur, reset, disconnect and controller changes clear the sprint toggle', () => {
  for (const reason of ['panel', 'blur', 'reset', 'disconnect', 'switch', 'replace']) {
    const { input, pad, pads, panel } = setup()
    pad.axes[0] = 1
    pad.buttons[10].pressed = true
    input.poll(true)
    assert.equal(input.move().sprint, true)
    if (reason === 'panel') {
      panel.open = true
      input.poll(false)
      panel.open = false
    } else if (reason === 'blur') window.dispatchEvent(new Event('blur'))
    else if (reason === 'reset') input.clear()
    else if (reason === 'disconnect') {
      pads[1] = null
      assert.equal(input.poll(true), 'keyboard')
      pads[1] = pad
      pad.buttons[10].pressed = false
    } else {
      const next = controller('DualSense')
      next.axes[0] = 1
      pads[reason === 'replace' ? 1 : 2] = next
    }
    const device = input.poll(true)
    assert.equal(device, reason === 'switch' || reason === 'replace' ? 'playstation' : 'xbox')
    assert.deepEqual(input.move(), { ...still, right: 1 }, reason)
  }
})
