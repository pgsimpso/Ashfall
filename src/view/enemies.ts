import {Euler,Quaternion as Q,SpotLight,Vector3 as V,type Group as G,type Scene} from 'three'
import {fiend} from '../art/fiend.ts'
import type {Materials} from '../art/materials.ts'
import {group} from '../art/model.ts'
import type {Rig} from '../art/rig.ts'
import {Duel,type Foe} from '../game/duel.ts'
import {enemies as E,enemyIds,roadPack} from '../game/layout.ts'
import {clamp as C,distance as D,lerp as L,ramp as R} from '../game/math.ts'
import {attacks} from '../game/moves.ts'
import type {Parish} from '../game/parish.ts'
import type {Flight} from '../game/stairs.ts'
import {contactShadows} from './atmosphere.ts'
import {FiendMotion} from './fiendMotion.ts'
import {createHound} from './houndMotion.ts'
import {createKeeper} from './keeperMotion.ts'
import {enemyStairDrop,flightAt,grade as Y,houndSlope,pulse,type Gait} from './motion.ts'
import {createWatch} from './watchMotion.ts'
type N = number
type M = Actor['model']
export interface Actor {gait?:Gait;model:Rig&{weapon:{tip:G}};target:G;visibilityChanged?(v:boolean):void;update(d:Duel,t:N,dt:N,e:N,f:Foe):N}
const {abs:A,cos,hypot:H,max:X,min:I,PI,sin}=Math, PS=new WeakMap<M,{x:N;z:N;f:{y:N;z:N}[]}>(),
  [v0,v1,v2,...fp]=[...Array(7)].map(()=>new V()), [q0,...fq]=[...Array(5)].map(()=>new Q()), e0=new Euler(),
  wp=(o:G,v:V)=>o.getWorldPosition(v), wq=(o:G,q:Q)=>o.getWorldQuaternion(q), aq=(v:V,q:Q)=>v.applyQuaternion(q)
