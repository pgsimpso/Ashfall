import { hints } from './hints.ts'
import type { Request } from '../game/controls.ts'
import type { Cue, Duel, Move } from '../game/duel.ts'
import { attacks, maxFocus } from '../game/moves.ts'
import { bearing, clamp } from '../game/math.ts'
import { waypoint } from '../game/wayfinder.ts'
import { drawChart } from './chart.ts'
import { enemies, roadPack } from '../game/layout.ts'
import type { Parish } from '../game/parish.ts'
import { duration, preferences, progress, record } from './preferences.ts'

function find<T extends HTMLElement = HTMLElement>(selector: string) {
  return document.querySelector<T>(selector)!
}

function meter(name: string) {
  const bar = find('#' + name)
  let previous = -1, max = 0
  return (value: number, limit = 100) => {
    if (max !== limit) bar.setAttribute('aria-valuemax', String(limit))
    if (value !== previous || limit !== max) {
      bar.style.setProperty('--value', String(value / limit))
      bar.setAttribute('aria-valuenow', value.toFixed(2))
      previous = value
      max = limit
    }
  }
}

const warnings = {
  flasks: 'Empty',
  stamina: 'Exhausted',
  focus: 'Axe hits recharge',
  healthy: 'Full health',
}

type Projection = { x: number; y: number; z: number }

function packHud() {
  const pack = find('#pack'), cycle = find('#switch')
  const bars = roadPack.map((_, i) => ({ node: find('#hound-' + i), health: meter('hound-' + i) }))
  return (duel: Duel, points: Projection[], canSwitch: boolean) => {
    cycle.hidden = !canSwitch
    pack.hidden = duel.foes.length < 2 || !!duel.result
    if (pack.hidden) return
    const width = clamp(innerWidth * .09, 49, 105)
    const margin = width / 2 + 17
    const marks = points.map(p => {
      // Perspective projection mirrors points behind the camera.
      const behind = Math.abs(p.z) > 1
      const projected = behind ? (p.x > 0 ? -1 : innerWidth + 1) : innerWidth * (.5 + p.x / 2)
      const x = clamp(projected, margin, innerWidth - margin)
      const y = behind ? innerHeight * .58 : clamp(innerHeight * (.5 - p.y / 2) - 5, 88, innerHeight * .62)
      return { projected, x, y }
    })
    const placed: { x: number; y: number }[] = []
    for (const [i, f] of duel.foes.entries()) {
      const { node, health } = bars[i]
      node.hidden = !f.health
      if (node.hidden) continue
      health(f.health, f.maxHealth)
      node.classList.toggle('selected', duel.locked && f === duel.fiend)
      const until = f.attack ? attacks[f.attack].contact - f.time : Infinity
      node.classList.toggle('incoming', until > 0 && until < .42)
      const { projected, x } = marks[i]
      let y = marks[i].y
      // Where the pack bunches up, clear the highest crest before stacking.
      marks.forEach((mark, j) => {
        if (duel.foes[j].health && Math.abs(mark.x - x) < width * .8) y = Math.min(y, mark.y)
      })
      const overlaps = () => placed.some(b => Math.abs(b.x - x) < width + 5 && Math.abs(b.y - y) < 22)
      while (y >= 110 && overlaps()) y -= 22
      while (overlaps()) y += 22
      placed.push({ x, y })
      node.classList.toggle('left', projected < x)
      node.classList.toggle('right', projected > x)
      node.style.transform = 'translate(' + Math.round(x - width / 2) + 'px,' + Math.round(y) + 'px)'
    }
  }
}

