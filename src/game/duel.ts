import { angleDelta, bearing, clamp, distance, offset, ramp, type Point } from './math.ts'
import {
  actions, arena, attacks, knellDelay, comboWindow, flaskHealth, isRing, maxFlasks, maxFocus, rollEnd, rollStart, staggerDuration, tick,
  type Action, type Command, type Attack,
} from './moves.ts'

export type Move = { right: number; forward: number; sprint: boolean }
export type Opponent = keyof typeof profiles | 'roam'
type Boundary = (body: Point, before: Point) => void
export const still: Move = { right: 0, forward: 0, sprint: false }

export type Cue =
  | { kind: 'action'; action: Action }
  | { kind: 'warning' | 'impact'; attack: Attack; at: Point }
  | { kind: 'strike'; action: Action; damage: number; at: Point }
  | { kind: 'miss' | 'burst' | 'heal' | 'evade' | 'damage' | 'stagger' | 'rage' | 'win' | 'lose'; at: Point }
  | { kind: 'blocked'; reason: 'stamina' | 'flasks' | 'focus' | 'healthy' }

export interface Wave extends Point {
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

function finishMove(actor: Body, before: Point, boundary: Boundary) {
  actor.x += actor.pushX * tick
  actor.z += actor.pushZ * tick
  actor.pushX *= 0.92
  actor.pushZ *= 0.92
  boundary(actor, before)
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

const guard = { hp: 118, speed: 2.65, clearance: 0.91, regular: true }
const profiles = {
  watch: guard,
  choir: guard,
  hound: { hp: 108, speed: 3.35, clearance: 1.87, regular: true },
  fiend: { hp: 680, speed: 1.78, clearance: 1.17, regular: false },
  bell:  { hp: 860, speed: 1.78, clearance: 1.39, regular: false },
}

// Return strikes and the half-health transition can never open a combo.
type Opening = Exclude<Attack, 'return' | 'rage'>
const startRange: Record<Opening, number> = {
  slam: 3.7, sweep: 3.13, leap: 7.3, nova: 7.2, jab: 2.78,
  pounce: 5.9, maul: 2.68, tail: 2.9, lash: 6, reap: 4.05, knell: 7.2,
}
const pattern: Opening[] = ['slam', 'sweep', 'slam', 'nova', 'sweep', 'leap']
const enraged: Opening[] = ['sweep', 'leap', 'nova', 'slam', 'sweep', 'nova', 'leap']
const watch: Opening[] = ['jab', 'sweep', 'jab']
const choir: Opening[] = ['sweep', 'jab', 'sweep']
const bells: Opening[] = ['lash', 'reap', 'knell', 'lash', 'sweep']
const tolling: Opening[] = ['reap', 'knell', 'lash', 'knell', 'sweep', 'leap']

/** A fixed-step encounter. All presentation, input devices and wall time live outside this class. */
export class Duel {
  readonly hero = {
    ...body(-0.68, 3.9, 0.12),
    health: 100, stamina: 100, focus: maxFocus, flasks: maxFlasks,
    action: null as Action | null, time: 0, immune: 0, rollYaw: 0, regenDelay: 0,
    combo: 0, comboTime: 0,
  }
  readonly fiend = {
    ...body(0.22, -2.25, Math.PI + 0.14),
    health: 680, maxHealth: 680, attack: null as Attack | null,
    time: 0, cooldown: 0.55, stride: 0, stun: 0, poise: 0, flinch: 0,
    phase: 1, sequence: 0, followUp: false,
  }
  readonly waves: Wave[] = []
  readonly events: Cue[] = []
  readonly stats = { dodges: 0, damageTaken: 0, hits: 0, bursts: 0 }
  readonly level: number
  readonly kind: Opponent
  readonly boundary: Boundary
  private readonly profile
  axePower = 1
  burstPower = 1
  locked = true
  viewYaw = 0
  viewPitch = 0.19
  elapsed = 0
  hitStop = 0
  result: 'win' | 'lose' | null = null
  private buffered: { command: Command; until: number } | null = null

  constructor(level = 1, kind: Opponent = 'fiend', boundary: Boundary = keepInside) {
    this.level = level
    this.kind = kind
    this.boundary = boundary
    this.profile = profiles[kind === 'roam' ? 'fiend' : kind]
    this.locked = kind !== 'roam'
    if (kind === 'hound') this.fiend.cooldown = 0.24
    this.fiend.health = this.fiend.maxHealth = this.profile.hp + (level - 1) * 145
  }

  get regular() { return this.profile.regular }
  get queued() { return this.buffered !== null }

  enterFrom(roam: Duel) {
    Object.assign(this.hero, roam.hero)
    this.viewYaw = roam.viewYaw
    this.viewPitch = roam.viewPitch
    // A dodge can be queued on the very tick that brings a patrol into range.
    const pending = roam.buffered
    if (pending) this.buffered = { ...pending, until: this.elapsed + pending.until - roam.elapsed }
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

  step(input: Move = still) {
    if (this.result) return
    if (this.hitStop > 0) {
      this.hitStop -= tick
      return
    }

    this.elapsed += tick
    const h = this.hero, f = this.fiend
    const h0 = position(h), f0 = position(f)
    this.stepHero(input)
    if (this.kind !== 'roam') {
      if (!this.result) this.stepFiend(f0)
      if (!this.result) this.stepWaves()
      this.separate(h0)
      finishMove(f, f0, this.boundary)
    }
    finishMove(h, h0, this.boundary)
  }

  private separate(before: Point) {
    const h = this.hero, f = this.fiend
    const { clearance } = this.profile
    const gap = distance(h, f)
    if (gap >= clearance) return
    const yaw = gap > 0.001 ? bearing(f, h) : f.yaw
    // The fiend holds its ground unless the investigator is pinned to a wall.
    move(h, yaw, clearance - gap)
    this.boundary(h, before)
    move(f, yaw, -Math.max(0, clearance - distance(h, f)))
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

  private stepHero(input: Move) {
    const h = this.hero, f = this.fiend
    h.immune = Math.max(0, h.immune - tick)
    h.comboTime -= tick
    h.regenDelay -= tick
    if (h.regenDelay <= 0) h.stamina = Math.min(100, h.stamina + 31 * tick)
    this.startCommand(input)
    if (this.locked && (h.action !== 'roll' || h.time > 0.383)) face(h, f, 15)
    if (h.action) {
      const a = actions[h.action]
      const prev = h.time
      h.time += tick
      if (h.action === 'roll') {
        const travel = (t: number) => ramp(0, 0.445, t)
        move(h, h.rollYaw, (travel(h.time) - travel(prev)) * a.step)
      } else if (a.step && (this.kind === 'roam' || distance(h, f) > 1.42)) {
        const travel = (t: number) => ramp(0, a.contact + 0.05, t)
        move(h, h.yaw, (travel(h.time) - travel(prev)) * a.step)
      }
      if (prev < a.contact && h.time >= a.contact) this.resolveAction(h.action)
      if (h.time >= a.duration) h.action = null
      return
    }
    const mag = Math.min(1, Math.hypot(input.forward, input.right))
    if (mag < 0.1) return
    const running = input.sprint && h.stamina > 3
    if (running && this.kind !== 'roam') {
      h.stamina = Math.max(0, h.stamina - 11 * tick)
      h.regenDelay = 0.36
    }
    const speed = running ? 5.35 : this.locked && input.forward < 0 ? 2.5 : 3.18
    const yaw = (this.locked ? bearing(h, f) : this.viewYaw) + Math.atan2(input.right, input.forward)
    if (!this.locked) h.yaw += clamp(angleDelta(h.yaw, yaw), -14 * tick, 14 * tick)
    move(h, yaw, speed * mag * tick)
  }

  private resolveAction(action: Action) {
    const h = this.hero, f = this.fiend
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
    const offTarget = Math.abs(angleDelta(h.yaw, bearing(h, f))) > (burst ? 0.76 : 1.25)
    if (this.kind === 'roam' || distance(h, f) > a.reach || (offTarget && !(burst && this.locked))) {
      this.events.push({ kind: 'miss', at: position(h) })
      return
    }

    const exposed = f.stun > 0 || (f.attack && f.time > attacks[f.attack].contact)
    const damage = Math.round(a.damage * (burst ? this.burstPower : this.axePower * (exposed ? 1.2 : 1)))
    f.health = Math.max(0, f.health - damage)
    f.flinch = 0.24
    if (!burst) this.recharge(action === 'heavy' ? 25 : 15)
    this.stats.hits++
    this.hitStop = action === 'heavy' || burst ? 0.053 : 0.03
    this.events.push({ kind: 'strike', action, damage, at: offset(f, bearing(f, h), 0.35) })

    if (f.health <= 0) {
      this.finish('win')
    } else if (!this.regular && f.phase === 1 && f.health <= f.maxHealth * 0.5) {
      f.phase = 2
      f.stun = f.poise = f.sequence = 0
      f.followUp = false
      this.beginAttack('rage')
      this.events.push({ kind: 'rage', at: position(f) })
    } else if (f.attack !== 'rage' && f.stun <= 0) {
      f.poise += this.regular ? a.poise * 2.25 : a.poise
      if (f.poise >= 100) {
        f.stun = staggerDuration
        f.attack = null
        f.followUp = false
        f.poise = 0
        f.cooldown = 0.16
        recoil(f, h, 2.25)
        this.events.push({ kind: 'stagger', at: position(f) })
      }
    }
  }

  private chooseAttack(dist: number): Opening {
    const { sequence, phase } = this.fiend
    if (this.kind === 'hound') {
      if (dist > 3.25) return 'pounce'
      return sequence > 0 && sequence % 2 === 0 ? 'tail' : 'maul'
    }
    if (this.kind === 'watch') return watch[sequence % watch.length]
    if (this.kind === 'choir') return choir[sequence % choir.length]
    if (this.kind === 'bell') {
      const list = phase === 1 ? bells : tolling
      const next = list[sequence % list.length]
      return dist > 5.3 && !isRing(next) && next !== 'leap' ? 'lash' : next
    }
    const list = phase === 1 ? pattern : enraged
    const next = list[sequence % list.length]
    return dist > 5.1 && sequence > 0 && next !== 'nova' ? 'leap' : next
  }

  private stepFiend(before: Point) {
    const h = this.hero, f = this.fiend
    f.flinch = Math.max(0, f.flinch - tick)
    if (f.stun > 0) {
      f.stun = Math.max(0, f.stun - tick)
      return
    }
    f.poise = Math.max(0, f.poise - 3 * tick)
    const dist = distance(f, h)
    if (!f.attack) {
      f.cooldown -= tick
      face(f, h, 4.8)
      const next = this.chooseAttack(dist)
      if (dist <= startRange[next] && f.cooldown <= 0 && Math.abs(angleDelta(f.yaw, bearing(f, h))) < 0.25) {
        f.sequence++
        this.beginAttack(next)
      } else if (dist > 2.25) {
        const speed = f.phase === 2 ? 2.55 : this.profile.speed
        move(f, f.yaw, tick * speed)
      }
      return
    }

    const attack = f.attack
    const spec = attacks[attack]
    const prev = f.time
    f.time += tick * (1 + 0.035 * Math.min(5, this.level - 1))
    const lock = spec.contact - (attack === 'leap' ? 0.72 : attack === 'pounce' ? 0.48 : 0.33)
    if (prev < lock) {
      face(f, h, 4)
      f.stride = clamp(dist - 1.5, 0, spec.step)
    }
    if (spec.step) {
      const travel = (t: number) => ramp(lock, spec.contact, t)
      move(f, f.yaw, f.stride * (travel(f.time) - travel(prev)))
      this.boundary(f, before)
    }
    if (prev < spec.contact - 0.28 && f.time >= spec.contact - 0.28) {
      this.events.push({ kind: 'warning', attack, at: position(f) })
    }
    if (prev < spec.contact && f.time >= spec.contact) this.resolveAttack(attack)
    // In the second phase each bell toll has a visible, delayed echo.
    if (attack === 'knell' && f.phase === 2 && prev < spec.contact + knellDelay && f.time >= spec.contact + knellDelay) {
      this.resolveAttack(attack)
    }
    if (f.followUp && f.time >= spec.contact + 0.36) {
      this.beginAttack('return')
    } else if (f.time >= spec.duration) {
      f.attack = null
      f.cooldown = f.phase === 1 ? 0.55 : 0.27
    }
  }

  private beginAttack(attack: Attack) {
    const f = this.fiend
    f.attack = attack
    f.time = 0
    f.stride = 0
    f.followUp = (attack === 'sweep' || attack === 'reap') && (this.regular
      ? this.kind === 'choir' && f.sequence % choir.length === 0
      : f.phase === 2 || f.sequence > 3)
  }

  private resolveAttack(attack: Attack) {
    const f = this.fiend, h = this.hero
    const spec = attacks[attack]
    const radial = isRing(attack)
    const at = radial ? position(f) : offset(f, f.yaw, attack === 'lash' || attack === 'reap' ? spec.reach : 2.02)
    this.events.push({ kind: 'impact', attack, at })
    const inArc = Math.abs(angleDelta(f.yaw, bearing(f, h))) <= spec.arc
    const contact = distance(f, h) <= spec.reach && inArc
    if (radial) this.waves.push({ ...at, radius: spec.reach, hit: contact })
    if (contact) this.hurt(spec.damage, f)
  }

  private stepWaves() {
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const wave = this.waves[i]
      wave.radius += tick * 6.6
      if (!wave.hit && distance(this.hero, wave) <= wave.radius + 0.12) {
        wave.hit = true
        this.hurt(26, wave)
      }
      if (wave.radius > 19) this.waves.splice(i, 1)
    }
  }

  /** Add whole percentage points so a full charge is always spendable. */
  private recharge(points: number) {
    const h = this.hero
    h.focus = Math.min(maxFocus, (Math.round(h.focus * 100) + points) / 100)
  }

  private hurt(amount: number, from: Point) {
    const h = this.hero
    if (h.immune > 0) return
    if (h.action === 'roll' && h.time >= rollStart && h.time <= rollEnd) {
      this.recharge(40)
      h.stamina = Math.min(100, h.stamina + 10)
      this.stats.dodges++
      this.events.push({ kind: 'evade', at: position(h) })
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
    this.events.push({ kind: 'damage', at: position(h) })
    if (h.health <= 0) this.finish('lose')
  }

  private finish(result: 'win' | 'lose') {
    this.result = result
    this.events.push({ kind: result, at: position(result === 'win' ? this.fiend : this.hero) })
  }
}
