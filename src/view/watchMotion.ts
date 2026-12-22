import { Euler, Vector3, type Object3D } from 'three'
import type { Materials } from '../art/materials.ts'
import { watch } from '../art/watch.ts'
import { watchBlocks, type Duel, type Foe } from '../game/duel.ts'
import { watchRounds } from '../game/layout.ts'
import { angleDelta as D, clamp as C, distance as E, lerp as L, ramp as R } from '../game/math.ts'
import { actions, attacks, staggerDuration as SD } from '../game/moves.ts'
import { backstabReaction } from './backstabMotion.ts'
import { take as K } from './capture.ts'
import { blend as B, damp, Gait, mix3 as M, pose, pulse as U, upperBody, type Pose } from './motion.ts'
type N=number; type F=boolean; type Q=[Foe,F,F,Pose,F,N,N,N,N,N,[N,N,N]|0]
const {PI,abs:A,atan2:T,cos:O,hypot:Y,max:X,min:Z,sin:S}=Math,H=PI/2,bc=actions.burst.contact,
  W=(h:N,a:N,b:N,c:N,d:N,e:N,f:N,g:N,i:N,j:N,k:N,l:N,m:N,n:N,o:N)=>pose(h,a,b,c,d,e,f,g,i,j,k,l,m,o-H,-n,0),
  bp=W(.846,-.183,-.106,-.023,-.074,.098,.15,-.28,.59,-.548,.353,.368,-.532,-1.551,.366),
  py=W(.913,-.208,.516,-.142,.077,-.497,.231,-.411,.457,-.482,.176,.276,-.674,-1.21,.94),
  sg=W(.633,-.774,.228,.183,-.194,-.132,-.19,-.412,-.199,-.802,.456,-.047,-.668,1.15,-.289),
  ls:Pose={...sg,grip:[-.209-H,.56,0]},drop:Pose={...sg,grip:[-.209-H,-.19,0]},
  // Turn the mask to one side and plant both palms, keeping the shaft clear of the ribs.
  fallen:Pose={...W(.19,-1.499,.16,.13,-.078,-1.23,.066,-.57,-.116,-.716,.457,-.108,-.752,.2,-.023),
    elbowL:[-.84,-.096,-.51],elbowR:[.61,-.089,-.47]},
  fallenLow:Pose={...fallen,grip:[-.016-H,.43,0]},
  ag=([x,,z]:N[])=>T(x,-z),[op,cu,bi,ba,fi]=[140,223,276,366,456].map(n=>[n,ag(K('sword',n).right)] as const),
  j0=K('jab',1392).right[2],j1=K('jab',1410).right[2]
