import { newCase, type CaseFile } from '../game/parish.ts'

const session = new Map<string, string>()

function read(key: string) {
  if (session.has(key)) return session.get(key)
  try { return localStorage.getItem('ashfall.' + key) }
  catch { return null }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem('ashfall.' + key, value)
    session.delete(key)
  }
  catch { session.set(key, value) }
}

export const preferences = {
  muted: read('muted') === 'true',
  reduced: (read('reduced') ?? String(matchMedia('(prefers-reduced-motion: reduce)').matches)) === 'true',
  low: read('low') === 'true',
}

export function toggle(key: keyof typeof preferences) {
  preferences[key] = !preferences[key]
  write(key, String(preferences[key]))
}

export const progress = {
  // A recorded time proves a win. Existing results unlock the next vigil too.
  get unlocked() {
    let level = 1
    while (Number(read('best.' + level)) > 0) level++
    return level
  },
  get selected() {
    const n = Number(read('selected'))
    return Number.isInteger(n) && n > 0 ? Math.min(n, this.unlocked) : 1
  },
  set selected(n: number) { write('selected', String(n)) },
}

export function record(level: number, seconds: number, won: boolean) {
  const key = 'best.' + level
  const best = Number(read(key)) || 0
  if (won && (!best || seconds < best)) {
    write(key, String(seconds))
    return { best: seconds, improved: best > 0 }
  }
  return { best, improved: false }
}

export function duration(seconds: number) {
  const tenths = Math.round(seconds * 10)
  const m = Math.floor(tenths / 600)
  return m + ':' + ((tenths % 600) / 10).toFixed(1).padStart(4, '0')
}

export function saveCase(file: CaseFile) {
  write('case.1', JSON.stringify(file))
}

export function loadCase(): CaseFile {
  const result = newCase()
  const raw = read('case.1')
  if (!raw) return result
  try {
    const data = JSON.parse(raw)
    if (!data || typeof data !== 'object') return result
    result.fiend = data.fiend === true
    result.sluice = result.fiend && data.sluice === true
    result.bell = result.sluice && data.bell === true
    result.doors = result.sluice && data.doors === true
    if (data.rest === 1 || (result.sluice && data.rest === 2)) result.rest = data.rest
    if (Number.isInteger(data.clues)) result.clues = data.clues & 7
    if (Number.isInteger(data.deaths) && data.deaths >= 0) result.deaths = data.deaths
    if (Number.isFinite(data.elapsed) && data.elapsed > 0) result.elapsed = data.elapsed
  } catch { /* An invalid save should not prevent a fresh start. */ }
  return result
}
