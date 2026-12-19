import assert from 'node:assert/strict'
import test from 'node:test'
import { controls } from '../src/game/controls.ts'
import { Duel, still } from '../src/game/duel.ts'

test('a deliberate stick tilt engages and steers a simultaneous first dodge', () => {
  const panel = { open: false }
  const pad = { mapping: 'standard', axes: [0.12, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }
  let focused = true
  globalThis.window = new EventTarget()
  globalThis.document = { querySelector: () => panel, hasFocus: () => focused }
  Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [null, pad] } })
  const d = new Duel()
  const requests = []
  const input = controls(new EventTarget(), action => {
    requests.push(action)
    if (action === 'roll') d.command(action)
  })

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
  focused = false
  input.poll(true)
  assert.deepEqual(input.move(), still)
})
