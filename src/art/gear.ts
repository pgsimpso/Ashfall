import { CanvasTexture, DoubleSide, Float32BufferAttribute, MeshStandardMaterial, type Group } from 'three'
import { angleDelta, clamp, lerp, ramp, randomSource } from '../game/math.ts'
import type { Materials } from './materials.ts'
import { ball, batch, box, cylinder, grid, group, hoop, link, loft, mesh, sweep, tau } from './model.ts'

function tank(root: Group, m: Materials) {
  const brass = m.iron.clone()
  brass.color.set(0xffb340)
  brass.color.multiplyScalar(2.1)
  brass.roughness = .55
  brass.metalness = .27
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
  weave.roughnessMap = null
  weave.metalness = 0
  weave.roughness = .93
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

// One continuous piece of wool. The first row is stitched to the mantle,
// left of the rigid pack. Integrate the hanging direction down each pleat,
// so bends travel from shoulder to hem without stretching the whole cape.
export function mantle(root: Group, m: Pick<Materials, 'coat'>) {
  const wool = m.coat.clone()
  wool.color.set(0xa43c2f)
  wool.metalness = 0
  wool.roughnessMap = null
  wool.roughness = .98
  wool.normalScale.setScalar(.26)
  wool.vertexColors = true
  const cols = 46, rows = 34
  const rng = randomSource(70)
  const pleats = Array.from({ length: cols + 1 }, (_, i) => {
    const u = i / cols
    const hem = .972 + .141 * Math.sin(u * 4.1) - .078 * Math.cos(u * 11.2) - .034 * rng()
    const notch = i === 7 || i === 30 || i === 37 ? .094 : 0
    return { u, hem: hem - notch, fold: .022 * Math.sin(17 * u + .74) + .011 * Math.sin(29 * u) }
  })
  const colors: number[] = []
  const shape = grid(cols, rows, (u, v, p) => {
    const shade = (.5 + .5 * ramp(0, .6, v)) * (.83 + .17 * Math.sin(17 * u))
    const piping = Math.abs(u - .5) > .47 || v < .036
    colors.push(shade * (piping ? 1.24 : 1), shade * (piping ? 2.35 : 1), shade)
    p.set(u, v, 0)
  })
  shape.setAttribute('color', new Float32BufferAttribute(colors, 3))
  const cape = mesh(root, shape, wool)
  cape.frustumCulled = false
  // The cloth is centimetres from the cylinder. A moving shadow map here
  // would produce a second, flickering seam along the strap.
  cape.receiveShadow = false
  const vertices = shape.getAttribute('position')
  let phase = 0, speed = 0, sway = 0, previousYaw: number | undefined
  return (yaw: number, dt: number, amount: number, right: number, tuck: number) => {
    const turn = previousYaw == null || dt <= 0 ? 0 : angleDelta(previousYaw, yaw) / dt
    previousYaw = yaw
    speed = lerp(speed, amount, 1 - Math.exp(-dt * 5.8))
    sway = lerp(sway, clamp(turn * .042 - right * amount * .23, -.32, .34), 1 - Math.exp(-dt * 4))
    // Integrate speed into phase. Multiplying elapsed time by a changing
    // frequency made the old strips jump wildly after long play sessions.
    phase += dt * (2.34 + speed * 3.6)
    for (let i = 0; i <= cols; i++) {
      const { u, hem, fold } = pleats[i]
      let z = .112 + .091 * u + fold * .55
      let y = .577 + .046 * u
      const startX = -.348 + .225 * u
      for (let row = 0; row <= rows; row++) {
        const t = row / rows
        const wave = phase - t * 5.3 + u * .78
        const fall = (1 - tuck * .55) * (1.04 + (hem - 1.04) * ramp(.53, 1, t))
        if (row > 0) {
          const pitch = .135 + .88 * Math.exp(-9 * t) + speed * .64 * ramp(0, .36, t)
            + (.113 + .09 * speed) * t * Math.sin(wave) + fold * 3.3
          const step = (1 - tuck * .55) * 1.04 / rows
          y -= step * Math.cos(pitch)
          z += step * Math.sin(pitch)
        }
        const drift = t * t * (sway + .04 * Math.sin(wave * .76))
        const x = startX - (.212 * (1 - u) + .027) * ramp(0, .77, t) + drift
        const back = z + fold * .6 * t + .054 * ramp(0, .4, t)
        // Only let the fabric swing across the centreline behind the pack.
        const trim = (1 - tuck * .55) * 1.04 - fall
        const depth = back - trim * speed * .57
        const limit = -.106 + .31 * ramp(.47, .68, depth)
        vertices.setXYZ((rows - row) * (cols + 1) + i, Math.min(limit, x), y + trim * (1 - .21 * speed), depth)
      }
    }
    vertices.needsUpdate = true
    shape.computeVertexNormals()
  }
}

export function fieldGear(chest: Group, m: Materials) {
  tank(chest, m)
  stole(chest, m)
  return mantle(chest, m)
}
