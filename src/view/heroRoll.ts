import { Vector3, type Object3D } from 'three'
import type { Investigator } from '../art/investigator.ts'
import { tau, type XYZ } from '../art/model.ts'
import { clamp as C, lerp as L, ramp as R } from '../game/math.ts'
import type { stairContact } from './heroMotion.ts'
import { take } from './capture.ts'
import { blend as B, mix3 as M, pose as P, pulse as U, zAxis, type Pose } from './motion.ts'
type N = number
const { abs, cos, max, PI, round, sign, sin } = Math, v=new Vector3(),
  sh=P(.59,-1.19,.731,.362,-.705,-.093,-.236,-.578,-.168,-.236,.429,.039,-.215,.026,0,-1.571),
  la=P(.585,-.771,.209,-.146,.513,-.176,.167,-.515,.072,-.619,.537,.163,-.336,.202,.498,-1.967),
  S:[N,N,N?,N?,N?][]=[
    [0,.093,.147,-.028,.101],[0,.093,-.147,-.028,.101],
    [2,.195,0,.394,-.024],[2,.108,.044,.499,.228],[2,.119,.058,.093,.228],
    [3,.158,0,-.342],[3,.142,0,-.185],
  ],
  SH:[N,N,N,N][]=[[.052,0,.329,-.079],[.193,0,.191,.018],[.13,0,.106,-.078],[.082,0,.176,.179]],
  SW:[N,N,N,N][]=[[.054,.278,.765,0],[.053,-.205,.67,0],[.042,.205,.466,0],[.049,0,-.294,0]]
export type Dodge = ReturnType<typeof dodge>
export const dodge=(t:N,d:N,st:Pose,id:Pose)=>{
  const fc=d*(1-R(1.61,PI,abs(d))), pv=fc*U(0,.256,.49,.766,t), s=sin(d-pv), f=cos(d-pv), fo=U(0,.187,.55,.774,t), br=U(.44,.688,.784,1,t)
  const b=take('roll',20+228*t+9*sin(PI*t)**2+6.5*sin(tau*R(0,.84,t))), sp=L(C(b.spin,0,tau)*R(0,.127,t),tau,R(.589,.752,t))
  const p=B(t<.2?st:B(id,la,br),sh,fo), dv=sin(PI*R(0,.263,t)), wt=U(0,.14,.744,1,t)
  p.torso=M(p.torso,b.torso,wt*.64); p.head=M(p.head,b.head,wt*.43)
  p.torso[1]+=.437*fo; p.head[0]-=.485*fo; p.torso[0]-=.19*dv*f; p.torso[2]-=.241*(dv+br)*s
  p.grip[1]+=(pv-d+round((d-fc+.84)/PI)*PI)*fo; p.right[1]+=.18*fo*max(0,f*s)
  p.left[0]-=.047*fo; p.left[1]-=.065*dv; p.left[2]-=.139*dv*f; p.height=L(p.height-.11*dv,b.height,wt*.53)
  return { pose:p,spin:sp,fold:fo,brace:br,phase:t,side:s,forward:f,pivot:pv,lead:sin(d)<.2?-1:1,body:b }
},
  rollFoot=(r:Dodge,sd:N,rs:XYZ)=>{
    const { phase:t,forward:f,side:a,body:b }=r, l=sd===r.lead, ft=l?b.footL:b.footR
    const s1=sin(PI*R(0,l?.207:.322,t)), s2=l?R(.827,1,t):R(.756,.878,t), wt=R(.44,.688,t)*(1-s2), rc=(l?-.277:.156)*wt+(l?.061:.265)*s1
    const cy=U(0,.133,.412,l?.65:.84,t), sr=C(ft[2]*.73,-.36,.29)*(1-.49*abs(a)), cs=l?0:.356*sin(PI*R(.416,.706,t))
    const ak=M([sd*(.153+.056*wt)-a*rc,rs[1]+.105*s1+.073*sin(PI*s2),rs[2]+f*rc],[sd*max(.153,abs(ft[0]))-a*sr,ft[1]*.84,f*sr],cy)
    ak[0]-=a*.74*cs; ak[2]+=f*cs
    return { target:ak,pitch:L(-.474*s1,C(l?b.pitchL:b.pitchR,-1.24,.17),cy) }
  },
  rollHeight=(m:Investigator,nm:Vector3,cp:N,st?:ReturnType<typeof stairContact>)=>{
    const { pelvis:pv,chest,head,legs,right:rg,left:lf,lamp,root }=m, { position:pp,quaternion:pq }=pv
    const [zx,zz]=zAxis(root), rz=root.position.z, js:Object3D[]=[pv,head,chest,lamp.hanger,rg.end], sf=st?.flight
    let h=.287
    const sp=(j:Object3D,r:N,x=0,y=0,z=0)=>{
      v.set(x,y,z)
      for (let n=j; n!==pv; n=n.parent!) v.applyQuaternion(n.quaternion).add(n.position)
      v.applyQuaternion(pq)
      h=max(h,(sf?sf.height(rz+(v.x+pp.x)*zx+(v.z+pp.z)*zz+sign(sf.rise)*r)-st!.ground:0)+r-v.dot(nm))
    }
    for (const [j,r,x,y,z] of S) sp(js[j],r,x,y,z)
    for (const [r,x,y,z] of m.rollBounds?.head??SH) sp(head,r,x,y,z)
    for (const [r,x,y,z] of m.axe?.rollSpheres??SW) sp(rg.end,r,x,y,z)
    for (const a of [rg,lf]) { sp(a.upper,.118,0,-.021); sp(a.lower,.084); sp(a.end,.078) }
    const rs=.045*(1-cp)*R(0,.02,1-nm.y)
    for (const lg of legs) {
      sp(lg.lower,.11,0,.011,-.029)
      if (st) for (const x of [-.059,.059]) for (let i=0; i<=9; i++) sp(lg.end,.026,x,-.092,-.21+i*.032)
      else for (const [r,y,z] of [[.042,-.067,.052],[.111,0,-.006],[.072,-.043,-.16]]) sp(lg.end,r+rs,0,y,z)
    }
    const c=(h+.009)/nm.y
    return max(c,L(pp.y,c,cp))
  }
