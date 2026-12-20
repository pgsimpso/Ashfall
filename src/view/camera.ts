import { Vector3, type PerspectiveCamera } from 'three'
import { angleDelta as da, bearing as br, clamp, distance as di, lerp as L, offset as mv, ramp as R } from '../game/math.ts'
import { actions, attacks, backstabRelease, hall, type Action } from '../game/moves.ts'
import type { Duel } from '../game/duel.ts'
import { damp, pulse } from './motion.ts'
const { abs, atan2, cos, exp, max, PI, sin } = Math, up = new Vector3(0,1,0)
export class ChaseCamera {
  private s = { y:0, c:0, m:0, r:0, p:0, k:0, a:0, l:true, t:0, u:0, Y:0, P:0, A:0, B:0, F:0, v:new Vector3(), q:new Vector3() }
  private sel?: Duel['fiend']; private last?: Duel; private act?: Action
  private backstabSide = 0
  reducedMotion = false; district = false
  kick(n: number, a?: Action) { if (n < this.s.k) return; this.s.k = n; this.s.a = 0; this.act = a }
  update(c: PerspectiveCamera, d: Duel, dt: number, t: number, end: number, op = 0) {
    const s = this.s, h = d.hero, f = d.fiend, tg = br(h,f), tt = d.foes.length > 1 ? .35 : .26, lk = d.locked,
      e = c.position, r = c.rotation, ap = c.aspect, rm = this.reducedMotion, w = this.district
    if (this.last !== d) {
      const kp = w && this.last && di(this.last.hero,h) < 1.1
      this.last = d; s.k = s.p = s.c = s.m = s.r = s.t = 0; s.y = tg; this.sel = f; if (!kp) s.l = lk
    }
    if (s.l !== lk || (lk && this.sel !== f)) {
      this.sel = f; s.l = lk; s.A = lk ? s.Y : r.y; s.B = s.P; s.F = c.fov; s.u = 0
      s.v.copy(s.q).applyAxisAngle(up,-s.A); s.t = rm ? 0 : tt; s.y = tg
    }
    if (lk) {
      const ds = di(h,f), k = damp(dt,8.6), lh = f.attack === 'lash', dk = d.kind, rg = d.regular, ac = this.act
      let fk = 0, g: number
      for (const o of d.foes) if (o !== f && o.health > 0 && (g = di(h,o)) < 10 && (!d.inWorld || (o.alerted && d.targetable(o)))) fk = max(fk,R(10,7,g))
      s.p = L(s.p,fk,damp(dt,5)); s.y += da(s.y,tg)*k; s.c = L(s.c,R(5.1,1.26,ds),k)
      s.m = max(s.m,R(.43,1.57,d.elapsed),R(5.22,1.88,ds))
      const at = f.time - (lh ? attacks.lash : attacks.leap).contact
      s.r = L(s.r,(f.attack === 'leap' || lh) && !d.result ? pulse(-1.14,-.67,-.29,.04,at) : 0,k)
      const pk = R(0,1,s.p), cb = w ? 1 : s.m, nr = s.c, rs = s.r*R(7.5,3,ds), n = 1-R(.47,1.52,ap), pt = 1-R(.54,1,ap),
        bl = dk === 'bell', fl = bl && !rm ? rs : 0, df = d.result === 'lose' ? R(0,2,end) : 0,
        sd = L(1.81-n*.93,1.8+nr*(rg ? 1.42 : 1.7)-n*.69,cb) - pk*pt*.72,
        bk = L(3.39+n*1.25,4.82-nr*(rg ? 2.64 : 2.33)+pt+fl*(.65+pt),cb) + pk*(.78+pt*2.72),
        ov = mv(mv(h,s.y,-bk),s.y+PI/2,sd), ht = L(1.65+n*.47,2.35+.23*nr+pt*.53,cb) - df*.46 + pk*1.02,
        ba = br(ov,f), yw = ba - L(.095-n*.041,clamp(da(br(ov,h),ba)*.43,.035,.156),cb)*(1-pk*(.5+pt*nr)),
        hp = atan2(ht-1.11+df*.53,di(ov,h)), fy = bl ? 2.36 : dk === 'hound' ? .93 : dk === 'watch' || dk === 'choir' ? 1.18 : 1.554,
        fp = atan2(ht-(d.height(f)-d.height(h))-fy-rs*.68-fl*.74,di(ov,f)), pi = L(.022+n*.092,L(hp,fp,.56)+.005,cb),
        sw = ac === 'light' ? 1 : ac === 'return' ? -1 : 0, tl = sw ? -.08 : ac ? -.34 : .29,
        im = rm ? 0 : s.k*(1-1.65*R(0,sw ? .078 : .12,s.a))
      c.fov = L(53,rg ? 56+1.5*nr : 59+5.5*nr,cb) + 11*n + L(9,8*pk-2,cb)*pt + rs*5 + (bl ? 5*nr+fl*4 : 0) + (pk*8 + im*(ac ? -7 : 7))
      e.set(ov.x,ht,ov.z); r.set(-pi+im*tl,-yw+im*sw*.31,0,'YXZ')
    } else {
      s.p = 0
      const { viewYaw:y, viewPitch:p } = d, n = 1-R(.45,1.35,ap), bk = 4.57+n*.86,
        ov = mv(mv(h,y+PI/2,.73-n*.39),y,-bk*cos(p)), tr = rm ? 0 : s.k
      c.fov = 61 + 10*n + tr*18 + (rm ? 0 : 8*(1-n)*op)
      e.set(ov.x,max(.48,1.36+bk*sin(p))+tr*sin(t*105),ov.z); r.set(-p+tr*.43*cos(t*119),-y,0,'YXZ')
    }
    if (s.t > 0) {
      s.t -= dt
      const bw = R(0,tt,s.t)
      e.x -= h.x; e.z -= h.z; e.applyAxisAngle(up,-r.y).lerp(s.v,bw); s.u += da(s.A+s.u,r.y)
      r.y = s.A+s.u*(1-bw); r.x = L(r.x,s.B,bw); c.fov = L(c.fov,s.F,bw)
      e.applyAxisAngle(up,r.y); e.x += h.x; e.z += h.z
    }
    // Keep the ordinary orbit running underneath the shot, including lock changes on a kill.
    s.q.set(e.x-h.x,e.y,e.z-h.z); s.Y = r.y; s.P = r.x
    const target = d.backstabTarget
    if (target && !rm) {
      const { contact, duration } = actions.backstab
      const weight = pulse(0,contact,backstabRelease,duration,h.time)
      const center = { x:(h.x+target.x)/2, z:(h.z+target.z)/2 }, yaw = br(e,center), facing = br(h,target)
      // Favor the axe arm, but stay on the near side if the player already has a side view.
      if (!this.backstabSide) this.backstabSide = da(yaw,facing) < -.5 ? 1 : -1
      const turn = da(yaw,facing+this.backstabSide*1.16)
      const orbit = turn*R(PI,2.2,abs(turn))*weight
      const portrait = R(1,.45,ap), radius = 3.25+.85*portrait
      const eye = mv(center,yaw+orbit,-L(di(e,center),radius,weight))
      const impact = s.k*(1-1.65*R(0,.12,s.a))
      e.set(eye.x,L(e.y,1.75,weight),eye.z)
      r.y += da(r.y,-yaw)*weight - orbit
      r.x = L(r.x,-atan2(.61,radius)-impact*.31,weight)
      c.fov = L(c.fov,48+16*portrait-impact*9,weight)
    } else this.backstabSide = 0
    s.k *= exp(-dt*13); s.a += dt
    c.near = w ? .065 : max(.065,(abs(e.x)-8.3*hall.width)*1.4,(abs(e.z)-10.54*hall.length)*1.4)
    c.updateProjectionMatrix()
  }
}
