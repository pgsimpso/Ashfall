import*as T from'three'
import type{Rig}from'../art/rig.ts'
import type{Actor}from'./enemies.ts'
import type{Investigator}from'../art/investigator.ts'
import type{Cue,Duel}from'../game/duel.ts'
import*as M from'../game/math.ts'
import*as V from'../game/moves.ts'
import{floorAt}from'../game/layout.ts'
import{clearFraction,visible}from'../game/navigation.ts'
import type{Parish}from'../game/parish.ts'
import type{ChaseCamera}from'./camera.ts'
import{flame,halo}from'./flame.ts'
import{damp,pulse}from'./motion.ts'
import{Particles}from'./particles.ts'
import{fireRings,soulFire,WeaponTrail}from'./spells.ts'
type N=number
type V3=T.Vector3
type A=readonly(Actor|undefined)[]
const{abs,cos,exp,floor,max,min,PI,round,sin}=Math,O=0xff912a,I=0x50c5ff,G=0xffca6c,R=M.randomSource(9081),v3=()=>new T.Vector3(),ad=(v:V3,s:V3,k:N)=>v.addScaledVector(s,k)
const pt=v3(),hd=v3(),bl=v3(),dr=v3(),iw=v3(),aj=v3()
export function makeEffects(sc:T.Scene,cam:ChaseCamera,tm:{value:N},src:[N,N,N][],rp:{spawn:(x:N,z:N,s:N)=>unknown},hero:Investigator,pa?:Parish){
const ly=new T.Group();sc.add(ly)
const pg=pa?.gates,sp=new Particles(ly),sb=sp.burst.bind(sp),ci=sp.cinder.bind(sp),ck=cam.kick.bind(cam),at0=new WeaponTrail(ly),tr:WeaponTrail[]=[]
const bls=soulFire(ly),{source:so,destination:ds,floor:bf}=bls,rgs=fireRings(ly,tm,pg)
const lt=new T.PointLight(0xff902c,0,6),sh=new T.PointLight(0x198cff,0,9),sm=new T.Group(),fl=halo(ly,[0,0,0],0xff8e19,1.07,2),fm=fl.material,lp=lt.position,lc=lt.color
ly.add(lt,sm,sh)
for(let i=0;i<9;i++)flame(sm,[R()*1.07-.54,R()*.86,R()*.9-.45],.92,1.43+R()*1.17,tm,349*i)
let dm=0,bu=5,bs=1,pv:Duel|null=null,eT=0,aT=0,rm=!1
let burstTarget:Cue['foe']
const mp=(n:T.Object3D,o:V3)=>{n.getWorldPosition(o);o.y-=ly.position.y;return o}
const clip=(d:Duel,a:M.Point,b:M.Point,bd=!1)=>{if(d.inWorld&&pg){const t=clearFraction(a,b,pg);b.x=M.lerp(a.x,b.x,t);b.z=M.lerp(a.z,b.z,t)}else if(bd)d.boundary(b,a)}
const flash=(at:V3,c:N,w:N)=>{if(w<lt.intensity)return;lc.setHex(c);lt.intensity=w;lp.copy(at);fl.position.copy(at);fm.color.copy(lc).multiplyScalar(1.72);fm.opacity=w/(rm?23:11)}
const trace=(t:WeaponTrail,sw:boolean,f:N,cool=!1)=>{
t.update(tm.value,sw,bl,hd,rm);if(!t.travel||rm)return
const n=min(20,floor(t.travel*(cool?3.5:7)+R()))
for(let i=0;i<n;i++){pt.lerpVectors(t.from,t.to,(i+R())/n);ad(sp.emit(pt,cool?(R()<.6?0xcfd8e3:0xffa860):(R()<.5?G:0xff5619),4+R()*3,.013+.017*R(),.19+R()*.45,1.4,.028,3.7,f).velocity.set(R()-.5,R()*1.52,R()-.5),t.velocity,.018+.054*R())}
}
const contact=(at:V3,t:WeaponTrail|undefined,y:N,ar=!1)=>{
iw.set(sin(y),0,-cos(y));if(!t?.travel)return iw
dr.copy(t.velocity).normalize();const u=M.clamp(aj.subVectors(at,t.from).dot(dr),0,t.travel);ad(aj.copy(t.from),dr,u).sub(at)
if(ar){aj.projectOnPlane(iw);ad(at,iw,-.1);ad(dr,iw,-1.28*max(0,dr.dot(iw))).normalize()}
at.add(aj.clampLength(0,ar?.32:.4));return dr
}
const cue=(e:Cue,d:Duel,as:A)=>{
if(!('at'in e))return
const fo=e.foe??d.fiend,fk=fo.kind,hn=fk==='hound',ek=e.kind,at=pt.set(e.at.x,0,e.at.z),h=d.hero
const material=hn?'glass':fk==='fiend'?'fire':'iron'
if(ek==='impact'){
if(V.isRing(e.attack)||fk==='fiend'&&/slam|leap/.test(e.attack)){const a=as[d.foes.indexOf(fo)];if(!a)return;mp(a.model.weapon.tip,at)}
clip(d,fo,at)
}
if(ek==='burst'&&!e.foe)clip(d,h,at,true)
const{x,z}=at,f=d.height(ek==='strike'||ek==='extract'||ek==='burst'&&e.foe?fo:at),B=(n:N,c:N,v:N,g:N,s:N,t:N,y?:N)=>{if(y)at.y=f+y;sb(at,n,c,v,g,s,t,f)}
if(ek==='extract'||ek==='strike'&&e.action==='backstab'){
  // Follow the axe edge as the two bodies fold into the blow.
  const pull=ek==='extract',y=fo.yaw
  dr.set(-sin(y),0,cos(y))
  ad(mp(hero.axe.edge,at),dr,.12)
  if(pull){
    for(let i=0;i<(rm?7:19);i++){
      const spark=sp.emit(at,i%3?(hn?I:O):G,5,.023,.24+R()*.26,7,.038,2.9,f)
      ad(spark.velocity.set(R()*2-1,R()*3-1,R()*2-1),dr,1.6+R()*3.1)
    }
  }else{
    dr.y=-.64
    sp.impact(at,dr.normalize(),f,material,true,rm)
  }
  flash(at,hn?0x8cdfff:pull?O:0xffcd86,(pull?5:15)*(rm?.55:1))
  ck(pull?.034:.11,'backstab')
  return
}
at.y=f+.135
switch(ek){
case'impact':{
const k=e.attack;if(V.isSweep(k)||/^(maul|jab|harpoon)$/.test(k))return
const gp=M.distance(h,at),cl=gp<6&&(!d.inWorld||!pg||visible(h,at,pg))
if(k==='pounce'){B(52,0x9ec5d8,3.8,11,.042,.48);rp.spawn(x,z,1.06);if(cl)ck(.044);return}
const rd=V.isRing(k),y=rd?M.bearing(fo,at):fo.yaw
dr.set(sin(y),.18,-cos(y));sp.impact(at,dr,f,'stone',!rd,rm);rp.spawn(x,z,1.43)
if(cl){flash(at,0xff6a27,8);ck(M.clamp(.15-gp*.026,.02,.13))}
break
}
case'strike':{
const a=e.action;at.y=f+(hn?.91:fo.stun?1.135:1.51)
if(a==='burst'){if(fo!==burstTarget)B(75,bls.warm.value>.5?0xff9430:I,5.1,4.5,.049,.74);return}
sp.impact(at,contact(at,at0,M.bearing(h,fo),!0),f,material,/heavy|cleave/.test(a),rm);flash(at,hn?0x8cdfff:0xffa644,12);ck(a==='heavy'?.091:.048,a);break
}
case'damage':at.y=f+1.02;sp.impact(at,contact(at,tr[d.foes.indexOf(fo)],M.bearing(fo,at)),f,'hurt',!1,rm);flash(at,0xff3e15,4.6);dm=1;ck(.151);break
case'evade':B(38,I,3.7,7,.034,.7);rp.spawn(x,z,.78);break
case'heal':B(91,G,1.82,-1.3,.036,1.2,.88);flash(at,G,10);break
case'burst':{
  // The primary may have died or blocked more damage than a nearby enemy.
  const warm=hero.equipped?.lhand==='thurible'
  bls.warm.value=warm?1:0;sh.color.setHex(warm?0xff7a1e:0x198cff)
  const c0=warm?0xffe198:0xa7fbff,c1=warm?0xff9430:I,c2=warm?0xff5214:0x168cff
  bu=0;burstTarget=e.foe;bf.value=f;mp(hero.lamp.lamp,so)
  ds.set(x,f+(burstTarget&&hn?.91:1.29),z)
  sb(so,39,c0,3.65,2.7,.047,.74,d.height(h))
  if(!burstTarget){
    bs=.16
    sb(ds,18,c1,1.76,3.4,.028,.31,f)
    break
  }
  bs=hn?.76:/watch|choir/.test(fk)?.88:1
  sb(ds,138,c1,8.8*bs,3.77,.051,1.04,f);sb(ds,102,c2,11.5*bs,1.7,.077,.74,f)
  ck(.095);break
}
case'stagger':B(52,bu<.5?(bls.warm.value>.5?0xff8a26:I):hn?I:0xff5211,4.34,5.1,.038,.9,hn?1:1.75);break
case'rage':case'win':B(184,0xff4920,5.34,-1.7,.041,1.7,1.25);break
case'down':if(fo===d.backstabTarget)break;B(96,0xff6020,4.1,-2.2,.045,1.32,hn?.91:1.25);B(42,0xffd985,5.65,9.6,.074,.84);break
}
}
return{
footfall(rig:Rig,step:N){
if(!step)return;rig.legs[step===1?1:0].end.getWorldPosition(pt)
if(!rp.spawn(pt.x,pt.z,rig===hero?.46:.623))return
const f=pg?floorAt(pt,pg)??pa!.height:0;pt.y=f+.043;sb(pt,rig===hero?12:22,0x59788c,1.8,10,.02,.275,f)
},
draw(d:Duel,dt:N,et:N,as:A){
rm=cam.reducedMotion
if(d!==pv){pv=d;dm=lt.intensity=fm.opacity=0;bu=5;burstTarget=undefined;at0.clear();tr.forEach(t=>t.clear());sp.clear()}
const{hero:h,foes,waves,events,result,inWorld}=d,ha=h.action,gr=d.height(h),gt=inWorld?pg:void 0,dk=(k:N)=>1-damp(dt,k),{head,edge}=hero.axe
ly.position.y=-gr;dm*=dk(4.2);lt.intensity*=dk(19);fm.opacity*=dk(29);bu+=dt
const st=h.time+(result==='win'?et:0),ac=ha&&V.actions[ha],sk=ac&&ha!=='roll'&&result!=='lose'&&(
  ha==='backstab' ? st>ac.contact-.14&&st<ac.contact+.04||st>V.backstabRelease-.045&&st<V.backstabRelease+.12
                  : ac.step>0&&st>max(.05,ac.contact-.12)&&st<ac.contact+.1)
const cool=(hero.axe.lightScale??1)<=.1
at0.cool.value=cool?1:0
if(sk){const tp=hero.axe.trailTip??[.256,.123,0],th=hero.axe.trailHeel??[.168,-.18,0];head.localToWorld(bl.set(tp[0],tp[1],tp[2]));head.localToWorld(hd.set(th[0],th[1],th[2]));bl.y+=gr;hd.y+=gr}
trace(at0,!!sk,gr,cool);mp(edge,bl);eT+=dt;const em=floor(eT/.017);eT-=em*.017
for(let k=0;k<em;k++){
if((hero.axe.lightScale??1)>.1)ci(bl)
if(ha==='roll')sb(pt.set(h.x,gr+.07,h.z),4,0x628fb0,2.36,7.82,.034,.23,gr)
if(ha==='heal')ci(mp(hero.lamp.lamp,pt))
if(!result)for(const w of waves)for(let i=0;i<w.radius;i++){
const a=R()*2*PI,r=w.radius-.22,x=w.x+cos(a)*r,z=w.z+sin(a)*r;pt.set(x,0,z)
if(gt){if(!visible(w,pt,gt))continue}else{d.boundary(pt,w);if(pt.x!==x||pt.z!==z)continue}
const f=d.height(pt);pt.y=f+.17;sp.emit(pt,O,6.2,.025+.022*R(),.28+.33*R(),5,.023,.6,f).velocity.set(R()-.5,1.64+R()*3.32,R()-.5)
}
}
for(let i=0;i<foes.length;i++){
const f=foes[i],fk=f.kind,hn=fk==='hound',a=as[i],ok=a&&f.health>0&&!result,sn=f.attack?f.time-V.attacks[f.attack].contact:Infinity
const sw=ok&&(abs(sn)<.197||f.attack==='knell'&&f.phase===2&&abs(sn-V.knellDelay)<.197)
if(sw){
mp(a.model.weapon.tip,bl);for(let k=0;k<em;k++)ci(bl,hn)
if(!hn){mp(a.model.right.end,hd);if(/bell|fiend/.test(fk)){dr.subVectors(bl,hd).normalize();ad(hd.copy(bl),dr,-.25);ad(bl,dr,.24)}else hd.lerp(bl,.74);tr[i]??=new WeaponTrail(ly,!0)}
}
if(tr[i])trace(tr[i],!!sw&&!hn,d.height(f))
if(ok&&f.phase===2){const y=d.height(f)+1.89;for(let k=0;k<em;k++)ci(pt.set(f.x+(R()-.5)*1.2,y,f.z))}
}
for(const e of events)cue(e,d,as)
rgs(d);bls.update(bu,bs);sh.intensity=19*bs*(1-M.ramp(.052,.58,bu))**2;sh.position.lerpVectors(so,ds,M.ramp(0,.088,bu));aT+=dt
while(aT>.012){
aT-=.012;if(src.length)ci(pt.set(...src[floor(R()*src.length)]))
if(R()<.49){pt.set(h.x+R()*13-6.5,gr+.33+R()*5.4,h.z+R()*20-10);sp.emit(pt,R()<.57?0xff842a:0xc0e2ff,.106+R()**5*2.09,.004+R()*.012,3+R()*3.44,-.019,.016,.1,gr).velocity.set(.08+R()*.35,R()*.46-.17,R()*.25)}
}
if((sm.visible=!inWorld&&result==='win'&&et>.28&&et<2.32)){
const f=d.fiend;sm.position.set(f.x,-M.ramp(1.58,2.3,et)*3.12,f.z);lc.setHex(0xff641b);lp.set(f.x,1.07,f.z);lt.intensity=22*pulse(.32,1.48,1.54,2.32,et)
if(et<1.75)sb(lp,round(190*dt),O,3.19,-1.4,.045,1.36)
}
sp.update(dt,gt);return{hurt:dm*(rm?.35:1),flash:rm||!burstTarget?0:.045*exp(-14*bu)}
},
}
}
