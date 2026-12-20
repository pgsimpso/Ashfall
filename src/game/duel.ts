import { angleDelta, bearing, clamp, distance, offset, ramp, type Point } from './math.ts'
import { watchAttack, watchBlocks, watchSpacing, watchStats } from './watch.ts'
import {
  areaAt, constrain, enemies, floorAt, houndRounds, patrolPeriod, roadPack, watchPeriod, watchRounds,
  type EnemyId, type GateState,
} from './layout.ts'
import { nextStep, visible } from './navigation.ts'
import {
  actions, arena, attacks, knellDelay, comboWindow, flaskHealth, isRing, maxFlasks, maxFocus, rollEnd, rollStart, staggerDuration, tick,
  type Action, type Command, type Attack,
} from './moves.ts'

export type Move = { right: number; forward: number; sprint: boolean }
export type Opponent = keyof typeof profiles | 'roam'
type Boundary = (body: Point, before: Point) => void
export const still: Move = { right: 0, forward: 0, sprint: false }

export type Cue = { foe?: Foe } & (
  | { kind: 'action'; action: Action }
  | { kind: 'warning' | 'impact'; attack: Attack; at: Point }
  | { kind: 'strike'; action: Action; damage: number; at: Point }
  | { kind: 'miss' | 'burst' | 'heal' | 'evade' | 'damage' | 'stagger' | 'rage' | 'down' | 'win' | 'lose'; at: Point }
  | { kind: 'blocked'; reason: 'stamina' | 'flasks' | 'focus' | 'healthy' }
)

export interface Wave extends Point {
  foe: Foe
  radius: number
  hit: boolean
}

function body(x: number, z: number, yaw: number) {
  return { x, z, yaw, vx: 0, vz: 0, pushX: 0, pushZ: 0 }
}
type Body = ReturnType<typeof body>

function move(body: Body, yaw: number, length: number) {
  body.x += Math.sin(yaw) * length
  body.z -= Math.cos(yaw) * length
}

function recoil(body: Body, source: Point, force: number) {
  const yaw = bearing(source, body)
  body.pushX = Math.sin(yaw) * force
  body.pushZ = -Math.cos(yaw) * force
}

function keepInside(body: Point) {
  body.x = clamp(body.x, -arena.x, arena.x)
  body.z = clamp(body.z, -arena.z, arena.z)
}

function applyRecoil(actor: Body, before: Point, boundary: Boundary) {
  actor.x += actor.pushX * tick
  actor.z += actor.pushZ * tick
  actor.pushX *= 0.92
  actor.pushZ *= 0.92
  boundary(actor, before)
}

function velocity(actor: Body, before: Point) {
  actor.vx = (actor.x - before.x) / tick
  actor.vz = (actor.z - before.z) / tick
}

function face(body: Body, target: Point, speed: number) {
  const dy = angleDelta(body.yaw, bearing(body, target))
  body.yaw += clamp(dy, -speed * tick, speed * tick)
}

function position(p: Point): Point {
  return { x: p.x, z: p.z }
}

const profiles = {
  watch: watchStats('watch'),
  choir: watchStats('choir'),
  hound: { hp: 108, speed: 3.35, clearance: 1.87, regular: true },
  fiend: { hp: 680, speed: 1.78, clearance: 1.17, regular: false },
  bell:  { hp: 860, speed: 1.78, clearance: 1.39, regular: false },
}
const isGuard = (kind: Opponent) => kind === 'watch' || kind === 'choir'
const swingArc = 1.25

// Return strikes and the half-health transition can never open a combo.
type Opening = Exclude<Attack, 'return' | 'rage'>
const startRange: Record<Opening, number> = {
  slam: 3.7, sweep: 3.13, leap: 7.3, nova: 7.2, jab: 2.78,
  harpoon: 6.75, hook: 4.35,
  pounce: 5.9, maul: 2.68, tail: 2.9, lash: 6, reap: 4.05, knell: 7.2,
}
const pattern: Opening[] = ['slam', 'sweep', 'slam', 'nova', 'sweep', 'leap']
const enraged: Opening[] = ['sweep', 'leap', 'nova', 'slam', 'sweep', 'nova', 'leap']
const bells: Opening[] = ['lash', 'reap', 'knell', 'lash', 'sweep']
const tolling: Opening[] = ['reap', 'knell', 'lash', 'knell', 'sweep', 'leap']
const commitment = (attack: Attack) => attack === 'leap' ? 0.72 :
  attack === 'pounce' || attack === 'harpoon' ? 0.48 : 0.33

