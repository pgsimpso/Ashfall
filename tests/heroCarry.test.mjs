import assert from 'node:assert/strict'
import test from 'node:test'
import { Euler, Group, Line3, MeshStandardMaterial, Quaternion, Vector3 } from 'three'
import { investigator } from '../src/art/investigator.ts'
import { Duel } from '../src/game/duel.ts'
import { actions, tick } from '../src/game/moves.ts'
import { gestureDuration, Parish } from '../src/game/parish.ts'
import { descent, steps } from '../src/game/stairs.ts'
import { alignRightAxeGrip, solveForearmDir } from '../src/view/heroCarry.ts'
import { HeroMotion } from '../src/view/heroMotion.ts'

function createModel() {
  const mat = new MeshStandardMaterial()
  const materials = new Proxy({ map: () => null }, { get: (obj, key) => obj[key] ?? mat })
  globalThis.document = { createElement: () => ({ getContext: () => ({ fillText() {}, clearRect() {} }) }) }
  try {
    return investigator(new Group(), materials, { value: 0 })
  } finally {
    delete globalThis.document
  }
}

const model = createModel()
const world = node => node.getWorldPosition(new Vector3())
const localToRoot = node => world(node).sub(world(model.root))

function pelvisQuat(node) {
  const q = new Quaternion()
  const chain = []
  for (let n = node; n && n !== model.pelvis; n = n.parent) chain.push(n)
  for (let i = chain.length - 1; i >= 0; i--) q.multiply(chain[i].quaternion)
  return q.normalize()
}

test('alignRightAxeGrip produces finite zero-sideways-break grips for all forearm directions', () => {
  const directions = [
    new Vector3(0, -1, 0),
    new Vector3(0, 0, -1),
    new Vector3(0, -0.7, -0.7),
    new Vector3(0.2, -0.4, -0.9),
    new Vector3(1, 0, 0),   // degenerate parallel to +X back-of-hand reference
    new Vector3(-1, 0, 0),  // antiparallel to +X reference
    new Vector3(0, 1, 0),
  ]
  for (const dir of directions) {
    const f = dir.clone().normalize()
    for (const ulnar of [0, 0.35, 0.72]) for (const cant of [0, 0.35]) {
      const euler = alignRightAxeGrip(f, ulnar, cant)
      assert.ok(euler.every(Number.isFinite), `non-finite grip for ${dir.toArray()}`)
      const q = new Quaternion().setFromEuler(new Euler(...euler, 'YXZ'))
      const foreInHand = f.clone().applyQuaternion(q.clone().invert())
      // Forearm stays inside the wrist's radial/ulnar XY plane (no sideways bend)
      assert.ok(Math.abs(foreInHand.z) < 1e-5, `sideways bend ${foreInHand.z} for ${dir.toArray()}`)
      assert.ok(Math.abs(foreInHand.x - Math.cos(ulnar)) < 1e-5)
      assert.ok(Math.abs(foreInHand.y - Math.sin(ulnar)) < 1e-5)
    }
  }
})

test('solveForearmDir stays finite at full extension, extreme fold, and collinear pole edge cases', () => {
  const cases = [
    [[0, 0, 0], [.219, .5, -.017], [.219, -1.5, -.017], [.49, -.5, 1]],     // beyond max reach
    [[0, 0, 0], [.219, .5, -.017], [.219, .49, -.017], [.49, -.5, 1]],      // near zero reach
    [[0, 0, 0], [.219, .5, -.017], [.219, .1, -.017], [0, -1, 0]],          // collinear pole
  ]
  for (const [torso, sh, hand, pole] of cases) {
    const f = solveForearmDir(torso, sh, hand, pole)
    assert.ok(Number.isFinite(f.x) && Number.isFinite(f.y) && Number.isFinite(f.z))
    assert.ok(Math.abs(f.length() - 1) < 1e-5)
  }
})

