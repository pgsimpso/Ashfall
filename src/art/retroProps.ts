import { DynamicDrawUsage, Euler, Group, InstancedMesh, Matrix4, Mesh, Quaternion, TorusGeometry, Vector3, type Material } from 'three'
import { randomSource } from '../game/math.ts'
import { hall } from '../game/moves.ts'
import { tint, type Materials } from './materials.ts'
import { batch, box, cylinder, grid, group, hoop, link, loft, mesh, plate, tau, type Clock } from './model.ts'

const sides = [-1, 1], quarter = tau / 4
const { sin, cos, hypot } = Math

// The same pierced sun appears on the graves, shrine hoods and funeral cloth.
function sun(p: Group, metal: Material, r: number) {
  hoop(p, metal, [0, 0, 0], r, r * .106, 12)
  for (let i = 0; i < 8; i++) {
    const a = i * tau / 8, end = r * (i % 2 ? 1.31 : 1.68)
    link(p, metal, [r * .77 * sin(a), r * .77 * cos(a), 0],
      [end * sin(a), end * cos(a), 0], r * .18, .002, 5)
  }
}

// Start each casting with a hard-edged profile, including the changes of plane
// along the cheeks and jaw. The usual loft normals smooth over these creases.
function carve(p: Group, stone: Material, rows: number[][], facets = 8) {
  const o = loft(p, stone, rows, facets)
  o.geometry = o.geometry.toNonIndexed()
  o.geometry.computeVertexNormals()
}

function skull(p: Group, m: Materials) {
  carve(p, m.cut, [[-.16,.09,.08,.066],[-.07,.17,.13,.038],[.07,.186,.165],
    [.17,.133,.12],[.206,0,0]])
  for (const s of sides) {
    const eye = group(p, s*.081, .01, .132, [0,s*.44,s*.18])
    cylinder(eye, m.black, [0,0,0], .068, .051, .042, 6, quarter).scale.x = 1.14
    link(p, m.cut, [s*.025,.055,.17], [s*.15,.095,.076], .028,.041,5)
    for (const x of [.022,.064]) box(p, m.cut, [s*x,-.149,.14], [.037,.07,.059])
  }
  plate(p, m.black, [-.034,-.103,0,-.025,.034,-.103], .026, 0).position.z = .166
}

function shrine(p: Group, m: Materials) {
  const { cut, stone, ash, bronze } = m
  box(p, stone, [0,.49,0], [.88,.98,.64])
  for (const y of [.1,.28,.92,1.04]) {
    const w = y === .28 || y === .92 ? .96 : 1.09
    box(p, cut, [0,y,0], [w,y === .1 ? .2 : .107,w-.27], .017)
  }
  // Broken seam across the dado, continuing through the lower moulding.
  plate(p, ash, [-.32,.88,-.12,.65,-.17,.56,.14,.31,-.13,.57,-.08,.66], .012, 0).position.z = .322
  plate(p, stone, [-.47,1.08,.47,1.08,.47,1.92,.3,2.18,0,2.48,-.3,2.18,-.47,1.92], .44, .018).position.z = -.105
  plate(p, m.black, [-.35,1.09,.35,1.09,.35,1.86,.24,2.07,0,2.29,-.24,2.07,-.35,1.86], .022, 0).position.z = .128
  for (const s of sides) {
    const x = s*.423
    cylinder(p, cut, [x,1.49,.226], .103,.074,.82,7)
    cylinder(p, cut, [x,1.91,.226], .09,.156,.137,7)
    cylinder(p, cut, [x,2.16,.226], .107,.006,.39,6)
    link(p, cut, [s*.5,1.92,.17], [s*.31,2.22,.17], .097,.082,6)
    link(p, cut, [s*.31,2.22,.17], [0,2.51,.17], .082,.089,6)
    link(p, bronze, [s*.25,1.21,.25], [0,1.52,.25], .029,.024,5)
  }
  cylinder(p, bronze, [0,2.57,.17], .08,.003,.34,6)
  sun(group(p,0,1.76,.18), bronze,.235)
  skull(group(p,0,1.58,.296,0,1.27), m)
  cylinder(p, cut, [0,1.217,.22], .113,.171,.25,8)
}

