import { Duel, still, type Move } from './duel.ts'
import {
  areaAt, battleBoundary, bowl, constrain, elevation, enemies, enemyIds, evidence, hoist,
  inside, lanterns, type Area, type EnemyId, type GateState,
} from './layout.ts'
import { angleDelta, bearing, distance, lerp, ramp } from './math.ts'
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

export class Parish {
  readonly file: CaseFile
  readonly gates: GateState
  readonly defeated = new Set<EnemyId>()
  duel!: Duel
  enemy: EnemyId | null = null
  autoLock = true
  gesture = 0
  inspect = false
  notice = ''
  noticeTime = 0
  signals: Signal[] = []
  private readonly persist: (file: CaseFile) => void
  private ride = 0
  private destination = 0
  private liftYaw = 0
  private arriving = false
  private ending = false

  constructor(file: CaseFile = newCase(), save: (file: CaseFile) => void = () => {}) {
    this.file = file
    this.persist = save
    this.gates = { doors: file.doors, sluice: file.sluice, veil: file.bell, lift: -9 }
    this.respawn()
  }

  get hero() { return this.duel.hero }
  get area(): Area { return areaAt(this.hero, this.gates)! }
  get height() { return elevation(this.area, this.hero.z, this.gates) }
  get flasks() { return maxFlasks + (this.file.clues & 1) }
  get riding() { return this.ride > 0 }
  get rested() { return lanterns[this.file.rest].name }

  get objective(): string {
    if (this.file.bell) return this.file.clues === 7 ? 'Case closed · St. Jude stands' : 'Search for the remaining evidence'
    if (this.enemy) return 'Defeat ' + enemies[this.enemy].name
    switch (this.area) {
      case 'street':
      case 'quay':
      case 'steps': return this.file.doors ? 'Enter through the parish doors' : 'Follow the yellow hose to the spillway'
      case 'descent': return 'Descend to the intake lantern'
      case 'lift': return this.height < -4 ? 'Ride the lift to the cloister' : 'Take the west gallery around the church'
      case 'gallery': return 'Follow the cloister to the side entrance'
      case 'porch': return this.file.doors ? 'Cross the veil into the nave' : 'Unbar the red doors from inside'
      case 'nave': return 'Silence the Bell Keeper'
      case 'foundry': return this.file.clues & 2 ? 'Return to the Chainwalk' : 'Investigate the forebay'
      default: return !this.file.fiend ? 'Cross the Chainwalk to the hanging fire'
        : this.file.sluice ? 'Take the west bridge to the service lift' : 'Turn the brass wheel west of the brazier'
    }
  }

  private empower() {
    this.duel.axePower = this.file.clues & 2 ? 1.2 : 1
    this.duel.burstPower = this.file.clues & 4 ? 1.35 : 1
  }

  private explore() {
    const previous = this.duel
    this.duel = new Duel(1, 'roam', (body, before) => constrain(body, before, this.gates))
    if (previous) {
      Object.assign(this.hero, previous.hero, { action: null, time: 0, combo: 0, comboTime: 0, pushX: 0, pushZ: 0 })
      this.duel.viewYaw = previous.locked ? bearing(previous.hero, previous.fiend) : previous.viewYaw
      this.duel.viewPitch = previous.locked ? 0.19 : previous.viewPitch
    }
    this.enemy = null
    this.ending = false
    this.empower()
  }

  private replenish() {
    this.defeated.clear()
    if (this.file.fiend) this.defeated.add('fiend')
    if (this.file.bell) this.defeated.add('bell')
    Object.assign(this.hero, { health: 100, stamina: 100, focus: maxFocus, flasks: this.flasks })
  }

  respawn() {
    const [x, z, yaw] = lanterns[this.file.rest].spawn
    this.ride = this.gesture = this.noticeTime = 0
    this.gates.lift = this.file.rest === 2 ? 0 : -9
    this.gates.veil = this.file.bell
    this.explore()
    Object.assign(this.hero, { x, z, yaw, vx: 0, vz: 0, immune: 0, regenDelay: 0 })
    this.duel.viewYaw = yaw
    this.arriving = this.file.rest === 0
    this.duel.viewPitch = this.file.rest === 0 ? -0.12 : 0.1
    this.replenish()
  }

  alive(id: EnemyId) {
    return !this.defeated.has(id) || this.enemy === id
  }

  private nearby(extended: boolean): EnemyId | null {
    for (const id of enemyIds) {
      const e = enemies[id]
      if (!this.alive(id) || this.height !== e.y) continue
      if (id === 'fiend') {
        if (distance(this.hero, bowl) < 9.2) return id
      } else if (id === 'bell') {
        if (inside(this.hero, -9.45, 9.45, -33, -10.1)) return id
      } else {
        if (id === 'east' && this.hero.x < 40) continue
        if (id === 'road' && this.hero.z < 14) continue
        if (distance(this.hero, e) <= (extended ? 8.1 : 6.23)) return id
      }
    }
    return null
  }

  private engage(id: EnemyId) {
    const prev = this.duel, foe = enemies[id]
    const fight = new Duel(1, foe.kind, battleBoundary(id))
    Object.assign(fight.hero, prev.hero)
    Object.assign(fight.fiend, { x: foe.x, z: foe.z, yaw: foe.yaw })
    fight.viewYaw = prev.viewYaw
    fight.viewPitch = prev.viewPitch
    fight.locked = this.autoLock
    this.duel = fight
    this.enemy = id
    this.noticeTime = 0
    this.empower()
  }

