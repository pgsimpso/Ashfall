import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3 } from 'three'
import { strideSample, take } from '../src/view/capture.ts'
import data from '../src/view/captureData.json' with { type: 'json' }

test('recorded limb targets are finite and fit the investigator on every baked frame', () => {
  const distance = (a, b) => new Vector3(...a).distanceTo(new Vector3(...b))
  for (const [name, { frames, start, step }] of Object.entries(data)) {
    const end = start + (frames.length - 1) * step
    for (let i = start; i <= end; i += step) {
      const pose = take(name, i)
      assert.ok(Object.values(pose).flat().every(Number.isFinite), name + ' frame ' + i)
      // Allow for millimetre quantization and the overlap between strides.
      for (const side of ['L', 'R']) {
        const hand = side === 'L' ? pose.left : pose.right
        assert.ok(Math.abs(distance(hand, pose['elbow' + side]) - .361) < .005)
        assert.ok(Math.abs(distance(pose['foot' + side], pose['knee' + side]) - .442) < .005)
      }
    }
    assert.deepEqual(take(name, start - 1), take(name, start))
    assert.deepEqual(take(name, end + 1), take(name, end))
    const a = take(name, start), b = take(name, start + step)
    assert.ok(Math.abs(take(name, start + step / 2).height - (a.height + b.height) / 2) < 1e-6)
  }
})

test('the walk and run cycles wrap on the same heel without a pose discontinuity', () => {
  const tau = 2 * Math.PI
  for (const run of [0, .25, .5, .75, 1]) {
    const start = strideSample(0, run)
    const left = strideSample(Math.PI, run)
    assert.ok(start.footR[2] < -.20 && start.footL[2] > .3)
    assert.ok(left.footL[2] < -.20 && left.footR[2] > .3)
    const before = Object.values(strideSample(tau - .0001, run)).flat()
    const after = Object.values(strideSample(tau + .0001, run)).flat()
    assert.ok(before.every((v, i) => Math.abs(v - after[i]) < .001))
  }
})
