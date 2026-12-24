import type { Duel } from '../game/duel.ts'
import { actions, maxFlasks, maxFocus, flaskHealth } from '../game/moves.ts'
import type { Parish } from '../game/parish.ts'

export type ScalingGrade = 'S' | 'A' | 'B' | 'C' | 'D' | 'E' | '-'
export type DeltaDir = 'up' | 'down' | 'same'
export type ItemCategory = 'arms' | 'attire' | 'consumables' | 'keys' | 'relics' | 'remnants'
export type EquipSlot = 'rhand' | 'lhand' | 'armor' | 'insignia' | 'quick'

export interface ItemScaling {
  str: ScalingGrade
  dex: ScalingGrade
  int: ScalingGrade
  fth: ScalingGrade
}

export interface ItemNumericStats {
  physAtk: number
  fireAtk: number
  arcaneAtk: number
  crit: number
  poiseBreak: number
  staminaCost: number
  reach: number
  physDef: number
  fireDef: number
  floodDef: number
  poise: number
  weight: number
}

export type ItemIcon =
  | { kind: 'atlas'; atlas: 'eq' | 'rl' | 'ar'; cell: number }
  | { kind: 'svg'; id: string }

export interface StatRow {
  label: string
  value: string
  highlight?: boolean
  liveKey?: string
  explainKey?: string
  icon?: string
}

export interface LoreItem {
  id: string
  name: string
  subtitle: string
  category: ItemCategory
  slot: string
  equipSlot?: EquipSlot
  icon: ItemIcon
  atlas: 'eq' | 'rl' | 'ar'
  cell: number
  weight: string
  usable?: boolean
  clueIndex?: number
  scaling: ItemScaling
  numericStats: ItemNumericStats
  shortDescription: string
  loreText: string
  unlocked: (pa?: Parish, d?: Duel) => boolean
  count: (pa?: Parish, d?: Duel) => number
  effect: (pa?: Parish, d?: Duel) => string
  stats: (pa?: Parish, d?: Duel) => StatRow[]
  lore: string[]
}

export const MAX_EQUIP_LOAD = 60

export const SCALING_ORDER: Record<ScalingGrade, number> = {
  '-': 0,
  E: 1,
  D: 2,
  C: 3,
  B: 4,
  A: 5,
  S: 6,
}

export const NO_SCALING: ItemScaling = { str: '-', dex: '-', int: '-', fth: '-' }

const ZERO_NUM: ItemNumericStats = {
  physAtk: 0,
  fireAtk: 0,
  arcaneAtk: 0,
  crit: 0,
  poiseBreak: 0,
  staminaCost: 0,
  reach: 0,
  physDef: 0,
  fireDef: 0,
  floodDef: 0,
  poise: 0,
  weight: 0,
}

export const DEFAULT_EQUIPPED: Record<EquipSlot, string> = {
  rhand: 'axe',
  lhand: 'lantern',
  armor: 'sallet',
  insignia: 'badge',
  quick: 'flask',
}

export function compareStat(current: number, candidate: number, lowerIsBetter = false): DeltaDir {
  if (Math.abs(candidate - current) < 1e-4) return 'same'
  const better = lowerIsBetter ? candidate < current : candidate > current
  return better ? 'up' : 'down'
}

export function compareGrade(current: ScalingGrade, candidate: ScalingGrade): DeltaDir {
  const diff = SCALING_ORDER[candidate] - SCALING_ORDER[current]
  return diff > 0 ? 'up' : diff < 0 ? 'down' : 'same'
}

export function loadTier(weight: number): 'Fast' | 'Mid' | 'Heavy' {
  const ratio = weight / MAX_EQUIP_LOAD
  return ratio < 0.3 ? 'Fast' : ratio <= 0.7 ? 'Mid' : 'Heavy'
}

export function equipWeight(pa?: Parish, d?: Duel): string {
  return ITEMS.reduce((sum, it) => sum + (it.unlocked(pa, d) ? parseFloat(it.weight) || 0 : 0), 0).toFixed(1)
}

export function equippedWeight(equipped: Record<EquipSlot, string>, pa?: Parish, d?: Duel): string {
  let sum = 0
  for (const id of Object.values(equipped)) {
    const it = findItem(id)
    if (it) sum += parseFloat(it.weight) || 0
  }
  for (const id of ['clue0', 'clue1', 'clue2']) {
    const it = ITEMS.find(x => x.id === id)
    if (it && it.unlocked(pa, d)) sum += parseFloat(it.weight) || 0
  }
  return sum.toFixed(1)
}

const pct = (n: number) => `${Math.round(n * 100)}%`
const dmg = (base: number, mult: number) => `${Math.round(base * mult)}`