type Spawn = Point & { yaw: number }
const solo = [{ x: 0.22, z: -2.25, yaw: Math.PI + 0.14 }]

type Species = keyof typeof profiles
const ids: Record<Species, EnemyId> = { hound: 'road', watch: 'east', choir: 'west', fiend: 'fiend', bell: 'bell' }
const patrols = [
  ...roadPack.map((home, slot) => ({ home, slot, kind: enemies.road.kind })),
  ...[enemies.east, enemies.west, enemies.fiend].map(home => ({ home, slot: 0, kind: home.kind })),
]

function makeFoe(kind: Species, home: Spawn, slot: number, level: number, alerted: boolean) {
  const { x, z, yaw } = home
  const health = profiles[kind].hp + (level - 1) * 145
  const cooldown = kind === 'hound' ? 0.24 + slot * 0.58 : 0.55
  return {
    kind, id: ids[kind], slot, home, alerted, memory: 0,
    ...body(x, z, yaw), health, maxHealth: health, attack: null as Attack | null,
    time: 0, cooldown, stride: 0, stun: 0, poise: 0, flinch: 0,
    phase: 1, sequence: 0, followUp: false, deathTime: 0,
  }
}
export type Foe = ReturnType<typeof makeFoe>

function patrol(f: Foe, route: readonly (Spawn & { leave: number })[], time: number, pace: number, turnRate: number) {
  const target = route.find(stop => time < stop.leave) ?? route[0]
  const gap = distance(f, target)
  const heading = gap > .0001 ? bearing(f, target) : target.yaw
  const turn = angleDelta(f.yaw, heading)
  f.yaw += clamp(turn, -turnRate * tick, turnRate * tick)
  if (gap <= .0001) return
  // The schedule only changes the destination. Turn, then walk there
  // from the current position, including after a chase.
  const speed = Math.min(pace, Math.hypot(f.vx, f.vz) + 3 * tick, Math.sqrt(6 * gap))
  move(f, heading, Math.min(gap, speed * tick * ramp(.52, .06, Math.abs(turn))))
}

/** A fixed-step encounter. All presentation, input devices and wall time live outside this class. */
export class Duel {
  readonly hero = {
    ...body(-0.68, 3.9, 0.12),
    health: 100, stamina: 100, focus: maxFocus, flasks: maxFlasks,
    action: null as Action | null, time: 0, immune: 0, rollYaw: 0, regenDelay: 0,
    combo: 0, comboTime: 0,
  }
  readonly foes: readonly Foe[]
  private selected = 0
  private patrolTick = 0
  private nextPackContact = 0
  readonly waves: Wave[] = []
  readonly events: Cue[] = []
  readonly stats = { dodges: 0, damageTaken: 0, hits: 0, bursts: 0 }
  readonly level: number
  private readonly mode: Opponent
  private readonly gates?: GateState
  readonly boundary: Boundary
  axePower = 1
  burstPower = 1
  locked = true
  viewYaw = 0
  viewPitch = 0.19
  elapsed = 0
  worldResets = 0
  hitStop = 0
  result: 'win' | 'lose' | null = null
  private buffered: { command: Command; until: number } | null = null

  static world(gates: GateState) {
    return new Duel(1, 'roam', (p, before) => constrain(p, before, gates), solo, gates)
  }

  constructor(level = 1, kind: Opponent = 'fiend', boundary: Boundary = keepInside, spawns: readonly Spawn[] = solo, gates?: GateState) {
    if (!spawns.length) throw new Error('An encounter requires a target')
    this.level = level
    this.mode = kind
    this.gates = gates
    this.boundary = boundary
    this.locked = kind !== 'roam'
    this.foes = gates
      ? patrols.map(({ kind, home, slot }) => makeFoe(kind, home, slot, 1, false))
      : spawns.map((spawn, i) => makeFoe(kind === 'roam' ? 'fiend' : kind, spawn, i, level, this.locked))
  }

