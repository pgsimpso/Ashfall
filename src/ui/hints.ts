import type { Controller, Device } from '../game/devices.ts'

// The Gamepad API's standard layout numbers the face buttons by position.
// On Nintendo pads the bottom button is B and the right button is A.
export const labels = {
  xbox: { start: 'A', roll: 'B', heal: 'X', burst: 'Y', heavy: 'RT', light: 'RB', lock: 'RS', sprint: 'LS', pause: 'Menu', alt: 'LB', map: 'View' },
  playstation: { start: '×', roll: '○', heal: '□', burst: '△', heavy: 'R2', light: 'R1', lock: 'R3', sprint: 'L3', pause: 'Options', alt: 'L1', map: 'Create' },
  nintendo: { start: 'B', roll: 'A', heal: 'Y', burst: 'X', heavy: 'ZR', light: 'R', lock: 'RS', sprint: 'LS', pause: '+', alt: 'L', map: '−' },
}
type Binding = keyof typeof labels.xbox
const keyboard: Partial<Record<Binding, string>> = {
  pause: 'Esc', sprint: 'Shift', start: 'Enter', roll: 'Space', heal: 'F', burst: 'Q', heavy: 'K', light: 'J', lock: 'T', map: 'G',
}

export function hints() {
  const nodes = [...document.querySelectorAll<HTMLElement>('kbd[data-bind]')]
  const names: Record<Controller, string> = { xbox: 'Xbox', playstation: 'PlayStation', nintendo: 'Nintendo' }
  let previous: Device | undefined
  return (device: Device) => {
    if (device === previous) return
    previous = device
    const pad = device !== 'keyboard' && device !== 'touch'
    document.body.classList.toggle('pad', pad)
    document.body.classList.toggle('mobile', device === 'touch')
    document.body.dataset.input = device
    if (pad) document.querySelector('#pad-name')!.textContent = names[device]
    const map = document.querySelector<HTMLButtonElement>('.menu [data-action=map]')!
    map.title = pad ? 'Map (' + labels[device].map + ')' : 'Map (G)'
    const table = pad ? labels[device] : keyboard
    for (const node of nodes) node.textContent = !pad && node.dataset.use !== undefined
      ? 'E' : table[node.dataset.bind as Binding] ?? ''
  }
}