export const STAT_EXPLANATIONS: Record<string, { label: string; desc: string }> = {
  physAtk: {
    label: 'Physical Attack',
    desc: 'Base physical strike and cleaving damage dealt by right-hand armaments.',
  },
  fireAtk: {
    label: 'Fire Attack',
    desc: 'Bonus ember and thermal damage effective against damp flesh and resin-soaked foes.',
  },
  arcaneAtk: {
    label: 'Ghost-Flame Power',
    desc: 'Cold luminous beam potency channeled through parish lanterns and sacred censers.',
  },
  crit: {
    label: 'Critical / Backstab',
    desc: 'Lethal damage rating applied on silent rear backstabs and staggered counter-strikes.',
  },
  poiseBreak: {
    label: 'Poise Break',
    desc: 'Stagger impact delivered per hit; depleting a foe’s poise breaks guard and opens viscerals.',
  },
  staminaCost: {
    label: 'Stamina Cost',
    desc: 'Endurance consumed per swing; draining stamina completely delays recovery and cancels sprint.',
  },
  reach: {
    label: 'Weapon Reach',
    desc: 'Effective striking distance in meters measured forward from a planted stance.',
  },
  scalingBonus: {
    label: 'Evidence Scaling',
    desc: 'Permanent campaign multiplier granted by recovered parish case exhibits.',
  },
  weight: {
    label: 'Item Weight',
    desc: 'Burden added to total equip load; lighter gear preserves swift dodge recovery.',
  },
  equipLoad: {
    label: 'Equip Load',
    desc: 'Ratio of carried gear weight to max capacity (<30% Fast, ≤70% Mid, >70% Heavy).',
  },
  physDef: {
    label: 'Physical Defense',
    desc: 'Damage mitigation against steel blades, harpoons, claws, and heavy masonry.',
  },
  strikeSlash: {
    label: 'Strike / Slash Defense',
    desc: 'Split armor mitigation against blunt impact blows versus keen slicing arcs.',
  },
  fireDef: {
    label: 'Flame Defense',
    desc: 'Protection against furnace flares, cinder shockwaves, and burning parish debris.',
  },
  floodDef: {
    label: 'Flood / Cold Defense',
    desc: 'Resistance to freezing storm runoff, sluice dampness, and pale lantern glare.',
  },
  ashRes: {
    label: 'Ash Curse Resistance',
    desc: 'Fortitude against choking soot, bell resonance, and parish blight build-up.',
  },
  poise: {
    label: 'Poise',
    desc: 'Composure under attack; higher poise resists flinching while committing to heavy blows.',
  },
  rollFrames: {
    label: 'Dodge Invulnerability',
    desc: 'Active window during a roll in which enemy blows pass harmlessly and restore focus.',
  },
  scaleStr: {
    label: 'Might Scaling (STR)',
    desc: 'Letter grade (S to E) measuring how strongly Might amplifies melee damage.',
  },
  scaleDex: {
    label: 'Dexterity Scaling (DEX)',
    desc: 'Letter grade (S to E) measuring precision bonus and handling synergy on lighter arms.',
  },
  scaleInt: {
    label: 'Attunement Scaling (INT)',
    desc: 'Letter grade (S to E) measuring how strongly Attunement empowers ghost-flame beams.',
  },
  scaleFth: {
    label: 'Resolve Scaling (FTH)',
    desc: 'Letter grade (S to E) measuring devotion scaling on consecrated fire and parish relics.',
  },
  hp: {
    label: 'Vitality HP',
    desc: 'Current life force; reaching zero extinguishes the vigil and returns you to the last lantern.',
  },
  sp: {
    label: 'Stamina',
    desc: 'Energy spent to swing, dodge, and sprint; regenerates swiftly when idle.',
  },
  fp: {
    label: 'Ghost Focus',
    desc: 'Lantern charges expended for ranged bursts; refilled by landing melee strikes and perfect dodges.',
  },
  flasks: {
    label: 'Crimson Tinctures',
    desc: 'Restorative draughts carried per vigil; drinking heals wounds but leaves you briefly exposed.',
  },
  healAmount: {
    label: 'Health Restored',
    desc: 'Vitality recovered when a tincture swallow completes without interruption.',
  },
  drinkWindow: {
    label: 'Drink Timing',
    desc: 'Elapsed seconds before the restorative draught takes effect; hits prior cancel the heal.',
  },
  vitality: {
    label: 'Vitality',
    desc: 'Core physical resilience governing maximum vitality and blood-loss endurance.',
  },
  endurance: {
    label: 'Endurance',
    desc: 'Governs stamina pool, sprint stamina draw, and physical load tolerance.',
  },
  attunement: {
    label: 'Attunement',
    desc: 'Affinity for the blue cold flame beneath St. Jude; deepens ghost-flame potency.',
  },
  might: {
    label: 'Might (STR)',
    desc: 'Raw physical strength required to wield breaching mauls and ember-forged axes.',
  },
  dexterity: {
    label: 'Dexterity (DEX)',
    desc: 'Manual precision governing polearm thrust control and rear-seam criticals.',
  },
  resolve: {
    label: 'Resolve (FTH)',
    desc: 'Bureau discipline and grit; bolsters tincture reserves and fire-warding relics.',
  },
  axeRating: {
    label: 'Right-Hand Rating',
    desc: 'Effective light and heavy strike output of the currently equipped right-hand weapon.',
  },
  burstRating: {
    label: 'Catalyst Rating',
    desc: 'Primary beam damage unleashed by the currently equipped left-hand parish catalyst.',
  },
  evidence: {
    label: 'Evidence Logged',
    desc: 'Number of St. Jude arson exhibits recovered in the current vigil cycle.',
  },
  cycle: {
    label: 'Vigil Cycle',
    desc: 'Current campaign progression; each New Game Plus escalates enemy health, speed, and damage.',
  },
  order: {
    label: 'Order Affiliation',
    desc: 'Commissioned service bureau investigating the St. Jude Parish blaze.',
  },
  area: {
    label: 'Current Zone',
    desc: 'Precinct of St. Jude Parish presently occupied by the investigator.',
  },
  lantern: {
    label: 'Check-Lantern',
    desc: 'Last rested blue flame sanctuary where you respawn upon death.',
  },
  elapsed: {
    label: 'Elapsed Vigil',
    desc: 'Total live time spent within St. Jude Parish during this campaign cycle.',
  },
  deaths: {
    label: 'Deaths Recorded',
    desc: 'Count of falls endured since entering the flooded avenue.',
  },
  renderScale: {
    label: 'Internal Render Scale',
    desc: 'Target offscreen framebuffer height used for crisp neo-retro downsampling.',
  },
  dither: {
    label: '4×4 Bayer Dither',
    desc: 'Ordered 15-bit color quantization pass evoking late-PS2 / early-PS3 dark fantasy tones.',
  },
  ragdolls: {
    label: 'Corpse Physics',
    desc: 'Toggles 60Hz crashcat multi-body ragdolls on fallen foes versus classic collapse.',
  },
  combatTick: {
    label: 'Combat Simulation',
    desc: 'Deterministic 120Hz fixed-timestep combat solver decoupled from display framerate.',
  },
  pausePolicy: {
    label: 'Live World Policy',
    desc: 'Opening menus never pauses physics, enemy patrols, or incoming strikes.',
  },
  shadowMap: {
    label: 'Shadow Resolution',
    desc: 'Directional PCF shadow map resolution cast by parish architecture and actors.',
  },
  keyUtility: {
    label: 'Relic / Key Effect',
    desc: 'Permanent passive upgrade or progression privilege carried for the active vigil.',
  },
}

/** Crisp minimal monochrome SVG icons for dense tables and top-level icon bar */
export const STAT_ICONS: Record<string, string> = {
  tabEquip: '<svg viewBox="0 0 16 16"><path d="M3 13 11 5M9 3l4 4-2 2-4-4 2-2ZM3 3h4v5L5 10 3 8V3Z"/></svg>',
  tabInv: '<svg viewBox="0 0 16 16"><path d="M2.5 5h11v8.5h-11V5ZM5.5 5V3.5a2.5 2.5 0 0 1 5 0V5M6 8.5h4"/></svg>',
  tabStatus: '<svg viewBox="0 0 16 16"><path d="M8 2 13 4.2v4.3c0 3-2.1 4.8-5 5.8-2.9-1-5-2.8-5-5.8V4.2L8 2Zm0 3v5M5.5 7.5h5"/></svg>',
  tabSystem: '<svg viewBox="0 0 16 16"><path d="M8 5.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6ZM8 1.8v1.7M8 12.5v1.7M1.8 8h1.7M12.5 8h1.7M3.6 3.6l1.2 1.2M11.2 11.2l1.2 1.2M12.4 3.6l-1.2 1.2M4.8 11.2l-1.2 1.2"/></svg>',
  sword: '<svg viewBox="0 0 14 14"><path d="M2.5 11.5 11 3m-2-.5h2.5V5M4 7.5l2.5 2.5"/></svg>',
  flame: '<svg viewBox="0 0 14 14"><path d="M7 1.5c2 2.4 3.5 4.2 3.5 6.4a3.5 3.5 0 1 1-7 0c0-1.3.7-2.6 1.5-3.6.1 1 .8 1.5 1.4 1.5-.3-1.4.1-3 .6-4.3Z"/></svg>',
  arcane: '<svg viewBox="0 0 14 14"><path d="M7 1.5 8.6 5.4 12.5 7 8.6 8.6 7 12.5 5.4 8.6 1.5 7 5.4 5.4 7 1.5Z"/></svg>',
  crit: '<svg viewBox="0 0 14 14"><circle cx="7" cy="7" r="4.2"/><path d="M7 1v2.2M7 10.8V13M1 7h2.2M10.8 7H13"/></svg>',
  poise: '<svg viewBox="0 0 14 14"><path d="M7 2v10M4 4.5h6M2.8 9.2c1.2 1.7 2.6 2.5 4.2 2.5s3-.8 4.2-2.5"/></svg>',
  stamina: '<svg viewBox="0 0 14 14"><path d="M8 1.5 3.5 7.5H7L6 12.5l4.5-6H7L8 1.5Z"/></svg>',
  reach: '<svg viewBox="0 0 14 14"><path d="M2 7h10M9.5 4.5 12 7l-2.5 2.5M4.5 4.5 2 7l2.5 2.5"/></svg>',
  shield: '<svg viewBox="0 0 14 14"><path d="M7 1.5 11.5 3.4v3.8c0 2.6-1.8 4.2-4.5 5.2-2.7-1-4.5-2.6-4.5-5.2V3.4L7 1.5Z"/></svg>',
  flood: '<svg viewBox="0 0 14 14"><path d="M7 1.8c2.2 3 3.6 4.7 3.6 6.7a3.6 3.6 0 0 1-7.2 0c0-2 1.4-3.7 3.6-6.7Z"/></svg>',
  weight: '<svg viewBox="0 0 14 14"><path d="M4.8 4.5a2.2 2.2 0 1 1 4.4 0M3 5h8l1 7H2l1-7Z"/></svg>',
  heart: '<svg viewBox="0 0 14 14"><path d="M7 12S2 8.7 2 5.2A2.7 2.7 0 0 1 7 3.8a2.7 2.7 0 0 1 5 1.4C12 8.7 7 12 7 12Z"/></svg>',
  flask: '<svg viewBox="0 0 14 14"><path d="M5.5 2h3M6 2v2.4L3.2 9.2A2 2 0 0 0 5 12h4a2 2 0 0 0 1.8-2.8L8 4.4V2"/></svg>',
  key: '<svg viewBox="0 0 14 14"><circle cx="4.8" cy="7" r="2.6"/><path d="M7.4 7H12.5M10.2 7v2.2M12 7v1.7"/></svg>',
  scale: '<svg viewBox="0 0 14 14"><path d="M7 2v10M3 4.5h8M2 9.5 3.5 5.5 5 9.5H2Zm7 0 1.5-4 1.5 4H9Z"/></svg>',
  eye: '<svg viewBox="0 0 14 14"><path d="M1.5 7s2.1-3.5 5.5-3.5S12.5 7 12.5 7s-2.1 3.5-5.5 3.5S1.5 7 1.5 7Z"/><circle cx="7" cy="7" r="1.6"/></svg>',
}

