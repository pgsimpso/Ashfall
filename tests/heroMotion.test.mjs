import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, Line3, MeshStandardMaterial, Texture, Vector3 } from 'three'
import { investigator } from '../src/art/investigator.ts'
import { materials } from '../src/art/materials.ts'
import { Duel } from '../src/game/duel.ts'
import { offset } from '../src/game/math.ts'
import { actions, backstabRelease, tick } from '../src/game/moves.ts'
import { gestureDuration, Parish } from '../src/game/parish.ts'
import { descent, steps } from '../src/game/stairs.ts'
import { HeroMotion } from '../src/view/heroMotion.ts'
import { createWatch } from '../src/view/watchMotion.ts'

// Use the actual limbs, equipment and mantle without loading decal textures.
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
const world = group => group.getWorldPosition(new Vector3())

test('the axe stays in the Watchman’s back as he buckles, then comes free', () => {
  for (const choir of [false, true]) {
    const d = Duel.world({ doors: false, sluice: true, lift: 0 })
    const foe = d.foes.find(f => f.kind === (choir ? 'choir' : 'watch'))
    const guard = createWatch(new Group(), materials(() => new Texture()), { value: 0 }, choir)
    const motion = new HeroMotion(), yaw = foe.yaw + .3
    Object.assign(d.hero, offset(foe, yaw, -1.76), { yaw })
    if (choir) d.axePower = 1.2
    d.command('light')
    let planted, highest = 0, lowest = Infinity
    for (let i = 0; i < 60; i++) {
      d.step()
      d.step()
      motion.update(model, d, d.elapsed, 2 * tick, 0)
      guard.update(d, d.elapsed, 2 * tick, foe.deathTime, foe)
      d.events.length = 0
      const t = d.hero.time
      const blade = guard.model.chest.worldToLocal(world(model.axe.edge))
      if (t >= actions.backstab.contact && t < backstabRelease - .025) {
        assert.ok(Math.abs(blade.x) < .16 && blade.z > 0 && blade.z < .2, 'blade lost contact at ' + t)
        assert.ok(blade.y > .29 && blade.y < .55)
        const height = world(guard.model.head).y
        highest = Math.max(highest, height)
        lowest = Math.min(lowest, height)
        planted ??= model.legs.map(leg => world(leg.end))
        model.legs.forEach((leg, j) => assert.ok(world(leg.end).distanceTo(planted[j]) < .005))
      }
      if (t > backstabRelease + .1) assert.ok(blade.z > .6)
    }
    assert.ok(highest - lowest > .12)
  }
})

test('the investigator takes a knee and brings the lamp forward to inspect evidence', () => {
  const duel = new Duel(1, 'roam')
  Object.assign(duel.hero, { x: 0, z: 0, yaw: 0 })
  const motion = new HeroMotion()
  for (const inspect of [false, true]) {
    motion.update(model, duel, 0, tick, 0, { gesture: gestureDuration / 2, inspect })
    const lamp = world(model.lamp.lamp)
    assert.ok(world(model.legs[1].lower).y < 0.13)
    assert.ok(Math.abs(world(model.legs[0].end).y - 0.106) < 0.001)
    assert.ok(lamp.y > 0.21 && lamp.y < 0.34)
    assert.ok(inspect ? lamp.z < -0.74 : lamp.z > -0.5)
    assert.ok(world(model.axe.edge).y > 0)
  }
  motion.update(model, duel, gestureDuration, tick, 0)
  assert.ok(world(model.pelvis).y > 0.9)
})

test('both boots stay planted through ground contact at walking and sprint speeds', () => {
  for (const sprint of [false, true]) {
    const duel = new Duel(1, 'roam', () => {})
    const motion = new HeroMotion()
    const stride = () => {
      duel.step({ right: 0, forward: 1, sprint })
      motion.update(model, duel, duel.elapsed, tick, 0)
    }
    for (let i = 0; i < 100; i++) stride()
    const sides = new Set()
    for (let i = 0; i < 90; i++) {
      stride()
      const side = motion.gait.step
      if (!side) continue
      sides.add(side)
      const boot = model.legs[side > 0 ? 1 : 0].end
      const plant = world(boot)
      for (let j = 0; j < 12; j++) {
        stride()
        assert.ok(world(boot).distanceTo(plant) < 0.003)
      }
    }
    assert.equal(sides.size, 2)
  }
})

