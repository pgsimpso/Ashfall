import{Color as C,FogExp2,Mesh,Vector2,type DirectionalLight,type PerspectiveCamera,type Scene}from'three'
import{evidence,lanterns}from'../game/layout.ts'
import{lerp,ramp}from'../game/math.ts'
import type{Parish}from'../game/parish.ts'
import{storm}from'../view/storm.ts'
import{flame,halo as H}from'../view/flame.ts'
import type{WetFloor}from'../view/wetFloor.ts'
import{basilica}from'./basilica.ts'
import{cistern}from'./cistern.ts'
import{paving}from'./construction.ts'
import{brazier}from'./fixtures.ts'
import{floodline}from'./floodline.ts'
import{parishRetroProps}from'./retroProps.ts'
import{floodwater,waterworks}from'./waterworks.ts'
import type{Materials}from'./materials.ts'
import{batch,batched as B,box,cylinder as c,ditherPatch,group as N,ptLight,type Clock}from'./model.ts'
export function makeDistrict(S:Scene,m:Materials,k:Clock,F:WetFloor,p:Parish,M:DirectionalLight){
 const t=N(S),g=N(F.ground),K=storm(S,m,k),e=N(t),f=new Vector2(),
  G=S.fog=new FogExp2(0x8e8372,.025),R=new C(0x8d8272),Z=new C(0x365056),s=M.shadow.camera,
  E=floodline(t,g,m,F,K,e),A=basilica(t,g,m,F,k,p,e),v='varying vec2 vB;'
 S.background=new C(0x464c52);M.color.set(0xeecfa0);S.add(M.target);s.far=106;s.left=s.bottom=-19;s.top=s.right=19;s.updateProjectionMatrix()
 batch(e).children.map(o=>o instanceof Mesh&&ditherPatch(o.material=o.material.clone(),{uF:{value:f}},'uniform vec2 uF;'+v,
  'vec2 k=cameraPosition.xz-uF,q=(modelMatrix*vec4(position,1.)).xz-uF;vB=vec2(dot(q,k),q.y*k.x-q.x*k.y)/max(.01,length(k));',
  v+'\n#define S smoothstep','S(.06,.48,vB.x)*(1.-S(1.14,2.07,abs(vB.y)))*(.83+.17*S(.86,2.65,vB.x))>dither','-b'))
 const P=cistern(t,g,m,F,k,p),W=waterworks(g,m,k),RP=parishRetroProps(t,m,k),Q=evidence.map(({x,y,z},i)=>{
  const q=B(t,r=>{[-1,1].map(d=>{const w=N(r,0,.183,d*.067,[-.35*d,0,0]);box(w,m.stripe,[0,0,0],[.41,.39,.014]);for(let n=i+1;n--;)c(w,m.black,[(n-i*.5)*.104,0,d*.008],.038,.038,.005,14,1.5708)});for(let j=6;j--;)c(r,m.hot,[.28-j*.075,.035,.35],.099,.015,.084,3,j*.65)},x,y,z)
  return H(q,[0,.68,0],0xffecba,.51,1.75),[q,H(q,[0,.66,0],0xffcb6b,1.45,1.22)]as const
 })
 floodwater(g,m,K);paving(g,F.slate,26,-14.13,-24,128,119)
 lanterns.map(({x,y,z})=>{ptLight(t,[x,y+1.24,z],0x40cbff,12,6,1.77);const l=B(t,r=>brazier(r,m,!0),x,y,z,void 0,.83);flame(l,[0,1.41,0],1.1,1.54,k,x,!0);H(l,[0,1.61,0],0x36cbff,3.1,.98)})
 return{update(V:PerspectiveCamera,L:number){
  const{hero:h,height:y}=p,{x,z}=h,u=ramp(-4.4,-8.94,y)
  f.set(x,z);E(h,y,V.position);W.visible=y<-3;t.position.y=g.position.y=-y
  K.altitude.value=y;K.lightning.value=L;M.position.set(x-22,39,z-16);M.target.position.set(x,0,z)
  M.intensity=lerp(2.14,.85,u)+L;G.density=lerp(.0064,.015,u);G.color.copy(R).lerp(Z,u)
  Q.map(([q,o],i)=>{q.visible=!(p.file.clues>>i&1)||(p.inspecting===i&&p.gesture>.48);o.material.opacity=.83+.32*Math.sin(k.value*3.2)});A(V.position);P();RP(k.value)
 }}
}
