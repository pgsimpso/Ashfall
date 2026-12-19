import type { Request } from '../game/controls.ts'
import type { Cue, Duel, Move } from '../game/duel.ts'
import { maxFocus } from '../game/moves.ts'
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
  flasks: 'No flasks left',
  stamina: 'Catch your breath',
  focus: 'Land axe hits to recharge',
  healthy: 'Health is full',
}

export function hud(dispatch: (request: Request) => void, analog: Move) {
  const ui = find('#hud')
  const panel = find<HTMLDialogElement>('#panel')
  const title = find('#heading'), primary = find<HTMLButtonElement>('#primary'), restart = find('#restart')
  const guide = find('#guide'), result = find('#result')
  const flasks = find('#flasks'), charges = find('#charges')
  const health = meter('health'), stamina = meter('stamina'), focus = meter('focus'), boss = meter('boss-health')
  const notice = find('#notice'), damage = find('#damage'), bossName = find('.boss-heading h1')
  const sound = find('.menu [data-action=mute]'), fullscreen = find('.menu [data-action=fullscreen]')
  const lock = find('.menu [data-action=lock]'), target = find('#target')
  const starting = find('.engage')
  const stick = find('#stick')
  const vigils = find('#vigils')
  let choice = 1, current = 1, inCombat = false
  let touch = matchMedia('(pointer: coarse)').matches
  let pad = false
  let pointer: number | null = null
  let expires = 0, damageUntil = 0, accumulated = 0
  let prevDuel: Duel | undefined
  let resultTime: ReturnType<typeof record> | undefined

  function ready() {
    find('#loading').remove()
    ui.hidden = false
    document.body.classList.toggle('mobile', touch)
    settings()
  }

  function settings() {
    const muted = preferences.muted
    sound.title = muted ? 'Enable sound (M)' : 'Mute (M)'
    sound.setAttribute('aria-label', sound.title)
    sound.querySelector('use')!.setAttribute('href', muted ? '#sound-off' : '#sound-on')
    find('.settings [data-action=mute] em').textContent = muted ? 'Off' : 'On'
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
      case 'rage': message('The fiend ignites', time); break
      case 'evade': message('Perfect dodge', time, 0.71); break
      case 'stagger': message('Staggered', time, 0.88); break
      case 'heal': message('Vitality restored', time, 0.91); break
      case 'strike':
        accumulated = (time < damageUntil ? accumulated : 0) + event.damage
        damage.textContent = String(accumulated)
        damageUntil = time + 1.05
        break
    }
  }

  function update(duel: Duel, time: number, active: boolean, hasPad: boolean, aim: { x: number; y: number; z: number }) {
    if (prevDuel !== duel) {
      prevDuel = duel
      resultTime = undefined
      notice.textContent = damage.textContent = ''
      expires = damageUntil = 0
      bossName.textContent = duel.level === 1 ? 'Ash Fiend' : 'Ash Fiend · ' + duel.level
    }
    // Save on the decisive hit, even if the player skips the ending with R.
    if (duel.result) resultTime ??= record(duel.level, duel.elapsed, duel.result === 'win')
    if (pad !== hasPad) {
      pad = hasPad
      document.body.classList.toggle('pad', pad)
      const hints: Record<string, [string, string]> = {
        heal: ['F', 'X'], burst: ['Q', 'Y'], heavy: ['K', 'RT'],
        light: ['J', 'RB'], roll: ['Space', 'B'], start: ['Enter', 'A'],
      }
      for (const [key, names] of Object.entries(hints)) {
        find('#hud [data-action=' + key + '] kbd').textContent = names[+hasPad]
      }
    }
    ui.classList.toggle('playing', active)
    lock.setAttribute('aria-pressed', String(duel.locked))
    lock.title = duel.locked ? 'Unlock camera (T)' : 'Lock on (T)'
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
    if (flasks.textContent !== String(h.flasks)) flasks.textContent = String(h.flasks)
    if (charges.textContent !== String(Math.floor(h.focus))) charges.textContent = String(Math.floor(h.focus))
    find('.heal').classList.toggle('empty', !h.flasks)
    find('.burst').classList.toggle('empty', h.focus < 1)
    for (const event of duel.events) process(event, time)
    if (time > expires && notice.textContent) notice.textContent = ''
    if (time > damageUntil && damage.textContent) damage.textContent = ''
  }

  function open() {
    ui.hidden = true
    panel.showModal()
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
    vigils.hidden = last === 1
    find('#vigils span').textContent = 'Vigil ' + choice + ' of ' + last
    const change = current !== choice
    primary.textContent = change ? 'Start vigil ' + choice : inCombat ? 'Resume' : 'Begin duel'
    const retry = inCombat && !change
    restart.dataset.action = retry ? 'retry' : 'pause'
    restart.textContent = retry ? 'Restart' : 'Back'
  }
  find('#vigils button:first-child').addEventListener('click', () => select(choice - 1))
  find('#vigils button:last-child').addEventListener('click', () => select(choice + 1))

  function pause(active: boolean, help: boolean, level: number) {
    panel.classList.remove('defeat')
    guide.hidden = false
    result.hidden = true
    title.textContent = help ? 'Controls' : 'Paused'
    inCombat = active
    current = level
    select(level)
    open()
  }

  function finish(duel: Duel) {
    const won = duel.result === 'win'
    const { best, improved } = resultTime!
    const left = Math.ceil(duel.fiend.health / duel.fiend.maxHealth * 100)
    guide.hidden = true
    result.hidden = false
    panel.classList.toggle('defeat', !won)
    title.textContent = won ? 'Fiend slain' : 'You fell'
    find('#summary').textContent = won
      ? (improved ? 'A new best time for the parish.' : 'The nave falls silent. St. Jude stands.')
      : 'The Ash Fiend survived with ' + left + '% health.'
    find('#duration').textContent = duration(duel.elapsed)
    find('#hits').textContent = String(duel.stats.hits)
    find('#dodges').textContent = String(duel.stats.dodges)
    find('#best').textContent = best ? duration(best) : '—'
    find('#debrief').textContent = won
      ? 'A stronger fiend awaits. You can switch vigils in Controls.'
      : !duel.stats.bursts ? 'Fire the lantern as the fiend winds up to interrupt it, then close in with your axe.'
      : !duel.stats.dodges ? 'Watch the mace. Roll as it flares, then counter before the fiend recovers.'
      : 'Save stamina for a roll. Dodge into the expanding fire ring to pass through it.'
    primary.textContent = won ? 'Vigil ' + (duel.level + 1) : 'Try again'
    restart.textContent = won ? 'Rematch' : 'Controls'
    restart.dataset.action = won ? 'retry' : 'help'
    open()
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
  window.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' && !touch) {
      touch = true
      document.body.classList.add('mobile')
    }
  }, { capture: true })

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
  return { ready, update, close, pause, finish, settings, message, releaseStick, get choice() { return choice } }
}
