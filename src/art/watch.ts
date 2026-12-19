import type { Group, MeshStandardMaterial, Object3D } from 'three'
import { halo } from '../view/flame.ts'
import type { Materials } from './materials.ts'
import { ball, batch, box, cylinder, grid, group, hoop, link, loft, mesh, plate, sweep, tau } from './model.ts'
import { rig, type Rig } from './rig.ts'
import { clothLimb } from './turnout.ts'

function porthole(parent: Group, m: Materials, radius: number) {
  cylinder(parent, m.bronze, [0, 0, .022], radius, radius, .085, 28).rotation.x = Math.PI / 2
  hoop(parent, m.brass, [0, 0, -.024], radius * .87, .011)
  ball(parent, m.glass, [0, 0, -.022], [radius * .78, radius * .78, .017])
  ball(parent, m.aqua, [0, 0, -.032], [radius * .59, radius * .59, .01])
  for (let i = 0; i < 12; i++) {
    const a = i * tau / 12
    ball(parent, m.iron, [radius * .87 * Math.cos(a), radius * .87 * Math.sin(a), -.035], [.008, .008, .005], 8)
  }
  for (const sign of [-1, 1]) {
    const grill = group(parent)
    grill.rotation.z = .58 * sign
    for (let i = -1; i <= 1; i++) {
      cylinder(grill, m.bronze, [i * radius * .405, 0, -.045], .007, .007, radius * (1.65 - .24 * Math.abs(i)), 7)
    }
  }
}

function diver(body: Rig, coat: Group, m: Materials) {
  const copper = m.iron.clone()
  copper.color.set(0xf19550)
  copper.metalness = .43
  const helmet = group(body.head, 0, .171, -.04)
  ball(helmet, copper, [0, 0, 0], [.224, .241, .228], 32)
  porthole(group(helmet, 0, 0, -.204), m, .147)
  for (const side of [-1, 1]) {
    const ear = group(helmet, .196 * side, 0, 0)
    ear.rotation.y = -side * Math.PI / 2
    porthole(ear, m, .085)
    const rail = hoop(helmet, m.bronze, [side * .088, 0, 0], .229, .012)
    rail.rotation.y = Math.PI / 2
    ball(helmet, m.brass, [side * .07, .199, -.13], [.024, .016, .022], 10)
  }
  const vent = group(helmet, -.134, .117, .148)
  vent.rotation.x = .79
  cylinder(vent, m.iron, [0, .024, 0], .049, .041, .09)
  cylinder(vent, m.brass, [0, .08, 0], .05, .043, .029, 6)
  // Air return hose and the relief valve. Both ends move with the helmet.
  sweep(helmet, m.rubber, [
    [.12, .077, .17, .035], [.247, .132, .312, .036], [.321, -.041, .397, .036],
    [.238, -.228, .442, .036], [.058, -.172, .303, .035], [.031, -.068, .199, .036],
  ], 9, 88, (_, u) => 1 + .12 * Math.cos(tau * u * 36))
  batch(helmet)
  halo(helmet, [0, 0, -.269], 0x53ebff, .63, .47)

  loft(coat, copper, [
    [.375, .199, .192], [.428, .296, .237], [.535, .319, .226],
    [.598, .238, .206], [.64, .201, .202],
  ], 36, (p, a) => { p.y -= .062 * Math.cos(a) ** 2 })
  for (const y of [.563, .587, .626]) cylinder(coat, m.brass, [0, y, -.022], .227, .23, .013, 28)
  for (let i = 0; i < 14; i++) {
    const a = tau * i / 14
    ball(coat, m.brass, [.294 * Math.sin(a), .46 - .064 * Math.cos(a) ** 2, .235 * Math.cos(a)], [.014, .014, .014], 8)
  }

  for (const s of [-1, 1]) {
    box(coat, m.hide, [.137 * s, .22, -.171], [.06, .43, .037], .009).rotation.z = -s * .14
    box(coat, m.brass, [.139 * s, .206, -.193], [.074, .062, .021], .006)
  }
  const depth = group(coat, .074, .324, -.234)
  cylinder(depth, m.bronze, [0, 0, 0], .079, .076, .051, 24).rotation.x = Math.PI / 2
  cylinder(depth, m.tape, [0, 0, -.026], .057, .057, .005, 24).rotation.x = Math.PI / 2
  link(depth, m.iron, [0, 0, -.031], [.034, .035, -.031], .005, .002)
  // Three windings of a frayed salvage line, looping over the shoulder.
  for (let i = 0; i < 3; i++) {
    const x = -.206 - i * .025
    sweep(coat, m.trim, [
      [x, .52, .18, .02], [x, .614, .015, .02], [x, .55, -.157, .02], [x, .315, -.232, .02],
      [x - .061, -.056 - i * .034, -.173, .02], [x - .051, -.094 - i * .022, .119, .02],
      [x, .269, .196, .02], [x, .52, .18, .02],
    ], 8, 84, (a, v) => 1 + .14 * Math.cos(3 * a - v * tau * 22))
  }
}

