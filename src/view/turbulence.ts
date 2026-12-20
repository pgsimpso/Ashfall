import { Data3DTexture, LinearFilter, RedFormat, RepeatWrapping } from 'three'
import { randomSource } from '../game/math.ts'

// A periodic volume gives filtered density at any world position, including
// across the tile boundary. Bake the small eddies once, outside the ray loop.
function turbulence() {
  const n = 64
  const random = randomSource(215)
  const volume = new Float32Array(n ** 3)
  for (let span = 8, weight = .55; span >= 1; span /= 2, weight *= .54) {
    const w = n / span
    const lattice = Float32Array.from({ length: w ** 3 }, () => random() - .5)
    const mix = (a: number, b: number, t: number) => a + (b - a) * t
    const f = (i: number) => {
      const t = (i % span) / span
      return t * t * (3 - 2 * t)
    }
    for (let z = 0, i = 0; z < n; z++) {
      const front = Math.floor(z / span) * w * w, back = (front + w * w) % lattice.length
      for (let y = 0; y < n; y++) {
        const top = Math.floor(y / span) * w, bottom = (top + w) % (w * w)
        const a = front + top, b = front + bottom, c = back + top, d = back + bottom
        for (let x = 0; x < n; x++) {
          const l = Math.floor(x / span), r = (l + 1) % w, u = f(x)
          const near = mix(mix(lattice[a+l], lattice[a+r], u), mix(lattice[b+l], lattice[b+r], u), f(y))
          const far = mix(mix(lattice[c+l], lattice[c+r], u), mix(lattice[d+l], lattice[d+r], u), f(y))
          volume[i++] += weight * mix(near, far, f(z))
        }
      }
    }
  }
  const bytes = Uint8Array.from(volume, v => Math.min(255, Math.max(0, 128 + v * 325)))
  const texture = new Data3DTexture(bytes, n, n, n)
  texture.format = RedFormat
  texture.magFilter = texture.minFilter = LinearFilter
  texture.wrapS = texture.wrapT = texture.wrapR = RepeatWrapping
  texture.needsUpdate = true
  return texture
}

export const currents = { value: turbulence() }
