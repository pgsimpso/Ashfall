import assert from 'node:assert/strict'
import test from 'node:test'
import { Line3, Scene, Texture, Vector3 } from 'three'
import { materials } from '../src/art/materials.ts'
import { Duel } from '../src/game/duel.ts'
import { watchPeriod, watchRounds } from '../src/game/layout.ts'
import { offset } from '../src/game/math.ts'
import { tick } from '../src/game/moves.ts'
import { createWatch } from '../src/view/watchMotion.ts'

const world = joint => joint.getWorldPosition(new Vector3())

function patrol(kind) {
  const duel = Duel.world({ doors: false, sluice: false, lift: -9 })
  const foe = duel.foes.find(f => f.kind === kind)
  const { model, update } = createWatch(new Scene(), materials(() => new Texture()), { value: 0 }, kind === 'choir')
  const draw = (dt, time = duel.elapsed) => update(duel, time, dt, foe.deathTime, foe)
  return { model, duel, foe, draw }
}

function checkPolearm(model) {
  const tip = model.weapon.tip
  const shaft = new Line3(world(tip), tip.localToWorld(new Vector3(0, -2.42, 0)))
  for (const y of [.12, .24, .36, .48]) {
    const ribs = model.chest.localToWorld(new Vector3(0, y, 0))
    assert.ok(shaft.closestPointToPoint(ribs, true, new Vector3()).distanceTo(ribs) > .22)
  }
}

for (const kind of ['watch', 'choir']) {
  test(kind + ' plants each boot through the entire patrol, including braking and pivot steps', () => {
    for (const fps of [30, 60, 120]) {
      const { duel, model, draw } = patrol(kind)
      const plants = [], contacts = new Set()
      let last
      for (let frame = 0; frame < watchPeriod * fps; frame++) {
        for (let i = 0; i < 120 / fps; i++) duel.step()
        const step = draw(1 / fps)
        if (step) contacts.add(step)
        const feet = model.legs.map(leg => world(leg.end))
        assert.ok(Math.min(...feet.map(p => p.y)) < .107, 'lost floor contact at ' + frame / fps)
        for (const [i, p] of feet.entries()) {
          if (last) assert.ok(p.distanceTo(last[i]) * fps < 5, 'boot snapped at ' + frame / fps)
          if (p.y > .1061) plants[i] = null
          else if (!plants[i]) plants[i] = p
          else assert.ok(p.distanceTo(plants[i]) < .003, 'boot slid at ' + frame / fps)
        }
        const tip = model.weapon.tip
        const butt = tip.localToWorld(new Vector3(0, -2.42, 0))
        for (const point of [world(tip), butt]) {
          assert.ok(watchRounds[kind].floor(point) && point.y > .35, 'polearm crossed a wall or floor')
        }
        last = feet
      }
      assert.equal(contacts.size, 2)
    }
  })

  test(kind + ' raises the weapon or staggers after an unseen strike, then resets at a lamp', () => {
    for (const action of ['light', 'heavy']) {
      const { duel, model, draw, foe } = patrol(kind)
      const { yaw } = foe
      // Open from outside critical range so a normal light hit still tests the guard's response.
      Object.assign(duel.hero, offset(foe, yaw, -2.4), { yaw })
      duel.viewYaw = yaw
      draw(0)
      const joints = [model.weapon.tip, model.head, ...model.legs.map(leg => leg.end)]
      const before = joints.map(world)
      duel.command(action)
      for (let frame = 0; frame < 72; frame++) {
        duel.step()
        draw(tick)
        checkPolearm(model)
      }
      assert.ok(foe.health < foe.maxHealth && foe.alerted)
      const height = world(model.weapon.tip).y
      if (action === 'light') assert.ok(height > before[0].y + .5)
      else assert.ok(foe.stun > 0 && height > .1 && height < .5)
      duel.resetWorld()
      // Compare at the same phase of the idle breathing cycle.
      assert.equal(draw(tick, 0), 0)
      joints.forEach((joint, i) => assert.ok(world(joint).distanceTo(before[i]) < .001))
    }
  })

  test(kind + ' keeps the rear spike clear when an ambush or its follow-up kills the guard', () => {
    for (const followUp of [false, true]) {
      const { duel, model, draw, foe } = patrol(kind)
      const frame = () => {
        duel.step()
        duel.step()
        draw(2 * tick)
      }
      for (let t = 0; t < 52; t += 2) frame()
      foe.health = followUp ? 100 : 10
      Object.assign(duel.hero, offset(foe, foe.yaw, -1.97), { yaw: foe.yaw })
      duel.viewYaw = foe.yaw
      duel.command('heavy')
      for (let t = 0; t < 240; t += 2) {
        if (t === 84 && followUp) {
          assert.ok(foe.stun > 0 && foe.health > 0)
          duel.command('light')
        }
        frame()
        checkPolearm(model)
      }
      assert.ok(foe.health === 0 && foe.deathTime > .91)
    }
  })

  test(kind + ' can brace for a visible burst but cannot parry after a surprise hit', () => {
    for (const angle of [0, 1.05]) {
      const { duel, model, draw, foe } = patrol(kind)
      const bearing = foe.yaw + angle
      Object.assign(duel.hero, { x: foe.x + 3 * Math.sin(bearing), z: foe.z - 3 * Math.cos(bearing),
        yaw: bearing + Math.PI })
      duel.viewYaw = duel.hero.yaw
      duel.command('burst')
      for (let frame = 0; frame < 60 && foe.health === foe.maxHealth; frame++) {
        duel.step()
        draw(tick)
      }
      assert.ok(foe.alerted && foe.health < foe.maxHealth)
      const hand = model.pelvis.worldToLocal(world(model.right.end))
      if (angle === 0) assert.ok(hand.y > .24)
      else assert.ok(hand.y < .1)
    }
  })

  test(kind + ' finishes the current footfall smoothly through pursuit or recoil', () => {
    for (const ticks of [1, 2, 4]) {
      for (const action of ['burst', 'heavy']) {
        const { duel, model, draw, foe } = patrol(kind)
        const frame = () => {
          for (let i = 0; i < ticks; i++) duel.step()
          draw(tick * ticks)
          return model.legs.map(leg => world(leg.end))
        }
        // Time the hit so the guard changes velocity just before heel strike.
        const start = action === 'heavy' ? 80 : kind === 'choir' ? 192 : 220
        let last
        for (let t = 0; t < start; t += ticks) last = frame()
        Object.assign(duel.hero, offset(foe, foe.yaw, action === 'heavy' ? -1.97 : -3.5), { yaw: foe.yaw })
        duel.viewYaw = foe.yaw
        duel.command(action)
        let reacted = false
        for (let t = 0; t < 100; t += ticks) {
          const feet = frame()
          if (action === 'heavy' ? foe.stun > 0 : foe.alerted && Math.hypot(foe.vx, foe.vz) > 2) reacted = true
          for (const [i, p] of feet.entries()) {
            assert.ok(p.distanceTo(last[i]) < 8 * tick * ticks, action + ' boot snap at tick ' + (t + ticks))
          }
          last = feet
        }
        assert.ok(reacted, 'missed the patrol transition')
      }
    }
  })
}