  acquire() {
    this.autoLock = true
    const id = this.nearby(true)
    if (this.riding || this.gesture > 0 || !id) {
      this.say('No target in reach', 1)
      return
    }
    this.engage(id)
  }

  command(command: Command) {
    if (this.riding || this.gesture > 0) return
    if (!this.enemy && (command === 'burst' || command === 'heavy' || command === 'light')) {
      const id = this.nearby(true)
      if (id) this.engage(id)
    }
    this.duel.command(command)
  }

  look(yaw: number, pitch: number) {
    if (pitch || yaw) this.arriving = false
    this.duel.look(yaw, pitch)
  }

  prompt(): Prompt | null {
    if (this.enemy || this.riding || this.gesture > 0) return null
    const h = this.hero
    for (let i = 0; i < evidence.length; i++) {
      if (!(this.file.clues & (1 << i)) && distance(h, evidence[i]) < 2.65) {
        return { use: 'clue', index: i, text: 'Examine evidence ' + (i + 1) }
      }
    }
    for (let i = 0; i < lanterns.length; i++) {
      if (distance(h, lanterns[i]) < 2.82) return { use: 'rest', index: i, text: 'Rest at ' + lanterns[i].name }
    }
    if (!this.file.doors && Math.hypot(h.x, h.z) < 3.05) {
      return { use: 'door', text: h.z > 0 ? 'Try the parish doors' : 'Unbar the front doors' }
    }
    if (this.file.fiend && !this.file.sluice && distance(h, { x: 17.62, z: -42 }) < 3.5) {
      return { use: 'gate', text: 'Raise the sluice gate' }
    }
    if (this.area === 'lift') return { use: 'lift', text: this.gates.lift === 0 ? 'Descend to cistern' : 'Ascend to cloister' }
    if (distance(h, hoist) < 4.8 && this.height !== this.gates.lift) return { use: 'lift', text: 'Call the lift' }
    if (!this.gates.veil && Math.hypot(h.x, h.z + 8) < 3.12) return { use: 'veil', text: 'Cross the veil' }
    if (this.file.bell && Math.hypot(h.x, h.z + 33) < 3.25) return { use: 'altar', text: 'Offer a prayer' }
    return null
  }

  private say(text: string, duration = 2.8) {
    this.notice = text
    this.noticeTime = duration
  }

  interact() {
    const prompt = this.prompt()
    if (!prompt || this.hero.action) return
    const i = prompt.index ?? 0
    this.inspect = prompt.use === 'clue'
    switch (prompt.use) {
      case 'door':
        if (this.hero.z > 0) {
          this.say('Barred from inside · Follow the yellow hose east', 4)
          this.signals.push('denied')
          return
        }
        this.gates.doors = this.file.doors = true
        this.say('Shortcut opened · Engine 7')
        break
      case 'rest':
        this.file.rest = i
        this.replenish()
        this.gesture = 1.24
        this.say('Rested · ' + this.rested + '   /   Watchmen return')
        break
      case 'clue':
        this.file.clues |= 1 << i
        this.empower()
        if (i === 0) this.hero.flasks++
        this.hero.yaw = bearing(this.hero, evidence[i])
        this.gesture = 1.24
        this.say(evidence[i].name + '   /   ' + evidence[i].reward, 3.8)
        break
      case 'gate':
        this.gates.sluice = this.file.sluice = true
        this.say('Sluice raised · West bridge open')
        break
      case 'lift':
        this.ride = 3.85
        this.destination = this.gates.lift === 0 ? -9 : 0
        this.liftYaw = this.duel.viewYaw
        break
      case 'veil':
        this.gates.veil = true
        this.say('The bell calls for you')
        break
      case 'altar':
        this.say(this.file.clues === 7 ? 'St. Jude remembers the crew of Engine 7' : 'Three traces of fire remain in the parish')
        this.gesture = 1.24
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
      this.duel.viewPitch = lerp(-0.12, 0.21, ramp(0, 1.09, this.duel.elapsed))
      if (this.duel.elapsed > 1.09) this.arriving = false
    }
    if (!this.file.bell) this.file.elapsed += tick
    if (this.riding) {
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
    this.gesture = Math.max(0, this.gesture - tick)
    if (!this.enemy && this.gesture === 0 && !this.riding) {
      const id = this.nearby(false)
      if (id) this.engage(id)
    }
    const d = this.duel
    d.step(this.riding || this.gesture > 0 ? still : move)
    if (d.result) this.recordEnd()
    else if (d.kind === 'watch' && distance(d.hero, d.fiend) > 9.4) this.explore()
  }

  private recordEnd() {
    if (this.ending) return
    this.ending = true
    if (this.duel.result === 'lose') {
      this.file.deaths++
    } else if (this.enemy) {
      this.defeated.add(this.enemy)
      if (this.enemy === 'fiend' || this.enemy === 'bell') {
        this.file[this.enemy] = true
        this.signals.push('victory')
      }
    }
    this.persist(this.file)
  }

  leaveBattle() {
    const id = this.enemy
    if (!id || this.duel.result !== 'win') return
    this.explore()
    if (id === 'fiend') this.say('Ash Fiend slain · Turn the brass wheel', 4.2)
    if (id === 'bell') this.say('The bells fall silent', 4)
  }
}
