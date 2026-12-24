import {DEFAULT_LOADOUT_MODS,Duel,type LoadoutMods,type Move} from './duel.ts'
import * as L from './layout.ts'
import * as M from './math.ts'
import * as V from './moves.ts'
type N=number;type S=string
type Fall=M.Point&{yaw:N}
const fall=({x,z,yaw}:Fall)=>({x,z,yaw})
// The first campaign uses the old NG+2 combat stats. Save and display the actual run number.
const campaignOffset=2
export type CaseFile=ReturnType<typeof newCase>
export type Signal='rest'|'clue'|'lift'|'gate'|'door'|'veil'|'victory'|'denied'|'arrival'
export type Parish=ReturnType<typeof create>
export const gestureDuration=1.24,newCase=(level=1)=>({level,rest:0,clues:0,fiend:false,sluice:false,doors:false,bell:false,deaths:0,elapsed:0,fallen:{} as Partial<Record<'fiend'|'bell',Fall>>}),
  Parish=create as unknown as new(f?:CaseFile,s?:(f:CaseFile)=>void)=>Parish
const Z=Object.assign,H=Math.hypot,T=V.tick,{evidence:I,lanterns:W}=L,{lerp:J,angleDelta:X,bearing:G}=M,
  D=(v:N)=>v>T?v-T:0,P=<U extends S>(use:U,text:S,index=0)=>({use,text,index})