test('both wrists stay anatomically aligned, seated in the lantern ring, and do not splay across gaits', () => {
  const gaits = [
    ['idle', 0, 0, false],
    ['guard', 0, 0, true],
    ['walk', 1.1, 0, false],
    ['slowJog', 2.2, 0, false],
    ['jog', 3.18, 0, false],
    ['sprint', 5.35, 0, false],
    ['strafeR', 3.18, Math.PI / 2, true],
    ['strafeL', 3.18, -Math.PI / 2, true],
    ['back', 2.5, Math.PI, true],
    ['sprintFL', 5.35, -Math.PI / 3, true],
    ['sprintFR', 5.35, Math.PI / 3, true],
    ['sprintBL', 5.35, -2 * Math.PI / 3, true],
    ['sprintBR', 5.35, 2 * Math.PI / 3, true],
  ]

  for (const [label, speed, ang, locked] of gaits) {
    const duel = new Duel(1, locked ? 'watch' : 'roam', () => {})
    const motion = new HeroMotion()
    const vx = Math.sin(ang) * speed, vz = -Math.cos(ang) * speed

    for (let i = 0; i < 150; i++) {
      const t = i / 60
      Object.assign(duel.hero, { x: vx * t, z: vz * t, vx, vz, yaw: 0 })
      if (locked) {
        duel.locked = true
        Object.assign(duel.fiend, { x: vx * t, z: vz * t - 3, yaw: Math.PI })
      }
      motion.update(model, duel, 3 + t, 1 / 60, 0)
      model.root.updateMatrixWorld(true)
      if (i < 60) continue

      const lE = localToRoot(model.left.lower), lH = localToRoot(model.left.end)
      const rE = localToRoot(model.right.lower), rH = localToRoot(model.right.end)

      // Neither wrist flares outside its elbow in root space (previously 0.14-0.23m outward).
      assert.ok(lE.x - lH.x < 0.045, `${label} frame ${i}: left wrist splayed ${(lE.x - lH.x).toFixed(3)}m`)
      assert.ok(rH.x - rE.x < 0.03, `${label} frame ${i}: right wrist splayed ${(rH.x - rE.x).toFixed(3)}m`)

      // Chest-space flare stays tight during idle, guard, walk, jog, and forward sprint.
      if (!locked || label === 'guard') {
        const qChestInv = model.chest.getWorldQuaternion(new Quaternion()).normalize().invert()
        const lEC = world(model.left.lower).sub(world(model.chest)).applyQuaternion(qChestInv)
        const lHC = world(model.left.end).sub(world(model.chest)).applyQuaternion(qChestInv)
        const rEC = world(model.right.lower).sub(world(model.chest)).applyQuaternion(qChestInv)
        const rHC = world(model.right.end).sub(world(model.chest)).applyQuaternion(qChestInv)
        assert.ok(lEC.x - lHC.x < 0.045, `${label} frame ${i}: chest-space left flare ${(lEC.x - lHC.x).toFixed(3)}m`)
        assert.ok(rHC.x - rEC.x < 0.075, `${label} frame ${i}: chest-space right flare ${(rHC.x - rEC.x).toFixed(3)}m`)
      }

      // Left wrist aligns cleanly with left forearm (-Y in left.end follows elbow->wrist)
      const lFore = lH.clone().sub(lE).normalize()
        .applyQuaternion(model.left.end.getWorldQuaternion(new Quaternion()).normalize().invert())
      const lWristDeg = Math.acos(Math.max(-1, Math.min(1, lFore.dot(new Vector3(0, -1, 0))))) * 180 / Math.PI
      assert.ok(lWristDeg < 4, `${label} frame ${i}: left wrist bent ${lWristDeg.toFixed(1)}°`)

      // Brass lantern ring bar stays seated in line with the fist's finger-wrap axis
      const fistBar = new Vector3(1, 0, 0).applyQuaternion(pelvisQuat(model.left.end))
      const ringBar = new Vector3(1, 0, 0).applyQuaternion(pelvisQuat(model.lamp.hanger))
      const ringMisDeg = Math.acos(Math.min(1, Math.abs(fistBar.dot(ringBar)))) * 180 / Math.PI
      assert.ok(ringMisDeg < 25, `${label} frame ${i}: lantern ring misaligned ${ringMisDeg.toFixed(1)}°`)

      // Right forearm stays within natural radial/ulnar grip plane (no sideways wrist snap)
      const rFore = rH.clone().sub(rE).normalize()
        .applyQuaternion(model.right.end.getWorldQuaternion(new Quaternion()).normalize().invert())
      const rSideDeg = Math.asin(Math.max(-1, Math.min(1, Math.abs(rFore.z)))) * 180 / Math.PI
      assert.ok(rSideDeg < 5, `${label} frame ${i}: right wrist sideways break ${rSideDeg.toFixed(1)}°`)
      assert.ok(rFore.x > 0.5, `${label} frame ${i}: right wrist hyper-extended (fore.x=${rFore.x.toFixed(2)})`)

      // Lantern hangs downward under gravity rather than staying rigidly attached to raised forearm
      const lampVec = world(model.lamp.lamp).sub(world(model.left.end)).normalize()
      assert.ok(lampVec.y < -0.82, `${label} frame ${i}: lantern tilted excessively (y=${lampVec.y.toFixed(2)})`)
    }
  }
})

