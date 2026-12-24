import*as T from'three'
import{makeChapel}from'../art/chapel.ts'
import{makeDistrict}from'../art/district.ts'
import{investigator}from'../art/investigator.ts'
import type{EquipmentLoadout}from'../art/equipment.ts'
import{glow,loadMaps,materials}from'../art/materials.ts'
import{box}from'../art/model.ts'
import type{Duel}from'../game/duel.ts'
import type{Parish}from'../game/parish.ts'
import{preferences}from'../ui/preferences.ts'
import{atmosphere,contactShadows,v3}from'./atmosphere.ts'
import{ChaseCamera}from'./camera.ts'
import{makeEffects}from'./effects.ts'
import{createEnemies}from'./enemies.ts'
import{Film}from'./film.ts'
import{HeroMotion}from'./heroMotion.ts'
import{optimizeScene}from'./optimize.ts'
import{Sightline}from'./sightline.ts'
import{WetFloor}from'./wetFloor.ts'
type N=number
const{abs,floor,max,min,sqrt}=Math,A=Object.assign,S=T.Scene,C=T.Color,D=T.DirectionalLight
const retroTargetHeight={ '480p':480, '540p':540, '720p':720, native:0 } as const
export async function createStage(canvas:HTMLCanvasElement,p?:Parish,initialLoadout?:EquipmentLoadout,onPerfGuard?:()=>void){
const r=new T.WebGLRenderer({canvas,powerPreference:'high-performance',alpha:!1,depth:!1,stencil:!1}),rt=r.setRenderTarget.bind(r)
r.shadowMap.enabled=!0;r.shadowMap.type=T.PCFShadowMap
const hdr=r.extensions.has('EXT_color_buffer_float'),s=new S(),cam=new T.PerspectiveCamera(46,1,.065,180),ch=new ChaseCamera()
cam.layers.enable(1)
// Somber Demon's Souls / Dark Souls 1 palette-locked cold slate & ash-indigo atmosphere
s.background=new C(0x16222c);s.fog=new T.FogExp2(0x1e2b34,.021);ch.district=!!p
const tgt=v3(),pack:T.Vector3[]=[],sl=new Sightline(),clk={value:0},mn=new D(0xb6cde0,1.32),fl=new D(0x98b4cc,.52),hemi=new T.HemisphereLight(0x9cb4c7,0x584438,hdr?.56:.86),sh=mn.shadow
mn.position.set(-1.9,8.5,-26);mn.castShadow=!0;fl.position.set(4,6,5)
A(sh.camera,{left:-15.5,bottom:-15.5,right:15.5,top:15.5,near:.1,far:54});A(sh,{normalBias:.024,bias:-25e-5,radius:1.6})
s.add(mn,fl,hemi)
if(hdr){
const rm=new S(),ms=[glow(0xb4cce0,3.2),glow(0x7ca2c4,2.1),glow(0xe08542,1.95)];rm.background=new C(0x111720)
for(const[m,x,y,z,w,h,d]of[[0,0,2.8,-8,4.5,6.7,.2],[2,3.7,.66,3.5,.95,1.9,.3],[1,2,3.4,8,1.23,4.9,.1],...[-5,0,5].map(z=>[1,6,2,z,.12,4.3,1.36])])for(const k of x?[-1,1]:[1])box(rm,ms[m],[k*x,y,z],[w,h,d])
const g=new T.PMREMGenerator(r),pb=g.fromScene(rm,.054,.1,30,{size:64})
g.dispose();rm.children.forEach(n=>n instanceof T.Mesh&&n.geometry.dispose());ms.forEach(m=>m.dispose())
s.environment=pb.texture;s.environmentIntensity=.28
}
const map=await loadMaps(),m=materials(map),wf=new WetFloor(s,map,hdr,!p),fm=new Film(hdr,!!p),gr=wf.ground
const cp=p?void 0:makeChapel(s,m,clk),ds=p?makeDistrict(s,m,clk,wf,p,mn):void 0,hero=investigator(s,m,clk),upE=createEnemies(s,gr,m,clk,p)
const candleLights:Array<{light:T.PointLight;baseColor:T.Color;warmColor:T.Color;lastBase:N}>=[]
s.traverse(o=>{
 if(o instanceof T.PointLight&&o.color.r>.85&&o.color.b<.55){
  candleLights.push({light:o,baseColor:o.color.clone(),warmColor:o.color.clone().lerp(new C(0xff9e3c),.38),lastBase:o.intensity})
 }
})
let candleApplied=false
const hm=new HeroMotion(),air=atmosphere(gr,clk,p),shH=contactShadows(gr,hero,1,!1,p),fx=makeEffects(s,ch,clk,cp?.sources??[],air.ripples,hero,p)
const opt=optimizeScene(s,clk,!!p)
hero.setOptimizer(opt.prepareGroup)
if(initialLoadout)hero.equip(initialLoadout)
let perfGuard=false,slowFrames=0,warmupFrames=0
const resize=()=>{
const W=max(1,innerWidth),H=max(1,innerHeight),{low,reduced,dither,retroScale,solsticeVigil}=preferences,effLow=low||perfGuard,sz=effLow?1024:2048
if(sh.mapSize.x!==sz){sh.map?.dispose();sh.map=null;sh.mapSize.set(sz,sz)}
const targetH=retroTargetHeight[retroScale],dprCap=effLow?1:1.5
let w:N,h:N
if(targetH>0){
 const clampedH=min(H*min(devicePixelRatio,dprCap),targetH)
 h=max(240,floor(clampedH))
 w=max(320,floor(h*(W/H)))
}else{
 const sc=min(devicePixelRatio,dprCap,sqrt((effLow?86e4:26e5)/(W*H)))
 w=max(1,floor(W*sc));h=max(1,floor(H*sc))
}
const pixelated=targetH>0,wfScale=effLow||retroScale!=='native'?.35:.42
canvas.classList.toggle('retro-px',pixelated)
cam.aspect=W/H;cam.updateProjectionMatrix();r.setSize(w,h,!1);fm.setRetro(dither,pixelated,retroScale==='480p'?28:36);fm.resize(w,h,effLow);wf.resize(w,h,!effLow,wfScale);air.quality(!effLow);air.solstice(solsticeVigil);hemi.color.setHex(solsticeVigil?0xb6a492:0x9cb4c7);hemi.groundColor.setHex(solsticeVigil?0x76543c:0x584438);fl.color.setHex(solsticeVigil?0xb8a38d:0x98b4cc);ch.reducedMotion=reduced
}
rt(fm.input);await opt.compileAsync(r,cam);rt(null);resize();window.addEventListener('resize',resize)
return{resize,equip(loadout:EquipmentLoadout){slowFrames=0;hero.equip(loadout)},draw(d:Duel,t:N,dt:N,et:N,activeRun=true){
if(!preferences.low&&!perfGuard&&activeRun&&dt>0&&dt<.065){
 if(warmupFrames<90)warmupFrames++
 else if(dt>.042){if(++slowFrames>=45){perfGuard=!0;resize();onPerfGuard?.()}}
 else if(slowFrames>0)slowFrames=max(0,slowFrames-2)
}
clk.value=t;ch.update(cam,d,dt,t,et,p?.opening);if(p)sl.adjust(cam,d.hero,p.height,p.gates,dt,d.locked?d.kind:void 0);hm.update(hero,d,t,dt,et,p)
const{active,actors,steps}=upE(d,t,dt,et),st=t%19.4,gs=hm.gait.step,lt=ch.reducedMotion?0:max(0,1-abs(st-9.05)*12,.62-abs(st-9.28)*6)
if(candleApplied){for(const c of candleLights){c.light.intensity=c.lastBase;c.light.color.copy(c.baseColor)};candleApplied=false}
mn.intensity=1.32+2.1*lt;cp?.update(t,lt,cam.position,d.hero);ds?.update(cam,lt)
if(preferences.solsticeVigil){for(const c of candleLights){c.lastBase=c.light.intensity;c.light.intensity=c.lastBase*1.32;c.light.color.copy(c.warmColor)};candleApplied=true}
fx.footfall(hero,gs);actors.forEach((a,i)=>a&&steps[i]&&fx.footfall(a.model,steps[i]))
const{hurt,flash}=fx.draw(d,dt,et,actors)
shH();air.update(dt);opt.update(cam,d.hero);wf.render(r,s,cam,t);rt(fm.input);r.render(s,cam);fm.finish(r,cam,mn,p?.height??0,t,hurt,flash,lt)
active?active.target.getWorldPosition(tgt).project(cam):tgt.set(0,0,2);pack.length=actors.length
actors.forEach((a,i)=>{const mk=pack[i]??=v3();if(!a)return mk.set(0,0,2);const k=d.foes[i].kind;a.target.getWorldPosition(mk);mk.y+=k==='hound'?1.39:k==='fiend'?1.46:k==='bell'?2.34:1.05;mk.project(cam)})
return{hero:gs,fiend:steps,target:tgt,pack}
},unlock(d:Duel){d.viewYaw=-cam.rotation.y;d.viewPitch=-cam.rotation.x;d.locked=!1}}
}