test('a short analog stride stays grounded at partial speed on both sides', () => {
  const speed = 1.1
  for (const fps of [30, 60, 120]) {
    const duel = new Duel(1, 'roam')
    const motion = new HeroMotion()
    const planted = new Set()
    let support
    for (let i = 0; i < fps * 3; i++) {
      Object.assign(duel.hero, { yaw: 0, z: -speed * i / fps, vz: -speed })
      motion.update(model, duel, i / fps, 1 / fps, 0)
      if (i < fps) continue
      const ankles = model.legs.map(leg => world(leg.end))
      assert.ok(Math.min(...ankles.map(a => a.y)) < .121)
      if (motion.gait.step) {
        const side = motion.gait.step > 0 ? 1 : 0
        planted.add(side)
        support = { side, at: i, anchor: ankles[side] }
      }
      if (support && i - support.at < fps * .4) {
        assert.ok(ankles[support.side].distanceTo(support.anchor) < .003)
      }
    }
    assert.equal(planted.size, 2)
  }
})

test('locked sprints keep opposite boots apart and swing the lantern outside the knee', () => {
  const near = new Vector3()
  for (const degrees of [0, 10, 120, 300]) {
    const yaw = degrees * Math.PI / 180
    const vx = 5.35 * Math.sin(yaw), vz = -5.35 * Math.cos(yaw)
    const duel = new Duel(1, 'watch'), motion = new HeroMotion()
    for (let i = 0; i < 240; i++) {
      const x = vx * i * tick, z = vz * i * tick
      Object.assign(duel.hero, { yaw: 0, x, z, vx, vz })
      Object.assign(duel.fiend, { x, z: z - 3 })
      motion.update(model, duel, i * tick, tick, 0)
      if (i < 90) continue
      const [left, right] = model.legs
      assert.ok(world(left.end).distanceTo(world(right.end)) > .16, degrees + '° ankle separation')
      const lamp = world(model.lamp.lamp)
      const thigh = new Line3(world(left.upper), world(left.lower))
      const shin = new Line3(world(left.lower), world(left.end))
      for (const bone of [thigh, shin]) {
        assert.ok(bone.closestPointToPoint(lamp, true, near).distanceTo(lamp) > .21, degrees + '° lantern')
      }
    }
  }
})

test('boots land on the actual treads walking up, down and across each flight', () => {
  for (const flight of [steps, descent]) for (const yaw of [0, Math.PI, Math.PI / 2]) {
    const game = new Parish()
    const motion = new HeroMotion()
    game.duel.viewYaw = yaw
    Object.assign(game.hero, { yaw, x: flight.x - 1.6 * Math.sin(yaw), z: (flight.z1 + flight.z2) / 2 })
    const planted = new Set()
    for (let i = 0; i < 120; i++) {
      game.step({ right: 0, forward: 1, sprint: false })
      motion.update(model, game.duel, i * tick, tick, 0, game)
      if (i < 33) continue
      const edge = world(model.axe.edge)
      assert.ok(edge.y + game.height > flight.height(edge.z), 'axe struck a tread')
      for (const [index, leg] of model.legs.entries()) {
        const side = 2 * index - 1
        let gap = Infinity
        for (const z of [-.206, .075]) {
          const sole = leg.end.localToWorld(new Vector3(0, -.106, z))
          gap = Math.min(gap, sole.y + game.height - flight.height(sole.z))
        }
        assert.ok(gap > -.013, 'boot passed through a tread')
        if (motion.gait.step === side) {
          assert.ok(gap < .018, 'footfall above the tread')
          planted.add(side)
        }
      }
    }
    assert.equal(planted.size, 2)
  }
})

test('sprinting from a tread onto a landing never drops the ankle a full riser in a tick', () => {
  for (const [flight, yaw, ticks] of [[steps, Math.PI, 145], [descent, -Math.PI / 8, 32]]) {
    const game = new Parish()
    const motion = new HeroMotion()
    game.duel.viewYaw = yaw
    Object.assign(game.hero, { yaw, x: flight.x, z: (flight.z1 + flight.z2) / 2 })
    let last
    for (let i = 0; i < ticks; i++) {
      game.step({ right: 0, forward: 1, sprint: true })
      motion.update(model, game.duel, i * tick, tick, 0, game)
      const boot = model.legs[1].end
      const ankle = world(boot)
      ankle.y += game.height
      if (last) {
        assert.ok(Math.abs(ankle.y - last.y) < .1)
        assert.ok(Math.abs(ankle.z - last.z) < .12)
      }
      for (const z of [-.206, .075]) {
        const sole = boot.localToWorld(new Vector3(0, -.106, z))
        assert.ok(sole.y + game.height > flight.height(sole.z) - .006)
      }
      last = ankle
    }
  }
})

