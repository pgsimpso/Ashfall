import assert from 'node:assert/strict'
import test from 'node:test'
import { Devices, family } from '../src/game/devices.ts'
import { labels } from '../src/ui/hints.ts'

const pad = id => ({
  id, mapping: 'standard', axes: [0, 0, 0, 0],
  buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
})

test('prompts follow the last deliberate input through idle, drift, held buttons and disconnection', () => {
  const devices = new Devices()
  const xbox = pad('Xbox Wireless Controller')
  const poll = () => devices.sample([xbox], true)
  xbox.axes[0] = 0.1
  poll()
  assert.equal(devices.current, 'keyboard')
  xbox.buttons[0].pressed = true
  assert.ok(poll().hit(0))
  assert.equal(devices.current, 'xbox')
  devices.use('keyboard')
  assert.equal(poll().hit(0), false)
  assert.equal(devices.current, 'keyboard')
  xbox.axes[3] = -0.57
  poll()
  assert.equal(devices.current, 'xbox')
  devices.use('touch')
  xbox.buttons[0].pressed = false
  poll()
  assert.equal(devices.current, 'touch')
  xbox.buttons[1].pressed = true
  poll()
  assert.equal(devices.current, 'xbox')
  devices.sample([null], true)
  assert.equal(devices.current, 'touch')
})

test('a held A across a hidden gamepad cannot confirm the next screen on refocus', () => {
  const devices = new Devices(), xbox = pad('Xbox')
  xbox.buttons[0].pressed = true
  assert.ok(devices.sample([xbox], true).hit(0))
  devices.sample([null], false)
  devices.sample([], false)
  devices.sample([null], true)
  assert.ok(!devices.sample([xbox], true)?.hit(0))
  xbox.buttons[0].pressed = false
  devices.sample([xbox], true)
  xbox.buttons[0].pressed = true
  assert.ok(devices.sample([xbox], true).hit(0))
})

test('a second controller can take over and its face buttons use the corresponding layout', () => {
  const devices = new Devices()
  const ps = pad('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)')
  const joy = pad('Nintendo Switch Pro Controller')
  ps.buttons[3].pressed = true
  devices.sample([ps, joy], true)
  assert.equal(devices.current, 'playstation')
  assert.equal(labels[devices.current].burst, '△')
  joy.buttons[0].pressed = true
  const selected = devices.sample([ps, joy], true)
  assert.equal(selected.pad, joy)
  assert.equal(devices.current, 'nintendo')
  assert.equal(labels[devices.current].start, 'B')
  assert.equal(labels[devices.current].roll, 'A')
  assert.equal(family('DualSense Wireless Controller'), 'playstation')
  assert.equal(family('057e-2009-Pro Controller'), 'nintendo')
  assert.equal(family('Standard Gamepad'), 'xbox')
  assert.equal(labels.xbox.start, 'A')
})
