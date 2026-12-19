import { still, type Move } from './duel.ts'
import type { Command } from './moves.ts'

export type Request = Command | 'start' | 'move' | 'pause' | 'mute' | 'help' | 'retry' | 'fullscreen' | 'quality' | 'motion'
const keys: Record<string, Request> = {
  KeyJ: 'light', KeyK: 'heavy', KeyQ: 'burst', KeyF: 'heal', Space: 'roll',
  Enter: 'start', Escape: 'pause', KeyP: 'pause', KeyM: 'mute', KeyH: 'help', KeyR: 'retry',
}
const directions = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'ShiftLeft', 'ShiftRight'])
const padActions: [number, Request][] = [
  [0, 'start'], [1, 'roll'], [2, 'heal'], [3, 'burst'], [4, 'burst'], [5, 'light'], [7, 'heavy'], [9, 'pause'],
]

export function controls(canvas: HTMLCanvasElement, dispatch: (request: Request) => void) {
  const down = new Set<string>()
  const panel = document.querySelector<HTMLDialogElement>('#panel')!
  const analog = { ...still }
  let gamepad: Move = { ...still }
  let lastButtons: boolean[] = []
  let canPoll = !!navigator.getGamepads

  function clear() {
    down.clear()
    Object.assign(analog, still)
    gamepad = { ...still }
  }
  function navigate(delta: number) {
    const buttons = [...panel.querySelectorAll('button')].filter(b => b.offsetWidth && !b.disabled)
    const i = buttons.findIndex(b => b === document.activeElement)
    buttons[(Math.max(0, i) + delta + buttons.length) % buttons.length]?.focus()
  }
  window.addEventListener('keydown', event => {
    if (event.altKey || event.metaKey || event.ctrlKey) return
    if (event.target instanceof HTMLButtonElement && ['Enter', 'Space'].includes(event.code)) return
    const code = event.code
    if (!keys[code] && !directions.has(code)) return
    event.preventDefault()
    if (event.repeat) return
    if (panel.open && code.startsWith('Arrow')) {
      navigate(code === 'ArrowUp' || code === 'ArrowLeft' ? -1 : 1)
      return
    }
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
    const hit = (i: number) => pressed[i] && !lastButtons[i]
    const focused = document.hasFocus()
    const steering = focused && !panel.open
    gamepad = {
      right: steering && Math.abs(pad.axes[0]) > 0.18 ? pad.axes[0] : 0,
      forward: steering && Math.abs(pad.axes[1]) > 0.18 ? -pad.axes[1] : 0,
      sprint: steering && pressed[10],
    }
    if (focused) {
      if (panel.open) {
        if (hit(12) || hit(14)) navigate(-1)
        if (hit(13) || hit(15)) navigate(1)
        if (hit(1) || hit(9)) dispatch('pause')
        else if (hit(0) && document.activeElement instanceof HTMLButtonElement) document.activeElement.click()
      } else {
        if (!active && Math.hypot(gamepad.right, gamepad.forward) > 0.35) dispatch('move')
        for (const [i, action] of padActions) if (hit(i)) dispatch(action)
      }
    }
    lastButtons = pressed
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
