import type { Duel } from '../game/duel.ts'
import { actions, maxFlasks, maxFocus, flaskHealth } from '../game/moves.ts'
import type { Parish } from '../game/parish.ts'

export type ItemCategory = 'arms' | 'attire' | 'relics' | 'remnants'

export interface StatRow {
  label: string
  value: string
  highlight?: boolean
  liveKey?: string
}

export interface LoreItem {
  id: string
  name: string
  subtitle: string
  category: ItemCategory
  slot: string
  atlas: 'eq' | 'rl'
  cell: 0 | 1 | 2 | 3
  weight: string
  usable?: boolean
  clueIndex?: number
  unlocked: (pa?: Parish, d?: Duel) => boolean
  count: (pa?: Parish, d?: Duel) => number
  effect: (pa?: Parish, d?: Duel) => string
  stats: (pa?: Parish, d?: Duel) => StatRow[]
  lore: string[]
}

export const MAX_EQUIP_LOAD = 60

export function equipWeight(pa?: Parish, d?: Duel): string {
  return ITEMS.reduce((sum, it) => sum + (it.unlocked(pa, d) ? parseFloat(it.weight) || 0 : 0), 0).toFixed(1)
}

const pct = (n: number) => `${Math.round(n * 100)}%`
const dmg = (base: number, mult: number) => `${Math.round(base * mult)}`