function SP(m:M,f:Foe,g:N,t:N,J?:Gait) {
  const {pelvis:B,root:rt}=m, pp=B.position, fk=f.kind[0], h=fk==='h', F=fk==='f', S=J?.stairFeet, fl:Flight|undefined=flightAt(f.x,f.z,h?.65:0,3.9)
  h&&B.quaternion.identity()
  if (!fl||fk==='b') return h&&PS.delete(m),S&&(S.length=0)
  const {z1,z2,run:r,count:c,rise:rs,height:fh}=fl, u=Math.sign(rs), K=f.attack, O=I(f.z-z1,z2-f.z)
  if (O<=-1.35) { h&&PS.delete(m); S&&(S.length=0) } else {
    const ls=h?[...m.legs,m.left,m.right]:m.legs, n=ls.length, w=h?R(.65,0,A(f.x-fl.x)-fl.width/2):1, o0=h&&PS.get(m), P=h&&(o0&&D(o0,f)<.2+16*t?o0.f:[]),
      s=F?.151:h?.105:.106, W=J&&!K&&!f.stun&&f.health>0&&J.amount>.1, al=W?J.right*sin(f.yaw)-J.forward*cos(f.yaw):0, ld=W?R(.1,.83,J.amount):0
    P&&PS.set(m,{x:f.x,z:f.z,f:P})
    let dr=0, sp=0, i=n
    while (i--) {
      const e=ls[i].end, p=wp(e,fp[i]), q=wq(e,fq[i]), fz=p.z, fy=p.y, d=W?J.foeFoot(i,F):0, ar=d?I(d.swing,1-d.swing):0, cy=d?d.carry*al:0,
        v=L(R(.004,.13,fy-s),R(0,.195,ar),ld), U=aq(v0.set(0,0,-1),q), a=u*U.z, b=A(U.x), bt=.068*a+H(.157*a,.073*b),
        T=F?X(.143,.356*a,.314*a+.098*b):h?X(.105,.279*a+.038*b,.23*a+.106*b):bt+u*aq(v1.set(0,-s,0),q).z,
        x=I(r-.007,T+.015), j=fz-cy+u*X(0,(d?(F?.356*a:bt)/X(.01,H(a,b))+.015:x)-.117),
        k=Math.floor((j-z1)/r), l=I(.065,r-x-.005)
      let z=L(C(fz-cy,(k<0?-1/0:z1+I(k,c)*r)+(u>0?l:x),(k>=c?1/0:z1+X(k+1,0)*r)-(u>0?x:l)),fz,L(R(.44,1,v),R(.073,.329,ar)*R(.44,.9,v),ld)),
        y=fy+L(fh(j),Y(fl,z+u*X(0,x-.117))+(d?.122:.082),v)+(!h&&K?.047*R(0,.44,v):0), o:{y:N;z:N}
      if (P) {
        if (o=P[i]) { const d=(K?18:12)*t, b=d*.75, j=o.z+C(z-o.z,-d,d), e=u*(x-.001), k=s+X(0,-U.y*(i<2?.224:.278)), q=fh(j+e)+k, v=o.y+C(X(q,y)-o.y,-b,b); z=q>v+.001&&u*(j-o.z)>0?o.z:j; y=X(v,fh(z+e)+k) }
        P[i]={y,z}; y=L(fy+g,y,w); z=L(fz,z,w)
      }
      if (S) {
        if ((o=S[i])&&(!K||f.time<.29)&&A(z-o.z)<.96) { const d=(K?4.8:10.2)*t, b=I(d,7*t), v=y-o.y, j=z-o.z; z=o.z+(v>b?0:C(j,-d,d)); y=o.y+(v<0&&A(j)>d?0:C(v,-b,b)) }
        S[i]={y,z}
      }
      p.z=z; p.y=y-g; sp=X(sp,1-v)
      F&&T>r-.05&&q.multiply(q0.setFromAxisAngle(v1.set(1,0,0),.45*R(r-.05,r-.018,T)*(1-v)))
    }
    if (h) { const b=w*houndSlope(fl,f.z); B.quaternion.setFromAxisAngle(aq(v0.set(1,0,0),q0.copy(rt.quaternion).invert()),-Math.atan(b)); pp.y+=b*pp.z*cos(rt.rotation.y) }
    for (i=n;i--;) { const l=ls[i], p=fp[i], j=wp(l.upper,v0), b=-l.lower.position.y-l.end.position.y-.001; dr=X(dr,j.y-p.y-X(0,b*b-H(j.x-p.x,j.z-p.z)**2)**.5) }
    pp.y-=w*I(h?.17:F?.32:.259,X(enemyStairDrop(O)*sp,dr))
    const iv=wq(B,q0).invert()
    for (i=n;i--;) { const p=B.worldToLocal(fp[i]), a=e0.setFromQuaternion(fq[i].premultiply(iv),'YXZ'); ls[i].pose([p.x,p.y,p.z],[(i%2*2-1)*(F?.32:h?.19:.23),0,i<2?-1:1],[a.x,a.y,a.z]) }
  }
  if (h) return
  const q=m.weapon.tip, T=wp(q,v0), w=R(-.64,-.21,X(I(T.z-z1,z2-T.z),O))
  if (!w) return
  const rd=(F?.348:.13)*H(1,rs/r)-g, uh=u*r/2, e=(z:N)=>Y(fl,z+uh)+rd,
    k=(j:G,W:N,b:N)=>{
      const p=wp(j,v1), d=v2.copy(T).sub(p), s=H(d.x,d.z), l=d.length()
      if (s<1e-4) return
      let a=-PI/2, c=-a, o:N, i=12; while (i--) p.y+l*sin(o=(a+c)/2)<e(p.z+l*cos(o)*d.z/s)+b?a=o:c=o
      j.rotateOnAxis(aq(v1.set(-d.z,0,d.x).normalize(),wq(j,q0).invert()),(c-Math.atan2(d.y,s))*W); wp(q,T)
    },
    p=F&&K&&/slam|leap|nova|rage/.test(K)?pulse(-.19,-.012,.37,.79,f.time-attacks[K].contact)*R(3.1,1.34,T.y):0
  p&&k(m.right.upper,w*p,X(0,T.y-.39)); T.y<e(T.z)&&k(m.right.end,w,0)
}
export function createEnemies(S:Scene,g:G,M:Materials,K:{value:N},P?:Parish) {
  const mk=():Actor=>{ const m=fiend(S,M,K), o=new FiendMotion(), ls=[m.furnace,m.weapon.light].map(l=>[l,l.parent!]as const); return {model:m,gait:o.gait,target:group(m.chest,0,.48,-.24),visibilityChanged:v=>ls.map(([l,j])=>(v||(l.intensity=0),(v?j:S).add(l))),update:(d,t,u,e,f)=>(o.update(m,d,t,u,e,f),o.gait.step)} },
    cs=(P?enemyIds:['fiend']as const).flatMap(id=>(id==='road'?roadPack:[E[id]]).map((_,l)=>{ const k=E[id].kind[0], a:Actor=k==='h'?createHound(S,M,K,l):k==='b'?createKeeper(S,M,K):k==='f'?mk():createWatch(S,M,K,k==='c'); return {id,l,a,c:contactShadows(g,a.model,k==='b'?1.8:k==='f'?1.48:1,k==='h',P)} })),
    q=new Duel(1,'bell',void 0,[E.bell]), U:(Actor|undefined)[]=[], Z:N[]=[], O=P&&new SpotLight(0x6adaff,0,6.8,.39,.96,1.85)
  O&&S.add(O,O.target)
  return (d:Duel,t:N,u:N,z:N)=>{
    const h=d.hero, b=d.height(h), n=A(h.x)<15.5&&h.z>-38&&(h.z<0||!!P?.gates.doors), W=d.inWorld&&!P?.file.bell
    U.length=Z.length=d.foes.length; U.fill(void 0); Z.fill(0); O&&(O.intensity=0)
    for (const {id,l,a,c} of cs) {
      const w=id==='bell'&&W, s=w?q:d, i=s.foes.findIndex(f=>f.id===id&&f.slot===l), f=s.foes[i], m=a.model, r=m.root,
        e=w?0:(f?.deathTime??0)+z, v=!!f&&(f.health>0||e<1.58)&&(w?n:D(h,f)<44)
      v!==r.visible&&a.visibilityChanged?.(v)
      if (r.visible=v) {
        const k=a.update(s,t,u,e,f), y=s.height(f), j=s.inWorld; j&&SP(m,f,y,u,a.gait)
        r.position.y=y-b-(!f.health&&j?1.5*R(.7,1.43,e):0); w||(U[i]=a,Z[i]=k)
        O&&id==='east'&&([O,O.target].map((o,j)=>m.head.localToWorld(o.position.set(0,j?-1.59:.124,j?-3.12:-.215))),O.intensity=46*(f.health?1:1-R(0,.25,e)))
      }
      c()
    }
    return {active:U[d.foes.indexOf(d.fiend)],actors:U,steps:Z}
  }
}