  resetWorld() {
    if (!this.gates) return
    this.worldResets++
    for (const f of this.foes) Object.assign(f, makeFoe(f.kind, f.home, f.slot, 1, false))
    this.locked = false
    this.selected = this.patrolTick = this.nextPackContact = this.hitStop = 0
    this.waves.length = this.events.length = 0
    this.buffered = this.result = null
  }

  get inWorld() { return !!this.gates }
  get kind(): Opponent {
    if (!this.inWorld) return this.mode
    return this.locked || this.fiend.alerted ? this.fiend.kind : 'roam'
  }
  get fiend() { return this.foes[this.selected] }
  get regular() { return this.kind !== 'roam' && profiles[this.kind].regular }
  get queued() { return this.buffered !== null }
  get canSprint() { return this.hero.stamina > 3 }

  height(p: Point) { return this.gates ? floorAt(p, this.gates) ?? 0 : 0 }

  private clear(a: Point, b: Point) {
    // The spillway is the steepest legal slope (6 m over 16 m).
    return !this.gates || (Math.abs(this.height(a) - this.height(b)) <= 0.4 * distance(a, b) + 0.12 &&
      visible(a, b, this.gates))
  }

  targetable(f: Foe) {
    return f.health > 0 && (!this.inWorld || (distance(this.hero, f) <= 12 && this.clear(this.hero, f)))
  }

  private selectNearest(eligible = (f: Foe) => this.targetable(f)) {
    let nearest = Infinity
    this.foes.forEach((f, i) => {
      const gap = distance(this.hero, f)
      if (gap < nearest && eligible(f)) {
        nearest = gap
        this.selected = i
      }
    })
    return nearest < Infinity
  }

  acquire() {
    if (this.result) return false
    if (!this.selectNearest(f => f.alerted && this.targetable(f)) && !this.selectNearest()) return false
    this.locked = true
    return true
  }

  private updateTarget() {
    const old = this.fiend
    // A manual lock may pick out a resting hound. An automatic handoff
    // should only track someone already in the fight.
    if (this.locked && !this.targetable(old) && !this.selectNearest(f => f.alerted && this.targetable(f))) {
      this.viewYaw = bearing(this.hero, old)
      this.locked = false
    }
    if (!this.locked) this.selectNearest(f => f.alerted && f.health > 0)
  }

  cycleTarget(direction: number) {
    if (!direction || this.result || this.foes.length < 2) return
    // Sort around the player, not by spawn order. Wrapping also reaches
    // a hound that has crossed behind the camera.
    const targets = this.foes.filter(f => this.targetable(f))
      .sort((a, b) => bearing(this.hero, a) - bearing(this.hero, b))
    if (targets.length < 2) return
    const next = (targets.indexOf(this.fiend) + Math.sign(direction) + targets.length) % targets.length
    this.selected = this.foes.indexOf(targets[next])
  }

  enterFrom(roam: Duel) {
    Object.assign(this.hero, roam.hero)
    this.selectNearest()
    this.viewYaw = roam.viewYaw
    this.viewPitch = roam.viewPitch
    // A dodge can be queued on the very tick that brings a patrol into range.
    const pending = !roam.result && roam.buffered
    this.buffered = pending ? { ...pending, until: this.elapsed + pending.until - roam.elapsed } : null
  }

  look(yaw: number, pitch: number) {
    if (this.locked || this.result) return
    this.viewYaw += yaw
    this.viewPitch = clamp(this.viewPitch + pitch, -0.56, 0.92)
  }

  command(command: Command) {
    if (this.result) return
    // A defensive input can replace a queued follow-up.
    if (this.buffered?.command !== 'roll' || command === 'roll') {
      this.buffered = { command, until: this.elapsed + 0.23 }
    }
  }

  private alert(f: Foe) {
    f.alerted = true
    f.memory = 5.25
  }