function cantor(body: Rig, coat: Group, m: Materials, cloth: MeshStandardMaterial) {
  const hood = group(body.head)
  loft(hood, cloth, [
    [-.137, .232, .182, .06], [-.034, .187, .162, .03], [.088, .18, .168, .032],
    [.227, .173, .184, .01], [.315, .14, .154, .018], [.398, .048, .077, .062],
    [.427, .002, .005, .078],
  ], 36, (p, a, v) => {
    p.x += .013 * Math.sin(8 * a + v)
    p.z += .021 * Math.sin(9 * a - 2 * v) + .074 * Math.max(0, -Math.cos(a)) ** 4
  })
  ball(hood, m.black, [0, .137, -.114], [.153, .179, .108], 24)
  const mask = group(hood, 0, .12, -.17)
  loft(mask, m.brass, [
    [-.16, .021, .032, -.033], [-.107, .071, .058, -.023], [-.023, .118, .063, -.024],
    [.048, .121, .09], [.113, .13, .086], [.145, .061, .063], [.18, .003, .005],
  ], 14, (p, a) => {
    p.z -= .023 * Math.max(0, -Math.cos(a)) ** 7
  })
  for (const s of [-1, 1]) {
    const eye = group(mask, .054 * s, .036, -.091)
    eye.rotation.y = -s * .4
    eye.rotation.z = s * .21
    ball(eye, m.black, [0, 0, 0], [.053, .027, .022], 14)
    ball(eye, m.eye, [0, 0, -.019], [.025, .008, .008], 10)
    link(eye, m.brass, [-s * .048, .015, -.011], [s * .06, .033, -.01], .014, .008)
    for (let i = 0; i < 3; i++) {
      const x = (.012 + i * .019) * s
      link(mask, m.iron, [x, -.043, -.112 + i * .008], [x * .72, -.112 + i * .01, -.101 + i * .004], .005)
    }
    sweep(hood, m.bronze, [
      [0, .348, -.124, .017], [.131 * s, .249, -.132, .018], [.147 * s, .089, -.114, .012],
      [.122 * s, -.039, -.152, .021], [.173 * s, -.131, -.154, .002],
    ])
  }
  link(mask, m.brass, [0, .08, -.101], [0, -.012, -.144], .011, .019, 5)
  for (let i = -4; i <= 4; i++) {
    const a = i * .348
    const x = Math.sin(a), y = Math.cos(a)
    const top = i % 2 ? .288 : .366
    link(hood, m.bronze, [x * .212, .134 + .212 * y, .11], [top * x, .134 + y * top, .154], .025, .001, 5)
  }
  hoop(hood, m.brass, [0, .134, .11], .222, .016)
  hoop(hood, m.bronze, [0, .134, .11], .25, .009)
  batch(hood)
  for (const side of [-1, 1]) halo(hood, [.055 * side, .157, -.29], 0xff9434, .18, .61)

  for (let i = 0; i < 3; i++) {
    const y = .443 + i * .053
    loft(coat, cloth, [
      [y, .384 - i * .041, .252], [y + .044, .342 - i * .041, .204], [y + .144, .165, .141],
    ], 42, (p, a, v) => {
      p.y += (.065 * Math.cos(a) - .044 * Math.cos(a * 2) + .018 * Math.sin(7 * a + i * .66)) * (1 - v)
      p.z += .011 * Math.sin(11 * a + i)
    })
  }
  for (let i = 0; i <= 22; i++) {
    const t = i / 22
    const s = Math.sin(t * Math.PI)
    hoop(coat, m.brass, [.43 * t - .215, .461 - s * .204, -.18 - .06 * s], .018, .0038, 8)
      .rotation.y = i % 2 ? 1.03 : 0
  }
  const icon = group(coat, 0, .224, -.244)
  hoop(icon, m.brass, [0, 0, 0], .048, .009)
  for (let i = 0; i < 8; i++) {
    const ray = group(icon)
    ray.rotation.z = tau * i / 8
    cylinder(ray, m.brass, [0, .044, 0], .015, .001, i % 2 ? .037 : .088, 4)
  }
  ball(icon, m.candle, [0, 0, 0], [.023, .028, .017], 10)
}

