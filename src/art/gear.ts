import { CanvasTexture, DoubleSide, Float32BufferAttribute, MeshStandardMaterial, type Group } from 'three'
import { clamp, lerp, ramp, randomSource } from '../game/math.ts'
import type { Materials } from './materials.ts'
import { ball, batch, box, cylinder, grid, group, hoop, link, loft, mesh, sweep, tau } from './model.ts'

function tank(root: Group, m: Materials) {
  const brass = m.iron.clone()
  brass.color.set(0xffb340)
  brass.color.multiplyScalar(1.45)
  brass.roughness = .55
  brass.metalness = .44
  const pack = group(root, .056, .33, .304)
  box(pack, m.rubber, [0, -.015, -.101], [.263, .514, .109], .043)
  loft(pack, brass, [
    [-.335,.016,.016],[-.324,.051,.051],[-.302,.089,.089],[-.27,.103,.103],
    [-.206,.108,.108],[.221,.108,.108],[.258,.101,.101],[.291,.077,.077],
    [.307,.044,.044],[.312,.002,.002],
  ], 42)
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 640
  const ctx = c.getContext('2d')!
  ctx.textAlign = 'center'
  ctx.font = 'bold 80px Georgia'
  ctx.fillStyle = 'white'
  for (const [i, ch] of [...'HOUSTON'].entries()) ctx.fillText(ch, 64, 87 + i * 83)
  const rnd = randomSource(771)
  for (let i = 0; i < 880; i++) ctx.clearRect(128 * rnd(), 640 * rnd(), rnd() * 4, rnd() * 7)
  const ink = new MeshStandardMaterial({
    alphaMap: new CanvasTexture(c), color: 0x231c19, roughness: .84, alphaTest: .27,
    side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -1,
  })
  mesh(pack, grid(12, 2, (u, v, p) => {
    const a = (u - .5) * .84
    p.set(.1091 * Math.sin(a), .344 * (v - .5), .1091 * Math.cos(a))
  }), ink)
  for (const y of [-.243, .224]) {
    cylinder(pack, m.iron, [0, y, 0], .111, .111, .041, 38)
    hoop(pack, m.bronze, [0, y + .022, 0], .111, .004).rotation.x = Math.PI / 2
    box(pack, m.bronze, [.11, y, -.006], [.042,.065,.069], .008)
  }
  cylinder(pack, m.steel, [0, -.35, 0], .035, .031, .047)
  link(pack, m.bronze, [-.085,-.377,0], [.074,-.377,0], .023)
  cylinder(pack,m.hide,[-.09,-.377,0],.054,.054,.036,12).rotation.z = 1.57
  sweep(pack, m.rubber, [
    [.079,-.377,0,.011],[.156,-.39,.011,.014],[.202,-.258,.027,.014],
    [.197,-.086,-.031,.012],[.154,.108,-.091,.015],[.126,.243,-.154,.015],
    [.1,.294,-.253,.014], [.094,.219,-.429,.016],[.078,.184,-.505,.014],
    [-.055,.243,-.523,.017],[-.062,.32,-.551,.02],
  ], 8, 106, (a,t) => 1 + .118*Math.sin(t * 316 + a))
  batch(pack)
}

function stole(root: Group, m: Materials) {
  const collar = group(root)
  const weave = m.coat.clone()
  weave.color.set(0x923a26)
  weave.roughness = 1.5
  for (let i = 0; i < 4; i++) {
    const radius = .245 - i * .015
    loft(collar, weave, [[.445+i*.044,radius*1.25,.224],[.508+i*.045,radius*1.19,.21],[.57+i*.038,radius*.77,.16]],
    44, (p,a,v) => {
      p.y += Math.sin(a + .73) * (.051 - i * .004) + .026 * Math.cos(4 * a + i * .43)
      p.x -= .056
      p.z += Math.cos(9*a+v) * .011
    })
  }
  for (let j = 0; j < 18; j++) {
    const a = j / 17
    const x = lerp(-.219, .104, a)
    const y = .454 - .227 * Math.sin(a * Math.PI)
    const z = -.226 - .02 * Math.sin(a * Math.PI)
    const ring = hoop(collar, m.brass, [x,y,z], .014, .003, 10)
    ring.rotation.y = j % 2 ? .93 : -.1
    ring.scale.y = 1.22
  }
  box(collar, m.brass, [-.058,.17,-.25], [.014,.111,.012], .003)
  box(collar, m.brass, [-.058,.194,-.25], [.065,.013,.012], .003)
  const clasp = group(collar, -.171, .455, -.232)
  cylinder(clasp,m.bronze,[0,0,0],.058,.058,.023,20).rotation.x=1.57
  for (let i = 0; i < 6; i++) {
    const a = tau * i / 6
    ball(clasp, m.brass, [.044 * Math.cos(a),.044 * Math.sin(a),-.014], [.009,.009,.009], 8)
  }
  hoop(clasp, m.brass, [0,0,-.017], .034, .005)
  batch(collar)
}

