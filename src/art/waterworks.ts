import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Points, ShaderMaterial, Vector3, type Group,
} from 'three'
import { randomSource } from '../game/math.ts'
import { noiseGLSL } from '../view/flame.ts'
import type { Materials } from './materials.ts'
import { batch, cylinder, grid, group, link, mesh, tau } from './model.ts'
import { outlets, outletWidth, sillHeight } from './outlets.ts'

const waterline = -3.65 // deck coordinates
const travel = 3.52 // from outlet face to centre of impact
const lamps = [16.1, 34.35].flatMap(x => [-15.9, -31.17, -51.9].map(z => [x, 2.46, z + 1.46]))

// Batch the work lamps with the rest of the rigid steelwork. The luminous
// glass blooms without a sprite intersecting the pier behind each cage.
export function pierLights(deck: Group, m: Materials) {
  for (const [x, y, z] of lamps) {
    const lamp = group(deck, x, y, z)
    link(lamp, m.iron, [0, .53, -.7], [0, .53, 0], .06)
    cylinder(lamp, m.brass, [0, .4, 0], .33, .07, .26)
    cylinder(lamp, m.candle, [0, 0, 0], .144, .144, .52)
    for (const h of [-.27, 0, .27]) cylinder(lamp, m.iron, [0, h, 0], .21, .21, h ? .071 : .027)
    for (let i = 0; i < 6; i++) {
      const a = i * tau / 6
      cylinder(lamp, m.bronze, [.18 * Math.cos(a), 0, .18 * Math.sin(a)], .021, .021, .56, 6)
    }
  }
  // The same lamp illuminates the same patch on each pier. Use its unwrapped
  // stonework coordinates (2.5 tiles around, 5 up) to shade just this material.
  const stone = m.stone.clone()
  stone.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
      float facing = cos(vMapUv.x * 6.2831853 / 2.5);
      float h = (vMapUv.y / 5. - .5) * 14.5 + 1.21 - 2.46;
      float spill = max(0., 1.46*facing - .86) / (.35 + h*h + 2.7*(1.-facing));
      totalEmissiveRadiance += diffuseColor.rgb * vec3(1.62,.78,.26) * spill;
    `)
  }
  return stone
}

type Clock = { value: number }

// Encode distance from breaking water and shadowed edges once, on the actual
// water surface. Foam stays on the waves even at shallow viewing angles.
function basin() {
  const surface = grid(76, 96, (u, v, p) => p.set(14.5 + 42 * u, waterline, -2.5 - 55 * v))
  const pos = surface.getAttribute('position'), uv = surface.getAttribute('uv')
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i)
    let shore = Math.min(x - 15, 56 - x, z + 57, -3 - z, Math.hypot(x - 25, z + 42) - 10)
    for (const [px, , pz] of lamps) shore = Math.min(shore, Math.hypot(x - px, z - pz + 1.46) - 1)
    let impact = 10
    for (const [ox, oz, yaw] of outlets) {
      const rx = x - ox, rz = z - oz
      const lateral = Math.abs(rx * Math.cos(yaw) - rz * Math.sin(yaw))
      const along = rx * Math.sin(yaw) + rz * Math.cos(yaw)
      impact = Math.min(impact, Math.hypot(Math.max(0, lateral - outletWidth * .44), along - travel))
    }
    uv.setXY(i, impact, shore)
  }
  return surface
}

// The wet floor's reflection pass is at deck height. Reflect the six lamps
// analytically across the lower, moving surface instead.
function reservoir(m: Materials, clock: Clock) {
  return new ShaderMaterial({
    uniforms: {
      clock, relief: { value: m.map('basalt-n') },
      lamps: { value: lamps.map(([x, y, z]) => new Vector3(x, y - waterline, z)) },
    },
    vertexShader: `
      uniform float clock;
      varying vec3 point;
      varying vec2 edge;
      void main() {
        edge = uv;
        point = (modelMatrix * vec4(position,1.)).xyz;
        float wave = sin(uv.x * 5.1 - clock * 7. + sin(point.x - point.z));
        point.y += wave * .16 * (1.-smoothstep(0.,3.,uv.x));
        point.y += .035 * sin(dot(point.xz,vec2(1.4,2.2)) - clock*1.8);
        gl_Position = projectionMatrix * viewMatrix * vec4(point,1.);
      }
    `,
    fragmentShader: `
      uniform float clock;
      uniform sampler2D relief;
      uniform vec3 lamps[${lamps.length}];
      varying vec3 point;
      varying vec2 edge;
      void main() {
        vec2 uv = point.xz * vec2(.12,.72);
        vec2 a = texture2D(relief, uv + vec2(.012,.11) * clock).xy;
        vec2 b = texture2D(relief, uv * vec2(1.8,1.3) - vec2(.012,.14) * clock).xy;
        vec2 tide = vec2(sin(uv.x*18. - clock),sin(uv.y*11. + a.x + clock*2.));
        vec2 chop = (a + b - 1.) * .62 + tide * .043;
        vec3 normal = normalize(vec3(chop.x,1.,chop.y));
        vec3 view = point - cameraPosition;
        vec3 ray = reflect(normalize(view),normal);
        float sheen = pow(1.-clamp(abs(ray.y),0.,1.),4.);
        vec3 color = mix(vec3(.009,.024,.025),vec3(.095,.16,.17),sheen);
        color += vec3(.25,.4,.42) * smoothstep(.8,1.,sheen);
        for (int i = 0; i < ${lamps.length}; ++i) {
          vec2 offset = point.xz + ray.xz * lamps[i].y / max(ray.y,.01) - lamps[i].xz;
          color += vec3(1.2,.55,.18) / (1. + dot(offset,offset)*4.);
        }
        color *= .38 + .62 * smoothstep(0.,1.7,edge.y);
        float front = edge.x + chop.x * 1.5 + .41 * sin(point.x * 1.7 + point.z * 1.2 + clock);
        float surge = sin(front * 6. - clock * 7. + sin(point.x - point.z));
        float froth = 1. - smoothstep(.03,3.1,front + surge * .42 + chop.y * 3.4);
        color += vec3(.31,.46,.45) * froth * (.17 + .83 * smoothstep(.36,.65,a.x));
        gl_FragColor = vec4(mix(vec3(.07,.16,.17),color,exp(-.00029 * dot(view,view))),1.);
      }
    `,
  })
}

// Each chute has a closed cross section. v is time of flight, so water
// accelerates away from the sill and longitudinal foam streaks stretch.
function cascades(deck: Group, m: Materials, clock: Clock) {
  const falls = group(deck)
  const water = new ShaderMaterial({
    uniforms: { clock, relief: { value: m.map('basalt-n') } },
    side: DoubleSide,
    vertexShader: `
      uniform float clock;
      varying vec3 point;
      varying vec3 flow;
      void main() {
        vec3 p = position;
        flow = vec3(sin(uv.x * 6.2831853) * 8. + (p.x + p.z)*.12, uv.y * 3. - clock * 3.1, uv.y);
        float swell = sin(flow.x * 3. + flow.y * 3.2) + .58 * sin(flow.x * 5.1 - flow.y * 4.);
        p.y += .064 * swell;
        point = (modelMatrix * vec4(p,1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(point,1.);
      }
    `,
    fragmentShader: `
      uniform sampler2D relief;
      varying vec3 point;
      varying vec3 flow;
      ${noiseGLSL}
      void main() {
        vec2 p = flow.xy;
        p.x += (noise(p * vec2(.73,1.5))-.5) * .55;
        float stream = fbm(p * vec2(3.1,2.5));
        vec2 spray = texture2D(relief,p * vec2(.26,.11)).xy - .5;
        vec3 normal = normalize(cross(dFdx(point),dFdy(point)));
        float gloss = clamp(normal.y + spray.y,0.,1.);
        float white = smoothstep(.32,.91,stream + spray.x * 1.35 + flow.z * .07);
        vec3 color = mix(vec3(.021,.059,.067),vec3(.38,.52,.51),white) * (.77 + .29 * gloss);
        color *= .17 + .74 * smoothstep(.07, .84, flow.z);
        float depth = length(point - cameraPosition);
        gl_FragColor = vec4(mix(vec3(.07,.16,.17),color,exp(-.00029*depth*depth)),1.);
      }
    `,
  })
  for (const [x, z, yaw] of outlets) {
    const drain = group(falls, x, 0, z)
    drain.rotation.y = yaw
    const lip = sillHeight + .35
    mesh(drain, grid(96, 17, (u, v, p) => {
      const lateral = Math.sin(u * tau), face = Math.cos(u * tau)
      const rill = Math.sin(lateral * 21 + x) * .11 + Math.cos(lateral * 44 + z) * .064
      const top = face * (.49 - .21 * v)
      p.set(lateral * (outletWidth * .47 + .25 * v),
        lip + rill + top - v*v * (lip - waterline + .85), .06 + v * (travel + .42 + rill * 2 + top))
    }, true), water)
  }
  batch(falls)
  falls.children[0].castShadow = falls.children[0].receiveShadow = false
}

// One GPU particle batch. Every drop starts on a breaking wave, follows a
// ballistic arc, and fades on re-entry. No vertical fog cards or decals.
function spray(deck: Group, clock: Clock) {
  const rand = randomSource(437)
  const points: number[] = [], velocities: number[] = []
  for (const [x, z, yaw] of outlets) {
    const dx = Math.sin(yaw), dz = Math.cos(yaw)
    for (let i = 0; i < 850; i++) {
      const w = (rand() - .5) * outletWidth, d = travel + rand() * .54
      const across = rand() * 2 - 1, along = rand() * 1.35
      points.push(x + dx*d + dz*w, waterline, z + dz*d - dx*w)
      velocities.push(dx*along + dz*across, 1.3 + rand() ** 2 * 4.25, dz*along - dx*across, rand())
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3))
  geometry.setAttribute('launch', new Float32BufferAttribute(velocities, 4))
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { clock },
    vertexShader: `
      uniform float clock;
      attribute vec4 launch;
      varying float opacity;
      void main() {
        float life = launch.y / 4.905;
        float phase = fract(clock / life + launch.w);
        float t = phase * life;
        vec3 p = position + t * launch.xyz;
        p.y -= 4.905 * t * t;
        vec4 mv = modelViewMatrix * vec4(p,1.);
        gl_Position = projectionMatrix * mv;
        bool mist = launch.w < .26;
        float size = mist ? 760. : 124. - 20. * launch.y;
        gl_PointSize = clamp(size / max(-mv.z,1.),1.,96.);
        opacity = (mist ? .09 : .48) * sin(phase * 3.14159) * exp(-.00054*mv.z*mv.z);
      }
    `,
    fragmentShader: `
      varying float opacity;
      void main() {
        vec2 p = gl_PointCoord * 2. - 1.;
        float a = max(0.,1.-dot(p,p));
        gl_FragColor = vec4(.64,.84,.84,opacity*a*a);
      }
    `,
  })
  deck.add(new Points(geometry, material))
}

export function waterworks(ground: Group, m: Materials, clock: Clock) {
  const deck = group(ground, 0, -9)
  const pool = mesh(deck, basin(), reservoir(m, clock))
  pool.castShadow = pool.receiveShadow = false
  cascades(deck, m, clock)
  spray(deck, clock)
  return deck
}
