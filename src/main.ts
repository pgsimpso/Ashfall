import './styles.css'
import { createStage } from './view/stage.ts'

async function main() {
  const stage = await createStage(document.querySelector('canvas')!)
  document.querySelector('#loading')!.remove()
  function frame(now: number) {
    stage.draw(now * 0.001)
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

main().catch(error => {
  console.error(error)
  document.getElementById('loading')!.textContent = 'Unable to load the parish. Check that WebGL 2 is enabled and reload.'
})