/** Painterly multi-tone 2D SVG icons for reserve gear & keys (visual focal contrast on obsidian cells) */
export const ITEM_SVG_ICONS: Record<string, string> = {
  pike_pole: `<svg viewBox="0 0 64 64" class="ds-svg-art"><defs><linearGradient id="pk-m" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#c9c2b4"/><stop offset="55%" stop-color="#6b665d"/><stop offset="100%" stop-color="#2c2824"/></linearGradient><linearGradient id="pk-w" x1="0" y1="1" x2="1" y2="0"><stop offset="0%" stop-color="#3b281c"/><stop offset="100%" stop-color="#7c563b"/></linearGradient></defs><path d="M11 55 46 20" stroke="url(#pk-w)" stroke-width="4.4" stroke-linecap="round"/><path d="M11 55 46 20" stroke="#18110c" stroke-width="1.2" stroke-dasharray="3 5"/><path d="M44 22 57 7l-6 18-3-1-6 8c-2-3-1-7 2-10Z" fill="url(#pk-m)" stroke="#1b1815" stroke-width="1.4"/><path d="M40 26c-4 1-8 0-11-3 3 5 6 7 10 6" fill="#9a5c36" stroke="#24160e" stroke-width="1.2"/><circle cx="51" cy="14" r="2.2" fill="#e89a4c" opacity=".8"/></svg>`,
  sledge: `<svg viewBox="0 0 64 64" class="ds-svg-art"><defs><linearGradient id="sl-h" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#8b8378"/><stop offset="50%" stop-color="#45403b"/><stop offset="100%" stop-color="#1d1a18"/></linearGradient><linearGradient id="sl-e" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f09a43"/><stop offset="100%" stop-color="#8a2c18"/></linearGradient></defs><path d="M13 53 41 25" stroke="#5b3e28" stroke-width="5.2" stroke-linecap="round"/><path d="M13 53 41 25" stroke="#23160d" stroke-width="1.5" stroke-dasharray="4 4"/><path d="M31 11 53 33 44 42 22 20Z" fill="url(#sl-h)" stroke="#141210" stroke-width="1.6"/><path d="M34 14 50 30" stroke="url(#sl-e)" stroke-width="2.4" opacity=".85"/><path d="M26 24 40 38" stroke="#c7a974" stroke-width="1.5" opacity=".7"/></svg>`,
  thurible: `<svg viewBox="0 0 64 64" class="ds-svg-art"><defs><linearGradient id="th-b" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#d4b16e"/><stop offset="55%" stop-color="#7c5d32"/><stop offset="100%" stop-color="#362613"/></linearGradient><radialGradient id="th-f" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#fff0b8"/><stop offset="45%" stop-color="#e37d30"/><stop offset="100%" stop-color="#6e1d0f" stop-opacity="0"/></radialGradient></defs><path d="M32 7v11M22 24l10-8 10 8" fill="none" stroke="#9b8155" stroke-width="2"/><circle cx="32" cy="7" r="3" fill="none" stroke="#c8a86b" stroke-width="2"/><circle cx="32" cy="36" r="14" fill="url(#th-f)" opacity=".85"/><path d="M20 27h24l-3 18a10 10 0 0 1-18 0l-3-18Z" fill="url(#th-b)" stroke="#1d160e" stroke-width="1.5"/><path d="M24 27 32 18l8 9M25 34h14M26 40h12" stroke="#24190d" stroke-width="1.6" fill="none"/><path d="M28 34v6M32 34v6M36 34v6" stroke="#f7b45a" stroke-width="1.6"/></svg>`,
  coat_choir: `<svg viewBox="0 0 64 64" class="ds-svg-art"><defs><linearGradient id="cc-c" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#3d4f59"/><stop offset="55%" stop-color="#222e35"/><stop offset="100%" stop-color="#11171b"/></linearGradient></defs><path d="M22 12 32 17 42 12 52 21 47 31 44 28 47 54 32 57 17 54 20 28 17 31 12 21Z" fill="url(#cc-c)" stroke="#0d1114" stroke-width="1.6"/><path d="M25 14 32 22 39 14" fill="none" stroke="#99b3bf" stroke-width="1.6"/><path d="M32 22v34M21 36h22" stroke="#806b49" stroke-width="2.2"/><rect x="29" y="33.5" width="6" height="5" fill="#c9a96e" stroke="#201910" stroke-width="1"/></svg>`,
  plate_bell: `<svg viewBox="0 0 64 64" class="ds-svg-art"><defs><linearGradient id="pb-i" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#a8a093"/><stop offset="50%" stop-color="#514b44"/><stop offset="100%" stop-color="#211e1b"/></linearGradient></defs><path d="M17 16 32 11 47 16 54 26 46 32 43 54 32 58 21 54 18 32 10 26Z" fill="url(#pb-i)" stroke="#12100e" stroke-width="1.7"/><path d="M13 24c4-5 9-7 13-7M51 24c-4-5-9-7-13-7" fill="none" stroke="#c8a76a" stroke-width="2.2"/><path d="M23 19v33M41 19v33M23 30h18M24 41h16" stroke="#26211c" stroke-width="1.5"/><path d="M28 18 32 26 36 18" fill="#8f2d24" stroke="#280d0a" stroke-width="1"/></svg>`,
  oil_vial: `<svg viewBox="0 0 64 64" class="ds-svg-art"><defs><linearGradient id="ov-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#75c7d9"/><stop offset="55%" stop-color="#296e82"/><stop offset="100%" stop-color="#13333f"/></linearGradient></defs><rect x="27" y="10" width="10" height="7" rx="1" fill="#8a6c44" stroke="#1c150c" stroke-width="1.3"/><path d="M26 17h12v7l9 13a11 11 0 0 1-9 17H26a11 11 0 0 1-9-17l9-13v-7Z" fill="url(#ov-g)" stroke="#122129" stroke-width="1.7"/><path d="M22 39c4 3 16 3 20 0-1 8-5 12-10 12s-9-4-10-12Z" fill="#9de5f5" opacity=".45"/><path d="M24 31h16" stroke="#c8a86b" stroke-width="2"/></svg>`,
  parish_key: `<svg viewBox="0 0 64 64" class="ds-svg-art"><defs><linearGradient id="pk-k" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#dfc082"/><stop offset="50%" stop-color="#8b6b3a"/><stop offset="100%" stop-color="#3c2b16"/></linearGradient></defs><circle cx="21" cy="24" r="10.5" fill="none" stroke="url(#pk-k)" stroke-width="4.6"/><circle cx="21" cy="24" r="4.2" fill="none" stroke="#24190d" stroke-width="1.6"/><path d="M29 31 53 55M42 44l6-6M47 49l5-5M38 40l4-4" stroke="url(#pk-k)" stroke-width="4.4" stroke-linecap="round"/><path d="M29 31 53 55" stroke="#261a0e" stroke-width="1.1"/></svg>`,
}