test('locked sprint keeps the lantern clear of the left leg across all 360 degrees', () => {
  const near = new Vector3()
  for (let deg = 0; deg < 360; deg += 15) {
    const yaw = deg * Math.PI / 180
    const vx = 5.35 * Math.sin(yaw), vz = -5.35 * Math.cos(yaw)
    const duel = new Duel(1, 'watch'), motion = new HeroMotion()
    for (let i = 0; i < 200; i++) {
      const x = vx * i * tick, z = vz * i * tick
      Object.assign(duel.hero, { yaw: 0, x, z, vx, vz })
      Object.assign(duel.fiend, { x, z: z - 3 })
      motion.update(model, duel, i * tick, tick, 0)
      if (i < 90) continue
      const [left] = model.legs
      const lamp = world(model.lamp.lamp)
      const thigh = new Line3(world(left.upper), world(left.lower))
      const shin = new Line3(world(left.lower), world(left.end))
      for (const bone of [thigh, shin]) {
        const d = bone.closestPointToPoint(lamp, true, near).distanceTo(lamp)
        assert.ok(d > 0.21, `${deg}° lantern clearance ${d.toFixed(3)}m`)
      }
    }
  }
})

test('left wrist stays aligned during burst and kneel inspection and transitions smoothly out of sprint', () => {
  // Burst and inspect left wrist alignment
  for (const mode of ['burst', 'kneel']) {
    const duel = new Duel(1, 'roam', () => {})
    const motion = new HeroMotion()
    Object.assign(duel.hero, { x: 0, z: 0, yaw: 0, focus: 3 })
    motion.update(model, duel, 0, tick, 0)
    if (mode === 'burst') duel.command('burst')
    const stepsCount = mode === 'burst' ? Math.round(actions.burst.duration / tick) : 80
    for (let i = 1; i <= stepsCount; i++) {
      duel.step()
      const pa = mode === 'kneel' ? { gesture: Math.max(0, gestureDuration - i * tick), inspect: true } : undefined
      motion.update(model, duel, i * tick, tick, 0, pa)
      duel.events.length = 0
      model.root.updateMatrixWorld(true)
      const lE = localToRoot(model.left.lower), lH = localToRoot(model.left.end)
      const lFore = lH.clone().sub(lE).normalize()
        .applyQuaternion(model.left.end.getWorldQuaternion(new Quaternion()).normalize().invert())
      const deg = Math.acos(Math.max(-1, Math.min(1, lFore.dot(new Vector3(0, -1, 0))))) * 180 / Math.PI
      assert.ok(deg < 4, `${mode} tick ${i}: left wrist bent ${deg.toFixed(1)}°`)
    }
  }

  // Smooth transition from full sprint into attack and roll without hand/weapon teleport
  for (const cmd of ['light', 'heavy', 'burst', 'roll']) {
    const duel = new Duel(1, 'roam', () => {})
    const motion = new HeroMotion()
    Object.assign(duel.hero, { x: 0, z: 0, yaw: 0, focus: 3 })
    let prevAxe, prevLamp
    for (let i = 0; i < 110; i++) {
      if (i === 90) duel.command(cmd)
      duel.step({ right: 0, forward: 1, sprint: i < 90 })
      motion.update(model, duel, duel.elapsed, tick, 0)
      duel.events.length = 0
      const axe = localToRoot(model.axe.edge)
      const lamp = localToRoot(model.lamp.lamp)
      if (i === 90) {
        assert.ok(axe.distanceTo(prevAxe) < 0.14, `${cmd} onset axe jump ${axe.distanceTo(prevAxe).toFixed(3)}`)
        assert.ok(lamp.distanceTo(prevLamp) < 0.08, `${cmd} onset lamp jump ${lamp.distanceTo(prevLamp).toFixed(3)}`)
      }
      prevAxe = axe
      prevLamp = lamp
    }
  }
})

