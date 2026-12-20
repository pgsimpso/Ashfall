import {
  CanvasTexture, Float32BufferAttribute, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PlaneGeometry, RepeatWrapping, SRGBColorSpace, type Group, type Texture,
} from 'three'
import { randomSource, ramp } from '../game/math.ts'
import { stormGLSL, type storm } from '../view/storm.ts'
import { mesh, tau, type XYZ } from './model.ts'

function texture(size: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  draw(canvas.getContext('2d')!)
  const map = new CanvasTexture(canvas)
  map.anisotropy = 4
  map.wrapS = map.wrapT = RepeatWrapping
  return map
}

// Print the unit numbers, warning tape and door insignia in one pass.
const decals = {
  badge: [0, 0, 500, 500], number: [512, 0, 500, 500],
  chevrons: [0, 530, 1024, 102], license: [0, 666, 220, 94],
}

function livery(ctx: CanvasRenderingContext2D) {
  const gold = '#ffd885', ink = '#271209', red = '#9e170a'
  ctx.textAlign = 'center'
  ctx.lineJoin = 'round'
  ctx.save()
  ctx.translate(250, 250)
  // Four engraved lobes around a Texas star.
  for (let i = 0; i < 4; i++) {
    ctx.beginPath()
    ctx.moveTo(-77, -82)
    ctx.lineTo(-117, -201)
    ctx.quadraticCurveTo(0, -265, 117, -201)
    ctx.lineTo(77, -82)
    ctx.fillStyle = red
    ctx.fill()
    ctx.lineWidth = 12
    ctx.strokeStyle = gold
    ctx.stroke()
    ctx.fillStyle = gold
    for (const x of [-52, 0, 52]) {
      ctx.beginPath()
      ctx.ellipse(x, -181, 8, 14, 0, 0, tau)
      ctx.fill()
    }
    ctx.rotate(Math.PI / 2)
  }
  ctx.fillStyle = '#142336'
  ctx.beginPath()
  ctx.arc(0, 0, 137, 0, tau)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = gold
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 47 : 118
    ctx.lineTo(r * Math.sin(i * tau / 10), -r * Math.cos(i * tau / 10))
  }
  ctx.fill()
  ctx.restore()
  ctx.font = 'bold 515px "Times New Roman", serif'
  ctx.fillStyle = ctx.strokeStyle = ink
  ctx.lineWidth = 25
  ctx.fillText('7', 773, 436)
  ctx.strokeText('7', 762, 418)
  ctx.fillStyle = gold
  ctx.fillText('7', 762, 418)
  ctx.fillStyle = '#cd160b'
  ctx.fillRect(0, 526, 1024, 110)
  ctx.strokeStyle = '#ffdb61'
  ctx.lineWidth = 40
  for (let i = 0; i < 6; i++) {
    ctx.beginPath()
    ctx.moveTo(512 - i * 114 - 110, 636)
    ctx.lineTo(512 - i * 114, 526)
    ctx.moveTo(512 + i * 114 + 110, 636)
    ctx.lineTo(512 + i * 114, 526)
    ctx.stroke()
  }
  ctx.fillStyle = '#eee7d9'
  ctx.fillRect(0, 666, 220, 94)
  ctx.fillStyle = ink
  ctx.font = 'bold 58px Arial'
  ctx.fillText('071938', 110, 734, 192)
}

export function decal(root: Group, paint: PumperPaint, key: keyof typeof decals,
  at: XYZ, width: number, side = 0) {
  const [x, y, w, h] = decals[key]
  const geo = new PlaneGeometry(width, width * h / w)
  const uv = geo.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (x + uv.getX(i) * w) / 1024, 1 - (y + (1 - uv.getY(i)) * h) / 1024)
  }
  mesh(root, geo, paint.print, at).rotation.y = side * Math.PI / 2
}

