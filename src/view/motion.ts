import{Vector3 as V}from'three'
import type{Rig as G}from'../art/rig.ts'
import{clamp as C,lerp as L,ramp as R,smooth as S}from'../game/math.ts'
import{descent,steps,type Flight}from'../game/stairs.ts'
import{strideSample as Q}from'./capture.ts'
type N=number;type B=boolean;type X=[N,N,N];type E={elbowL?:X;elbowR?:X;elbows?:N};type D={yaw:N;vx:N;vz:N};type O=Pose
export interface Pose extends E{height:N;torso:X;head:X;left:X;right:X;grip:X}
const{abs:A,cos:Y,exp,floor:F,hypot:H,min:I,PI:U,sin:Z}=Math,T=2*U,J=[steps,descent],P=['torso','head','left','right','grip']as const,K=new V(),M=new V(),
W=(e:E)=>e.elbowL||e.elbowR?e.elbows??1:0,
mk=(a:O,b:O,t:N,h:N,f:(k:(typeof P)[number])=>X)=>{const o:Partial<O>={...elbowBlend(a,b,t),height:h};for(const k of P)o[k]=f(k);return o as O}
export const mix3=(a:X,b:X,t:N):X=>[L(a[0],b[0],t),L(a[1],b[1],t),L(a[2],b[2],t)],
pose=(h:N,a:N,b:N,c:N,d:N,e:N,f:N,g:N,i:N,j:N,k:N,l:N,m:N,n:N,o:N,p:N):O=>({height:h,torso:[a,b,c],head:[d,e,f],left:[g,i,j],right:[k,l,m],grip:[n,o,p]}),
pulse=(a:N,b:N,c:N,d:N,t:N)=>R(a,b,t)*(1-R(c,d,t)),
damp=(d:N,k:N)=>1-exp(-d*k),
flightAt=(x:N,z:N,a=0,b=0)=>J.find(f=>A(x-f.x)<f.width/2+a&&z>f.z1-b&&z<f.z2+b),
grade=(f:Flight,z:N)=>f.y1+C((z-f.z1)/f.run,0,f.count)*f.rise,
enemyStairDrop=(inset:N)=>.119*R(-.64,.55,inset),
houndSlope=(f:Flight,z:N)=>(grade(f,z+.74)-grade(f,z-.74))/1.48,
zAxis=({rotation:r,scale:s}:{rotation:{y:N};scale:{x:N;z:N}}):[N,N]=>[-Z(r.y)*s.x,Y(r.y)*s.z],
elbowBlend=(a:E,b:E,t:N)=>{const o=W(b)*t,s=W(a)*(1-t)+o;if(s>0){const k=(x?:X,y?:X)=>x&&y?mix3(x,y,o/s):x??y;return{elbowL:k(a.elbowL,b.elbowL),elbowR:k(a.elbowR,b.elbowR),elbows:s}}},
blend=(a:O,b:O,t:N)=>mk(a,b,t,L(a.height,b.height,t),k=>mix3(a[k],b[k],t)),
sequence=(t:N,...k:[N,O][])=>{
for(let i=1;i<k.length;i++){const[s,a]=k[i-1],[e,b]=k[i];if(t<=e){const u=C((t-s)/(e-s));return blend(a,b,e?s?S(u):1-(1-u)**2:u*u)}}
return k.at(-1)![1]
},
curve=(t:N,...k:[N,O][])=>{
let i=1;while(i<k.length-1&&t>k[i][0])i++
const[c,a]=k[i-1],[d,b]=k[i],[e,p]=k[i-2]??[c-1,a],[f,n]=k[i+1]??[d+1,b],s=d-c,u=C((t-c)/s),w=S(u),m=s*u*(1-u),g=(x:N,y:N)=>x*y>0?2*x*y/(x+y):0,
h=(v:N,x:N,y:N,z:N,r=(y-x)/s)=>L(x,y,w)+m*L(g((x-v)/(c-e),r),-g(r,(z-y)/(f-d)),u)
return mk(a,b,w,h(p.height,a.height,b.height,n.height),j=>[0,1,2].map(l=>h(p[j][l],a[j][l],b[j][l],n[j][l]))as X)
},
upperBody=(r:G,p:O,j:B)=>{
const c=r.chest,g=(l:G['left'],v:X,h:X,k:X,m?:X)=>l.pose(v,m?M.set(...m).sub(K.copy(l.upper.position).applyQuaternion(c.quaternion).add(c.position)).normalize().lerp(K.set(...h).normalize(),1-(p.elbows??1)).toArray():h,k)
r.pelvis.position.y=p.height;c.rotation.set(...p.torso,'YXZ');r.head.rotation.set(...p.head,'YXZ')
g(r.left,p.left,j?[-.69,-.35,1]:[-.16,-.63,1],j?[.28,.15,.11]:[0,.43,0],p.elbowL)
g(r.right,p.right,[.49,-.5,1-.36*R(.6,1.04,p.right[1])],p.grip,p.elbowR)
}
export class Gait{
private b?:D;readonly stairFeet:{y:N;z:N}[]=[]
phase=0;amount=0;travel=0;forward=0;right=0;step=0;run=0;sprint=0;sample=Q(0,0)
update(b:D,m:B,d:N,j=!1,r=14){
const g=this,{yaw:y,vx:x,vz:z}=b
if(g.b!==b){g.b=b;g.stairFeet.length=0;g.phase=U;g.amount=g.travel=g.forward=g.right=g.run=g.sprint=0}
const v=m?H(x,z):0,k=damp(d,r),w=(j?3.3+1.38*I(v,3):3.96+1.57*I(v,5.4))*C(v/.72),a=g.amount=L(g.amount,C(v/.88),k),n=g.run=L(g.run,R(1.5,3,v*(j?.71:1)),k)
g.sprint=L(g.sprint,R(3.25,5.3,v),k);g.travel=L(g.travel,w?v/w:0,k)
if(v>.1){const s=Z(y),c=Y(y);g.forward=L(g.forward,(x*s-z*c)/v,k);g.right=L(g.right,(x*c+z*s)/v,k)}
const p=g.phase,q=g.phase+=d*w;if(a>.001)g.sample=Q(q,n)
g.step=F(p/U)!==F(q/U)&&a>.4?Y(q)>0?1:-1:0
}
walk(p:O,j=!1){
const{sample:m,amount:w,run:r,forward:f,right:g}=this,{torso:t,head:h,left:l,right:k}=m,a=(v:X,...d:X)=>{for(let i=3;i--;)v[i]+=d[i]*w}
p.height+=(m.height-.966-.025*r)*w*(j?1.26:1)
a(p.torso,t[0]-.097+.107*r-.083*f,(t[1]-.015+.067*r)*1.19,1.38*t[2]-.01932-.087*g)
a(p.head,(h[0]+.14-.458*r)*.77,h[1]+.091-.121*r,h[2]+.154*(1-r))
a(p.left,0,(l[1]+.098-.291*r)*.48,l[2]+.085+.139*r)
a(p.right,0,.1392+.55*k[1]-.1089*r,k[2]+.072+.089*r)
a(p.grip,0,0,.2624+k[2]*.64)
}
footprint(i:N,h=U/2,v=1){
const g=this,{sample:m,run:r,amount:a,travel:t}=g,p=(g.phase+(1-i)*U)%T,d=2*h,s=C((p-d)/(T-d)),f=i?m.footR:m.footL,e=R(0,.16,s)*R(0,.16,1-s),k=h*t,q=(1-R(0,.72,A(g.right)))*R(.26,1,g.forward)*r*v,u=S(s),n=L(k-I(p,d)*t+2*k*u+q*t*(T-d)*(u-s),-f[2]*t/.389,e*.83*q)
return{stride:n,up:L(Z(U*s),C((m.height+f[1]-.088)/(.172+.257*r))*e,.32+.41*q)*a,pitch:(i?m.pitchR:m.pitchL)*e*a,carry:n+(p-h-(s>.5?T:0))*t,swing:s}
}
foeFoot(i:N,j:B){return this.footprint(i,j?1.21:(1.37-.4*this.run)*(1-.62*A(this.right)*this.amount))}
legs(g:G,h:N,j:B,k=0,l=0,y=0){
const{right:r,amount:a,forward:f}=this
for(let i=0;i<2;i++){const s=i*2-1,{stride:n,up:u,pitch:p}=this.foeFoot(i,j);g.legs[i].pose(mix3([s*(j?.339:.185+.055*A(r)*a)+n*r,(j?.151:.106)-h+u*(j?.201:.173)+y,s*(j?.184:.153)*(1-a)-n*f+l*s],[s*.21,-.38,.048+s*.125],k),[s*(j?.37:.23),0,-1],[C(p*.67,-.42*u,.31*u)-.7*k,-s*(.28-a*.21),0])}
}
}