export const ITEMS: readonly LoreItem[] = [
  {
    id: 'axe',
    name: 'Ember-Forged Halligan Axe',
    subtitle: 'Great Pick-Axe · Standard / Fire',
    category: 'arms',
    slot: 'R. HAND',
    atlas: 'eq',
    cell: 3,
    weight: '8.5',
    unlocked: () => true,
    count: () => 1,
    effect: (_pa, d) =>
      `Light ${dmg(actions.light.damage, d?.axePower ?? 1)} · Heavy ${dmg(actions.heavy.damage, d?.axePower ?? 1)} · Backstab ${dmg(actions.backstab.damage, d?.axePower ?? 1)}`,
    stats: (_pa, d) => {
      const m = d?.axePower ?? 1
      return [
        { label: 'Light / Return', value: `${dmg(actions.light.damage, m)} / ${dmg(actions.return.damage, m)}`, highlight: m > 1 },
        { label: 'Cleave / Heavy', value: `${dmg(actions.cleave.damage, m)} / ${dmg(actions.heavy.damage, m)}`, highlight: m > 1 },
        { label: 'Backstab Crit', value: dmg(actions.backstab.damage, m), highlight: true },
        { label: 'Poise Break', value: `${actions.light.poise} / ${actions.heavy.poise}` },
        { label: 'Stamina Cost', value: `${actions.light.cost} / ${actions.heavy.cost}` },
        { label: 'Reach (m)', value: `${actions.light.reach.toFixed(2)} / ${actions.heavy.reach.toFixed(2)}` },
        { label: 'Scaling Bonus', value: pct(m), highlight: m > 1 },
        { label: 'Weight', value: '8.5' },
      ]
    },
    lore: [
      'Service pick-head axe issued to Houston Arson Squads, its forged bevel warped and annealed in the cellar blaze beneath St. Jude Parish.',
      'The iron remembers heat that no water main could quench. When brought down on an unaware foe from behind, the rear spike finds the seam between iron plate and bone.',
      'Even drowned in storm rain, sluggish slag still crawls along the cutting edge whenever the parish bells draw breath.',
    ],
  },
  {
    id: 'lantern',
    name: 'Ghost-Flame Parish Lantern',
    subtitle: 'Catalyst · Cold Ember Beam',
    category: 'arms',
    slot: 'L. HAND',
    atlas: 'eq',
    cell: 2,
    weight: '3.2',
    unlocked: () => true,
    count: (_pa, d) => Math.floor(d?.hero.focus ?? maxFocus),
    effect: (_pa, d) =>
      `Beam ${dmg(actions.burst.damage, d?.burstPower ?? 1)} · Splash ${dmg(actions.burst.damage * 0.5, d?.burstPower ?? 1)} · Poise 100`,
    stats: (_pa, d) => {
      const m = d?.burstPower ?? 1
      return [
        { label: 'Primary Beam', value: dmg(actions.burst.damage, m), highlight: m > 1 },
        { label: 'Cone Splash', value: dmg(actions.burst.damage * 0.5, m), highlight: m > 1 },
        { label: 'Poise Break', value: `${actions.burst.poise}`, highlight: true },
        { label: 'Beam Reach', value: `${actions.burst.reach.toFixed(1)} m` },
        { label: 'Charges Held', value: `${(d?.hero.focus ?? maxFocus).toFixed(1)} / ${maxFocus.toFixed(1)}`, liveKey: 'fp' },
        { label: 'Recharge / Hit', value: '+0.15 / +0.25' },
        { label: 'Scaling Bonus', value: pct(m), highlight: m > 1 },
        { label: 'Weight', value: '3.2' },
      ]
    },
    lore: [
      'A hexagonal black-iron inspection lamp salvaged from the submerged pumphouse, glazed with cracked cathedral panes and fed by a pale cold flame.',
      'The Bureau never explained why the fire below St. Jude burned blue in standing floodwater. Channeling a burst snaps the beam across lock range, drawing lone beasts from their pack and staggering giants mid-swing.',
      'Only the iron-masked watchmen of the sluice and choir remember how to ward its glare head-on.',
    ],
  },
  {
    id: 'flask',
    name: 'Crimson Tincture Flask',
    subtitle: 'Restorative · Refills at Lanterns',
    category: 'arms',
    slot: 'QUICK',
    atlas: 'eq',
    cell: 1,
    weight: '1.0',
    usable: true,
    unlocked: () => true,
    count: (_pa, d) => d?.hero.flasks ?? maxFlasks,
    effect: (pa, d) => {
      const cap = maxFlasks + (pa ? (pa.file.clues & 1) : 0)
      return `Restores +${flaskHealth} HP · Held ${d?.hero.flasks ?? cap}/${cap}`
    },
    stats: (pa, d) => {
      const cap = maxFlasks + (pa ? (pa.file.clues & 1) : 0)
      return [
        { label: 'Vials Remaining', value: `${d?.hero.flasks ?? cap} / ${cap}`, highlight: (d?.hero.flasks ?? 0) === 0, liveKey: 'fl' },
        { label: 'HP Restored', value: `+${flaskHealth}`, highlight: true },
        { label: 'Drink Window', value: `${actions.heal.contact.toFixed(2)} s` },
        { label: 'Full Recovery', value: `${actions.heal.duration.toFixed(2)} s` },
        { label: 'Interruptible', value: 'On Hit' },
        { label: 'Replenish', value: 'Parish Lantern' },
      ]
    },
    lore: [
      'A squat, wire-caged apothecary bottle stoppered in tarnished brass, filled with bitter scarlet stimulant drawn at the parish check-lanterns.',
      'Taking a draught demands steadiness; a blow landed before the swallow completes shatters the composure and spills the dose.',
      'Resting beside a blue flame restores the vials, though the dead along the spillway stir upright at the very same bell.',
    ],
  },
  {
    id: 'badge',
    name: 'Arson Bureau Maltese Crest',
    subtitle: 'Covenant Insignia · Engine 7',
    category: 'attire',
    slot: 'INSIGNIA',
    atlas: 'eq',
    cell: 0,
    weight: '0.4',
    unlocked: () => true,
    count: () => 1,
    effect: (pa) => `Run Cycle ${pa && pa.file.level > 1 ? 'NG+' + (pa.file.level - 1) : 'NG'} · Evidence ${pa?.clueCount ?? 0}/3`,
    stats: (pa, d) => [
      { label: 'Order', value: 'Houston Arson' },
      { label: 'Campaign Cycle', value: pa && pa.file.level > 1 ? `NG+${pa.file.level - 1}` : 'NG', highlight: true },
      { label: 'Enemy Speed', value: `${(d?.attackSpeed ?? 1).toFixed(2)}x` },
      { label: 'Damage Scale', value: pct(1 + 0.1 * ((d?.level ?? 1) - 1)) },
      { label: 'Evidence Logged', value: `${pa?.clueCount ?? 0} / 3` },
      { label: 'Deaths Recorded', value: `${pa?.file.deaths ?? 0}` },
    ],
    lore: [
      'Hammered bronze Maltese cross pinned to investigators sent into condemned structures after the lines fail.',
      'Engine 7 answered the St. Jude alarm before the storm surge swallowed the avenue. The truck still idles in the flood, its brass fittings slick with ash, its crew nowhere to be found.',
      'No relief company is coming across the bayou. Close the case or join the choir below.',
    ],
  },
  {
    id: 'sallet',
    name: 'Inquisitor Sallet & Turnout Rig',
    subtitle: 'Weathered Attire · Iron / Charred Hide',
    category: 'attire',
    slot: 'ARMOR',
    atlas: 'rl',
    cell: 3,
    weight: '21.1',
    unlocked: () => true,
    count: () => 1,
    effect: () => 'Phys DEF 48 · Fire DEF 64 · Dodge I-Frames 0.26s',
    stats: (pa, d) => [
      { label: 'Physical Def', value: '48' },
      { label: 'Strike / Slash', value: '44 / 52' },
      { label: 'Flame Def', value: '64', highlight: true },
      { label: 'Flood / Cold Def', value: '39' },
      { label: 'Ash Curse Res', value: '42' },
      { label: 'Equip Weight', value: `${equipWeight(pa, d)} / ${MAX_EQUIP_LOAD.toFixed(1)}` },
      { label: 'Roll I-Frames', value: '0.02 - 0.28 s' },
      { label: 'Poise Rating', value: '24' },
    ],
    lore: [
      'Riveted steel fire-sallet, belted respirator snout, and heavy waxed turnout coat reinforced with hammered iron pauldrons and a cinder-stained red mantle.',
      'Turnout wool was sewn to turn back falling timber and boiling steam, not iron harpoons or cathedral bells swung on anchor chain.',
      'Its wearer survives not by enduring blows, but by reading the flare before the iron descends.',
    ],
  },
  {
    id: 'clue0',
    name: 'Split Brass Coupling',
    subtitle: 'Evidence #1 · Flooded Street',
    category: 'relics',
    slot: 'RELIC I',
    atlas: 'rl',
    cell: 0,
    weight: '1.6',
    clueIndex: 0,
    unlocked: (pa) => !!pa && Boolean(pa.file.clues & 1),
    count: (pa) => (pa && (pa.file.clues & 1) ? 1 : 0),
    effect: () => '+1 Max Healing Flask (Permanent for Cycle)',
    stats: () => [
      { label: 'Evidence Marker', value: 'Exhibit #1', highlight: true },
      { label: 'Recovery Site', value: 'Engine 7' },
      { label: 'Effect', value: '+1 Max Flask', highlight: true },
      { label: 'Flask Capacity', value: '4 Vials' },
      { label: 'Status', value: 'Logged' },
    ],
    lore: [
      'A heavy brass fire-hose coupling beside Engine 7, cleaved cleanly from the interior threads rather than burst by pressure.',
      'Someone cut Engine 7’s supply line from the inside before the first ladder could reach the church porch.',
      'The scorch bevel along the brass matches neither bolt-cutter nor axe, as though the fire itself crept backward down the wet canvas to sever the water.',
    ],
  },
  {
    id: 'clue1',
    name: 'Votive Stained Glass',
    subtitle: 'Evidence #2 · Forebay Deck',
    category: 'relics',
    slot: 'RELIC II',
    atlas: 'rl',
    cell: 1,
    weight: '0.9',
    clueIndex: 1,
    unlocked: (pa) => !!pa && Boolean(pa.file.clues & 2),
    count: (pa) => (pa && (pa.file.clues & 2) ? 1 : 0),
    effect: () => '+20% Halligan Axe Damage (Backstab 240)',
    stats: () => [
      { label: 'Evidence Marker', value: 'Exhibit #2', highlight: true },
      { label: 'Recovery Site', value: 'Forebay' },
      { label: 'Axe Bonus', value: '+20% ATK', highlight: true },
      { label: 'Backstab Crit', value: '240 DMG', highlight: true },
      { label: 'Status', value: 'Logged' },
    ],
    lore: [
      'A jagged arc of scarlet and gold cathedral glass — a saint’s red halo — still warm to the gloved palm despite resting beneath the cistern’s cold runoff.',
      'The forebay crew tried to flood and seal the fire below the nave, bolting the sluice gate shut from the cistern side.',
      'Fragments of the shattered lancets took root in the backs of the stray hounds that hunted the spillway, turning bone and stained lead into living glass.',
    ],
  },
  {
    id: 'clue2',
    name: 'Charred Bell Wire',
    subtitle: 'Evidence #3 · West Cloister',
    category: 'relics',
    slot: 'RELIC III',
    atlas: 'rl',
    cell: 2,
    weight: '0.7',
    clueIndex: 2,
    unlocked: (pa) => !!pa && Boolean(pa.file.clues & 4),
    count: (pa) => (pa && (pa.file.clues & 4) ? 1 : 0),
    effect: () => '+35% Ghost-Flame Lantern Burst Damage',
    stats: () => [
      { label: 'Evidence Marker', value: 'Exhibit #3', highlight: true },
      { label: 'Recovery Site', value: 'West Cloister' },
      { label: 'Lantern Bonus', value: '+35% ATK', highlight: true },
      { label: 'Beam Rating', value: '73 DMG', highlight: true },
      { label: 'Status', value: 'Logged' },
    ],
    lore: [
      'Coiled copper conductor torn from a belfry pull-line, its braid blackened and fused with pale blue oxidation.',
      'Each toll of the sanctuary bell carried fire straight down the copper wire into the pump intakes beneath the church.',
      'St. Jude did not burn by accident. The Bell Keeper barred the front doors from within and rang the parish into cinder.',
    ],
  },
  {
    id: 'remnant_fiend',
    name: 'Cinder of the Ash Fiend',
    subtitle: 'Slain Warden Remnant · Cistern Bowl',
    category: 'remnants',
    slot: 'REMNANT',
    atlas: 'eq',
    cell: 3,
    weight: '0.0',
    unlocked: (pa) => !!pa?.file.fiend,
    count: (pa) => (pa?.file.fiend ? 1 : 0),
    effect: () => 'Ash Fiend defeated — remains fallen in the Cistern',
    stats: () => [
      { label: 'Origin', value: 'Cistern Bowl' },
      { label: 'State', value: 'Extinguished', highlight: true },
      { label: 'Persistence', value: 'Stays Fallen' },
    ],
    lore: [
      'Cold slag scraped from the rib-furnace of the horned Ash Fiend that guarded the sluice wheel.',
      'Born from the boiler flare when the pumps ran dry, it swung a cathedral mace heavy enough to crack flagstone and ignited its own frame at half vitality.',
      'Its cooling iron hull remains where it fell until a new vigil turns the wheel once more.',
    ],
  },
  {
    id: 'remnant_bell',
    name: 'Clapper of the Bell Keeper',
    subtitle: 'Sanctuary Remnant · St. Jude Nave',
    category: 'remnants',
    slot: 'REMNANT',
    atlas: 'eq',
    cell: 0,
    weight: '0.0',
    unlocked: (pa) => !!pa?.file.bell,
    count: (pa) => (pa?.file.bell ? 1 : 0),
    effect: () => 'Bell Keeper silenced — unlocks New Game Plus',
    stats: () => [
      { label: 'Origin', value: 'St. Jude Nave' },
      { label: 'State', value: 'Silenced', highlight: true },
      { label: 'Unlock', value: 'New Game Plus', highlight: true },
    ],
    lore: [
      'A pitted bronze shard of the colossal bell-helm worn by the warden of St. Jude’s nave, reeking of tallow wax and river silt.',
      'Draped in sanctuary banners and crowned with melting votives, it sealed the veil behind every intruder and tolled shockwaves across the flooded flagstones.',
      'With its chain slack upon the nave floor, the altar stands open — yet the parish awaits a harsher cycle.',
    ],
  },
]

export const AREA_NAMES: Record<string, string> = {
  street: 'Flooded Street · Engine 7',
  steps: 'Cathedral Front Steps',
  quay: 'Spillway Quay',
  descent: 'Intake Descent Stairwell',
  intake: 'The Intake Basin',
  bridge: 'Chainwalk Catwalk',
  foundry: 'Pump Forebay',
  cistern: 'Sunken Cistern Bowl',
  lift: 'Sluice Counterweight Lift',
  gallery: 'West Cloister & Gallery',
  porch: 'St. Jude Narthex',
  nave: 'Sanctuary Nave',
}
