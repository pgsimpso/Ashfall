import type { Fiend } from '../art/fiend.ts'
import type { Duel } from '../game/duel.ts'
import { clamp as C, lerp as L, ramp as R } from '../game/math.ts'
import { attacks, staggerDuration as D } from '../game/moves.ts'
import { take } from './capture.ts'
import { fiendBackstabReaction } from './fiendBackstab.ts'
import { blend as B, Gait, mix3 as M, pose as P, pulse as U, sequence as S, upperBody, type Pose as Q } from './motion.ts'
type N = number; type V = [N,N,N]; type F = [Q,N,V,N,V[]]
const { abs, atan2: T, cos, hypot: H, max, min, PI, sin } = Math,
  co=P(1.101,-.38,-.67,-.186,.166,.54,.119,-.21,.35,-1.26,1.2,.327,.45,-.27,-.44,-1.871),
  wu=P(1.161,.13,-.805,.204,-.26,.77,-.177,-.57,.643,-.83,.579,1.467,.281,.26,1.39,1.09),
  ck=P(1.32,.335,-.57,.19,-.42,.53,-.109,-.848,.51,-1.126,.57,1.72,-.124,.17,1.38,.867),
  sl=P(1.069,-.873,.423,-.116,.316,-.26,.015,-1.161,.316,.26,.022,-.069,-1.63,0,1.584,-2.069),
  rb=P(.836,-1.03,.68,-.23,.207,-.32,.14,-1.27,.497,.355,.024,.114,-1.54,.14,1.57,-1.94),
  sw=P(1.144,-.25,-1.09,-.215,.081,.94,.139,-.097,.452,-1.271,1.137,.494,.687,.047,-.888,-1.406),
  sg=P(1.042,-.495,.358,-.118,.31,-.23,0,-1.165,.285,.243,.026,.18,-1.73,.043,1.63,-1.61),
  ac=P(1.116,-.293,1.03,.19,.214,-.894,-.117,-.376,.282,1.149,-.945,.335,-1.042,.01,3.41,-1.62),
  rv:Q={...ac,height:1.137,torso:[-.205,.91,.28],grip:[.043,3.63,-1.25]},
  dr=P(1.076,-.462,.53,.18,.19,-.46,-.14,-.77,.21,.31,-.39,-.18,-.98,.08,2.94,-1.949),
  rr=P(1.372,.228,.015,0,.437,.041,-.012,-1.354,1.031,.261,1.274,1.12,.17,.15,.046,-1.092),
  pl=P(1.006,-.633,.042,0,.142,-.015,.013,-.433,-.419,-1.245,.406,.651,-1.218,-.29,1.66,-2.903),
  bk=P(.932,-.687,.203,-.177,-.326,-.031,.132,-.652,-.484,-.967,.845,-.175,-.765,-.048,.207,-1.881),
  fallen:Q={...bk,height:.51,torso:[-1.611,.19,.085],left:[-.652,-.169,-.967],grip:[-.048,.207,-1.58]},
  arc=(p:Q,{right:[x,,z]}:Q,w:N)=>{ const a=L(T(x,-z),.015,w), r=L(H(x,z),1.73,w); p.right[0]=r*sin(a); p.right[2]=-r*cos(a) },
  ml=(a:string,k:N,c:N,e:N,I:Q,sr:N,G:V[]):[Q,N,N,N,N]=>{
    const j=a==='leap', b=a==='return', l=b||a==='sweep', r=(x:N,y:N)=>R(x,y,k)
    const d=b?1:r(-c,j?-.81:-.41), v=r(-.35,-.043), o=1-r(.366,e-.07), s=b?-1:1, u=d*(1-v), q=v*o
    let X=s*(.142*u-.099*q), Z=.105*u-(l?.244:.034)*q, Y=s*(-.245*u+(l?.245:.054)*r(0,.168)*o), h=0, p:Q
    if (b) { X=L(-.099,X,r(-c,-.361)); Z=L(-.244,Z,r(-c,-.321)) }
    if (j) { const z=C(1+k/.72); h=5.24*z*(1-z) }
    G.forEach((o,i)=>{
      const v=j?r(-.68,-.025):i?r(-.163,.066):r(-.369,-.163), z=r(.38+i*.188,.558+i*.188), q=(b?1:v)*(1-z), s=i*2-1
      o[0]+=s*.104*q; o[1]+=(j?(i?.21:.43)*h:(i?.169:.259)*sin(PI*v))+.105*sin(PI*z); o[2]+=s*.095*q+(j?(i?.466:-.33)*h:sr*(r(-.33,0)-v))
    })
    const [A,O,K]=j?[-.855,-.714,-.253]:[-.681,-.437,-.226], rl=(d:N,f:Q,t:Q)=>{
      const u=C(k/d+1), q=B(f,t,r(-d,-.032)), h=u**1.55; q.right=M(f.right,t.right,h); q.grip=M(f.grip,t.grip,u**2.25); t===sg&&arc(q,f,h); return q
    }
    if (l) {
      const u=b?.201:.218, v=b?.197:.15
      p=k<-u?(b?S(k,[-c,rv],[-u,ac]):S(k,[-c,I],[-.46,co],[-u,sw])):k<0?rl(u,b?ac:sw,sg)
        :b?S(k,[0,sg],[v,sw],[.49,co],[e-.092,I]):S(k,[0,sg],[v,ac],[.36,rv],[.552,dr],[e-.032,I])
      if (k>=0&&k<v) arc(p,b?sw:ac,(1-k/v)**2)
      if (!b) { const q=p.right, z=sin(PI*r(.552,e-.032)); q[0]+=.12*sin(PI*r(-c,-.46)); q[1]+=.34*z; q[2]-=.56*z }
    } else {
      p=k<K?S(k,[-c,I],[A,j?{...co,height:.864}:co],[O,j?{...wu,height:1.306}:wu],[K,ck]):k<0?rl(-K,ck,sl)
        :S(k,[0,sl],[.102,rb],[.334,{...sl,height:1.093,grip:[-.09,1.488,-2.097]}],[.568,{...sl,torso:[-.768,.274,-.162]}],[e-.092,I])
      if (!j&&k<0) p.height=L(p.height,sl.height,r(-.287,-.109))
    }
    const w=b?1-r(.36,.76):U(-c,l?-.31:j?-.83:-.58,l?.36:.61,l?.58:1.05,k)
    if (w) {
      const {torso:[a,n,g],left:[x,y,z],right:[i,t,u],head,sway,yaw}=take(l?'sword':'chop',l?(b?C(366+248*k,276,456):C(227+268*k,140,276))
        :k<A?L(40,72,r(-c,A)):k<O?L(72,101,r(A,O)):k<K?L(101,111,r(O,K)):k<0?L(111,129,1-k/K):min(200,129+k*83))
      const v=w*(l?R(0,.106,abs(k)):r(-.026,-.155)), q=p.right, o=p.torso, d=l?H(q[0],q[2]):R(.72,.12,t)
      X=l?L(X,.129+sway*1.56,.64*w):X-sway*1.53*v; Y=L(Y,yaw*(l?.56:.91),v)
      o[0]=L(o[0],l?a-.42:a*1.56,.66*v)-(b?.12*(w-v):0); o[1]=L(o[1],n-Y,.8*(l?w:v)); o[2]=L(o[2],g*1.55,.64*v)
      p.head=M(p.head,head,.65*w); p.left=M(p.left,l?[2.03*x,.52*y,1.94*z]:[1.55*x-.75,1.12*y-.08,1.66*z-.33],.65*v)
      if (l) { const f=L(T(q[0],-q[2]),C(T(i,-u)+Y,-1.02,2.22),.83*w); p.right=[d*sin(f),L(q[1],1.27*t-.25,.76*v),-d*cos(f)] }
      else p.right=M(q,[1.64*i+.18+.26*d,1.76*t+.05,2.17*u+.055-.31*d],.78*v)
    }
    return [p,h,X,Z,Y]
  }