function dress(body: Rig, m: Materials, cloth: MeshStandardMaterial, choir: boolean) {
  const coat = group(body.chest)
  const size = choir ? .94 : 1.13
  loft(coat, cloth, [
    [-.114, .197, .133], [.022, .213, .156], [.124, .195, .157], [.237, .227, .163],
    [.339, .249, .184], [.448, .269, .19], [.532, .252, .168], [.594, .157, .122], [.658, .119, .111],
  ], 36, (p, a, v) => {
    p.x *= size
    p.z += .012 * Math.sin(11 * a - 4 * v) + .007 * Math.cos(a * 7 + v * 5)
    p.y += .013 * Math.sin(4 * a + v * 3)
  })
  if (choir) cantor(body, coat, m, cloth)
  else diver(body, coat, m)
  batch(coat)
  const belt = group(body.pelvis)
  loft(belt, m.hide, [[-.085, .252, .203], [.044, .248, .197]], 24)
  for (let i = 0; i < 14; i++) {
    const a = i * tau / 14
    const buckle = group(belt, .245 * Math.sin(a), -.018, .199 * Math.cos(a))
    buckle.rotation.y = a
    box(buckle, choir ? m.bronze : m.iron, [0, 0, 0], [.083, .111, .055], .009)
    ball(buckle, m.brass, [0, 0, .027], [.013, .013, .007], 8)
  }
  batch(belt)
  const hem = group(body.pelvis)
  const drape = grid(74, 19, (u, v, p) => {
    const t = 1 - v
    const a = (2 * u - 1) * (2.87 - .89 * t)
    const fold = .031 * Math.cos(12 * a) + .014 * Math.sin(19 * a + u * 4)
    const fray = .061 * Math.sin(39 * u) + .029 * Math.sin(131 * u) + .014 * Math.sin(292 * u)
    const length = (choir ? .721 : .379) - .091 * Math.sin(2.6 * a + .8)
    p.set(Math.sin(a) * (.251 + t * (.122 + fold)), -.01 - length * t + fray * t ** 4,
      Math.cos(a) * (.196 + t * (.074 + fold)) + (choir ? .125 : .034) * t ** 2 + fold)
  })
  mesh(hem, drape, cloth)
  const tabs: Group[] = []
  if (choir) {
    for (const side of [-1, 1]) {
      const tab = group(body.pelvis, .127 * side, -.044, -.218)
      tab.rotation.z = side * .33
      const stole = grid(8, 12, (u, v, p) => {
        const t = 1 - v
        p.set(.134 * (u - .5) + .044 * Math.sin(5 * t) * t, -.68 * t + t ** 4 * .052 * Math.cos(9 * u),
          .042 * t * Math.sin(t * 6) - .055 * t + .009 * Math.sin(u * 7))
      })
      mesh(tab, stole, cloth)
      for (const x of [-.06, .06]) {
        sweep(tab, m.bronze, [[x, 0, 0, .006], [x + .011, -.244, -.014, .005],
          [x - .014, -.485, -.066, .005], [x - .038, -.623, -.076, .003]], 5, 9)
      }
      tabs.push(batch(tab))
    }
  }
  return { hem: batch(hem), tabs }
}

function limbs(body: Rig, m: Materials, cloth: MeshStandardMaterial, choir: boolean) {
  for (const side of [-1, 1]) {
    const arm = side === 1 ? body.right : body.left
    const leg = body.legs[side === 1 ? 1 : 0]
    clothLimb(arm, choir ? m.iron : cloth, false, side)
    clothLimb(leg, m.coat, true, side)

    const shoulder = group(arm.upper)
    if (choir) {
      // Scalloped rows evoke the camail draped over the upper arm.
      for (let i = 0; i < 7; i++) {
        const y = -.19 + .034 * i
        loft(shoulder, i % 3 ? m.iron : m.bronze, [[y, .128, .146], [y + .042, .109, .114]], 36,
          (p, a) => { p.y += .008 * Math.sin(12 * a) + .048 * side * Math.sin(a) })
      }
    } else {
      loft(shoulder, m.hide, [[-.138, .115, .118], [-.026, .123, .136], [.071, .077, .076], [.088, .012, .012]])
      cylinder(shoulder, m.bronze, [0, -.143, 0], .117, .119, .045)
    }
    batch(shoulder)
    const cuff = group(arm.lower)
    loft(cuff, m.iron, [[-.331, .082, .081], [-.264, .079, .085], [-.126, .097, .103], [-.103, .114, .102]], 18)
    for (const y of [-.317, -.281, -.122]) {
      const r = y > -.2 ? .111 : .09
      cylinder(cuff, m.bronze, [0, y, 0], r, r, .024, 14)
    }
    batch(cuff)
    const hand = group(arm.end)
    ball(hand, m.hide, [0, 0, .025], [.073, .089, .067])
    for (let i = 0; i < 4; i++) {
      const y = (i - 1.5) * .032
      sweep(hand, choir ? m.iron : m.hide, [[side * .029, y, .049, .022], [side * .056, y, -.027, .021],
        [side * .029, y, -.063, .018], [-side * .031, y, -.049, .014]], 7, 8)
    }
    link(hand, m.hide, [-side * .052, .04, .023], [-side * .044, .018, -.052], .031, .023)
    batch(hand)
    const boot = group(leg.lower)
    loft(boot, m.hide, [[-.438, .09, .103], [-.361, .097, .103], [-.239, .105, .104], [-.146, .116, .126]], 16)
    for (const y of [-.375, -.241, -.157]) {
      const r = .137 + .078 * y
      cylinder(boot, m.iron, [0, y, 0], r, r, .04, 12)
    }
    batch(boot)
    const shoe = group(leg.end)
    loft(shoe, m.hide, [[-.092, .094, .182, -.063], [-.049, .096, .186, -.062],
      [.037, .092, .134, -.026], [.093, .091, .106, 0]], 18)
    ball(shoe, m.iron, [0, -.054, -.164], [.1, .055, .101])
    cylinder(shoe, m.iron, [0, -.088, -.06], .097, .1, .035).scale.z = 1.86
    batch(shoe)
  }
}