const AXE_LORE = [
  'Service pick-head axe issued to Houston Arson Squads, its forged bevel warped and annealed in the cellar blaze beneath St. Jude Parish.',
  'The iron remembers heat that no water main could quench. When brought down on an unaware foe from behind, the rear spike finds the seam between iron plate and bone.',
  'Even drowned in storm rain, sluggish slag still crawls along the cutting edge whenever the parish bells draw breath.',
]

const LANTERN_LORE = [
  'A hexagonal black-iron inspection lamp salvaged from the submerged pumphouse, glazed with cracked cathedral panes and fed by a pale cold flame.',
  'The Bureau never explained why the fire below St. Jude burned blue in standing floodwater. Channeling a burst snaps the beam across lock range, drawing lone beasts from their pack and staggering giants mid-swing.',
  'Only the iron-masked watchmen of the sluice and choir remember how to ward its glare head-on.',
]

const FLASK_LORE = [
  'A squat, wire-caged apothecary bottle stoppered in tarnished brass, filled with bitter scarlet stimulant drawn at the parish check-lanterns.',
  'Taking a draught demands steadiness; a blow landed before the swallow completes shatters the composure and spills the dose.',
  'Resting beside a blue flame restores the vials, though the dead along the spillway stir upright at the very same bell.',
]

const BADGE_LORE = [
  'Hammered bronze Maltese cross pinned to investigators sent into condemned structures after the lines fail.',
  'Engine 7 answered the St. Jude alarm before the storm surge swallowed the avenue. The truck still idles in the flood, its brass fittings slick with ash, its crew nowhere to be found.',
  'No relief company is coming across the bayou. Close the case or join the choir below.',
]

const SALLET_LORE = [
  'Riveted steel fire-sallet, belted respirator snout, and heavy waxed turnout coat reinforced with hammered iron pauldrons and a cinder-stained red mantle.',
  'Turnout wool was sewn to turn back falling timber and boiling steam, not iron harpoons or cathedral bells swung on anchor chain.',
  'Its wearer survives not by enduring blows, but by reading the flare before the iron descends.',
]

const CLUE0_LORE = [
  'A heavy brass fire-hose coupling beside Engine 7, cleaved cleanly from the interior threads rather than burst by pressure.',
  'Someone cut Engine 7’s supply line from the inside before the first ladder could reach the church porch.',
  'The scorch bevel along the brass matches neither bolt-cutter nor axe, as though the fire itself crept backward down the wet canvas to sever the water.',
]

const CLUE1_LORE = [
  'A jagged arc of scarlet and gold cathedral glass — a saint’s red halo — still warm to the gloved palm despite resting beneath the cistern’s cold runoff.',
  'The forebay crew tried to flood and seal the fire below the nave, bolting the sluice gate shut from the cistern side.',
  'Fragments of the shattered lancets took root in the backs of the stray hounds that hunted the spillway, turning bone and stained lead into living glass.',
]

const CLUE2_LORE = [
  'Coiled copper conductor torn from a belfry pull-line, its braid blackened and fused with pale blue oxidation.',
  'Each toll of the sanctuary bell carried fire straight down the copper wire into the pump intakes beneath the church.',
  'St. Jude did not burn by accident. The Bell Keeper barred the front doors from within and rang the parish into cinder.',
]

const FIEND_LORE = [
  'Cold slag scraped from the rib-furnace of the horned Ash Fiend that guarded the sluice wheel.',
  'Born from the boiler flare when the pumps ran dry, it swung a cathedral mace heavy enough to crack flagstone and ignited its own frame at half vitality.',
  'Its cooling iron hull remains where it fell until a new vigil turns the wheel once more.',
]

const BELL_LORE = [
  'A pitted bronze shard of the colossal bell-helm worn by the warden of St. Jude’s nave, reeking of tallow wax and river silt.',
  'Draped in sanctuary banners and crowned with melting votives, it sealed the veil behind every intruder and tolled shockwaves across the flooded flagstones.',
  'With its chain slack upon the nave floor, the altar stands open — yet the parish awaits a harsher cycle.',
]

