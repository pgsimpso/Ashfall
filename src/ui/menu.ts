import type { Request } from '../game/controls.ts'
import type { Duel } from '../game/duel.ts'
import { enemies as layoutEnemies } from '../game/layout.ts'
import { actions, flaskHealth, maxFlasks, maxFocus } from '../game/moves.ts'
import type { Parish } from '../game/parish.ts'
import { AREA_NAMES, ITEMS, MAX_EQUIP_LOAD, equipWeight, type ItemCategory, type LoreItem } from './lore.ts'
import { duration, preferences, progress } from './preferences.ts'

export type MenuTab = 'equipment' | 'inventory' | 'status' | 'system'
export type SystemSub = 'session' | 'display' | 'controls'
export type InvFilter = 'all' | ItemCategory

const TABS: readonly MenuTab[] = ['equipment', 'inventory', 'status', 'system']
const TAB_LABELS: Record<MenuTab, string> = {
  equipment: 'Equipment',
  inventory: 'Inventory',
  status: 'Status',
  system: 'System',
}

const iconStyle = (item: LoreItem) => {
  const col = item.cell & 1
  const row = item.cell >> 1
  return `--ic-x:${col ? '100%' : '0%'};--ic-y:${row ? '100%' : '0%'}`
}

const iconHtml = (item: LoreItem, cls = '') =>
  `<i class="ds-ico ${item.atlas === 'rl' ? 'ds-rl' : 'ds-eq'} ${cls}" style="${iconStyle(item)}"></i>`

