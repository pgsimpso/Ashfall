import './styles.css'
import { createStage } from './view/stage.ts'
import { controls, type Request } from './game/controls.ts'
import { Duel } from './game/duel.ts'
import { Parish } from './game/parish.ts'
import { tick } from './game/moves.ts'
import { hud } from './ui/hud.ts'
import { loadCase, progress, saveCase, toggle } from './ui/preferences.ts'
import { sound } from './audio/sound.ts'

async function main() {
  const canvas = document.querySelector('canvas')!
  const audio = sound()
  const parish = new URLSearchParams(location.search).has('duel') ? undefined : new Parish(loadCase(), saveCase)
  const stage = await createStage(canvas, parish)
  let duel = parish?.duel ?? new Duel(progress.selected)
  let active = false, paused = false, finished = false
  let time = 0, endTime = 0, remaining = 0, previous = 0
  let redraw = true
  const canSwitch = () => active && !paused && !duel.result && duel.locked && duel.foes.length > 1
    && duel.foes.some(f => f !== duel.fiend && f.health > 0)
  const input = controls(canvas, dispatch, () => duel.locked, canSwitch)
  const ui = hud(dispatch, input.analog, parish)

  function dispatch(action: Request) {
    request(action)
    if (!paused) audio.sync(!active)
  }

  function reset(level: number, begin: boolean) {
    if (parish) {
      if (duel.result === 'win') parish.leaveBattle()
      else parish.respawn()
      duel = parish.duel
    } else {
      progress.selected = level
      duel = new Duel(level)
    }
    endTime = remaining = 0
    paused = finished = false
    active = begin
    ui.close()
    input.clear()
    ui.releaseStick()
  }

  function pause(view: 'pause' | 'help' | 'map') {
    if (paused || duel.result) return
    input.clear()
    ui.releaseStick()
    ui.pause(active, view, duel.level)
    paused = true
    audio.sync(true)
  }

  function request(action: Request) {
    switch (action) {
      case 'next':
      case 'previous':
        if (canSwitch()) duel.cycleTarget(action === 'next' ? 1 : -1)
        return
      case 'mode':
        location.search = parish ? '?duel' : '?parish'
        return
      case 'use':
        if (parish && !paused && !duel.result) {
          active = true
          parish.interact()
        }
        return
      case 'lock':
        if (paused || duel.result) return
        if (parish && !parish.enemy) {
          parish.acquire()
          duel = parish.duel
          return
        }
        if (duel.locked) stage.unlock(duel)
        else duel.locked = true
        if (parish) parish.autoLock = duel.locked
        return
      case 'fullscreen': {
        const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
        change.catch(() => ui.message('Fullscreen unavailable', time))
        return
      }
      case 'mute':
      case 'quality':
      case 'motion':
        toggle(action === 'quality' ? 'low' : action === 'motion' ? 'reduced' : 'muted')
        if (action !== 'mute') stage.resize()
        ui.settings()
        redraw = true
        return
      case 'map':
      case 'pause':
      case 'help':
        if (!parish && action === 'map') return
        if (paused || finished) {
          if (action !== 'pause' && action !== ui.screen) ui.page(action)
          else if (!ui.back() && paused) {
            paused = false
            input.clear()
            ui.close()
          }
        } else pause(action)
        return
      case 'retry':
        if (paused || finished || endTime > 0.72) reset(duel.level, true)
        return
      case 'move':
        if (!paused && !duel.result) active = true
        return
      case 'start':
        if (finished) return reset(duel.level + (duel.result === 'win' ? 1 : 0), true)
        if (parish && active && !paused) return parish.interact()
        if (paused && ui.choice !== duel.level) return reset(ui.choice, true)
        if (paused) {
          paused = false
          input.clear()
          ui.close()
        }
        active = true
        return
      default:
        if (paused || duel.result) return
        active = true
        if (parish) {
          parish.command(action)
          duel = parish.duel
        } else duel.command(action)
    }
  }

  window.addEventListener('blur', () => { if (active) pause('pause') })
  document.addEventListener('visibilitychange', () => { if (document.hidden && active) pause('pause') })
  window.addEventListener('resize', () => { redraw = true })

  function frame(now: number) {
    ui.device(input.poll(active && !paused, duel.canSprint))
    // Keep high refresh rates for the duel, but spare the GPU on the opening shot.
    if (!active && !redraw && now - previous < 15.5) {
      requestAnimationFrame(frame)
      return
    }
    const dt = Math.max(0, Math.min(0.067, (now - previous) * 0.001))
    previous = now
    if (!paused && !finished) {
      time += dt
      const aim = input.look(dt)
      if (parish) parish.look(aim.yaw, aim.pitch)
      else duel.look(aim.yaw, aim.pitch)
      if (duel.result) endTime += dt
      if (active && !duel.result) {
        remaining += dt
        const movement = input.move()
        while (remaining >= tick) {
          if (parish) {
            parish.step(movement)
            duel = parish.duel
          } else duel.step(movement)
          remaining -= tick
        }
      }
      const steps = stage.draw(duel, time, dt, endTime)
      if (active) audio.update(duel, steps.hero, steps.fiend, parish)
      ui.update(duel, time, active, steps.target, steps.pack, canSwitch())
      duel.events.length = 0
      if (parish) parish.signals.length = 0
      if (parish && duel.result === 'win' && parish.enemy !== 'bell' && endTime >= (duel.regular ? 1.52 : 2.32)) {
        parish.leaveBattle()
        duel = parish.duel
        endTime = 0
      } else if (endTime >= (duel.result === 'win' ? 2.41 : 1.68)) {
        finished = true
        ui.finish(duel)
      }
    } else if (redraw) stage.draw(duel, time, 0, endTime)
    redraw = false
    requestAnimationFrame(frame)
  }
  frame(performance.now())
  ui.ready()
}

main().catch(error => {
  console.error(error)
  document.getElementById('loading')!.textContent = 'Enable WebGL 2 and reload.'
})
