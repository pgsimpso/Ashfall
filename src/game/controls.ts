import { still, type Move } from './duel.ts'
import type { Command } from './moves.ts'
import { Devices } from './devices.ts'

export type Request = Command | 'start' | 'move' | 'pause' | 'mute' | 'help' | 'retry' | 'fullscreen' | 'quality' | 'motion' | 'lock' | 'use' | 'mode' | 'map' | 'next' | 'previous'
const keys: Record<string, Request> = {
  KeyJ: 'light', KeyK: 'heavy', KeyQ: 'burst', KeyF: 'heal', Space: 'roll', KeyT: 'lock', KeyE: 'use',
  Enter: 'start', Escape: 'pause', KeyP: 'pause', KeyM: 'mute', KeyH: 'help', KeyR: 'retry', KeyG: 'map',
}
const directions = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'ShiftLeft', 'ShiftRight'])
const padActions: [number, Request][] = [
  [0, 'start'], [1, 'roll'], [2, 'heal'], [3, 'burst'], [4, 'burst'], [5, 'light'], [7, 'heavy'], [8, 'map'], [9, 'pause'], [11, 'lock'],
]

export function controls(canvas: HTMLCanvasElement, dispatch: (request: Request) => void,
  locked = () => true, canSwitch = () => false) {
  const down = new Set<string>()
  const panel = document.querySelector<HTMLDialogElement>('#panel')!
  const analog = { ...still }
  let gamepad: Move = { ...still }
  let sprintToggled = false
  let flicked = false, lastWheel = -Infinity
  let swipe: { id: number; x: number; y: number } | null = null
  const devices = new Devices(globalThis.matchMedia?.('(pointer: coarse)').matches)
  let canPoll = !!navigator.getGamepads
  let drag: { id: number; x: number; y: number; click: boolean } | null = null
  let pan = 0, tilt = 0, stickX = 0, stickY = 0

  function clear() {
    down.clear()
    drag = null
    swipe = null
    pan = tilt = stickX = stickY = 0
    Object.assign(analog, still)
    sprintToggled = false
    gamepad = { ...still }
  }
  function navigate(delta: number) {
    const buttons = [...panel.querySelectorAll('button')].filter(b => b.offsetWidth && !b.disabled)
    const i = buttons.findIndex(b => b === document.activeElement)
    buttons[(Math.max(0, i) + delta + buttons.length) % buttons.length]?.focus()
  }
  window.addEventListener('keydown', event => {
    if (event.altKey || event.metaKey || event.ctrlKey) return
    devices.use('keyboard')
    if (event.code === 'Tab' && !panel.open && canSwitch()) {
      event.preventDefault()
      if (!event.repeat) dispatch(event.shiftKey ? 'previous' : 'next')
      return
    }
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
      if (!code.startsWith('Shift') && (locked() || !code.startsWith('Arrow'))) dispatch('move')
    }
  })
  window.addEventListener('keyup', e => down.delete(e.code))
  window.addEventListener('blur', clear)
  window.addEventListener('pointerdown', e => devices.use(e.pointerType === 'touch' ? 'touch' : 'keyboard'), true)
  window.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse' && Math.hypot(e.movementX, e.movementY) > 4) devices.use('keyboard')
  })
  canvas.addEventListener('contextmenu', event => event.preventDefault())
  canvas.addEventListener('wheel', event => {
    if (panel.open || event.ctrlKey || !event.deltaY || !canSwitch()) return
    event.preventDefault()
    devices.use('keyboard')
    if (event.timeStamp - lastWheel > 110) dispatch(event.deltaY > 0 ? 'next' : 'previous')
    lastWheel = event.timeStamp
  }, { passive: false })
  canvas.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch' && canSwitch()) {
      canvas.setPointerCapture(event.pointerId)
      swipe = { id: event.pointerId, x: event.clientX, y: event.clientY }
      return
    }
    if (event.button === 1) {
      event.preventDefault()
      dispatch('lock')
      return
    }
    if (!locked() && event.button === 0 && !drag) {
      event.preventDefault()
      canvas.setPointerCapture(event.pointerId)
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, click: event.pointerType !== 'touch' }
      return
    }
    if (event.pointerType === 'touch') return
    if (event.button === 0 || event.button === 2) {
      event.preventDefault()
      dispatch(event.button === 0 ? 'light' : 'heavy')
    }
  })
  canvas.addEventListener('pointermove', event => {
    if (swipe?.id === event.pointerId && canSwitch()) {
      const dx = event.clientX - swipe.x
      if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(event.clientY - swipe.y)) {
        dispatch(dx > 0 ? 'next' : 'previous')
        swipe = null
      }
      return
    }
    if (drag?.id !== event.pointerId) return
    const x = event.clientX - drag.x, y = event.clientY - drag.y
    if (drag.click && Math.hypot(x, y) < 5) return
    drag.click = false
    const sensitivity = event.pointerType === 'touch' ? 4 / Math.max(380, innerWidth) : 0.005
    pan += x * sensitivity
    tilt += y * sensitivity
    drag.x = event.clientX
    drag.y = event.clientY
  })
  canvas.addEventListener('pointerup', event => {
    if (drag?.id !== event.pointerId) return
    if (drag.click) dispatch('light')
    drag = null
  })
  canvas.addEventListener('lostpointercapture', event => {
    if (swipe?.id === event.pointerId) swipe = null
    if (drag?.id === event.pointerId) drag = null
  })

  function poll(active: boolean, canSprint = true) {
    stickX = stickY = 0
    if (!canPoll) return devices.current
    const focused = document.hasFocus()
    let sample
    try { sample = devices.sample(navigator.getGamepads(), focused) }
    catch {
      // Sandboxed frames can expose the API but deny access to it.
      canPoll = false
      devices.sample([], false)
    }
    if (!sample) {
      flicked = false
      sprintToggled = false
      gamepad = { ...still }
      return devices.current
    }
    const { pad, hit, changed } = sample
    const steering = focused && !panel.open
    const axis = (i: number) => steering && Math.abs(pad.axes[i]) > 0.18 ? pad.axes[i] : 0
    stickX = axis(2)
    stickY = axis(3)
    // A held camera stick must return to centre before switching again.
    const tiltX = pad.axes[2] || 0
    if (changed || Math.abs(tiltX) < .31) flicked = false
    if (Math.abs(tiltX) > .7) {
      if (!flicked && active && steering && canSwitch()) dispatch(tiltX > 0 ? 'next' : 'previous')
      flicked = true
    }
    const right = axis(0), forward = -axis(1) || 0
    const moving = right !== 0 || forward !== 0
    // A click at rest arms the next movement. Returning to neutral ends an actual run.
    if (changed || !steering || !canSprint) sprintToggled = false
    if (steering && canSprint && hit(10)) sprintToggled = !sprintToggled
    else if (gamepad.sprint && !moving) sprintToggled = false
    gamepad = { right, forward, sprint: sprintToggled && moving }
    if (focused) {
      if (panel.open) {
        if (hit(12) || hit(14)) navigate(-1)
        if (hit(13) || hit(15)) navigate(1)
        if (hit(1) || hit(9)) dispatch('pause')
        else if (hit(8)) dispatch('map')
        else if (hit(0) && document.activeElement instanceof HTMLButtonElement) document.activeElement.click()
      } else {
        if (!active && Math.hypot(gamepad.right, gamepad.forward) > 0.35) dispatch('move')
        for (const [i, action] of padActions) if (hit(i)) dispatch(action)
      }
    }
    return devices.current
  }

  function move(): Move {
    const key = (a: string, b: string) => +(down.has(a) || (locked() && down.has(b)))
    return {
      right: key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft') + analog.right + gamepad.right,
      forward: key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown') + analog.forward + gamepad.forward,
      sprint: down.has('ShiftLeft') || down.has('ShiftRight') || analog.sprint || gamepad.sprint,
    }
  }
  function look(dt: number) {
    const yaw = pan + (stickX + +down.has('ArrowRight') - +down.has('ArrowLeft')) * dt * 2.54
    const pitch = tilt + (stickY + +down.has('ArrowDown') - +down.has('ArrowUp')) * dt * 1.53
    pan = tilt = 0
    return { yaw, pitch }
  }
  return { clear, move, analog, poll, look }
}
