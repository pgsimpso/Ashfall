import {
  Box3, CatmullRomCurve3, Mesh, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, Vector3, type Group, type Material,
} from 'three'
import { ramp, randomSource, type Point } from '../game/math.ts'
import { descent, steps } from '../game/stairs.ts'
import { block, paving, rail, stairs } from './construction.ts'
import { pumper } from './engine.ts'
import { pumpHouse } from './pumpHouse.ts'
import { ball, batch, box, cylinder, grid, group, link, mesh, sweep, tau, type XYZ } from './model.ts'
import type { Materials } from './materials.ts'
import type { storm } from '../view/storm.ts'
import type { WetFloor } from '../view/wetFloor.ts'

// Lay a soft, flattened hose over each nosing. A free spline down the middle
// of the ramp would bury half its width in the stone at every riser.
export function fireHose(root: Group, m: Materials) {
  const { count, run, z1, z2, y1, y2, tread } = descent
  const flat = .032
  const points: XYZ[] = [
    // Settle on the pavement before crossing the edge of the playable area.
    [-3.683, -2.119, 28], [-3.677, -2.44, 28], [-3.661, -2.75, 28],
    [-3.622, -2.886, 28], [-3.541, -2.947, 28], [-3.43, y2 + flat, 28],
    [-2.94, y2 + flat, 28], [-2.44, y2 + flat, 27.91], [0, y2 + flat, 26.16],
    [1.4, y2 + flat, 21.3], [4.87, y2 + flat, 18.7], [12, y2 + flat, 18.1],
    [19, y2 + flat, 16.2], [23.5, y2 + flat, 15.9], [26.4, y2 + flat, 14.5],
    [26.94, y2 + flat, 13.4], [27, y2 + flat, z2],
  ]
  for (let i = count - 1; i >= 0; i--) {
    points.push([27 + .14 * Math.sin(tau * i / count), tread(i) + flat, z1 + i * run])
  }
  points.push([27, y1 + flat, -3.32], [26.9, y1 + flat, -4.07], [25.77, y1 + flat, -10.1],
    [25.89, y1 + flat, -13.1], [25.89, y1 + .098, -13.48])
  const path = new CatmullRomCurve3(points.map(p => new Vector3(...p)))
  const up = new Vector3(0, 1, 0), edge = new Vector3(), normal = new Vector3()
  const cloth = grid(12, (points.length - 1) * 5, (u, v, p) => {
    path.getPoint(v, p)
    const direction = path.getTangent(v)
    edge.crossVectors(direction, up).normalize()
    normal.crossVectors(direction, edge)
    const deck = p.z >= z2 ? y2 : y1
    if (p.z >= z2 || p.z <= z1) p.y = Math.max(deck + flat, p.y)
    const height = p.z > 27 || p.z < -13 ? Math.min(.082, p.y - deck) : flat
    p.addScaledVector(edge, .094 * Math.cos(tau * u))
    p.addScaledVector(normal, height * Math.sin(tau * u))
  }, true)
  link(root, m.bronze, [25.89, -8.902, -13.43], [25.89, -8.902, -13.73], .098)
  link(root, m.iron, [25.89, -8.902, -13.73], [25.89, -8.902, -13.74], .07)
  return mesh(root, cloth, new MeshStandardMaterial({ color: 0xd1a12e, roughness: .61 }))
}

