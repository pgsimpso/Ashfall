import { Vector3, type Object3D } from 'three'
import { keeper } from '../art/keeper.ts'
import type { Materials } from '../art/materials.ts'
import type { Duel } from '../game/duel.ts'
import { clamp as C, lerp as L, ramp as R, smooth } from '../game/math.ts'
import { attacks as A, knellDelay as KD, staggerDuration as SD } from '../game/moves.ts'
import { take as K } from './capture.ts'
import { blend as B, Gait, mix3 as M, pose as P, pulse as U, type Pose } from './motion.ts'
type N=number; type V=[N,N,N]; type F=Pose&{orbit:V;sway?:N}; type Q=[F,N,V[],N]
const { atan2:T, cos:O, max:X, PI, sin:S } = Math,
  fm=(h:N,a:N,b:N,c:N,d:N,e:N,g:N,i:N,j:N,k:N,l:N,m:N,n:N,o:N,p:N,q:N,r:N,s:N,t:N):F=>({...P(h,a,b,c,d,e,g,i,j,k,l,m,n,o,p,q),orbit:[r,s,t]}),
  mx=(a:F,b:F,w:N,c=w):F=>({...B(a,b,w),orbit:M(a.orbit,b.orbit,c),sway:L(a.sway??0,b.sway??0,w)}),
  co=fm(1.31,-.47,-1.02,-.32,.21,.66,.11,-.42,-.42,-1.65,1.91,.42,.96,.13,-.92,.88,2.12,.54,3.84),
  oh=fm(1.97,.32,-.64,.32,-.44,.34,-.49,-.93,.65,-1.66,1.66,2.63,.12,1.58,-.66,.44,1.83,6.44,2.43),
  ps=fm(1.92,.14,-.31,.24,-.28,.31,-.58,-1.46,.61,-1.49,1.43,2.52,-1.04,1.42,-.46,.33,.86,6.31,3.07),
  ca=fm(1.294,-.89,.49,-.29,.21,-.24,-.33,-2.25,.13,.36,.29,-.18,-2.25,.83,.28,.06,0,.36,A.lash.reach),
  dr=fm(1.701,-.3,-1.28,-.31,-.12,.73,.16,-.1,.48,-1.84,1.94,.47,.49,.23,-.84,.93,1.88,1.23,4.36),
  sw=fm(1.394,-.58,.69,-.19,.13,-.38,-.21,-1.96,.33,.86,-.39,.02,-1.98,.88,.62,-.32,0,.83,A.reap.reach),
  ac=fm(1.72,-.38,1.54,.22,.15,-.83,.18,-.1,.37,2,-1.81,.31,-.73,.54,1.23,-1.03,-1.69,1.44,4.18),
  sm=fm(2.07,.23,.12,-.099,.32,-.09,.48,-1.93,2.79,-.64,2.24,2.19,-.24,1.16,-.61,1.29,1.32,2.62,3.27),
  ga=fm(1.88,-.13,-.21,.093,.03,.18,.19,-1.93,1.204,-.82,2.1,1.92,-.035,.86,-.67,.98,1.59,1.54,3.132),
  tl=fm(1.12,-.92,-.06,.11,-.15,.21,-.43,-1.17,-.23,-1.47,1.26,-.18,-1.07,.34,.19,-.22,.25,.36,2.14),
  bk=fm(.98,-.7,-.25,-.23,-.24,.17,.17,-1.17,-.24,-1.1,1.69,-.52,-.73,.33,0,.32,1.06,.36,2.8),
  fallen:F={...bk,height:.69,torso:[-1.39,-.26,-.32],left:[-1.36,-.064,-1.44],right:[1.69,-.35,-.73]},
  fl=(t:N)=>U(-.57,-.23,.01,.23,t), bl=(t:N)=>U(-.24,.045,.12,.67,t),
  cr=(n:N,x=K('sword',n).right[0])=>n+2*x/(x-K('sword',n+2).right[0]),
  fo=cr(228), ba=cr(364), fg=K('chop',128).right[1]