export const ITEMS: readonly LoreItem[] = [
  {
    id: 'axe',
    name: 'Ember-Forged Halligan Axe',
    subtitle: 'Great Pick-Axe · Standard / Fire',
    category: 'arms',
    slot: 'R. HAND',
    equipSlot: 'rhand',
    icon: { kind: 'atlas', atlas: 'eq', cell: 3 },
    atlas: 'eq',
    cell: 3,
    weight: '8.5',
    scaling: { str: 'B', dex: 'D', int: 'E', fth: '-' },
    numericStats: {
      ...ZERO_NUM,
      physAtk: 118,
      fireAtk: 42,
      crit: 200,
      poiseBreak: 46,
      staminaCost: 16,
      reach: 2.2,
      weight: 8.5,
    },
    shortDescription: 'Balanced breaching pick-axe with glowing bevel. Reliable cleave combos and high rear-seam criticals.',
    loreText: AXE_LORE.join('\n\n'),
    unlocked: () => true,
    count: () => 1,
    effect: (_pa, d) =>
      `Light ${dmg(actions.light.damage, d?.axePower ?? 1)} · Heavy ${dmg(actions.heavy.damage, d?.axePower ?? 1)} · Backstab ${dmg(actions.backstab.damage, d?.axePower ?? 1)}`,
    stats: (_pa, d) => {
      const m = d?.axePower ?? 1
      return [
        { label: 'Light / Return', value: `${dmg(actions.light.damage, m)} / ${dmg(actions.return.damage, m)}`, highlight: m > 1, explainKey: 'physAtk', icon: 'sword' },
        { label: 'Cleave / Heavy', value: `${dmg(actions.cleave.damage, m)} / ${dmg(actions.heavy.damage, m)}`, highlight: m > 1, explainKey: 'fireAtk', icon: 'flame' },
        { label: 'Backstab Crit', value: dmg(actions.backstab.damage, m), highlight: true, explainKey: 'crit', icon: 'crit' },
        { label: 'Poise Break', value: `${actions.light.poise} / ${actions.heavy.poise}`, explainKey: 'poiseBreak', icon: 'poise' },
        { label: 'Stamina Cost', value: `${actions.light.cost} / ${actions.heavy.cost}`, explainKey: 'staminaCost', icon: 'stamina' },
        { label: 'Reach (m)', value: `${actions.light.reach.toFixed(2)} / ${actions.heavy.reach.toFixed(2)}`, explainKey: 'reach', icon: 'reach' },
        { label: 'Scaling Bonus', value: pct(m), highlight: m > 1, explainKey: 'scalingBonus', icon: 'scale' },
        { label: 'Weight', value: '8.5', explainKey: 'weight', icon: 'weight' },
      ]
    },
    lore: AXE_LORE,
  },
  {
    id: 'lantern',
    name: 'Ghost-Flame Parish Lantern',
    subtitle: 'Catalyst · Cold Ember Beam',
    category: 'arms',
    slot: 'L. HAND',
    equipSlot: 'lhand',
    icon: { kind: 'atlas', atlas: 'eq', cell: 2 },
    atlas: 'eq',
    cell: 2,
    weight: '3.2',
    scaling: { str: '-', dex: 'E', int: 'A', fth: 'C' },
    numericStats: {
      ...ZERO_NUM,
      arcaneAtk: 96,
      poiseBreak: 100,
      reach: 13.0,
      weight: 3.2,
    },
    shortDescription: 'Projects a high-stagger cold beam across lock range. Draws lone foes from packs and interrupts giants.',
    loreText: LANTERN_LORE.join('\n\n'),
    unlocked: () => true,
    count: (_pa, d) => Math.floor(d?.hero.focus ?? maxFocus),
    effect: (_pa, d) =>
      `Beam ${dmg(actions.burst.damage, d?.burstPower ?? 1)} · Splash ${dmg(actions.burst.damage * 0.5, d?.burstPower ?? 1)} · Poise 100`,
    stats: (_pa, d) => {
      const m = d?.burstPower ?? 1
      return [
        { label: 'Primary Beam', value: dmg(actions.burst.damage, m), highlight: m > 1, explainKey: 'arcaneAtk', icon: 'arcane' },
        { label: 'Cone Splash', value: dmg(actions.burst.damage * 0.5, m), highlight: m > 1, explainKey: 'arcaneAtk', icon: 'flame' },
        { label: 'Poise Break', value: `${actions.burst.poise}`, highlight: true, explainKey: 'poiseBreak', icon: 'poise' },
        { label: 'Beam Reach', value: `${actions.burst.reach.toFixed(1)} m`, explainKey: 'reach', icon: 'reach' },
        { label: 'Charges Held', value: `${(d?.hero.focus ?? maxFocus).toFixed(1)} / ${maxFocus.toFixed(1)}`, liveKey: 'fp', explainKey: 'fp', icon: 'eye' },
        { label: 'Recharge / Hit', value: '+0.15 / +0.25', explainKey: 'fp', icon: 'stamina' },
        { label: 'Scaling Bonus', value: pct(m), highlight: m > 1, explainKey: 'scalingBonus', icon: 'scale' },
        { label: 'Weight', value: '3.2', explainKey: 'weight', icon: 'weight' },
      ]
    },
    lore: LANTERN_LORE,
  },
  {
    id: 'flask',
    name: 'Crimson Tincture Flask',
    subtitle: 'Restorative · Refills at Lanterns',
    category: 'consumables',
    slot: 'QUICK',
    equipSlot: 'quick',
    icon: { kind: 'atlas', atlas: 'eq', cell: 1 },
    atlas: 'eq',
    cell: 1,
    weight: '1.0',
    usable: true,
    scaling: NO_SCALING,
    numericStats: {
      ...ZERO_NUM,
      weight: 1.0,
    },
    shortDescription: 'Restores +45 Vitality HP on swallow. Replenished automatically upon resting at any parish check-lantern.',
    loreText: FLASK_LORE.join('\n\n'),
    unlocked: () => true,
    count: (_pa, d) => d?.hero.flasks ?? maxFlasks,
    effect: (pa, d) => {
      const cap = maxFlasks + (pa ? (pa.file.clues & 1) : 0)
      return `Restores +${flaskHealth} HP · Held ${d?.hero.flasks ?? cap}/${cap}`
    },
    stats: (pa, d) => {
      const cap = maxFlasks + (pa ? (pa.file.clues & 1) : 0)
      return [
        { label: 'Vials Remaining', value: `${d?.hero.flasks ?? cap} / ${cap}`, highlight: (d?.hero.flasks ?? 0) === 0, liveKey: 'fl', explainKey: 'flasks', icon: 'flask' },
        { label: 'HP Restored', value: `+${flaskHealth}`, highlight: true, explainKey: 'healAmount', icon: 'heart' },
        { label: 'Drink Window', value: `${actions.heal.contact.toFixed(2)} s`, explainKey: 'drinkWindow', icon: 'stamina' },
        { label: 'Full Recovery', value: `${actions.heal.duration.toFixed(2)} s`, explainKey: 'drinkWindow', icon: 'stamina' },
        { label: 'Interruptible', value: 'On Hit', explainKey: 'poise', icon: 'poise' },
        { label: 'Replenish', value: 'Parish Lantern', explainKey: 'lantern', icon: 'arcane' },
      ]
    },
    lore: FLASK_LORE,
  },
  {
    id: 'badge',
    name: 'Arson Bureau Maltese Crest',
    subtitle: 'Covenant Insignia · Engine 7',
    category: 'attire',
    slot: 'INSIGNIA',
    equipSlot: 'insignia',
    icon: { kind: 'atlas', atlas: 'eq', cell: 0 },
    atlas: 'eq',
    cell: 0,
    weight: '0.4',
    scaling: { str: '-', dex: '-', int: '-', fth: 'C' },
    numericStats: {
      ...ZERO_NUM,
      fireDef: 6,
      poise: 2,
      weight: 0.4,
    },
    shortDescription: 'Commissioned bronze ward of Engine 7. Tracks vigil escalation and stiffens resolve against cellar flame.',
    loreText: BADGE_LORE.join('\n\n'),
    unlocked: () => true,
    count: () => 1,
    effect: (pa) => `Run Cycle ${pa && pa.file.level > 1 ? 'NG+' + (pa.file.level - 1) : 'NG'} · Evidence ${pa?.clueCount ?? 0}/3`,
    stats: (pa, d) => [
      { label: 'Order', value: 'Houston Arson', explainKey: 'order', icon: 'shield' },
      { label: 'Campaign Cycle', value: pa && pa.file.level > 1 ? `NG+${pa.file.level - 1}` : 'NG', highlight: true, explainKey: 'cycle', icon: 'scale' },
      { label: 'Enemy Speed', value: `${(d?.attackSpeed ?? 1).toFixed(2)}x`, explainKey: 'cycle', icon: 'stamina' },
      { label: 'Damage Scale', value: pct(1 + 0.1 * ((d?.level ?? 1) - 1)), explainKey: 'cycle', icon: 'sword' },
      { label: 'Evidence Logged', value: `${pa?.clueCount ?? 0} / 3`, explainKey: 'evidence', icon: 'key' },
      { label: 'Deaths Recorded', value: `${pa?.file.deaths ?? 0}`, explainKey: 'deaths', icon: 'heart' },
    ],
    lore: BADGE_LORE,
  },
  {
    id: 'sallet',
    name: 'Inquisitor Sallet & Turnout Rig',
    subtitle: 'Weathered Attire · Iron / Charred Hide',
    category: 'attire',
    slot: 'ARMOR',
    equipSlot: 'armor',
    icon: { kind: 'atlas', atlas: 'rl', cell: 3 },
    atlas: 'rl',
    cell: 3,
    weight: '21.1',
    scaling: NO_SCALING,
    numericStats: {
      ...ZERO_NUM,
      physDef: 48,
      fireDef: 64,
      floodDef: 39,
      poise: 24,
      weight: 21.1,
    },
    shortDescription: 'Balanced fire-sallet and iron-plated turnout coat. Strong flame mitigation while holding Mid-roll load.',
    loreText: SALLET_LORE.join('\n\n'),
    unlocked: () => true,
    count: () => 1,
    effect: () => 'Phys DEF 48 · Fire DEF 64 · Dodge I-Frames 0.26s',
    stats: (pa, d) => [
      { label: 'Physical Def', value: '48', explainKey: 'physDef', icon: 'shield' },
      { label: 'Strike / Slash', value: '44 / 52', explainKey: 'strikeSlash', icon: 'shield' },
      { label: 'Flame Def', value: '64', highlight: true, explainKey: 'fireDef', icon: 'flame' },
      { label: 'Flood / Cold Def', value: '39', explainKey: 'floodDef', icon: 'flood' },
      { label: 'Ash Curse Res', value: '42', explainKey: 'ashRes', icon: 'eye' },
      { label: 'Equip Weight', value: `${equipWeight(pa, d)} / ${MAX_EQUIP_LOAD.toFixed(1)}`, explainKey: 'equipLoad', icon: 'weight' },
      { label: 'Roll I-Frames', value: '0.02 - 0.28 s', explainKey: 'rollFrames', icon: 'stamina' },
      { label: 'Poise Rating', value: '24', explainKey: 'poise', icon: 'poise' },
    ],
    lore: SALLET_LORE,
  },
  {
    id: 'clue0',
    name: 'Split Brass Coupling',
    subtitle: 'Evidence #1 · Flooded Street',
    category: 'relics',
    slot: 'RELIC I',
    icon: { kind: 'atlas', atlas: 'rl', cell: 0 },
    atlas: 'rl',
    cell: 0,
    weight: '1.6',
    clueIndex: 0,
    scaling: NO_SCALING,
    numericStats: { ...ZERO_NUM, weight: 1.6 },
    shortDescription: 'Case Exhibit #1. Permanently increases Crimson Tincture capacity by +1 vial for the active cycle.',
    loreText: CLUE0_LORE.join('\n\n'),
    unlocked: (pa) => !!pa && Boolean(pa.file.clues & 1),
    count: (pa) => (pa && (pa.file.clues & 1) ? 1 : 0),
    effect: () => '+1 Max Healing Flask (Permanent for Cycle)',
    stats: () => [
      { label: 'Evidence Marker', value: 'Exhibit #1', highlight: true, explainKey: 'evidence', icon: 'key' },
      { label: 'Recovery Site', value: 'Engine 7', explainKey: 'area', icon: 'eye' },
      { label: 'Effect', value: '+1 Max Flask', highlight: true, explainKey: 'keyUtility', icon: 'flask' },
      { label: 'Flask Capacity', value: '4 Vials', explainKey: 'flasks', icon: 'flask' },
      { label: 'Status', value: 'Logged', explainKey: 'evidence', icon: 'shield' },
    ],
    lore: CLUE0_LORE,
  },
  {
    id: 'clue1',
    name: 'Votive Stained Glass',
    subtitle: 'Evidence #2 · Forebay Deck',
    category: 'relics',
    slot: 'RELIC II',
    icon: { kind: 'atlas', atlas: 'rl', cell: 1 },
    atlas: 'rl',
    cell: 1,
    weight: '0.9',
    clueIndex: 1,
    scaling: NO_SCALING,
    numericStats: { ...ZERO_NUM, weight: 0.9 },
    shortDescription: 'Case Exhibit #2. Permanently amplifies Halligan Axe damage by +20% (raising Backstab Crit to 240).',
    loreText: CLUE1_LORE.join('\n\n'),
    unlocked: (pa) => !!pa && Boolean(pa.file.clues & 2),
    count: (pa) => (pa && (pa.file.clues & 2) ? 1 : 0),
    effect: () => '+20% Halligan Axe Damage (Backstab 240)',
    stats: () => [
      { label: 'Evidence Marker', value: 'Exhibit #2', highlight: true, explainKey: 'evidence', icon: 'key' },
      { label: 'Recovery Site', value: 'Forebay', explainKey: 'area', icon: 'eye' },
      { label: 'Axe Bonus', value: '+20% ATK', highlight: true, explainKey: 'scalingBonus', icon: 'sword' },
      { label: 'Backstab Crit', value: '240 DMG', highlight: true, explainKey: 'crit', icon: 'crit' },
      { label: 'Status', value: 'Logged', explainKey: 'evidence', icon: 'shield' },
    ],
    lore: CLUE1_LORE,
  },
  {
    id: 'clue2',
    name: 'Charred Bell Wire',
    subtitle: 'Evidence #3 · West Cloister',
    category: 'relics',
    slot: 'RELIC III',
    icon: { kind: 'atlas', atlas: 'rl', cell: 2 },
    atlas: 'rl',
    cell: 2,
    weight: '0.7',
    clueIndex: 2,
    scaling: NO_SCALING,
    numericStats: { ...ZERO_NUM, weight: 0.7 },
    shortDescription: 'Case Exhibit #3. Permanently boosts Ghost-Flame Lantern burst damage by +35% across lock range.',
    loreText: CLUE2_LORE.join('\n\n'),
    unlocked: (pa) => !!pa && Boolean(pa.file.clues & 4),
    count: (pa) => (pa && (pa.file.clues & 4) ? 1 : 0),
    effect: () => '+35% Ghost-Flame Lantern Burst Damage',
    stats: () => [
      { label: 'Evidence Marker', value: 'Exhibit #3', highlight: true, explainKey: 'evidence', icon: 'key' },
      { label: 'Recovery Site', value: 'West Cloister', explainKey: 'area', icon: 'eye' },
      { label: 'Lantern Bonus', value: '+35% ATK', highlight: true, explainKey: 'scalingBonus', icon: 'arcane' },
      { label: 'Beam Rating', value: '73 DMG', highlight: true, explainKey: 'arcaneAtk', icon: 'arcane' },
      { label: 'Status', value: 'Logged', explainKey: 'evidence', icon: 'shield' },
    ],
    lore: CLUE2_LORE,
  },
  {
    id: 'remnant_fiend',
    name: 'Cinder of the Ash Fiend',
    subtitle: 'Slain Warden Remnant · Cistern Bowl',
    category: 'remnants',
    slot: 'REMNANT',
    icon: { kind: 'atlas', atlas: 'ar', cell: 7 },
    atlas: 'ar',
    cell: 7,
    weight: '0.0',
    scaling: NO_SCALING,
    numericStats: { ...ZERO_NUM },
    shortDescription: 'Trophy slag from the Cistern Bowl warden. Confirms the Ash Fiend remains fallen until a new cycle.',
    loreText: FIEND_LORE.join('\n\n'),
    unlocked: (pa) => !!pa?.file.fiend,
    count: (pa) => (pa?.file.fiend ? 1 : 0),
    effect: () => 'Ash Fiend defeated — remains fallen in the Cistern',
    stats: () => [
      { label: 'Origin', value: 'Cistern Bowl', explainKey: 'area', icon: 'eye' },
      { label: 'State', value: 'Extinguished', highlight: true, explainKey: 'keyUtility', icon: 'flame' },
      { label: 'Persistence', value: 'Stays Fallen', explainKey: 'cycle', icon: 'shield' },
    ],
    lore: FIEND_LORE,
  },
  {
    id: 'remnant_bell',
    name: 'Clapper of the Bell Keeper',
    subtitle: 'Sanctuary Remnant · St. Jude Nave',
    category: 'remnants',
    slot: 'REMNANT',
    icon: { kind: 'atlas', atlas: 'ar', cell: 8 },
    atlas: 'ar',
    cell: 8,
    weight: '0.0',
    scaling: NO_SCALING,
    numericStats: { ...ZERO_NUM },
    shortDescription: 'Shattered bronze clapper from St. Jude’s nave. Opens the altar and unlocks New Game Plus.',
    loreText: BELL_LORE.join('\n\n'),
    unlocked: (pa) => !!pa?.file.bell,
    count: (pa) => (pa?.file.bell ? 1 : 0),
    effect: () => 'Bell Keeper silenced — unlocks New Game Plus',
    stats: () => [
      { label: 'Origin', value: 'St. Jude Nave', explainKey: 'area', icon: 'eye' },
      { label: 'State', value: 'Silenced', highlight: true, explainKey: 'keyUtility', icon: 'arcane' },
      { label: 'Unlock', value: 'New Game Plus', highlight: true, explainKey: 'cycle', icon: 'scale' },
    ],
    lore: BELL_LORE,
  },
]

