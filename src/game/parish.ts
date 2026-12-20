import { Duel, type Move } from './duel.ts'
import {
  areaAt, bellBoundary, clearDoor, elevation, enemies, enemyIds, evidence, hoist,
  lanterns, type Area, type EnemyId, type GateState,
} from './layout.ts'
import { angleDelta, bearing, clamp, distance, lerp, ramp } from './math.ts'
import { maxFlasks, maxFocus, tick, type Command } from './moves.ts'

export interface CaseFile {
  rest: number
  clues: number
  fiend: boolean
  sluice: boolean
  doors: boolean
  bell: boolean
  deaths: number
  elapsed: number
}

export function newCase(): CaseFile {
  return { rest: 0, clues: 0, fiend: false, sluice: false, doors: false, bell: false, deaths: 0, elapsed: 0 }
}

type Use = 'rest' | 'clue' | 'lift' | 'door' | 'gate' | 'veil' | 'altar'
interface Prompt { use: Use; text: string; index?: number }
export type Signal = 'rest' | 'clue' | 'lift' | 'gate' | 'door' | 'veil' | 'victory' | 'denied' | 'arrival'
export const gestureDuration = 1.24
const doorDuration = 1.08, sluiceDuration = 0.69

export class Parish {
  readonly file: CaseFile
  readonly gates: GateState
  duel!: Duel
  private world!: Duel
  gesture = 0
  inspecting: number | null = null
  notice = ''
  noticeTime = 0
  signals: Signal[] = []
  private readonly persist: (file: CaseFile) => void
  private ride = 0
  private destination = 0
  private liftYaw = 0
  private gestureYaw = 0
  private doorTime = 0
  private sluiceTime = 0
  private arriving = false

  constructor(file: CaseFile = newCase(), save: (file: CaseFile) => void = () => {}) {
    this.file = file
    this.persist = save
    this.gates = { doors: file.doors, sluice: file.sluice, veil: file.bell, lift: -9 }
    this.respawn()
  }

  get hero() { return this.duel.hero }
  get enemy() { return this.duel.kind === 'bell' ? 'bell' : null }
  get defeated() { return new Set(enemyIds.filter(id => !this.alive(id))) }
  get area(): Area { return areaAt(this.hero, this.gates)! }
  get opening() { return this.duel.inWorld && this.file.rest === 0 ? 1 - ramp(0, 1.09, this.duel.elapsed) : 0 }
  get height() { return elevation(this.area, this.hero.z, this.gates) }
  get flasks() { return maxFlasks + (this.file.clues & 1) }
  get riding() { return this.ride > 0 && this.area === 'lift' }
  get inspect() { return this.inspecting !== null }
  get doorProgress() { return this.file.doors ? 1 - this.doorTime / doorDuration : 0 }
  get sluiceProgress() { return this.file.sluice ? 1 - this.sluiceTime / sluiceDuration : 0 }
  get rested() { return lanterns[this.file.rest].name }

  get clueCount() { return evidence.filter((_, i) => this.file.clues & (1 << i)).length }

  private empower() {
    this.duel.axePower = this.file.clues & 2 ? 1.2 : 1
    this.duel.burstPower = this.file.clues & 4 ? 1.35 : 1
  }

  private releaseTarget() {
    if (!this.duel.locked) return
    this.duel.viewYaw = bearing(this.hero, this.duel.fiend)
    this.duel.viewPitch = .19
    this.duel.locked = false
  }

  private replenish() {
    if (this.file.fiend) {
      const fiend = this.world.foes.find(f => f.id === 'fiend')!
      fiend.health = 0
      fiend.deathTime = 10
    }
    Object.assign(this.hero, { health: 100, stamina: 100, focus: maxFocus, flasks: this.flasks })
  }

