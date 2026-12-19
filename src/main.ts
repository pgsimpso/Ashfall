import './styles.css'
import { createStage } from './view/stage.ts'
import { controls } from './game/controls.ts'
import { Duel } from './game/duel.ts'
import { tick } from './game/moves.ts'

async function main() {
  const canvas = document.querySelector('canvas')!
  const stage = await createStage(canvas)
  let duel = new Duel()
  let active = false, paused = false
  let time = 0, endTime = 0, remaining = 0, previous = 0
  const input = controls(canvas, request => {
    if (request === 'pause') paused = !paused
    if (request === 'retry') {
      duel = new Duel()
      endTime = 0
      paused = active = false
    }
    if (paused) return
    if (request === 'start') active = true
    if (request === 'light' || request === 'heavy' || request === 'heal' || request === 'roll' || request === 'burst') {
      active = true
      duel.command(request)
    }
  })
  document.querySelector('#loading')!.remove()
  function frame(now: number) {
    const dt = Math.min(0.067, (now - previous) * 0.001)
    previous = now
    input.poll(active)
    if (!paused) {
      time += dt
      if (duel.result) endTime += dt
      if (active && !duel.result) {
        remaining += dt
        const movement = input.move()
        while (remaining >= tick) {
          duel.step(movement)
          remaining -= tick
        }
      }
      stage.draw(duel, time, dt, endTime)
      duel.events.length = 0
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

main().catch(error => {
  console.error(error)
  document.getElementById('loading')!.textContent = 'Unable to load the parish. Check that WebGL 2 is enabled and reload.'
})