function polearm(root: Group, m: Materials, choir: boolean) {
  const shaft = group(root)
  const wood = group(shaft)
  cylinder(wood, m.wood, [0, .359, 0], .032, .029, 1.96, 12)
  cylinder(wood, m.iron, [0, -.65, 0], .001, .048, .165, 8)
  for (const y of [-.61, -.46, .15, .857, 1.087, 1.169]) {
    cylinder(wood, m.brass, [0, y, 0], .041, .041, .036, 10)
  }
  for (let i = 0; i < 15; i++) {
    const wrap = cylinder(wood, m.hide, [0, -.387 + i * .034, 0], .035, .035, .032, 9)
    wrap.rotation.z = -.25
  }
  const edge = m.steel.clone()
  edge.emissive.set(0xff4c10)
  edge.emissiveIntensity = 0
  const blade = group(wood, 0, 1.16, 0)
  if (choir) {
    // Hooked choir bill. The dark iron back sits proud of the glowing edge.
    plate(blade, edge, [[-.146, .125], [-.058, .232], [-.051, .35], [.018, .532], [.04, .336],
      [.174, .303], [.218, .147], [.158, .036], [.158, .17], [.083, .21], [.036, .159], [.024, 0],
      [-.036, 0], [-.046, .155]], .037)
    plate(blade, m.iron, [[-.027, 0], [-.036, .299], [.014, .467], [.028, .298], [.133, .294],
      [.166, .251], [.013, .209], [.017, 0]], .055)
    for (const s of [-1, 1]) hoop(blade, m.brass, [.021, .26, .032 * s], .038, .008)
  } else {
    cylinder(blade, m.iron, [0, .129, 0], .049, .034, .275, 8)
    cylinder(blade, edge, [0, .389, 0], .056, .002, .288, 5)
    for (const s of [-1, 1]) {
      const barb = group(blade)
      barb.rotation.y = s === 1 ? 0 : Math.PI
      plate(barb, edge, [[.02, .02], [.152, .102], [.153, .251], [.103, .171],
        [.106, .124], [.022, .108]], .024)
      link(blade, edge, [s * .018, .339, 0], [s * .106, .213, 0], .031, .001, 5)
    }
    for (let i = 0; i < 7; i++) cylinder(wood, m.trim, [0, .921 + i * .022, 0], .038, .038, .023, 8)
  }
  batch(wood)
  const tip = group(shaft, 0, 1.692, 0)
  const flare = halo(shaft, [0, 1.43, 0], 0xff4916, 1.09, 2.1)
  return {
    tip,
    adjust(slide: number, warning: number) {
      shaft.position.y = slide
      edge.emissiveIntensity = 4.2 * warning
      flare.material.opacity = warning
      flare.visible = warning > .01
    },
  }
}

export function watch(scene: Object3D, m: Materials, choir: boolean) {
  const body = rig(scene, [choir ? .243 : .277, .531, -.012], [.365, .375], .121, [.462, .463], [0, .636, -.044])
  const cloth = m.coat.clone()
  cloth.color.set(choir ? 0x246469 : 0xac7336)
  cloth.roughness = choir ? 1.71 : .94
  const { hem, tabs } = dress(body, m, cloth, choir)
  limbs(body, m, cloth, choir)
  const weapon = polearm(body.right.end, m, choir)
  const model = { ...body, weapon: { tip: weapon.tip } }
  const target = group(body.chest, 0, .399, -.197)
  return { model, target, hem, tabs, adjust: weapon.adjust }
}