function rubble(p: Group, m: Materials, seed: number) {
  const rnd = randomSource(seed)
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4, r = Math.sqrt(i/15), w = (.46-.32*r)*(.7+rnd()*.6)
    const piece = group(p, r*.83*sin(a), w*.21, r*.43*cos(a), [rnd()*.36,a,rnd()*.61])
    // Sheared blocks with a corner missing, scattered out to fine spalls.
    plate(piece, i%3 ? m.cut : m.ash, [-w,-w*.42,w*.8,-w*.42,w,w*.22,
      w*(rnd()-.2),w*.73,-w,w*.46], w*.93, 0)
  }
}

function gargoyle(p: Group, m: Materials) {
  const { cut, stone, ash, black } = m
  box(p, stone, [0,.96,0], [.85,1.92,.86])
  for (const y of [.14,.42,1.46,1.85]) box(p, cut, [0,y,0], [1.08,.19,1.1], .031)
  cylinder(p, cut, [0,2.12,0], .55,.48,.4,8)
  cylinder(p, stone, [0,3.03,0], .47,.032,1.52,8)
  for (const y of [2.33,2.77,3.21]) {
    const r = .55-(y-2.33)*.295
    cylinder(p, cut, [0,y,0], r,r-.025,.105,8)
  }
  cylinder(p, m.bronze, [0,3.84,0], .072,.005,.39,6)
  // A rain spout between the jaws of a crouched, long-eared stone hound.
  const head = group(p,0,1.8,.75)
  carve(head, cut, [[-.99,.21,.12,-.43],[-.55,.31,.25,-.29],[-.24,.38,.46,-.09],
    [.2,.33,.42,-.04],[.39,.21,.28,-.06],[.45,0,0]])
  for (const s of sides) {
    const wing = group(head,s*.32,0,-.24,[0,-s*.42,0])
    plate(group(wing,0,0,0,quarter), ash, [-.47,-.36,-.35,.4,.69,1.16,.53,.48,
      .78,.33,.47,.27,.44,-.07,.14,.03,-.13,-.21], .116,.014)
    link(wing,cut,[0,-.32,.45],[0,.4,.35],.115,.089,6)
    link(wing,cut,[0,.4,.35],[0,1.16,-.69],.085,.008,6)
    link(head,cut,[s*.19,.21,0],[s*.37,.69,-.21],.137,.007,6)
    link(head,cut,[s*.08,.14,.39],[s*.358,.29,.12],.076,.119,6)
    link(head,black,[s*.119,.093,.36],[s*.285,.16,.24],.046,.059,5)
    cylinder(head,cut,[s*.135,-.163,.609],.005,.05,.19,5)
  }
  box(head,cut,[0,.005,.44],[.412,.179,.537],.051)
  box(head,black,[0,-.177,.353],[.291,.195,.256])
  box(head,ash,[0,-.314,.43],[.33,.104,.512],.034,.12)
  box(head,ash,[0,.069,.689],[.292,.126,.104],.021)
  hoop(head,m.bronze,[0,-.33,.68],.149,.027,9)
}

// Oblong forged links. The local Y axis follows the chain tangent, and each
// successive eye turns through 90 degrees so the gaps read in silhouette.
const eye = new TorusGeometry(1,.206,3,6)
function chain(p: Group, iron: Material, length: number, sag = 0) {
  const count = Math.ceil(length / (sag ? .274 : .184)), step = length/count
  for (let i = 0; i < count; i++) {
    const u = (i+.5)/count, slope = 4*sag*(2*u-1)/length
    const o = mesh(p,eye,iron,sag ? [length*u,4*sag*u*(u-1),0] : [0,-length*u,0])
    o.rotation.set(0,(i%2)*quarter+.34,sag ? Math.atan(slope)-quarter : 0,'ZYX')
    o.scale.set(step*.39,step*.68*hypot(1,slope),step*.46)
  }
}