  private sense(input: Move) {
    const h = this.hero
    const action = h.action && actions[h.action]
    const attacking = action && action.damage > 0
    const running = !h.action && input.sprint && this.canSprint && Math.hypot(input.forward, input.right) > .6
    // Hounds hear the wind-up. A watchman hears the swing at contact,
    // leaving time to land a quiet first blow from behind.
    const houndHearing = h.action === 'roll' || attacking ? 5.5 : running ? 6.15 : 3.15
    const watchHearing = h.action === 'roll' || (attacking && h.time >= action.contact) ? 5.5 : running ? 6.15 : 1.12
    for (const f of this.foes) {
      if (f.health <= 0) continue
      const gap = distance(f, h)
      let reach = f.alerted ? 16 : f.kind === 'fiend' ? 10.9 : 7.4
      if (!f.alerted && f.kind === 'hound') {
        const facing = Math.abs(angleDelta(f.yaw, bearing(f, h))) <= .71
        reach = facing ? 6.23 : houndHearing
      } else if (!f.alerted && isGuard(f.kind)) {
        const facing = Math.abs(angleDelta(f.yaw, bearing(f, h))) <= .94
        reach = facing ? 7.4 : watchHearing
      }
      if (gap <= reach && this.clear(f, h)) {
        this.alert(f)
      } else if (f.alerted) {
        f.memory -= tick
        if (f.memory <= 0 && !f.attack) f.alerted = false
      }
    }
    this.updateTarget()
  }

  step(input: Move = still, interacting = false) {
    if (this.result) return
    if (this.hitStop > 0) {
      this.hitStop -= tick
      return
    }

    this.elapsed += tick
    const h = this.hero, h0 = position(h)
    for (const f of this.foes) if (f.health <= 0) f.deathTime += tick
    if (this.inWorld) this.sense(interacting ? still : input)
    if (interacting) {
      this.buffered = null
      h.immune = Math.max(h.immune, 2 * tick)
      h.pushX = h.pushZ = 0
    }
    this.stepHero(interacting ? still : input, h0)
    // Enemy pathfinding and contacts need the actual reachable point.
    // Pushing into a rail must not make the hero invisible for a tick.
    if (this.inWorld) this.boundary(h, h0)
    const starts = this.foes.map(position)
    if (this.inWorld || this.kind !== 'roam') {
      this.foes.forEach((f, i) => {
        if (f.health > 0 && !this.result) this.stepFiend(f, starts[i])
      })
      if (!this.result) this.stepWaves()
      if (this.foes.length === 1) this.separate(h0)
      this.foes.forEach((f, i) => {
        if (f.health && (f.x !== starts[i].x || f.z !== starts[i].z || f.pushX || f.pushZ)) {
          applyRecoil(f, starts[i], this.enemyBoundary)
        }
      })
    }
    applyRecoil(h, h0, this.boundary)
    if (this.foes.length > 1) this.separatePack(interacting)
    this.foes.forEach((f, i) => velocity(f, starts[i]))
    if (this.inWorld) this.patrolTick++
    velocity(h, h0)
  }

  private enemyBoundary: Boundary = (p, before) => {
    this.boundary(p, before)
    if (this.gates && areaAt(p, this.gates) === 'lift') {
      p.x = before.x
      p.z = before.z
    }
  }

  private separate(before: Point) {
    const h = this.hero, f = this.fiend
    const { clearance } = profiles[f.kind]
    const gap = distance(h, f)
    if (gap >= clearance) return
    const yaw = gap > 0.001 ? bearing(f, h) : f.yaw
    // The fiend holds its ground unless the investigator is pinned to a wall.
    move(h, yaw, clearance - gap)
    this.boundary(h, before)
    move(f, yaw, -Math.max(0, clearance - distance(h, f)))
  }

  private separatePack(interacting: boolean) {
    // Solve the group after every lunge. If a wall takes away one body's
    // share of the correction, its neighbour must yield the remaining space.
    const h = this.hero
    const spread = (a: Body, b: Body, clearance: number, share: number) => {
      const gap = distance(a, b)
      if (gap >= clearance || !this.clear(a, b)) return
      const yaw = gap > 0.001 ? bearing(b, a) : a.yaw
      const from = position(a), to = position(b)
      // Coming out of a dodge can leave bodies coincident. Resolve over
      // several ticks to avoid jumping over a railing or up a step.
      const goal = this.inWorld ? Math.min(clearance, gap + 0.027) : clearance
      move(a, yaw, (goal - gap) * share)
      this.enemyBoundary(a, from)
      move(b, yaw, -Math.max(0, goal - distance(a, b)))
      if (b === h) this.boundary(b, to)
      else this.enemyBoundary(b, to)
    }
    for (let pass = 0; pass < 5; pass++) {
      for (let i = 0; i < this.foes.length; i++) {
        const f = this.foes[i]
        if (f.health <= 0) continue
        for (let j = i + 1; j < this.foes.length; j++) {
          const other = this.foes[j]
          if (other.health > 0) {
            const clearance = (profiles[f.kind].clearance + profiles[other.kind].clearance) / 2 + 0.18
            spread(f, other, clearance, 0.5)
          }
        }
        if (interacting || (this.inWorld && h.action === 'roll' && h.time <= rollEnd)) continue
        spread(f, h, profiles[f.kind].clearance, h.action === 'roll' ? 1 : 0.52)
      }
    }
  }