function grime(ctx: CanvasRenderingContext2D, iron: Texture | null) {
  const rand = randomSource(731)
  ctx.fillStyle = '#f4f2ee'
  ctx.fillRect(0, 0, 512, 512)
  ctx.globalAlpha = .31
  if (iron?.image) ctx.drawImage(iron.image as HTMLImageElement, 0, 0, 512, 512)
  ctx.fillStyle = '#271a13'
  for (let i = 0; i < 11000; i++) {
    const x = rand() * 512, y = rand() * 512
    const w = .35 + 1.23 * rand() ** 2
    ctx.globalAlpha = .09 + .56 * rand() ** 4
    ctx.beginPath()
    ctx.ellipse(x, y, w, 1.44 * w, 0, 0, tau)
    ctx.fill()
    if (i < 1700) {
      ctx.globalAlpha *= .32
      const h = 11 + 110 * rand() ** 3
      ctx.beginPath()
      ctx.moveTo(x - w, y)
      ctx.lineTo(x + w, y)
      ctx.lineTo(x + 1.8 * rand(), y - h)
      ctx.fill()
    }
  }
}

// Repeats twelve times around the wheel. The crown carries diagonal sipes,
// with a narrow band of moulded marks and raised beads on the outer flank.
function tread(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = '#9e9e9e'
  ctx.fillRect(0, 0, 256, 256)
  ctx.fillStyle = '#c5c5c5'
  for (const y of [14, 24, 64, 79]) ctx.fillRect(0, y, 256, 2)
  for (let x = 0; x < 256; x += 8) ctx.fillRect(x, 69, 3, 8)
  for (let x = 0; x < 256; x += 32) {
    ctx.fillStyle = '#545454'
    ctx.fillRect(x, 91, 5, 24)
    ctx.fillStyle = '#939393'
    ctx.fillRect(x + 4, 35, 19, 20)
    ctx.beginPath()
    ctx.moveTo(x, 96)
    ctx.lineTo(x + 11, 132)
    ctx.lineTo(x - 3, 172)
    ctx.lineTo(x + 13, 204)
    ctx.lineWidth = 4
    ctx.strokeStyle = '#202020'
    ctx.stroke()
  }
}

// Unlit parts of the rig still catch the moving city and clouds. The large
// glass and chrome surfaces use the same sky probe as the floodwater.
function reflectSky(m: MeshStandardMaterial, sky: ReturnType<typeof storm>, strength: number) {
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, sky, { reflectionGain: { value: strength } })
    shader.fragmentShader = stormGLSL + '\nuniform float reflectionGain;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>', `
        vec3 eye = normalize(vViewPosition);
        vec3 ray = inverseTransformDirection(reflect(-eye, normal), viewMatrix);
        float facing = saturate(dot(eye, normal));
        float exposure = smoothstep(-.29, .16, ray.y);
        vec3 skyLight = skyRadiance(ray, cameraPosition.y, 1.45);
        outgoingLight *= vec3(.79,.69,.59);
        outgoingLight += skyLight * reflectionGain * exposure * (1. - .53 * facing);
        #include <opaque_fragment>
      `)
  }
}