function pl(t:N,...k:[N,F][]) {
  for (let i=1;i<k.length;i++) {
    const [s,a]=k[i-1],[e,b]=k[i]
    if (t<=e) { const u=C((t-s)/(e-s)); return e?s?mx(a,b,smooth(u)):mx(a,b,u*(1+u-u*u),u*(2-u)):mx(a,b,u*u*(2.42-1.42*u),u*u) }
  }
  return k[k.length-1][1]
}
function cut(p:F,t:N,rv:boolean,fu:boolean):F {
  const w=(rv?1:R(-.68,-.41,t))*(fu?1:1-R(.36,.82,t))
  if (!w) return p
  const h=rv?ba:fo, q=(u:N,a=C(1+u/.49),b=C(u/(rv?.53:.28)))=>K('sword',u<0?L(rv?276:140,h,a*a):L(h,rv?456:276,b*(2-b))),
    {torso:[a,b,c],right:[x,y,z],left:[i,j,k],head,sway,height}=q(t+.047), wr=q(t).right, o=p.orbit
  return {...p,sway:(sway+.1)*.93*w,height:p.height+(height-.93)*2.3*w,torso:M(p.torso,[a-.55,b*1.33-.18,c*1.3],.8*w),
    head:M(p.head,head,.54*w),right:M(p.right,[3.42*x,2.31*y-.83,2.91*z-.54],.75*w),
    left:M(p.left,[3.54*i,2.31*j-.86,3.27*k+.3],.68*w),orbit:[L(o[0],T(wr[0],-wr[2]),.78*w),o[1],o[2]]}
}
function chop(p:F,t:N):F {
  const w=U(-.91,-.61,.31,.81,t)
  if (!w) return p
  const n=128+t*69, {torso:[a,b,c],right:[x,y,z],left:[i,j,k],head,sway}=K('chop',n+4), r=R(.07,.7,y), q=w*(1-.9*R(-.16,0,t)), o=p.orbit
  return {...p,sway:w*sway*2.3,orbit:[o[0],t<0?L(o[1],.36+8.2*X(0,K('chop',n).right[1]-fg),.62*w):o[1],o[2]],
    torso:M(p.torso,[a*1.98,b*1.48+.13,c*1.67],.68*w),head:M(p.head,head,.41*w),
    right:M(p.right,[x*3.12+.94*r,y*3.12-.21,z*3.12-.32*(1-r)],.72*q),left:M(p.left,[i*2.1-1.47,j*2.1-.51,k*2.31-.38],.61*q)}
}
export function createKeeper(scene: Object3D, m: Materials, clock: { value: number }) {
  const k=keeper(scene,m,clock), g=new Gait(), pt=new Vector3()
  let pr:Q|undefined, od:Q|undefined
  function update(d:Duel,t:N,dt:N,et:N,f=d.fiend) {
    const dead=f.health<=0, settle=dead?R(.60,1.22,et):0, rs=d.result, ak=f.attack, b=S(t*1.76), s=S(t*2.07),
      I=fm(1.945+.018*b,-.19+.038*b,-.14+.051*s,.071,-.1,.11-.04*s,-.31+.064*S(1.78*t),-1.18+.101*s,-.879+.067*b,-.68-.113*s,1.31,-.43+.08*b,-.56+.065*s,.04,.11*s,.16,1.12,.36,1.58)
    k.root.position.set(f.x,0,f.z); k.root.rotation.y=-f.yaw; g.update(f,!dead&&!ak&&!f.stun&&!rs,dt,true,20); g.walk(I,true)
    const ph=g.phase, am=dead?0:g.amount, cp=O(ph)
    I.left[2]-=cp*.24*am; I.left[1]+=am*(.155+.155*cp); I.orbit[0]+=am*(.46+.1*S(ph))
    let p=I, jp=0, wn=0, tr=0, rc=1, st:N|undefined
    if (dead) p=pl(et,[0,I],[.33,sm],[.87,bk],[1.44,fallen])
    else if (f.stun) p=pl(SD-f.stun,[0,I],[.29,bk],[1.13,bk],[SD,I])
    else if (ak) {
      const {contact:c,duration:du,step,reach:rh}=A[ak], at=f.time-c+(rs==='lose'?et:0), en=du-c
      wn=fl(at); tr=bl(at); if (step) st=at
      if (ak==='lash'||ak==='leap') {
        const lp=ak==='leap', im:F=lp?{...tl,orbit:[0,.36,2.02]}:ca, rd=im.orbit[2],
          re:F={...im,height:im.height-.16,torso:[-1.09,.65,-.28],head:[-.18,-.02,-.448],left:[-2.16,.69,.72],orbit:[-.058,.47,rd-.15]}
        if (lp) { const a=C(1+at/.72); jp=4.86*a*(1-a) }
        p=pl(at,[-c,I],[-.825,co],[-.725,co],[-.467,oh],[-.244,ps],[0,im],[.11,re],[.355,{...re,head:[.29,-.47,.063],orbit:[-.09,.37,rd-.32]}],[en-.095,I])
        if (lp&&at>-.244&&at<0) p.orbit[2]+=.89*S(-PI*at/.244)
        p=chop(p,at); tr=X(tr,jp*.67)
      } else if (ak==='reap'||ak==='sweep') p=cut(pl(at,[-c,I],[-.429,{...dr,height:1.44,orbit:[2.073,.52,3.68]}],[-.269,dr],[0,{...sw,orbit:[0,.83,rh]}],[.24,{...ac,torso:[-.63,1.63,.24],height:1.436,orbit:[-1.585,1.23,4.25]}],[.36,ac],[en,f.followUp?ac:I]),at,false,f.followUp)
      else if (ak==='return') {
        tr=X(tr,bl(.36+f.time))
        p=cut(pl(at,[-c,ac],[-.255,{...ac,height:1.36,orbit:[-1.74,.64,4.02]}],[0,{...sw,torso:[-.52,-.39,.126],right:[.61,.21,-2.06],orbit:[0,1.14,rh]}],[.243,dr],[.494,co],[en,I]),at,true,false)
      } else if (f.phase===2&&ak==='knell'&&at>.17) {
        const e=at-KD; wn=X(wn,fl(e)); tr=X(tr,U(-.179,.03,.086,en-KD,e))
        p=pl(e,[-.9,tl],[-.535,ga],[-.221,{...sm,torso:[.17,-.183,.128],head:[.415,.042,-.34]}],[0,tl],[en-KD,I])
      } else if (ak==='knell'||ak==='rage') p=pl(at,[-c,I],[-c+.36,bk],[-.776,ga],[-.443,sm],[-.224,sm],[0,tl],[.17,tl],[.48,bk],[en-.12,I])
    }
    if (d.events.some(e=>e.foe===f&&/^(stagger|rage|win|down)$/.test(e.kind))) od=pr
    if (od) {
      const a=dead?et:f.stun?SD-f.stun:ak==='rage'?f.time:1
      if (a<.38) { rc=R(0,.24,a); p=mx(od[0],p,rc); jp=X(0,od[1]-9*a*a); tr=L(od[3],tr,rc) } else od=undefined
    }
    if (f.flinch>0&&!rs&&!dead) { const r=S(PI*f.flinch/.24); p.torso[0]+=.11*r; p.head[2]+=.19*r }
    const T0=p.torso, tw=S(T0[1]), hx=-.238*tw+(p.sway??0), hz=.24*S(T0[0])-.137*tw, r=R(-.62,2.72,p.left[1]), ft:V[]=[]
    k.pelvis.position.set(hx,p.height+jp,hz); k.chest.rotation.set(...T0,'YXZ'); k.head.rotation.set(...p.head,'YXZ')
    k.left.pose(p.left,[-.691,-.38,1],[.27+r*.73,.16-T0[1]*.33,.08-.85*r+.08*S(t*2.6)*(1-settle)])
    k.right.pose(p.right,[.49,-.5,1-.36*R(.18,1.61,p.right[1])-.79*R(.57,1.41,T0[1])],p.grip)
    for (let i=0;i<2;i++) {
      const s=i*2-1, fp=g.footprint(i); let z=dead?s*.21:s*.21*(1-am)-fp.stride, up=dead?0:.23*fp.up
      if (st!==undefined) {
        const rv=ak==='return', fr=rv?i===1:i===0, ps=R(fr?-.414:-.074,fr?-.074:.218,st), rt=f.followUp?0:R(fr?.37:.613,fr?.613:.881,st)
        if (ak!=='leap') z+=f.stride*(R(-.33,0,st)-ps)
        z+=.327*((rv?s*(1-ps):0)+(fr?-1:1)*ps*(1-rt)); up+=.195*S(PI*ps)+.115*S(PI*rt)
      }
      const q=ft[i]=od?M(od[2][i],[s*.39,up,z],rc):[s*.39,up,z], h=q[1]+(i?.35:.58)*jp
      k.legs[i].pose([q[0]-hx,.16+h-p.height,q[2]-hz],[s*.47+tw*.23,i?.88*settle:0,-1],[-.88*h,-s*(.26-.14*am)+tw*.32,0])
    }
    pr=[p,jp,ft,tr]; const [a,h,rd]=p.orbit
    k.weapon.swing(pt.set(S(a)*rd,h+jp,-O(a)*rd)); k.animate(t,X(am,tr),X(wn,f.phase===2?.4:0),1-settle)
    return g.step
  }
  return { model: k, target: k.target, update }
}