function ironwork(root: Group, m: Materials, clock: Clock) {
  const rust = tint(m.iron,0xae7961,{roughness:.64,metalness:.41})
  const glow = [m.heart.clone(),m.candle.clone()]
  glow[0].userData.dynamicMat = glow[1].userData.dynamicMat = true
  type Pend = { pos: Vector3; scale: number; idx: number; phase: number }
  type Batch = { host: Group; meshes: InstancedMesh[]; items: Pend[] }
  const batches = new Map<string, { model: Group; host: Group; items: Pend[]; castShadow: boolean }>()
  let built: Batch[] = [], globalIdx = 0
  const tmpQ = new Quaternion(), tmpE = new Euler(), tmpS = new Vector3(), tmpM = new Matrix4()
  // Instanced moving assemblies share buffers and draw in 1–2 calls per zone instead of 19 separate draws.
  function hang(anchor: Group, model: Group, scale = 1, zone = '', castShadow = true) {
    anchor.updateWorldMatrix(true, false)
    const pos = root.worldToLocal(anchor.getWorldPosition(new Vector3()))
    const key = model.uuid + ':' + zone
    let entry = batches.get(key)
    if (!entry) {
      const host = group(root)
      if (zone) host.userData.zone = zone
      entry = { model, host, items: [], castShadow }
      batches.set(key, entry)
    }
    entry.items.push({ pos, scale, idx: entry.items.length, phase: globalIdx++ })
  }
  function build() {
    built = []
    for (const { model, host, items, castShadow } of batches.values()) {
      const meshes: InstancedMesh[] = []
      for (const ch of model.children) {
        if (!(ch instanceof Mesh)) continue
        const im = new InstancedMesh(ch.geometry, ch.material, items.length)
        im.castShadow = castShadow && ch.castShadow
        im.receiveShadow = ch.receiveShadow
        im.frustumCulled = false
        im.instanceMatrix.setUsage(DynamicDrawUsage)
        host.add(im)
        meshes.push(im)
      }
      built.push({ host, meshes, items })
    }
  }
  function update(t: number) {
    for (const b of built) {
      if (!b.host.visible) continue
      for (let i = 0; i < b.items.length; i++) {
        const it = b.items[i], p = it.phase
        const a = t*(1.21+.08*(p%4))+p*2.37
        tmpE.set(.036*sin(a),p*1.44+.061*cos(.59*a),.048*cos(a)+.012*sin(2.3*a))
        tmpQ.setFromEuler(tmpE); tmpS.setScalar(it.scale)
        tmpM.compose(it.pos, tmpQ, tmpS)
        for (const im of b.meshes) im.setMatrixAt(i, tmpM)
      }
      for (const im of b.meshes) im.instanceMatrix.needsUpdate = true
    }
    for (let i=0; i<glow.length; i++) {
      const a = t+i*5
      glow[i].color.copy(i ? m.candle.color : m.heart.color)
        .multiplyScalar(.88+.18*sin(13*a)+.127*sin(23*a)+.082*sin(37*a))
    }
  }
  return { rust, glow, hang, finish() { build(); update(clock.value); return update } }
}

function candelabrum(p: Group, m: Materials, glow: Material[]) {
  const { iron, bronze } = m
  cylinder(p,iron,[0,.099,0],.284,.117,.198,8)
  cylinder(p,iron,[0,.89,0],.073,.043,1.47,7)
  for (const y of [.17,.42,1.05,1.45]) cylinder(p,bronze,[0,y,0],.102,.087,.085,8)
  for (const i of [-2,-1,0,1,2]) {
    const x = i*.259, y = 1.77-.14*Math.abs(i), h = .119+.09*(1+sin(7*i+1))
    if (i) {
      link(p,iron,[0,.88,0],[x,y-.24,0],.034,.026,6)
      link(p,iron,[x,y-.24,0],[x,y,0],.031,.043,6)
    } else cylinder(p,iron,[0,1.68,0],.055,.03,.23,6)
    cylinder(p,bronze,[x,y,0],.035,.108,.089,8)
    cylinder(p,m.cut,[x,y+.043+h/2,0],.061,.055,h,7)
    cylinder(p,m.cut,[x+.04,y+h-.013,.038],.011,.026,.126,5)
    const flame = group(p,x,y+h+.04,0,[0,0,.17*sin(i+1)])
    cylinder(flame,glow[0],[0,.032,0],.028,.044,.064,6)
    cylinder(flame,glow[1],[0,.115,0],.042,.001,.114,6)
  }
}

