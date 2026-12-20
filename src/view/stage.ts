import*as T from'three'
import{makeChapel}from'../art/chapel.ts'
import{makeDistrict}from'../art/district.ts'
import{investigator}from'../art/investigator.ts'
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
import{Sightline}from'./sightline.ts'
import{WetFloor}from'./wetFloor.ts'
type N=number
const{abs,floor,max,min,sqrt}=Math,A=Object.assign,S=T.Scene,C=T.Color,D=T.DirectionalLight
export async function createStage(canvas:HTMLCanvasElement,p?:Parish){
const r=new T.WebGLRenderer({canvas,powerPreference:'high-performance',alpha:!1}),rt=r.setRenderTarget.bind(r)
r.shadowMap.enabled=!0;r.shadowMap.type=T.PCFShadowMap
const hdr=r.extensions.has('EXT_color_buffer_float'),s=new S(),cam=new T.PerspectiveCamera(46,1,.065,180),ch=new ChaseCamera()
s.background=new C(0x21384d);s.fog=new T.FogExp2(0x2d4050,.018);ch.district=!!p
const tgt=v3(),pack:T.Vector3[]=[],sl=new Sightline(),clk={value:0},mn=new D(0xc7e5ff,1.45),fl=new D(0xb8d6ff,.7),sh=mn.shadow
mn.position.set(-1.9,8.5,-26);mn.castShadow=!0;fl.position.set(4,6,5)
A(sh.camera,{left:-15.5,bottom:-15.5,right:15.5,top:15.5,near:.1,far:54});A(sh,{normalBias:.022,bias:-25e-5,radius:2.2})
s.add(mn,fl,new T.HemisphereLight(0xbbdcff,0x735749,hdr?.62:.98))
if(hdr){
const rm=new S(),ms=[glow(0xc7e5ff,4.2),glow(0x85beff,2.68),glow(0xff954f,2.25)];rm.background=new C(0x152033)
for(const[m,x,y,z,w,h,d]of[[0,0,2.8,-8,4.5,6.7,.2],[2,3.7,.66,3.5,.95,1.9,.3],[1,2,3.4,8,1.23,4.9,.1],...[-5,0,5].map(z=>[1,6,2,z,.12,4.3,1.36])])for(const k of x?[-1,1]:[1])box(rm,ms[m],[k*x,y,z],[w,h,d])
const g=new T.PMREMGenerator(r),pb=g.fromScene(rm,.054,.1,30,{size:128})
g.dispose();rm.children.forEach(n=>n instanceof T.Mesh&&n.geometry.dispose());ms.forEach(m=>m.dispose())
s.environment=pb.texture;s.environmentIntensity=.63
}
const map=await loadMaps(),m=materials(map),wf=new WetFloor(s,map,hdr,!p),fm=new Film(hdr,!!p),gr=wf.ground
const cp=p?void 0:makeChapel(s,m,clk),ds=p?makeDistrict(s,m,clk,wf,p,mn):void 0,hero=investigator(s,m,clk),upE=createEnemies(s,gr,m,clk,p)
const hm=new HeroMotion(),air=atmosphere(gr,clk,p),shH=contactShadows(gr,hero,1,!1,p),fx=makeEffects(s,ch,clk,cp?.sources??[],air.ripples,hero,p)
const resize=()=>{
const W=max(1,innerWidth),H=max(1,innerHeight),{low,reduced}=preferences,sz=low?1024:2048
if(sh.mapSize.x!==sz){sh.map?.dispose();sh.map=null;sh.mapSize.set(sz,sz)}
const sc=min(devicePixelRatio,low?1:1.65,sqrt((low?86e4:34e5)/(W*H))),w=max(1,floor(W*sc)),h=max(1,floor(H*sc))
cam.aspect=W/H;cam.updateProjectionMatrix();r.setSize(w,h,!1);fm.resize(w,h,low);wf.resize(w,h,!low);air.quality(!low);ch.reducedMotion=reduced
}
rt(fm.input);await r.compileAsync(s,cam);rt(null);resize();window.addEventListener('resize',resize)
return{resize,draw(d:Duel,t:N,dt:N,et:N){
clk.value=t;ch.update(cam,d,dt,t,et,p?.opening);if(p)sl.adjust(cam,d.hero,p.height,p.gates,dt,d.locked?d.kind:void 0);hm.update(hero,d,t,dt,et,p)
const{active,actors,steps}=upE(d,t,dt,et),st=t%19.4,gs=hm.gait.step,lt=ch.reducedMotion?0:max(0,1-abs(st-9.05)*12,.62-abs(st-9.28)*6)
mn.intensity=1.45+2.4*lt;cp?.update(t,lt,cam.position,d.hero);ds?.update(cam,lt)
fx.footfall(hero,gs);actors.forEach((a,i)=>a&&steps[i]&&fx.footfall(a.model,steps[i]))
const{hurt,flash}=fx.draw(d,dt,et,actors)
shH();air.update(dt);wf.render(r,s,cam,t);rt(fm.input);r.render(s,cam);fm.finish(r,cam,mn,p?.height??0,t,hurt,flash,lt)
active?active.target.getWorldPosition(tgt).project(cam):tgt.set(0,0,2);pack.length=actors.length
actors.forEach((a,i)=>{const mk=pack[i]??=v3();if(!a)return mk.set(0,0,2);const k=d.foes[i].kind;a.target.getWorldPosition(mk);mk.y+=k==='hound'?1.39:k==='fiend'?1.46:k==='bell'?2.34:1.05;mk.project(cam)})
return{hero:gs,fiend:steps,target:tgt,pack}
},unlock(d:Duel){d.viewYaw=-cam.rotation.y;d.viewPitch=-cam.rotation.x;d.locked=!1}}
}
