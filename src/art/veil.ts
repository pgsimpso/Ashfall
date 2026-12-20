import { DoubleSide, ShaderMaterial, type Group } from 'three'
import { ramp } from '../game/math.ts'
import { noiseGLSL } from '../view/flame.ts'
import { grid, mesh } from './model.ts'

// Sample the same 18 segments per shoulder as the surrounding stone arch.
export function pointedOpening(half: number, base: number, rise: number) {
  return grid(36, 12, (u, v, p) => {
    const t = 1 - Math.abs(u * 2 - 1)
    p.set(Math.sign(u - .5) * half * (1 - t * t), v * (base + rise * t * (1.32 - .32 * t)), 0)
  })
}

export function fireVeil(parent: Group, z: number, half: number, base: number, rise: number, clock: { value: number }) {
  const opening = { value: 0 }
  const surface = new ShaderMaterial({
    uniforms: { clock, opening, halfWidth: { value: half } },
    side: DoubleSide, forceSinglePass: true, transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 p;
      varying float edge;
      uniform float clock, halfWidth;
      void main() {
        p = position.xy;
        edge = min(halfWidth - abs(p.x), (1. - uv.y) * 6.);
        vec3 pos = position;
        pos.z += .09 * sin(p.x * 4.5 + clock + p.y * .72) * smoothstep(0., .6, edge);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.);
      }
    `,
    fragmentShader: `
      varying vec2 p;
      varying float edge;
      uniform float clock, opening, halfWidth;
      ${noiseGLSL}
      void main() {
        vec2 uv = vec2(p.x, p.y - clock * 1.54);
        float curl = fbm(uv * vec2(1.43, .77)) - .5;
        uv.x += curl * .64 + .088 * sin(uv.y * .92 + p.x);
        float smoke = fbm(uv * vec2(3.4, .88) + curl);
        float streaks = noise(vec2(uv.x * 21., uv.y * 2.3) + smoke * 3.);
        float rim = exp(-max(edge, 0.) * 3.) + exp(-p.y * 1.44);
        float heat = smoke + .19 * (streaks - .5) + .46 * rim;
        float wave = abs(p.x) - opening * (halfWidth + 1.1) + .46 + curl + .13 * sin(p.y);
        float burn = 1. - smoothstep(.0, .21, abs(wave));
        vec3 fire = mix(vec3(.092, .011, .007), vec3(.85, .067, .007), smoothstep(.3, .78, heat));
        fire += vec3(2.8, .68, .043) * smoothstep(.72, 1.12, heat);
        float filaments = 1. - smoothstep(.006, .036, abs(heat - .66));
        fire += vec3(1.55, .37, .043) * (filaments * streaks + burn * 2.);
        float veil = smoothstep(-.13, .02, wave) * (.71 + .29 * smoothstep(.28, .83, heat));
        gl_FragColor = vec4(fire, veil);
      }
    `,
  })
  const veil = mesh(parent, pointedOpening(half, base, rise), surface, [0, 0, z])
  veil.castShadow = veil.receiveShadow = false
  veil.renderOrder = 4
  // Slide apart on approach, close behind the player during the last fight,
  // and reopen on victory. Keep a resumed save at its settled position.
  let target: boolean | undefined, changed = -1
  return (open: boolean, between = false) => {
    if (target !== undefined && target !== open) changed = clock.value
    target = open
    const progress = ramp(0, .37, clock.value - changed)
    opening.value = open ? progress : 1 - progress
    veil.visible = !between && opening.value < 1
  }
}