// At minimum chase distance the lens can pass inside Engine 7. Fade the
// silhouette before the near plane exposes the cab interior. A shared screen
// pattern keeps overlapping panels opaque to one another during the fade.
export function engineView(root: Group, m: Materials, hoseMaterial: Material, sky?: ReturnType<typeof storm>) {
  const truck = group(root)
  pumper(truck, { ...m, brass: m.brass.clone() }, sky)
  const bounds = new Box3()
  const coverage = { value: 1 }
  function fade(surface: Material, hose = false) {
    const compile = surface.onBeforeCompile.bind(surface)
    const key = surface.customProgramCacheKey()
    surface.customProgramCacheKey = () => key + (hose ? '-hose' : '-pumper')
    surface.onBeforeCompile = (shader, renderer) => {
      compile(shader, renderer)
      shader.uniforms.coverage = coverage
      // Fade only the raised coupling. The hose stays on the roadway.
      shader.vertexShader = 'varying float reveal;\nuniform float coverage;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        reveal = ${hose ? 'mix(coverage, 1., smoothstep(-3.6, -2.3, position.x))' : 'coverage'};
      `)
      shader.fragmentShader = 'varying float reveal;\n' + shader.fragmentShader.replace('#include <clipping_planes_fragment>', `
        #include <clipping_planes_fragment>
        if (reveal < 1. && reveal <= fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard;
      `)
    }
  }
  fade(hoseMaterial, true)
  truck.traverse(part => {
    if (!(part instanceof Mesh)) return
    if (!part.material.transparent) bounds.expandByObject(part)
    fade(part.material)
  })
  const chest = new Vector3(), lens = new Vector3(), point = new Vector3()
  return (hero: Point, height: number, eye: Vector3) => {
    chest.set(hero.x, height + 1.4, hero.z)
    lens.set(eye.x, height + eye.y, eye.z)
    let amount = 1
    if (bounds.distanceToPoint(chest) < 8) {
      // Widen the clearance towards the lens so a grazing orbit fades in
      // gradually while the player can still walk right up to the door.
      for (let i = 1; i <= 24 && amount > 0; i++) {
        const t = i / 24
        point.lerpVectors(chest, lens, t)
        amount = Math.min(amount, ramp(.065, .19 + .98 * t, bounds.distanceToPoint(point)))
      }
    }
    coverage.value = amount
    truck.visible = amount > 0
    return amount
  }
}

export function floodline(root: Group, ground: Group, m: Materials, floor: WetFloor, sky: ReturnType<typeof storm>, edges: Group) {
  const g = group(root)
  pumpHouse(g, m)
  paving(ground, floor.slate, 0, -3, 27.5, 22, 27)
  paving(ground, floor.stone, 20.8, -3, 18.86, 19.6, 11.72)
  paving(ground, floor.stone, 0, 0, 2, 10.8, 4)
  stairs(g, m, steps)
  stairs(g, m, descent)
  const hose = fireHose(g, m)
  for (const s of [-1, 1]) {
    block(g, m.stone, [s * 8, -1.55, 6.63], [5.84, 3.09, 13.2])
    block(g, m.cut, [s * 8, -3.21, 13.59], [5.84, .42, .82])
    rail(edges, m, [s * 10.64, -3, s < 0 ? 13.23 : 24.5], [s * 10.64, -3, 40.5], true)
    rail(edges, m, [s * 4.94, 0, 3.86], [s * 10.42, 0, 3.86], true, 'skipFirst')
    const rand = randomSource(13 + s)
    for (let i = 1; i < steps.count - 1; i++) {
      const z = steps.z1 + steps.run * (i + .5), y = steps.tread(i)
      for (const dz of [-.112, 0, .112]) {
        const x = s * (4.6 + rand() * .13), h = .085 + rand() * .2
        cylinder(g, m.tape, [x, y + h / 2, z + dz], .04, .033, h, 8)
        ball(g, m.candle, [x, y + h + .044, z + dz], [.014,.046,.014], 7)
      }
    }
  }
  rail(edges, m, [-10.64, -3, 40.5], [10.64, -3, 40.5], true, 'interior')
  rail(edges, m, [10.64, -3, 24.5], [30.49, -3, 24.5], true, 'interior')
  rail(edges, m, [30.49, -3, 24.5], [30.49, -3, 12.34], true)
  // The quay extends under the end posts either side of the opening.
  // A single rectangular slab would bury the first two steps.
  block(g, m.cut, [16.51, -3.21, 12.59], [11.18, .42, .82])
  block(g, m.cut, [29.25, -3.21, 12.59], [2.7, .42, .82])
  rail(edges, m, [21.62, -3, 12.34], [11, -3, 12.34], true, 'skipFirst')
  rail(edges, m, [28.38, -3, 12.34], [30.49, -3, 12.34], true, 'interior')
  for (const side of [-1, 1]) {
    const x = 25 + side * 3.38
    box(g, m.iron, [x,-2.11,12.16], [.21,1.78,.57])
    for (const h of [-2.64,-1.63,-1.29]) box(g, m.bronze, [x,h,12.16], [.27,.09,.62])
  }
  // The sky reflected by the floodwater cannot see the wooden poles.
  // Ground each socket with a soft contact shadow at the waterline.
  const shadows = group(ground)
  const shade = new ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 offset;
      void main() {
        offset = uv - .5;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 offset;
      void main() {
        float contact = 1. - smoothstep(.08, .5, length(offset));
        gl_FragColor = vec4(.014, .023, .025, .84 * contact);
      }`,
  })
  for (const s of [-1, 1]) {
    const lines: Vector3[] = []
    for (let i = 0; i < 6; i++) {
      const z = s < 0 && i === 5 ? 5 : 42 - i * 8
      const p = group(edges, s < 0 ? -11.8 : i < 3 ? 12.41 : 31.8, -3.6, z)
      p.rotation.z = -s * (0.085 + i * 0.03)
      cylinder(p, m.wood, [0, 5, 0], 0.21, 0.13, 10, 9)
      // The pole leans, the submerged footing stays vertical. Centre the
      // casting where the pole emerges from the top plate.
      const x = p.position.x - Math.tan(p.rotation.z) * .72
      cylinder(edges, m.cut, [x, -3.39, z], .64, .43, 1, 10)
      cylinder(edges, m.iron, [x, -2.92, z], .49, .48, .084, 10)
      cylinder(edges, m.bronze, [x, -3.1, z], .506, .496, .046, 10)
      cylinder(p, m.iron, [0, .84, 0], .286, .237, .36, 10)
      mesh(shadows, new PlaneGeometry(3.55, 3.55), shade, [x, -3.163, z]).rotation.x = -Math.PI / 2
      for (const h of [8.56, 9.54]) box(p, m.wood, [0, h, 0], [3.75, 0.15, 0.16])
      // Anchor each span to both tilted crossarms. The spur east of the
      // quay is a separate run and both terminate short of the buildings.
      if (s > 0 && i === 3) lines.length = 0
      for (const [j, x] of [-1.45, .74, 1.39].entries()) {
        cylinder(p, m.iron, [x, 9.7, 0], .077, .048, .22, 6)
        const end = new Vector3(x, 9.72, 0).applyEuler(p.rotation).add(p.position)
        const start = lines[j]
        if (start) {
          const mid = start.clone().lerp(end, .5)
          mid.y -= 1.5 - x * .38
          sweep(g, m.black, [[...start.toArray(), .023], [...mid.toArray(), .024], [...end.toArray(), .023]], 5, 10)
        }
        lines[j] = end
      }
    }
  }
  batch(shadows)
  batch(g)
  return engineView(root, m, hose.material, sky)
}