test('left wrist and lantern hanger never flip during combat swings, rolls, or duel intros', () => {
  const sequences = [
    ['light-combo', (d, i) => { if (i === 5 || i === 33 || i === 80) d.command('light') }, 180],
    ['heavy', (d, i) => { if (i === 5) d.command('heavy') }, 130],
    ['sprint-roll', (d, i) => { if (i === 90) d.command('roll'); return { right: 0, forward: 1, sprint: true } }, 170],
    ['heal', (d, i) => { if (i === 5) { d.hero.health = 50; d.command('heal') } }, 110],
  ]

  for (const [label, fn, count] of sequences) {
    const duel = new Duel(1, 'watch', () => {})
    const motion = new HeroMotion()
    Object.assign(duel.hero, { x: 0, z: 0, yaw: 0, focus: 3 })
    Object.assign(duel.fiend, { x: 0, z: -2.2, stun: 10 })
    let prevH, prevL
    for (let i = 0; i < count; i++) {
      const move = fn(duel, i)
      duel.step(move)
      motion.update(model, duel, duel.elapsed, tick, 0)
      duel.events.length = 0
      const qLL = pelvisQuat(model.left.lower)
      const qLE = pelvisQuat(model.left.end)
      const qHg = pelvisQuat(model.lamp.hanger)

      // Left wrist stays forearm-aligned throughout swings and even mid-roll
      const fore = new Vector3(0, -1, 0).applyQuaternion(qLL)
      const hand = new Vector3(0, -1, 0).applyQuaternion(qLE)
      const wristDeg = Math.acos(Math.max(-1, Math.min(1, fore.dot(hand)))) * 180 / Math.PI
      assert.ok(wristDeg < 1, `${label} tick ${i}: left wrist broke ${wristDeg.toFixed(1)}°`)

      // Lantern hanger never hits a branch-cut flip (previously jumped 118-131° in one tick!)
      if (prevH) {
        const dh = prevH.angleTo(qHg) * 180 / Math.PI
        assert.ok(dh < 25, `${label} tick ${i}: lantern hanger snapped ${dh.toFixed(1)}°`)
      }
      if (label === 'sprint-roll' && prevL) {
        const dl = prevL.angleTo(qLE) * 180 / Math.PI
        assert.ok(dl < 25, `${label} tick ${i}: left hand snapped ${dl.toFixed(1)}°`)
      }
      prevH = qHg.clone()
      prevL = qLE.clone()
    }
  }

  // Duel intro (rd salute) remains continuous with no grip or lantern snap
  const introDuel = new Duel(1, 'fiend', () => {})
  const introMotion = new HeroMotion()
  let prevG, prevH
  for (let i = 0; i < 150; i++) {
    introDuel.step()
    introMotion.update(model, introDuel, introDuel.elapsed, tick, 0)
    const qG = pelvisQuat(model.right.end), qH = pelvisQuat(model.lamp.hanger)
    if (prevG) {
      assert.ok(prevG.angleTo(qG) * 180 / Math.PI < 10, `duel intro tick ${i}: grip snapped`)
      assert.ok(prevH.angleTo(qH) * 180 / Math.PI < 10, `duel intro tick ${i}: hanger snapped`)
    }
    prevG = qG.clone()
    prevH = qH.clone()
  }
})

test('walking and sprinting on both stair flights keeps both wrists aligned and lantern clear of legs', () => {
  const near = new Vector3()
  for (const flight of [steps, descent]) {
    for (const yaw of [0, Math.PI]) for (const sprint of [false, true]) {
      const game = new Parish()
      const motion = new HeroMotion()
      game.duel.viewYaw = yaw
      Object.assign(game.hero, { yaw, x: flight.x, z: (flight.z1 + flight.z2) / 2 })
      for (let i = 0; i < 90; i++) {
        game.step({ right: 0, forward: 1, sprint })
        motion.update(model, game.duel, i * tick, tick, 0, game)
        if (i < 20) continue
        model.root.updateMatrixWorld(true)

        const qLL = pelvisQuat(model.left.lower), qLE = pelvisQuat(model.left.end)
        const qRL = pelvisQuat(model.right.lower), qRE = pelvisQuat(model.right.end)
        const lDeg = Math.acos(Math.max(-1, Math.min(1,
          new Vector3(0, -1, 0).applyQuaternion(qLL).dot(new Vector3(0, -1, 0).applyQuaternion(qLE)),
        ))) * 180 / Math.PI
        assert.ok(lDeg < 1, `stairs left wrist bent ${lDeg.toFixed(1)}°`)

        const rFore = new Vector3(0, -1, 0).applyQuaternion(qRL).applyQuaternion(qRE.clone().invert())
        const rSideDeg = Math.asin(Math.max(-1, Math.min(1, Math.abs(rFore.z)))) * 180 / Math.PI
        assert.ok(rSideDeg < 1, `stairs right wrist sideways break ${rSideDeg.toFixed(1)}°`)

        const [left] = model.legs
        const lamp = world(model.lamp.lamp)
        for (const bone of [new Line3(world(left.upper), world(left.lower)), new Line3(world(left.lower), world(left.end))]) {
          const d = bone.closestPointToPoint(lamp, true, near).distanceTo(lamp)
          assert.ok(d > 0.21, `stairs lantern clearance ${d.toFixed(3)}m`)
        }
      }
    }
  }
})