const PIKE_LORE = [
  'A blackened ash-hook pike recovered from Engine 7’s collapsed ladder rack, its tempered gaff ground thin for probing collapsed rafters.',
  'Lacking the cleaving mass of a Halligan axe, it trades raw brute force for reach, swiftness, and vicious precision along exposed joints.',
  'Investigators who stalk the sluice walkways favor its feather weight when slipping behind patrolmen in the rain.',
]

const SLEDGE_LORE = [
  'Forty-pound cast-iron breaching maul forged for bursting reinforced vault masonry during five-alarm rescues.',
  'Its face carries hairline cracks filled with red parish cinder, humming with brutal weight that shatters iron bucklers and staggers cistern beasts outright.',
  'A bruised artificer of the overhaul squad once swore he had merely "dropped a wrench upon one’s own brow" rather than admit a cistern watchman caught him flat-footed.',
]

const THURIBLE_LORE = [
  'Tarnished brass sanctuary censer retrieved from the narthex vestry, its pierced bowl still smoldering with bitter resin and blue-rimmed embers.',
  'Where the iron lantern focuses a cold pale lance, the censer casts a wider thermal flare steeped in devotion and scorching incense.',
  'Scratched beneath the pierced lid in a deacon’s cramped hand sits a terse marginalia: "Prayer > spells." Its brass chain still rattles in answer to the nave bell.',
]

