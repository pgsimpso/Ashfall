import assert from 'node:assert/strict'
import test from 'node:test'
import { gestureDuration, newCase, Parish } from '../src/game/parish.ts'
import { still } from '../src/game/duel.ts'
import { attacks, knellDelay, tick } from '../src/game/moves.ts'
import { bearing, distance } from '../src/game/math.ts'
import { waypoint } from '../src/game/wayfinder.ts'
import { evidence, floorAt, lanterns } from '../src/game/layout.ts'

function wait(game, seconds, move = still) {
  for (let i = 0; i < Math.ceil(seconds / tick); i++) game.step(move)
}

test('a hound noticing you preserves the queued action, camera and free movement', () => {
  for (const action of ['roll', 'heal']) {
    const game = new Parish()
    const world = game.duel
    Object.assign(game.hero, { x: 13.8, z: 18.5, health: 50 })
    game.look(.9, 0)
    assert.ok(world.foes.every(f => !f.alerted))
    game.command(action)
    wait(game, .1)
    assert.equal(game.duel, world)
    assert.equal(game.enemy, null)
    assert.equal(world.locked, false)
    assert.equal(world.viewYaw, .9)
    assert.equal(game.hero.action, action)
    assert.deepEqual(world.foes.filter(f => f.alerted), [world.foes[0]])
  }
})

function threatened(game) {
  const d = game.duel
  return game.enemy || d.foes.some(f => f.alerted && d.targetable(f))
}

// Plays with the same controls as the browser. No teleporting, HP edits or
// bypassed gates, even when the route doubles back through a cleared area.
function fight(game) {
  const d = game.duel
  if (d.inWorld) game.acquire()
  assert.equal(d.locked, true)
  const id = d.inWorld ? d.fiend.id : 'bell'
  const h = d.hero
  for (let i = 0; i < 90 / tick && !d.result && game.alive(id); i++) {
    // After an isolated kill the next patrol must be targeted manually.
    if (d.inWorld && !d.locked) game.acquire()
    const f = d.fiend
    const range = distance(h, f)
    let hit = f.attack ? attacks[f.attack].contact - f.time : Infinity
    if (hit < 0 && f.attack === 'knell' && f.phase === 2) hit += knellDelay
    const danger = hit > 0 && hit < 0.86
    if (!h.action && d.hitStop <= 0) {
      if (danger && hit <= 0.21) game.command('roll')
      else if (h.health <= 55 && h.flasks && (!f.attack || hit <= 0)) game.command('heal')
      else if (!danger && h.focus >= 1 && !f.stun && !f.attack && range < 7.3) game.command('burst')
      else if (!danger && range < 2.35 && h.stamina >= 43) game.command('light')
    }
    game.step({ right: !h.action && danger ? 1 : 0, forward: range > 1.7 ? 1 : 0, sprint: false })
  }
  assert.ok(game.defeated.has(id), 'Fight at ' + game.area + ' with ' + d.foes.map(f => f.health) + ' HP left')
  if (id === 'bell') {
    assert.equal(d.result, 'win')
    game.leaveBattle()
  } else {
    assert.equal(d.result, null)
    assert.equal(game.duel, d)
    assert.equal(game.enemy, null)
    assert.ok(d.foes.filter(f => f.id === id).every(f => f.health === 0))
  }
}

function steer(game, target = waypoint(game), sprint = true) {
  assert.ok(target, game.area)
  const angle = bearing(game.hero, target) - game.duel.viewYaw
  game.step({ forward: Math.cos(angle), right: Math.sin(angle), sprint })
}

function pass(game, x, z, sprint = true) {
  const target = { x, z }
  for (let i = 0; i < 10 / tick && distance(game.hero, target) > .35; i++) {
    steer(game, target, sprint)
    assert.equal(game.duel.locked, false)
  }
  assert.ok(distance(game.hero, target) <= .35, 'Unable to pass patrol on the way to ' + x + ', ' + z)
}

function go(game, x, z, fightOnContact = true) {
  const target = { x, z }
  for (let i = 0; i < 15 / tick; i++) {
    if (threatened(game)) {
      if (!fightOnContact) return
      fight(game)
    }
    if (distance(game.hero, target) < 0.075) return
    steer(game, target)
    assert.ok(Number.isFinite(game.height))
  }
  assert.fail('Blocked in ' + game.area + ' at ' + game.hero.x + ', ' + game.hero.z + ' going to ' + x + ', ' + z)
}

function use(game, kind, time = 1.26) {
  assert.equal(game.prompt()?.use, kind)
  game.interact()
  wait(game, time)
}

