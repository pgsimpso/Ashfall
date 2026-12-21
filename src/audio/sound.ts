import encounter from '../assets/encounter.mp3?url'
import { createSound } from './mix.ts'

export function sound() {
  return createSound(() => fetch(encounter).then(r => r.arrayBuffer()).catch(() => null))
}