test('a sprinting boot leaves the tread smoothly between rendered frames', () => {
  for (const flight of [descent, steps]) for (const yaw of [0, Math.PI]) {
    const game = new Parish(), motion = new HeroMotion()
    game.duel.viewYaw = yaw
    const middle = (flight.z1 + flight.z2) / 2
    Object.assign(game.hero, { yaw, x: flight.x, z: middle + Math.cos(yaw) * 2.325 })
    const previous = []
    for (let frame = 0; frame < 51; frame++) {
      for (let i = 0; i < 2; i++) game.step({ right: 0, forward: 1, sprint: true })
      motion.update(model, game.duel, frame / 60, 1 / 60, 0, game)
      for (const [i, leg] of model.legs.entries()) {
        const ankle = world(leg.end)
        ankle.y += game.height
        if (previous[i]) {
          const travel = ankle.distanceTo(previous[i])
          assert.ok(travel < .24, 'boot jumped ' + travel + ' m in a frame')
        }
        previous[i] = ankle
      }
    }
  }
})

test('buffered swings and dodge continue from the last pose without crossing the air pack', () => {
  const duel = new Duel(1, 'roam', () => {})
  const motion = new HeroMotion()
  const cloth = model.chest.children.find(child => child.isMesh && child.material.vertexColors)
  const vertices = cloth.geometry.getAttribute('position')
  const moves = []
  for (let i = 0; i < 220; i++) {
    if ([2, 30, 80].includes(i)) duel.command('light')
    if (i === 140) duel.command('roll')
    // The roll now travels over 13 cm on its first simulation tick. Measure
    // the motion of the axe relative to its wielder.
    const previous = world(model.axe.edge).sub(world(model.root))
    duel.step()
    motion.update(model, duel, 1200 + duel.elapsed, tick, 0)
    if (duel.events.some(event => event.kind === 'action')) {
      moves.push(duel.hero.action)
      assert.ok(world(model.axe.edge).sub(world(model.root)).distanceTo(previous) < 0.13, duel.hero.action)
    }
    for (let v = 0; v < vertices.count; v++) {
      assert.ok(vertices.getX(v) < -0.1 || vertices.getZ(v) >= 0.47)
    }
    duel.events.length = 0
  }
  assert.deepEqual(moves, ['light', 'return', 'cleave', 'roll'])
})

test('the axe cuts across the target on the hit frame while the leading boot takes the weight', () => {
  for (const target of [false, true]) for (const command of ['light', 'heavy']) {
    const duel = new Duel(1, target ? 'fiend' : 'roam', () => {})
    const motion = new HeroMotion()
    Object.assign(duel.hero, { x: 0, z: 0, yaw: 0 })
    Object.assign(duel.fiend, { x: 0, z: -2.1, stun: 5 })
    duel.elapsed = 5
    motion.update(model, duel, 0, tick, 0)
    const strikes = new Set()
    let plant, previous = world(model.axe.edge)
    for (let i = 0; i < 196; i++) {
      if (!i || command === 'light' && [28, 78].includes(i)) duel.command(command)
      duel.step()
      motion.update(model, duel, duel.elapsed, tick, 0)
      const { action, time } = duel.hero
      const edge = world(model.axe.edge)
      if (action && time >= actions[action].contact - 1e-6) {
        const boot = world(model.legs[action === 'return' ? 0 : 1].end)
        if (!strikes.has(action)) {
          strikes.add(action)
          plant = boot
          const dx = edge.x - previous.x, dy = edge.y - previous.y
          if (action === 'light') assert.ok(dx < -.1)
          else if (action === 'return') assert.ok(dx > .1)
          else assert.ok(dy < -.1)
          const reach = duel.hero.z - edge.z
          assert.ok(Math.abs(edge.x) < .15 && edge.y > .8 && edge.y < 1.3, action)
          assert.ok(target ? reach > 1 && reach < 1.4 : reach > 1.5, action)
        }
        if (time < actions[action].contact + .09) {
          assert.ok(boot.distanceTo(plant) < .004, action)
          assert.ok(Math.abs(boot.y - .106) < .001)
        }
      }
      previous = edge
      duel.events.length = 0
    }
    assert.deepEqual([...strikes], command === 'heavy' ? ['heavy'] : ['light', 'return', 'cleave'])
    assert.equal(duel.stats.hits, target ? strikes.size : 0)
  }
})

