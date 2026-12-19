import { still, type Move } from './duel.ts'
import type { Command } from './moves.ts'

export type Request = Command | 'start' | 'move' | 'pause' | 'mute' | 'help' | 'retry' | 'fullscreen' | 'quality' | 'motion'
const keys: Record<string, Request> = {
  KeyJ: 'light', KeyK: 'heavy', KeyQ: 'burst', KeyF: 'heal', Space: 'roll',
  Enter: 'start', Escape: 'pause', KeyP: 'pause', KeyM: 'mute', KeyH: 'help', KeyR: 'retry',
}
const directions = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'ShiftLeft', 'ShiftRight'])

export function controls(canvas: HTMLCanvasElement, dispatch: (request: Request) => void) {
  const down = new Set<string>()
  const analog = { ...still }
  let gamepad: Move = { ...still }
  let lastButtons: boolean[] = []
  let canPoll = !!navigator.getGamepads

  function clear() {
    down.clear()
    Object.assign(analog, still)
    gamepad = { ...still }
  }
  window.addEventListener('keydown', event => {
    if (event.altKey || event.metaKey || event.ctrlKey) return
    if (event.target instanceof HTMLButtonElement && ['Enter', 'Space'].includes(event.code)) return
    const code = event.code
    if (!keys[code] && !directions.has(code)) return
    event.preventDefault()
    if (event.repeat) return
    if (keys[code]) dispatch(keys[code])
    else {
      down.add(code)
      if (!code.startsWith('Shift')) dispatch('move')
    }
  })
  window.addEventListener('keyup', e => down.delete(e.code))
  window.addEventListener('blur', clear)
  canvas.addEventListener('contextmenu', event => event.preventDefault())
  canvas.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch') return
    if (event.button === 0 || event.button === 2) {
      event.preventDefault()
      dispatch(event.button === 0 ? 'light' : 'heavy')
    }
  })

  function poll(active: boolean) {
    if (!canPoll) return false
    let pad: Gamepad | null | undefined
    try { pad = navigator.getGamepads().find(pad => pad?.mapping === 'standard') }
    catch {
      // Sandboxed frames can expose the API but deny access to it.
      canPoll = false
      gamepad = { ...still }
      return false
    }
    if (!pad) {
      gamepad = { ...still }
      lastButtons = []
      return false
    }
    const pressed = pad.buttons.map(b => b.pressed)
    const actions: [number, Request][] = [
      [0, 'start'], [1, 'roll'], [2, 'heal'], [3, 'burst'], [4, 'burst'], [5, 'light'], [7, 'heavy'], [9, 'pause'],
    ]
    if (document.hasFocus()) {
      for (const [i, action] of actions) {
        if (pressed[i] && !lastButtons[i]) dispatch(action)
      }
    }
    lastButtons = pressed
    gamepad = {
      right: active && Math.abs(pad.axes[0]) > 0.18 ? pad.axes[0] : 0,
      forward: active && Math.abs(pad.axes[1]) > 0.18 ? -pad.axes[1] : 0,
      sprint: pressed[10],
    }
    return true
  }

  function move(): Move {
    const key = (a: string, b: string) => +(down.has(a) || down.has(b))
    return {
      right: key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft') + analog.right + gamepad.right,
      forward: key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown') + analog.forward + gamepad.forward,
      sprint: !!key('ShiftLeft', 'ShiftRight') || analog.sprint || gamepad.sprint,
    }
  }
  return { clear, move, analog, poll }
}