export class FiendMotion {
  readonly gait=new Gait(); private p?:F; private c?:F
  update(m:Fiend,d:Duel,t:N,dt:N,E:N,f=d.fiend) {
    const {attack:a,stun:u}=f, K=f.health<=0, g=this.gait, b=sin(t*2.45), s=sin(t*1.47),
      I=P(1.342+b*.012,-.122+b*.035,-.19+s*.045,-.039,.029,.185-s*.04,.044,-.486-.05*s,-.276+b*.053,-.589,.674,-.111+b*.041,-.49,-.09,.212,-1.967+.063*s), q=I.right, z=q[2]
    const pinned=d.pinnedTarget===f
    // Capture the idle pose on impact, then blend from the wrench into stagger or death on extraction.
    if (d.events.some(e=>e.foe===f&&(/^(stagger|rage|down|win|extract)$/.test(e.kind)||(pinned&&e.kind==='strike')))) this.c=this.p
    m.root.position.set(f.x,0,f.z); m.root.rotation.y=-f.yaw
    g.update(f,!K&&!a&&!u&&!d.result,dt,true,21); g.walk(I,true)
    const v=g.amount; I.grip[1]-=.27*v+q[2]-z; q[2]-=.114*v
    let p=I, h=0, W=0, J=0, X=0, Z=0, Y=0, G:V[]=[-1,1].map((s,i)=>{ if (K) return [s*.261,0,s*.184]; const {stride:n,up}=g.foeFoot(i,true); return [s*.261+n*g.right,.18*up,s*.184*(1-v)-n*g.forward] })
    if (pinned&&(K||u>0)) p=fiendBackstabReaction(d.hero.time,this.c?.[0]??I)
    else if (K) { p=S(E,[0,I],[.227,rr],[.72,bk],[1.53,fallen]); J=R(.41,1.28,E); Z=.14*R(0,.18,E)-.26*J }
    else if (u>0) { const q=D-u, w=U(.079,.37,1.08,D,q); p=B(I,bk,w); p.torso[0]+=.34*sin(PI*R(0,.276,q)); Z=.17*sin(PI*R(0,.38,q))-.082*w; J=w*.44 }
    else if (a) {
      const {contact:c,duration:o}=attacks[a], k=f.time+(d.result==='lose'?E:0)-c, e=o-c
      W=U(-.48,-.22,0,.21,k)
      if (/^(leap|slam|sweep|return)$/.test(a)) [p,h,X,Z,Y]=ml(a,k,c,e,I,f.stride,G)
      else if (a==='rage'||a==='nova') p=S(k,[-c,I],[-c+.343,bk],[-.67,{...rr,height:1.21,torso:[.039,-.12,.13]}],[-.253,rr],[0,pl],[.37,{...pl,head:[.42,-.11,.06]}],[e-.15,I])
    }
    if (f.flinch>0&&!K&&!d.result) { const w=sin(PI*f.flinch/.24); p.torso[0]+=.144*w; p.head[0]+=.238*w; p.torso[2]-=.114*w }
    if (this.c&&!pinned) {
      const q=K?E:u>0?D-u:a==='rage'?f.time:1
      if (q<.46) { const w=R(0,.192,q), [a,b,c,e,g]=this.c; p=B(a,p,w); [X,Z,Y]=M(c,[X,Z,Y],w); J=L(e,J,w); h=max(0,b-7*q*q); G=[M(g[0],G[0],w),M(g[1],G[1],w)] }
      else delete this.c
    }
    this.p=[p,h,[X,Z,Y],J,G]; upperBody(m,p,true); m.pelvis.position.set(X,p.height+h,Z); m.pelvis.rotation.y=Y
    const c=cos(Y), n=sin(Y), w=m.weapon, settle=K?J:0, heat=K?1-R(.42,1.42,E):1
    // As the chest folds over the knees, splay them outward and leave both feet flat.
    G.forEach(([x,y,z],i)=>{
      const s=i*2-1; x-=X; z+=J*.44-Z
      m.legs[i].pose([c*x-n*z,.151-p.height+y,n*x+c*z],[s*.32,(i?.3:.57)*settle,-1],[-1.13*y-.69*(K?0:J)-h*(i?.58:-.22),-s*.19-Y,0])
    })
    m.heat(heat); m.blaze.visible=heat>0&&(f.phase===2||K)
    m.furnace.intensity=heat*(.28+.06*sin(7*t)+.62*W+.38*(f.phase-1)); w.power.visible=W>.08; w.aura.material.opacity=W; w.light.intensity=W*11
  }
}
