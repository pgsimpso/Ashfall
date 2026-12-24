import type { Request } from '../game/controls.ts'
import type { Duel } from '../game/duel.ts'
import { enemies as layoutEnemies } from '../game/layout.ts'
import { actions, flaskHealth, maxFlasks, maxFocus } from '../game/moves.ts'
import type { Parish } from '../game/parish.ts'
import {
  ALL_ITEMS,
  AREA_NAMES,
  DEFAULT_EQUIPPED,
  ITEMS,
  ITEM_SVG_ICONS,
  MAX_EQUIP_LOAD,
  STAT_EXPLANATIONS,
  STAT_ICONS,
  compareGrade,
  compareStat,
  equippedWeight,
  findItem,
  loadTier,
  type DeltaDir,
  type EquipSlot,
  type LoreItem,
  type ScalingGrade,
} from './lore.ts'
import { duration, preferences, progress } from './preferences.ts'

export type MenuTab = 'equipment' | 'inventory' | 'status' | 'system'
export type SystemSub = 'session' | 'display' | 'controls'
export type InvFilter = 'all' | 'arms' | 'attire' | 'consumables' | 'keys' | 'remnants'
export type FocusZone = 'bar' | 'subtabs' | 'grid' | 'actions' | 'explain'
export type NavDir = 'up' | 'down' | 'left' | 'right'

export interface MenuAudioHooks {
  onCursorMove?: () => void
  onConfirm?: () => void
  onCancel?: () => void
  onTabSwitch?: () => void
}

const TABS: readonly MenuTab[] = ['equipment', 'inventory', 'status', 'system']
const TAB_LABELS: Record<MenuTab, string> = {
  equipment: 'Equipment',
  inventory: 'Inventory',
  status: 'Status',
  system: 'System',
}
const TAB_ICONS: Record<MenuTab, string> = {
  equipment: STAT_ICONS.tabEquip,
  inventory: STAT_ICONS.tabInv,
  status: STAT_ICONS.tabStatus,
  system: STAT_ICONS.tabSystem,
}

const INV_FILTERS: readonly { id: InvFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'arms', label: 'Weapons' },
  { id: 'attire', label: 'Armor' },
  { id: 'consumables', label: 'Items' },
  { id: 'keys', label: 'Keys' },
  { id: 'remnants', label: 'Remnants' },
]

const SYS_SUBS: readonly SystemSub[] = ['session', 'display', 'controls']

const EQUIP_SLOT_DEFS: readonly {
  slotKey: EquipSlot | 'relic0' | 'relic1' | 'relic2'
  tag: string
  equipSlot?: EquipSlot
  fixedId?: string
}[] = [
  { slotKey: 'rhand', tag: 'R. HAND', equipSlot: 'rhand' },
  { slotKey: 'lhand', tag: 'L. HAND', equipSlot: 'lhand' },
  { slotKey: 'armor', tag: 'ARMOR', equipSlot: 'armor' },
  { slotKey: 'insignia', tag: 'INSIGNIA', equipSlot: 'insignia' },
  { slotKey: 'quick', tag: 'QUICK', equipSlot: 'quick' },
  { slotKey: 'relic0', tag: 'RELIC I', fixedId: 'clue0' },
  { slotKey: 'relic1', tag: 'RELIC II', fixedId: 'clue1' },
  { slotKey: 'relic2', tag: 'RELIC III', fixedId: 'clue2' },
]

const SLOT_TITLES: Record<EquipSlot, string> = {
  rhand: 'Right Hand Armament',
  lhand: 'Left Hand Catalyst',
  armor: 'Attire & Harness',
  insignia: 'Covenant Insignia',
  quick: 'Quick Belt Slot',
}

const SLOT_SHORT_NAMES: Record<string, string> = {
  axe: 'Halligan Axe',
  lantern: 'Parish Lantern',
  flask: 'Crimson Flask',
  badge: 'Bureau Crest',
  sallet: 'Inquisitor Sallet',
  clue0: 'Brass Coupling',
  clue1: 'Stained Glass',
  clue2: 'Bell Wire',
  pike_pole: 'Ash-Hook Pike',
  sledge: 'Breaching Maul',
  thurible: 'St. Jude Censer',
  coat_choir: 'Oilskin Surcoat',
  plate_bell: 'Belfry Plate',
  oil_vial: 'Ash-Salt Phial',
  parish_key: 'Narthex Passkey',
  remnant_fiend: 'Fiend Cinder',
  remnant_bell: 'Bell Clapper',
}

const slotShortName = (item: LoreItem) =>
  SLOT_SHORT_NAMES[item.id] ?? item.name.split(' ').slice(0, 2).join(' ')

const iconStyle = (atlas: 'eq' | 'rl' | 'ar', atlasCell: number) => {
  const cols = atlas === 'ar' ? 3 : 2
  const rows = atlas === 'ar' ? 3 : 2
  const col = atlasCell % cols
  const row = Math.floor(atlasCell / cols)
  const x = cols > 1 ? (col / (cols - 1)) * 100 : 0
  const y = rows > 1 ? (row / (rows - 1)) * 100 : 0
  return `--ic-x:${x}%;--ic-y:${y}%`
}

const iconHtml = (item: LoreItem, cls = '', scope = 'g') => {
  if (item.icon.kind === 'svg') {
    const raw = ITEM_SVG_ICONS[item.icon.id] ?? ''
    const svg = raw.replaceAll('id="', `id="${scope}-`).replaceAll('url(#', `url(#${scope}-`)
    return `<i class="ds-ico ds-ico-svg ${cls}" aria-hidden="true">${svg}</i>`
  }
  const atlasCls = item.icon.atlas === 'rl' ? 'ds-rl' : item.icon.atlas === 'ar' ? 'ds-ar' : 'ds-eq'
  return `<i class="ds-ico ${atlasCls} ${cls}" style="${iconStyle(item.icon.atlas, item.icon.cell)}" aria-hidden="true"></i>`
}

const statIconHtml = (key?: string) =>
  key && STAT_ICONS[key] ? `<i class="ds-st-ico" aria-hidden="true">${STAT_ICONS[key]}</i>` : ''

const deltaClass = (d: DeltaDir) =>
  d === 'up' ? 'ds-val-up' : d === 'down' ? 'ds-val-down' : 'ds-val-same'

const gradeClass = (g: ScalingGrade) =>
  g === 'S' ? 'gr-s' : g === 'A' ? 'gr-a' : g === 'B' || g === 'C' ? 'gr-bc' : 'gr-low'

const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : 0)

export interface DarkSoulsMenuState {
  tab: MenuTab
  sysSub: SystemSub
  invFilter: InvFilter
  selectedId: string
  showLore: boolean
  subActionOpen: boolean
  compactMode: boolean
  explainMode: boolean
  explainIndex: number
  pickerSlot: EquipSlot | null
  focusZone: FocusZone
  equipped: Record<EquipSlot, string>
  consumableCounts: Record<string, number>
}

