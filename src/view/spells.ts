import*as T from'three'
import{clamp,ramp,type Point}from'../game/math.ts'
import type{Duel}from'../game/duel.ts'
import{arena,attacks,isRing,knellDelay}from'../game/moves.ts'
import{floorAt,type GateState}from'../game/layout.ts'
import{clearFraction as cf}from'../game/navigation.ts'
import{fx,v3}from'./atmosphere.ts'
type N=number
type V=T.Vector3
type O=T.Object3D
type K={value:N}
type B=boolean
const{abs,cos,floor,max,min,PI,sin}=Math,S=192,S1=193,off=[.25,0,-.27,-.13,-.97],M=36,ST=72
const dirs=Array.from({length:S1},(_,i)=>[cos(i*2*PI/S),sin(i*2*PI/S)]as const),idx:N[]=[]
for(const s of[0,ST])for(let i=s;i<s+ST-2;i+=2)idx.push(i,i+1,i+2,i+2,i+1,i+3)
const dyn=(n:N,s:N)=>new T.Float32BufferAttribute(n*s,s).setUsage(T.DynamicDrawUsage),v0=v3(),v1=v3(),v2=v3(),v3s=v3()
const sw=(sc:O,clk:K,dist:B)=>{
const g=new T.PlaneGeometry(1,1,S,4),ap=g.attributes.position,tr=dyn(ap.count,2),pw={value:0}
g.setAttribute('terrain',tr)
for(let i=0;i<S1;i++)for(let j=0;j<5;j++)ap.setXYZ(j*S1+i,dirs[i][0],off[j],dirs[i][1])
const wv=fx(sc,g,4,{t:clk,p:pw},
'A W terrain;Y W g,f;Y F d,m;@F h=uv.y==.5?1.:0.;f=W(Z.y,h);Q w=O*Q(Z.x,h,Z.z,1.);w.xz+=Z.xz*Z.y;w.y+=terrain.x;m=terrain.y;g=w.xz;Q v=E*w;d=-v.z;G=P*v;',
'U F t,p;Y W g,f;Y F d,m;@F a=S(0.,.42,m)*S(.6,1.8,d),h=f.y;W v=g*2.3+W(h*1.8,h*2.7-t*2.8);F n=fbm(v+noise(v*.83+t)),x=f.x+(n-.5)*.115,q=B(x),e=I(0.,.076+D(x),q);if(a<=0.)discard;F r=S(h*.61+.18,h*.61+.52,n)*(1.-h),w=I(.02,x<0.?.89:.24,q),s=S(.5,.72,n)*I(0.,.095,B(x+.42+n*.24));C=Q(V(1.1,.046,.003)*(w*(.09+r)+s)+V(2.4,.43,.025)*r*I(.1,.35,q)+V(2.8,1.2,.32)*e*I(0.,.21,h),p*a*I(.25,.94,h));',1)
const rc=new Float64Array(S1),pt={x:0,z:0};let st=''
return{wv,show(at:Point,r:N,s:N,h:N,gt?:GateState){
const{x,z}=at,k=gt?''+gt.doors+gt.sluice+gt.veil+gt.lift:'',mv=x!==wv.position.x||z!==wv.position.z,a2=(i:N,d:N)=>(pt.x=x+d*dirs[i][0],pt.z=z+d*dirs[i][1],pt)
if(gt&&(mv||k!==st))for(let i=0;i<S1;i++)rc[i]=20*cf(at,a2(i,20),gt)
if(mv||k!==st||r!==wv.scale.x){
const nv=dist&&!gt,bs=gt?floorAt(at,gt)??0:0,bx=nv?9.91:arena.x+.65,bz=nv?12.19:arena.z+.65,oz=nv?21:0
for(let i=0;i<S1;i++){
let lim=rc[i];const q=lim>=r
if(gt&&((rc[(i+S-1)%S]>=r)!==q||(rc[(i+1)%S]>=r)!==q)){const t=cf(at,a2(i,r),gt);lim=t<1?r*t:max(lim,r)}
for(let j=0;j<5;j++){const rj=r+off[j];a2(i,gt?min(max(0,lim-.001),rj):rj);tr.setXY(j*S1+i,gt?floorAt(pt,gt)??bs:0,gt?lim-rj+.31:min(bx-abs(pt.x),bz-abs(pt.z+oz)))}
}
tr.needsUpdate=!0;st=k
}
pw.value=s;wv.visible=s>0;wv.position.set(x,.024,z);wv.scale.set(r,h,r)
}}
}
export function fireRings(sc:O,clk:K,gt?:GateState){
const rs=[sw(sc,clk,!!gt)],rg=(i:N)=>rs[i]??=sw(sc,clk,!!gt)
return({foes,waves,result,inWorld}:Duel)=>{
const w=inWorld?gt:void 0;let n=0
for(const f of foes){
if(result||!f.health||!f.attack||!isRing(f.attack))continue
const s=attacks[f.attack],t=f.attack==='knell'&&f.phase===2&&f.time>=s.contact?(f.time-s.contact)/knellDelay:f.time/s.contact
if(t<1)rg(n++).show(f,s.reach,t*.68,.18+.29*t,w)
}
if(!result)for(const v of waves)rg(n++).show(v,v.radius,1,1.13,w)
for(let i=n;i<rs.length;i++)rs[i].wv.visible=!1
}
}
export class WeaponTrail{
from=v3();to=v3();velocity=v3();travel=0;pts=Array.from({length:M},()=>({a:v3(),b:v3(),t:-10,h:0}))
pos=dyn(2*ST,3);prof=dyn(2*ST,3);rib:T.Mesh;dr=!1;cool={value:0}
constructor(sc:O,en=!1){
const g=new T.BufferGeometry();g.setIndex(idx);g.setAttribute('position',this.pos);g.setAttribute('profile',this.prof)
this.rib=fx(sc,g,5,{r:{value:en?1:0},c:this.cool},
'A V profile;Y V p;@Q e=M*Q(Z,1.);p=V(profile.xy,profile.z*S(.6,1.8,-e.z));G=P*e;',
'Y V p;U F r,c;@F a=p.x,n=noise(p.xy*W(6.,11.)),y=p.y+(.023+a*.12)*(n-.5),w=min(.14,D(y)*.5),k=I(.012,.064+w,B(y-.16)),s=I(0.,.05+w,B(y-.72+a*.36)),v=I(.04,.49,B(y-.36));V b1=mix(mix(V(2.7,.44,.026),V(1.87,.032,.011),r),V(.55,.68,.82),c),b2=mix(mix(V(4.8,2.57,.92),V(3.85,.56,.085),r),V(1.65,1.85,2.15),c);C=Q(b1*(v*(.13+n*.67)+s*(1.-a)*n)+b2*(k+s*S(.42,.83,n)*.63)*(1.-a),I(.04,1.,a)*p.z*S(0.,.1,y));',1)
}
update(now:N,dr:B,tip:V,ins:V,rd=!1){
const th=this,{pts,pos,prof,from,to,velocity:vel}=th;th.travel=0;vel.set(0,0,0)
if(dr){
const pr=pts[0],dt=now-pr.t,mv=max(pr.a.distanceToSquared(tip),pr.b.distanceToSquared(ins))
if(!th.dr||dt>.11||dt<0||mv>36)th.clear()
if(!th.dr||(dt>0&&mv>4e-6)){
to.lerpVectors(tip,ins,.35);from.lerpVectors(pr.a,pr.b,.35)
if(th.dr){th.travel=from.distanceTo(to);vel.subVectors(to,from).multiplyScalar(1/max(1/240,dt))}else from.copy(to)
const p=pts.pop()!;p.a.copy(tip);p.b.copy(ins);p.t=now;p.h=ramp(2,22,vel.length());pts.unshift(p)
}
}
th.dr=dr;const lf=rd?.088:.152;let c=0
while(c<M&&now-pts[c].t<lf)c++
if(!(th.rib.visible=c>1))return
for(let i=0;i<M;i++){
const s=i*c/35,j=min(c-1,floor(s)),t=s-j,a=pts[max(j-1,0)],b=pts[j],q=pts[min(j+1,c-1)],u=.5*(1-t)**2,w=.5*t**2,v=1-u-w
const ag=clamp((now-(u*a.t+v*b.t+w*q.t))/lf),lt=(.18+u*a.h+v*b.h+w*q.h)*(rd?.46:1),wd=(1-(i/35)**1.5)*(1-ag*ag)
const bm=(r:V,x:V,y:V,z:V)=>r.copy(x).multiplyScalar(u).addScaledVector(y,v).addScaledVector(z,w),sv=(p:N,x:N,y:N,z:N,g:N,l:N)=>{pos.setXYZ(p,x,y,z);prof.setXYZ(p,ag,g,l)}
const o=bm(v0,a.a,b.a,q.a),n=bm(v1,a.b,b.b,q.b).lerp(o,1-wd),i2=2*i,k=ST+i2,e=v2.subVectors(n,o),d=v3s.subVectors(q.a,a.a).cross(e).normalize().multiplyScalar(.041*wd)
sv(i2,o.x,o.y,o.z,0,lt);sv(i2+1,n.x,n.y,n.z,1,lt);e.multiplyScalar(.16).add(o)
sv(k,e.x-d.x,e.y-d.y,e.z-d.z,0,lt*.71);sv(k+1,e.x+d.x,e.y+d.y,e.z+d.z,.36,lt*.71)
}
pos.needsUpdate=prof.needsUpdate=!0
}
clear(){const t=this;t.rib.visible=t.dr=!1;t.travel=0;t.velocity.set(0,0,0);for(const p of t.pts)p.t=-10}
}
export function soulFire(sc:O){
const p={value:0},fl={value:0},c={value:0},w={value:0},sr=v3(),ds=v3()
const arc=fx(sc,new T.PlaneGeometry(1,1,32,1),7,{p,w,a:{value:sr},b:{value:ds}},
'U V a,b;Y W v;@Q s=M*Q(a,1.),e=M*Q(b,1.),p=mix(s,e,uv.x);W x=e.xy*s.z-s.xy*e.z;p.xy+=W(-x.y,x.x)/X(L(x),.001)*Z.y*(.29+.65*sin(uv.x*3.14159));G=P*p;v=uv;',
'U F p,w;Y W v;@F x=v.x,y=v.y*2.-1.,q=B(y),t=p*13.,r=fbm(W(x*11.-t,t*1.3))-.5,l=.34*sin(x*17.-t*2.)+.58*r,d=B(y-l);V c1=mix(V(.07,.87,2.6),V(2.6,.72,.08),w),c2=mix(V(1.3,2.7,3.9),V(4.1,2.65,1.15),w),c3=mix(V(.15,.69,1.42),V(1.55,.46,.08),w);C=Q(c1*I(0.,.86,q)+c2*I(.015,.087+D(d),d)+c3*I(0.,.071+D(y),B(y+l*.81-.21*r)),I(.025,.32,p)*S(0.,.05,x)*I(.78,1.,q));',1)
const sh=fx(sc,new T.PlaneGeometry(4.2,4.2),8,{t:p,c,w},
'U F c;Y W v;Y F h;@v=uv;Q m=M*Q(0.,0.,0.,1.);W o=Z.xy*O[0].x;m.xy+=o;h=c+dot(o,E[1].xy);G=P*m;',
'Y W v;Y F h;U F t,w;@W p=v*2.-1.;F d=L(p);W q=p/X(d,.01);F n=fbm(6.*p-q*t*5.+.38*fbm(p*9.-t*4.)),r=I(.006,.14,B(d+(n-.5)*.55-sqrt(t)*.94));V s1=mix(V(.018,.19,1.07),V(1.05,.18,.02),w),s2=mix(V(.24,1.45,2.85),V(2.95,1.35,.22),w);C=Q(mix(s1,s2,S(.28,.77,n))*(r*r+2.8*pow(fbm(13.*q+t),5.)*I(.2,.93,d)+1.5*pow(X(0.,1.-d),4.)*I(.03,.31,t)),S(0.,.32,h)*I(.72,1.,d)*I(.04,.8,t));',1)
return{source:sr,destination:ds,floor:fl,warm:w,update(ag:N,sc:N){const v=p.value=clamp(ag/.74);c.value=ds.y-fl.value;sh.position.copy(ds);sh.scale.setScalar(sc);sh.visible=v<.8;arc.visible=v<.32}}
}