  respawn() {
    const [x, z, yaw] = lanterns[this.file.rest].spawn
    this.ride = this.gesture = this.noticeTime = 0
    this.inspecting = null
    this.doorTime = this.sluiceTime = 0
    this.gates.doors = this.file.doors
    this.gates.sluice = this.file.sluice
    this.gates.lift = this.file.rest === 2 ? 0 : -9
    this.gates.veil = this.file.bell
    this.duel = this.world = Duel.world(this.gates)
    this.empower()
    Object.assign(this.hero, { x, z, yaw })
    this.duel.viewYaw = yaw
    this.arriving = this.file.rest === 0
    this.duel.viewPitch = this.arriving ? -.32 : .1
    this.replenish()
  }

  alive(id: EnemyId) {
    if (id === 'bell') return !this.file.bell
    return this.world.foes.some(f => f.id === id && f.health > 0)
  }

  private enterNave() {
    this.releaseTarget()
    this.gates.veil = false
    this.world.events.length = 0
    this.duel = new Duel(1, 'bell', bellBoundary, [enemies.bell])
    this.duel.enterFrom(this.world)
    this.duel.locked = true
    this.noticeTime = 0
    this.empower()
  }

  acquire() {
    if (this.riding || this.gesture > 0 || this.duel.result) return
    if (!this.duel.acquire()) this.say('No target', 1)
  }

  command(command: Command) {
    if (this.riding || this.gesture > 0) return
    this.duel.command(command)
  }

  look(yaw: number, pitch: number) {
    if (pitch || yaw) this.arriving = false
    this.duel.look(yaw, pitch)
  }

  prompt(): Prompt | null {
    if (this.enemy || this.duel.result || this.riding || this.gesture > 0) return null
    const h = this.hero
    for (let i = 0; i < evidence.length; i++) {
      if (!(this.file.clues & (1 << i)) && distance(h, evidence[i]) < 2.65) {
        return { use: 'clue', index: i, text: 'Examine #' + (i + 1) }
      }
    }
    for (let i = 0; i < lanterns.length; i++) {
      if (distance(h, lanterns[i]) < 2.82) return { use: 'rest', index: i, text: 'Rest & save' }
    }
    if (!this.file.doors && Math.hypot(h.x, h.z) < 3.05) {
      return { use: 'door', text: h.z > 0 ? 'Try doors' : 'Open shortcut' }
    }
    if (!this.file.sluice && distance(h, { x: 15.8, z: -39.1 }) < 4.25) {
      return { use: 'gate', text: 'Raise gate' }
    }
    if (this.area === 'lift') return { use: 'lift', text: this.gates.lift === 0 ? 'Descend' : 'Ascend' }
    if (!this.ride && distance(h, hoist) < 4.8 && this.height !== this.gates.lift) return { use: 'lift', text: 'Call lift' }
    if (!this.gates.veil && Math.hypot(h.x, h.z + 8) < 3.12) return { use: 'veil', text: 'Cross veil' }
    if (this.file.bell && Math.hypot(h.x, h.z + 33) < 3.25) return { use: 'altar', text: 'Pray' }
    return null
  }

  private say(text: string, duration = 2.8) {
    this.notice = text
    this.noticeTime = duration
  }