const OILSKIN_LORE = [
  'Waxed maritime oilskin surcoat worn by Houston flood-control watchmen tending the bayou pump intakes through hurricane season.',
  'Thin against iron spikes and falling beams, yet nearly impervious to freezing sluice runoff and light enough to turn a heavy roll nimble.',
  'An oil-smudged dispatch tag sewn inside the hem warns of a bleak posting far from the bayou—"the Flat Cornfield Realm, where four great iron presses choke in ink-soot and no lantern burns clean."',
]

const PLATE_LORE = [
  'Heavy riveted iron breastplate and scorched votive mantle stripped from an abandoned belfry locker behind the choir stair.',
  'Built to endure the concussive shockwave of the great sanctuary bell, its mass anchors the wearer’s stance at the steep cost of swift footwork.',
  'Scratched inside the breastplate with an awl: "Dying Is Harder Than I Expected." Those who buckle its straps accept that survival is measured in poised iron rather than grace.',
]

const VIAL_LORE = [
  'Stoppered glass phial packed with coarse sea-salt and crushed willow ash, issued to overhaul crews working inside smoldering basements.',
  'Snapping the wax seal under the respirator clears lung-clogging cinder and jolts exhausted limbs back to readiness mid-fight.',
  'The bitter brine leaves a metallic sting on the tongue long after the surge fades.',
]

const KEY_LORE = [
  'Pitted iron passkey stamped with the sexton’s cipher of St. Jude Parish, its teeth chewed by dampness and hurried hands.',
  'Before the storm broke over the avenue, the sexton tried every mortise in the narthex trying to escape the rising bell-heat, only to find the bolts driven from within.',
  'Bound to the ring by tarnished twine hangs an unredeemed tallow-chit from a roadhouse called Midnight Lace, its margin marked "Very unclean" in faded sexton ink.',
]