test('the full investigation covers all patrols, evidence, lift, shortcut and the Bell Keeper', () => {
  const game = new Parish()
  go(game, 0, 1.2)
  use(game, 'door')
  assert.equal(game.file.doors, false)
  assert.equal(floorAt({ x: 0, z: 0 }, game.gates), undefined)
  go(game, 0, 24)
  go(game, -1.45, 24.6)
  use(game, 'clue')
  assert.equal(game.hero.flasks, 4)
  go(game, 0, 19)
  go(game, 25, 19)
  assert.ok(game.defeated.has('road'))
  go(game, 25, -8)
  go(game, 22, -8.5)
  use(game, 'rest')
  assert.equal(game.file.rest, 1)
  assert.equal(game.defeated.size, 0)
  go(game, 44, -8)
  go(game, 44, -21.5)
  assert.ok(game.defeated.has('east'))
  go(game, 46, -21.5)
  use(game, 'clue')
  assert.equal(game.duel.axePower, 1.2)
  go(game, 44, -24)
  go(game, 25, -24)
  go(game, 25, -42)
  assert.equal(game.file.fiend, true)
  assert.equal(floorAt({ x: 12, z: -42 }, game.gates), undefined)
  go(game, 18.6, -42)
  use(game, 'gate')
  go(game, 0, -42)
  use(game, 'lift', 4)
  assert.equal(game.height, 0)
  go(game, -19.8, -42)
  go(game, -19.8, -33)
  go(game, -21.6, -33)
  use(game, 'clue')
  assert.equal(game.file.clues, 7)
  go(game, -19.8, -33)
  go(game, -19.8, -4.5)
  assert.ok(game.defeated.has('west'))
  go(game, 0, -4.5)
  go(game, 0, -1.2)
  use(game, 'door')
  assert.equal(game.file.doors, true)
  go(game, 0, 32)
  assert.equal(game.area, 'street')
  go(game, 0, -4.5)
  go(game, 3, -4.5)
  use(game, 'rest')
  assert.equal(game.file.rest, 2)
  go(game, 0, -6.9)
  use(game, 'veil')
  assert.equal(game.gates.veil, true)
  go(game, 0, -17, false)
  assert.equal(game.gates.veil, false)
  wait(game, 40)
  assert.equal(game.duel.result, 'lose')
  game.respawn()
  assert.equal(game.file.deaths, 1)
  assert.equal(game.hero.flasks, 4)
  assert.equal(game.alive('fiend'), false)
  assert.equal(game.gates.doors, true)
  go(game, 0, -6.9)
  use(game, 'veil')
  go(game, 0, -23)
  assert.equal(game.file.bell, true)
  assert.equal(game.gates.veil, true)
  go(game, 0, -31.6)
  use(game, 'altar')
})

test('sprinting past the pack allows a lantern rest without a kill or a lock', () => {
  const game = new Parish()
  const world = game.duel
  pass(game, 0, 15)
  pass(game, 25, 15)
  assert.ok(world.foes.some(f => f.alerted))
  pass(game, 25, -8)
  pass(game, 22, -8)
  assert.equal(game.duel, world)
  assert.ok(world.foes.every(f => f.health === f.maxHealth))
  assert.equal(world.result, null)
  use(game, 'rest')
  assert.equal(game.file.rest, 1)
  assert.ok(game.duel.foes.every(f => !f.alerted))
})

test('the wheel and service lift work with the Ash Fiend still alive', () => {
  const game = new Parish({ ...newCase(), rest: 1 })
  const world = game.duel
  const fiend = world.foes.find(f => f.id === 'fiend')
  pass(game, 25, -35)
  pass(game, 18.4, -40)
  assert.equal(fiend.alerted, true)
  assert.equal(world.locked, false)
  use(game, 'gate', 0)
  pass(game, 0, -42)
  use(game, 'lift', 4)
  assert.equal(game.height, 0)
  assert.equal(game.file.sluice, true)
  assert.equal(game.file.fiend, false)
  assert.equal(game.duel, world)
  assert.equal(world.result, null)
  assert.equal(fiend.health, fiend.maxHealth)
})

test('the diver follows past the evidence and can share a fight with the Ash Fiend', () => {
  const game = new Parish({ ...newCase(), rest: 1 })
  const world = game.duel
  const diver = world.foes.find(f => f.id === 'east')
  pass(game, 44, -8)
  pass(game, 47, -12)
  pass(game, 47, -21)
  assert.ok(diver.alerted)
  use(game, 'clue')
  assert.equal(game.clueCount, 1)
  pass(game, 44, -24)
  pass(game, 25, -24, false)
  pass(game, 25, -37, false)
  assert.equal(game.area, 'cistern')
  assert.equal(game.duel, world)
  game.acquire()
  assert.equal(world.locked, true)
  assert.equal(world.fiend.id, 'fiend')
  assert.ok(world.fiend.alerted)
  world.cycleTarget(1)
  assert.equal(world.fiend, diver)
  assert.ok(diver.alerted)
  assert.equal(game.enemy, null)
})