  interact() {
    const prompt = this.prompt()
    if (!prompt || this.hero.action || this.duel.queued) return
    const i = prompt.index ?? 0
    switch (prompt.use) {
      case 'door':
        if (this.hero.z > 0) {
          this.say('Barred inside · Follow hose', 4)
          this.signals.push('denied')
          return
        }
        this.file.doors = true
        this.doorTime = doorDuration
        this.say('Shortcut opened')
        break
      case 'rest':
        this.releaseTarget()
        this.file.rest = i
        this.world.resetWorld()
        this.replenish()
        this.gestureYaw = bearing(this.hero, lanterns[i])
        this.gesture = gestureDuration
        this.say('Saved · Enemies return')
        break
      case 'clue':
        this.releaseTarget()
        this.inspecting = i
        this.file.clues |= 1 << i
        this.empower()
        if (i === 0) this.hero.flasks++
        this.gestureYaw = bearing(this.hero, evidence[i])
        this.gesture = gestureDuration
        this.say(evidence[i].reward, 3.8)
        break
      case 'gate':
        this.file.sluice = true
        this.sluiceTime = sluiceDuration
        this.say('Bridge open')
        break
      case 'lift':
        if (this.area === 'lift') this.releaseTarget()
        this.ride = 3.85
        this.destination = this.gates.lift === 0 ? -9 : 0
        this.liftYaw = this.duel.viewYaw
        break
      case 'veil':
        this.gates.veil = true
        break
      case 'altar':
        this.releaseTarget()
        this.say(this.file.clues === 7 ? 'Case closed' : 'Evidence ' + this.clueCount + '/3')
        this.gestureYaw = bearing(this.hero, { x: 0, z: -34.21 })
        this.gesture = gestureDuration
        this.signals.push('rest')
        return
    }
    this.signals.push(prompt.use)
    this.persist(this.file)
  }

  step(move: Move) {
    this.noticeTime = Math.max(0, this.noticeTime - tick)
    if (this.duel.result) return
    if (this.arriving) {
      // Start low on the cathedral, then reveal the hose at the player's feet.
      this.duel.viewPitch = lerp(.21, -.32, this.opening)
      if (!this.opening) this.arriving = false
    }
    if (!this.file.bell) this.file.elapsed += tick
    if (this.ride > 0) {
      this.ride = Math.max(0, this.ride - tick)
      const u = ramp(3.85, 0, this.ride)
      this.gates.lift = lerp(this.destination === 0 ? -9 : 0, this.destination, u)
      if (this.area === 'lift') {
        this.hero.x *= 0.963
        this.hero.z = lerp(this.hero.z, hoist.z, 0.037)
        this.duel.viewYaw = this.liftYaw + angleDelta(this.liftYaw, this.destination === 0 ? -Math.PI / 2 : Math.PI / 2) * u
        this.duel.viewPitch = lerp(this.duel.viewPitch, 0.12, 0.015)
      }
      if (!this.ride) this.signals.push('arrival')
    }
    // Save the unlock immediately, but wait for the moving panels to clear
    // the investigator. The grate is 2.3 m up halfway through its travel.
    if (this.doorTime > 0) {
      this.doorTime = Math.max(0, this.doorTime - tick)
      if (!this.gates.doors && this.doorProgress >= 0.84) {
        this.gates.doors = true
        for (const foe of this.world.foes) if (foe.health > 0) clearDoor(foe, this.gates)
      }
    }
    if (this.sluiceTime > 0) {
      this.sluiceTime = Math.max(0, this.sluiceTime - tick)
      this.gates.sluice = this.sluiceProgress >= 0.5
    }
    if (this.gesture > 0) {
      this.hero.yaw += clamp(angleDelta(this.hero.yaw, this.gestureYaw), -14 * tick, 14 * tick)
      this.gesture = Math.max(0, this.gesture - tick)
      if (!this.gesture) this.inspecting = null
    }
    if (this.duel.inWorld && !this.file.bell && this.area === 'nave' && this.hero.z < -10.1) this.enterNave()
    const d = this.duel
    d.step(move, this.riding || this.gesture > 0)
    const slain = d.inWorld && !this.file.fiend && !this.alive('fiend')
    if (slain) this.file.fiend = true
    if (d.result === 'lose') this.file.deaths++
    if (d.result === 'win' && this.enemy === 'bell') {
      this.file.bell = true
      this.gates.veil = true
      this.signals.push('victory')
    }
    if (slain || d.result) this.persist(this.file)
  }

  leaveBattle() {
    if (this.enemy !== 'bell' || this.duel.result !== 'win') return
    this.releaseTarget()
    this.world.enterFrom(this.duel)
    this.duel = this.world
    Object.assign(this.hero, { action: null, time: 0, combo: 0, comboTime: 0, pushX: 0, pushZ: 0 })
  }
}
