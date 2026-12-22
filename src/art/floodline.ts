import{Box3,CatmullRomCurve3,IcosahedronGeometry,Mesh,PlaneGeometry,ShaderMaterial,Vector3 as V,type Group as G,type Material as A}from'three'
import{ramp,randomSource,type Point}from'../game/math.ts'
import{descent,steps}from'../game/stairs.ts'
import{block as K,paving as J,rail as L,stairs as T}from'./construction.ts'
import{pumper}from'./engine.ts'
import{pumpHouse}from'./pumpHouse.ts'
import{batch as H,box as B,cylinder as c,ditherPatch,grid,group as N,link,mesh,sweep,tau}from'./model.ts'
import{solid,type Materials as M}from'./materials.ts'
import type{storm}from'../view/storm.ts'
import type{WetFloor}from'../view/wetFloor.ts'
type Sky=ReturnType<typeof storm>
const{sin,cos,max,min,tan}=Math,v=(x=0,y=0,z=0)=>new V(x,y,z),P=['all','skipFirst','interior']as const
export function fireHose(r:G,m:M){
 const{count:n,run:R,z1,z2,y1,y2,tread:Q}=descent,f=.032,X=25.89,Y=y1+.098,q:V[]=[]
 for(const[y,z,...a]of[[0,28,-3.683,-2.119,-3.677,-2.44,-3.661,-2.75,-3.622,-2.886,-3.541,-2.947],
  [y2+f,0,-3.43,28,-2.94,28,-2.44,27.91,0,26.16,1.4,21.3,4.87,18.7,12,18.1,19,16.2,23.5,15.9,26.4,14.5,26.94,13.4,27,z2],
  [],[y1+f,0,27,-3.32,26.9,-4.07,25.77,-10.1,X,-13.1]])
  if(a.length)for(let i=0;i<a.length;i+=2)q.push(v(a[i],z?a[i+1]:y,z||a[i+1]))
  else for(let i=n;i--;)q.push(v(27+.14*sin(tau*i/n),Q(i)+f,z1+i*R))
 q.push(v(X,Y,-13.48))
 const C=new CatmullRomCurve3(q),U=v(0,1,0),e=v(),b=v()
 link(r,m.bronze,[X,Y,-13.43],[X,Y,-13.73],.098);link(r,m.iron,[X,Y,-13.73],[X,Y,-13.74],.07)
 return mesh(r,grid(8,(q.length-1)*3,(u,t,p)=>{
  C.getPoint(t,p);const d=C.getTangent(t),z=p.z,k=z>=z2?y2:y1
  e.crossVectors(d,U).normalize();b.crossVectors(d,e);u*=tau;if(z>=z2||z<=z1)p.y=max(k+f,p.y)
  p.addScaledVector(e,.094*cos(u)).addScaledVector(b,(z>27||z<-13?min(.082,p.y-k):f)*sin(u))
 },!0),solid(0xd1a12e,.61,0))
}
export function engineView(r:G,m:M,h:A,k?:Sky){
 const t=N(r),b=new Box3(),uC={value:1},a=v(),l=v(),q=v(),u='varying float vR;',
  F=(s:A,o=0)=>ditherPatch(s,{uC},u+'uniform float uC;',`vR=${o?'mix(uC,1.,smoothstep(-3.6,-2.3,position.x))':'uC'};`,u,'vR<1.&&vR<=dither',o?'-h':'-p')
 t.userData.zone='street';t.userData.staticZone='engine'
 pumper(t,{...m,brass:m.brass.clone()},k);F(h,1)
 t.traverse(p=>p instanceof Mesh&&(!p.material.transparent&&b.expandByObject(p),F(p.material)))
 return(p:Point,y:number,e:V)=>{
  let d=1;a.set(p.x,y+1.4,p.z);l.set(e.x,y+e.y,e.z)
  if(b.distanceToPoint(a)<8)for(let i=1;i<=24&&d>0;i++)d=min(d,ramp(.065,.19+.98*i/24,b.distanceToPoint(q.lerpVectors(a,l,i/24))))
  return t.visible=(uC.value=d)>0,d
 }
}
const octF=new IcosahedronGeometry(1,0)
export function floodline(r:G,w:G,m:M,F:WetFloor,k:Sky,e:G){
 const g=N(r),h=N(w),D=new PlaneGeometry(3.55,3.55).rotateX(-tau/4),{iron:I,bronze:O,wood:W,cut:C}=m,S=steps,
  X=10.64,E=30.49,Z=12.34,a=40.5,b=24.5,q=fireHose(g,m),o='varying vec2 o;void main(){',
  u=new ShaderMaterial({transparent:!0,depthWrite:!1,vertexShader:o+'o=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:o+'gl_FragColor=vec4(.014,.023,.025,.84*(1.-smoothstep(.08,.5,length(o))));}'})
 g.userData.zone=g.userData.staticZone='floodline';h.userData.zone='street'
 pumpHouse(g,m);T(g,m,S);T(g,m,descent);J(w,F.slate,0,-3,27.5,22,27).userData.zone='street';J(w,F.stone,20.8,-3,18.86,19.6,11.72).userData.zone='street';J(w,F.stone,0,0,2,10.8,4)
 ;[[-8,13.59,5.84],[8,13.59,5.84],[16.51,12.59,11.18],[29.25,12.59,2.7]].map(([x,z,n])=>K(g,C,[x,-3.21,z],[n,.42,.82]))
 ;[[-X,13.23,-X,a],[X,b,X,a],[-X,a,X,a,2],[X,b,E,b,2],[E,b,E,Z],[21.62,Z,11,Z,1],[28.38,Z,E,Z,2]].map(([x,z,U,d,p=0])=>L(e,m,[x,-3,z],[U,-3,d],!0,P[p]))
 ;[-1,1].map(s=>{
  K(g,m.stone,[s*8,-1.55,6.63],[5.84,3.09,13.2]);L(e,m,[s*4.94,0,3.86],[s*10.42,0,3.86],!0,P[1])
  const f=25+s*3.38,Q=randomSource(13+s);let l:V[]=[]
  B(g,I,[f,-2.11,12.16],[.21,1.78,.57]);[-2.64,-1.63,-1.29].map(y=>B(g,O,[f,y,12.16],[.27,.09,.62]))
  for(let i=1;i<S.count-1;i++)[-.112,0,.112].map(d=>{const z=S.z1+S.run*(i+.5)+d,y=S.tread(i),x=s*(4.6+Q()*.13),n=.085+Q()*.2;c(g,m.tape,[x,y+n/2,z],.04,.033,n,7);const flm=mesh(g,octF,m.candle,[x,y+n+.044,z]);flm.scale.set(.014,.046,.014);flm.castShadow=!1})
  for(let i=0;i<6;i++){
   const z=s<0&&i>4?5:42-i*8,p=N(e,s<0?-11.8:i<3?12.41:31.8,-3.6,z,[0,0,-s*(.085+i*.03)]),{position:U,rotation:R}=p,x=U.x-tan(R.z)*.72
   c(p,W,[0,5,0],.21,.13,10,9);c(p,I,[0,.84,0],.286,.237,.36,10);c(e,C,[x,-3.39,z],.64,.43,1,10);c(e,I,[x,-2.92,z],.49,.48,.084,10);c(e,O,[x,-3.1,z],.506,.496,.046,10)
   mesh(h,D,u,[x,-3.163,z]);[8.56,9.54].map(y=>B(p,W,[0,y,0],[3.75,.15,.16]));s>0&&i===3&&(l=[])
   ;[-1.45,.74,1.39].map((n,j)=>{c(p,I,[n,9.7,0],.077,.048,.22,6);const d=v(n,9.72,0).applyEuler(R).add(U),t=l[j];t&&sweep(g,m.black,[t.x,t.y,t.z,.023,(t.x+d.x)/2,(t.y+d.y)/2-1.5+n*.38,(t.z+d.z)/2,.024,d.x,d.y,d.z,.023],5,10);l[j]=d})
  }
 })
 return H(h),H(g),engineView(r,m,q.material,k)
}
