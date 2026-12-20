type K='touch'|'keyboard'
export type Controller='xbox'|'playstation'|'nintendo'
export type Device=K|Controller
export const family=(id='')=>/054c|dual(sense|shock)|playstation|sony|\bps[345]\b/i.test(id)
 ? 'playstation' : /057e|nintendo|switch pro|joy-?con/i.test(id) ? 'nintendo' : 'xbox'
export class Devices {
 current!: Device; #b!: K; #i = -1; #s: [boolean[], number[]|undefined, string][] = []
 constructor(t = false) { this.use(t ? 'touch' : 'keyboard') }
 use(d: K) { this.current = this.#b = d }
 sample(ps: (Gamepad|null)[], f: boolean) {
  let r, o = 0, t = this, w = t.#i, s = t.#s, m = Math.abs
  for (let i = 0; i < Math.max(ps.length, s.length); i++) {
   const pad = ps[i]
   if (pad?.mapping !== 'standard' || pad.connected === false) {
    // Pads can stay hidden briefly after focus returns. Forget stick motion,
    // but a held button on the same pad still needs a release before another hit.
    if (s[i]) s[i][1] = undefined
    continue
   }
   const [pb, pa] = s[i]?.[2] === pad.id ? s[i] : [], b = pad.buttons.map(x => x.pressed),
    a = pad.axes.slice(0, 4), hit = (k: number) => b[k] && !pb?.[k]
   if (f && (b.some((_,k) => hit(k)) || a.some((v,k) => m(v)>.25 && (m(o=pa?.[k]??0)<=.25 || m(v-o)>.24))))
    t.#i = i, t.current = family(pad.id)
   if (t.#i === i) r = { pad, hit, changed: w !== i || !pb }
   s[i] = [b, a, pad.id]
  }
  return r ?? (t.#i = -1, t.use(t.#b), r)
 }
}