  private startCommand(input: Move) {
    const h = this.hero
    const request = this.buffered
    if (!request) return
    if (this.elapsed > request.until) {
      this.buffered = null
      return
    }
    const cmd = request.command
    if (h.action) {
      // Recovery can be cancelled late, with more leeway for an evasive roll.
      const remaining = actions[h.action].duration - h.time
      if (h.action === 'hurt' || h.action === 'roll' || remaining > (cmd === 'roll' ? 0.14 : 0.07)) return
    }
    this.buffered = null
    const action: Action = cmd === 'light' && h.comboTime > 0
      ? (h.combo === 1 ? 'return' : h.combo === 2 ? 'cleave' : 'light') : cmd
    const cost = actions[action].cost
    if (h.stamina < cost) return this.events.push({ kind: 'blocked', reason: 'stamina' })
    if (cmd === 'heal') {
      if (h.health >= 100) return this.events.push({ kind: 'blocked', reason: 'healthy' })
      if (!h.flasks) return this.events.push({ kind: 'blocked', reason: 'flasks' })
    }
    if (cmd === 'burst') {
      if (h.focus < 1) return this.events.push({ kind: 'blocked', reason: 'focus' })
      h.focus--
    }
    if (cmd === 'roll') {
      const moving = Math.hypot(input.right, input.forward) > 0.1
      const dir = this.locked ? bearing(h, this.fiend) : this.viewYaw
      h.rollYaw = dir + (moving ? Math.atan2(input.right, input.forward) : Math.PI)
    } else if (!this.locked && cmd !== 'heal' && Math.hypot(input.right, input.forward) > 0.1) {
      h.yaw = this.viewYaw + Math.atan2(input.right, input.forward)
    }
    h.action = action
    h.time = 0
    h.stamina -= cost
    if (cost) h.regenDelay = actions[action].duration + 0.12
    h.combo = action === 'light' ? 1 : action === 'return' ? 2 : 0
    h.comboTime = actions[action].duration + comboWindow
    this.events.push({ kind: 'action', action })
  }

  private canStepIntoSwing() {
    const h = this.hero
    if (this.locked) return distance(h, this.fiend) > 1.42
    // The closest pursuer may be at our back. Only a body inside the
    // forward strike can check an unlocked swing's momentum.
    return !this.foes.some(f => f.health > 0 && distance(h, f) <= 1.42
      && Math.abs(angleDelta(h.yaw, bearing(h, f))) <= swingArc && this.clear(h, f))
  }

  private stepHero(input: Move, before: Point) {
    const h = this.hero, f = this.fiend
    h.immune = Math.max(0, h.immune - tick)
    h.comboTime -= tick
    h.regenDelay -= tick
    if (h.regenDelay <= 0) h.stamina = Math.min(100, h.stamina + 31 * tick)
    this.startCommand(input)
    if (this.locked && (h.action !== 'roll' || h.time > 0.29)) face(h, f, 15)
    if (h.action) {
      const a = actions[h.action]
      const prev = h.time
      h.time += tick
      if (h.action === 'roll') {
        const travel = (t: number) => 1 - (1 - clamp(t / 0.342)) ** 2
        move(h, h.rollYaw, (travel(h.time) - travel(prev)) * a.step)
      } else if (a.step && this.canStepIntoSwing()) {
        const travel = (t: number) => ramp(0, a.contact + 0.05, t)
        move(h, h.yaw, (travel(h.time) - travel(prev)) * a.step)
      }
      if (prev < a.contact && h.time >= a.contact) {
        if (this.inWorld) this.boundary(h, before)
        this.resolveAction(h.action)
      }
      if (h.time >= a.duration) h.action = null
      return
    }
    const mag = Math.min(1, Math.hypot(input.forward, input.right))
    if (mag < 0.1) return
    const running = input.sprint && this.canSprint
    if (running && this.kind !== 'roam' && (!this.inWorld || this.locked)) {
      h.stamina = Math.max(0, h.stamina - 11 * tick)
      h.regenDelay = 0.36
    }
    const speed = running ? 5.35 : this.locked && input.forward < 0 ? 2.5 : 3.18
    const yaw = (this.locked ? bearing(h, f) : this.viewYaw) + Math.atan2(input.right, input.forward)
    if (!this.locked) h.yaw += clamp(angleDelta(h.yaw, yaw), -14 * tick, 14 * tick)
    move(h, yaw, speed * mag * tick)
  }

