import { Color, type Object3D } from 'three'
import { hound } from '../art/hound.ts'
import type { Materials } from '../art/materials.ts'
import type { Duel } from '../game/duel.ts'
import { angleDelta as E, bearing, clamp as K, distance as G, lerp as L, ramp as R } from '../game/math.ts'
import { actions, attacks, backstabRelease, staggerDuration as U, type Attack } from '../game/moves.ts'
import { houndImpact } from './houndBackstab.ts'
import { damp as D, flightAt, pulse } from './motion.ts'
type N=number; const { PI:P, abs:A, cos:C, hypot:H, min, sin:S }=Math, Z=(x:N)=>S(P*x)
const { contact, duration } = actions.backstab
export function createHound(scene: Object3D, m: Materials, clock: { value: number }, slot = 0) {
  const eye=m.eye.clone();eye.userData.dynamicMat=true
  const { model:M, target, jaw, glass, flare:f0, tip, tail }=hound(scene,{...m,eye},slot),
    { flare:f1, tip:tt, bones:bn }=tail,
    cl=new Color([0xffffff,0x98d5ff,0xff955e][slot]),pw=[M.left,M.right,...M.legs],
    pl=pw.map(()=>({x:0,z:0,y:0,s:0,p:0})),l=slot-1?1:-1,tm=[1,1.14,.87][slot],sq=tm**.5
  let pr:Duel|undefined,j:Attack|null=null,rz=0,V=0,r=0,T=0,fw=1,g=0,yc=0,k=0,v=0,an=0
  const houndModel=Object.assign(M,{jaw,tail,flare:f0})
  return { model:houndModel, target, extinguish(life:N){eye.color.copy(m.eye.color).multiplyScalar(life);glass.color.copy(cl).multiplyScalar(life);f0.visible=f1.visible=false}, update(d:Duel, ti:N, dt:N, et:N, f=d.foes[slot]) {
    const { x, z, yaw:y, vx, vz, stun:su }=f
    if (d!==pr||d.worldResets!==rz) { pr=d; rz=d.worldResets; V=r=k=v=g=0; fw=1; yc=y; an=+f.alerted; j=null; pl.forEach(q=>q.p=0) }
    const t=ti*tm+slot*.637,dd=f.health<=0,I=dd||su>0
    // Keep the initial stance through hit-stop. Ease out as the normal stagger or fall takes over.
    const pin=d.backstabTarget===f?d.hero.time:0
    const plant=pulse(0,.23,backstabRelease,backstabRelease+.15,pin)
    const sink=houndImpact(pin), shock=pulse(contact+.015,contact+.12,contact+.13,contact+.32,pin)
    const drop=.16*sink+.055*pulse(contact+.085,backstabRelease-.066,backstabRelease-.06,backstabRelease,pin)
    if (!dd&&d.pinnedTarget!==f) an=K(an+dt*(f.alerted||f.attack?1/.15:-1/.62))
    if (!I&&(j=f.attack)) T=f.time+et-attacks[j].contact
    const rs=R(1,0,an),sg=U-su,ag=dd?et+(su>0?min(sg,.31):0):sg,
      w=I?1-R(0,.245,ag):1,o=I?R(0,.31,ag)*(dd?1:1-R(1.13,U,ag)):0,nf=1-o,
      co=dd?R(.31,.71,ag):0,nc=1-co,F=I?0:Z(f.flinch/.24),br=S(t*3.4)*nc,
      wk=!j&&!I&&!d.result,sv=dt&&wk?K(E(yc,y)/dt,-5.7,5.7):0,
      Q=wk?H(vx,vz,.84*sv):0,st=d.inWorld&&flightAt(x,z,.65,2.9),
      ov=st?R(.65,0,A(x-st.x)-st.width/2):0,sr=st?ov*R(-1.75,-.44,min(z-st.z1,st.z2-z)):0,
      la=st?ov*R(2.9,.72,A(z-(st.rise>0?st.z1:st.z2))):0,O=L(wk?rs:0,1,plant)*(1-R(0,.2,sr)),cy=C(y),sy=S(y)
    // A fall may finish offscreen while the last rendered pose is still mid-stride.
    if (!nc) r=k=0
    yc=y; k=L(k,sv/5.7,D(dt,10))
    if (Q>.1) { const b=r?D(dt,22):1; fw=L(fw,(vx*sy-vz*cy)/Q,b); g=L(g,(vx*cy+vz*sy)/Q,b); v=L(v,sv/Q,b) }
    const sl=(.77-.26*A(g)-(.17+.11*O)*A(v))/sq*(1-.14*O),am=K(Q/1.8)**.5,lt=V|0
    r=L(r,am,D(dt,15)); if (am) V+=dt*Q/(sl*am)
    const wv=r*Z(V)*(1-.29*O),sk=min(1,A(g)*r+A(k)),p=(a:N,b:N,c:N,e:N)=>w*pulse(a,b,c,e,T),po=j==='pounce',ml=j==='maul',tl=j==='tail'
    let c=0,sp=0,n=0,gp=0,tn=0,W=0,ln=0,B=0,e=0,tw=0,hp=0
    if (po) {
      c=p(-.87,-.55,-.48,-.365); ln=p(-.52,-.393,-.314,-.115); sp=Z(K((T+.455)/.52))*w
      gp=p(-.493,-.33,-.09,.013); n=p(-.212,.012,.07,.53); B=p(-.09,.078,.124,.333); e=p(.12,.3,.346,.69); tw=-.18*c+.12*ln-.15*e
    }
    if (ml) {
      c=p(-.52,-.29,-.21,-.06); gp=p(-.43,-.23,-.117,.013); n=p(-.171,.019,.08,.49)
      B=p(-.013,.063,.097,.22); e=p(.075,.211,.28,.61); tw=-.4*p(-.52,-.231,-.16,0)+.345*p(0,.119,.22,.51)
    }
    if (tl) {
      const sw=R(-.29,.29,T); c=p(-.76,-.45,-.29,-.12); W=p(-.59,-.27,.22,.62); B=p(.2,.296,.34,.56)
      tn=l*E(0,2*P*sw)*w; tw=-.51*c+.44*W+.17*p(.23,.33,.36,.645); hp=.21*Z(sw)*W
    }
    const wn=j&&!I?p(-.42,-.21,.012,.17):0
    f0.visible=(f0.material.opacity=tl?0:wn)>0; f1.visible=(f1.material.opacity=tl?wn:0)>0; M.weapon.tip=tl?tt:tip
    eye.color.copy(m.eye.color).multiplyScalar(nc)
    glass.color.copy(cl).multiplyScalar((1.58-.68*rs+.15*S(clock.value*4.9+slot)+wn*3+shock*1.5)*nc)
    const lf=.588*sp+hp,cw=R(2.55,1.85,G(f,d.hero))*R(.44,.94,C(y-bearing(f,d.hero))),
      tk=cw*(j?1-p(-.34,-.15,.09,.38):1)*nc*(1-c),sf=rs*(1-R(0,.12,I?ag:j?f.time:0))*(1-.48*r)*(1-cw)*(1-sr),
      lo=wv*.06-.067*k+l*(.09*c-.087*B+.12*F),sh=.39+.247*c-.397*n+.115*e+.118*F-.086*ln+.202*tk-.055*sink,
      h=1.105+.017*br-.11*sk-(.078-.034*O)*r*C(P*V)**2-(po?.299:.234)*c-.117*n-.158*B+.05*e+sr*(.175*c+.143*B+.12*o)+.063*la*c-.414*o-.21*co-.047*tk*nf-drop,
      ch=.12*wv-.19*k+l*(tw+.05*n)
    M.root.position.set(x,0,z); M.root.rotation.y=tn-y; M.pelvis.position.set(lo,h+lf,sh)
    M.chest.rotation.set(-.086+.019*br-.096*sk-.145*c+.283*ln-.095*B+.103*e+.137*F-.071*o+.135*co-.128*sf,ch,.098*wv-.226*k+l*(.148*tw-.267*F)-.2*o-.63*co,'YXZ')
    M.head.rotation.set(-.172+.415*gp+.177*F+.114*n+.144*o+.09*sk-.147*e-.112*tk-(.243+.052*S(8.4*t))*sf,.105*S(t*1.63)*(1-n)*nf*(1-.82*tk)-ch-.23*k*O+l*(.264*e+.14*F+.49*tk),.14*S(t*1.1)*nf+l*(.65*n-.32*e)-.32*o,'YXZ')
    jaw.rotation.x=-.032-.025*br-(ml?.645:.89)*gp-.137*F-.145*e
    if (sink) {
      M.chest.rotation.x+=.16*sink+.114*shock
      M.head.rotation.x+=.15*sink+.177*shock
      M.head.rotation.z+=l*.27*sink
      jaw.rotation.x-=.24*sink+.24*shock
    }
    // Let the muzzle and tail touch down, leaving clearance for the next stair tread.
    const rest=co*(1-.5*sr*(1+la))
    if (rest) {
      M.chest.rotation.x-=.035*rest
      M.head.rotation.x-=.4*rest
      M.head.rotation.y-=.4*rest
    }
    let ss=0; pw.forEach((m,i)=>{
      const J=i<2,s=i&1?1:-1,n=i%3?1:0,c=(V+n)%2
      let u=(c>1?Z(c-1):0)*r,e=(c<=1?c-.5:.5-R(1,2,c))*sl*r,t=e*fw,X=0
      if (ml) { const ms=K((T+.33)/.165-n); u+=Z(ms)*w; t+=(R(-.33,0,T)-R(0,1,ms))*f.stride*w }
      if (po) { const a=J?-.483:-.416; X=Z(K((T-a)/((J?-.023:.085)+(s===l?0:.026)-a)))*w }
      const W=(J?.29:.22)+.141*X+.26*o+(.15*A(g)+.122*A(v)*O)*r,F=J?-.66:.58,a=s*W-e*g,
        b=F+t+(1-r)*(1-X)*s*(J?.102:-.179)+(J?-.57+.164*s*l:.61-.18*s*l-.96*R(-.264,.02,T))*X,q=pl[i]
      let Y=v*e,d=C(Y),B=S(Y),p=d*a+B*b,k=d*b-B*a
      if (!O) q.p=q.s=0; else {
        const tc=(a:N,b:N,c:N)=>{ q.x=x+cy*a-sy*b; q.z=z+cy*b+sy*a; q.y=y-c; q.s=0; q.p=1 }
        if (!q.p||G(q,f)>1.5) tc(p,k,Y)
        let a=q.x-x,b=q.z-z,c=cy*a+sy*b,e=cy*b-sy*a,n=E(q.y,y)
        if (q.s||pin<contact&&!pl[i^1].s&&(H(c-s*W,e-F)>.255||s*c<.192)) {
          q.s+=dt*(3.9+1.95*Q+.6*A(sv))*sq
          // Finish a patrol step before impact, then brace on all four paws.
          if (pin) q.s=Math.max(q.s,R(.2,contact,pin))
          b=R(0,1,q.s); a=(.235-.058*A(v))*r
          const t=-v*a,d=s*W+g*a,B=F-fw*a
          c=L(c,C(t)*d+S(t)*B,b); e=L(e,C(t)*B-S(t)*d,b); n=L(n,t,b)
          if (q.s>.996) { tc(c,e,n); if (!J) ss=s }
        }
        u=L(u,.5*Z(q.s),O); p=L(p,c,O); k=L(k,e,O); Y=L(Y,n,O)
      }
      m.pose([p-lo,.105-h-lf+.19*u+(J?1.16:.701)*X+.54*hp,k-sh],[s*.19,0,J?1:-1],[-.43*u-.79*X-.87*hp,Y-s*.108,0])
    })
    const ta=.78*k+.17*wv+l*(.82*tw-.6*e+1.12*pulse(0,.28,backstabRelease,duration,pin))
    let a=0,b=0; bn.forEach((o,i)=>{
      const u=i/(bn.length-1),e=L((.15+.76*Z(u)-.53*R(.62,1,u))*(h-.21-.21*sr+.13*rest)-.47*(po?p(-.5+u*.22,-.362+u*.22,-.24+u*.2,.15+u*.2):0)-.2*c,.254,W)-.235*la,
        g=((.26+.55*u)*S(t*3.6-u*4.5)*nf+ta*(1-u*.68))*(1-W)+.65*u*W*S(tn)
      o.rotation.set(e-a,g-b,0,'YXZ'); a=e; b=g
    })
    return O>.5?ss:Q&&lt!==(V|0)?(V&1?-1:1):0
  } }
}
