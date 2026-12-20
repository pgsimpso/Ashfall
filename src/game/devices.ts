export type Controller = 'xbox' | 'playstation' | 'nintendo'
export type Device = 'keyboard' | 'touch' | Controller

// Read only the family of a browser-mapped pad. IDs vary by browser and driver.
export function family(id = ''): Controller {
  if (/054c|dualsense|dualshock|playstation|sony|\bps[345]\b/i.test(id)) return 'playstation'
  if (/057e|nintendo|switch pro|joy-?con/i.test(id)) return 'nintendo'
  return 'xbox'
}

interface Sample {
  id: string
  buttons: boolean[]
  axes: number[]
}

export class Devices {
  current: Device
  private fallback: 'touch' | 'keyboard'
  private active = -1
  private samples = new Map<number, Sample>()

  constructor(touch = false) {
    this.current = this.fallback = touch ? 'touch' : 'keyboard'
  }

  use(input: 'touch' | 'keyboard') {
    this.current = this.fallback = input
  }

  // Only edges count. A connected pad, a held button and small stick drift
  // must not take the prompts back after the player uses a different device.
  sample(pads: (Gamepad | null)[], focused: boolean) {
    let selected: { pad: Gamepad; hit: (i: number) => boolean; changed: boolean } | undefined
    const previous = this.active
    for (const index of this.samples.keys()) {
      if (pads[index]?.mapping !== 'standard' || pads[index]?.connected === false) this.samples.delete(index)
    }
    for (let index = 0; index < pads.length; index++) {
      const pad = pads[index]
      if (!pad || pad.mapping !== 'standard' || pad.connected === false) continue
      const old = this.samples.get(index)
      const prev = old?.id === pad.id ? old : undefined
      const buttons = pad.buttons.map(b => b.pressed)
      const hit = (i: number) => buttons[i] && !prev?.buttons[i]
      const axes = pad.axes.slice(0, 4)
      const moved = axes.some((v, i) => Math.abs(v) > 0.25 &&
        (Math.abs(prev?.axes[i] ?? 0) <= 0.25 || Math.abs(v - (prev?.axes[i] ?? 0)) > 0.24))
      if (focused && (buttons.some((_, i) => hit(i)) || moved)) {
        this.active = index
        this.current = family(pad.id)
      }
      if (this.active === index) selected = { pad, hit, changed: previous !== index || !prev }
      this.samples.set(index, { id: pad.id, buttons, axes })
    }
    if (!selected) {
      this.active = -1
      this.current = this.fallback
    }
    return selected
  }
}