test('kneeling turns to face the lamp or evidence and releases control on standing', () => {
  const game = new Parish()
  go(game, -1.5, 32.8)
  game.command('light')
  game.interact()
  assert.equal(game.gesture, 0, 'a queued attack takes priority')
  wait(game, .6)
  for (const target of [lanterns[0], evidence[0]]) {
    if (target === evidence[0]) go(game, -1.45, 24.6)
    const { x, z } = game.hero
    game.interact()
    assert.equal(game.gesture, gestureDuration)
    game.command('roll')
    const stride = { ...still, right: 1 }
    wait(game, .5, stride)
    assert.equal(game.inspecting, target === evidence[0] ? 0 : null)
    assert.ok(Math.cos(game.hero.yaw - bearing(game.hero, target)) > .999)
    assert.equal(distance(game.hero, { x, z }), 0)
    assert.equal(game.prompt(), null)
    wait(game, gestureDuration - .5)
    assert.equal(game.inspect, false)
    game.step(stride)
    assert.ok(distance(game.hero, { x, z }) > 0)
  }
})

test('sprinting into the rising sluice or swinging shortcut waits for clearance', () => {
  const game = new Parish({ ...newCase(), rest: 1, fiend: true })
  go(game, 25, -42)
  go(game, 15.5, -42)
  use(game, 'gate', 0)
  const left = { right: -1, forward: 0, sprint: true }
  wait(game, .3, left)
  assert.ok(game.sluiceProgress > 0 && game.sluiceProgress < .5)
  assert.ok(game.hero.x > 15.25)
  wait(game, .35, left)
  assert.ok(game.hero.x < 14.7)
  wait(game, 3.5, left)
  assert.equal(game.area, 'lift')
  assert.ok(game.hero.x >= -1.76 && game.hero.x < -1.7, 'pack clears the west wall below the landing')
  use(game, 'lift', 4)
  wait(game, 1, { ...still, forward: 1 })
  assert.equal(game.area, 'gallery')

  const shortcut = new Parish({ ...game.file, rest: 2 })
  go(shortcut, 0, -1.1)
  use(shortcut, 'door', 0)
  assert.ok(new Parish(shortcut.file).gates.doors, 'reload keeps the shortcut unlocked')
  const back = { right: 0, forward: -1, sprint: true }
  wait(shortcut, .8, back)
  assert.ok(shortcut.hero.z <= -.58)
  wait(shortcut, .4, back)
  assert.ok(shortcut.hero.z > 0)
  wait(shortcut, .7, { right: 1, forward: 0, sprint: true })
  assert.ok(shortcut.hero.x > 1.75 && shortcut.hero.x <= 1.88, 'open leaf blocks sidestepping through it')
  go(shortcut, 1, 4)
  go(shortcut, 3.6, 4)
  go(shortcut, 3.6, 1.75)
  for (let i = 0; i < 4 / tick && shortcut.hero.z > 0; i++) steer(shortcut)
  assert.ok(shortcut.hero.z <= 0, 'compass routes around the open leaf')
})

test('fences and the parked engine block walking and rolling', () => {
  const game = new Parish()
  go(game, 0, 27)
  game.command('roll')
  for (let i = 0; i < 240; i++) game.step({ ...still, right: -1 })
  assert.ok(game.hero.x > -3.36)
  assert.equal(game.height, -3)
  go(game, 0, 17)
  for (let i = 0; i < 800; i++) game.step({ ...still, right: -1 })
  assert.ok(game.hero.x >= -10)
  assert.equal(game.area, 'street')
})

test('steering by the compass alone leads from the engine through the shortcut to the bell', () => {
  const game = new Parish()
  const path = new Set()
  for (let i = 0; i < 110 / tick; i++) {
    path.add(game.area)
    if (game.enemy === 'bell') break
    if (threatened(game)) {
      fight(game)
      continue
    }
    const use = game.prompt()?.use
    if (use === 'door' || use === 'gate' || use === 'veil' || (use === 'lift' && game.height < 0)) {
      game.interact()
      if (use === 'lift') wait(game, 4)
      continue
    }
    steer(game)
  }
  assert.equal(game.enemy, 'bell', 'Stopped at ' + game.area + ' ' + game.hero.x + ', ' + game.hero.z)
  assert.ok(game.gates.doors)
  for (const area of ['street', 'quay', 'intake', 'bridge', 'cistern', 'lift', 'gallery', 'porch', 'nave']) {
    assert.ok(path.has(area), area)
  }
  assert.equal(waypoint(game), null)
  assert.equal(game.clueCount, 0)
  fight(game)
  assert.ok(game.file.bell, 'can finish without optional evidence')
})
