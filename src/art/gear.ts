import { Float32BufferAttribute, type Group } from 'three'
import { angleDelta, clamp, lerp, ramp, randomSource } from '../game/math.ts'
import type { Materials } from './materials.ts'
import { ball, batch, box, cylinder, grid, group, hoop, link, loft, mesh, plate, sweep, tau } from './model.ts'
import { garment } from './turnout.ts'

function tank(root: Group, head: Group, m: Materials) {
  const brass = m.iron.clone()
  brass.color.set(0xffb340)
  brass.color.multiplyScalar(2.1)
  brass.roughness = .55
  brass.metalness = .27
  const pack = group(root, .044, .324, .229)
  pack.scale.set(.78, .85, .78)
  box(pack, m.rubber, [0, -.015, -.101], [.263, .514, .109], .043)
  loft(pack, brass, [
    [-.335,.016,.016],[-.324,.051,.051],[-.302,.089,.089],[-.27,.103,.103],
    [-.206,.108,.108],[.221,.108,.108],[.258,.101,.101],[.291,.077,.077],
    [.307,.044,.044],[.312,.002,.002],
  ], 42)
  // A blackened iron compass rose on the brass tank.
  const rose = group(pack, 0, 0, .108)
  plate(rose, m.black, [[0,.17],[.012,.039],[.041,.051],[.024,.018],[.065,0],[.024,-.018],
    [.041,-.051],[.012,-.039],[0,-.17],[-.012,-.039],[-.041,-.051],[-.024,-.018],[-.065,0],
    [-.024,.018],[-.041,.051],[-.012,.039]], .006, .002)
  hoop(rose, m.black, [0, 0, -.008], .052, .005)
  hoop(rose, m.bronze, [0, 0, .008], .024, .005)
  ball(rose, brass, [0, 0, .009], [.016, .016, .006])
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
    [.197,-.086,-.031,.012],[.154,.108,-.091,.015],[.126,.246,-.154,.015],
    [.136,.329,-.24,.014], [.136,.331,-.357,.017], [.11,.264,-.467,.017],
    [.108,.157,-.511,.02],
  ], 8, 98, (a,t) => 1 + .118*Math.sin(t * 306 + a))
  batch(pack)

  // The regulator is clipped to the shoulder harness. The short braided
  // hose between it and the mask flexes when the head turns independently.
  const valve = group(root, .129, .454, -.165)
  cylinder(valve, m.iron, [0, 0, 0], .031, .031, .056, 16).rotation.x = Math.PI / 2
  hoop(valve, m.bronze, [0, 0, -.027], .029, .005)
  batch(valve)
  const hose = sweep(root, m.rubber, [
    [.129,.454,-.187,.018], [.107,.43,-.208,.014], [.04,.434,-.218,.013],
    [.002,.493,-.223,.014], [0,.573,-.217,.014], [0,.653,-.191,.02],
  ], 9, 52, (a,t) => 1 + .127 * Math.sin(t * 133 + a))
  root.remove(hose)
  const bind = garment(root, head)
  bind(hose.geometry, m.rubber, (_p, v) => [1, ramp(.25, .9, v)])
}

function stole(root: Group, m: Materials) {
  const collar = group(root)
  const weave = m.coat.clone()
  weave.color.set(0x923a26)
  weave.roughnessMap = null
  weave.metalness = 0
  weave.roughness = .93
  for (let i = 0; i < 4; i++) {
    const radius = .238 - i * .028
    loft(collar, weave, [[.418+i*.054,radius,.158],[.493+i*.046,radius*.98,.161],[.578+i*.026,radius*.65,.114]],
    44, (p,a,v) => {
      p.y += Math.sin(a + .73) * (.048 - i * .004) + .019 * Math.cos(4 * a + i * .43)
      p.x -= .043 - .008 * i
      p.z += Math.cos(9*a+v) * .009 - .016
    })
  }
  for (let j = 0; j <= 24; j++) {
    const a = Math.PI * (j / 24 - .5)
    const x = -.002 + .13 * Math.sin(a)
    const y = .45 - .169 * Math.cos(a)
    const z = -.181 - .008 * Math.cos(a)
    const ring = hoop(collar, m.brass, [x,y,z], .011, .0025, 10)
    ring.rotation.set(0, j % 2 ? 1.09 : -.15, a - Math.PI / 2, 'ZYX')
    ring.scale.y = 1.22
  }
  box(collar, m.brass, [-.002,.236,-.189], [.011,.087,.009], .002)
  box(collar, m.brass, [-.002,.254,-.189], [.05,.011,.01], .002)
  const clasp = group(collar, -.132, .455, -.167)
  clasp.rotation.y = .38
  cylinder(clasp,m.bronze,[0,0,0],.046,.046,.023,20).rotation.x=1.57
  for (let i = 0; i < 6; i++) {
    const a = tau * i / 6
    ball(clasp, m.brass, [.034 * Math.cos(a),.034 * Math.sin(a),-.014], [.007,.007,.007], 8)
  }
  hoop(clasp, m.brass, [0,0,-.017], .026, .004)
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
    const notch = i === 7 || i === 30 || i === 37 ? .18 : .048 * rng()
    const fold = .018 * Math.sin(17 * u + .74) + .009 * Math.sin(29 * u)
    return { u, hem: hem - notch, fold }
  })
  const colors: number[] = []
  const shape = grid(cols, rows, (u, v, p) => {
    // Faded gold selvage and scorch marks accumulate toward the torn edge.
    const shade = (.49 + .64 * ramp(0, .67, v)) * (.88 + .12 * Math.sin(17 * u))
      * (.9 + .19 * rng()) * (1 - .48 * rng() * (1 - ramp(.025, .23, v)))
    const piping = Math.abs(u - .5) > .48 || Math.abs(v - .12) < .012
    colors.push(shade * (piping ? 1.56 : 1), shade * (piping ? 4.1 : 1), shade)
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
      let z = .046 + .083 * u + fold * .35
      let y = .526 + .063 * u
      const startX = -.253 + .142 * u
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
        const flutter = Math.sin(1.53 * wave + u * 8.7)
        const drift = t * t * (sway + .04 * Math.sin(wave * .76) + (.009 + speed * .024) * flutter)
        const spread = (.201 * (1 - u) + .019) * ramp(0, .77, t)
        const x = startX + (drift - spread) * (1 - tuck * .68)
        const back = z + fold * .6 * t + .054 * ramp(0, .4, t) + .012 * t * flutter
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

export function fieldGear(chest: Group, head: Group, m: Materials) {
  tank(chest, head, m)
  stole(chest, m)
  return mantle(chest, m)
}