test('a forward dive trails one leg, rolls low over the back and lands on separate boots', () => {
  const duel = new Duel(1, 'roam', () => {})
  const motion = new HeroMotion()
  Object.assign(duel.hero, { x: 0, z: 0, yaw: 0 })
  motion.update(model, duel, 0, tick, 0)
  duel.command('roll')
  const frames = []
  for (let i = 0; i < 48; i++) {
    duel.step({ right: 0, forward: 1, sprint: false })
    motion.update(model, duel, duel.elapsed, tick, 0)
    const [lead, rear] = model.legs.map(leg => world(leg.end))
    frames.push({ hip: world(model.pelvis).y, lead, rear })
    duel.events.length = 0
  }
  assert.ok(frames[6].rear.z - frames[6].lead.z > .24)
  assert.ok(Math.min(...frames.map(f => f.hip)) < .34)
  assert.ok(frames[25].rear.y < .19 && frames[25].lead.y > .36)
  assert.ok(frames[37].lead.y < .11 && frames[37].rear.y > .14)
  assert.ok(frames.at(-1).hip > .9)
})

test('an interruption at the end of a roll freezes the pose, then braces above the stair treads', () => {
  for (const flight of [steps, descent]) {
    const game = new Parish()
    const { duel, hero } = game
    const motion = new HeroMotion()
    for (const foe of duel.foes) foe.health = 0
    duel.viewYaw = Math.PI
    Object.assign(hero, { x: flight.x, z: (flight.z1 + flight.z2) / 2, yaw: duel.viewYaw })
    game.command('roll')
    const parts = [model.axe.edge, model.head, ...model.legs.map(leg => leg.end)]
    let frozen, hit = false
    for (let i = 0; i < 90; i++) {
      if (i === 35) {
        frozen = parts.map(node => world(node).sub(world(model.root)))
        duel.waves.push({ x: hero.x, z: hero.z - .41, radius: .41, hit: false, foe: duel.fiend })
      }
      game.step({ right: 0, forward: 1, sprint: false })
      motion.update(model, duel, i * tick, tick, 0, game)
      if (hero.action === 'hurt') {
        hit = true
        if (!hero.time) {
          parts.forEach((node, j) => assert.ok(world(node).sub(world(model.root))
            .distanceTo(frozen[j]) < .005))
        }
        for (const leg of model.legs) for (const z of [-.206, .075]) {
          const sole = leg.end.localToWorld(new Vector3(0, -.106, z))
          assert.ok(sole.y + game.height > flight.height(sole.z) - .006)
        }
      }
      duel.events.length = 0
    }
    assert.ok(hit)
  }
})

// The low point moves from the blade to the pommel loop on diagonal rolls.
const solids = []
for (const group of [model.right.end, model.head]) {
  group.traverse(child => {
    if (child.isMesh && !child.material.transparent) solids.push(child)
  })
}

function clearance(flight, ground = 0) {
  model.root.updateMatrixWorld(true)
  const vertex = new Vector3()
  let lowest = Infinity
  for (const mesh of solids) {
    const points = mesh.geometry.getAttribute('position')
    for (let j = 0; j < points.count; j++) {
      vertex.fromBufferAttribute(points, j).applyMatrix4(mesh.matrixWorld)
      const floor = flight ? flight.height(vertex.z) - ground : 0
      lowest = Math.min(lowest, vertex.y - floor)
    }
  }
  return lowest
}

test('the entire axe and helmet clear the floor in each dodge direction', () => {
  for (let i = 0; i < 16; i++) {
    const yaw = i * Math.PI / 8
    const duel = new Duel(1, 'roam')
    duel.hero.yaw = 0
    const motion = new HeroMotion()
    duel.command('roll')
    do {
      duel.step({ right: Math.sin(yaw), forward: Math.cos(yaw), sprint: false })
      motion.update(model, duel, duel.elapsed, tick, 0)
      const lowest = clearance()
      assert.ok(lowest > 0 && Number.isFinite(lowest), 'ground contact at ' + i * 22.5 + ' degrees')
      duel.events.length = 0
    } while (duel.hero.action)
  }
})