  private resolveAction(action: Action) {
    const h = this.hero
    if (action === 'heal') {
      h.health = Math.min(100, h.health + flaskHealth)
      h.flasks--
      this.events.push({ kind: 'heal', at: position(h) })
      return
    }

    const a = actions[action]
    const burst = action === 'burst'
    if (burst) {
      this.stats.bursts++
      this.events.push({ kind: 'burst', at: position(h) })
    }
    const targets: Foe[] = []
    if (this.inWorld || this.kind !== 'roam') {
      for (const f of this.foes) {
        if (f.health <= 0 || distance(h, f) > a.reach || !this.clear(h, f)) continue
        const aimed = burst && this.locked && f === this.fiend
        if (!aimed && Math.abs(angleDelta(h.yaw, bearing(h, f))) > (burst ? 0.76 : swingArc)) continue
        targets.push(f)
      }
    }
    // Unlocked bursts follow the direction the player actually aimed.
    if (burst && !this.locked) {
      const angle = (f: Foe) => Math.abs(angleDelta(h.yaw, bearing(h, f)))
      targets.sort((a, b) => angle(a) - angle(b))
    }
    for (const f of targets) this.strike(f, action, f === (this.locked ? this.fiend : targets[0]))
    if (!targets.length) this.events.push({ kind: 'miss', at: position(h) })
    else if (this.inWorld) this.updateTarget()
    else if (this.fiend.health <= 0) {
      this.selectNearest()
      if (this.fiend.health <= 0) this.finish('win')
    }
  }

  private strike(f: Foe, action: Action, primary: boolean) {
    const h = this.hero, a = actions[action]
    const burst = action === 'burst'
    const blocked = burst && isGuard(f.kind) && watchBlocks(f, h)
    const ambush = !burst && !f.alerted && isGuard(f.kind) &&
      Math.abs(angleDelta(f.yaw, bearing(f, h))) > 2 * Math.PI / 3
    if (this.inWorld && !f.alerted) this.alert(f)
    const exposed = ambush || f.stun > 0 || (f.attack && f.time > attacks[f.attack].contact)
    // The lantern staggers the whole cone but concentrates heat on one foe.
    const power = burst ? this.burstPower * (primary ? 1 : 0.5) : this.axePower * (exposed ? 1.2 : 1)
    const damage = Math.round(a.damage * power * (blocked ? 0.4 : 1))
    f.health = Math.max(0, f.health - damage)
    f.flinch = 0.24
    if (!burst) this.recharge(action === 'heavy' ? 25 : 15)
    this.stats.hits++
    this.hitStop = action === 'heavy' || burst ? 0.053 : 0.03
    this.events.push({ kind: 'strike', action, damage, foe: f, at: offset(f, bearing(f, h), 0.35) })

    if (f.health <= 0) {
      if (this.inWorld || this.foes.some(other => other.health > 0)) {
        f.alerted = false
        f.attack = null
        f.pushX = f.pushZ = 0
        this.events.push({ kind: 'down', foe: f, at: position(f) })
      }
    } else if (!profiles[f.kind].regular && f.phase === 1 && f.health <= f.maxHealth * 0.5) {
      f.phase = 2
      f.stun = f.poise = f.sequence = 0
      f.followUp = false
      this.beginAttack(f, 'rage')
      this.events.push({ kind: 'rage', foe: f, at: position(f) })
    } else if (!blocked && f.attack !== 'rage' && f.stun <= 0) {
      if (isGuard(f.kind)) {
        if (f.attack) {
          const remaining = attacks[f.attack].contact - f.time
          if (remaining > 0 && remaining <= commitment(f.attack)) return
        }
        f.poise += a.poise * (burst ? 0.65 : 1.15)
      } else f.poise += profiles[f.kind].regular ? a.poise * 2.25 : a.poise
      if (f.poise >= 100 || (ambush && action === 'heavy')) {
        f.stun = staggerDuration
        f.attack = null
        f.followUp = false
        f.poise = 0
        f.cooldown = 0.16
        recoil(f, h, 2.25)
        this.events.push({ kind: 'stagger', foe: f, at: position(f) })
      }
    }
  }