export function hud(dispatch: (request: Request) => void, analog: Move, parish?: Parish) {
  const ui = find('#hud')
  const panel = find<HTMLDialogElement>('#panel')
  const title = find('#heading'), primary = find<HTMLButtonElement>('#primary'), restart = find('#restart')
  const guide = find('#guide'), result = find('#result')
  const flasks = find('#flasks'), charges = find('#charges')
  const health = meter('health'), stamina = meter('stamina'), focus = meter('focus'), boss = meter('boss-health')
  const notice = find('#notice'), damage = find('#damage'), bossName = find('.boss-heading h1')
  const sound = find('.menu [data-action=mute]'), fullscreen = find('.menu [data-action=fullscreen]')
  const lock = find('.menu [data-action=lock]'), target = find('#target')
  const options = find('#options'), chart = find('#chart')
  const starting = find('.engage')
  const objective = find('#objective'), direction = find('#objective i'), goal = find('#objective span')
  const interact = find('#use'), label = find('#use span')
  const mode = find('#mode')
  const stick = find('#stick')
  const vigils = find('#vigils')
  let choice = 1, current = 1, inCombat = false
  const device = hints()
  const drawPack = packHud()
  let pointer: number | null = null
  let expires = 0, damageUntil = 0, accumulated = 0
  let prevDuel: Duel | undefined
  let resultTime: ReturnType<typeof record> | undefined

  function ready() {
    document.body.classList.toggle('parish', !!parish)
    if (parish) {
      find('.engage b').textContent = 'Explore'
      mode.textContent = 'Practice duel'
    }
    find('#loading').remove()
    ui.hidden = false
    settings()
  }

  function settings() {
    const muted = preferences.muted
    sound.title = muted ? 'Enable sound (M)' : 'Mute (M)'
    sound.setAttribute('aria-label', sound.title)
    sound.querySelector('use')!.setAttribute('href', muted ? '#sound-off' : '#sound-on')
    const speaker = find('.settings [data-action=mute]')
    speaker.setAttribute('aria-label', sound.title)
    speaker.title = sound.title
    speaker.querySelector('use')!.setAttribute('href', muted ? '#sound-off' : '#sound-on')
    find('.settings [data-action=quality] em').textContent = preferences.low ? 'Low' : 'High'
    find('.settings [data-action=motion] em').textContent = preferences.reduced ? 'Reduced' : 'Full'
    fullscreen.hidden = !document.fullscreenEnabled
    fullscreen.title = document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen'
    fullscreen.setAttribute('aria-label', fullscreen.title)
    fullscreen.querySelector('use')!.setAttribute('href', document.fullscreenElement ? '#exit-full' : '#full')
  }

  function message(text: string, t: number, duration = 1.4) {
    expires = t + duration
    notice.textContent = text
  }

  function process(event: Cue, time: number) {
    switch (event.kind) {
      case 'blocked': message(warnings[event.reason], time, 0.88); break
      case 'evade': message('Perfect dodge', time, 0.71); break
      case 'stagger': message('Staggered', time, 0.88); break
      case 'strike':
        accumulated = (time < damageUntil ? accumulated : 0) + event.damage
        damage.textContent = String(accumulated)
        damageUntil = time + 1.05
        break
    }
  }

  function update(duel: Duel, time: number, active: boolean, aim: Projection, pack: Projection[], canSwitch: boolean) {
    if (prevDuel !== duel) {
      prevDuel = duel
      resultTime = undefined
      notice.textContent = damage.textContent = ''
      expires = damageUntil = 0
      ui.classList.toggle('pack', duel.foes.length > 1)
      bossName.textContent = duel.level === 1 ? 'Ash Fiend' : 'Ash Fiend · ' + duel.level
    }
    // Save on the decisive hit, even if the player skips the ending with R.
    if (parish) {
      ui.classList.toggle('roam', !parish.enemy)
      const next = waypoint(parish)
      const prompt = parish.prompt()
      objective.hidden = !next || !!(prompt && (prompt.use === 'veil' || prompt.use === 'gate' ||
        (prompt.use === 'door' && parish.hero.z < 0)))
      if (next && !objective.hidden) {
        if (goal.textContent !== next.label) goal.textContent = next.label
        const angle = bearing(duel.hero, next) - duel.viewYaw
        direction.style.transform = 'rotate(' + angle.toFixed(3) + 'rad)'
      }
      interact.hidden = !prompt || !active || parish.noticeTime > 0
      if (prompt && label.textContent !== prompt.text) label.textContent = prompt.text
      const name = duel.foes.length > 1 ? 'Glassback Pack' : parish.enemy && enemies[parish.enemy].name
      if (name && bossName.textContent !== name) {
        bossName.textContent = name
        find('#boss-health').setAttribute('aria-label', bossName.textContent + ' health')
      }
    } else if (duel.result) resultTime ??= record(duel.level, duel.elapsed, duel.result === 'win')
    ui.classList.toggle('playing', active)
    if (lock.getAttribute('aria-pressed') !== String(duel.locked)) {
      lock.setAttribute('aria-pressed', String(duel.locked))
      lock.title = duel.locked ? 'Unlock camera (T)' : 'Lock on (T)'
    }
    target.hidden = !active || !duel.locked || !!duel.result || Math.abs(aim.z) > 1
    if (!target.hidden) {
      target.style.left = (aim.x * 50 + 50) + '%'
      target.style.top = (50 - aim.y * 50) + '%'
    }
    starting.tabIndex = active ? -1 : 0
    const h = duel.hero
    health(h.health)
    stamina(h.stamina)
    focus(h.focus, maxFocus)
    boss(duel.fiend.health, duel.fiend.maxHealth)
    drawPack(duel, pack, canSwitch)
    if (flasks.textContent !== String(h.flasks)) flasks.textContent = String(h.flasks)
    if (charges.textContent !== String(Math.floor(h.focus))) charges.textContent = String(Math.floor(h.focus))
    find('.heal').classList.toggle('empty', !h.flasks)
    find('.burst').classList.toggle('empty', h.focus < 1)
    for (const event of duel.events) process(event, time)
    if (time > expires && notice.textContent) notice.textContent = ''
    if (parish && parish.noticeTime > 0 && notice.textContent !== parish.notice) message(parish.notice, time, parish.noticeTime)
    if (time > damageUntil && damage.textContent) damage.textContent = ''
  }

  function open() {
    ui.hidden = true
    if (!panel.open) panel.showModal()
    primary.focus({ preventScroll: true })
    panel.scrollTop = 0
  }

  function close() {
    panel.close()
    ui.hidden = false
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  }

  function select(level: number) {
    const last = progress.unlocked
    choice = level < 1 ? last : level > last ? 1 : level
    vigils.hidden = !!parish || last === 1
    find('#vigils span').textContent = 'Vigil ' + choice + ' / ' + last
    const change = !parish && current !== choice
    primary.textContent = change ? 'Fight' : inCombat ? 'Resume' : parish ? 'Explore' : 'Fight'
    primary.dataset.action = 'start'
    restart.hidden = change || !inCombat
    restart.dataset.action = 'retry'
    restart.textContent = parish ? 'Respawn' : 'Restart'
  }
  find('#vigils button:first-child').addEventListener('click', () => select(choice - 1))
  find('#vigils button:last-child').addEventListener('click', () => select(choice + 1))

  type Page = 'pause' | 'help' | 'map' | 'result'
  let screen: Page = 'pause', origin: Page | null = null

  function page(view: Page) {
    if (view === 'help' || view === 'map') {
      if (panel.open && (screen === 'pause' || screen === 'result')) origin = screen
      title.textContent = view === 'map' ? 'St. Jude' : 'Controls'
      if (view === 'map' && parish) drawChart(chart, parish)
      primary.dataset.action = 'pause'
      primary.textContent = origin || !inCombat ? 'Back' : 'Resume'
      restart.hidden = true
    } else {
      origin = null
      if (view === 'pause') {
        title.textContent = 'Paused'
        select(choice)
      }
    }
    screen = view
    panel.dataset.page = view
    panel.classList.toggle('defeat', view === 'result' && !won)
    options.hidden = view !== 'pause'
    guide.hidden = view !== 'help'
    chart.hidden = view !== 'map'
    result.hidden = view !== 'result'
    open()
  }

  function back() {
    if (!origin) return false
    if (origin === 'result') showResult()
    else page('pause')
    return true
  }

  function pause(active: boolean, view: 'pause' | 'help' | 'map', level: number) {
    inCombat = active
    current = choice = level
    origin = null
    page(view)
  }

  let won = false, nextLevel = 1
  function showResult() {
    title.textContent = won ? parish ? 'Bell silenced' : 'Fiend slain' : 'You fell'
    primary.dataset.action = 'start'
    primary.textContent = parish ? won ? 'Explore' : 'Respawn' : won ? 'Vigil ' + nextLevel : 'Retry'
    restart.hidden = false
    restart.textContent = won ? parish ? 'Practice duel' : 'Rematch' : 'Controls'
    restart.dataset.action = won ? parish ? 'mode' : 'retry' : 'help'
    page('result')
  }

  function finish(duel: Duel) {
    won = duel.result === 'win'
    nextLevel = duel.level + 1
    const { best, improved } = resultTime ?? { best: 0, improved: false }
    const stats = parish ? [
      ['Time', duration(parish.file.elapsed)], ['Deaths', parish.file.deaths],
      won ? ['Evidence', parish.clueCount + '/3'] : ['Lantern', parish.rested],
    ] : [
      ['Time', duration(duel.elapsed)], ['Dodges', duel.stats.dodges],
      best ? [improved ? 'Record' : 'Best', duration(best)] : ['Hits', duel.stats.hits],
    ]
    for (const [i, item] of document.querySelectorAll('.record div').entries()) {
      item.querySelector('span')!.textContent = String(stats[i][0])
      item.querySelector('strong')!.textContent = String(stats[i][1])
    }
    showResult()
  }

  function releaseStick() {
    pointer = null
    analog.forward = analog.right = 0
    analog.sprint = false
    stick.style.removeProperty('--x')
    stick.style.removeProperty('--y')
  }
  function drag(event: PointerEvent) {
    if (pointer !== event.pointerId) return
    const r = stick.getBoundingClientRect()
    const x = event.clientX - r.left - r.width / 2
    const y = event.clientY - r.top - r.height / 2
    const max = 0.36 * r.width, scale = Math.max(max, Math.hypot(x, y))
    analog.forward = -y / scale
    analog.right = x / scale
    analog.sprint = scale > max * 1.53
    stick.style.setProperty('--x', analog.right * max + 'px')
    stick.style.setProperty('--y', -analog.forward * max + 'px')
  }
  stick.addEventListener('pointerdown', e => {
    pointer = e.pointerId
    stick.setPointerCapture(pointer)
    drag(e)
    dispatch('move')
  })
  stick.addEventListener('pointermove', drag)
  stick.addEventListener('lostpointercapture', releaseStick)

  for (const button of document.querySelectorAll<HTMLButtonElement>('button[data-action]')) {
    // Combat buttons respond on contact, including simultaneous thumb + stick input.
    const instant = ['roll', 'heal', 'burst', 'light', 'heavy'].includes(button.dataset.action!)
    button.addEventListener('pointerdown', e => {
      if (instant && e.button === 0) {
        e.preventDefault()
        dispatch(button.dataset.action as Request)
      }
    })
    button.addEventListener('click', e => {
      if (!instant || e.detail === 0) dispatch(button.dataset.action as Request)
      if (!panel.open) button.blur()
    })
  }
  panel.addEventListener('cancel', e => {
    e.preventDefault()
    dispatch('pause')
  })
  document.addEventListener('fullscreenchange', settings)
  return { ready, device, update, close, pause, page, back, get screen() { return screen }, finish, settings, message, releaseStick, get choice() { return choice } }
}
