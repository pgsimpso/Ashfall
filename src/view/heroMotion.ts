import { Euler, Quaternion, Vector3 } from 'three'
import type { Investigator } from '../art/investigator.ts'
import { angleDelta, clamp as C, distance, lerp as L, ramp as R } from '../game/math.ts'
import { gestureDuration, type Parish } from '../game/parish.ts'
import { actions, backstabRelease, comboWindow } from '../game/moves.ts'
import type { Duel } from '../game/duel.ts'
import { attackStep, crowding, lungeFor, recovery, shorten, swing } from './axeMotion.ts'
import { backstabLean, backstabStep, backstabSwing } from './backstabMotion.ts'
import { fiendBackstab } from './fiendBackstab.ts'
import { alignLeftWristAndLantern, applyHeroCarry, realignRightAxeGrip } from './heroCarry.ts'
import { houndBackstab } from './houndBackstab.ts'
import { dodge, rollFoot, rollHeight as rh, type Dodge } from './heroRoll.ts'
import { blend as B, curve as V, damp, enemyStairDrop, flightAt, Gait, grade as fg, houndSlope, mix3 as M, pose as P, pulse as U, upperBody, zAxis, type Pose } from './motion.ts'
type N = number; type X = [N,N,N]; type Bt = { x:N; y:N; z:N; p:N; w:N; s?:[N,N] }
const { abs, cos, exp, floor, hypot, max, min, PI, sign, sin, sqrt } = Math, u=undefined,
  bl:X[]=[[.29,.78,0],[.204,.462,0],[-.227,.67,0],[-.04,-.315,0]],
  or=new Euler(), v=new Vector3(), ax=new Vector3(), nm=new Vector3(), tq=new Quaternion(),
  gu=P(.853,-.242,-.307,-.068,.116,.283,.052,-.29,.21,-.475,.355,.095,-.215,.166,.927,-.831),
  rd=P(.942,-.083,-.673,.036,.043,-.737,-.071,-.47,.144,-.49,.506,.148,.124,.018,1.49,-.795),
  hu=P(.804,.45,-.44,.18,.23,0,.33,-.681,.115,.433,.576,-.021,.183,-.15,.84,-1.985),
  dn=P(.499,-.456,-.228,-.084,-.213,.132,.095,-.516,.067,-.492,.505,-.091,-.421,.735,1.153,-1.798),
  fl=P(.487,-1.414,.175,.191,-.485,-.189,-.216,-.483,-.294,-.723,.424,-.42,-.741,1.52,1.31,-1.572),
  kp=P(.526,-.32,.06,.045,-.32,-.03,0,-.45,.048,-.37,.377,.167,-.42,.08,1.25,-2.14),
  ep=P(.526,-.65,-.141,-.08,-.19,.16,-.05,-.29,.019,-.814,.421,.018,-.649,.04,1.48,-1.8),
  bD=P(.766,-.379,.264,.117,.256,-.205,-.127,-.501,.542,-.228,.491,.157,-.207,.074,1.132,-1.799),
  bR=P(.874,-.42,-.802,-.143,.294,.701,.084,-.249,.853,-.954,.578,.124,.333,.258,.29,-1.515),
  hR=P(.844,-.174,.094,.066,-.17,.087,.056,-.474,.433,-.421,.444,.101,-.189,.117,.766,-1.918),
  hS=P(.902,.089,-.216,-.092,.207,.138,.02,-.209,.678,-.318,.461,-.013,.041,.117,.766,-1.918)