  private chooseAttack(f: Foe, dist: number): Opening {
    const { sequence, phase } = f
    if (f.kind === 'hound') {
      if (dist > 3.25) return 'pounce'
      return sequence > 0 && sequence % 2 === 0 ? 'tail' : 'maul'
    }
    if (isGuard(f.kind)) return watchAttack(f, dist, f.kind)
    if (f.kind === 'bell') {
      const list = phase === 1 ? bells : tolling
      const next = list[sequence % list.length]
      return dist > 5.3 && !isRing(next) && next !== 'leap' ? 'lash' : next
    }
    const list = phase === 1 ? pattern : enraged
    const next = list[sequence % list.length]
    return dist > 5.1 && sequence > 0 && next !== 'nova' ? 'leap' : next
  }

  private stepFiend(f: Foe, before: Point) {
    const h = this.hero
    f.flinch = Math.max(0, f.flinch - tick)
    if (f.stun > 0) {
      f.stun = Math.max(0, f.stun - tick)
      return
    }
    f.poise = Math.max(0, f.poise - 3 * tick)
    const dist = distance(f, h)
    if (!f.attack) {
      if (this.gates) {
        if (!f.alerted && f.kind === 'hound' && areaAt(f, this.gates) === 'quay') {
          return patrol(f, houndRounds[f.slot], (this.patrolTick % (patrolPeriod / tick)) * tick, 1.16, 2)
        }
        if (!f.alerted && isGuard(f.kind)) {
          const route = watchRounds[f.kind]
          if (route.floor(f)) return patrol(f, route.stops, (this.patrolTick % (watchPeriod / tick)) * tick, route.pace, 1.8)
        }
        const goal = f.alerted ? h : f.home
        if (goal === f.home && distance(f, goal) < 0.08) {
          f.yaw += clamp(angleDelta(f.yaw, f.home.yaw), -4 * tick, 4 * tick)
          return
        }
        const point = nextStep(f, goal, this.gates)
        if (!point) return
        if (point !== h) {
          face(f, point, 5.7)
          const speed = f.alerted ? profiles[f.kind].speed : 2.5
          move(f, bearing(f, point), Math.min(speed * tick, distance(f, point)))
          return
        }
      }
      f.cooldown -= tick
      face(f, h, 4.8)
      const next = this.chooseAttack(f, dist)
      const contact = this.elapsed + attacks[next].contact
      if (dist <= startRange[next] && f.cooldown <= 0 && contact >= this.nextPackContact &&
        Math.abs(angleDelta(f.yaw, bearing(f, h))) < 0.25) {
        f.sequence++
        this.beginAttack(f, next)
        // Stagger contacts rather than wind-ups: a fast bite following a
        // long pounce must still leave time for a second dodge.
        if (this.foes.length > 1) this.nextPackContact = contact + (f.kind === 'hound' ? 0.72 : 0.54)
      } else if (isGuard(f.kind)) {
        if (Math.abs(angleDelta(f.yaw, bearing(f, h))) > 1.2) return
        const { direction, speed } = watchSpacing(f, dist, f.kind)
        move(f, f.yaw + direction, tick * speed)
      } else if (dist > 2.25) {
        const speed = f.phase === 2 ? 2.55 : profiles[f.kind].speed
        // A hound surprised from behind must turn before it can give chase.
        if (f.kind === 'hound' && Math.abs(angleDelta(f.yaw, bearing(f, h))) > 1.2) return
        const flank = f.slot === 0 || dist > 10 ? 0 : (f.slot === 1 ? -1 : 1) * (dist > 3.3 ? 0.46 : 1.09)
        // Cut straight in if circling would put a stair corner or a rail
        // between hunter and prey. Otherwise pathfinding fights the flank.
        const yaw = f.yaw + flank
        const blocked = flank && this.gates && !visible(offset(f, yaw, .5), h, this.gates)
        move(f, blocked ? bearing(f, h) : yaw, tick * speed)
      }
      return
    }

    const attack = f.attack
    const spec = attacks[attack]
    const prev = f.time
    f.time += tick * (1 + 0.035 * Math.min(5, this.level - 1))
    const lock = spec.contact - commitment(attack)
    if (prev < lock) {
      face(f, h, 4)
      f.stride = clamp(dist - 1.5, 0, spec.step)
    }
    if (spec.step) {
      const travel = (t: number) => ramp(lock, spec.contact, t)
      move(f, f.yaw, f.stride * (travel(f.time) - travel(prev)))
      this.enemyBoundary(f, before)
    }
    if (prev < spec.contact - 0.28 && f.time >= spec.contact - 0.28) {
      this.events.push({ kind: 'warning', attack, foe: f, at: position(f) })
    }
    if (prev < spec.contact && f.time >= spec.contact) this.resolveAttack(f, attack)
    // In the second phase each bell toll has a visible, delayed echo.
    if (attack === 'knell' && f.phase === 2 && prev < spec.contact + knellDelay && f.time >= spec.contact + knellDelay) {
      this.resolveAttack(f, attack)
    }
    if (f.followUp && f.time >= spec.contact + 0.36) {
      this.beginAttack(f, 'return')
    } else if (f.time >= spec.duration) {
      f.attack = null
      f.cooldown = f.phase === 1 ? 0.55 : 0.27
    }
  }

