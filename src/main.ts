import'./styles.css'
import{createStage}from'./view/stage.ts'
import{controls,type Request}from'./game/controls.ts'
import{Duel,loadoutModsFor,still}from'./game/duel.ts'
import{Parish}from'./game/parish.ts'
import{tick}from'./game/moves.ts'
import{hud}from'./ui/hud.ts'
import{clearProgress,cycleRetroScale,loadCase,loadLoadout,progress,saveCase,saveLoadout,toggle}from'./ui/preferences.ts'
import{sound}from'./audio/sound.ts'
const D=document,L=location,P={mute:'muted',quality:'low',motion:'reduced',dither:'dither',ragdolls:'ragdolls',solsticeVigil:'solsticeVigil'}as const
;(async()=>{
 const cv=D.querySelector('canvas')!,au=sound(),initEq=loadLoadout(),p=new URLSearchParams(L.search).has('duel')?undefined:new Parish(loadCase(),saveCase)
 let d=p?.duel??new Duel(progress.selected),on=!1,menu=!1,dn=!!p?.file.bell,dr=!0,t=0,end=0,acc=0,pr=0
 let ui!:ReturnType<typeof hud>
 const st=await createStage(cv,p,initEq,()=>ui?.message('Performance mode enabled',t,2.2))
 // Deliberate Dark Souls refusal to pause: menu open does NOT halt the world, enemies, physics, or audio!
 const alive=()=>!dn&&!d.result,act=()=>!menu&&alive(),liveMenu=()=>menu||(dn&&ui.screen==='help'),won=()=>d.result=='win'||(dn&&!d.result&&!!p?.file.bell),sw=()=>on&&act()&&d.inWorld&&d.locked&&d.foes.some(f=>f!=d.fiend&&d.targetable(f)),
  applyLoadout=(eq:Readonly<Record<string,string>>,target=d)=>{const mods=loadoutModsFor(eq);p?p.setLoadout(mods):target.setLoadout(mods)},
  menuAudio={onCursorMove:()=>au.menu('cursor'),onConfirm:()=>au.menu('confirm'),onCancel:()=>au.menu('cancel'),onTabSwitch:()=>au.menu('tab')},
  io=controls(cv,fn,()=>d.locked,sw)
 ui=hud(fn,io.analog,p,menuAudio,eq=>{saveLoadout(eq);st.equip(eq);applyLoadout(eq);dr=!0},initEq)
 applyLoadout(initEq)
 let muteDelay:number|undefined
 const syncAudio=(off:boolean,grace=false)=>{
  clearTimeout(muteDelay)
  if(off&&grace){muteDelay=window.setTimeout(()=>{if(!on&&!menu)au.sync(true)},180);return}
  au.sync(off)
 },
  rm=()=>{menu=!1;io.clear();ui.close()},
  play=(next:Duel)=>{d=next;applyLoadout(ui.equipped,d);end=acc=0;dn=false;on=true;rm();ui.releaseStick()},
  wipe=()=>{
   clearProgress()
   if(p){p.resetProgress();d=p.duel}
   else d=new Duel(1)
   end=acc=0;dn=false;on=false;dr=true;rm();ui.reset();applyLoadout(ui.equipped,d);ui.releaseStick();syncAudio(true)
  },
  rs=(lv:number)=>{
   ui.refillQuick()
   if(!p)return play(new Duel(progress.selected=lv))
   p.respawn()
   play(p.duel)
  },
  openMenu=(v:'pause'|'help')=>{if(alive()){io.clear();ui.releaseStick();ui.pause(on,v,p?.file.level??d.level,d);menu=!0;syncAudio(!1);menuAudio.onConfirm()}}
 function fn(a:Request){
  const lv=act(),wasMenu=menu
  if(a==='start'&&p&&won()&&ui.screen==='result')a='plus'
  if(a=='next'||a=='previous')sw()&&d.cycleTarget(a=='next'?1:-1)
  else if(a=='mode')L.search=p?'?duel':'?parish'
  else if(a=='use')p&&lv&&(on=!0,p.interact())
  else if(a=='lock')lv&&(d.locked?st.unlock(d):d.inWorld?p?.acquire():d.locked=!0)
  else if(a=='fullscreen')(D.fullscreenElement?D.exitFullscreen():D.documentElement.requestFullscreen()).catch(()=>ui.message('Fullscreen unavailable',t))
  else if(a=='retroScale'){cycleRetroScale(1);st.resize();ui.settings();dr=!0}
  else if(a=='mute'||a=='quality'||a=='motion'||a=='dither'||a=='ragdolls'||a=='solsticeVigil'){toggle(P[a]);if(a!='mute')st.resize();ui.settings();dr=!0}
  else if(a==='lore'){if(liveMenu())ui.toggleLore()}
  else if(a==='compact'){if(liveMenu())ui.toggleCompact()}
  else if(a==='explain'){if(liveMenu())ui.toggleExplain()}
  else if(a==='tabPrev'||a==='tabNext'){if(liveMenu())ui.stepTab(a==='tabNext'?1:-1)}
  else if(a==='catPrev'||a==='catNext'){if(liveMenu())ui.stepCategory(a==='catNext'?1:-1)}
  else if(a==='menuUp'||a==='menuDown'||a==='menuLeft'||a==='menuRight'){if(liveMenu())ui.menuMove(a==='menuUp'?'up':a==='menuDown'?'down':a==='menuLeft'?'left':'right')}
  else if(a==='menuConfirm'){if(liveMenu())ui.menuConfirm()}
  else if(a==='menuCancel'){if(liveMenu()&&!ui.menuCancel()){!ui.back()&&menu&&rm()}}
  else if(p&&won()&&(!dn||ui.screen==='credits'||a==='retry')){
   // Don't let a queued retry bypass the ending or start another run.
   if(dn&&(a==='start'||a==='pause'))ui.back()
  }
  else if(ui.screen==='plus'){
   if(a==='pause')ui.back()
   else if(a==='beginPlus'&&p?.newGamePlus()){ui.refillQuick();play(p.duel)}
  }
  else if(ui.screen==='wipe'){
   if(a==='pause')ui.back()
   else if(a==='confirmWipe')wipe()
  }
  else if(a==='explore'){
   if(p&&dn&&won()&&ui.screen==='result'){p.leaveBattle();play(p.duel)}
  }
  else if(a==='plus'||a==='beginPlus'){
   if(a==='plus'&&p?.file.bell&&(dn||menu))ui.page('plus')
  }
  else if(a==='wipe'||a==='confirmWipe'){
   if(a==='wipe'&&liveMenu())ui.page('wipe')
  }
  else if(a=='pause'||a=='help'){menu||dn?(a!='pause'&&a!=ui.screen?ui.page(a):(menuAudio.onCancel(),!ui.back()&&menu&&rm())):openMenu(a)}
  else if(a=='retry')(menu||dn||end>.72)&&rs(d.level)
  else if(a=='move')lv&&(on=!0)
  else if(a=='start')dn?rs(!p&&ui.screen==='help'?ui.choice:+won()+d.level):p&&on&&!menu?p.interact():!p&&menu&&ui.choice!=d.level?rs(ui.choice):(menu&&rm(),on=!0)
  else if(a==='drinkFlask'||a==='heal'){if(alive()){on=!0;(p??d).command('heal');if(p)d=p.duel}}
  else if(a==='useQuick'){if(alive()){if(ui.equipped.quick==='oil_vial'){on=!0;ui.useQuick(d,t)}else{on=!0;(p??d).command('heal');if(p)d=p.duel}}}
  else if(lv){on=!0;(p??d).command(a);if(p)d=p.duel}
  // Keep exploration/combat audio live even while rummaging in the pack menu!
  syncAudio(!on&&!menu,wasMenu&&!menu&&!on)
 }
 // Only clear held movement inputs on blur; never freeze or pause the world behind a sanctuary screen.
 addEventListener('blur',()=>io.clear())
 addEventListener('resize',()=>{dr=!0})
 function fr(now:number){
  ui.device(io.poll(on&&!menu,d.canSprint))
  if(on||menu||dr||now-pr>=15.5){
   const dt=Math.max(0,Math.min(.067,(now-pr)*.001));pr=now
   if(!dn){
    t+=dt
    const a=menu?{yaw:0,pitch:0}:io.look(dt),mv=menu?still:io.move()
    if(!menu)(p??d).look(a.yaw,a.pitch)
    if(d.result){
     if(menu)rm()
     end+=dt
    }else if(on){
     // World keeps ticking at 120 Hz even while the translucent Dark Souls menu is open!
     acc+=dt;for(;acc>=tick;acc-=tick){(p??d).step(mv);if(p)d=p.duel}
     if(d.result&&menu)rm()
    }
    const s=st.draw(d,t,dt,end,on)
    if(on)au.update(d,s.hero,s.fiend,p)
    ui.update(d,t,on,s.target,s.pack,sw(),mv)
    if(p?.signals.includes('rest'))ui.refillQuick()
    d.events.length=0;if(p)p.signals.length=0
    if(end>=(won()?2.41:1.68)){dn=!0;if(menu)rm();ui.finish(d)}
   }else if(dr)st.draw(d,t,0,end)
   dr=!1
  }
  requestAnimationFrame(fr)
 }
 ui.ready()
 if(dn)ui.finish(d,true)
 fr(performance.now())
})().catch(e=>{console.error(e);D.getElementById('loading')!.textContent='Enable WebGL 2 and reload.'})