export function createDarkSoulsMenu(
  root: HTMLElement,
  controlsMarkup: string,
  dispatch: (r: Request) => void,
  onVigilStep: (delta: number) => void,
  getChoice: () => number,
  getCurrentLevel: () => number,
  isInCampaign: () => boolean,
  pa?: Parish,
  onRender?: () => void,
  audioHooks?: MenuAudioHooks,
  onEquipChange?: (equipped: Readonly<Record<EquipSlot, string>>) => void,
  initialEquipped?: Partial<Record<EquipSlot, string>>,
) {
  const initEquipped: Record<EquipSlot, string> = { ...DEFAULT_EQUIPPED }
  if (initialEquipped) {
    for (const slot of Object.keys(DEFAULT_EQUIPPED) as EquipSlot[]) {
      const id = initialEquipped[slot]
      if (id && findItem(id)?.equipSlot === slot) initEquipped[slot] = id
    }
  }
  const state: DarkSoulsMenuState = {
    tab: 'equipment',
    sysSub: 'session',
    invFilter: 'all',
    selectedId: initEquipped.rhand,
    showLore: false,
    subActionOpen: false,
    compactMode: false,
    explainMode: false,
    explainIndex: 0,
    pickerSlot: null,
    focusZone: 'grid',
    equipped: initEquipped,
    consumableCounts: { oil_vial: 3 },
  }

  interface ExplainSlot {
    key: string
    ledger: number
    row: number
    col: number
    cols: number
  }

  let lastDuel: Duel | undefined
  let hitFlashUntil = 0
  let explainItems: ExplainSlot[] = []
  let exLedger = 0
  let exCols = 1
  let exCol = 0
  let ledgerRows: number[] = []
  let preExplainFocus: string | null = null
  let preExplainZone: FocusZone = 'grid'
  let lastRenderView = ''
  let lastRenderItem = ''
  let suppressClickConfirm = false

  const sfx = {
    cursor: () => audioHooks?.onCursorMove?.(),
    confirm: () => audioHooks?.onConfirm?.(),
    cancel: () => audioHooks?.onCancel?.(),
    tab: () => audioHooks?.onTabSwitch?.(),
  }

  const itemCount = (it: LoreItem, d?: Duel): number => {
    if (it.id in state.consumableCounts) return state.consumableCounts[it.id]
    return it.count(pa, d ?? lastDuel)
  }

  const unlockedItems = () => ALL_ITEMS.filter(it => it.unlocked(pa, lastDuel))

  const filteredInventory = (): LoreItem[] =>
    unlockedItems().filter(it => {
      if (state.invFilter === 'all') return true
      if (state.invFilter === 'keys') return it.category === 'keys' || it.category === 'relics'
      return it.category === state.invFilter
    })

  const pickerCandidates = (slot: EquipSlot): LoreItem[] =>
    unlockedItems().filter(it => it.equipSlot === slot)

  const isEquipped = (id: string): boolean => Object.values(state.equipped).includes(id)

  const totalWeight = () => equippedWeight(state.equipped, pa, lastDuel)
  const totalWeightNum = () => parseFloat(totalWeight()) || 0

  const selectedItem = (): LoreItem => {
    const found = findItem(state.selectedId)
    if (found && found.unlocked(pa, lastDuel)) return found
    return ITEMS[0]
  }

  const equippedForItem = (item: LoreItem): LoreItem | null => {
    if (!item.equipSlot) return null
    const eqId = state.equipped[item.equipSlot]
    return findItem(eqId) ?? null
  }

  const isComparing = (item: LoreItem): boolean => {
    if (!item.equipSlot) return false
    return state.equipped[item.equipSlot] !== item.id
  }

  const canDrink = (d?: Duel) => !!d && !d.result && d.hero.flasks > 0 && d.hero.health < 100
  const drinkReason = (d?: Duel) =>
    !d || d.result ? '' : d.hero.flasks <= 0 ? 'Flask Empty' : d.hero.health >= 100 ? 'Health Full' : ''

  const canUseOilVial = (d?: Duel) =>
    (state.consumableCounts.oil_vial ?? 0) > 0 && !!d && !d.result && d.hero.stamina < 100

  const useItemNow = (item: LoreItem, d?: Duel): boolean => {
    if (item.id === 'flask') {
      if (!canDrink(d)) return false
      sfx.confirm()
      dispatch('drinkFlask')
      return true
    }
    if (item.id === 'oil_vial') {
      if (!canUseOilVial(d) || !d) return false
      state.consumableCounts.oil_vial = Math.max(0, (state.consumableCounts.oil_vial ?? 0) - 1)
      d.hero.stamina = Math.min(100, d.hero.stamina + 30)
      sfx.confirm()
      render(d, `[data-ds-item="${item.id}"]`)
      return true
    }
    return false
  }

  const notifyEquip = () => onEquipChange?.({ ...state.equipped })

  const equipItem = (item: LoreItem): boolean => {
    if (!item.equipSlot) return false
    const changed = state.equipped[item.equipSlot] !== item.id
    state.equipped[item.equipSlot] = item.id
    state.selectedId = item.id
    state.pickerSlot = null
    state.focusZone = 'grid'
    sfx.confirm()
    if (changed) notifyEquip()
    render(undefined, state.tab === 'inventory' ? `[data-ds-item="${item.id}"]` : `[data-ds-slot="${item.equipSlot}"]`)
    return true
  }

  // Capture a stable CSS selector for whichever button currently has focus inside root so re-renders never lose focus!
  const focusSelectorOf = (el: Element | null): string | null => {
    if (!el || typeof HTMLElement === 'undefined' || !(el instanceof HTMLElement) || !root.contains(el)) return null
    for (const [key, attr] of [
      ['dsExplainIdx', 'data-ds-explain-idx'],
      ['dsTab', 'data-ds-tab'],
      ['dsSys', 'data-ds-sys'],
      ['dsFilter', 'data-ds-filter'],
      ['dsPick', 'data-ds-pick'],
      ['dsSlot', 'data-ds-slot'],
      ['dsItem', 'data-ds-item'],
      ['dsLore', 'data-ds-lore'],
      ['dsCompact', 'data-ds-compact'],
      ['dsExplain', 'data-ds-explain'],
      ['dsUse', 'data-ds-use'],
      ['dsEquipNow', 'data-ds-equip-now'],
      ['dsVigil', 'data-ds-vigil'],
      ['a', 'data-a'],
    ] as const) {
      const val = el.dataset[key]
      if (val !== undefined) return `[${attr}="${val}"]`
    }
    return null
  }

  const cycleLabel = (d?: Duel) => {
    if (pa) return pa.file.level > 1 ? `NG+${pa.file.level - 1}` : 'NG'
    return `Vigil ${d?.level ?? getCurrentLevel()}`
  }

  const locationLabel = () => {
    if (!pa) return 'St. Jude Practice Chapel'
    return AREA_NAMES[pa.area] ?? 'St. Jude Parish'
  }

  const resetExplainRegistry = () => {
    explainItems = []
    exLedger = 0
    exCols = 1
    exCol = 0
    ledgerRows = []
  }

  const beginExplainSection = (cols: number, ledger = exLedger) => {
    if (exCol > 0) {
      ledgerRows[exLedger] = (ledgerRows[exLedger] ?? 0) + 1
      exCol = 0
    }
    exLedger = ledger
    exCols = cols
    if (ledgerRows[exLedger] === undefined) ledgerRows[exLedger] = 0
  }

  const registerExplain = (key: string): number => {
    if (ledgerRows[exLedger] === undefined) ledgerRows[exLedger] = 0
    const idx = explainItems.length
    explainItems.push({ key, ledger: exLedger, row: ledgerRows[exLedger], col: exCol, cols: exCols })
    exCol++
    if (exCol >= exCols) {
      exCol = 0
      ledgerRows[exLedger]++
    }
    return idx
  }

  const explainRowAttrs = (key: string, extraCls = '') => {
    const idx = registerExplain(key)
    const active = state.explainMode && state.explainIndex === idx
    const cls = `${extraCls ? extraCls + ' ' : ''}ds-ex-item${active ? ' ex-on' : ''}`
    return `class="${cls}" data-explain="${key}" data-ds-explain-idx="${idx}" tabindex="${state.explainMode ? '0' : '-1'}"`
  }

  const renderScalingStrip = (item: LoreItem, base: LoreItem | null, comparing: boolean) => {
    beginExplainSection(4, 0)
    const axes: readonly { key: keyof LoreItem['scaling']; lbl: string; explain: string; icon: string }[] = [
      { key: 'str', lbl: 'STR', explain: 'scaleStr', icon: 'sword' },
      { key: 'dex', lbl: 'DEX', explain: 'scaleDex', icon: 'crit' },
      { key: 'int', lbl: 'INT', explain: 'scaleInt', icon: 'arcane' },
      { key: 'fth', lbl: 'FTH', explain: 'scaleFth', icon: 'flame' },
    ]
    return `<div class="ds-scaling-grid" aria-label="Attribute Scaling">
      ${axes
        .map(ax => {
          const grade = item.scaling[ax.key]
          const delta: DeltaDir = comparing && base ? compareGrade(base.scaling[ax.key], grade) : 'same'
          const valCls = comparing ? deltaClass(delta) : gradeClass(grade)
          const arrow = comparing && base && delta !== 'same' ? `<em class="ds-gr-prev">${base.scaling[ax.key]}→</em>` : ''
          return `<div ${explainRowAttrs(ax.explain, 'ds-scale-cell')} data-delta="${delta}">
            <span class="ds-scale-k">${statIconHtml(ax.icon)}${ax.lbl}</span>
            <b class="ds-grade ${valCls}">${arrow}${grade}</b>
          </div>`
        })
        .join('')}
    </div>`
  }

  const renderComparisonRows = (item: LoreItem, base: LoreItem, d?: Duel) => {
    beginExplainSection(1, 0)
    const a = base.numericStats
    const b = item.numericStats
    const mAxe = d?.axePower ?? 1
    const mBurst = d?.burstPower ?? 1
    const isWeapon = item.equipSlot === 'rhand'
    const isCatalyst = item.equipSlot === 'lhand'
    const isArmor = item.equipSlot === 'armor' || item.equipSlot === 'insignia'
    const isQuick = item.equipSlot === 'quick'

    interface CmpRow {
      label: string
      cur: number
      cand: number
      fmt: (v: number) => string
      lowerBetter?: boolean
      explainKey: string
      icon: string
    }

    const rows: CmpRow[] = []
    if (isWeapon) {
      rows.push(
        { label: 'Physical Atk', cur: Math.round(a.physAtk * mAxe), cand: Math.round(b.physAtk * mAxe), fmt: v => `${v}`, explainKey: 'physAtk', icon: 'sword' },
        { label: 'Fire Atk', cur: Math.round(a.fireAtk * mAxe), cand: Math.round(b.fireAtk * mAxe), fmt: v => `${v}`, explainKey: 'fireAtk', icon: 'flame' },
        { label: 'Backstab Crit', cur: Math.round(a.crit * mAxe), cand: Math.round(b.crit * mAxe), fmt: v => `${v}`, explainKey: 'crit', icon: 'crit' },
        { label: 'Poise Break', cur: a.poiseBreak, cand: b.poiseBreak, fmt: v => `${v}`, explainKey: 'poiseBreak', icon: 'poise' },
        { label: 'Stamina Cost', cur: a.staminaCost, cand: b.staminaCost, fmt: v => `${v}`, lowerBetter: true, explainKey: 'staminaCost', icon: 'stamina' },
        { label: 'Reach (m)', cur: a.reach, cand: b.reach, fmt: v => v.toFixed(2), explainKey: 'reach', icon: 'reach' },
      )
    } else if (isCatalyst) {
      rows.push(
        { label: 'Arcane Beam', cur: Math.round(a.arcaneAtk * mBurst), cand: Math.round(b.arcaneAtk * mBurst), fmt: v => `${v}`, explainKey: 'arcaneAtk', icon: 'arcane' },
        { label: 'Fire Flare', cur: Math.round(a.fireAtk * mBurst), cand: Math.round(b.fireAtk * mBurst), fmt: v => `${v}`, explainKey: 'fireAtk', icon: 'flame' },
        { label: 'Poise Break', cur: a.poiseBreak, cand: b.poiseBreak, fmt: v => `${v}`, explainKey: 'poiseBreak', icon: 'poise' },
        { label: 'Reach (m)', cur: a.reach, cand: b.reach, fmt: v => v.toFixed(1), explainKey: 'reach', icon: 'reach' },
      )
    } else if (isArmor) {
      rows.push(
        { label: 'Physical Def', cur: a.physDef, cand: b.physDef, fmt: v => `${v}`, explainKey: 'physDef', icon: 'shield' },
        { label: 'Flame Def', cur: a.fireDef, cand: b.fireDef, fmt: v => `${v}`, explainKey: 'fireDef', icon: 'flame' },
        { label: 'Flood Def', cur: a.floodDef, cand: b.floodDef, fmt: v => `${v}`, explainKey: 'floodDef', icon: 'flood' },
        { label: 'Poise Rating', cur: a.poise, cand: b.poise, fmt: v => `${v}`, explainKey: 'poise', icon: 'poise' },
      )
    } else if (isQuick) {
      const curHp = base.id === 'flask' ? flaskHealth : 0
      const candHp = item.id === 'flask' ? flaskHealth : 0
      const curSp = base.id === 'oil_vial' ? 30 : 0
      const candSp = item.id === 'oil_vial' ? 30 : 0
      rows.push(
        { label: 'HP Restored', cur: curHp, cand: candHp, fmt: v => (v ? `+${v}` : '0'), explainKey: 'healAmount', icon: 'heart' },
        { label: 'Stamina Surge', cur: curSp, cand: candSp, fmt: v => (v ? `+${v}` : '0'), explainKey: 'sp', icon: 'stamina' },
        { label: 'Carried', cur: itemCount(base, d), cand: itemCount(item, d), fmt: v => `${v}`, explainKey: 'flasks', icon: 'flask' },
      )
    }

    const curLoad = totalWeightNum()
    const candLoad = +(curLoad - a.weight + b.weight).toFixed(1)
    rows.push(
      { label: 'Item Weight', cur: a.weight, cand: b.weight, fmt: v => v.toFixed(1), lowerBetter: true, explainKey: 'weight', icon: 'weight' },
      { label: 'Equip Load', cur: curLoad, cand: candLoad, fmt: v => `${v.toFixed(1)} (${loadTier(v)})`, lowerBetter: true, explainKey: 'equipLoad', icon: 'scale' },
    )

    return `<div class="ds-cmp-banner"><span>COMPARING VS</span><b>${base.name}</b></div>
      <div class="ds-kv-grid ds-cmp-grid">
        ${rows
          .map(r => {
            const dir = compareStat(r.cur, r.cand, r.lowerBetter)
            return `<div ${explainRowAttrs(r.explainKey, 'ds-kv ds-cmp-row')} data-delta="${dir}">
              ${statIconHtml(r.icon)}<span>${r.label}</span>
              <b class="${deltaClass(dir)}">${r.fmt(r.cur)} <i class="ds-arr">→</i> ${r.fmt(r.cand)}</b>
            </div>`
          })
          .join('')}
      </div>`
  }

  const renderCompactDeltaStrip = (item: LoreItem, d?: Duel) => {
    const base = equippedForItem(item)
    const comparing = isComparing(item) && !!base
    if (!comparing || !base) {
      return `<div class="ds-compact-strip">
        <span class="ds-cs-name">${item.name}${isEquipped(item.id) ? ' <em class="ds-eq-pill">EQUIPPED</em>' : ''}</span>
        <span class="ds-cs-sub">${item.shortDescription}</span>
      </div>`
    }
    const chips: string[] = []
    const pushChip = (lbl: string, cur: number, cand: number, lowerBetter = false, fmt = (n: number) => `${n}`) => {
      const dir = compareStat(cur, cand, lowerBetter)
      if (cur === 0 && cand === 0) return
      chips.push(`<span class="ds-delta-chip ${deltaClass(dir)}" data-delta="${dir}">${lbl} ${fmt(cur)}→${fmt(cand)}</span>`)
    }
    const mAxe = d?.axePower ?? 1
    const mBurst = d?.burstPower ?? 1
    if (item.equipSlot === 'rhand') {
      pushChip('PHYS', Math.round(base.numericStats.physAtk * mAxe), Math.round(item.numericStats.physAtk * mAxe))
      pushChip('CRIT', Math.round(base.numericStats.crit * mAxe), Math.round(item.numericStats.crit * mAxe))
      pushChip('POISE', base.numericStats.poiseBreak, item.numericStats.poiseBreak)
    } else if (item.equipSlot === 'lhand') {
      pushChip('ARC', Math.round(base.numericStats.arcaneAtk * mBurst), Math.round(item.numericStats.arcaneAtk * mBurst))
      pushChip('FIRE', Math.round(base.numericStats.fireAtk * mBurst), Math.round(item.numericStats.fireAtk * mBurst))
      pushChip('POISE', base.numericStats.poiseBreak, item.numericStats.poiseBreak)
    } else if (item.equipSlot === 'armor') {
      pushChip('DEF', base.numericStats.physDef, item.numericStats.physDef)
      pushChip('FIRE', base.numericStats.fireDef, item.numericStats.fireDef)
      pushChip('FLOOD', base.numericStats.floodDef, item.numericStats.floodDef)
      pushChip('POISE', base.numericStats.poise, item.numericStats.poise)
    } else if (item.equipSlot === 'quick') {
      pushChip('HP', base.id === 'flask' ? flaskHealth : 0, item.id === 'flask' ? flaskHealth : 0)
      pushChip('SP', base.id === 'oil_vial' ? 30 : 0, item.id === 'oil_vial' ? 30 : 0)
    }
    pushChip('WT', base.numericStats.weight, item.numericStats.weight, true, n => n.toFixed(1))

    return `<div class="ds-compact-strip">
      <span class="ds-cs-name">${item.name}</span>
      <div class="ds-cs-chips">${chips.join('')}</div>
    </div>`
  }

  const renderSidePanel = (d?: Duel) => {
    const emptyInv = state.tab === 'inventory' && filteredInventory().length === 0
    if (emptyInv) {
      const h = d?.hero
      const hpVal = h ? `${Math.ceil(h.health)} / 100` : '100 / 100'
      const spVal = h ? `${Math.round(h.stamina)} / 100` : '100 / 100'
      const fpVal = h ? `${h.focus.toFixed(1)} / ${maxFocus.toFixed(1)}` : `${maxFocus.toFixed(1)} / ${maxFocus.toFixed(1)}`
      const flCap = maxFlasks + (pa ? pa.file.clues & 1 : 0)
      const flVal = `${h?.flasks ?? flCap} / ${flCap}`
      beginExplainSection(2, 0)
      return `<aside class="ds-side" aria-label="Inspection pane">
        <div class="ds-sec-hd"><span>NO ITEM SELECTED</span><span>EMPTY</span></div>
        <div class="ds-lore-box"><p>Nothing recovered under this register yet.</p></div>
        <div class="ds-sec-hd ds-sec-live"><span>LIVE VITALS</span><span data-live="cycle">${cycleLabel(d)}</span></div>
        <div class="ds-kv-grid ds-kv-live">
          <div ${explainRowAttrs('hp', 'ds-kv')}>${statIconHtml('heart')}<span>Vitality HP</span><b data-live="hp">${hpVal}</b></div>
          <div ${explainRowAttrs('sp', 'ds-kv')}>${statIconHtml('stamina')}<span>Stamina</span><b data-live="sp">${spVal}</b></div>
          <div ${explainRowAttrs('fp', 'ds-kv')}>${statIconHtml('eye')}<span>Ghost Focus</span><b data-live="fp">${fpVal}</b></div>
          <div ${explainRowAttrs('flasks', 'ds-kv')}>${statIconHtml('flask')}<span>Tinctures</span><b data-live="fl">${flVal}</b></div>
        </div>
      </aside>`
    }
    const item = selectedItem()
    const base = equippedForItem(item)
    const comparing = isComparing(item) && !!base
    const h = d?.hero
    const hpVal = h ? `${Math.ceil(h.health)} / 100` : '100 / 100'
    const spVal = h ? `${Math.round(h.stamina)} / 100` : '100 / 100'
    const fpVal = h ? `${h.focus.toFixed(1)} / ${maxFocus.toFixed(1)}` : `${maxFocus.toFixed(1)} / ${maxFocus.toFixed(1)}`
    const flCap = maxFlasks + (pa ? pa.file.clues & 1 : 0)
    const flVal = `${h?.flasks ?? flCap} / ${flCap}`
    const axeMult = d?.axePower ?? 1
    const burstMult = d?.burstPower ?? 1
    const eqRhand = findItem(state.equipped.rhand) ?? ITEMS[0]
    const eqLhand = findItem(state.equipped.lhand) ?? ITEMS[1]
    const rRatio = eqRhand.numericStats.physAtk / 118
    const lRatio = eqLhand.numericStats.arcaneAtk / 96

    const modeBadge = state.showLore ? 'ITEM LORE' : comparing ? 'COMPARE' : 'STATISTICS'
    const modeToggleLabel = state.showLore ? 'View Stats' : 'Read Lore'

    const eqBtnHtml =
      item.equipSlot && comparing
        ? `<button type="button" class="ds-mini-btn ds-eq-btn" data-ds-equip-now="${item.id}">Equip ${item.slot}</button>`
        : ''

    const drinkBtnHtml =
      item.id === 'flask' && d && !d.result
        ? `<button type="button" class="ds-mini-btn ds-use-btn" data-ds-use="heal-side" data-live-drink="side"${canDrink(d) ? '' : ' disabled'}>${canDrink(d) ? `Drink Flask (+${flaskHealth})` : drinkReason(d)}</button>`
        : item.id === 'oil_vial' && d && !d.result
          ? `<button type="button" class="ds-mini-btn ds-use-btn" data-ds-use="oil-side" data-live-oil="side"${canUseOilVial(d) ? '' : ' disabled'}>${canUseOilVial(d) ? 'Snap Phial (+30 SP)' : itemCount(item, d) <= 0 ? 'Depleted' : 'Stamina Full'}</button>`
          : ''

    const renderParamsHtml = () => {
      if (comparing && base) return renderComparisonRows(item, base, d)
      beginExplainSection(2, 0)
      return `<div class="ds-kv-grid">
        ${item
          .stats(pa, d)
          .map(r => {
            const val =
              item.id === 'sallet' && r.label === 'Equip Weight'
                ? `${totalWeight()} / ${MAX_EQUIP_LOAD.toFixed(1)}`
                : r.value
            return `<div ${explainRowAttrs(r.explainKey ?? 'keyUtility', `ds-kv${r.highlight ? ' hi' : ''}`)}>${statIconHtml(r.icon)}<span>${r.label}</span><b${r.liveKey ? ` data-live="${r.liveKey}"` : ''}>${val}</b></div>`
          })
          .join('')}
      </div>`
    }

    const content = state.showLore
      ? `<div class="ds-lore-box">
          <div class="ds-lore-eff">${item.shortDescription}</div>
          <div class="ds-rule"></div>
          ${item.lore.map(p => `<p>${p}</p>`).join('')}
        </div>`
      : (() => {
          const scalingHtml = renderScalingStrip(item, base, comparing)
          const paramsHtml = renderParamsHtml()
          beginExplainSection(2, 0)
          return `<div class="ds-stat-section">
            <p class="ds-short-desc">${item.shortDescription}</p>
            <div class="ds-sec-hd"><span>SCALING GRADES</span><span>${item.slot}</span></div>
            ${scalingHtml}
            <div class="ds-sec-hd ds-sec-live"><span>${comparing ? 'STAT COMPARISON' : 'ITEM PARAMETERS'}</span><span>WT ${item.weight}</span></div>
            ${paramsHtml}
            <div class="ds-sec-hd ds-sec-live"><span>LIVE VITALS</span><span data-live="cycle">${cycleLabel(d)}</span></div>
            <div class="ds-kv-grid ds-kv-live">
              <div ${explainRowAttrs('hp', 'ds-kv')}>${statIconHtml('heart')}<span>Vitality HP</span><b data-live="hp">${hpVal}</b></div>
              <div ${explainRowAttrs('sp', 'ds-kv')}>${statIconHtml('stamina')}<span>Stamina</span><b data-live="sp">${spVal}</b></div>
              <div ${explainRowAttrs('fp', 'ds-kv')}>${statIconHtml('eye')}<span>Ghost Focus</span><b data-live="fp">${fpVal}</b></div>
              <div ${explainRowAttrs('flasks', 'ds-kv')}>${statIconHtml('flask')}<span>Tinctures</span><b data-live="fl">${flVal}</b></div>
              <div ${explainRowAttrs('axeRating', 'ds-kv')}>${statIconHtml('sword')}<span>R.Hand Rating</span><b>${Math.round(actions.light.damage * axeMult * rRatio)} / ${Math.round(actions.heavy.damage * axeMult * rRatio)}</b></div>
              <div ${explainRowAttrs('burstRating', 'ds-kv')}>${statIconHtml('arcane')}<span>Catalyst</span><b>${Math.round(actions.burst.damage * burstMult * lRatio)}</b></div>
              <div ${explainRowAttrs('crit', 'ds-kv')}>${statIconHtml('crit')}<span>Backstab</span><b class="ds-amber">${Math.round(eqRhand.numericStats.crit * axeMult)}</b></div>
              <div ${explainRowAttrs('evidence', 'ds-kv')}>${statIconHtml('key')}<span>Evidence</span><b>${pa ? pa.clueCount + ' / 3' : 'DUEL'}</b></div>
            </div>
          </div>`
        })()

    return `<aside class="ds-side" aria-label="Inspection pane">
      <div class="ds-side-top">
        <div class="ds-side-ico">${iconHtml(item, '', 's')}</div>
        <div class="ds-side-meta">
          <div class="ds-side-slot">${item.slot} · ${modeBadge}${isEquipped(item.id) ? ' · <em class="ds-eq-pill">EQUIPPED</em>' : ''}</div>
          <div class="ds-side-name">${item.name}</div>
          <div class="ds-side-sub">${item.subtitle}</div>
        </div>
      </div>
      <div class="ds-side-bar">
        <button type="button" class="ds-mini-btn${state.showLore ? ' on' : ''}" data-ds-lore="side"><kbd class="K">F</kbd><kbd class="O" data-mb="heal">X</kbd> ${modeToggleLabel}</button>
        <button type="button" class="ds-mini-btn${state.explainMode ? ' on' : ''}" data-ds-explain="side"><kbd class="K">H</kbd><kbd class="O" data-mb="back">View</kbd> Explain</button>
        ${eqBtnHtml}
        ${drinkBtnHtml}
      </div>
      ${content}
    </aside>`
  }

  const renderEquipPickerPane = (slot: EquipSlot, d?: Duel) => {
    const candidates = pickerCandidates(slot)
    const sel = selectedItem()
    const cells = Math.max(8, Math.ceil(candidates.length / 4) * 4)
    let grid = ''
    for (let i = 0; i < cells; i++) {
      const it = candidates[i]
      if (it) {
        const active = sel.id === it.id
        const eq = state.equipped[slot] === it.id
        const cnt = itemCount(it, d)
        grid += `<button type="button" class="ds-slot ds-pick-slot${active ? ' sel' : ''}${eq ? ' is-eq' : ''}" data-ds-pick="${it.id}" data-ds-item="${it.id}"${active ? ' autofocus' : ''}>
          <span class="ds-slot-tag">${eq ? 'EQUIPPED' : it.slot}</span>
          <span class="ds-slot-art">${iconHtml(it)}</span>
          <span class="ds-slot-lbl">${slotShortName(it)}</span>
          ${it.id === 'flask' ? `<span class="ds-cnt" data-live="fl-cnt">${cnt}</span>` : it.id === 'oil_vial' ? `<span class="ds-cnt" data-live="ov-cnt">${cnt}</span>` : it.equipSlot === 'lhand' ? `<span class="ds-cnt" data-live="fp-cnt">${cnt}</span>` : cnt > 1 ? `<span class="ds-cnt">${cnt}</span>` : ''}
        </button>`
      } else {
        grid += `<div class="ds-slot ds-slot-empty" aria-hidden="true"><i class="ds-empty-mark">·</i></div>`
      }
    }

    return `<div class="ds-pane">
      <div class="ds-pane-hd">
        <span>HARD-SWAP · ${SLOT_TITLES[slot].toUpperCase()}</span>
        <span>LOAD ${totalWeight()} / ${MAX_EQUIP_LOAD.toFixed(1)}</span>
      </div>
      <div class="ds-equip-grid ds-picker-grid">${grid}</div>
      ${
        state.compactMode
          ? renderCompactDeltaStrip(sel, d)
          : `<div class="ds-eff-strip">
              <span class="ds-eff-k">${sel.name}</span>
              <span class="ds-eff-v">${sel.effect(pa, d)}</span>
            </div>
            <div class="ds-sub-actions">
              <button type="button" class="ds-cmd ds-cmd-eq" data-ds-equip-now="${sel.id}">Confirm Swap</button>
              <button type="button" class="ds-cmd" data-ds-lore="main"><kbd class="K">F</kbd><kbd class="O" data-mb="heal">X</kbd> ${state.showLore ? 'Show Stats' : 'Read Lore'}</button>
              <button type="button" class="ds-cmd" data-ds-cancel-pick="1">Back to Loadout</button>
            </div>`
      }
    </div>`
  }

  const renderLoadoutBar = () => {
    const wt = totalWeightNum()
    const pctLoad = Math.min(100, Math.max(0, (wt / MAX_EQUIP_LOAD) * 100))
    const tier = loadTier(wt)
    const tierCls = tier === 'Fast' ? 'tier-fast' : tier === 'Heavy' ? 'tier-heavy' : 'tier-mid'
    const armor = findItem(state.equipped.armor) ?? ITEMS[4]
    const insignia = findItem(state.equipped.insignia) ?? ITEMS[3]
    const poise = armor.numericStats.poise + insignia.numericStats.poise
    const fireDef = armor.numericStats.fireDef + insignia.numericStats.fireDef
    return `<div class="ds-load-panel" aria-label="Equip Load Summary">
      <div class="ds-load-top">
        <span class="ds-load-k">EQUIP LOAD RATIO</span>
        <span class="ds-load-v"><b>${totalWeight()}</b> / ${MAX_EQUIP_LOAD.toFixed(1)} · <em class="ds-load-tier ${tierCls}">${tier.toUpperCase()} ROLL</em></span>
      </div>
      <div class="ds-load-track" aria-hidden="true">
        <i class="ds-load-fill ${tierCls}" style="width:${pctLoad.toFixed(1)}%"></i>
        <span class="ds-load-tick" style="left:30%"></span>
        <span class="ds-load-tick" style="left:70%"></span>
      </div>
      <div class="ds-load-meta">
        <span>POISE <b>${poise}</b></span>
        <span>PHYS DEF <b>${armor.numericStats.physDef}</b></span>
        <span>FLAME DEF <b>${fireDef}</b></span>
        <span>FLOOD DEF <b>${armor.numericStats.floodDef}</b></span>
      </div>
    </div>`
  }

  const renderEquipmentPane = (d?: Duel) => {
    if (state.pickerSlot) return renderEquipPickerPane(state.pickerSlot, d)
    const sel = selectedItem()

    return `<div class="ds-pane">
      <div class="ds-pane-hd"><span>EQUIPPED ARMS, ATTIRE &amp; CASE RELICS</span><span>LOAD ${totalWeight()} / ${MAX_EQUIP_LOAD.toFixed(1)}</span></div>
      <div class="ds-equip-grid">
        ${EQUIP_SLOT_DEFS.map(def => {
          const id = def.equipSlot ? state.equipped[def.equipSlot] : def.fixedId!
          const it = findItem(id)!
          const has = it.unlocked(pa, d)
          const active = sel.id === it.id
          const cnt = itemCount(it, d)
          const swappable = !!def.equipSlot && pickerCandidates(def.equipSlot).length > 1
          return `<button type="button" class="ds-slot${active ? ' sel' : ''}${has ? '' : ' locked'}" data-ds-slot="${def.slotKey}" data-ds-item="${it.id}"${active ? ' autofocus' : ''}${!has ? ' disabled' : ''}>
            <span class="ds-slot-tag">${def.tag}${swappable ? ' <i class="ds-swap-mark" aria-hidden="true">↔</i>' : ''}</span>
            <span class="ds-slot-art">${has ? iconHtml(it) : '<i class="ds-empty-mark">◇</i>'}</span>
            <span class="ds-slot-lbl">${has ? slotShortName(it) : 'Unrecovered'}</span>
            ${has && it.id === 'flask' ? `<span class="ds-cnt" data-live="fl-cnt">${cnt}</span>` : has && it.id === 'oil_vial' ? `<span class="ds-cnt" data-live="ov-cnt">${cnt}</span>` : has && it.equipSlot === 'lhand' ? `<span class="ds-cnt" data-live="fp-cnt">${cnt}</span>` : has && cnt > 1 ? `<span class="ds-cnt">${cnt}</span>` : ''}
          </button>`
        }).join('')}
      </div>
      ${
        state.compactMode
          ? renderCompactDeltaStrip(sel, d)
          : `${renderLoadoutBar()}
            <div class="ds-eff-strip">
              <span class="ds-eff-k">${sel.name}</span>
              <span class="ds-eff-v">${sel.effect(pa, d)}</span>
            </div>
            <div class="ds-sub-actions">
              ${sel.equipSlot && pickerCandidates(sel.equipSlot).length > 1 ? `<button type="button" class="ds-cmd ds-cmd-eq" data-ds-open-pick="${sel.equipSlot}">Swap ${sel.slot}</button>` : ''}
              <button type="button" class="ds-cmd" data-ds-lore="main"><kbd class="K">F</kbd><kbd class="O" data-mb="heal">X</kbd> ${state.showLore ? 'Show Numerical Stats' : 'Inspect Item Lore'}</button>
              ${sel.id === 'flask' && d && !d.result ? `<button type="button" class="ds-cmd ds-cmd-hi" data-ds-use="heal" data-live-drink="main"${canDrink(d) ? '' : ' disabled'}>${canDrink(d) ? 'Use Tincture Now' : drinkReason(d)}</button>` : ''}
              ${sel.id === 'oil_vial' && d && !d.result ? `<button type="button" class="ds-cmd ds-cmd-hi" data-ds-use="oil" data-live-oil="main"${canUseOilVial(d) ? '' : ' disabled'}>${canUseOilVial(d) ? 'Snap Ash-Salt Phial' : itemCount(sel, d) <= 0 ? 'Depleted' : 'Stamina Full'}</button>` : ''}
              <button type="button" class="ds-cmd" data-a="pause">Close Pack</button>
            </div>`
      }
    </div>`
  }

  const renderInventoryPane = (d?: Duel) => {
    const list = filteredInventory()
    const cells = Math.max(15, Math.ceil(list.length / 5) * 5)
    let sel = selectedItem()
    if (list.length && !list.some(x => x.id === sel.id)) {
      sel = list[0]
      state.selectedId = sel.id
    }

    let grid = ''
    for (let i = 0; i < cells; i++) {
      const it = list[i]
      if (it) {
        const active = sel.id === it.id
        const eq = isEquipped(it.id)
        const cnt = itemCount(it, d)
        const liveAttr = it.id === 'flask' ? ' data-live="fl-cnt"' : it.id === 'oil_vial' ? ' data-live="ov-cnt"' : it.equipSlot === 'lhand' ? ' data-live="fp-cnt"' : ''
        grid += `<button type="button" class="ds-cell${active ? ' sel' : ''}${eq ? ' is-eq' : ''}" data-ds-item="${it.id}"${active ? ' autofocus' : ''}>
          ${iconHtml(it)}
          ${eq ? '<span class="ds-cell-eq" aria-label="Equipped">E</span>' : ''}
          <span class="ds-cell-cnt"${liveAttr}>${cnt}</span>
        </button>`
      } else {
        grid += `<div class="ds-cell empty" aria-hidden="true"></div>`
      }
    }

    return `<div class="ds-pane">
      <div class="ds-subtabs-bar">
        <span class="ds-bumper-hint" aria-hidden="true"><kbd class="K">Q</kbd><kbd class="O" data-mb="lb">LB</kbd></span>
        <div class="ds-subtabs" role="tablist">
          ${INV_FILTERS.map(
            f =>
              `<button type="button" role="tab" aria-selected="${state.invFilter === f.id}" class="ds-subtab${state.invFilter === f.id ? ' on' : ''}" data-ds-filter="${f.id}">${f.label}</button>`,
          ).join('')}
        </div>
        <span class="ds-bumper-hint" aria-hidden="true"><kbd class="K">E</kbd><kbd class="O" data-mb="rb">RB</kbd></span>
      </div>
      <div class="ds-inv-grid">${grid}</div>
      ${
        list.length === 0
          ? `<div class="ds-eff-strip"><span class="ds-eff-k">Empty Register</span><span class="ds-eff-v">No items held in this category</span></div>`
          : state.compactMode
            ? renderCompactDeltaStrip(sel, d)
            : `<div class="ds-eff-strip">
                <span class="ds-eff-k">${sel.name}</span>
                <span class="ds-eff-v">${sel.effect(pa, d)}</span>
              </div>
              <div class="ds-sub-actions">
                ${sel.equipSlot && !isEquipped(sel.id) ? `<button type="button" class="ds-cmd ds-cmd-eq" data-ds-equip-now="${sel.id}">Equip ${sel.slot}</button>` : ''}
                <button type="button" class="ds-cmd" data-ds-lore="main"><kbd class="K">F</kbd><kbd class="O" data-mb="heal">X</kbd> ${state.showLore ? 'Show Numerical Stats' : 'Read Lore Entry'}</button>
                ${sel.id === 'flask' && d && !d.result ? `<button type="button" class="ds-cmd ds-cmd-hi" data-ds-use="heal" data-live-drink="main"${canDrink(d) ? '' : ' disabled'}>${canDrink(d) ? 'Use Item' : drinkReason(d)}</button>` : ''}
                ${sel.id === 'oil_vial' && d && !d.result ? `<button type="button" class="ds-cmd ds-cmd-hi" data-ds-use="oil" data-live-oil="inv"${canUseOilVial(d) ? '' : ' disabled'}>${canUseOilVial(d) ? 'Snap Phial' : itemCount(sel, d) <= 0 ? 'Depleted' : 'Stamina Full'}</button>` : ''}
                <button type="button" class="ds-cmd" data-a="pause">Close Pack</button>
              </div>`
      }
    </div>`
  }

  const renderStatusPane = (d?: Duel) => {
    const h = d?.hero
    const lv = d?.level ?? 1
    const axeMult = d?.axePower ?? 1
    const burstMult = d?.burstPower ?? 1
    const clues = pa?.clueCount ?? 0
    const timeStr = duration(pa ? pa.file.elapsed : d?.elapsed ?? 0)
    const deaths = pa?.file.deaths ?? 0
    const flCap = maxFlasks + (pa ? pa.file.clues & 1 : 0)
    const dmgScale = Math.round((1 + 0.1 * (lv - 1)) * 100)
    const foeStats = (base: number, regular: boolean) => base + (lv - 1) * (regular ? Math.round(base * 0.2) : 145)

    const armor = findItem(state.equipped.armor) ?? ITEMS[4]
    const rhand = findItem(state.equipped.rhand) ?? ITEMS[0]
    const lhand = findItem(state.equipped.lhand) ?? ITEMS[1]
    const rRatio = rhand.numericStats.physAtk / 118
    const lRatio = lhand.numericStats.arcaneAtk / 96
    const weightStr = totalWeight()
    const tier = loadTier(totalWeightNum())

    const threats = [
      { name: layoutEnemies.road.name, hp: foeStats(108, true), alive: pa ? pa.alive('road') : false },
      { name: layoutEnemies.east.name, hp: foeStats(235, true), alive: pa ? pa.alive('east') : false },
      { name: layoutEnemies.west.name, hp: foeStats(220, true), alive: pa ? pa.alive('west') : false },
      { name: layoutEnemies.fiend.name, hp: foeStats(680, false), alive: pa ? pa.alive('fiend') : !d?.result },
      { name: layoutEnemies.bell.name, hp: foeStats(860, false), alive: pa ? pa.alive('bell') : false },
    ]

    beginExplainSection(1, 0)
    const recTop = `<div ${explainRowAttrs('order', 'ds-kv')}>${statIconHtml('shield')}<span>Order</span><b>Houston Arson Bureau</b></div>
          <div ${explainRowAttrs('area', 'ds-kv')}>${statIconHtml('eye')}<span>Current Zone</span><b data-live="area">${locationLabel()}</b></div>
          <div ${explainRowAttrs('lantern', 'ds-kv')}>${statIconHtml('arcane')}<span>Check-Lantern</span><b>${pa ? pa.rested : 'Practice Arena'}</b></div>
          <div ${explainRowAttrs('elapsed', 'ds-kv')}>${statIconHtml('stamina')}<span>Elapsed Vigil</span><b data-live="time">${timeStr}</b></div>
          <div ${explainRowAttrs('deaths', 'ds-kv')}>${statIconHtml('heart')}<span>Deaths</span><b>${deaths}</b></div>
          <div ${explainRowAttrs('evidence', 'ds-kv')}>${statIconHtml('key')}<span>Evidence Logged</span><b class="ds-amber">${clues} / 3</b></div>`
    beginExplainSection(2, 0)
    const recAttrs = `<div ${explainRowAttrs('vitality', 'ds-kv')}>${statIconHtml('heart')}<span>Vitality</span><b>20</b></div>
            <div ${explainRowAttrs('endurance', 'ds-kv')}>${statIconHtml('stamina')}<span>Endurance</span><b>22</b></div>
            <div ${explainRowAttrs('might', 'ds-kv')}>${statIconHtml('sword')}<span>Might</span><b>${18 + (pa && pa.file.clues & 2 ? 5 : 0)}</b></div>
            <div ${explainRowAttrs('dexterity', 'ds-kv')}>${statIconHtml('crit')}<span>Dexterity</span><b>15</b></div>
            <div ${explainRowAttrs('attunement', 'ds-kv')}>${statIconHtml('arcane')}<span>Attunement</span><b>${14 + (pa && pa.file.clues & 4 ? 6 : 0)}</b></div>
            <div ${explainRowAttrs('resolve', 'ds-kv')}>${statIconHtml('flame')}<span>Resolve</span><b>${16 + (pa && pa.file.clues & 1 ? 4 : 0)}</b></div>
            <div ${explainRowAttrs('poise', 'ds-kv')}>${statIconHtml('poise')}<span>Poise</span><b>${armor.numericStats.poise}</b></div>
            <div ${explainRowAttrs('scaleStr', 'ds-kv')}>${statIconHtml('scale')}<span>R.Hand Scale</span><b>${rhand.scaling.str}/${rhand.scaling.dex}/${rhand.scaling.int}/${rhand.scaling.fth}</b></div>`
    beginExplainSection(1, 1)
    const combatRows = `<div ${explainRowAttrs('hp', 'ds-kv')}>${statIconHtml('heart')}<span>Health</span><b data-live="hp">${h ? Math.ceil(h.health) : 100} / 100</b></div>
          <div ${explainRowAttrs('sp', 'ds-kv')}>${statIconHtml('stamina')}<span>Stamina (31/s)</span><b data-live="sp">${h ? Math.round(h.stamina) : 100} / 100</b></div>
          <div ${explainRowAttrs('fp', 'ds-kv')}>${statIconHtml('eye')}<span>Ghost-Flame Focus</span><b data-live="fp">${h ? h.focus.toFixed(1) : '2.0'} / ${maxFocus.toFixed(1)}</b></div>
          <div ${explainRowAttrs('flasks', 'ds-kv')}>${statIconHtml('flask')}<span>Crimson Flasks (+${flaskHealth})</span><b data-live="fl">${h?.flasks ?? flCap} / ${flCap}</b></div>
          <div ${explainRowAttrs('axeRating', 'ds-kv')}>${statIconHtml('sword')}<span>Light / Return / Cleave</span><b>${Math.round(29 * axeMult * rRatio)} / ${Math.round(34 * axeMult * rRatio)} / ${Math.round(45 * axeMult * rRatio)}</b></div>
          <div ${explainRowAttrs('crit', 'ds-kv')}>${statIconHtml('crit')}<span>Heavy / Backstab</span><b class="ds-amber">${Math.round(68 * axeMult * rRatio)} / ${Math.round(rhand.numericStats.crit * axeMult)}</b></div>
          <div ${explainRowAttrs('burstRating', 'ds-kv')}>${statIconHtml('arcane')}<span>Lantern Beam / Splash</span><b>${Math.round(54 * burstMult * lRatio)} / ${Math.round(27 * burstMult * lRatio)}</b></div>
          <div ${explainRowAttrs('equipLoad', 'ds-kv')}>${statIconHtml('weight')}<span>Equip Weight</span><b>${weightStr} / ${MAX_EQUIP_LOAD.toFixed(1)} (${tier})</b></div>
          <div ${explainRowAttrs('physDef', 'ds-kv')}>${statIconHtml('shield')}<span>Defenses (Phys/Fire/Flood)</span><b>${armor.numericStats.physDef} / ${armor.numericStats.fireDef} / ${armor.numericStats.floodDef}</b></div>
          <div ${explainRowAttrs('scaleInt', 'ds-kv')}>${statIconHtml('scale')}<span>L.Hand Scale</span><b>${lhand.scaling.str}/${lhand.scaling.dex}/${lhand.scaling.int}/${lhand.scaling.fth}</b></div>`

    return `<div class="ds-status-full">
      <div class="ds-status-cols">
        <section class="ds-ledger">
          <div class="ds-sec-hd"><span class="ds-sec-with-crest"><i class="ds-status-crest" aria-hidden="true"></i>INVESTIGATOR RECORD</span><span>${cycleLabel(d)}</span></div>
          ${recTop}
          <div class="ds-sec-hd ds-sec-live"><span>ATTRIBUTES</span><span>LVL ${12 + clues * 4 + (lv - 1) * 3}</span></div>
          <div class="ds-kv-grid">
            ${recAttrs}
          </div>
        </section>

        <section class="ds-ledger">
          <div class="ds-sec-hd"><span>LIVE COMBAT PARAMETERS</span><span>120 HZ</span></div>
          ${combatRows}
        </section>

        <section class="ds-ledger">
          <div class="ds-sec-hd"><span>PARISH THREAT LEDGER</span><span>SPD ${(d?.attackSpeed ?? 1).toFixed(2)}x · DMG ${dmgScale}%</span></div>
          <div class="ds-threat-tbl">
            <div class="ds-th-row ds-th-hd"><span>Entity</span><span>Max HP</span><span>State</span></div>
            ${threats
              .map(
                t =>
                  `<div class="ds-th-row"><span>${t.name}</span><b>${t.hp}</b><span class="${t.alive ? 'st-live' : 'st-dead'}">${pa ? (t.alive ? 'ACTIVE' : 'SLAIN') : t.name === 'Ash Fiend' ? 'DUEL' : '—'}</span></div>`,
              )
              .join('')}
          </div>
          <div class="ds-sub-actions ds-status-actions">
            <button type="button" class="ds-cmd${state.explainMode ? ' on' : ''}" data-ds-explain="status"><kbd class="K">H</kbd><kbd class="O" data-mb="back">View</kbd> Explain Stats</button>
            <button type="button" class="ds-cmd" data-a="pause" autofocus>Close Ledger</button>
          </div>
        </section>
      </div>
    </div>`
  }

  const renderSystemPane = () => {
    const inRun = isInCampaign()
    const choice = getChoice()
    const cur = getCurrentLevel()
    const unlocked = progress.unlocked
    const diff = !pa && choice !== cur
    const nextRunLabel = pa && pa.file.level > 1 ? 'Start NG+' + pa.file.level : 'New Game Plus'

    const subNav = `<div class="ds-subtabs-bar">
      <span class="ds-bumper-hint" aria-hidden="true"><kbd class="K">Q</kbd><kbd class="O" data-mb="lb">LB</kbd></span>
      <div class="ds-subtabs" role="tablist">
        <button type="button" role="tab" aria-selected="${state.sysSub === 'session'}" class="ds-subtab${state.sysSub === 'session' ? ' on' : ''}" data-ds-sys="session">Session</button>
        <button type="button" role="tab" aria-selected="${state.sysSub === 'display'}" class="ds-subtab${state.sysSub === 'display' ? ' on' : ''}" data-ds-sys="display">Display &amp; Physics</button>
        <button type="button" role="tab" aria-selected="${state.sysSub === 'controls'}" class="ds-subtab${state.sysSub === 'controls' ? ' on' : ''}" data-ds-sys="controls">Bindings</button>
      </div>
      <span class="ds-bumper-hint" aria-hidden="true"><kbd class="K">E</kbd><kbd class="O" data-mb="rb">RB</kbd></span>
    </div>`

    let body = ''
    if (state.sysSub === 'session') {
      body = `<div class="ds-sys-list">
        <button type="button" class="ds-sys-btn primary" data-a="start" autofocus><span>${pa ? (inRun ? 'Return to Parish' : 'Enter Parish') : !diff && inRun ? 'Return to Duel' : 'Begin Vigil ' + choice}</span><kbd class="K">Esc</kbd><kbd class="O" data-mb="start">A</kbd></button>
        ${inRun && !diff ? `<button type="button" class="ds-sys-btn" data-a="retry"><span>${pa ? 'Respawn at Last Lantern' : 'Restart Vigil'}</span><kbd class="K">R</kbd></button>` : ''}
        <button type="button" class="ds-sys-btn" data-a="mode"><span>${pa ? 'Switch to Practice Duel' : 'Return to St. Jude Parish'}</span><span>MODE</span></button>
        ${
          !pa && unlocked > 1
            ? `<div class="ds-vigil-row">
                <span>Practice Vigil</span>
                <div class="ds-vigil-ctrl">
                  <button type="button" data-ds-vigil="-1" aria-label="Previous vigil">‹</button>
                  <b>Vigil ${choice} / ${unlocked}</b>
                  <button type="button" data-ds-vigil="1" aria-label="Next vigil">›</button>
                </div>
              </div>`
            : ''
        }
        ${pa?.file.bell ? `<button type="button" class="ds-sys-btn amber" data-a="plus"><span>${nextRunLabel}</span><span>CYCLE</span></button>` : ''}
        <button type="button" class="ds-sys-btn danger" data-a="wipe"><span>Delete All Saved Progress</span><span>WIPE</span></button>
      </div>`
    } else if (state.sysSub === 'display') {
      const scaleLabels: Record<typeof preferences.retroScale, string> = {
        '480p': '480p (PS2 Retro)',
        '540p': '540p (Neo-Retro)',
        '720p': '720p (Early PS3)',
        native: 'Native',
      }
      body = `<div class="ds-sys-list">
        <button type="button" class="ds-sys-btn" data-a="retroScale" autofocus><span>Internal Render Scale</span><b>${scaleLabels[preferences.retroScale]}</b></button>
        <button type="button" class="ds-sys-btn" data-a="dither"><span>4×4 Bayer Dither &amp; Banding</span><b>${preferences.dither ? 'On (15-bit)' : 'Off'}</b></button>
        <button type="button" class="ds-sys-btn" data-a="ragdolls"><span>Corpse Physics</span><b>${preferences.ragdolls ? 'Havok-Style Ragdoll' : 'Classic Pose'}</b></button>
        <button type="button" class="ds-sys-btn" data-a="quality"><span>Shadow &amp; Fog Detail</span><b>${preferences.low ? 'Low' : 'High'}</b></button>
        <button type="button" class="ds-sys-btn" data-a="solsticeVigil"><span>Solstice Vigil</span><b>${preferences.solsticeVigil ? 'Ash-Snow &amp; Candlelight' : 'Storm Rain'}</b></button>
        <button type="button" class="ds-sys-btn" data-a="motion"><span>Camera Motion</span><b>${preferences.reduced ? 'Reduced' : 'Full'}</b></button>
        <button type="button" class="ds-sys-btn" data-a="mute"><span>Parish Audio</span><b>${preferences.muted ? 'Muted' : 'Active'}</b></button>
        ${document.fullscreenEnabled ? `<button type="button" class="ds-sys-btn" data-a="fullscreen"><span>Display Viewport</span><b>${document.fullscreenElement ? 'Exit Fullscreen' : 'Fullscreen'}</b></button>` : ''}
        <button type="button" class="ds-sys-btn" data-a="pause"><span>Close Menu</span><kbd class="K">Esc</kbd><kbd class="O" data-mb="roll">B</kbd></button>
      </div>`
    } else {
      body = `<div class="ds-controls-wrap">${controlsMarkup}
        <div class="ds-sub-actions" style="margin-top:.65em">
          <button type="button" class="ds-cmd" data-a="pause" autofocus>Close Menu</button>
        </div>
      </div>`
    }

    return `<div class="ds-pane">${subNav}${body}</div>`
  }

  const renderSystemSide = () => {
    beginExplainSection(1, 0)
    const cv = document.getElementById('game') as HTMLCanvasElement | null
    const resStr = cv ? `${cv.width} × ${cv.height}` : '540p'
    return `<aside class="ds-side" aria-label="System telemetry">
      <div class="ds-sec-hd"><span>DISPLAY &amp; SIMULATION</span><span>ST. JUDE</span></div>
      <div ${explainRowAttrs('renderScale', 'ds-kv')}><span>Internal Buffer</span><b>${resStr}</b></div>
      <div ${explainRowAttrs('renderScale', 'ds-kv')}><span>Resolution Preset</span><b class="ds-amber">${preferences.retroScale.toUpperCase()}</b></div>
      <div ${explainRowAttrs('dither', 'ds-kv')}><span>Color Quantization</span><b>${preferences.dither ? '4×4 Bayer · 15-bit' : 'Smooth Filmic'}</b></div>
      <div ${explainRowAttrs('dither', 'ds-kv')}><span>Material Profile</span><b>De-PBR · Weighted Normals</b></div>
      <div ${explainRowAttrs('ragdolls', 'ds-kv')}><span>Corpse Physics</span><b class="ds-amber">${preferences.ragdolls ? 'crashcat 60Hz Ragdoll' : 'Animated Collapse'}</b></div>
      <div ${explainRowAttrs('combatTick', 'ds-kv')}><span>Combat Tick</span><b>120 Hz Fixed Step</b></div>
      <div ${explainRowAttrs('pausePolicy', 'ds-kv')}><span>Menu Pause Policy</span><b class="ds-amber">Disabled (Live World)</b></div>
      <div ${explainRowAttrs('shadowMap', 'ds-kv')}><span>Shadow Map</span><b>${preferences.low ? '1024² PCF' : '2048² PCF'}</b></div>
      <div class="ds-sec-hd ds-sec-live"><span>VIGIL WARNING</span><span>LIVE WORLD</span></div>
      <div class="ds-lore-box ds-notice-text">
        <p>Opening your pack or ledger does not stay the hand of any creature in the parish. Listen for footsteps, iron chains, and the flare of glass behind the veil.</p>
      </div>
    </aside>`
  }

  const renderExplanationBox = () => {
    if (!state.explainMode) return ''
    const key = explainItems[state.explainIndex]?.key ?? 'pausePolicy'
    const entry = STAT_EXPLANATIONS[key] ?? {
      label: 'Parameter',
      desc: 'Tactical parameter governing the investigator inside St. Jude Parish.',
    }
    return `<div class="ds-explain-box" role="status" aria-live="polite">
      <span class="ds-ex-badge">EXPLANATION</span>
      <strong class="ds-ex-title">${entry.label}</strong>
      <span class="ds-ex-sep">—</span>
      <span class="ds-ex-desc">${entry.desc}</span>
      <span class="ds-ex-cnt">${explainItems.length ? `${state.explainIndex + 1}/${explainItems.length}` : ''}</span>
    </div>`
  }

  function render(d?: Duel, preferredFocus?: string | null) {
    lastDuel = d ?? lastDuel
    const curDuel = lastDuel
    const h = curDuel?.hero
    const hpStr = h ? `${Math.ceil(h.health)}/100` : '100/100'
    const spStr = h ? `${Math.round(h.stamina)}` : '100'
    const flCap = maxFlasks + (pa ? pa.file.clues & 1 : 0)
    const flStr = `${h?.flasks ?? flCap}`

    const canCompact = state.tab === 'equipment' || state.tab === 'inventory'
    const compactActive = state.compactMode && canCompact
    const showItemSide = !compactActive && (state.tab === 'equipment' || state.tab === 'inventory')
    const showSysSide = state.tab === 'system' && state.sysSub !== 'controls'
    const hadFocusInside = root.contains(document.activeElement)
    const restoreSel = preferredFocus !== undefined ? preferredFocus : focusSelectorOf(document.activeElement)
    const inHitFlash = hitFlashUntil > nowMs()

    // Preserve scroll position across same-view re-renders (e.g., mouseover comparison on compact heights)
    const viewKey = `${state.tab}:${state.invFilter}:${state.sysSub}:${state.pickerSlot ?? ''}:${compactActive ? 'c' : 'f'}:${state.showLore ? 'l' : 's'}`
    const prevMainScroll = viewKey === lastRenderView ? (root.querySelector<HTMLElement>('.ds-main')?.scrollTop ?? 0) : 0
    const prevLoreScroll =
      viewKey === lastRenderView && state.selectedId === lastRenderItem
        ? (root.querySelector<HTMLElement>('.ds-lore-box')?.scrollTop ?? 0)
        : 0
    lastRenderView = viewKey
    lastRenderItem = state.selectedId

    // Reset explain registry before building DOM
    resetExplainRegistry()

    const mainHtml =
      state.tab === 'equipment'
        ? renderEquipmentPane(curDuel)
        : state.tab === 'inventory'
          ? renderInventoryPane(curDuel)
          : state.tab === 'status'
            ? renderStatusPane(curDuel)
            : renderSystemPane()

    const sideHtml = showItemSide ? renderSidePanel(curDuel) : showSysSide ? renderSystemSide() : ''

    if (state.explainMode) {
      if (explainItems.length === 0) {
        state.explainIndex = 0
      } else {
        state.explainIndex = ((state.explainIndex % explainItems.length) + explainItems.length) % explainItems.length
      }
    }

    // Toggle panel compact positioning class on parent #panel dialog and body HUD-visibility sync
    root.parentElement?.classList?.toggle('ds-is-compact', compactActive)
    if (typeof document !== 'undefined') document.body?.classList?.toggle('ds-menu-compact', compactActive)

    const hasSubtabs = state.tab === 'inventory' || state.tab === 'system'
    const selForHint = selectedItem()
    const compactConfirmLabel = state.pickerSlot
      ? 'Equip'
      : state.tab === 'inventory'
        ? selForHint.equipSlot && !isEquipped(selForHint.id)
          ? 'Equip'
          : selForHint.usable
            ? 'Use'
            : 'Lore'
        : 'Swap'

    root.innerHTML = `<div class="ds-shell${inHitFlash ? ' ds-hit' : ''}${compactActive ? ' ds-compact' : ''}${state.explainMode ? ' ds-explaining' : ''}">
      <header class="ds-ribbon">
        <div class="ds-tabs" role="tablist">
          <span class="ds-crest-mini" aria-hidden="true"></span>
          <span class="ds-cat-hint" aria-hidden="true"><kbd class="K">[</kbd><kbd class="O" data-mb="lt">LT</kbd></span>
          ${TABS.map(
            t =>
              `<button type="button" role="tab" aria-selected="${state.tab === t}" class="ds-tab${state.tab === t ? ' on' : ''}" data-ds-tab="${t}"><i class="ds-tab-ico" aria-hidden="true">${TAB_ICONS[t]}</i><span>${TAB_LABELS[t]}</span></button>`,
          ).join('')}
          <span class="ds-cat-hint" aria-hidden="true"><kbd class="K">]</kbd><kbd class="O" data-mb="rt">RT</kbd></span>
        </div>
        <div class="ds-live-strip">
          ${canCompact ? `<button type="button" class="ds-compact-btn${compactActive ? ' on' : ''}" data-ds-compact="1"><kbd class="K">Tab</kbd><kbd class="O" data-mb="lock">RS</kbd> ${compactActive ? 'Full View' : 'Simple View'}</button>` : ''}
          ${
            compactActive
              ? ''
              : `<span class="ds-live-loc" data-live="area">${locationLabel()}</span>
                 <span class="ds-live-stat">HP <b data-live="hp-mini">${hpStr}</b></span>
                 <span class="ds-live-stat">SP <b data-live="sp-mini">${spStr}</b></span>
                 <span class="ds-live-stat">FLK <b data-live="fl-mini">${flStr}</b></span>`
          }
        </div>
      </header>
      <div class="ds-main${showItemSide || showSysSide ? ' two-col' : ''}">
        ${mainHtml}
        ${sideHtml}
      </div>
      ${renderExplanationBox()}
      <footer class="ds-foot">
        <div class="ds-hints">
          ${
            state.explainMode
              ? `<span><kbd class="K">↑↓←→</kbd><kbd class="O">D-Pad</kbd> Inspect Stat</span>
                 <span><kbd class="K">H</kbd>/<kbd class="K">Esc</kbd><kbd class="O" data-mb="back">View</kbd><kbd class="O" data-mb="roll">B</kbd> Exit Explanation</span>`
              : compactActive
                ? `<span><kbd class="K">Enter</kbd><kbd class="O" data-mb="start">A</kbd> ${compactConfirmLabel}</span>
                   <span><kbd class="K">Tab</kbd><kbd class="O" data-mb="lock">RS</kbd> Expand View</span>
                   <span><kbd class="K">Esc</kbd><kbd class="O" data-mb="roll">B</kbd> ${state.pickerSlot ? 'Back' : 'Close'}</span>`
                : `${
                    hasSubtabs
                      ? `<span><kbd class="K">[</kbd><kbd class="K">]</kbd><kbd class="O" data-mb="lt">LT</kbd><kbd class="O" data-mb="rt">RT</kbd> Categories</span>
                         <span><kbd class="K">Q</kbd><kbd class="K">E</kbd><kbd class="O" data-mb="lb">LB</kbd><kbd class="O" data-mb="rb">RB</kbd> Sub-Tabs</span>`
                      : `<span><kbd class="K">Q</kbd><kbd class="K">E</kbd><kbd class="O" data-mb="lb">LB</kbd><kbd class="O" data-mb="rb">RB</kbd> Tabs</span>`
                  }
                   ${canCompact ? `<span><kbd class="K">F</kbd><kbd class="O" data-mb="heal">X</kbd> Lore</span><span><kbd class="K">Tab</kbd><kbd class="O" data-mb="lock">RS</kbd> Simple View</span>` : ''}
                   <span><kbd class="K">H</kbd><kbd class="O" data-mb="back">View</kbd> Explain</span>
                   <span><kbd class="K">Enter</kbd><kbd class="O" data-mb="start">A</kbd> Confirm</span>
                   <span><kbd class="K">Esc</kbd><kbd class="O" data-mb="roll">B</kbd> ${state.pickerSlot ? 'Back' : 'Close'}</span>`
          }
        </div>
        <div class="ds-tension" data-live="tension">${inHitFlash ? 'STRUCK IN PACK · WORLD LIVE' : 'LIVE WORLD · UNPAUSED'}</div>
      </footer>
    </div>`

    if (prevMainScroll > 0) {
      const mainEl = root.querySelector<HTMLElement>('.ds-main')
      if (mainEl) mainEl.scrollTop = prevMainScroll
    }
    if (prevLoreScroll > 0) {
      const loreEl = root.querySelector<HTMLElement>('.ds-lore-box')
      if (loreEl) loreEl.scrollTop = prevLoreScroll
    }

    // Restore focus seamlessly across DOM re-renders (never dropping focus to body or jumping to Close Pack!)
    if (state.explainMode && explainItems.length > 0) {
      const target = root.querySelector<HTMLElement>(`[data-ds-explain-idx="${state.explainIndex}"]`)
      target?.classList?.add('ex-on')
      target?.scrollIntoView?.({ block: 'nearest' })
      target?.focus?.({ preventScroll: true })
    } else if (hadFocusInside || preferredFocus) {
      const preferred = restoreSel ? root.querySelector<HTMLButtonElement>(restoreSel) : null
      const target =
        (preferred && !preferred.disabled ? preferred : null) ??
        root.querySelector<HTMLButtonElement>('[autofocus]:not(:disabled), .ds-slot.sel:not(:disabled), .ds-cell.sel:not(:disabled), .ds-tab.on')
      if (target && !target.disabled) target.focus({ preventScroll: true })
    }
    onRender?.()
  }

  /** Fast DOM text update while menu is open so live combat vitals tick without resetting focus! */
  function tickLive(d: Duel) {
    lastDuel = d
    const h = d.hero
    const flCap = maxFlasks + (pa ? pa.file.clues & 1 : 0)
    const set = (key: string, val: string) => {
      root.querySelectorAll<HTMLElement>(`[data-live="${key}"]`).forEach(el => {
        if (el.textContent !== val) el.textContent = val
      })
    }
    set('hp', `${Math.ceil(h.health)} / 100`)
    set('hp-mini', `${Math.ceil(h.health)}/100`)
    set('sp', `${Math.round(h.stamina)} / 100`)
    set('sp-mini', `${Math.round(h.stamina)}`)
    set('fp', `${h.focus.toFixed(1)} / ${maxFocus.toFixed(1)}`)
    set('fp-cnt', `${Math.floor(h.focus)}`)
    set('fl', `${h.flasks} / ${flCap}`)
    set('fl-mini', `${h.flasks}`)
    set('fl-cnt', `${h.flasks}`)
    const ov = state.consumableCounts.oil_vial ?? 0
    set('ov-cnt', `${ov}`)
    set('area', locationLabel())
    set('time', duration(pa ? pa.file.elapsed : d.elapsed))

    const ok = canDrink(d)
    const reason = drinkReason(d)
    root.querySelectorAll<HTMLButtonElement>('[data-live-drink]').forEach(btn => {
      btn.disabled = !ok
      const want = ok ? (btn.dataset.liveDrink === 'side' ? `Drink Flask (+${flaskHealth})` : 'Use Tincture Now') : reason
      if (btn.textContent !== want) btn.textContent = want
    })
    const oilOk = canUseOilVial(d)
    const oilReason = ov <= 0 ? 'Depleted' : 'Stamina Full'
    root.querySelectorAll<HTMLButtonElement>('[data-live-oil]').forEach(btn => {
      btn.disabled = !oilOk
      const k = btn.dataset.liveOil
      const want = oilOk ? (k === 'side' ? 'Snap Phial (+30 SP)' : k === 'main' ? 'Snap Ash-Salt Phial' : 'Snap Phial') : oilReason
      if (btn.textContent !== want) btn.textContent = want
    })

    const tookHit = d.events.some(e => e.kind === 'damage')
    const shell = root.querySelector('.ds-shell')
    if (tookHit) {
      hitFlashUntil = nowMs() + 900
      shell?.classList.add('ds-hit')
      set('tension', 'STRUCK IN PACK · WORLD LIVE')
    } else if (hitFlashUntil && nowMs() > hitFlashUntil) {
      hitFlashUntil = 0
      shell?.classList.remove('ds-hit')
      set('tension', 'LIVE WORLD · UNPAUSED')
    }
  }

  // ===== STRICT FOCUS & 2D SPATIAL NAVIGATION STATE MACHINE =====

  const switchTopTab = (next: MenuTab, d?: Duel, focusTarget?: string) => {
    const changed = state.tab !== next
    state.tab = next
    state.pickerSlot = null
    state.subActionOpen = false
    if (state.explainMode) {
      state.explainMode = false
      state.explainIndex = 0
    }
    if (next === 'equipment') {
      const slotItems = EQUIP_SLOT_DEFS.map(def => (def.equipSlot ? state.equipped[def.equipSlot] : def.fixedId!))
      if (!slotItems.includes(state.selectedId)) state.selectedId = state.equipped.rhand
    } else if (next === 'inventory') {
      const list = filteredInventory()
      if (list.length && !list.some(x => x.id === state.selectedId)) state.selectedId = list[0].id
    }
    if (changed) sfx.tab()
    let target = focusTarget
    if (!target) {
      state.focusZone = 'grid'
      if (next === 'equipment' || next === 'inventory') target = `[data-ds-item="${state.selectedId}"]`
      else if (next === 'system') target = '.ds-sys-btn'
      else target = '[data-a="pause"]'
    }
    render(d, target)
  }

  const syncFocusZone = () => {
    const active = document.activeElement as HTMLElement | null
    if (!active || !root.contains(active)) return
    if (active.dataset?.dsExplainIdx !== undefined) state.focusZone = 'explain'
    else if (active.dataset?.dsTab) state.focusZone = 'bar'
    else if (active.dataset?.dsFilter || active.dataset?.dsSys) state.focusZone = 'subtabs'
    else if (active.closest?.('.ds-sub-actions')) state.focusZone = 'actions'
    else if (
      active.dataset?.dsItem ||
      active.dataset?.dsSlot ||
      active.dataset?.dsPick ||
      active.classList?.contains('ds-sys-btn')
    ) {
      state.focusZone = 'grid'
    }
  }

  const moveExplain = (dir: NavDir) => {
    const total = explainItems.length
    if (!total) return
    const curIdx = ((state.explainIndex % total) + total) % total
    const cur = explainItems[curIdx]
    let next = curIdx

    if (dir === 'up' || dir === 'down') {
      const sameLedger = explainItems
        .map((item, idx) => ({ item, idx }))
        .filter(x => x.item.ledger === cur.ledger)
      const rows = [...new Set(sameLedger.map(x => x.item.row))].sort((a, b) => a - b)
      if (rows.length > 1) {
        const rPos = rows.indexOf(cur.row)
        const targetRow = rows[(rPos + (dir === 'down' ? 1 : -1) + rows.length) % rows.length]
        const curCenter = (cur.col + 0.5) / cur.cols
        const rowCandidates = sameLedger.filter(x => x.item.row === targetRow)
        let best = rowCandidates[0]
        let bestDist = Infinity
        for (const cand of rowCandidates) {
          const dist = Math.abs((cand.item.col + 0.5) / cand.item.cols - curCenter)
          if (dist < bestDist - 1e-6) {
            bestDist = dist
            best = cand
          }
        }
        next = best.idx
      }
    } else {
      const step = dir === 'right' ? 1 : -1
      const sameRow = explainItems
        .map((item, idx) => ({ item, idx }))
        .filter(x => x.item.ledger === cur.ledger && x.item.row === cur.row)
      const colPos = sameRow.findIndex(x => x.idx === curIdx)
      const nextColPos = colPos + step
      if (nextColPos >= 0 && nextColPos < sameRow.length) {
        next = sameRow[nextColPos].idx
      } else {
        const ledgers = [...new Set(explainItems.map(x => x.ledger))].sort((a, b) => a - b)
        if (ledgers.length > 1) {
          const lPos = ledgers.indexOf(cur.ledger)
          const targetLedger = ledgers[(lPos + step + ledgers.length) % ledgers.length]
          const ledgerCandidates = explainItems
            .map((item, idx) => ({ item, idx }))
            .filter(x => x.item.ledger === targetLedger)
          let best = ledgerCandidates[0]
          let bestRowDist = Infinity
          for (const cand of ledgerCandidates) {
            const dist = Math.abs(cand.item.row - cur.row)
            if (dist < bestRowDist || (dist === bestRowDist && (step > 0 ? cand.item.col < best.item.col : cand.item.col > best.item.col))) {
              bestRowDist = dist
              best = cand
            }
          }
          next = best.idx
        } else {
          next = (curIdx + step + total) % total
        }
      }
    }

    if (next !== curIdx) {
      state.explainIndex = next
      sfx.cursor()
      render(undefined, `[data-ds-explain-idx="${state.explainIndex}"]`)
    }
  }

  const moveInBar = (dir: NavDir) => {
    if (dir === 'left' || dir === 'right') {
      const idx = (TABS.indexOf(state.tab) + (dir === 'right' ? 1 : -1) + TABS.length) % TABS.length
      state.focusZone = 'bar'
      switchTopTab(TABS[idx], undefined, `[data-ds-tab="${TABS[idx]}"]`)
      return
    }
    if (dir === 'down') {
      state.focusZone = state.tab === 'inventory' || state.tab === 'system' ? 'subtabs' : 'grid'
      sfx.cursor()
      if (state.tab === 'inventory') render(undefined, `[data-ds-filter="${state.invFilter}"]`)
      else if (state.tab === 'system') render(undefined, `[data-ds-sys="${state.sysSub}"]`)
      else if (state.tab === 'equipment') render(undefined, `[data-ds-item="${state.selectedId}"]`)
      else render(undefined, '[data-a="pause"]')
    }
  }

  const moveInSubtabs = (dir: NavDir) => {
    if (dir === 'up') {
      state.focusZone = 'bar'
      sfx.cursor()
      render(undefined, `[data-ds-tab="${state.tab}"]`)
      return
    }
    if (dir === 'down') {
      state.focusZone = 'grid'
      sfx.cursor()
      if (state.tab === 'inventory') {
        const list = filteredInventory()
        if (list.length) {
          if (!list.some(x => x.id === state.selectedId)) state.selectedId = list[0].id
          render(undefined, `[data-ds-item="${state.selectedId}"]`)
        }
      } else if (state.tab === 'system') {
        render(undefined, '.ds-sys-btn, [data-a="pause"]')
      }
      return
    }
    const step = dir === 'right' ? 1 : -1
    if (state.tab === 'inventory') {
      const idx = (INV_FILTERS.findIndex(f => f.id === state.invFilter) + step + INV_FILTERS.length) % INV_FILTERS.length
      state.invFilter = INV_FILTERS[idx].id
      const list = filteredInventory()
      if (list.length) state.selectedId = list[0].id
      sfx.tab()
      render(undefined, `[data-ds-filter="${state.invFilter}"]`)
    } else if (state.tab === 'system') {
      const idx = (SYS_SUBS.indexOf(state.sysSub) + step + SYS_SUBS.length) % SYS_SUBS.length
      state.sysSub = SYS_SUBS[idx]
      sfx.tab()
      render(undefined, `[data-ds-sys="${state.sysSub}"]`)
    }
  }

  const moveInPicker = (dir: NavDir) => {
    if (!state.pickerSlot) return
    const list = pickerCandidates(state.pickerSlot)
    if (!list.length) return
    const cols = 4
    let idx = list.findIndex(x => x.id === state.selectedId)
    if (idx < 0) idx = 0
    let next = idx
    if (dir === 'left') next = (idx - 1 + list.length) % list.length
    else if (dir === 'right') next = (idx + 1) % list.length
    else if (dir === 'up') next = idx - cols >= 0 ? idx - cols : idx
    else if (dir === 'down') {
      const curRow = Math.floor(idx / cols)
      const lastRow = Math.floor((list.length - 1) / cols)
      if (curRow < lastRow) next = Math.min(idx + cols, list.length - 1)
    }
    if (next !== idx) {
      state.selectedId = list[next].id
      sfx.cursor()
      render(undefined, `[data-ds-pick="${state.selectedId}"]`)
    }
  }

  const moveInEquipment = (dir: NavDir) => {
    const slots = EQUIP_SLOT_DEFS.map(def => {
      const id = def.equipSlot ? state.equipped[def.equipSlot] : def.fixedId!
      const it = findItem(id)!
      return { def, it, enabled: it.unlocked(pa, lastDuel) }
    })
    const cols = 4
    let idx = slots.findIndex(s => s.it.id === state.selectedId && s.enabled)
    if (idx < 0) idx = 0

    if (dir === 'up' && idx < cols) {
      state.focusZone = 'bar'
      sfx.cursor()
      render(undefined, `[data-ds-tab="${state.tab}"]`)
      return
    }
    if (dir === 'down' && idx >= cols && !state.compactMode) {
      const firstAction = root.querySelector<HTMLButtonElement>('.ds-sub-actions button:not(:disabled)')
      if (firstAction) {
        state.focusZone = 'actions'
        sfx.cursor()
        firstAction.focus({ preventScroll: true })
        return
      }
    }

    let next = idx
    if (dir === 'left' || dir === 'right') {
      const step = dir === 'right' ? 1 : -1
      for (let k = 1; k <= slots.length; k++) {
        const cand = (idx + step * k + slots.length) % slots.length
        if (slots[cand].enabled) {
          next = cand
          break
        }
      }
    } else if (dir === 'down') {
      const cand = idx + cols
      if (cand < slots.length && slots[cand].enabled) next = cand
      else {
        const row2 = slots.findIndex((s, i) => i >= cols && s.enabled)
        if (row2 >= 0) next = row2
      }
    } else if (dir === 'up') {
      const cand = idx - cols
      if (cand >= 0 && slots[cand].enabled) next = cand
    }

    if (next !== idx) {
      state.selectedId = slots[next].it.id
      state.focusZone = 'grid'
      sfx.cursor()
      render(undefined, `[data-ds-slot="${slots[next].def.slotKey}"]`)
    }
  }

  const moveInInventory = (dir: NavDir) => {
    const list = filteredInventory()
    if (!list.length) {
      if (dir === 'up') {
        state.focusZone = 'subtabs'
        sfx.cursor()
        render(undefined, `[data-ds-filter="${state.invFilter}"]`)
      }
      return
    }
    const cols = 5
    let idx = list.findIndex(it => it.id === state.selectedId)
    if (idx < 0) idx = 0

    if (dir === 'up' && idx < cols) {
      state.focusZone = 'subtabs'
      sfx.cursor()
      render(undefined, `[data-ds-filter="${state.invFilter}"]`)
      return
    }

    let next = idx
    if (dir === 'left') next = (idx - 1 + list.length) % list.length
    else if (dir === 'right') next = (idx + 1) % list.length
    else if (dir === 'up') next = idx - cols >= 0 ? idx - cols : idx
    else if (dir === 'down') {
      const curRow = Math.floor(idx / cols)
      const lastRow = Math.floor((list.length - 1) / cols)
      if (curRow < lastRow) next = Math.min(idx + cols, list.length - 1)
      else if (!state.compactMode) {
        const firstAction = root.querySelector<HTMLButtonElement>('.ds-sub-actions button:not(:disabled)')
        if (firstAction) {
          state.focusZone = 'actions'
          sfx.cursor()
          firstAction.focus({ preventScroll: true })
          return
        }
      }
    }

    if (next !== idx) {
      state.selectedId = list[next].id
      state.focusZone = 'grid'
      sfx.cursor()
      render(undefined, `[data-ds-item="${state.selectedId}"]`)
    }
  }

  const moveInActions = (dir: NavDir) => {
    const btns = [...root.querySelectorAll<HTMLButtonElement>('.ds-sub-actions button:not(:disabled)')]
    if (!btns.length) {
      state.focusZone = 'grid'
      if (state.tab === 'equipment') {
        if (state.pickerSlot) return moveInPicker(dir)
        return moveInEquipment(dir)
      }
      if (state.tab === 'inventory') return moveInInventory(dir)
      return
    }
    const cur = btns.indexOf(document.activeElement as HTMLButtonElement)
    if (dir === 'up') {
      state.focusZone = 'grid'
      sfx.cursor()
      render(undefined, `[data-ds-item="${state.selectedId}"]`)
      return
    }
    if (dir === 'left' || dir === 'right') {
      const next = ((cur < 0 ? 0 : cur) + (dir === 'right' ? 1 : -1) + btns.length) % btns.length
      sfx.cursor()
      btns[next].focus({ preventScroll: true })
    }
  }

  const moveInSystem = (dir: NavDir) => {
    const btns = [...root.querySelectorAll<HTMLButtonElement>('.ds-sys-list button:not(:disabled), .ds-controls-wrap button:not(:disabled)')]
    const active = document.activeElement as HTMLButtonElement | null
    if (active?.dataset.dsVigil && (dir === 'left' || dir === 'right')) {
      onVigilStep(dir === 'right' ? 1 : -1)
      sfx.cursor()
      render(undefined, `[data-ds-vigil="${dir === 'right' ? '1' : '-1'}"]`)
      return
    }
    if (!btns.length) {
      if (dir === 'up') {
        state.focusZone = 'subtabs'
        sfx.cursor()
        render(undefined, `[data-ds-sys="${state.sysSub}"]`)
      }
      return
    }
    const idx = btns.indexOf(active as HTMLButtonElement)
    if (dir === 'up') {
      if (idx <= 0) {
        state.focusZone = 'subtabs'
        sfx.cursor()
        render(undefined, `[data-ds-sys="${state.sysSub}"]`)
      } else {
        sfx.cursor()
        btns[idx - 1].focus({ preventScroll: true })
      }
    } else if (dir === 'down') {
      const next = idx < 0 ? 0 : (idx + 1) % btns.length
      sfx.cursor()
      btns[next].focus({ preventScroll: true })
    }
  }

  function move(dir: NavDir) {
    if (state.explainMode) return moveExplain(dir)
    syncFocusZone()

    if (state.focusZone === 'bar') return moveInBar(dir)
    if (state.focusZone === 'subtabs') return moveInSubtabs(dir)
    if (state.focusZone === 'actions') return moveInActions(dir)

    if (state.tab === 'equipment') {
      if (state.pickerSlot) return moveInPicker(dir)
      return moveInEquipment(dir)
    }
    if (state.tab === 'inventory') return moveInInventory(dir)
    if (state.tab === 'status') {
      const btns = [...root.querySelectorAll<HTMLButtonElement>('.ds-sub-actions button:not(:disabled)')]
      if (dir === 'up') {
        state.focusZone = 'bar'
        sfx.cursor()
        render(undefined, `[data-ds-tab="${state.tab}"]`)
      } else if ((dir === 'left' || dir === 'right') && btns.length > 1) {
        const cur = btns.indexOf(document.activeElement as HTMLButtonElement)
        const next = ((cur < 0 ? 0 : cur) + (dir === 'right' ? 1 : -1) + btns.length) % btns.length
        sfx.cursor()
        btns[next].focus({ preventScroll: true })
      }
      return
    }
    return moveInSystem(dir)
  }

  function confirm() {
    if (state.explainMode) {
      moveExplain('right')
      return
    }

    const active = document.activeElement as HTMLButtonElement | null
    if (active && root.contains(active) && !active.disabled) {
      if (active.dataset.a) {
        if (active.dataset.a !== 'pause' && active.dataset.a !== 'mute') sfx.confirm()
        suppressClickConfirm = true
        try {
          active.click()
        } finally {
          suppressClickConfirm = false
        }
        return
      }
      if (
        active.dataset.dsLore ||
        active.dataset.dsExplain ||
        active.dataset.dsCompact ||
        active.dataset.dsUse ||
        active.dataset.dsEquipNow ||
        active.dataset.dsOpenPick ||
        active.dataset.dsCancelPick ||
        active.dataset.dsVigil
      ) {
        active.click()
        return
      }
    }

    syncFocusZone()
    if (state.focusZone === 'bar') {
      state.focusZone = 'grid'
      sfx.confirm()
      if (state.tab === 'equipment' || state.tab === 'inventory') render(undefined, `[data-ds-item="${state.selectedId}"]`)
      else if (state.tab === 'system') render(undefined, '.ds-sys-btn, [data-a="pause"]')
      else render(undefined, '[data-a="pause"]')
      return
    }
    if (state.focusZone === 'subtabs') {
      state.focusZone = 'grid'
      sfx.confirm()
      if (state.tab === 'inventory') render(undefined, `[data-ds-item="${state.selectedId}"]`)
      else if (state.tab === 'system') render(undefined, '.ds-sys-btn, [data-a="pause"]')
      return
    }

    if (state.tab === 'equipment') {
      const sel = selectedItem()
      if (state.pickerSlot) {
        equipItem(sel)
        return
      }
      if (sel.equipSlot && pickerCandidates(sel.equipSlot).length > 1) {
        state.pickerSlot = sel.equipSlot
        state.selectedId = state.equipped[sel.equipSlot]
        sfx.confirm()
        render(undefined, `[data-ds-pick="${state.selectedId}"]`)
        return
      }
      if (sel.usable && useItemNow(sel, lastDuel)) return
      state.showLore = !state.showLore
      sfx.tab()
      render(undefined, `[data-ds-item="${sel.id}"]`)
      return
    }

    if (state.tab === 'inventory') {
      const list = filteredInventory()
      if (!list.length) return
      const sel = selectedItem()
      if (sel.equipSlot && !isEquipped(sel.id)) {
        state.equipped[sel.equipSlot] = sel.id
        sfx.confirm()
        notifyEquip()
        render(undefined, `[data-ds-item="${sel.id}"]`)
        return
      }
      if (sel.usable) {
        if (!useItemNow(sel, lastDuel)) sfx.cancel()
        return
      }
      state.showLore = !state.showLore
      sfx.tab()
      render(undefined, `[data-ds-item="${sel.id}"]`)
      return
    }

    if (state.tab === 'system') {
      const btn = root.querySelector<HTMLButtonElement>('.ds-sys-btn:not(:disabled), [data-a="pause"]')
      if (btn) {
        if (btn.dataset.a !== 'pause' && btn.dataset.a !== 'mute') sfx.confirm()
        suppressClickConfirm = true
        try {
          btn.click()
        } finally {
          suppressClickConfirm = false
        }
      }
    }
  }

  function cancel(): boolean {
    if (state.explainMode) {
      state.explainMode = false
      state.focusZone = preExplainZone
      sfx.cancel()
      render(undefined, preExplainFocus ?? `[data-ds-item="${state.selectedId}"]`)
      return true
    }
    if (state.pickerSlot) {
      const slot = state.pickerSlot
      state.pickerSlot = null
      state.selectedId = state.equipped[slot]
      state.focusZone = 'grid'
      sfx.cancel()
      render(undefined, `[data-ds-slot="${slot}"]`)
      return true
    }
    if (state.subActionOpen) {
      state.subActionOpen = false
      sfx.cancel()
      render(undefined, `[data-ds-item="${state.selectedId}"]`)
      return true
    }
    sfx.cancel()
    return false
  }

  function toggleExplain() {
    if (state.explainMode) {
      cancel()
      return
    }
    syncFocusZone()
    preExplainFocus = focusSelectorOf(document.activeElement)
    preExplainZone = state.focusZone
    state.explainMode = true
    state.explainIndex = 0
    state.showLore = false
    state.compactMode = false
    state.focusZone = 'explain'
    if (state.tab === 'system' && state.sysSub === 'controls') state.sysSub = 'session'
    sfx.confirm()
    render(undefined, '[data-ds-explain-idx="0"]')
  }

  function toggleCompact() {
    if (state.tab !== 'equipment' && state.tab !== 'inventory') {
      sfx.cancel()
      return
    }
    state.compactMode = !state.compactMode
    if (state.compactMode) {
      if (state.explainMode) state.explainMode = false
      if (state.focusZone === 'actions' || state.focusZone === 'explain') state.focusZone = 'grid'
    }
    sfx.tab()
    const curSel = focusSelectorOf(document.activeElement)
    const fallback = state.pickerSlot ? `[data-ds-pick="${state.selectedId}"]` : `[data-ds-item="${state.selectedId}"]`
    render(undefined, state.compactMode && state.focusZone === 'grid' ? fallback : curSel ?? fallback)
  }

  function toggleLore() {
    if (state.tab !== 'equipment' && state.tab !== 'inventory') {
      sfx.cancel()
      return
    }
    state.showLore = !state.showLore
    if (state.showLore && state.compactMode) state.compactMode = false
    if (state.showLore && state.explainMode) {
      state.explainMode = false
      state.focusZone = 'grid'
    }
    sfx.tab()
    const keep = focusSelectorOf(document.activeElement) ?? `[data-ds-item="${state.selectedId}"]`
    render(undefined, keep)
  }

  function stepCategory(dir: number) {
    const i = (TABS.indexOf(state.tab) + dir + TABS.length) % TABS.length
    switchTopTab(TABS[i])
  }

  function stepTab(dir: number) {
    if (state.explainMode) {
      state.explainMode = false
      state.focusZone = 'grid'
    }
    if (state.focusZone !== 'bar' && state.tab === 'inventory') {
      const idx = (INV_FILTERS.findIndex(f => f.id === state.invFilter) + dir + INV_FILTERS.length) % INV_FILTERS.length
      state.invFilter = INV_FILTERS[idx].id
      const list = filteredInventory()
      if (list.length) state.selectedId = list[0].id
      sfx.tab()
      render(undefined, list.length ? `[data-ds-item="${state.selectedId}"]` : `[data-ds-filter="${state.invFilter}"]`)
      return
    }
    if (state.focusZone !== 'bar' && state.tab === 'system') {
      const idx = (SYS_SUBS.indexOf(state.sysSub) + dir + SYS_SUBS.length) % SYS_SUBS.length
      state.sysSub = SYS_SUBS[idx]
      sfx.tab()
      render(undefined, `[data-ds-sys="${state.sysSub}"]`)
      return
    }
    stepCategory(dir)
  }

  // Click delegation for pointer/touch parity alongside keyboard/gamepad
  root.addEventListener('click', e => {
    const el = (e.target as HTMLElement | null)?.closest<HTMLElement>(
      '[data-ds-explain-idx],[data-ds-tab],[data-ds-sys],[data-ds-filter],[data-ds-pick],[data-ds-slot],[data-ds-item],[data-ds-lore],[data-ds-compact],[data-ds-explain],[data-ds-use],[data-ds-equip-now],[data-ds-open-pick],[data-ds-cancel-pick],[data-ds-vigil],[data-a]',
    )
    if (!el) return
    if (el.dataset.dsExplainIdx !== undefined && state.explainMode) {
      const idx = +el.dataset.dsExplainIdx
      if (idx !== state.explainIndex) {
        state.explainIndex = idx
        sfx.cursor()
        render(undefined, `[data-ds-explain-idx="${idx}"]`)
      }
      return
    }
    if (el.dataset.dsExplain) {
      toggleExplain()
      return
    }
    if (state.explainMode) {
      state.explainMode = false
      state.focusZone = 'grid'
    }
    if (el.dataset.dsTab) {
      state.focusZone = 'bar'
      switchTopTab(el.dataset.dsTab as MenuTab)
    } else if (el.dataset.dsSys) {
      state.sysSub = el.dataset.dsSys as SystemSub
      state.focusZone = 'subtabs'
      sfx.tab()
      render(undefined, `[data-ds-sys="${state.sysSub}"]`)
    } else if (el.dataset.dsFilter) {
      state.invFilter = el.dataset.dsFilter as InvFilter
      state.focusZone = 'subtabs'
      const list = filteredInventory()
      if (list.length) state.selectedId = list[0].id
      sfx.tab()
      render(undefined, `[data-ds-filter="${state.invFilter}"]`)
    } else if (el.dataset.dsPick) {
      const it = findItem(el.dataset.dsPick)
      if (it) equipItem(it)
    } else if (el.dataset.dsSlot) {
      const def = EQUIP_SLOT_DEFS.find(d => d.slotKey === el.dataset.dsSlot)
      const id = el.dataset.dsItem
      if (id && state.selectedId !== id) {
        state.selectedId = id
        state.focusZone = 'grid'
        sfx.cursor()
        render(undefined, `[data-ds-slot="${el.dataset.dsSlot}"]`)
      } else if (def?.equipSlot && pickerCandidates(def.equipSlot).length > 1) {
        state.pickerSlot = def.equipSlot
        state.selectedId = state.equipped[def.equipSlot]
        state.focusZone = 'grid'
        sfx.confirm()
        render(undefined, `[data-ds-pick="${state.selectedId}"]`)
      }
    } else if (el.dataset.dsOpenPick) {
      const slot = el.dataset.dsOpenPick as EquipSlot
      state.pickerSlot = slot
      state.selectedId = state.equipped[slot]
      state.focusZone = 'grid'
      sfx.confirm()
      render(undefined, `[data-ds-pick="${state.selectedId}"]`)
    } else if (el.dataset.dsCancelPick) {
      cancel()
    } else if (el.dataset.dsEquipNow) {
      const it = findItem(el.dataset.dsEquipNow)
      if (it) equipItem(it)
    } else if (el.dataset.dsItem) {
      if (state.selectedId === el.dataset.dsItem) {
        const it = findItem(el.dataset.dsItem)
        if (it?.equipSlot && !isEquipped(it.id)) {
          state.equipped[it.equipSlot] = it.id
          state.focusZone = 'grid'
          sfx.confirm()
          notifyEquip()
          render(undefined, `[data-ds-item="${it.id}"]`)
          return
        }
        if (it?.usable) {
          if (!useItemNow(it, lastDuel)) sfx.cancel()
          return
        }
        return
      }
      state.selectedId = el.dataset.dsItem
      state.focusZone = 'grid'
      sfx.cursor()
      render(undefined, `[data-ds-item="${state.selectedId}"]`)
    } else if (el.dataset.dsLore) {
      toggleLore()
    } else if (el.dataset.dsCompact) {
      toggleCompact()
    } else if (el.dataset.dsUse) {
      if (el.dataset.dsUse.startsWith('oil')) useItemNow(findItem('oil_vial')!, lastDuel)
      else useItemNow(findItem('flask')!, lastDuel)
    } else if (el.dataset.dsVigil) {
      onVigilStep(+el.dataset.dsVigil)
      sfx.cursor()
      render(undefined, `[data-ds-vigil="${el.dataset.dsVigil}"]`)
    } else if (el.dataset.a && !suppressClickConfirm && el.dataset.a !== 'pause' && el.dataset.a !== 'mute') {
      sfx.confirm()
    }
  })

  // Real-time hover comparison preview when hovering equippable gear with mouse (no floating tooltips!)
  root.addEventListener('mouseover', e => {
    if (state.explainMode) return
    if (typeof document !== 'undefined' && document.body?.classList?.contains('m')) return
    const el = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-ds-pick],[data-ds-item]')
    const id = el?.dataset.dsPick ?? el?.dataset.dsItem
    if (!id || id === state.selectedId) return
    const it = findItem(id)
    if (!it || !it.unlocked(pa, lastDuel)) return
    // Only auto-preview on hover in Equip Picker or Inventory grid so accidental hover doesn't hijack System/Status
    if (state.tab === 'inventory' || state.pickerSlot) {
      state.selectedId = id
      state.focusZone = 'grid'
      sfx.cursor()
      render(undefined, state.pickerSlot ? `[data-ds-pick="${id}"]` : `[data-ds-item="${id}"]`)
    }
  })

  return {
    state,
    render,
    tickLive,
    openTab(tab: MenuTab, sysSub?: SystemSub, d?: Duel) {
      lastDuel = d ?? lastDuel
      state.tab = tab
      state.pickerSlot = null
      state.explainMode = false
      state.focusZone = 'grid'
      if (sysSub) state.sysSub = sysSub
      if (tab === 'equipment') {
        const slotItems = EQUIP_SLOT_DEFS.map(def => (def.equipSlot ? state.equipped[def.equipSlot] : def.fixedId!))
        if (!slotItems.includes(state.selectedId)) state.selectedId = state.equipped.rhand
      } else if (tab === 'inventory') {
        const list = filteredInventory()
        if (list.length && !list.some(x => x.id === state.selectedId)) state.selectedId = list[0].id
      }
      const target =
        tab === 'equipment' || tab === 'inventory'
          ? `[data-ds-item="${state.selectedId}"]`
          : tab === 'system'
            ? '.ds-sys-btn, [data-a="pause"]'
            : '[data-a="pause"]'
      render(d, target)
    },
    stepTab,
    stepCategory,
    toggleLore,
    toggleCompact,
    toggleExplain,
    move,
    confirm,
    cancel,
    onClose() {
      state.explainMode = false
      state.pickerSlot = null
      state.subActionOpen = false
      state.focusZone = 'grid'
      root.parentElement?.classList?.toggle('ds-is-compact', false)
      if (typeof document !== 'undefined') document.body?.classList?.toggle('ds-menu-compact', false)
    },
    resetEquipped() {
      Object.assign(state.equipped, DEFAULT_EQUIPPED)
      state.selectedId = DEFAULT_EQUIPPED.rhand
      state.consumableCounts.oil_vial = 3
      notifyEquip()
    },
    refillConsumables() {
      state.consumableCounts.oil_vial = 3
    },
    useOilVial(d?: Duel): 'ok' | 'empty' | 'full' {
      const cnt = state.consumableCounts.oil_vial ?? 0
      if (cnt <= 0) return 'empty'
      if (!d || d.result || d.hero.stamina >= 100) return 'full'
      state.consumableCounts.oil_vial = cnt - 1
      d.hero.stamina = Math.min(100, d.hero.stamina + 30)
      sfx.confirm()
      return 'ok'
    },
    refresh(d?: Duel) {
      render(d)
    },
  }
}