/** Overlapping bias-cut panels. Their leading edge is fixed to the left shoulder.
 * Each strip has a distinct frayed hem and takes a moment to catch up to turns. */
function mantle(root: Group, m: Materials) {
  const weave = m.coat.clone()
  weave.color.set(0xae3c24)
  weave.side = DoubleSide
  weave.vertexColors = true
  weave.roughness = 1.77
  weave.normalScale.setScalar(.73)
  const rng = randomSource(70)
  const strips = Array.from({ length: 7 }, (_, i) => {
    const seed = i * 2.25
    const drift = .16 + .08 * Math.sin(i * .93)
    const reach = [.94,1.14,1.09,.8,1.13,.94,.77][i]
    const start = -.32 + i * .055
    const cols = 10, rows = 27
    const colors: number[] = []
    const ends = Array.from({ length: cols + 1 }, () => rng() * .079)
    const shape = grid(cols, rows, (u,v,p) => {
      const t = 1 - v
      const zig = ends[Math.round(u * cols)] + .167 * Math.abs(u - .51)
      const y = (.815 + .151 * Math.sin(i + 4 * u) - zig) * reach
      const x = start + (u - .44) * .137 - t * (.04 + drift + .061 * Math.cos(i))
      p.set(x, .566 - y * t, .103 + .148 * u + .05 * Math.sin(i * 1.34))
      const value = (1 - ramp(.74, 1, t) * .55) * (.82 + .4 * rng()) * (.84 + .16 * Math.sin(10 * u + i))
      colors.push(value, value, value)
    })
    shape.setAttribute('color', new Float32BufferAttribute(colors, 3))
    const part = mesh(root, shape, weave)
    part.frustumCulled = false
    const pos = shape.getAttribute('position')
    const rest = pos.clone()
    return (time: number, run: number, wind: number, curl: number) => {
      for (let j = 0; j < pos.count; j++) {
        const u = (j % (cols + 1)) / cols
        const t = 1 - Math.floor(j / (cols + 1)) / rows
        const phi = u * 5.29 + seed + t * 1.8
        const swing = time * (3.87 + run * 2.4) - t * 7.1 + seed * .087
        const flutter = (.034 + .046 * run) * Math.sin(swing)
          + .019 * Math.sin(1.83 * swing - seed * .15) + .008 * Math.sin(3.44 * swing + u)
        const trail = clamp(.21 + .41 * run + .27 * wind + .096 * Math.sin(swing), .12, .89)
        const dy = (.566 - rest.getY(j)) * (1 - .49 * curl)
        const wave = (.022 * Math.sin(phi) + .012 * Math.sin(1.71 * phi + 1.6 * t) + .003 * Math.cos(17 * phi + t))
        const back = .074 + .025 * i + .124 * ramp(0, .38, t) - .014 * t
        const billow = (.27 + .19 * run) * t * t
        const x = rest.getX(j) + t * (wind * .24 + flutter) + wave
        const y = .574 - dy * Math.sqrt(1 - trail * trail) + (flutter + .012 * Math.sin(phi * 4.4)) * t
        const z = back + wave + dy * trail + billow * (.41 + flutter)
        pos.setXYZ(j, x, y, z)
      }
      pos.needsUpdate = true
      shape.computeVertexNormals()
    }
  })
  let wind = 0, speed = 0
  return (time: number, dt: number, amount: number, right: number, fold: number) => {
    speed = lerp(speed, amount, 1 - Math.exp(-dt * 6))
    wind = lerp(wind, -amount * right, 1 - Math.exp(-dt * 3.8))
    for (const update of strips) update(time, speed, wind, fold)
  }
}

export function fieldGear(chest: Group, m: Materials) {
  tank(chest, m)
  stole(chest, m)
  return mantle(chest, m)
}