function create(f=newCase(),b=(_:CaseFile)=>{}){
  const g={} as L.GateState,s:Signal[]=[]
  let d!:Duel,w!:Duel,r=0,j=0,l=0,y=0,u=0,v=0,a=false,q=0,k!:N|null,m='',t=0
  const ld:LoadoutMods={...DEFAULT_LOADOUT_MODS}
  const h=()=>d.hero,A=()=>L.areaAt(h(),g)!,_=()=>A()==='lift',Y=()=>L.elevation(A(),h().z,g),R=()=>r>0&&_(),B=()=>R()||q>0,
    E=()=>d.kind==='bell',O=()=>d.inWorld&&!f.rest?1-M.ramp(0,1.09,d.elapsed):0,C=()=>+'01121223'[f.clues&7],
    Q=()=>{d.axePower=f.clues&2?1.2:1;d.burstPower=f.clues&4?1.35:1},
    U=()=>d.locked&&Z(d,{viewYaw:G(h(),d.fiend),viewPitch:.19,locked:false}),
    S=(x:S,n=2.8)=>{m=x;t=n},K=(p:M.Point,x:S,n?:N)=>{U();y=G(h(),p);q=1.24;S(x,n)},
    alive=(id:L.EnemyId)=>id==='bell'?!f.bell:w.foes.some(e=>e.id===id&&e.health>0),
  F=()=>{
    if(f.fiend)Z(w.foes.find(e=>e.id==='fiend')!,f.fallen.fiend,{health:0,deathTime:10})
    Z(h(),{health:100,stamina:100,focus:V.maxFocus,flasks:V.maxFlasks+(f.clues&1)})
  },
  respawn=()=>{
    const [x,z,yaw]=W[f.rest].spawn;r=q=t=u=v=0;k=null;m='';s.length=0
    Z(g,{doors:f.doors,sluice:f.sluice,lift:f.rest-2?-9:0,veil:f.bell})
    d=w=Duel.world(g,f.level+campaignOffset);d.setLoadout(ld);Q();Z(h(),{x,z,yaw});d.viewYaw=yaw;d.viewPitch=(a=!f.rest)?-.32:.1;F()
  },
  newGamePlus=()=>{
    if(!f.bell)return false
    Z(f,newCase(f.level+1))
    respawn()
    S('NG+'+(f.level-1),2.4)
    b(f)
    return true
  },
  resetProgress=()=>{
    Z(f,newCase())
    Z(ld,DEFAULT_LOADOUT_MODS)
    respawn()
  },
  prompt=()=>{
    if(E()||d.result||B())return null
    const {x,z}=h(),c=I.findIndex((e,i)=>!(f.clues&1<<i)&&H(x-e.x,z-e.z)<2.65),i=W.findIndex(e=>H(x-e.x,z-e.z)<2.82)
    return ~c?P('clue',`Examine #${c+1}`,c):~i?P('rest','Rest & save',i)
    :!f.doors&&H(x,z)<3.05?P('door',z>0?'Try doors':'Open shortcut')
    :!f.sluice&&H(x-15.8,z+39.1)<4.25?P('gate','Raise gate')
    :_()?P('lift',g.lift?'Ascend':'Descend'):!r&&H(x,z+42)<4.8&&Y()!==g.lift?P('lift','Call lift')
    :!g.veil&&H(x,z+8)<3.12?P('veil','Cross veil'):f.bell&&H(x,z+33)<3.25?P('altar','Pray'):null
  },
  interact=()=>{
    const p=prompt();if(!p||h().action||d.queued)return;const i=p.index
    switch(p.use){
    case 'door':if(h().z>0)return s.push('denied'),S('Barred from inside');f.doors=true;u=1.08;S('Shortcut opened');break
    case 'rest':K(W[i],'Saved · Enemies return');f.rest=i;w.resetWorld();F();break
    case 'clue':K(I[i],I[i].reward,3.8);k=i;f.clues|=1<<i;Q();i||h().flasks++;break
    case 'gate':f.sluice=true;v=.69;S('Bridge open');break
    case 'lift':_()&&U();r=3.85;j=g.lift?0:-9;l=d.viewYaw;break
    case 'veil':g.veil=true;break
    case 'altar':K({x:0,z:-34.21},f.clues-7?`Evidence ${C()}/3`:'Case closed');s.push('rest');return
    }
    s.push(p.use);b(f)
  },
  step=(o:Move)=>{
    t=D(t);if(d.result)return
    if(a)d.viewPitch=J(.21,-.32,O()),a=O()>0
    f.bell||(f.elapsed+=T)
    if(r){
      const p=M.ramp(3.85,0,r=D(r));g.lift=J(-9-j,j,p);r||s.push('arrival')
      if(_())h().x*=.963,h().z=J(h().z,-42,.037),d.viewYaw=l+X(l,(j?1:-1)*Math.PI/2)*p,d.viewPitch=J(d.viewPitch,.12,.015)
    }
    if(u&&!(u=D(u),g.doors)&&u<=.1728){g.doors=true;for(const e of w.foes)if(e.health>0)L.clearDoor(e,g)}
    if(v)v=D(v),g.sluice=v<=.345
    if(q)h().yaw+=M.clamp(X(h().yaw,y),-14*T,14*T),(q=D(q))||(k=null)
    if(d.inWorld&&!f.bell&&A()==='nave'&&h().z<-10.1)U(),g.veil=false,w.events.length=0,d=new Duel(w.level,'bell',L.bellBoundary,[L.enemies.bell]),d.enterFrom(w),d.locked=true,t=0,Q()
    d.step(o,B())
    const c=d.inWorld&&!f.fiend&&w.foes.find(e=>e.id==='fiend'&&!e.health),z=d.result
    if(c){f.fiend=true;f.fallen.fiend=fall(c)}
    if(z==='lose')f.deaths++
    else if(z&&E()){f.bell=g.veil=true;f.fallen.bell=fall(d.fiend);s.push('victory')}
    if(c||z)b(f)
  }
  respawn()
  return{
    file:f,gates:g,signals:s,respawn,newGamePlus,resetProgress,alive,prompt,interact,step,
    get duel(){return d},set duel(x){d=x},get gesture(){return q},get inspecting(){return k},get notice(){return m},get noticeTime(){return t},
    get hero(){return h()},get enemy(){return E()?'bell':null},get area(){return A()},get defeated(){return new Set(L.enemyIds.filter(i=>!alive(i)))},
    get opening(){return O()},get height(){return Y()},get riding(){return R()},get inspect(){return k!=null},
    get rested(){return W[f.rest].name},get clueCount(){return C()},get doorProgress(){return f.doors?1-u/1.08:0},get sluiceProgress(){return f.sluice?1-v/.69:0},
    acquire(){B()||d.result||d.acquire()||S('No target',1)},command(c:V.Command){B()||d.command(c)},look(x:N,p:N){if(p||x)a=false;d.look(x,p)},
    setLoadout(mods:Partial<LoadoutMods>){Z(ld,mods);d.setLoadout(ld);if(w!==d)w.setLoadout(ld)},
    leaveBattle(){if(E()&&d.result==='win')U(),w.enterFrom(d),d=w,Z(h(),{action:null,time:0,combo:0,comboTime:0,pushX:0,pushZ:0})},
  }
}
