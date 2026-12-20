import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, Vector3 } from 'three'
import { rig } from '../src/art/rig.ts'
import { actions, tick } from '../src/game/moves.ts'
import { shorten, swing } from '../src/view/axeMotion.ts'
import { take } from '../src/view/capture.ts'
import { upperBody } from '../src/view/motion.ts'

const idle = {
  height: .92, torso: [0, 0, 0], head: [0, 0, 0], left: [-.41, -.05, -.23],
  right: [.34, -.1, -.17], grip: [.13, 1.07, -2],
}

test('the axe follows the recorded wrist and shoulder arcs through contact', () => {
  for (const [cut, clip, frame, rate] of [
    ['light', 'sword', 223, 700], ['return', 'sword', 360, 710],
    ['cleave', 'chop', 125, 120], ['heavy', 'chop', 125, 120],
  ]) {
    const { contact } = actions[cut]
    const hit = swing(cut, contact, idle, idle)
    const source = take(clip, frame)
    // Compare excursions around impact. The longer axe requires a different
    // absolute wrist position and the downward blows use a deeper bow.
    const axis = clip === 'sword' ? 0 : 1
    for (let i = -4; i <= 4; i++) {
      const p = swing(cut, contact + i * tick, idle, idle)
      const sample = take(clip, frame + i * tick * rate)
      const wrist = sample.right[axis] - source.right[axis]
      const turn = sample.torso[1 - axis] - source.torso[1 - axis]
      assert.ok(Math.abs(p.right[axis] - hit.right[axis] - wrist) < (axis ? .1 : .06), cut)
      assert.ok(Math.abs(p.torso[1 - axis] - hit.torso[1 - axis] - turn * (axis ? 1.8 : 1)) < .07, cut)
    }
  }
})

test('the axe elbow moves continuously through the follow-through at close range', () => {
  const body = rig(new Group(), [.219, .5, -.017], [.326, .361], .101, [.444, .442], [0, .594, -.034])
  for (const cut of ['light', 'return', 'cleave', 'heavy']) for (let n = 0; n <= 10; n++) {
    let previous
    for (let i = -5; i <= 14; i++) {
      const time = actions[cut].contact + i * tick
      const p = swing(cut, time, idle, idle)
      shorten(p, n / 10, cut, time)
      upperBody(body, p, false)
      const elbow = body.right.lower.getWorldPosition(new Vector3())
      if (previous) assert.ok(elbow.distanceTo(previous) < .24, cut + ' pressure ' + n / 10)
      previous = elbow
    }
  }
})

test('the running arm swing blends into each wind-up without flipping an elbow', () => {
  const body = rig(new Group(), [.219, .5, -.017], [.326, .361], .101, [.444, .442], [0, .594, -.034])
  const run = take('run', 64)
  const start = { ...idle, ...run, elbows: .88 }
  for (const [attack, begin] of [['light', .021], ['heavy', .042]]) {
    const elbow = time => {
      upperBody(body, swing(attack, time, start, idle), false)
      return body.right.lower.getWorldPosition(new Vector3())
    }
    assert.ok(elbow(begin - .0001).distanceTo(elbow(begin + .0001)) < .008, attack)
  }
})