export const stairContact=({ x,z,action }:Duel['hero'],pa?:Parish)=>{
  // A Glassback's front paws can already be on the flight while the player is on the landing.
  const flight=pa&&flightAt(x,z,0,action==='backstab'?3:2)
  if (!flight) return
  const ground=pa.height
  return { flight,amount:R(-.55,.2,min(z-flight.z1,flight.z2-z)),ground,grade:(at:N)=>fg(flight,at)-ground }
}
const mk=(g:Gait,
  pr=0, eg=0, ra=0, ln=0, rl=0, sx=0, sz=0, ry=NaN, bs:Bt[]=[], an=new Vector3(), hp=new Vector3(), tl=new Quaternion(),
  pl?:N, po?:Bt[], pv0?:Pose, wu?:Pose,
)=>(m:Investigator,d:Duel,t:N,dt:N,et:N,pa?:Parish)=>{
  const h=d.hero, ac=h.action, { pelvis:pv,root:r0,lamp:lp,axe:ae }=m, { position:pp,quaternion:pq }=pv, { position:rp,rotation:rr,scale:rs }=r0
  g.update(h,!ac&&!d.result,dt,false,24)
  if (ac||d.result) g.step=0
  const { amount:A,forward:fw,right:rt,run,sprint:sp,sample:gm,phase:gp }=g, st=stairContact(h,pa), o=st?.amount??0, br=sin(t*2.3)
  eg=L(eg,d.locked&&!d.result?1-R(3.5,7.5,distance(h,d.fiend)):0,damp(dt,8))
  const bal=B(P(.926+.005*br,-.115+.016*br,.106,-.029,.056,-.115,.018,-.36,.045+.012*br,-.29,.32,-.075+.012*br,-.18,.13,1.075,-2.02+br*.032),gu,eg*(.917-.59*A))
  bal.left[2]+=.037*sin(t*2.8)*eg; bal.right[1]+=.029*cos(t*2.3)*eg
  const rdW=(d.kind==='roam'||d.regular?0:U(.03,.32,.64,1.07,d.elapsed))*(1-A)
  const I=B(bal,rd,rdW)
  g.walk(I)
  const cg=applyHeroCarry(I,gm,A,fw,rt,run,sp,o,eg,br,rdW)
  const ev=(k:string)=>d.events.some(e=>e.kind===k), bg=ev('action'), dm=ev('damage')
  if (bg||dm) { pl=u; ln=0; wu=pv0; po=pv0?bs:u; hp.copy(pp); if (pv0) an.copy(rp); else an.set(h.x,0,h.z) }
  rp.set(h.x,0,h.z); rr.y=-h.yaw
  const [zx,zz]=zAxis(r0)
  if (ac!=='hurt') rl=ac==='roll'?1:0
  const ir=ac==='hurt'&&rl, df=d.result==='lose', bt=df?et:h.time
  if (dm) { tl.copy(pq); if (ir&&pv0) wu={ ...pv0,height:hp.y } }
  if (ac==='hurt'&&!bt&&pv0) { if (ir&&st) pp.y=rh(m,r0.up,0,st); g.step=0; return }
  const ly=pp.y
  pq.identity(); pp.set(0,0,0); nm.set(0,1,0)
  let lg:ReturnType<typeof lungeFor>|undefined, ro:Dodge|undefined, p=I, fo=0, ld=0, ca=0, kn=0, sl=0, rc=0, rS=0, rX=0, rZ=0, tm=0
  if (!ac) wu=po=u
  const s0=wu??I
  if (ac&&!df) {
    const { contact:ct,duration:du }=actions[ac], at=(tm=h.time+(d.result==='win'?et:0))-ct, en=du-ct, wt=U(0,C(ct,.1,.16),du-.19,du,tm)
    if (ac==='roll') {
      if (bg||tm<.29) ra=angleDelta(h.yaw,h.rollYaw)
      ro=dodge(tm/du,ra,s0,I); p=ro.pose; fo=ro.fold
      if (ro.phase>=.759&&!ln) { g.step=ro.lead; ln=1 }
      pv.rotation.y=-ro.pivot; pq.multiply(tq.setFromAxisAngle(ax.set(ro.forward,0,ro.side),-ro.spin))
      if (st) {
        const nr=st.grade(h.z-.85), fr=st.grade(h.z+.85), gr=(fr-nr)/1.7, bk=U(0,.097,.636,.748,ro.phase), r2=ro.brace*o
        p.left[1]+=.246*r2; p.height+=.163*r2
        nm.set(-gr*zx,1,-gr*zz).lerp(r0.up,1-bk).normalize(); pq.premultiply(tq.setFromUnitVectors(r0.up,nm))
        sl=bk*(max(0,(nr+fr)/2)+.078*R(0,.2,abs(gr)))
      }
    } else if (ac==='backstab') {
      const target=d.backstabTarget
      p=backstabSwing(tm,s0,I)
      if (target?.kind==='hound') p=houndBackstab(p,tm)
      if (target?.kind==='fiend') p=fiendBackstab(p,tm)
      pp.z=-.094*backstabLean(tm)
      if (target&&st) {
        // Aim over the hound's hind legs or at the upright enemy's back. Both stances sink on steps.
        const hound=target.kind==='hound',f=st.flight
        const rise=st.grade(target.z)+(hound?.37*houndSlope(f,target.z)*cos(target.yaw):0)
        const sink=enemyStairDrop(min(target.z-f.z1,f.z2-target.z))
        const lift=(rise+.038*o-sink)*U(.228,ct,backstabRelease,backstabRelease+.116,tm)
        p.right[1]+=.62*lift
        p.grip[2]+=.58*lift
        if (!hound) pp.z-=.29*lift+.11*abs(lift)
      }
    } else if (ac==='burst') {
      p=V(at,[-ct,s0],[-.109,bD],[0,bR],[.074,{ ...bR,height:.764,torso:[-.49,-.96,-.24],left:[-.376,.949,-.782] }],
        [.202,{ ...bR,height:.793,left:[-.465,.675,-.669],right:[.623,.097,.144] }],[en,I])
      ca=wt*(.693+.54*R(-.07,.024,at))*(1-R(.038,en,at)); ld=wt*.134; pp.x=-.081*wt; pp.z=.086*wt*(1-1.71*R(-.106,.028,at))
    } else if (ac==='heal') {
      const r1:Pose={ ...I,...hR }, s1:Pose={ ...I,...hS }
      p=V(at,[-ct,s0],[-.322,r1],[-.161,s1],[0,{ ...s1,torso:[.162,-.229,-.046],head:[.358,.155,.115],left:[-.17,.718,-.266] }],[.158,r1],[en,I])
    } else if (ac==='hurt') {
      const sn=sin(h.yaw), cs=cos(h.yaw), sr=max(.001,hypot(h.pushX,h.pushZ)), sd=(h.pushX*cs+h.pushZ*sn)/sr, bk=(h.pushZ*cs-h.pushX*sn)/sr, dx=h.x-an.x, dz=h.z-an.z
      rc=1; rS=abs(sd)>.5?sign(sd):sign(bk)||1; rX=(dx*cs+dz*sn)/rs.x; rZ=(dz*cs-dx*sn)/rs.z
      p=V(tm,[0,s0],[.086,P(.804-o*.062,.497*bk-.063,-.4*bk+.27*sd,.133*bk-.472*sd,.374*bk,.112*sd,.147-.325*sd,-.681,.115+.131*o,.433,.576,-.021,.183,-.15,.84,-1.985)],
        [.187,{ ...I,height:.713,torso:[-.455,.194*bk,-.13*sd],head:[-.164,-.172*bk,.116*sd],right:[.525,.108,-.334],left:[-.556,.082,-.413] }],[du,I])
      pp.x=.09*sd*wt; pp.z=.072*bk*wt
    } else {
      p=swing(ac,tm,s0,I)
      if (bg||tm<ct||ev('strike')) pr=crowding(d)
      shorten(p,pr,ac,tm)
      lg=lungeFor(ac,tm,(h.x-an.x)*sin(h.yaw)-(h.z-an.z)*cos(h.yaw),rs.z,pl)
      if (lg.planted!=null&&pl==null) g.step=ac==='return'?-1:1
      pl=lg.planted
      const sh=R(.35*ct,ct,tm), rv=1-R(ct+.055,du,tm), ss=1-o*.7
      pp.x=(ac==='return'?-1:1)*ss*rv*(.122*sh-.049*R(0,.35*ct,tm))+lg.sway*ss; pp.z=(.053*pr-.067)*rv*sh
    }
    if (d.result==='win') p=B(p,I,R(du,du+.2,tm))
  } else if (df) {
    p=V(et,[0,s0],[.167,hu],[.49,dn],[.628,{ ...dn,height:.532,torso:[-.286,-.053,.103] }],[1.115,fl],[1.34,{ ...fl,torso:[-1.536,.2,.214] }])
    fo=R(.356,1.023,et); p.left[1]+=.26*o*R(.15,.65,et); p.height+=o*.186*R(.188,.481,et)
  } else if (pa?.gesture) {
    const el=gestureDuration-pa.gesture
    kn=R(0,.41,el)*R(0,.37,pa.gesture); p=B(I,B(kp,ep,pa.inspect?R(.23,.59,el)*R(.24,.59,pa.gesture):0),kn)
  } else if (h.combo&&h.comboTime>0) p=B(I,recovery(h.combo,I),R(comboWindow/2,comboWindow,h.comboTime))
  if (!ac&&!df) pp.x=gm.sway*A*(1-kn)
  if (wu&&ac==='hurt') pq.slerp(tl,1-R(0,.053,bt))
  const tr=ac&&po?1-R(0,ac==='roll'?.033:.071,bt):-1
  if (tr>=0) pp.lerp(hp,tr)
  const tk=ro?R(0,.074,ro.phase):0, cr=(ac||df)?1-R(.05,.34+.085*tk,abs(p.right[0])):0
  p.right[2]-=max(0,p.right[2]+.58+.07*tk)*cr; p.right[1]+=.15*cr*tk
  const lag=pv0&&dt>=0&&dt<.15?exp(-dt*12):0, hd=pv0?.left??p.left
  sx=C(lag*(sx+.92*(hd[0]-p.left[0])),-.282,.074); sz=C(lag*(sz+.97*(p.left[2]-hd[2])),-.329,.313); pv0=p
  if (st&&(df||fo<1)) {
    p={ ...p,height:p.height-o*(1-fo)*(.038+.033*A+max(0,p.height-.86)*(lg?1:R(0,.1,abs(ld)))) }
    const { flight:f }=st, [rx,ry,rz]=p.right, probes=ae.probes??bl
    or.set(...p.grip,'YXZ')
    let lf=0
    for (const c of probes) {
      v.set(...c).applyEuler(or); v.x+=rx; v.y+=ry; v.z+=rz; v.applyQuaternion(pq)
      const at=rp.z+(v.x+pp.x)*zx+(v.z+pp.z)*zz, mg=R(-.4,0,min(at-f.z1,f.z2-at))
      lf=max(lf,st.grade(at)+mg*.5*abs(f.rise)+max(o,mg)*.045-p.height-v.y)
    }
    if (lf>0) {
      const w=1-R(.35,1,df?0:fo), dy=lf*w, alt=!!m.equipped?.rhand&&m.equipped.rhand!=='axe'
      let ny=ry+dy, nz=rz
      if (alt) {
        const dx=rx-.219, sy=ny-.5, dz=nz+.017, len=hypot(dx,sy,dz)
        if (len>.655) {
          const tuck=min(abs(nz),max(0,(len-.655)*1.6+dy*.22))
          nz-=sign(nz)*tuck
        }
      }
      p.right=[rx,ny,nz]
      if (!ac&&!df&&!kn&&!(h.combo&&h.comboTime>0)&&rdW<=0) realignRightAxeGrip(p,cg.ulnar,cg.cant)
    }
    if (lg||(!ac&&h.comboTime>0)) { const [x,y,z]=p.left; p.left=[x,y+.065*o*(1-R(.1,.262,y)),z] }
  } else if (!st&&m.equipped?.rhand&&m.equipped.rhand!=='axe'&&(df||kn>0||(ac&&ac!=='roll'))) {
    const [rx,ry,rz]=p.right, probes=ae.probes??bl
    or.set(...p.grip,'YXZ')
    let lf=0
    for (const c of probes) {
      v.set(...c).applyEuler(or); v.x+=rx; v.y+=ry; v.z+=rz; v.applyQuaternion(pq)
      lf=max(lf,.015-p.height-v.y)
    }
    if (lf>0) p={ ...p,right:[rx,ry+lf*(1-R(.35,1,df?0:fo)),rz] }
  }
  upperBody(m,p,false)
  const hw=A*(1-kn)*(1-o)*(ac?1-R(0,.072,bt):1)
  m.shiftWeight(gm.yaw*hw,gm.bank*hw)
  const nb:Bt[]=[], ht=pp.y, ff=ro?.fold??0, cl=df?et:0, wk=!ac&&!!st&&!kn, sx2=zx/(rs.x*rs.x), sz2=zz/(rs.z*rs.z),
    he=o*.116*U(0,.125,.19,.76,ff), hf=(1.54-.61*run-.113*sp)*(1-.52*abs(rt))*(1-o*.32*abs(fw)),
    lv=(k:X,yw:N,pt:N)=>{
      or.set(pt,yw,0,'YXZ')
      let lf=0
      for (const x of [-.064,.064]) for (const z of [-.219,.085]) {
        v.set(x,-.106,z).applyEuler(or); v.x+=k[0]; v.y+=k[1]; v.z+=k[2]; v.applyQuaternion(pq).add(pp)
        lf=max(lf,(st?st.flight.height(rp.z+v.x*zx+v.z*zz)-st.ground:0)-v.y)
      }
      if (lf>0) { v.set(0,lf,0).applyQuaternion(tq.copy(pq).invert()); k[0]+=v.x; k[1]+=v.y; k[2]+=v.z }
    }
  for (let i=0; i<2; i++) {
    const S=i?1:-1, { stride:sr,up:sw,carry:cy,pitch:to,swing:ph }=g.footprint(i,hf,1-o),
      qs=ac==='backstab'?backstabStep(tm,S,((h.x-an.x)*sin(h.yaw)-(h.z-an.z)*cos(h.yaw))/rs.z):lg&&attackStep(lg,o,S)
    let up=qs?qs.lift*.83:sw
    const x=S*(qs?.153+qs.width:.153+.087*A*R(.026,.33,-rt*fw))+(qs?0:sr*rt/rs.x),
      z=qs?.z??(S*(.136*(1-A*abs(fw))+.04*A*abs(rt)+ld*(1-.52*o))-sr*fw/rs.z),
      ft=qs||ro||rc?0:abs(fw)*(1-.64*o), lf=L(.191,.142+.168*run+.063*sp,ft), r1:X=[x,.106-ht+up*lf,z], la=ro&&rollFoot(ro,S,r1)
    let k=la?.target??r1
    const dr=i?R(.201,.467,cl):R(.328,.56,cl), ti=i*kn*1.17+1.38*dr
    k[0]=L(k[0],S*.215,kn+dr); k[1]+=.106*cos(ti)+.216*sin(ti)-.106+(1-i)*.084*sin(PI*kn); k[2]=L(L(k[2],i?.287:-.434,kn),.364+S*.041,dr)
    let yw=-S*(.28-(qs?.turn??A*.21)), pt=L(-.38*up,C(to,-up*lf*(2.1+1.73*R(.06,.58,up)),up*lf*3),ft)+(la?.pitch??-.7*ff)-ti
    const fr=tr>=0?po?.[i]:u
    if (fr) {
      const fy=fr.y-.106
      if (qs) { k[0]+=(fr.x-S*.153)*qs.keep; k[2]+=(fr.z-S*.136)*qs.keep; k[1]+=fy*tr; up+=max(0,fy)*5*tr; pt+=fr.p*tr }
      else if (rc) {
        const s=S===rS?R(0,.135,tm):R(.075,.273,tm), cu=(1-s)*(1-.55*o), l=sin(PI*s)
        up=l+max(0,fy)*4*tr; pt=fr.p*tr-.492*l
        k=[L(S*C(S*(fr.x-rX*cu),.069,.44),S*.153,s),.106-ht+max(0,fy)*tr+.151*l,L(C(fr.z-rZ*cu,-.435,.435),S*.136,s)]
      } else { k=M(k,[fr.x,fr.y-ht,fr.z],tr); pt=L(pt,fr.p,tr) }
      yw=L(yw,fr.w,tr)
    }
    nb.push({ x:k[0],y:k[1]+ht,z:k[2],p:pt,w:yw })
    if (st&&o&&ff<.35) {
      const { flight:f,ground:gr,grade:gd }=st, sn=sin(yw), cs=cos(yw), al=zx*sn+zz*cs, a2=zx*cs-zz*sn,
        c2=cy*(-fw*cos(rr.y)-rt*sin(rr.y))*R(.65,1,A), ft2=wk?min(ph,1-ph)*R(0,.91,A):u,
        ce=rp.z+k[0]*zx+k[2]*zz-.067*al, ex=.151*abs(al)+.063*abs(a2)+.014, uh=sign(f.rise), ct=ce+uh*max(0,ex-.07)-c2, td=f.height(ct), s2=ft2==null?R(.22,.65,up):R(.04,.29,ft2)
      let hl=c2
      if (td<max(f.y1,f.y2)) hl+=uh*max(0,ex+.03*R(0,.045,ff)-uh*(f.z1+C(floor((ct-f.z1)/f.run)+(uh>0?1:0),0,f.count)*f.run-ce+c2))
      k=M(k,[k[0]-hl*(1-s2)*sx2,k[1]+L(td-gr,gd(ct+c2)+.106,ft2==null?R(0,.32,up):R(0,.18,ft2)),k[2]-hl*(1-s2)*sz2],(1-R(.13,.35,ff))*max(R(0,.6,o),1-R(0,.26,up)))
      if (wk) {
        const at=k[0]*zx+k[2]*zz+rp.z, lh=ht+k[1]+gr, lb=bs[i]?.s
        if (lb&&g.step!==S&&abs(lb[0]-at)<.75) {
          const q=dt*8, dz=lb[0]-at, dy=lb[1]-lh, d2=dy<-q&&up<.05?dz:dz-C(dz,-1.32*q,1.32*q)
          k[0]+=d2*sx2; k[2]+=d2*sz2; k[1]+=dy-C(dy,-q,q)
          if (d2||dy<-q) lv(k,yw,pt)
        }
        nb[i].s=[k[0]*zx+k[2]*zz+rp.z,ht+k[1]+gr]
      }
    }
    k[0]-=pp.x; k[1]+=he; k[2]-=pp.z
    if (o&&ff<.35) { const dx=k[0]-m.legs[i].upper.position.x; k[1]=max(k[1],-sqrt(max(0,.885**2-dx*dx-k[2]**2))) }
    if (rc||cl>0||(ro&&ff<.35)||wk) { lv(k,yw,pt); if (rc&&tr>=0) k[1]+=.017*o*tr }
    m.legs[i].pose(k,[L(S*.23,((i?gm.kneeR:gm.kneeL)[0]-S*.101)*3.5+S*.13,ft*A)-i*.38*kn,0,-1],[pt,yw,0])
  }
  bs=nb
  m.tails.rotation.x=-.071-A*(.23+sin(gp*2.1)*.092)-fo*.18+kn*.54; m.tails.rotation.z=A*sin(gp)*.09
  const pw=.23+.76*C(h.focus)+ca*2.4
  ry=alignLeftWristAndLantern(m,p,fo,df,ca,kn,A,run,gp,t,dt,sx,sz,ry)
  if (ro&&fo>0) pp.y=rh(m,nm,U(.088,.216,.56,.719,ro.phase))+sl
  else if (ir) { if (bt<.071) pp.y=rh(m,nm,0,st); pp.y=max(pp.y,ly-3.1*dt) }
  m.mantle(h.yaw,dt,A,rt,fo,st)
  lp.light.intensity=1.67*pw; lp.glass.opacity=.124*pw; lp.aura.material.opacity=pw; lp.core.visible=h.focus>0||ca>0
  ae.light.intensity=(2.3+.21*sin(12*t)+.17*cos(21.5*t))*(ae.lightScale??1)
  for (const f of ae.fires) f.material.uniforms.drift.value=-.31*A-.139*sp
}
export class HeroMotion { readonly gait=new Gait(); update=mk(this.gait) }