/** Swappable St. Jude Parish reserve gear, consumables & keys for immediate hard-swapping & comparison deltas */
export const RESERVE_ITEMS: readonly LoreItem[] = [
  {
    id: 'pike_pole',
    name: 'Charred Ash-Hook Pike',
    subtitle: 'Long Polearm · Thrust / Pierce',
    category: 'arms',
    slot: 'R. HAND',
    equipSlot: 'rhand',
    icon: { kind: 'atlas', atlas: 'ar', cell: 0 },
    atlas: 'ar',
    cell: 0,
    weight: '5.2',
    scaling: { str: 'C', dex: 'B', int: 'D', fth: '-' },
    numericStats: {
      ...ZERO_NUM,
      physAtk: 94,
      fireAtk: 18,
      crit: 220,
      poiseBreak: 32,
      staminaCost: 13,
      reach: 2.65,
      weight: 5.2,
    },
    shortDescription: 'Extended-reach piercing hook. Lighter stamina draw and lethal backstabs at the cost of base damage.',
    loreText: PIKE_LORE.join('\n\n'),
    unlocked: () => true,
    count: () => 1,
    effect: (_pa, d) =>
      `Phys ${dmg(94, d?.axePower ?? 1)} · Crit ${dmg(220, d?.axePower ?? 1)} · Reach 2.65m`,
    stats: (_pa, d) => {
      const m = d?.axePower ?? 1
      return [
        { label: 'Physical Atk', value: dmg(94, m), highlight: m > 1, explainKey: 'physAtk', icon: 'sword' },
        { label: 'Fire Atk', value: dmg(18, m), explainKey: 'fireAtk', icon: 'flame' },
        { label: 'Backstab Crit', value: dmg(220, m), highlight: true, explainKey: 'crit', icon: 'crit' },
        { label: 'Poise Break', value: '10 / 32', explainKey: 'poiseBreak', icon: 'poise' },
        { label: 'Stamina Cost', value: '13 / 26', explainKey: 'staminaCost', icon: 'stamina' },
        { label: 'Reach (m)', value: '2.65 / 2.95', explainKey: 'reach', icon: 'reach' },
        { label: 'Scaling Bonus', value: pct(m), highlight: m > 1, explainKey: 'scalingBonus', icon: 'scale' },
        { label: 'Weight', value: '5.2', explainKey: 'weight', icon: 'weight' },
      ]
    },
    lore: PIKE_LORE,
  },
  {
    id: 'sledge',
    name: 'Cathedral Breaching Maul',
    subtitle: 'Great Hammer · Strike / Crush',
    category: 'arms',
    slot: 'R. HAND',
    equipSlot: 'rhand',
    icon: { kind: 'atlas', atlas: 'ar', cell: 1 },
    atlas: 'ar',
    cell: 1,
    weight: '14.0',
    scaling: { str: 'S', dex: 'E', int: '-', fth: 'D' },
    numericStats: {
      ...ZERO_NUM,
      physAtk: 158,
      fireAtk: 0,
      crit: 180,
      poiseBreak: 72,
      staminaCost: 24,
      reach: 2.1,
      weight: 14.0,
    },
    shortDescription: 'Brutal S-scaling Might bludgeon. Shatters heavy poise in two swings but taxes stamina and equip load.',
    loreText: SLEDGE_LORE.join('\n\n'),
    unlocked: () => true,
    count: () => 1,
    effect: (_pa, d) =>
      `Phys ${dmg(158, d?.axePower ?? 1)} · Poise Brk 72 · STR Scaling S`,
    stats: (_pa, d) => {
      const m = d?.axePower ?? 1
      return [
        { label: 'Physical Atk', value: dmg(158, m), highlight: true, explainKey: 'physAtk', icon: 'sword' },
        { label: 'Fire Atk', value: '0', explainKey: 'fireAtk', icon: 'flame' },
        { label: 'Backstab Crit', value: dmg(180, m), explainKey: 'crit', icon: 'crit' },
        { label: 'Poise Break', value: '24 / 72', highlight: true, explainKey: 'poiseBreak', icon: 'poise' },
        { label: 'Stamina Cost', value: '24 / 44', explainKey: 'staminaCost', icon: 'stamina' },
        { label: 'Reach (m)', value: '2.10 / 2.35', explainKey: 'reach', icon: 'reach' },
        { label: 'Scaling Bonus', value: pct(m), highlight: m > 1, explainKey: 'scalingBonus', icon: 'scale' },
        { label: 'Weight', value: '14.0', explainKey: 'weight', icon: 'weight' },
      ]
    },
    lore: SLEDGE_LORE,
  },
  {
    id: 'thurible',
    name: 'Censer of St. Jude',
    subtitle: 'Catalyst · Consecrated Ember Flare',
    category: 'arms',
    slot: 'L. HAND',
    equipSlot: 'lhand',
    icon: { kind: 'atlas', atlas: 'ar', cell: 2 },
    atlas: 'ar',
    cell: 2,
    weight: '4.5',
    scaling: { str: '-', dex: 'E', int: 'B', fth: 'A' },
    numericStats: {
      ...ZERO_NUM,
      fireAtk: 54,
      arcaneAtk: 82,
      poiseBreak: 65,
      reach: 11.0,
      weight: 4.5,
    },
    shortDescription: 'Devotional brass censer scaling with Resolve (A). Adds scorching fire flare at shorter reach and poise break.',
    loreText: THURIBLE_LORE.join('\n\n'),
    unlocked: () => true,
    count: (_pa, d) => Math.floor(d?.hero.focus ?? maxFocus),
    effect: (_pa, d) =>
      `Arcane ${dmg(82, d?.burstPower ?? 1)} · Fire ${dmg(54, d?.burstPower ?? 1)} · FTH Scaling A`,
    stats: (_pa, d) => {
      const m = d?.burstPower ?? 1
      return [
        { label: 'Arcane Flare', value: dmg(82, m), explainKey: 'arcaneAtk', icon: 'arcane' },
        { label: 'Ember Burn', value: dmg(54, m), highlight: true, explainKey: 'fireAtk', icon: 'flame' },
        { label: 'Poise Break', value: '65', explainKey: 'poiseBreak', icon: 'poise' },
        { label: 'Flare Reach', value: '11.0 m', explainKey: 'reach', icon: 'reach' },
        { label: 'Charges Held', value: `${(d?.hero.focus ?? maxFocus).toFixed(1)} / ${maxFocus.toFixed(1)}`, liveKey: 'fp', explainKey: 'fp', icon: 'eye' },
        { label: 'Weight', value: '4.5', explainKey: 'weight', icon: 'weight' },
      ]
    },
    lore: THURIBLE_LORE,
  },
  {
    id: 'coat_choir',
    name: 'Sluice-Warden Oilskin Surcoat',
    subtitle: 'Light Attire · Waxed Canvas',
    category: 'attire',
    slot: 'ARMOR',
    equipSlot: 'armor',
    icon: { kind: 'atlas', atlas: 'ar', cell: 3 },
    atlas: 'ar',
    cell: 3,
    weight: '8.0',
    scaling: NO_SCALING,
    numericStats: {
      ...ZERO_NUM,
      physDef: 34,
      fireDef: 42,
      floodDef: 68,
      poise: 14,
      weight: 8.0,
    },
    shortDescription: 'Featherweight waxed flood-gear. Superior cold/flood mitigation; pairs with lighter arms for Fast-roll load.',
    loreText: OILSKIN_LORE.join('\n\n'),
    unlocked: () => true,
    count: () => 1,
    effect: () => 'Phys DEF 34 · Flood DEF 68 · Ultra-Light (8.0 wt)',
    stats: () => [
      { label: 'Physical Def', value: '34', explainKey: 'physDef', icon: 'shield' },
      { label: 'Strike / Slash', value: '30 / 38', explainKey: 'strikeSlash', icon: 'shield' },
      { label: 'Flame Def', value: '42', explainKey: 'fireDef', icon: 'flame' },
      { label: 'Flood / Cold Def', value: '68', highlight: true, explainKey: 'floodDef', icon: 'flood' },
      { label: 'Ash Curse Res', value: '50', explainKey: 'ashRes', icon: 'eye' },
      { label: 'Poise Rating', value: '14', explainKey: 'poise', icon: 'poise' },
      { label: 'Weight', value: '8.0', highlight: true, explainKey: 'weight', icon: 'weight' },
    ],
    lore: OILSKIN_LORE,
  },
  {
    id: 'plate_bell',
    name: 'Belfry Iron Plate & Mantle',
    subtitle: 'Heavy Armor · Riveted Iron',
    category: 'attire',
    slot: 'ARMOR',
    equipSlot: 'armor',
    icon: { kind: 'atlas', atlas: 'ar', cell: 4 },
    atlas: 'ar',
    cell: 4,
    weight: '29.8',
    scaling: NO_SCALING,
    numericStats: {
      ...ZERO_NUM,
      physDef: 74,
      fireDef: 72,
      floodDef: 31,
      poise: 44,
      weight: 29.8,
    },
    shortDescription: 'Dense iron sanctuary harness. Immense physical defense and poise, but drives load past Heavy threshold.',
    loreText: PLATE_LORE.join('\n\n'),
    unlocked: () => true,
    count: () => 1,
    effect: () => 'Phys DEF 74 · Poise 44 · Heavy Load (29.8 wt)',
    stats: () => [
      { label: 'Physical Def', value: '74', highlight: true, explainKey: 'physDef', icon: 'shield' },
      { label: 'Strike / Slash', value: '70 / 78', explainKey: 'strikeSlash', icon: 'shield' },
      { label: 'Flame Def', value: '72', highlight: true, explainKey: 'fireDef', icon: 'flame' },
      { label: 'Flood / Cold Def', value: '31', explainKey: 'floodDef', icon: 'flood' },
      { label: 'Ash Curse Res', value: '58', explainKey: 'ashRes', icon: 'eye' },
      { label: 'Poise Rating', value: '44', highlight: true, explainKey: 'poise', icon: 'poise' },
      { label: 'Weight', value: '29.8', explainKey: 'weight', icon: 'weight' },
    ],
    lore: PLATE_LORE,
  },
  {
    id: 'oil_vial',
    name: 'Bitter Ash-Salt Phial',
    subtitle: 'Consumable · Stamina Surge',
    category: 'consumables',
    slot: 'QUICK',
    equipSlot: 'quick',
    icon: { kind: 'atlas', atlas: 'ar', cell: 5 },
    atlas: 'ar',
    cell: 5,
    weight: '0.5',
    usable: true,
    scaling: NO_SCALING,
    numericStats: {
      ...ZERO_NUM,
      weight: 0.5,
    },
    shortDescription: 'Snapping the wax seal restores +30 Stamina immediately mid-fight without breaking your stance.',
    loreText: VIAL_LORE.join('\n\n'),
    unlocked: () => true,
    count: () => 3,
    effect: () => 'Instantly restores +30 Stamina · Carry 3',
    stats: () => [
      { label: 'Stamina Surge', value: '+30 SP', highlight: true, explainKey: 'sp', icon: 'stamina' },
      { label: 'Ash Purge', value: 'Clears Soot', explainKey: 'ashRes', icon: 'eye' },
      { label: 'Activation', value: 'Instant', explainKey: 'drinkWindow', icon: 'stamina' },
      { label: 'Weight', value: '0.5', explainKey: 'weight', icon: 'weight' },
    ],
    lore: VIAL_LORE,
  },
  {
    id: 'parish_key',
    name: 'Rusted Narthex Passkey',
    subtitle: 'Key Item · Sexton’s Ring',
    category: 'keys',
    slot: 'KEY',
    icon: { kind: 'atlas', atlas: 'ar', cell: 6 },
    atlas: 'ar',
    cell: 6,
    weight: '0.2',
    scaling: NO_SCALING,
    numericStats: { ...ZERO_NUM, weight: 0.2 },
    shortDescription: 'Sexton’s iron key for St. Jude’s vestry doors. Reveals who barred the sanctuary from within.',
    loreText: KEY_LORE.join('\n\n'),
    unlocked: () => true,
    count: () => 1,
    effect: () => 'Key Item · St. Jude Narthex & Vestry Record',
    stats: () => [
      { label: 'Key Type', value: 'Parish Vestry', highlight: true, explainKey: 'keyUtility', icon: 'key' },
      { label: 'Precinct', value: 'St. Jude Narthex', explainKey: 'area', icon: 'eye' },
      { label: 'Condition', value: 'Salt-Pitted', explainKey: 'keyUtility', icon: 'flood' },
      { label: 'Weight', value: '0.2', explainKey: 'weight', icon: 'weight' },
    ],
    lore: KEY_LORE,
  },
]

export const ALL_ITEMS: readonly LoreItem[] = [...ITEMS, ...RESERVE_ITEMS]

export function findItem(id: string): LoreItem | undefined {
  return ALL_ITEMS.find(it => it.id === id)
}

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
