import{angleDelta as ad,bearing as B,clamp as C,distance as D,offset as O,ramp,type Point as P}from'./math.ts'
import*as L from'./layout.ts'
import{nextStep,visible}from'./navigation.ts'
import*as M from'./moves.ts'
const{abs,atan2,cos,hypot,max,min,PI,round,sin}=Math,{assign}=Object,{actions:A,attacks:X,tick:T}=M
type N=number;type Z=boolean;type G=L.GateState;type At=M.Attack;type Bd=(p:P,b:P)=>void;type Sp=P&{yaw:N};type Y=ReturnType<typeof bd>
type St={i:N;t:N;p:N;m:Opponent;g?:G;q:{c:M.Command;u:N}|null}
type Ping='miss'|'burst'|'heal'|'evade'|'damage'|'stagger'|'rage'|'down'|'win'|'lose'|'extract'
export type Move={right:N;forward:N;sprint:Z}
export type Opponent=keyof typeof K|'roam'
export type Foe=ReturnType<typeof foe>
export const still:Move={right:0,forward:0,sprint:false}
export type Cue={foe?:Foe}&(
 |{kind:'action';action:M.Action}|{kind:'warning'|'impact';attack:At;at:P}
 |{kind:'strike';action:M.Action;damage:N;at:P}|{kind:'blocked';reason:'stamina'|'flasks'|'focus'|'healthy'}|{kind:Ping;at:P}
)
export interface LoadoutMods{
 meleeDmgMult:number
 staminaCostMult:number
 poiseBreakMult:number
 backstabMult:number
 reachMult:number
 burstDmgMult:number
 burstSplashReachMult:number
 dmgTakenMult:number
 rollCostMult:number
 rollIFrameDelta:number
}
export const DEFAULT_LOADOUT_MODS:LoadoutMods={
 meleeDmgMult:1,
 staminaCostMult:1,
 poiseBreakMult:1,
 backstabMult:1,
 reachMult:1,
 burstDmgMult:1,
 burstSplashReachMult:1,
 dmgTakenMult:1,
 rollCostMult:1,
 rollIFrameDelta:0,
}
const RHAND_MODS:Record<string,Partial<LoadoutMods>>={
 axe:{meleeDmgMult:1,staminaCostMult:1,poiseBreakMult:1,backstabMult:1,reachMult:1},
 pike_pole:{meleeDmgMult:.85,staminaCostMult:.78,poiseBreakMult:.78,backstabMult:1.25,reachMult:1.25},
 sledge:{meleeDmgMult:1.32,staminaCostMult:1.35,poiseBreakMult:1.55,backstabMult:1.1,reachMult:.92},
}
const LHAND_MODS:Record<string,Partial<LoadoutMods>>={
 lantern:{burstDmgMult:1,burstSplashReachMult:1},
 thurible:{burstDmgMult:1.15,burstSplashReachMult:1.45},
}
const ARMOR_MODS:Record<string,Partial<LoadoutMods>>={
 sallet:{dmgTakenMult:1,rollCostMult:1,rollIFrameDelta:0},
 coat_choir:{dmgTakenMult:1.12,rollCostMult:.78,rollIFrameDelta:.04},
 plate_bell:{dmgTakenMult:.78,rollCostMult:1.28,rollIFrameDelta:-.04},
}
export function loadoutModsFor(eq?:{rhand?:string;lhand?:string;armor?:string}):LoadoutMods{
 return{
  ...DEFAULT_LOADOUT_MODS,
  ...(eq?.rhand?RHAND_MODS[eq.rhand]:undefined),
  ...(eq?.lhand?LHAND_MODS[eq.lhand]:undefined),
  ...(eq?.armor?ARMOR_MODS[eq.armor]:undefined),
 }
}
const actionCost=(d:Duel,ac:M.Action)=>{
 const base=A[ac].cost
 if(!base)return 0
 const mult=ac===RL?d.loadout.rollCostMult:d.loadout.staminaCostMult
 return mult===1?base:round(base*mult)
}
const RL='roll',HD='hound',RM='roam',BS='burst',FN='fiend',HL='heal',RT='return',solo=[{x:.22,z:-2.25,yaw:PI+.14}],
 K={watch:[235,2.65,.91,1,'east'],choir:[220,2.65,.91,1,'west'],hound:[108,3.35,1.87,1,'road'],fiend:[680,1.78,1.17,0,'fiend'],bell:[860,1.78,1.39,0,'bell']}as const,
 AK='slam sweep leap nova jab harpoon hook pounce maul tail lash reap knell'.split(' ')as Exclude<At,'return'|'rage'>[],
 RG=[3.7,3.13,7.3,7.2,2.78,6.75,4.35,5.9,2.68,2.9,6,4.05,7.2],
 SQ={fiend:['010312','1230132'],bell:['abca1','bcac12']},
 isG=(k:Opponent)=>k==='watch'||k==='choir',
 cm=(a:At)=>a==='leap'?.72:/ce|on$/.test(a)?.48:.33,
 bd=({x,z,yaw}:Sp)=>({x,z,yaw,vx:0,vz:0,pushX:0,pushZ:0}),
 xy=(p:P)=>({x:p.x,z:p.z}),
 mv=(b:Y,y:N,l:N)=>{b.x+=sin(y)*l;b.z-=cos(y)*l},
 kb=(b:Y,p:P,f:N)=>{const y=B(p,b);b.pushX=sin(y)*f;b.pushZ=-cos(y)*f},
 vl=(a:Y,p:P)=>{a.vx=(a.x-p.x)/T;a.vz=(a.z-p.z)/T},
 off=(a:Sp,b:P)=>abs(ad(a.yaw,B(a,b))),
 turn=(b:Y,t:N|P,r:N)=>{const d=ad(b.yaw,typeof t==='number'?t:B(b,t));b.yaw+=C(d,-r*T,r*T);return d},
 hit=(t0:N,t:N,at:N)=>t0<at&&t>=at,
 rs=(a:N,b:N,t:N,t0:N)=>ramp(a,b,t)-ramp(a,b,t0),
 dec=(v:N,r=1)=>max(0,v-r*T),
 al=(f:Foe)=>{f.alerted=true;f.memory=5.25},
 ht=(p:P,g?:G)=>g?L.floorAt(p,g)??0:0,
 vis=(a:P,b:P,g?:G)=>!g||(abs(ht(a,g)-ht(b,g))<=.4*D(a,b)+.12&&visible(a,b,g)),
 near=(d:Duel,s:St,m=0)=>{
  let b=1/0
  d.foes.forEach((f,i)=>{const r=D(d.hero,f);if(r<b&&(m>1?f.alerted&&f.health:(!m||f.alerted)&&d.targetable(f)))b=r,s.i=i})
  return b<1/0
 },
 aim=(d:Duel,s:St)=>{
  if(d.locked&&!d.targetable(d.fiend)&&!near(d,s,1))d.viewYaw=B(d.hero,d.fiend),d.locked=false
  if(!d.locked)near(d,s,2)
 },
 pick=(f:Foe,r:N)=>{
  const k=f.kind,q=f.sequence
  if(k===HD)return r>3.25?7:q%2||!q?8:9
  if(k==='watch')return r>3.28?5:q%2?4:1
  if(k==='choir')return r>3.48||!(q%3)?6:q%3===1?4:1
  const ls=SQ[k][f.phase-1],i=+('0x'+ls[q%ls.length])
  return k==='bell'?(r>5.3&&i!==12&&i!==2?10:i):(r>5.1&&q&&i!==3?2:i)
 }