export function createWatch(scene: Object3D, m: Materials, clock: { value: number }, choir: boolean) {
  const {model:V,target,hem,tabs,adjust}=watch(scene,m,choir),{root,pelvis:pv,legs:lg}=V,v=new Vector3(),o=new Euler(),ch=choir
  let g=new Gait(),an=0,ly=0,r0=0,bk=0,pr:Q|0=0,it:Q|0=0,tn=0,pw=0,ri=-1,pe=0,pd=0,sx=0,sz=0,ft:{x:N;z:N;y:N}[]=[]
  let wasPinned=false
  function update(d: Duel, t: N, dt: N, et: N, f = d.fiend) {
    const {x:fx,z:fz,yaw:y,vx,vz,stun:su,attack:ak,alerted:al}=f,dd=f.health<=0,st=su>0,re=d.result,hr=d.hero,ha=hr.action,ar=dd||!d.inWorld||al||!!ak||st,wr=d.worldResets
    if (!pr||pr[0]!==f||wr!==r0) { if (pr) g=new Gait(); pr=it=bk=tn=pw=pe=pd=sx=sz=0; ri=-1; ft=[]; r0=wr; ly=y; an=+ar }
    if (d.hitStop>0&&!re) dt=0
    root.position.set(fx,0,fz); root.rotation.y=-y; g.update(f,!dd&&!ak&&!st&&!re,dt,false,ak?24:14)
    an=C(an+dt*(ar?1/.204:-1/.73)); const ga=g.amount,rs=R(1,0,an)
    tn=L(tn,dt>0?C(D(ly,y)/(dt*1.8),-1,1):0,damp(dt,12)); ly=y
    let b=S(t*(ch?2.1:1.73)),id=ch?W(.974+.006*b,-.073+.02*b,-.17,.032,.034,.16,-.1,-.37,-.068+.021*b,-.273,.426,.16+.018*b,-.25,.21,1.24+.03*b)
      :W(.951+.009*b,-.194+.025*b,-.33,.015,.132,.27,.032,-.29,.365,-.566,.365,.101+.024*b,-.31,-1.06,.431+.042*b)
    if (rs) {
      b=S(t*(ch?1.56:1.25)); const q=.15*S(.9*t)-.29*tn; id=B(id,ch?W(.973+.004*b,-.031,-.06-.135*tn,.015,-.05+.035*b,.06+q,-.03,-.32,-.135,-.062,.457,-.067+.012*b,-.127,.135,.54+.022*b)
        :W(.971+.006*b,-.085,-.174-.113*tn,-.018,.046+.023*b,.168+q,.016,-.226,.054,-.515,.402,-.013+.016*b,-.34,-1.289,.078+.032*b),rs)
    }
    g.walk(id); const ir=id.right; ir[2]-=.16*ga*O(g.phase); id.grip[2]=0
    if (rs) { ir[2]=L(ir[2],(ch?-.127:-.34)+.32*(g.sample.right[2]+.07),ga*rs); id.torso[2]-=.041*tn*rs; id.height-=(.029*ga+.021*A(tn))*rs }
    let p=id,wn=0,sl=0,fd=0,jp=0,sh=0,ln=0,sp:[N,N,N]|0=0,cm=0,br=ch?0:1,lo=rs>0
    const pinned=d.pinnedTarget===f
    if (pinned) {
      if (dd||st) {
        if (pr&&!pr[1]&&!pr[2]) it=pr
        p=backstabReaction(hr.time,it?it[3]:id)
        br=(it?it[9]:br)*(1-R(actions.backstab.contact,actions.backstab.contact+.11,hr.time))
        lo=true
      }
    } else if (dd||st) {
      it=!pr||pr[0]!==f?0:wasPinned||dd!==pr[1]||st!==pr[2]?pr:it
      const a0=dd?et:SD-su,dr=R(0,.205,a0),rc=dd?0:R(1.11,SD,a0); br*=rc
      if (it) { const [,,,ip,il,a,u,c,j,k,is]=it,w=1-dr; lo=il; p=ip; if (w>0) { sl=a*w; sh=u*w; ln=c*w; jp=j*w; br+=k*w; if (is) sp=[is[0],is[1],is[2]*w] } }
      p=B(p,lo?ls:dd?drop:sg,dr)
      fd=dd?R(.24,.91,a0):0
      p=dd?B(p,lo?fallenLow:fallen,R(.26,.91,a0)):B(p,id,rc)
    } else if (ak) {
      const {contact:ct,duration:du}=attacks[ak],tm=f.time+(re==='lose'?et:0),at=tm-ct,rv=ak==='return',jb=ak==='jab',l=ak==='harpoon',th=l||jb,
        pl=(rv?1:R(0,jb?.25:.398,tm))*(1-(f.followUp?0:R(th?.148:.229,du-ct,at))),mp=rv?pl:pl*R(.128,.283,tm),
        [hn,hb]=rv?ba:cu,[on,oa]=rv?fi:op,sn=at<0?ct:rv?.62:.36,f0=(at<0)!==rv?on:bi[0],dr=l?.847:.466,rl=l?.242:.187,
        fn=th?(at<-rl?L(1360,1391,C((at+dr)/(dr-rl))):at<0?L(1391,1410,1+at/rl):L(1410,1450,C(at/(l?.304:.273)))):L(f0,hn,C(1-A(at)/sn)**((rv?218:240)*sn/A(hn-f0))),
        {height:q,torso:c,head:e,left:J,right:G,bank:k,sway:w}=K(th?'jab':'sword',fn)
      if (th) {
        const x=C((G[2]-j0)/(j1-j0))*R(1387,1398,fn),s=1-x; sh=w*s*.83*mp; ln=.063*s*mp
        p=B(id,W(1.044*q-(l?.142:.063)-x*.117,c[0]-(l?.307:.128)-x*(l?.308:.238),c[1]-.202-.899*s,c[2]+k*.48-.093,e[0]+(l?.367:.161)+.336*x,e[1]+.175+.896*s,e[2],J[0]*1.45-.142*x,J[1]*.826,J[2]+.69*x-.448,L(X(.471,G[0]+.185),l?.18:.206,x),G[1]-.231,G[2]*(l?1.31:.949)+.482*s,L(-.315,l?-.107:-.122,x),(l?-.021:-.047)+(G[1]-.56)*1.21*x),pl)
      } else {
        const j=ag(G)-hb,u=C(j/(j>0?oa-hb:hb-bi[1]),-1,1),z=O(u*H)**2,h=ak==='hook'?X(0,u):0,r=L(.604+.39*Y(G[0],G[2]),1.136,z),a=.102+u*(1.27+.47*u)
        sh=w*.406*(1-z)*mp; ln=.071*u*mp; sl=(.42-(rv?.07*R(0,.3,tm):0))*pl
        p=B(id,W(q*1.044-.102-z*.061+.047*h,c[0]-.304-z*.539+.259*h,L(c[1],.483,z),c[2]+k*.49+h*.118,e[0]*.65-.103+z*.356,e[1]*.54-.56*c[1]-.379*z,e[2],J[0]*1.1-.118-.173*z,J[1]*.926,J[2]*1.43+z*.59,r*S(a),L(.132+G[1]*.75+h*.578,.309,z),-r*O(a),2.026*u-.055,-.07+u*.211+h*.615),pl)
      }
      br*=1-pl; if (tm>.128||rv) sp=[C(1+at/(l?.48:.33)),Z(f.stride,1.38),1]
      cm=1-R(0,.145,A(at)); wn=U(l?-.66:-.45,-.244,0,.179,at); if (l) jp=S(PI*(sp&&sp[0]))*R(.81,3.45,f.stride)
    }
    wasPinned=pinned
    const bd=bk; bk=dd||st?0:X(0,bk-dt*9)
    if (ha==='burst'&&!re&&d.targetable(f)&&watchBlocks(f,hr)) { const at=hr.time-bc; if (at<0||bd) bk=U(-bc,-.044,.033,.234,at) }
    if (bk) { p=B(p,ch?py:bp,bk); if (!ch) br=X(br,bk) }
    if (f.flinch>0&&!dd&&!re) {
      const rc=U(0,.046,.051,.24,.24-f.flinch),dr=ha==='return'?-1:1,fr=rc*(1-cm),{torso:c,head:e}=p
      p.height-=.06*fr; c[0]+=.218*fr; e[0]+=.309*rc; e[1]-=.269*dr*rc; c[2]-=.209*dr*fr; p.grip[1]+=L(.163*dr,-.421,bk)*fr; p.right[1]+=.082*fr
    }
    pr=[f,dd,st,p,lo,sl,sh,ln,jp,br,sp]; upperBody(V,p,false)
    if (br) { const u=p.grip,[x,b0,z]=p.right; v.set(0,.662,0).applyEuler(o.set(...u,'YXZ')); V.left.pose(M(p.left,[x+v.x,b0+v.y,z+v.z],br),[-.49,-.65,.91],M([0,.43,0],u,br)) }
    const hy=p.height+.204*jp; pv.position.set(sh,hy,ln)
    if (fd) {
      // Knees buckle outward as the boots slide back and roll onto their sides.
      for (let i=0;i<2;i++) {
        const s=i*2-1
        lg[i].pose([s*L(.185,i?.31:.238,fd),.106-hy-.022*fd+.031*S(PI*fd),L(s*.153,i?.82:.89,fd)],
          [s*(.23+fd),-.125*fd,-1],[-.05*fd,-s*(.28+fd),1.49*s*fd])
      }
    } else if (sp) {
      const [u,sr,w]=sp,tr=R(0,1,u),sw=.48+.25*R(.3,1.38,sr),rc=R(.05,.5,sr)
      for (let i=0;i<2;i++) { const s=i*2-1,q=C((u-i*(1-sw))/sw),h=S(PI*q)*rc*w; lg[i].pose([s*.185-sh,.106-hy+.136*h+.265*jp,s*.153+sr*(tr-R(0,1,q))*w-ln],[s*.23,0,-1],[-.316*h,-s*.28,0]) }
    } else {
      g.legs(V,p.height,false)
      const rt=watchRounds[f.kind as 'watch'],s0=Y(vx,vz),on=rt&&rt.floor(f)&&s0<=rt.pace+.01,tr=al&&ft.length&&!ak&&!st&&s0<.1&&A(tn)>.11
      pw+=C((on?(tr?1:rs):0)-pw,-8*dt,4*dt)
      if (!pw) { ft.length=0; ri=-1; sx=sz=0 } else {
        const a=on&&!al&&!st&&!dd,h=3.5*dt; sx+=C((a?vx:0)-sx,-h,h); sz+=C((a?vz:0)-sz,-h,h)
        const wk=R(.08,.88,Y(sx,sz)),n=y+(tr?.425:.24)*tn*(1-wk),c=O(n),s=S(n),z=.153*(1-wk),
          gl=(q:N,ld:N)=>({x:fx+ld*sx+q*(.185*c-z*s),z:fz+ld*sz+q*(.185*s+z*c),y:n})
        if (!ft.length||E(f,ft[0])>2) { ft=[gl(-1,.24),gl(1,-.24)]; ri=-1 }
        if (pw>.5) g.step=0
        if (ri<0) { const l=E(ft[0],gl(-1,.24)),r=E(ft[1],gl(1,.24)); if (X(l,r)>.047) { ri=l>r?0:1; pd=tr?.2:L(.3,.5,wk); pe=0 } }
        if (ri>=0) { pe=C(pe+dt/pd); if (pw===1) g.phase=(ri+pe)*PI }
        for (let i=0;i<2;i++) {
          const k=i*2-1,l=lg[i]; let {x,z:e,y:b0}=ft[i],j=0
          if (ri===i) { const q=gl(k,pd*(1-pe)+.24),u=R(0,1,pe); x=L(x,q.x,u); e=L(e,q.z,u); b0+=D(b0,q.y)*u; j=S(PI*pe); if (pe>.9999) { ft[i]=q; ri=-1; if (pw>.5) g.step=k } }
          const pl=pv.worldToLocal(v.set(x,.106+(.076+.038*wk)*j,e)).toArray()
          l.pose(pw===1?pl:M(pv.worldToLocal(l.end.getWorldPosition(v)).toArray(),pl,pw),[k*.23,0,-1],[-.195*j*pw,D(b0,y)*pw-k*(.28-.21*ga),0])
        }
      }
    }
    adjust(sl,wn,dd?1-R(0,.25,et):1)
    const tuck=dd?R(.01,.19,et):0
    hem.scale.z=1-.36*fd
    hem.rotation.x=L(-.08-ga*(.19+.082*O(2*g.phase))+ln-.37*jp,-H,tuck*.72+fd*.28)
    hem.rotation.z=(1-fd)*(.057*ga*S(g.phase)+.014*S(clock.value*1.7))
    for (let i=0;i<tabs.length;i++) { const {lower,upper}=lg[i],{y:a,z:b0}=v.copy(lower.position).applyQuaternion(upper.quaternion); tabs[i].rotation.x=L(X(.09,T(-b0-.025,-a)),-1.49,tuck) }
    return g.step
  }
  return { model:Object.assign(V,{hem,tabs}), target, update, adjustWatch:adjust, get gait() { return g } }
}
