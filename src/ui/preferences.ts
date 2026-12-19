function read(key: string) {
  try { return localStorage.getItem('ashfall.' + key) }
  catch { return null }
}

function write(key: string, value: string) {
  try { localStorage.setItem('ashfall.' + key, value) }
  catch { /* Storage can be unavailable in a file or private window. */ }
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