function grave(p: Group, m: Materials, rust: Material, lean: number) {
  box(p,m.stone,[0,-.024,0],[.72,.86,.49],.041)
  box(p,m.cut,[0,.434,0],[.81,.111,.562],.018)
  const cross = group(p,0,.45,0,[0,0,lean])
  // Fishtail ends and a split spearhead at the crown.
  plate(cross,rust,[-.108,0,.108,0,.06,1.046,.423,1.046,.598,.969,.551,1.114,
    .598,1.258,.423,1.183,.06,1.183,.06,1.54,.144,1.489,0,1.88,-.144,1.489,
    -.06,1.54,-.06,1.183,-.423,1.183,-.598,1.258,-.551,1.114,-.598,.969,
    -.423,1.046,-.06,1.046],.092,.008)
  sun(group(cross,0,1.11,0),m.bronze,.274)
  cylinder(cross,m.brass,[0,1.11,.054],.104,.073,.071,8,quarter)
  box(cross,m.bronze,[0,.377,.039],[.346,.221,.038]).rotation.z = -.074
  for (const s of sides) link(cross,rust,[0,.62,0],[s*.407,1.108,0],.022,.033,5)
}

function gibbet(p: Group, m: Materials, rust: Material, bend: number) {
  cylinder(p,m.stone,[0,.036,0],.443,.295,.89,8)
  cylinder(p,rust,[0,.62,0],.214,.137,.39,8)
  link(p,rust,[0,.75,0],[bend,2.65,0],.126,.092,7)
  link(p,rust,[bend,2.65,0],[0,4.49,0],.1,.067,7)
  link(p,rust,[-.4,4.12,0],[1.64,4.32,0],.092,.075,7)
  link(p,rust,[bend,2.65,0],[.96,4.23,0],.068,.042,6)
  for (const [x,y] of [[0,.83],[bend,2.65],[.028,4.15]]) cylinder(p,m.bronze,[x,y,0],.154,.154,.104,8)
  cylinder(p,rust,[0,4.68,0],.128,.002,.53,6)
  sun(group(p,.387,3.862,0),m.bronze,.27)
  hoop(p,rust,[1.395,4.234,0],.114,.034,8)
  return group(p,1.395,4.2)
}

function cage(rust: Material, ember?: Material) {
  const p = new Group()
  chain(p,rust,.81)
  const body = group(p,0,-.81)
  cylinder(body,rust,[0,-.141,0],.411,.082,.282,8)
  cylinder(body,rust,[0,-1.35,0],.103,.321,.237,8)
  cylinder(body,rust,[0,-1.55,0],.002,.108,.223,6)
  for (const [y,r] of [[-.291,.4],[-.62,.431],[-1.194,.322]]) hoop(body,rust,[0,y,0],r,.039,8,quarter)
  for (let i=0; i<8; i++) {
    const rib = group(body,0,0,0,i*tau/8)
    link(rib,rust,[0,-.23,.363],[0,-.62,.431],.031,.024,5)
    link(rib,rust,[0,-.62,.431],[0,-1.252,.303],.024,.032,5)
    if (!(i%2)) cylinder(rib,rust,[0,-1.305,.318],.001,.049,.264,5)
  }
  if (ember) cylinder(body,ember,[0,-.764,0],.19,.242,.939,7)
  else {
    box(body,rust,[0,-.754,.427],[.187,.242,.054],.018)
    hoop(body,rust,[0,-.971,.406],.104,.027,8)
  }
  return batch(p)
}

function censer(iron: Material, glow: Material) {
  const p = new Group()
  chain(p,iron,6.15)
  const bowl = group(p,0,-7.5)
  cylinder(bowl,iron,[0,-.19,0],.17,.545,.38,10)
  cylinder(bowl,glow,[0,.126,0],.465,.394,.261,10)
  cylinder(bowl,iron,[0,.464,0],.5,.066,.434,10)
  for (const y of [0,.26]) hoop(bowl,iron,[0,y,0],.512,.049,10,quarter)
  for (let i=0; i<10; i++) {
    const fin = group(bowl,0,0,0,i*tau/10)
    cylinder(fin,iron,[0,.168,.491],.067,.025,.45,5)
    if (!(i%2)) link(fin,iron,[0,1.356,0],[0,0,.525],.024,.03,5)
  }
  cylinder(bowl,iron,[0,-.583,0],.001,.162,.473,7)
  hoop(bowl,iron,[0,1.352,0],.138,.036,8)
  return batch(p)
}

