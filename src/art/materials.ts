import {
  Color, DoubleSide, MeshBasicMaterial, MeshStandardMaterial, RepeatWrapping,
  SRGBColorSpace, TextureLoader, Vector2, type Texture,
} from 'three'

const files = import.meta.glob<string>('../assets/*.webp', {
  eager: true, query: '?url', import: 'default',
})

export async function loadMaps() {
  const loader = new TextureLoader()
  const maps = new Map<string, Texture>()
  await Promise.all(Object.entries(files).map(async ([file, url]) => {
    const name = file.split('/').pop()!.slice(0, -5)
    if (name === 'equipment') return
    const image = await loader.loadAsync(url)
    image.name = name
    if (!name.endsWith('-n') && !name.endsWith('-height')) image.colorSpace = SRGBColorSpace
    image.anisotropy = 4
    if (!['print', 'angel', 'sky'].includes(name)) image.wrapS = image.wrapT = RepeatWrapping
    maps.set(name, image)
  }))
  return (name: string) => {
    const map = maps.get(name)
    if (!map) throw new Error('Unknown texture ' + name)
    return map
  }
}

export type Maps = Awaited<ReturnType<typeof loadMaps>>

export function glow(color: number, brightness: number) {
  return new MeshBasicMaterial({ color: new Color(color).multiplyScalar(brightness), side: DoubleSide })
}

export function solid(color: number, roughness = 0.55, metalness = 0.02) {
  return new MeshStandardMaterial({ color, roughness, metalness })
}

export function materials(map: Maps) {
  function textured(name: string, color: number, roughness: number, metalness: number, relief = 1) {
    const mat = solid(color, roughness, metalness)
    mat.map = map(name)
    mat.normalMap = map(name + '-n')
    mat.normalScale.setScalar(relief)
    return mat
  }
  function leather(color: number, roughness: number, relief = 0.4) {
    return new MeshStandardMaterial({
      color, roughness, metalness: 0.13, normalMap: map('grain-n'),
      normalScale: new Vector2(relief, relief), roughnessMap: map('iron'),
    })
  }
  const stone = textured('ashlar', 0xc0bdb7, 0.85, 0, 1.15)
  const cut = textured('iron', 0xbbb4aa, 0.79, 0.04, 1.9)
  cut.normalMap = map('basalt-n')
  const rock = textured('basalt', 0xe6edf7, 0.62, 0.21, 0.6)
  const wood = textured('iron', 0x905037, 0.68, 0.04)
  const iron = textured('iron', 0xa5a9b4, 0.39, 0.68)
  const steel = textured('iron', 0xe7efff, 0.34, 0.64)
  const bronze = solid(0x997047, 0.41, 0.72)
  bronze.normalMap = map('iron-n')
  const brass = solid(0xd9a856, 0.33, 0.67)
  brass.normalMap = map('iron-n')
  const black = solid(0x151619, 0.48, 0.23)
  const rubber = leather(0x191716, 1.35)
  const coat = leather(0x282829, 1.2, 0.6)
  coat.side = DoubleSide
  const trim = leather(0x443e36, 1.18)
  const hide = leather(0x462e23, 1.24)
  const canvas = leather(0x33302c, 1.81, 0.84)
  const helm = leather(0x232423, 0.87, 0.22)
  const stripe = leather(0xbf9e3c, 1.36)
  const tape = leather(0xbeb8a2, 1.32)
  const glass = solid(0x513314, 0.2, 0.68)
  const armor = textured('basalt', 0xe6e6ef, 0.35, 0.52, 0.43)
  const horn = textured('iron', 0x8d8082, 0.48, 0.28, 1.7)
  const ash = textured('iron', 0x6e696d, 0.58, 0.08)
  ash.normalMap = map('basalt-n')
  ash.normalScale.setScalar(0.48)
  const hot = glow(0xff4508, 2.85)
  const heart = glow(0xff8e27, 5)
  const eye = glow(0xffcc65, 13)
  const aqua = glow(0x62d8ff, 6)
  const candle = glow(0xffbb5f, 7)
  return {
    stone, cut, rock, wood, iron, steel, bronze, brass, black, rubber, coat, trim, hide,
    canvas, helm, stripe, tape, glass, armor, horn, ash, hot, heart, eye, aqua, candle, map,
  }
}

export type Materials = ReturnType<typeof materials>
