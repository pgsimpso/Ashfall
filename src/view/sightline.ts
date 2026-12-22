import { Box3, Ray, Vector3 as V3, type PerspectiveCamera } from 'three'
import type { Opponent } from '../game/duel.ts'
import { elevation, entryPier as ep, floorAt as fa, lanterns, veilPier as vp, type GateState } from '../game/layout.ts'
import { angleDelta as da, bearing as br, clamp as cl, lerp as L, ramp as R, type Point } from '../game/math.ts'
import { descent } from '../game/stairs.ts'
import { damp } from './motion.ts'
type N = number
const { abs, atan2, cos, max, min, PI, sin, tan } = Math,
  box = ([a,b,c,d,Y=20,y=-16]:N[]) => new Box3(new V3(a,y,c),new V3(b,Y,d)),
  sym = ([a,b,c,d,...r]:N[]) => [[-b,-a,c,d,...r],[a,b,c,d,...r]],
  sq = (x:N,z:N,r:N,...y:N[]) => [x-r,x+r,z-r,z+r,...y]
const W = [
  ...lanterns.map(({x,y,z})=>sq(x,z,.47,y+1.8,y)),
  [-6.6,-3.7,23.25,31.95,.1,-3],[-2.42,2.42,-.4,.4,20,4.6],[-15,15,-37,-.05,-.03],[-15,15,-37,-36.45],
  ...[[-10.7,10.7,40.42,40.64],[-10.75,-10.53,14,40.6],[10.53,10.75,24.5,40.6],[10.6,30.6,24.39,24.61],
    [30.4,30.62,12.86,24.5],[11,22.2,12.35,12.69],[28,30.6,12.35,12.69]].map(v=>[...v,-1.48,-3]),
  [-15.46,-14.54,-37,-6.38],[-15.46,-14.54,-2.61,0],[13.08,15.37,-37.9,0],[-15.45,-14.55,-6.4,-2.6,20,3.4],
  [-4.55,4.55,-36.5,-33.7,2.65,0],[-11.6,-10.4,-2.1,-.75,2.8,0],[-24.57,-24.33,-44.9,-1.1,1.5,0],[-24.5,-2.3,-44.92,-44.72,1.5,0],
  [-15.26,-15.04,-39.28,-36.5,1.2,0],[-24.5,-15.1,-1.3,-1,1.5,0],[14,22.36,-3,12.63,-1.2],[27.64,58,-3,12.63,-1.2],
  [15.1,15.52,-39.38,-38.16,-6.65,-9],[14,22.24,-3.56,-1.5],[27.76,58,-3.56,-1.5],[21,29,-3.1,-.8,12,-4.52],
  [14.5,56,-58,-56.24],[14.45,15.2,-58,-45.55],[-18,-2.28,-46,-38,.25],[-3.46,15.35,-38.51,-36.92,1],[-3.46,15.35,-47,-45.49,1],
  [2.44,15.32,-46,-38,.04,-1.74],[2.43,3.21,-46,-38,1.26,-4],[14.25,15.15,-44.83,-39.17,20,-4.78],
  [14.26,15.1,-44.99,-44.15],[14.26,15.1,-39.85,-39.01],
  ...[[2.36,15,-.36,.38],[2.96,15,-8.61,-7.82],[6.8,14.1,0,3.17],[5,10.86,0,13.5,.1,-6],[4.96,5.6+.64,1.12,2.46,2.8,0],
    [6.92,8.2,-35.3,-34,2.8,0],[9.66,10.54,-33,-11,1.64,0],sq(vp.x,vp.z,.82,5.9,0),sq(ep.x,ep.z,.73,4.7,0),
    sq(2.27,-44.82,.42),sq(2.27,-39.18,.42),...[-10,-16,-22,-28,-34].map(z=>[10.09,10.88+.79,z-.84,z+.84])].flatMap(sym),
  ...[16.1,34.35].flatMap(x=>[-15.9,-31.17,-51.9].map(z=>sq(x,z,1)))
].map(box),
  [D,G,V] = [[-2.42,2.42,-.22,.22],[14.49,14.92,-44.31,-39.69],[-3,3,-8.72,-7.71]].map(box),
  ry = new Ray(), ln = new V3(), ht = new V3(), fw = new V3()
export const staticBoxes = W
export const gateBoxes = { doors: D, sluice: G, veil: V }
export class Sightline {
  private s: Record<string,N> = { b:0 }
  adjust(c: PerspectiveCamera, h: Point, y: N, g: GateState, dt: N, lk?: Opponent) {
    const s = this.s, e = c.position, r = c.rotation, {x,z1,z2,width:w} = descent, hw = w/2, k = damp(dt,16),
      ap = R(hw+.6,hw-.5,abs(h.x-x))*R(z1-3,z1,e.z)*R(z2+4,z2+1.5,e.z), m = hw-.75,
      sl = cl(cl(e.x,x-m,x+m)-e.x,-.94,.94)*ap*R(1.6,3.6,abs(e.z-h.z))
    s.b = lk ? L(s.b,1,k) : 0
    if (sl) { const b = br(e,h); e.x += sl; r.y += da(br(e,h),b)*.72*s.b*R(.9,.54,c.aspect) }
    const fl = ap>0&&e.z>=z1&&e.z<=z2 ? elevation('descent',e.z,g) : fa(e,g),
      ok = (v?:N) => v!=null&&abs(v-y)<2.56, sp = ok(fl), up = sp ? max(0,fl!-y) : 0,
      rs = (s.u = max(up-.3,L(s.u??up,up,k)))+.52-e.y
    if (rs>0) { e.y += rs; r.x -= atan2(rs,4.57) }
    const o = ry.origin.set(h.x,y+1.4,h.z), di = ry.direction
    ln.copy(e).y += y; let fr = ln.distanceTo(o), d = fr; di.subVectors(ln,o).normalize()
    if (!sp) { let lo = 0, hi = d, i = 7; while (i--) { const q = (lo+hi)*.5; ok(fa(ry.at(q,ht),g)) ? lo=q : hi=q } fr = L(lo,d,R(1.1,1.54,L(.75,e.y,lo/d))) }
    const t = (b:Box3) => ry.intersectBox(b,ht) && (fr = min(fr,ht.distanceTo(o)-.3))
    W.forEach(t); g.doors||t(D); g.sluice||t(G); g.veil||t(V)
    const sh = max(0,d-max(fr,lk==='bell'?4.7:lk==='fiend'?4.1:3.1)), ol = s.p??sh
    e.addScaledVector(di,-(s.p = cl(L(ol,sh,damp(dt,sh>ol?14:9)),0,max(0,d-3.1))))
    const hf = c.fov*PI/360, lm = L(.24,hf-.03,R(.26,1.25,fr))
    s.a = L(s.a??lm,lm,k); r.x = min(r.x,s.a+atan2(.55-e.y,(e.x-h.x)*sin(r.y)+(e.z-h.z)*cos(r.y))); c.getWorldDirection(fw)
    const dp = max(0,-fw.dot(di)), v = cos(r.x), dr = tan(hf)*v-fw.y,
      nr = c.near = max(.065,(d-s.p)*dp-max(.22,-fw.y*.52,.24+fw.y*1.4,fr*dp)), lf = max(0,nr*dr+.02-e.y), pl = s.l??lf
    s.l = min(pl+6*dt,L(pl,lf,k)); c.translateY(s.l/v); if (dr>0) c.near = min(nr,(e.y-.01)/dr); c.updateProjectionMatrix()
  }
}