function banner(p: Group, cloth: Material, m: Materials, seed: number) {
  const rnd = randomSource(seed)
  const fray = Array.from({length:33}, (_,i)=>rnd()*.51+(i%7===2 ? 1.03 : 0))
  link(p,m.iron,[-1.76,0,0],[1.76,0,0],.068,.068,8)
  for (const s of sides) {
    link(p,m.bronze,[1.5*s,0,0],[1.5*s,0,-.63],.083,.083,7)
    link(p,m.brass,[1.64*s,0,0],[2.02*s,0,0],.129,.004,6)
  }
  // Cut the hem across the folds. The orphreys follow the same surface.
  function strip(start: number, end: number, material: Material, offset: number) {
    mesh(p,grid(end-start,10,(u,v,q)=>{
      const i = start+Math.round(u*(end-start)), x = (i-16)/16
      const y = (1-v)*(-6.6+1.19*Math.abs(x)+fray[i]*(1-v)**4)
      q.set(x*1.39,y,.123*sin(x*12+seed+y*.26)+.062*sin(x*22)+offset+.027*(-y))
    }),material)
  }
  strip(0,32,cloth,0)
  for (const i of [1,30]) strip(i,i+1,m.bronze,.011)
  for (let i=-3; i<=3; i++) hoop(p,m.bronze,[i*.414,0,0],.143,.024,8).rotation.y = quarter
  const seal = group(p,0,-2.11,.29)
  sun(seal,m.bronze,.523)
  plate(seal,m.brass,[-.076,.33,0,.62,.076,.33,.046,-.77,.14,-1.59,0,-2.23,
    -.14,-1.59,-.046,-.77],.031,0)
  link(seal,m.brass,[0,0,-.47],[0,0,.04],.082,.093,7)
}

