import { DoubleSide, Mesh, PlaneGeometry, ShaderMaterial, Vector3, type Group } from 'three'
import { halo, noiseGLSL } from '../view/flame.ts'
import type { Materials } from './materials.ts'
import { batch, cylinder, grid, group, link, mesh, tau } from './model.ts'
import { outlets, outletWidth, sillHeight } from './outlets.ts'

const waterline = -3.65 // deck coordinates
const lamps = [16.1, 34.35].flatMap(x => [-15.9, -31.17, -51.9].map(z => [x, 2.46, z + 1.46]))

// Batch the work lamps with the rest of the rigid steelwork. The luminous
// glass and halos don't add a light to every material in the district.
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
}

type Clock = { value: number }

// Intersecting wave trains split the reflected lights into moving streaks.
// The floor's planar reflection pass is at deck height, so don't sample it here.
function reservoir(m: Materials, clock: Clock) {
  return new ShaderMaterial({
    uniforms: {
      clock, relief: { value: m.map('basalt-n') },
      lamps: { value: lamps.map(([x, y, z]) => new Vector3(x, y - waterline, z)) },
    },
    vertexShader: `
      varying vec3 point;
      void main() {
        point = (modelMatrix * vec4(position,1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(point,1.);
      }
    `,
    fragmentShader: `
      uniform float clock;
      uniform sampler2D relief;
      uniform vec3 lamps[${lamps.length}];
      varying vec3 point;
      void main() {
        vec2 uv = point.xz * vec2(.12, .72);
        vec2 a = texture2D(relief, uv + vec2(.012, .11) * clock).xy;
        vec2 b = texture2D(relief, uv * vec2(1.8, 1.3) - vec2(.012,.14) * clock).xy;
        vec2 tide = vec2(sin(uv.x * 18. - clock), sin(uv.y * 11. + a.x + clock*2.));
        vec2 chop = (a + b - 1.) * .53 + tide * .03;
        vec3 normal = normalize(vec3(chop.x, 1., chop.y));
        vec3 view = point - cameraPosition;
        vec3 ray = reflect(normalize(view), normal);
        float sheen = pow(1.-clamp(abs(ray.y),0.,1.),4.);
        vec3 color = mix(vec3(.009,.024,.025),vec3(.095,.16,.17),sheen);
        color += vec3(.25,.4,.42) * smoothstep(.8,1.,sheen);
        for (int i = 0; i < ${lamps.length}; ++i) {
          vec2 offset = point.xz + ray.xz * lamps[i].y / max(ray.y,.01) - lamps[i].xz;
          color += vec3(1.2,.55,.18) / (1. + dot(offset,offset)*4.);
        }
        gl_FragColor = vec4(mix(vec3(.07,.16,.17),color,exp(-.00096 * dot(view,view))),1.);
      }
    `,
  })
}

const vertexShader = `
  varying vec2 coord;
  varying vec3 point;
  varying float haze;
  void main() {
    coord = uv;
    point = position;
    vec4 mv = modelViewMatrix * vec4(position, 1.);
    haze = exp(-.00096 * mv.z * mv.z);
    gl_Position = projectionMatrix * mv;
  }
`

const prelude = `
  uniform float clock;
  varying vec2 coord;
  varying vec3 point;
  varying float haze;
  ${noiseGLSL}
`

export function waterworks(ground: Group, m: Materials, clock: Clock) {
  const deck = group(ground, 0, -9)
  const pool = mesh(deck, new PlaneGeometry(42, 55), reservoir(m, clock), [35.5, waterline, -30])
  pool.rotation.x = -Math.PI / 2
  pool.castShadow = pool.receiveShadow = false
  const sheet = new ShaderMaterial({
    uniforms: { clock, relief: { value: m.map('basalt-n') } },
    side: DoubleSide, forceSinglePass: true, transparent: true, depthWrite: false, vertexShader,
    fragmentShader: prelude + `
      uniform sampler2D relief;
      void main() {
        // v is time of flight. The streaks lengthen as the stream accelerates.
        vec2 p = vec2(coord.x * 16., (coord.y - clock) * 3.);
        p.x += (point.x + point.z) * .53;
        float eddy = noise(p * vec2(.75, 1.5));
        p.x += eddy * (.25 + .5 * coord.y);
        float stream = fbm(p * vec2(2.6, 1.7));
        float spray = texture2D(relief, p * vec2(.16, .08)).x;
        float white = smoothstep(.48, .79, stream + 1.1 * (spray - .5) + .08 * coord.y);
        vec3 color = mix(vec3(.025,.067,.074), vec3(.46,.59,.56), white);
        color *= .31 + .69 * smoothstep(.08,.57,coord.y);
        float edge = smoothstep(0.,.11,min(coord.x,1.-coord.x) + (eddy-.5)*.08);
        gl_FragColor = vec4(mix(vec3(.07,.16,.17), color, haze), edge * (.76 + .24*white));
      }
    `,
  })
  const vapor = new ShaderMaterial({
    uniforms: { clock }, side: DoubleSide, forceSinglePass: true, transparent: true, depthWrite: false,
    vertexShader, fragmentShader: prelude + `
      void main() {
        vec2 p = vec2(point.x + point.z, point.y + coord.y * 2.);
        vec2 wind = vec2(-.19, -.39) * clock;
        float curl = fbm(p * 1.8 + wind);
        float cloud = fbm(p * .81 + wind + curl * .71);
        float edge = 1. - smoothstep(.22,.5,abs(coord.x-.5));
        float alpha = smoothstep(.19,.76,cloud) * (1.-smoothstep(.03,.96,coord.y)) * smoothstep(0.,.12,coord.y);
        gl_FragColor = vec4(.36,.52,.51,alpha * edge * haze * .63);
      }
    `,
  })
  const falls = group(deck)
  for (const [x, z, yaw] of outlets) {
    const drain = group(falls, x, 0, z)
    drain.rotation.y = yaw
    const lip = sillHeight + .82
    mesh(drain, grid(64, 18, (u, v, p) => {
      const channel = Math.sin(u * 37 + x) * .12 + Math.cos(u * 91) * .07
      p.set((u - .5) * (outletWidth - .25 + v * .48),
        lip + channel - v * v * (lip - waterline + .46), .07 + v * (3.64 + channel * 2))
    }), sheet)
    // A fan of foam on the surface and a drifting bank of spray above it.
    mesh(drain, new PlaneGeometry(14, 4.2), vapor, [0, waterline + .024, 5.17]).rotation.x = Math.PI / 2
    mesh(drain, new PlaneGeometry(15, 6.6), vapor, [0, waterline + 3.2, 3.91])
  }
  for (const x of [20.6, 31.3, 37.7]) {
    mesh(falls, new PlaneGeometry(26, 4.9), vapor, [x, waterline + 2.4, -22]).rotation.y = Math.PI / 2
  }
  for (const [x, y, z] of lamps) halo(deck, [x, y, z], 0xffab58, 4.8, .69)
  batch(falls)
  for (const part of falls.children) if (part instanceof Mesh) part.renderOrder = part.material === sheet ? 1 : 2
  return deck
}