test('the axe pommel clears the ribs and knees when a dodge or hit interrupts a cross-body swing', () => {
  for (const interrupt of ['roll', 'hurt', 'collapse']) {
    const duel = new Duel(1, interrupt === 'roll' ? 'roam' : 'fiend', () => {})
    duel.elapsed = 4
    duel.fiend.stun = 2
    const motion = new HeroMotion()
    const h = duel.hero
    if (interrupt === 'collapse') h.health = 1
    let endTime = 0, reacted = false
    motion.update(model, duel, 0, tick, 0)
    duel.command('light')
    for (let i = 0; i < 74; i++) {
      if (interrupt === 'roll' && i === 42) duel.command('roll')
      if (interrupt !== 'roll' && i === 34) {
        duel.waves.push({ x: h.x, z: h.z - .41, radius: .41, hit: false, foe: duel.fiend })
      }
      duel.step(i >= 42 ? { right: .707, forward: .707, sprint: false } : undefined)
      motion.update(model, duel, i * tick, tick, endTime)
      if (duel.result) endTime += tick
      duel.events.length = 0
      if (h.action !== 'roll' && h.action !== 'hurt') continue
      reacted = true
      // Centre of the iron knob on the handle, with clearance for its radius.
      const knob = model.right.end.localToWorld(new Vector3(-.035, -.239, 0))
      const { x, y, z } = model.chest.worldToLocal(knob.clone())
      const spine = Math.max(.105, Math.min(.464, y))
      assert.ok(Math.hypot(x, y - spine, z) > .14, interrupt + ' through chest at ' + i)
      for (const leg of model.legs) assert.ok(knob.distanceTo(world(leg.lower)) > .095, interrupt + ' through knee at ' + i)
    }
    assert.ok(reacted, interrupt)
    assert.equal(duel.result === 'lose', interrupt === 'collapse')
  }
})

test('the final collapse settles on the knees with the axe flat and the lantern above the floor', () => {
  const duel = new Duel()
  const motion = new HeroMotion()
  motion.update(model, duel, 0, tick, 0)
  duel.hero.health = 1
  duel.waves.push({ x: duel.hero.x, z: duel.hero.z - .3, radius: .3, hit: false, foe: duel.fiend })
  duel.step()
  assert.equal(duel.result, 'lose')
  for (let i = 0; i <= 90; i++) {
    motion.update(model, duel, i / 60, 1 / 60, i / 60)
    duel.events.length = 0
    assert.ok(clearance() > 0)
    assert.ok(world(model.lamp.lamp).y > .116)
    for (const leg of model.legs) {
      const toe = leg.end.localToWorld(new Vector3(0, -.106, -.213))
      assert.ok(toe.y >= -.004)
    }
  }
  assert.ok(world(model.axe.edge).y < .112)
  assert.ok(world(model.head).y < .65)
})

test('heavy swings, chained cleaves and rolls clear the treads on both flights', () => {
  for (const flight of [steps, descent]) {
    const uphill = flight.rise > 0 ? Math.PI : 0
    for (const yaw of [uphill, uphill + Math.PI / 4, Math.PI / 2, uphill + Math.PI]) {
      for (const command of ['heavy', 'light', 'roll']) {
        const game = new Parish()
        const motion = new HeroMotion()
        game.duel.viewYaw = yaw
        Object.assign(game.hero, { x: flight.x, z: (flight.z1 + flight.z2) / 2, yaw })
        const moves = new Set()
        let closest = Infinity
        for (let i = 0; i < 160; i++) {
          if (!i || (command === 'light' && (i === 28 || i === 78))) game.command(command)
          game.step({ right: 0, forward: 1, sprint: false })
          if (!game.hero.action) break
          moves.add(game.hero.action)
          motion.update(model, game.duel, i * tick, tick, 0, game)
          game.duel.events.length = 0
          const gap = clearance(flight, game.height)
          assert.ok(gap > 0, `${game.hero.action} at ${i} on flight ${flight.x}, yaw ${yaw}, gap ${gap}`)
          const { action, time } = game.hero
          if ((action === 'heavy' || action === 'cleave') && time > actions[action].contact) {
            closest = Math.min(closest, gap)
          }
        }
        assert.deepEqual([...moves], command === 'light' ? ['light', 'return', 'cleave'] : [command])
        if (yaw === uphill && command !== 'roll') assert.ok(closest < .2, 'uphill strike stopped too high')
      }
    }
  }
})
