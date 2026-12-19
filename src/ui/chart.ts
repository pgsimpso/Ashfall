import { areas, evidence, lanterns } from '../game/layout.ts'
import { waypoint } from '../game/wayfinder.ts'
import type { Parish } from '../game/parish.ts'

// North is -Z. Keep the plan in world units so the investigator, pickups,
// landing and heading stay accurate as the camera turns and the lift moves.
export function drawChart(element: HTMLElement, parish: Parish) {
  const { hero, file, gates } = parish
  const next = waypoint(parish)
  const lines = (n: number, x: number, z: number, w: number) =>
    Array.from({ length: n }, (_, i) => '<path d="M' + x + ' ' + (z + 1.18 * i) + 'h' + w + '"/>').join('')
  const seal = (x: number, z: number, open: boolean) =>
    '<use href="#' + (open ? 'cleared' : 'barred') + '" x="' + x + '" y="' + z + '"/>'
  const tags = evidence.map((e, i) => {
    const collected = !!(file.clues & (1 << i))
    return '<g transform="translate(' + e.x + ' ' + e.z + ')" class="evidence' + (collected ? ' found' : '') +
      '"><path d="M-2.1-1.7H2.1V1.7H-2.1Z"/><text y=".92">' + (i + 1) + '</text></g>'
  }).join('')
  const pins = lanterns.map(l => '<use href="#save" x="' + l.x + '" y="' + l.z + '"/>').join('')
  element.innerHTML = `
    <svg class="plan" viewBox="-37 -56 97 100" aria-label="Map of St. Jude Parish" role="img">
      <defs>
        <pattern id="water" patternUnits="userSpaceOnUse" width="5" height="3">
          <path d="M0 1q1-1 2.5 0t2.5 0" stroke="#9ba3a2" stroke-width=".13" opacity=".39"/>
        </pattern>
        <g id="save">
          <path d="M0-2.4q-4 4 0 4.4Q3.2 1 0-2.4" fill="#8fe9ff" stroke="#222" stroke-width=".4"/>
        </g>
        <g id="barred" stroke="#ff9877" stroke-width=".56" fill="none">
          <path d="M-1-0.5v-1a1 1 0 0 1 2 0v1"/><rect x="-1.6" y="-.5" width="3.2" height="2.35" fill="#491f15"/>
        </g>
        <g id="cleared"><path d="M-1.9 0l1.4 1.5 2.6-3" stroke="#dfc289" stroke-width=".6" fill="none"/></g>
      </defs>
      <path d="M-36-55H59V43H-36Z" fill="url(#water)"/>
      <g fill="#34291e" stroke="#c9a26e" stroke-width=".34" stroke-linejoin="round">
        <path d="M-24-44H0v4h-15.8v33.85h7v3.3h-7v1.4H-24Z"/>
        <path d="M-10 0v-31l5-4H5l5 4V0H-10ZM-4.5 0H4.5V14h-9Z"/>
        <path d="M-10 40V14h21v-1h19v11H11v16Z"/>
      </g>
      <g fill="#18282e" stroke="#92afb2" stroke-width=".34">
        <path d="M0-43.8h16v3.6H0Z"/>
        <path d="M22.7 13V-3H19v-11h4v-20h4v8.3h13V-27h9v23h-9v-2.3h-9V-3h-3.7v16Z
          M27-22.3v8.3h4v4.3h9v-12.6Z" fill-rule="evenodd"/>
        <circle cx="25" cy="-42" r="9.65"/><circle cx="25" cy="-42" r="8.05" fill="none"/>
        <rect x="-2.3" y="-44.1" width="4.6" height="4.2" stroke="#e4b872"/>
      </g>
      <g stroke="#d2b886" stroke-width=".21" opacity=".76" fill="none">
        <path d="M-10-8h7m6 0h7M-8-9v-21l4-3H4l4 3v21M-8-13h-3m19 0h3M-8-19h-3m19 0h3M-8-25h-3m19 0h3"/>
        ${lines(8, -4.5, 4, 9)}${lines(13, 22.7, -2.2, 4.6)}
        <path d="M-9 21v14h6V21ZM-9 31h6M-9 24h6M-1.8-43.7l3.6 3.4m0-3.4-3.6 3.4"/>
      </g>
      <g class="labels">
        <text x="-29" y="-19" transform="rotate(-90 -29 -19)">Cloister</text>
        <text x="0" y="-20">Nave</text><text x="25" y="-41">Cistern</text>
        <text x="54" y="-16" transform="rotate(-90 54 -16)">Forebay</text>
        <text x="35" y="3" transform="rotate(-90 35 3)">Spillway</text>
        <text x="0" y="-48">Lift</text><text x="0" y="40">Engine 7</text>
        <text x="48" y="-47">N</text><path d="M48-46l-2 7 2-2 2 2Z" fill="#d6ae75"/>
      </g>
      ${seal(0, 0, file.doors)}${seal(15, -42, file.sluice)}${seal(0, -8, gates.veil)}
      ${pins}${tags}
      ${next ? `<g transform="translate(${next.x} ${next.z})"><path d="M0-2.3 2.3 0 0 2.3-2.3 0Z" fill="#ffd77a55" stroke="#ffda86" stroke-width=".5"/></g>` : ''}
      <g transform="translate(${hero.x} ${hero.z}) rotate(${hero.yaw * 180 / Math.PI})">
        <circle r="3.9" fill="#151008a0" stroke="#fbf1cc" stroke-width=".22"/>
        <path d="M0-3.4 2.3 2.6 0 1.4-2.3 2.6Z" fill="#fff5d4"/>
      </g>
    </svg>
    <div class="legend"><span>${areas[parish.area]}</span>
      <span>${next ? '◇ ' + next.label : ''}</span></div>`
}