export type PumperPaint = ReturnType<typeof paint>
export function paint(iron: Texture | null, sky?: ReturnType<typeof storm>) {
  const solid = (color: number, roughness: number, metalness: number) =>
    new MeshStandardMaterial({ color, roughness, metalness })
  const reflector = texture(128, ctx => {
    const bulb = ctx.createRadialGradient(64, 64, 8, 64, 64, 85)
    bulb.addColorStop(0, '#ffffff')
    bulb.addColorStop(.52, '#ad9f95')
    bulb.addColorStop(1, '#121212')
    ctx.fillStyle = bulb
    ctx.fillRect(0, 0, 128, 128)
    ctx.fillStyle = '#12121266'
    for (let i = 0; i < 128; i += 6) ctx.fillRect(i, 0, 2, 128)
    for (let i = 0; i < 128; i += 13) ctx.fillRect(0, i, 128, 1)
  })
  const lens = (color: number, intensity: number) => {
    const m = solid(color, .2, .22)
    m.map = m.emissiveMap = reflector
    m.emissive.copy(m.color).multiplyScalar(intensity)
    return m
  }
  const print = solid(0xffffff, .34, .17)
  print.map = texture(1024, livery)
  if (print.map) print.map.colorSpace = SRGBColorSpace
  print.alphaTest = .35
  const soot = texture(512, ctx => grime(ctx, iron))
  const body = (color: number, roughness: number, metalness: number) => {
    const m = solid(color, roughness, metalness)
    m.map = m.bumpMap = soot
    m.bumpScale = .008
    m.vertexColors = true
    return m
  }
  const plate = body(0xafb3b5, .39, .68)
  plate.bumpMap = texture(64, ctx => {
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      ctx.beginPath()
      ctx.ellipse(16 + i * 32, 16 + j * 32, 16, 4, i === j ? .785 : -.785, 0, tau)
      ctx.fillStyle = 'white'
      ctx.fill()
    }
  })
  plate.bumpMap?.repeat.setScalar(26)
  plate.bumpScale = .012
  const glass = body(0x253237, .16, .55)
  glass.map = null
  glass.transparent = true
  glass.opacity = .82
  glass.bumpScale = .034
  glass.depthWrite = false
  const chrome = body(0xd9caba, .24, .81)
  const tire = solid(0x313132, .64, .02)
  tire.map = tire.bumpMap = texture(256, tread)
  tire.map?.repeat.set(12, 1)
  tire.bumpScale = .015
  if (sky) {
    reflectSky(glass, sky, .49)
    reflectSky(chrome, sky, .8)
  }
  return {
    red: body(0xb52814, .26, .19), white: body(0xd4c5ac, .28, .16),
    gold: solid(0xeab764, .31, .52), chrome,
    steel: body(0x999081, .36, .69), rubber: solid(0x202123, .74, .005),
    black: solid(0x101115, .46, .22), hose: solid(0xb48647, .74, .03),
    lensRed: lens(0xec1002, .58), lensAmber: lens(0xff7508, 1.15),
    lensClear: lens(0xffe5b9, 2.5), plate, glass, tire, print,
  }
}

export function undercarriageShade(root: Group, front: number, rear: number) {
  const map = texture(128, ctx => {
    const bitmap = ctx.createImageData(128, 128)
    for (let i = 0; i < 128 * 128; i++) {
      const x = Math.abs((i % 128 + .5) / 128 - .5) * 4.6
      const z = ((Math.floor(i / 128) + .5) / 128 - .5) * 10
      const body = ramp(1.93, .8, x) * ramp(5, 3.49, Math.abs(z))
      const wheel = Math.hypot(x - 1.067, Math.min(Math.abs(z - front), Math.abs(z - rear)))
      bitmap.data[i * 4 + 3] = 168 * body + 135 * ramp(.55, .12, wheel)
    }
    ctx.putImageData(bitmap, 0, 0)
  })
  if (!map) return
  const shade = new MeshBasicMaterial({ map, transparent: true, depthWrite: false })
  const pad = mesh(root, new PlaneGeometry(4.6, 10), shade, [0, .009, 0])
  pad.rotation.x = -Math.PI / 2
  pad.castShadow = pad.receiveShadow = false
}

// Project dirt in metres after merging. The streaks run across panel joints
// and a splash line dulls the bottom of the paintwork without extra decals.
export function weather(root: Group) {
  for (const part of root.children) {
    if (!(part instanceof Mesh) || !part.material.vertexColors) continue
    const { position, normal, uv } = part.geometry.attributes
    const colors = new Float32BufferAttribute(new Float32Array(position.count * 3), 3)
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
      const horizontal = Math.abs(normal.getY(i)) > .68
      uv.setXY(i, (Math.abs(normal.getX(i)) > .68 ? z : x) / 2.4, (horizontal ? z : y) / 2.4)
      const shade = (.42 + .58 * ramp(.15, 1.27, y)) * (1 + .49 * Math.min(0, normal.getY(i)))
      colors.setXYZ(i, shade, shade, shade)
    }
    part.geometry.setAttribute('color', colors)
  }
}