  private beginAttack(f: Foe, attack: Attack) {
    f.attack = attack
    f.time = 0
    f.stride = 0
    f.followUp = attack === 'hook' || (!profiles[f.kind].regular && (attack === 'sweep' || attack === 'reap') &&
      (f.phase === 2 || f.sequence > 3))
  }

  private resolveAttack(f: Foe, attack: Attack) {
    const h = this.hero
    const spec = attacks[attack]
    const radial = isRing(attack)
    const tip = isGuard(f.kind) || attack === 'lash' || attack === 'reap'
    const mace = f.kind === 'fiend' && (attack === 'slam' || attack === 'leap')
    const at = radial ? position(f) : offset(f, f.yaw, tip ? spec.reach : mace ? 2.82 : 2.02)
    this.events.push({ kind: 'impact', attack, foe: f, at })
    const inArc = Math.abs(angleDelta(f.yaw, bearing(f, h))) <= spec.arc
    const contact = distance(f, h) <= spec.reach && inArc && this.clear(f, h)
    if (radial) this.waves.push({ ...at, radius: spec.reach, hit: contact, foe: f })
    if (contact) this.hurt(spec.damage, f, f)
  }

  private stepWaves() {
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const wave = this.waves[i]
      wave.radius += tick * 6.6
      if (!wave.hit && distance(this.hero, wave) <= wave.radius + 0.12) {
        wave.hit = true
        if (this.clear(wave, this.hero)) this.hurt(26, wave, wave.foe)
      }
      if (wave.radius > 19) this.waves.splice(i, 1)
    }
  }

  /** Add whole percentage points so a full charge is always spendable. */
  private recharge(points: number) {
    const h = this.hero
    h.focus = Math.min(maxFocus, (Math.round(h.focus * 100) + points) / 100)
  }

  private hurt(amount: number, from: Point, foe: Foe) {
    const h = this.hero
    if (h.immune > 0) return
    if (h.action === 'roll' && h.time >= rollStart && h.time <= rollEnd) {
      this.recharge(40)
      h.stamina = Math.min(100, h.stamina + 10)
      this.stats.dodges++
      this.events.push({ kind: 'evade', foe, at: position(h) })
      return
    }
    const damage = Math.min(h.health, Math.round(amount * (1 + 0.1 * (this.level - 1))))
    h.health -= damage
    this.stats.damageTaken += damage
    h.immune = 0.76
    h.action = 'hurt'
    h.comboTime = h.time = 0
    recoil(h, from, 7.5)
    this.hitStop = 0.05
    this.buffered = null
    this.events.push({ kind: 'damage', foe, at: position(h) })
    if (h.health <= 0) this.finish('lose', foe)
  }

  private finish(result: 'win' | 'lose', foe = this.fiend) {
    this.result = result
    this.events.push({ kind: result, foe, at: position(result === 'win' ? this.fiend : this.hero) })
  }
}