export interface DarkSoulsMenuState {
  tab: MenuTab
  sysSub: SystemSub
  invFilter: InvFilter
  selectedId: string
  showLore: boolean
  subActionOpen: boolean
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
) {
  const state: DarkSoulsMenuState = {
    tab: 'equipment',
    sysSub: 'session',
    invFilter: 'all',
    selectedId: 'axe',
    showLore: false,
    subActionOpen: false,
  }

  let lastDuel: Duel | undefined
  let hitFlashUntil = 0

  const unlockedItems = () => ITEMS.filter(it => it.unlocked(pa, lastDuel))
  const totalWeight = () => equipWeight(pa, lastDuel)
  const selectedItem = (): LoreItem => {
    const found = ITEMS.find(it => it.id === state.selectedId)
    if (found && found.unlocked(pa, lastDuel)) return found
    return ITEMS[0]
  }
  const canDrink = (d?: Duel) => !!d && !d.result && d.hero.flasks > 0 && d.hero.health < 100
  const drinkReason = (d?: Duel) => (!d || d.result ? '' : d.hero.flasks <= 0 ? 'Flask Empty' : d.hero.health >= 100 ? 'Health Full' : '')

  // Capture a stable CSS selector for whichever button currently has focus inside root so re-renders never lose focus!
  const focusSelectorOf = (el: Element | null): string | null => {
    if (!el || !(el instanceof HTMLElement) || !root.contains(el)) return null
    for (const [key, attr] of [
      ['dsTab', 'data-ds-tab'],
      ['dsSys', 'data-ds-sys'],
      ['dsFilter', 'data-ds-filter'],
      ['dsItem', 'data-ds-item'],
      ['dsLore', 'data-ds-lore'],
      ['dsUse', 'data-ds-use'],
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

  const renderSidePanel = (d?: Duel) => {
    const item = selectedItem()
    const h = d?.hero
    const hpVal = h ? `${Math.ceil(h.health)} / 100` : '100 / 100'
    const spVal = h ? `${Math.round(h.stamina)} / 100` : '100 / 100'
    const fpVal = h ? `${h.focus.toFixed(1)} / ${maxFocus.toFixed(1)}` : `${maxFocus.toFixed(1)} / ${maxFocus.toFixed(1)}`
    const flCap = maxFlasks + (pa ? pa.file.clues & 1 : 0)
    const flVal = `${h?.flasks ?? flCap} / ${flCap}`
    const axeMult = d?.axePower ?? 1
    const burstMult = d?.burstPower ?? 1

    const modeBadge = state.showLore ? 'ITEM LORE' : 'STATISTICS'
    const modeToggleLabel = state.showLore ? 'View Stats' : 'Read Lore'

    const content = state.showLore
      ? `<div class="ds-lore-box">
          <div class="ds-lore-sub">${item.subtitle}</div>
          <div class="ds-lore-eff">${item.effect(pa, d)}</div>
          <div class="ds-rule"></div>
          ${item.lore.map(p => `<p>${p}</p>`).join('')}
        </div>`
      : `<div class="ds-stat-section">
          <div class="ds-sec-hd"><span>ITEM PARAMETERS</span><span>WT ${item.weight}</span></div>
          <div class="ds-kv-grid">
            ${item
              .stats(pa, d)
              .map(
                r =>
                  `<div class="ds-kv${r.highlight ? ' hi' : ''}"><span>${r.label}</span><b${r.liveKey ? ` data-live="${r.liveKey}"` : ''}>${r.value}</b></div>`,
              )
              .join('')}
          </div>
          <div class="ds-sec-hd ds-sec-live"><span>LIVE VITALS</span><span data-live="cycle">${cycleLabel(d)}</span></div>
          <div class="ds-kv-grid ds-kv-live">
            <div class="ds-kv"><span>Vitality HP</span><b data-live="hp">${hpVal}</b></div>
            <div class="ds-kv"><span>Stamina</span><b data-live="sp">${spVal}</b></div>
            <div class="ds-kv"><span>Ghost Focus</span><b data-live="fp">${fpVal}</b></div>
            <div class="ds-kv"><span>Tinctures</span><b data-live="fl">${flVal}</b></div>
            <div class="ds-kv"><span>Axe Rating</span><b>${Math.round(actions.light.damage * axeMult)} / ${Math.round(actions.heavy.damage * axeMult)}</b></div>
            <div class="ds-kv"><span>Burst Rating</span><b>${Math.round(actions.burst.damage * burstMult)}</b></div>
            <div class="ds-kv"><span>Backstab</span><b class="ds-amber">${Math.round(actions.backstab.damage * axeMult)}</b></div>
            <div class="ds-kv"><span>Evidence</span><b>${pa ? pa.clueCount + ' / 3' : 'DUEL'}</b></div>
          </div>
        </div>`

    return `<aside class="ds-side" aria-label="Inspection pane">
      <div class="ds-side-top">
        <div class="ds-side-ico">${iconHtml(item)}</div>
        <div class="ds-side-meta">
          <div class="ds-side-slot">${item.slot} · ${modeBadge}</div>
          <div class="ds-side-name">${item.name}</div>
        </div>
      </div>
      <div class="ds-side-bar">
        <button type="button" class="ds-mini-btn${state.showLore ? ' on' : ''}" data-ds-lore="side"><kbd>L</kbd> ${modeToggleLabel}</button>
        ${item.usable && d && !d.result ? `<button type="button" class="ds-mini-btn ds-use-btn" data-ds-use="heal-side" data-live-drink="side"${canDrink(d) ? '' : ' disabled'}>${canDrink(d) ? `Drink Flask (+${flaskHealth})` : drinkReason(d)}</button>` : ''}
      </div>
      ${content}
    </aside>`
  }

  const renderEquipmentPane = (d?: Duel) => {
    const slotIds = ['axe', 'lantern', 'flask', 'badge', 'sallet', 'clue0', 'clue1', 'clue2']
    const slots = slotIds.map(id => ITEMS.find(it => it.id === id)!)
    const sel = selectedItem()

    return `<div class="ds-pane">
      <div class="ds-pane-hd"><span>EQUIPPED ARMS, ATTIRE &amp; CASE RELICS</span><span>LOAD ${totalWeight()} / ${MAX_EQUIP_LOAD.toFixed(1)}</span></div>
      <div class="ds-equip-grid">
        ${slots
          .map(it => {
            const has = it.unlocked(pa, d)
            const active = sel.id === it.id
            const cnt = it.count(pa, d)
            return `<button type="button" class="ds-slot${active ? ' sel' : ''}${has ? '' : ' locked'}" data-ds-item="${it.id}"${active ? ' autofocus' : ''}${!has ? ' disabled' : ''}>
              <span class="ds-slot-tag">${it.slot}</span>
              <span class="ds-slot-art">${has ? iconHtml(it) : '<i class="ds-empty-mark">—</i>'}</span>
              <span class="ds-slot-lbl">${has ? it.name.split(' ').slice(0, 2).join(' ') : 'Unrecovered'}</span>
              ${has && it.id === 'flask' ? `<span class="ds-cnt" data-live="fl-cnt">${cnt}</span>` : has && it.id === 'lantern' ? `<span class="ds-cnt" data-live="fp-cnt">${cnt}</span>` : ''}
            </button>`
          })
          .join('')}
      </div>
      <div class="ds-eff-strip">
        <span class="ds-eff-k">${sel.name}</span>
        <span class="ds-eff-v">${sel.effect(pa, d)}</span>
      </div>
      <div class="ds-sub-actions">
        <button type="button" class="ds-cmd" data-ds-lore="main"><kbd>L</kbd> ${state.showLore ? 'Show Numerical Stats' : 'Inspect Item Lore'}</button>
        ${sel.usable && d && !d.result ? `<button type="button" class="ds-cmd ds-cmd-hi" data-ds-use="heal" data-live-drink="main"${canDrink(d) ? '' : ' disabled'}>${canDrink(d) ? 'Use Tincture Now' : drinkReason(d)}</button>` : ''}
        <button type="button" class="ds-cmd" data-a="pause">Close Pack</button>
      </div>
    </div>`
  }

  const renderInventoryPane = (d?: Duel) => {
    const filters: { id: InvFilter; label: string }[] = [
      { id: 'all', label: 'All' },
      { id: 'arms', label: 'Arms' },
      { id: 'attire', label: 'Attire' },
      { id: 'relics', label: 'Evidence' },
      { id: 'remnants', label: 'Remnants' },
    ]
    const list = unlockedItems().filter(it => state.invFilter === 'all' || it.category === state.invFilter)
    const cells = 15
    const sel = selectedItem()

    let grid = ''
    for (let i = 0; i < cells; i++) {
      const it = list[i]
      if (it) {
        const active = sel.id === it.id
        const cnt = it.count(pa, d)
        const liveAttr = it.id === 'flask' ? ' data-live="fl-cnt"' : it.id === 'lantern' ? ' data-live="fp-cnt"' : ''
        grid += `<button type="button" class="ds-cell${active ? ' sel' : ''}" data-ds-item="${it.id}"${active || (i === 0 && !list.some(x => x.id === sel.id)) ? ' autofocus' : ''} title="${it.name}">
          ${iconHtml(it)}
          <span class="ds-cell-cnt"${liveAttr}>${cnt}</span>
        </button>`
      } else {
        grid += `<div class="ds-cell empty" aria-hidden="true"></div>`
      }
    }

    return `<div class="ds-pane">
      <div class="ds-subtabs" role="tablist">
        ${filters
          .map(
            f =>
              `<button type="button" class="ds-subtab${state.invFilter === f.id ? ' on' : ''}" data-ds-filter="${f.id}">${f.label}</button>`,
          )
          .join('')}
      </div>
      <div class="ds-inv-grid">${grid}</div>
      <div class="ds-eff-strip">
        <span class="ds-eff-k">${sel.name}</span>
        <span class="ds-eff-v">${sel.effect(pa, d)}</span>
      </div>
      <div class="ds-sub-actions">
        <button type="button" class="ds-cmd" data-ds-lore="main"><kbd>L</kbd> ${state.showLore ? 'Show Numerical Stats' : 'Read Lore Entry'}</button>
        ${sel.usable && d && !d.result ? `<button type="button" class="ds-cmd ds-cmd-hi" data-ds-use="heal" data-live-drink="main"${canDrink(d) ? '' : ' disabled'}>${canDrink(d) ? 'Use Item' : drinkReason(d)}</button>` : ''}
        <button type="button" class="ds-cmd" data-a="pause">Close Pack</button>
      </div>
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

    const threats = [
      { name: layoutEnemies.road.name, hp: foeStats(108, true), alive: pa ? pa.alive('road') : false },
      { name: layoutEnemies.east.name, hp: foeStats(235, true), alive: pa ? pa.alive('east') : false },
      { name: layoutEnemies.west.name, hp: foeStats(220, true), alive: pa ? pa.alive('west') : false },
      { name: layoutEnemies.fiend.name, hp: foeStats(680, false), alive: pa ? pa.alive('fiend') : !d?.result },
      { name: layoutEnemies.bell.name, hp: foeStats(860, false), alive: pa ? pa.alive('bell') : false },
    ]

    return `<div class="ds-status-full">
      <div class="ds-status-cols">
        <section class="ds-ledger">
          <div class="ds-sec-hd"><span>INVESTIGATOR RECORD</span><span>${cycleLabel(d)}</span></div>
          <div class="ds-kv"><span>Order</span><b>Houston Arson Bureau</b></div>
          <div class="ds-kv"><span>Current Zone</span><b data-live="area">${locationLabel()}</b></div>
          <div class="ds-kv"><span>Check-Lantern</span><b>${pa ? pa.rested : 'Practice Arena'}</b></div>
          <div class="ds-kv"><span>Elapsed Vigil</span><b data-live="time">${timeStr}</b></div>
          <div class="ds-kv"><span>Deaths</span><b>${deaths}</b></div>
          <div class="ds-kv"><span>Evidence Logged</span><b class="ds-amber">${clues} / 3</b></div>
          <div class="ds-sec-hd" style="margin-top:.55em"><span>ATTRIBUTES</span><span>LVL ${12 + clues * 4 + (lv - 1) * 3}</span></div>
          <div class="ds-kv-grid">
            <div class="ds-kv"><span>Vitality</span><b>20</b></div>
            <div class="ds-kv"><span>Endurance</span><b>22</b></div>
            <div class="ds-kv"><span>Attunement</span><b>${14 + (pa && pa.file.clues & 4 ? 6 : 0)}</b></div>
            <div class="ds-kv"><span>Might</span><b>${18 + (pa && pa.file.clues & 2 ? 5 : 0)}</b></div>
            <div class="ds-kv"><span>Resolve</span><b>${16 + (pa && pa.file.clues & 1 ? 4 : 0)}</b></div>
            <div class="ds-kv"><span>Poise</span><b>24</b></div>
          </div>
        </section>

        <section class="ds-ledger">
          <div class="ds-sec-hd"><span>LIVE COMBAT PARAMETERS</span><span>120 HZ</span></div>
          <div class="ds-kv"><span>Health</span><b data-live="hp">${h ? Math.ceil(h.health) : 100} / 100</b></div>
          <div class="ds-kv"><span>Stamina (31/s)</span><b data-live="sp">${h ? Math.round(h.stamina) : 100} / 100</b></div>
          <div class="ds-kv"><span>Ghost-Flame Focus</span><b data-live="fp">${h ? h.focus.toFixed(1) : '2.0'} / ${maxFocus.toFixed(1)}</b></div>
          <div class="ds-kv"><span>Crimson Flasks (+${flaskHealth})</span><b data-live="fl">${h?.flasks ?? flCap} / ${flCap}</b></div>
          <div class="ds-kv"><span>Light / Return / Cleave</span><b>${Math.round(29 * axeMult)} / ${Math.round(34 * axeMult)} / ${Math.round(45 * axeMult)}</b></div>
          <div class="ds-kv"><span>Heavy / Backstab</span><b class="ds-amber">${Math.round(68 * axeMult)} / ${Math.round(200 * axeMult)}</b></div>
          <div class="ds-kv"><span>Lantern Beam / Splash</span><b>${Math.round(54 * burstMult)} / ${Math.round(27 * burstMult)}</b></div>
          <div class="ds-kv"><span>Equip Weight</span><b>${totalWeight()} / ${MAX_EQUIP_LOAD.toFixed(1)} (Mid)</b></div>
          <div class="ds-kv"><span>Defenses (Phys/Fire/Flood)</span><b>48 / 64 / 39</b></div>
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
          <div class="ds-sub-actions" style="margin-top:.65em">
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

    const subNav = `<div class="ds-subtabs" role="tablist">
      <button type="button" class="ds-subtab${state.sysSub === 'session' ? ' on' : ''}" data-ds-sys="session">Session</button>
      <button type="button" class="ds-subtab${state.sysSub === 'display' ? ' on' : ''}" data-ds-sys="display">Retro Display &amp; Physics</button>
      <button type="button" class="ds-subtab${state.sysSub === 'controls' ? ' on' : ''}" data-ds-sys="controls">Bindings</button>
    </div>`

    let body = ''
    if (state.sysSub === 'session') {
      body = `<div class="ds-sys-list">
        <button type="button" class="ds-sys-btn primary" id="p" data-a="start" autofocus><span>${pa ? (inRun ? 'Return to Parish' : 'Enter Parish') : !diff && inRun ? 'Return to Duel' : 'Begin Vigil ' + choice}</span><kbd>Esc</kbd></button>
        ${inRun && !diff ? `<button type="button" class="ds-sys-btn" id="rs" data-a="retry"><span>${pa ? 'Respawn at Last Lantern' : 'Restart Vigil'}</span><kbd>R</kbd></button>` : ''}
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
        <button type="button" class="ds-sys-btn" data-a="motion"><span>Camera Motion</span><b>${preferences.reduced ? 'Reduced' : 'Full'}</b></button>
        <button type="button" class="ds-sys-btn" data-a="mute"><span>Parish Audio</span><b>${preferences.muted ? 'Muted' : 'Active'}</b></button>
        ${document.fullscreenEnabled ? `<button type="button" class="ds-sys-btn" data-a="fullscreen"><span>Display Viewport</span><b>${document.fullscreenElement ? 'Exit Fullscreen' : 'Fullscreen'}</b></button>` : ''}
        <button type="button" class="ds-sys-btn primary" id="p" data-a="pause"><span>Close Menu</span><kbd>Esc</kbd></button>
      </div>`
    } else {
      body = `<div class="ds-controls-wrap">${controlsMarkup}
        <div class="ds-sub-actions" style="margin-top:.65em">
          <button type="button" class="ds-cmd" id="p" data-a="pause" autofocus>Close Menu</button>
        </div>
      </div>`
    }

    return `<div class="ds-pane">${subNav}${body}</div>`
  }

  const renderSystemSide = () => {
    const cv = document.getElementById('game') as HTMLCanvasElement | null
    const resStr = cv ? `${cv.width} × ${cv.height}` : '540p'
    return `<aside class="ds-side" aria-label="System telemetry">
      <div class="ds-sec-hd"><span>RENDER &amp; SIMULATION PIPELINE</span><span>NEO-RETRO</span></div>
      <div class="ds-kv"><span>Internal Buffer</span><b>${resStr}</b></div>
      <div class="ds-kv"><span>Resolution Preset</span><b class="ds-amber">${preferences.retroScale.toUpperCase()}</b></div>
      <div class="ds-kv"><span>Color Quantization</span><b>${preferences.dither ? '4×4 Bayer · 15-bit' : 'Smooth Filmic'}</b></div>
      <div class="ds-kv"><span>Material Profile</span><b>De-PBR · Weighted Normals</b></div>
      <div class="ds-kv"><span>Corpse Physics</span><b class="ds-amber">${preferences.ragdolls ? 'crashcat 60Hz Ragdoll' : 'Animated Collapse'}</b></div>
      <div class="ds-kv"><span>Combat Tick</span><b>120 Hz Fixed Step</b></div>
      <div class="ds-kv"><span>Menu Pause Policy</span><b class="ds-amber">Disabled (Live World)</b></div>
      <div class="ds-kv"><span>Shadow Map</span><b>${preferences.low ? '1024² PCF' : '2048² PCF'}</b></div>
      <div class="ds-sec-hd ds-sec-live"><span>DIEGETIC NOTICE</span><span>ST. JUDE</span></div>
      <div class="ds-lore-box">
        <p>Opening your pack or ledger does not stay the hand of any creature in the parish. Listen for footsteps, iron chains, and the flare of glass behind the veil.</p>
      </div>
    </aside>`
  }

  function render(d?: Duel, preferredFocus?: string | null) {
    lastDuel = d ?? lastDuel
    const curDuel = lastDuel
    const h = curDuel?.hero
    const hpStr = h ? `${Math.ceil(h.health)}/100` : '100/100'
    const spStr = h ? `${Math.round(h.stamina)}` : '100'
    const flCap = maxFlasks + (pa ? pa.file.clues & 1 : 0)
    const flStr = `${h?.flasks ?? flCap}`
    const showItemSide = state.tab === 'equipment' || state.tab === 'inventory'
    const showSysSide = state.tab === 'system' && state.sysSub !== 'controls'
    const hadFocusInside = root.contains(document.activeElement)
    const restoreSel = preferredFocus !== undefined ? preferredFocus : focusSelectorOf(document.activeElement)
    const inHitFlash = hitFlashUntil > performance.now()

    const mainHtml =
      state.tab === 'equipment'
        ? renderEquipmentPane(curDuel)
        : state.tab === 'inventory'
          ? renderInventoryPane(curDuel)
          : state.tab === 'status'
            ? renderStatusPane(curDuel)
            : renderSystemPane()

    root.innerHTML = `<div class="ds-shell${inHitFlash ? ' ds-hit' : ''}">
      <header class="ds-ribbon">
        <div class="ds-tabs" role="tablist">
          <span class="ds-crest-mini" aria-hidden="true"></span>
          ${TABS.map(
            t =>
              `<button type="button" role="tab" aria-selected="${state.tab === t}" class="ds-tab${state.tab === t ? ' on' : ''}" data-ds-tab="${t}">${TAB_LABELS[t]}</button>`,
          ).join('')}
        </div>
        <div class="ds-live-strip">
          <span class="ds-live-dot" aria-hidden="true"></span>
          <span class="ds-live-loc" data-live="area">${locationLabel()}</span>
          <span class="ds-live-stat">HP <b data-live="hp-mini">${hpStr}</b></span>
          <span class="ds-live-stat">SP <b data-live="sp-mini">${spStr}</b></span>
          <span class="ds-live-stat">FLK <b data-live="fl-mini">${flStr}</b></span>
        </div>
      </header>
      <div class="ds-main${showItemSide || showSysSide ? ' two-col' : ''}">
        ${mainHtml}
        ${showItemSide ? renderSidePanel(curDuel) : showSysSide ? renderSystemSide() : ''}
      </div>
      <footer class="ds-foot">
        <div class="ds-hints">
          <span><kbd>Q</kbd><kbd>E</kbd> Category</span>
          <span><kbd>L</kbd> Toggle Lore</span>
          <span><kbd>Enter</kbd> Select</span>
          <span><kbd>Esc</kbd> Close</span>
        </div>
        <div class="ds-tension" data-live="tension">${inHitFlash ? 'STRUCK IN PACK · WORLD LIVE' : 'LIVE WORLD · UNPAUSED'}</div>
      </footer>
    </div>`

    // Restore focus seamlessly across DOM re-renders (never dropping focus to body or jumping to Close Pack!)
    if (hadFocusInside || preferredFocus) {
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
    set('area', locationLabel())
    set('time', duration(pa ? pa.file.elapsed : d.elapsed))

    const ok = canDrink(d)
    const reason = drinkReason(d)
    root.querySelectorAll<HTMLButtonElement>('[data-live-drink]').forEach(btn => {
      btn.disabled = !ok
      const want = ok ? (btn.dataset.liveDrink === 'side' ? `Drink Flask (+${flaskHealth})` : 'Use Tincture Now') : reason
      if (btn.textContent !== want) btn.textContent = want
    })

    const tookHit = d.events.some(e => e.kind === 'damage')
    const shell = root.querySelector('.ds-shell')
    if (tookHit) {
      hitFlashUntil = performance.now() + 900
      shell?.classList.add('ds-hit')
      set('tension', 'STRUCK IN PACK · WORLD LIVE')
    } else if (hitFlashUntil && performance.now() > hitFlashUntil) {
      hitFlashUntil = 0
      shell?.classList.remove('ds-hit')
      set('tension', 'LIVE WORLD · UNPAUSED')
    }
  }

  root.addEventListener('click', e => {
    const el = (e.target as HTMLElement | null)?.closest<HTMLElement>(
      '[data-ds-tab],[data-ds-sys],[data-ds-filter],[data-ds-item],[data-ds-lore],[data-ds-use],[data-ds-vigil]',
    )
    if (!el) return
    if (el.dataset.dsTab) {
      state.tab = el.dataset.dsTab as MenuTab
      render(undefined, `[data-ds-tab="${state.tab}"]`)
    } else if (el.dataset.dsSys) {
      state.sysSub = el.dataset.dsSys as SystemSub
      render(undefined, `[data-ds-sys="${state.sysSub}"]`)
    } else if (el.dataset.dsFilter) {
      state.invFilter = el.dataset.dsFilter as InvFilter
      render(undefined, `[data-ds-filter="${state.invFilter}"]`)
    } else if (el.dataset.dsItem) {
      state.selectedId = el.dataset.dsItem
      render(undefined, `[data-ds-item="${state.selectedId}"]`)
    } else if (el.dataset.dsLore) {
      state.showLore = !state.showLore
      render(undefined, `[data-ds-lore="${el.dataset.dsLore}"]`)
    } else if (el.dataset.dsUse) {
      dispatch('heal')
    } else if (el.dataset.dsVigil) {
      onVigilStep(+el.dataset.dsVigil)
      render(undefined, `[data-ds-vigil="${el.dataset.dsVigil}"]`)
    }
  })

  return {
    state,
    render,
    tickLive,
    openTab(tab: MenuTab, sysSub?: SystemSub, d?: Duel) {
      state.tab = tab
      if (sysSub) state.sysSub = sysSub
      render(d, `[data-ds-tab="${state.tab}"]`)
    },
    stepTab(dir: number) {
      const i = (TABS.indexOf(state.tab) + dir + TABS.length) % TABS.length
      state.tab = TABS[i]
      render(undefined, `[data-ds-tab="${state.tab}"]`)
    },
    toggleLore() {
      state.showLore = !state.showLore
      const keep = focusSelectorOf(document.activeElement) ?? `[data-ds-item="${state.selectedId}"]`
      render(undefined, keep)
    },
    refresh(d?: Duel) {
      render(d)
    },
  }
}