export const watchBlocks=(f:Foe,h:P)=>f.alerted&&!f.attack&&!f.stun&&off(f,h)<1.18
const inRearArc=(f:Foe,h:P)=>off(f,h)>2*PI/3
function foe(kind:keyof typeof K,home:Sp,slot:N,lv:N,alerted=false){
 const [base,,,regular]=K[kind]
 // A full boss health increment would more than double a Glassback's health.
 const health=base+(lv-1)*(regular?round(base*.2):145)
 return{
  kind,id:K[kind][4],slot,home,alerted,memory:0,...bd(home),
  backstabDistance:kind===HD?K[HD][2]:kind===FN?1.52:M.backstabDistance,
  health,maxHealth:health,attack:null as At|null,time:0,cooldown:kind===HD?.24+slot*.58:.55,
  stride:0,stun:0,poise:0,flinch:0,phase:1,sequence:0,followUp:false,deathTime:0,
 }
}
function stepDuel(d:Duel,s:St,inp:Move,hold:Z){
 if(d.result)return
 if(d.hitStop>0)return void(d.hitStop-=T)
 d.elapsed+=T
 const{hero:h,foes:fs,events:ev,waves:wv,stats:st,inWorld:w}=d,g=s.g,h0=xy(h),m=hold?still:inp,fn=fs.length,
  mag=hypot(m.right,m.forward),ang=atan2(m.right,m.forward),attackSpeed=d.attackSpeed,
  E=(kind:Ping,p:P,foe?:Foe)=>ev.push({kind,at:xy(p),foe}),
  ch=(n:N)=>{h.focus=min(M.maxFocus,(round(h.focus*100)+n)/100)},
  bnd=(p:P,b:P,e?:Z)=>{d.boundary(p,b);if(e&&g&&L.areaAt(p,g)==='lift')p.x=b.x,p.z=b.z},
  rec=(a:Y,b:P,e?:Z)=>{a.x+=a.pushX*T;a.z+=a.pushZ*T;a.pushX*=.92;a.pushZ*=.92;bnd(a,b,e)},
  sep=(a:Y,b:Y,r0:N,sh:N,p?:P)=>{
   const r=D(a,b);if(r>=r0||!vis(a,b,g))return
   const y=r>1e-3?B(b,a):(a===h?b:a).yaw,a0=p??xy(a),b0=xy(b),g0=w?min(r0,r+.027):r0
   // Other enemies move around the pair until the axe comes free.
   const pinned=d.pinnedTarget
   const fixedB=pinned&&(b===pinned||b===h)
   if(a!==pinned){
    mv(a,y,(g0-r)*(fixedB?1:sh));bnd(a,a0,a!==h)
   }
   if(fixedB)return
   mv(b,y,-max(0,g0-D(a,b)));if(!p)bnd(b,b0,b!==h)
  },
  atk=(f:Foe,at:At)=>{
   f.attack=at;f.time=f.stride=0
   f.followUp=at==='hook'||(!K[f.kind][3]&&/sweep|reap/.test(at)&&(f.phase>1||f.sequence>3))
  },
  rage=(f:Foe)=>{
   f.phase=2;f.stun=f.poise=f.sequence=0;f.followUp=false;atk(f,'rage');E('rage',f,f)
  },
  pat=(f:Foe,rt:(Sp&{leave:N})[],pr:N,pc:N,ra:N)=>{
   const t=(s.t%(pr/T))*T,tg=rt.find(z=>t<z.leave)??rt[0],r=D(f,tg),hd=r>1e-4?B(f,tg):tg.yaw,dy=turn(f,hd,ra)
   if(r>1e-4)mv(f,hd,min(r,min(pc,hypot(f.vx,f.vz)+3*T,(6*r)**.5)*T*ramp(.52,.06,abs(dy))))
  },
  hurt=(n:N,p:P,f:Foe)=>{
   if(h.immune||d.backstabTarget)return
   if(h.action===RL&&h.time>=M.rollStart&&h.time<=M.rollEnd+d.loadout.rollIFrameDelta){
    ch(40);h.stamina=min(100,h.stamina+10);st.dodges++;h.counterEdge=true;d.hitStop=.035;return void E('evade',h,f)
   }
   const v=min(h.health,round(n*(1+.1*(d.level-1))*d.loadout.dmgTakenMult))
   h.health-=v;st.damageTaken+=v;h.immune=.76;h.action='hurt';h.comboTime=h.time=0
   kb(h,p,7.5);d.hitStop=.05;s.q=null;E('damage',h,f)
   if(!h.health)E(d.result='lose',h,f)
  }
 const pinned=d.pinnedTarget
 for(const f of fs)if(!f.health&&f!==pinned)f.deathTime+=T
 if(w){
  const ha=h.action,a=ha&&A[ha],run=!ha&&m.sprint&&d.canSprint&&mag>.6
  for(const f of fs){
   if(!f.health||f===pinned)continue
   const k=f.kind,u=f.alerted,hd=k===HD
   let r:number
   if(u)r=16
   else if(k===FN&&(run||ha===RL))r=10.9
   else if(k==='bell')r=7.4
   else if(off(f,h)<=(hd?.71:.94))r=hd?6.23:k===FN?7.8:7.4
   else if(ha===RL||(a&&a.damage>0&&(hd||h.time>=a.contact)))r=5.5
   else if(run)r=6.15
   else if(inRearArc(f,h))continue
   else r=hd?3.15:k===FN?2.6:1.12
   if(D(f,h)<=r&&vis(f,h,g))al(f)
   else if(u&&(f.memory-=T)<=0&&!f.attack)f.alerted=false
  }
  aim(d,s)
 }
 if(hold)s.q=null,h.immune=max(h.immune,2*T),h.pushX=h.pushZ=0
 const hf=d.fiend,lk=d.locked
 h.immune=dec(h.immune);h.comboTime-=T;h.regenDelay-=T
 if(h.regenDelay<=0)h.stamina=min(100,h.stamina+31*T)
 ;(()=>{
  const q=s.q;if(!q||d.elapsed>q.u)return void(s.q=null)
  const c=q.c,ha=h.action
  if(ha&&(/hurt|roll|backstab/.test(ha)||A[ha].duration-h.time>(c===RL?.14:.07)))return
  s.q=null
  const move=c==='light'&&h.comboTime>0?(['light',RT,'cleave']as const)[h.combo]:c
  const target=move==='light'?d.backstabOpening(m):undefined
  const ac=target?'backstab':move,a=A[ac],cost=actionCost(d,ac),
   bk=h.stamina<cost?'stamina':c===HL?(h.health>=100?'healthy':!h.flasks?'flasks':0):c===BS&&h.focus<1?'focus':0
  if(bk)return void ev.push({kind:'blocked',reason:bk})
  if(c===BS)h.focus--
  if(target){
   d.backstabTarget=target
   h.pushX=h.pushZ=target.pushX=target.pushZ=0
  }
  else if(c===RL)h.rollYaw=(lk?B(h,hf):d.viewYaw)+(mag>.1?ang:PI)
  else if(!lk&&c!==HL&&mag>.1)h.yaw=d.viewYaw+ang
  h.action=ac;h.time=0
  if(cost)h.stamina-=cost,h.regenDelay=a.duration+.12
  h.combo=ac==='light'?1:ac===RT?2:0;h.comboTime=a.duration+M.comboWindow
  ev.push({kind:'action',action:ac})
 })()
 if(lk&&!d.backstabTarget&&(h.action!==RL||h.time>.29))turn(h,hf,15)
 if(h.action){
  const ac=h.action,a=A[ac],t0=h.time,t=h.time+=T
  const target=d.backstabTarget
  if(target){
   const yaw=B(h,target)
   if(t0<.27){
    turn(h,yaw,12);turn(target,yaw,6)
    // Ease the remaining gap to the planted pose, without snapping on entry.
    const remaining=1-ramp(.03,.27,t0)
    if(remaining>0)mv(h,yaw,(D(h,target)-target.backstabDistance)*rs(.03,.27,t,t0)/remaining)
   }
   if(hit(t0,t,M.backstabRelease)){
    if(target.health)kb(target,h,4.5)
    E('extract',O(target,yaw,-.24),target)
   }
  }
  else if(ac===RL)mv(h,h.rollYaw,((1-C(t0/.342))**2-(1-C(t/.342))**2)*a.step)
  else if(a.step&&(lk?D(h,hf)>1.42:!fs.some(o=>o.health&&D(h,o)<=1.42&&off(h,o)<=1.25&&vis(h,o,g))))mv(h,h.yaw,rs(0,a.contact+.05,t,t0)*a.step)
  if(hit(t0,t,a.contact)){
   if(w)d.boundary(h,h0)
   if(ac===HL)h.health=min(100,h.health+M.flaskHealth),h.flasks--,E(HL,h)
   else{
    const bs=ac===BS,hv=ac==='heavy',ld=d.loadout,reach=bs?a.reach:a.reach*ld.reachMult,strikeAt=(f:Foe)=>O(f,B(f,h),.35)
    let ts=target?[target]:w||s.m!==RM?fs.filter(f=>f.health&&D(h,f)<=reach&&vis(h,f,g)&&((bs&&lk&&f===hf)||off(h,f)<=(bs?.76:1.25))):[]
    let primary:Foe|undefined
    if(bs){
     // Only the beam travels the full distance. Keep the close cone for secondary hits.
     if(!lk)ts.sort((x,y)=>off(h,x)-off(h,y)||D(h,x)-D(h,y))
     primary=lk&&ts.includes(hf)?hf:ts[0]
     ts=ts.filter(f=>f===primary||D(h,f)<=M.burstSplashReach*ld.burstSplashReachMult)
     st.bursts++
     E(BS,primary?strikeAt(primary):O(h,lk?B(h,hf):h.yaw,a.reach),primary)
    }
    for(const f of ts){
     const k=f.kind,gd=isG(k),rg=K[k][3],fa=f.attack,bk=bs&&gd&&watchBlocks(f,h),am=!target&&!bs&&!f.alerted&&gd&&inRearArc(f,h)
     if(w&&!f.alerted)al(f)
     const dmgMult=bs?d.burstPower*ld.burstDmgMult*(f===primary?1:.5):d.axePower*(target?ld.backstabMult:ld.meleeDmgMult)*(am||f.stun||(fa&&f.time>X[fa].contact)?1.2:1)*(h.counterEdge?1.3:1)
     const v=round(a.damage*dmgMult*(bk?.4:1))
     f.health=max(0,f.health-v);f.flinch=target?0:.24
     if(!bs)ch(hv?25:15)
     st.hits++;d.hitStop=target?.1:hv||bs?.053:.03
     ev.push({kind:'strike',action:ac,damage:v,foe:f,at:strikeAt(f)})
     if(!f.health){
      if(w||fs.some(o=>o.health))f.alerted=false,f.attack=null,f.pushX=f.pushZ=0,E('down',f,f)
     }else if(target){
      f.stun=M.staggerDuration;f.poise=0;f.cooldown=.16
     }else if(!rg&&f.phase<2&&f.health*2<=f.maxHealth)rage(f)
     else if(!bk&&fa!=='rage'&&!f.stun){
      if(gd&&fa){const z=X[fa].contact-f.time;if(z>0&&z<=cm(fa))continue}
      f.poise+=a.poise*(bs?1:ld.poiseBreakMult)*(gd?(bs?.65:1.15):rg?2.25:1)
      if(f.poise>=100||(am&&hv)){
       f.stun=M.staggerDuration;f.attack=null;f.followUp=false;f.poise=0;f.cooldown=.16
       // A hit at the far edge should not knock its own target out of lock.
       kb(f,h,2.25*(bs?ramp(a.reach,a.reach-.3,D(h,f)):1));E('stagger',f,f)
      }
     }
    }
    if(!bs)h.counterEdge=false
    if(!ts.length)E('miss',h)
    else if(w)aim(d,s)
    else if(!d.fiend.health&&(near(d,s),!d.fiend.health))E(d.result='win',d.fiend,d.fiend)
   }
  }
  if(t>=a.duration)h.action=null,d.backstabTarget=null
 }else if(mag>=.1){
  const run=m.sprint&&d.canSprint,y=(lk?B(h,hf):d.viewYaw)+ang
  if(run&&(w?lk:s.m!==RM))h.stamina=dec(h.stamina,11),h.regenDelay=.36
  if(!lk)turn(h,y,14)
  mv(h,y,(run?5.35:lk&&m.forward<0?2.5:3.18)*min(1,mag)*T)
 }
 if(w)d.boundary(h,h0)
 const s0=fs.map(xy)
 if(w||s.m!==RM){
  fs.forEach((f,i)=>{
   if(!f.health||d.result||f===d.pinnedTarget)return
   const k=f.kind;f.flinch=dec(f.flinch)
   if(f.stun){
    f.stun=dec(f.stun)
    // A wounded Fiend that lost sight of the player can cross half health on a backstab.
    if(!f.stun&&k===FN&&f.phase<2&&f.health*2<=f.maxHealth)rage(f)
    return
   }
   f.poise=dec(f.poise,3)
   const r=D(f,h)
   if(!f.attack){
    if(g){
     const u=f.alerted
     if(!u){
      const wr=isG(k)&&L.watchRounds[k]
      if(k===HD&&L.areaAt(f,g)==='quay')return pat(f,L.houndRounds[f.slot],L.patrolPeriod,1.16,2)
      if(wr&&wr.floor(f))return pat(f,wr.stops,L.watchPeriod,wr.pace,1.8)
      if(D(f,f.home)<.08)return void turn(f,f.home.yaw,4)
     }
     const pt=nextStep(f,u?h:f.home,g)
     if(!pt)return
     if(pt!==h)return turn(f,pt,5.7),mv(f,B(f,pt),min((u?K[k][1]:2.5)*T,D(f,pt)))
    }
    f.cooldown-=T;turn(f,h,4.8)
    const ni=pick(f,r),nx=AK[ni],ct=d.elapsed+X[nx].contact/attackSpeed
    if(r<=RG[ni]&&f.cooldown<=0&&ct>=s.p&&off(f,h)<.25){
     f.sequence++;atk(f,nx);if(fn>1)s.p=ct+(k===HD?.72:.54)
    }else if(isG(k)){
     if(off(f,h)>1.2)return
     const q=f.sequence,c=k==='choir',
      [dr,sp]=!q||f.cooldown<=0?[0,r>2.25?2.65:0]:!c&&!(q%3)&&r<3.66?[-2.77,3.47]:r>=3.48?[0,c?2.65:0]:[(q%2?1:-1)*(r<2.19?2.26:r>2.67?1.08:1.57),c?1.96:1.47]
     mv(f,f.yaw+dr,T*sp)
    }else if(r>2.25&&(k!==HD||off(f,h)<=1.2)){
     const fl=!f.slot||r>10?0:(f.slot<2?-1:1)*(r>3.3?.46:1.09),y=f.yaw+fl
     mv(f,fl&&g&&!visible(O(f,y,.5),h,g)?B(f,h):y,T*(f.phase>1?2.55:K[k][1]))
    }
    return
   }
   const at=f.attack,a=X[at],ct=a.contact,t0=f.time,t=f.time+=T*attackSpeed,fk=ct-cm(at)
   if(t0<fk)turn(f,h,4),f.stride=C(r-1.5,0,a.step)
   if(a.step)mv(f,f.yaw,f.stride*rs(fk,ct,t,t0)),bnd(f,s0[i],true)
   if(hit(t0,t,ct-.28))ev.push({kind:'warning',attack:at,foe:f,at:xy(f)})
   if(hit(t0,t,ct)||(at==='knell'&&f.phase>1&&hit(t0,t,ct+M.knellDelay))){
    const rg=M.isRing(at),p=rg?xy(f):O(f,f.yaw,isG(k)||/lash|reap/.test(at)?a.reach:k===FN&&/slam|leap/.test(at)?2.82:2.02),
     ok=D(f,h)<=a.reach&&off(f,h)<=a.arc&&vis(f,h,g)
    ev.push({kind:'impact',attack:at,foe:f,at:p})
    if(rg)wv.push({...p,radius:a.reach,hit:ok,foe:f})
    if(ok)hurt(a.damage,f,f)
   }
   if(f.followUp&&t>=ct+.36)atk(f,RT)
   else if(t>=a.duration)f.attack=null,f.cooldown=f.phase<2?.55:.27
  })
  if(!d.result)for(let i=wv.length;i--;){
   const v=wv[i];v.radius+=T*6.6
   if(!v.hit&&D(h,v)<=v.radius+.12&&(v.hit=true)&&vis(v,h,g))hurt(26,v,v.foe)
   if(v.radius>19)wv.splice(i,1)
  }
  if(fn<2)sep(h,d.fiend,K[d.fiend.kind][2],1,h0)
  fs.forEach((f,i)=>{const b=s0[i];if(f.health&&(f.x!==b.x||f.z!==b.z||f.pushX||f.pushZ))rec(f,b,true)})
 }
 rec(h,h0)
 if(fn>1){
  const sk=hold||(w&&h.action===RL&&h.time<=M.rollEnd)
  for(let p=0;p<5;p++)for(let i=0;i<fn;i++){
   const f=fs[i],c=K[f.kind][2];if(!f.health)continue
   for(let j=i+1;j<fn;j++){const o=fs[j];if(o.health)sep(f,o,(c+K[o.kind][2])/2+.18,.5)}
   if(!sk){
    // Stop a quiet approach at the planted pose. Holding forward must not shove the target.
    if(!f.alerted&&D(f,h)<f.backstabDistance&&inRearArc(f,h))sep(f,h,f.backstabDistance,0)
    else sep(f,h,c,h.action===RL?1:.52)
   }
  }
 }
 fs.forEach((f,i)=>vl(f,s0[i]))
 if(w)s.t++
 vl(h,h0)
}
export class Duel{
 backstabTarget:Foe|null=null
 readonly hero={...bd({x:-.68,z:3.9,yaw:.12}),health:100,stamina:100,focus:M.maxFocus,flasks:M.maxFlasks,action:null as M.Action|null,time:0,immune:0,rollYaw:0,regenDelay:0,combo:0,comboTime:0,counterEdge:false}
 readonly foes:readonly Foe[];readonly waves:(P&{foe:Foe;radius:N;hit:Z})[]=[];readonly events:Cue[]=[]
 readonly stats={dodges:0,damageTaken:0,hits:0,bursts:0};readonly level:N;readonly attackSpeed:N;readonly boundary:Bd;readonly loadout:LoadoutMods={...DEFAULT_LOADOUT_MODS};private s:St
 axePower=1;burstPower=1;locked=true;viewYaw=0;viewPitch=.19;elapsed=0;worldResets=0;hitStop=0;result:'win'|'lose'|null=null
 static world(g:G,level=1){return new Duel(level,RM,(p,b)=>L.constrain(p,b,g),solo,g)}
 constructor(lv=1,k:Opponent=FN,b:Bd=p=>{p.x=C(p.x,-M.arena.x,M.arena.x);p.z=C(p.z,-M.arena.z,M.arena.z)},sp:readonly Sp[]=solo,g?:G){
  if(!sp.length)throw Error('An encounter requires a target')
  // Keep early runs unchanged, then shorten wind-ups more gradually so late attacks stay readable.
  const cycle=lv-1
  this.attackSpeed=1+.035*(cycle<=5?cycle:5+Math.log1p(cycle-5))
  this.level=lv;this.boundary=b;this.locked=k!==RM;this.s={i:0,t:0,p:0,m:k,g,q:null}
  this.foes=g?[...L.roadPack.map((h,i)=>foe(HD,h,i,lv)),...Object.values(L.enemies).slice(1,4).map(h=>foe(h.kind,h,0,lv))]:sp.map((p,i)=>foe(k===RM?FN:k,p,i,lv,this.locked))
 }
 resetWorld(){
  const d=this,s=d.s;if(!s.g)return
  d.worldResets++;d.locked=false;s.i=s.t=s.p=d.hitStop=d.waves.length=d.events.length=0;s.q=d.result=null
  if(d.backstabTarget)d.backstabTarget=d.hero.action=null
  for(const f of d.foes)assign(f,foe(f.kind,f.home,f.slot,d.level))
 }
 get inWorld(){return!!this.s.g}
 backstabOpening(move:Move=still){
  const h=this.hero,g=this.s.g
  if(!g||this.result||h.action||(h.combo&&h.comboTime>0)||h.stamina<actionCost(this,'backstab'))return
  const mag=hypot(move.right,move.forward)
  if(move.sprint&&mag>.6)return
  const yaw=mag>.1?this.viewYaw+atan2(move.right,move.forward):h.yaw
  // Two hounds can be in reach at once. Honor lock-on or take the one under the axe.
  let target:Foe|undefined,best=PI/2
  for(const f of this.foes){
   if(!f.health||f.alerted||f.attack||f.stun||f.kind==='bell'||(this.locked&&f!==this.fiend))continue
   // The axe can close the same gap to each creature's back, regardless of its size.
   if(D(h,f)-f.backstabDistance>A.backstab.reach*this.loadout.reachMult-M.backstabDistance||!inRearArc(f,h))continue
   const facing=B(h,f),angle=this.locked?0:abs(ad(yaw,facing))
   if(angle>best||!vis(h,f,g)||!visible(f,O(f,facing,-f.backstabDistance),g))continue
   target=f;best=angle
  }
  return target
 }
 get pinnedTarget(){return this.hero.time<M.backstabRelease?this.backstabTarget:null}
 get kind(){const d=this,f=d.fiend;return!d.s.g?d.s.m:d.locked||f.alerted?f.kind:RM}
 get fiend(){return this.foes[this.s.i]}
 get regular(){return this.kind!==RM&&!!K[this.kind][3]}
 get queued(){return!!this.s.q}
 get canSprint(){return this.hero.stamina>3}
 height(p:P){return ht(p,this.s.g)}
 targetable(f:Foe){
  const g=this.s.g,h=this.hero
  // Reserve the extra reach for a cast in progress and its alerted target.
  const range=f.alerted||(h.action===BS&&this.locked&&f===this.fiend)?A.burst.reach:M.lockRange
  return!!f.health&&(!g||(D(h,f)<=range&&vis(h,f,g)))
 }
 acquire(){const d=this;return!d.result&&(near(d,d.s,1)||near(d,d.s))&&(d.locked=true)}
 cycleTarget(n:N){
  const d=this,fs=d.foes;if(!n||d.result)return
  const l=fs.filter(f=>d.targetable(f)).sort((a,b)=>B(d.hero,a)-B(d.hero,b))
  if(l.length>1)d.s.i=fs.indexOf(l[(l.indexOf(d.fiend)+Math.sign(n)+l.length)%l.length])
 }
 setLoadout(mods:Partial<LoadoutMods>){assign(this.loadout,mods)}
 enterFrom(r:Duel){
  const d=this,q=!r.result&&r.s.q
  assign(d.hero,r.hero);assign(d.loadout,r.loadout);near(d,d.s);d.viewYaw=r.viewYaw;d.viewPitch=r.viewPitch
  d.s.q=q?{c:q.c,u:d.elapsed+q.u-r.elapsed}:null
 }
 look(y:N,p:N){const d=this;if(!d.locked&&!d.result)d.viewYaw+=y,d.viewPitch=C(d.viewPitch+p,-.56,.92)}
 command(c:M.Command){const d=this;if(!d.result&&(d.s.q?.c!==RL||c===RL))d.s.q={c,u:d.elapsed+.23}}
 step(m=still,i=false){stepDuel(this,this.s,m,i)}
}