export function parishRetroProps(root: Group, m: Materials, clock: Clock): (t: number) => void {
  const rig = ironwork(root,m,clock), { rust, glow } = rig
  const street = group(root), churchExt = group(root), churchNave = group(root), vault = group(root)
  street.userData.zone = street.userData.staticZone = 'street'
  churchExt.userData.zone = churchExt.userData.staticZone = 'basilicaExt'
  churchNave.userData.zone = churchNave.userData.staticZone = 'basilicaNave'
  vault.userData.zone = vault.userData.staticZone = 'cistern'
  const pen = cage(rust), lamp = cage(rust,glow[0])
  // Local X runs along the fence. The eastern street fence starts beyond
  // the quay, so there are no posts on that side south of the junction.
  for (const [x,z,yaw,bend] of [[-11.56,20,quarter,.19],[-11.56,32,quarter,-.22],
    [11.97,28,-quarter,-.17],[11.97,36,-quarter,.23],[18,25.49,Math.PI,-.2],
    [28,25.49,Math.PI,.22],[31.54,14,-quarter,.18]]) {
    rig.hang(gibbet(group(street,x,-3,z,yaw),m,rust,bend),pen,1,'street',true)
  }
  for (const [x,z,yaw] of [[-11.49,23,quarter],[-11.49,28,quarter],[-11.49,37,quarter],
    [11.91,25.99,-quarter],[11.91,32,-quarter],[23,25.41,Math.PI],[31.46,21,-quarter]]) {
    const row = group(street,x,-3,z,yaw)
    for (const i of [-1,0,1]) {
      grave(group(row,i*1.09,0,i*.094,.18*sin(z+i),i ? .64+.17*cos(z+i) : 1.14),
        m,rust,.172*sin(x+3*i+z))
    }
  }
  batch(street)

  for (const s of sides) {
    // The stone cheeks alongside the descending stair stay level at y=0.
    for (const z of [6,11.65]) gargoyle(group(churchExt,s*5.8,0,z,-s*.37),m)
    // Raise the portal pair above the existing porch braziers.
    const pier = group(churchExt,s*5.15,0,.65)
    box(pier,m.stone,[0,.85,0],[1,1.7,1.19])
    for (const h of [.21,1.45,1.66]) box(pier,m.cut,[0,h,0],[1.14,.136,1.27],.022)
    gargoyle(group(pier,0,1.72,0,-s*.31,.83),m)
    const inward = -s*quarter
    for (const z of [-13,-19,-25]) shrine(group(churchNave,s*(z===-19 ? 12.28 : 11.81),0,z,inward),m)
    for (const z of [-14.62,-20.62,-26.62]) candelabrum(group(churchNave,s*10.94,0,z,inward),m,glow)
    for (const z of [-13,-19,-25]) rubble(group(churchNave,s*(z===-19 ? 11.55 : 11.03),0,z,inward,[.79,.83,.56]),m,309+z+s)
  }
  // The cloister has only 45 cm between the walk limit and railing.
  // Set the shrines on stone outriggers and the candle feet inside the rail.
  for (const z of [-8,-20,-35]) {
    box(churchExt,m.stone,[-24.87,-.34,z],[.97,.68,1.35])
    shrine(group(churchExt,-24.96,0,z,quarter),m)
    candelabrum(group(churchExt,-24.217,0,z-1.37,quarter,[.93,1,.63]),m,glow)
    rubble(group(churchExt,-24.225,0,z+1.42,quarter,[.87,.78,.293]),m,401+z)
  }
  batch(churchExt)
  batch(churchNave)

  // Cantilevers keyed into the existing vault capitals keep the anchor
  // chains over water beside the intake, bridge and foundry catwalks.
  // Off-centre hang points clear the three parallel pipes below each beam.
  for (const [x,z,end,...hooks] of [[16.1,-15.9,22.17,.81],[34.35,-15.9,28.11,.5],
    [34.35,-15.9,39.63,.89],[34.35,-31.17,42.96,.72],[16.1,-51.94,34.35,.24,.76]]) {
    const span = Math.abs(end-x), beam = group(vault,x,-1.73,z,x>end ? Math.PI : 0)
    if (span < 10) {
      box(beam,rust,[span/2,0,0],[span+.18,.182,.303])
      for (const s of sides) link(beam,rust,[.78,-1.31,s*.22],[span*.65,0,s*.143],.099,.062,7)
      cylinder(beam,rust,[span,-.06,0],.13,.14,.31,8)
    }
    const sag = span > 10 ? .99 : .642
    chain(beam,rust,span,sag)
    for (const u of hooks) {
      rig.hang(group(beam,span*u,4*sag*u*(u-1)),lamp,.65,'cistern',false)
    }
  }
  vault.traverse(n => { if ('castShadow' in n) (n as Mesh).castShadow = false })
  batch(vault)
  return rig.finish()
}

// Mount in chapel world units, alongside makeChapel's scaled hall group.
export function chapelRetroProps(root: Group, m: Materials, clock: Clock): (t: number) => void {
  const rig = ironwork(root,m,clock), fixed = group(root)
  fixed.userData.staticZone = 'chapel'
  const cloth = tint(m.coat,0x551528,{side:2}), thurible = censer(rig.rust,rig.glow[0])
  const aisle = 6.08*hall.width, bay = 5*hall.length
  for (const s of sides) {
    const inward = -s*quarter
    shrine(group(fixed,s*11.79,0,0,inward,1.49),m)
    for (const z of [-bay,0,bay]) {
      for (const d of sides) {
        candelabrum(group(fixed,s*11.34,0,z+d*1.54,inward,1.16),m,rig.glow)
        rubble(group(fixed,s*12.69,0,z+d*1.26,inward),m,197+Math.round(z*7)+s+3*d)
      }
    }
    for (const i of [-1.5,-.5,.5,1.5]) {
      const hook = group(fixed,s*(aisle+.19),7.99*hall.height,i*bay)
      cylinder(hook,rig.rust,[0,0,0],.099,.25,.26,8)
      rig.hang(hook,thurible)
    }
    for (const d of sides) {
      const facing = d>0 ? Math.PI : 0
      banner(group(fixed,s*8.48,12.83,d*17.13,facing),cloth,m,58+s+4*d)
      shrine(group(fixed,s*8.48,0,d*16.21,facing,1.56),m)
      rubble(group(fixed,s*8.48,0,d*15.13,0,1.23),m,201+s+3*d)
    }
  }
  batch(fixed)
  return rig.finish()
}
