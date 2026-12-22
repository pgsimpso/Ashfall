import*as T from'three'
import{floorAt,type GateState}from'../game/layout.ts'
import{randomSource}from'../game/math.ts'
import{fx,iba,instancedQuad,v3}from'./atmosphere.ts'
type N=number
type V=T.Vector3
const{abs,cos,max,min,PI,round,sin,sqrt}=Math,C=2200,R=randomSource(942),ms=(v:V,k:N)=>v.multiplyScalar(k)
const deb={glass:[0xa8f5ff,0x3ba5eb,0xff9d38],iron:[0xffde9a,0xafd0e5,0xff6820],fire:[0xffb339,0xff6220,0xff3709],hurt:[0xff551a,0xc9250c,0xf5230b],stone:[0xffcd6f,0xbe8756,0xfa4e11]}
export class Particles{
q=Array.from({length:C},()=>({p:v3(),velocity:v3(),c:new T.Color(),g:0,floor:0,d:0,a:0,l:0,s:0,t:0,k:0}))
o=iba(C,3,1);speed=iba(C,3,1);c=iba(C,3,1);p=iba(C,2,1);g=instancedQuad(0,{o:this.o,speed:this.speed,c:this.c,p:this.p});i=0;alive=0
constructor(sc:T.Object3D){
fx(sc,this.g,8,{},
'A V o,speed,c;A W p;Y W v;Y V l;Y F s,f;@Q e=M*Q(o,1.);W u=(E*Q(speed,0.)).xy;F t=L(u),w=X(p.x,-e.z*.0022);W d=t>1e-4?u/t:W(0.,1.);f=p.y;s=t/X(1e-4,w+t);e.xy+=W(-d.y,d.x)*(uv.x-.5)*w+d*((uv.y-.5)*w+(uv.y-1.)*t);G=P*e;l=c*S(.25,1.45,-e.z);v=uv;',
'Y W v;Y V l;Y F s,f;@W d=v*2.-1.;if(f>0.){F m=d.x+.27*d.y,h=m<0.?f:1.-f;C=Q(l*(.15+h*h),I(.59,.92,B(m)+B(d.y)));return;}d.y=X(d.y-s,0.)/X(.08,1.-s)+min(d.y-s,0.)/(1.+s);d.x*=1.-.94*min(0.,d.y)*s;F a=X(1.-dot(d,d),0.),k=a*a;C=Q(l+.12*s*k*X(X(l.r,l.g),l.b),k);',0,1)
}
emit(pos:V,col:N,lum:N,sz:N,lf:N,g:N,tr:N,d=.6,fl=0){
const t=this,p=t.alive<C?t.q[t.alive++]:t.q[(t.i=(t.i+1)%C)];p.p.copy(pos);p.c.setHex(col).multiplyScalar(lum)
p.s=sz;p.k=p.a=0;p.l=lf;p.g=g;p.floor=fl;p.t=tr;p.d=d;return p
}
impact(at:V,dir:V,fl:N,mat:keyof typeof deb,hv:boolean,rd:boolean){
const[sk,ch,em]=deb[mat],low=at.y-fl<.32,st=(hv?1.25:1)*(rd?.7:1),n=round((hv?98:68)*(rd?.45:1)),E=(c:N,l:N,s:N,t:N,g:N,r:N,d:N)=>this.emit(at,c,l,s,t,g,r,d,fl)
for(let i=0;i<n;i++){
const sl=i<n*.45,fa=!sl&&i<n*.75,p=sl?E(sk,3+6*R(),.017+.027*R(),.14+R()*.28,9,.027+.035*R(),3.8):fa?E(ch,2+4*R(),.045+.071*R(),.37+R()*.48,15,.018,1.86):E(em,3+4*R(),.016+.019*R(),.48+R()*.65,.55,.023,3.2)
if(fa)p.k=1
const v=p.velocity,sp=sl?.38+R()*.92:1.6
ms(v.set(R()-.5,R()-.41,R()-.5),sp).addScaledVector(dir,sl?(i%5?1:-.52):.25).normalize()
if(low)v.y=abs(v.y)*.65+.12
ms(v,(sl?8+10*R():fa?2.1+5.2*R():1+4.4*R())*st)
if(!sl)v.y+=fa?1.92:1.15
}
for(let i=0;i<(low?10:5);i++){const p=E(mat==='glass'?0x9dcde1:0xcf9975,.14*st,.42+R()*.54,.21+R()*.23,.13,0,4);p.k=2;p.velocity.set((R()-.5)*6,R()*2,(R()-.5)*6).addScaledVector(dir,1.65)}
}
burst(at:V,n:N,col:N,vel:N,g:N,sz:N,dur:N,fl=0){
for(let i=0;i<n;i++){
const p=this.emit(at,col,1.5+R()*6,sz*(.38+.83*R()),dur*(.24+R()*.81),g,.017+R()*.029,1.59,fl)
const a=R()*2*PI,y=at.y-fl<.3?.15+R()*.85:R()*1.61-.56,r=sqrt(max(0,1-y*y))
ms(p.velocity.set(r*sin(a),y,r*cos(a)),vel*(.35+.8*R()))
}
}
cinder(at:V,bl=!1){
const p=this.emit(at,bl?0x57c5ff:R()<.54?0xffb64d:0xff5c0b,2+R()*6,R()*.017+.004,.25+R()*1.11,-.46,.026)
p.p.x+=R()*.19-.095;p.p.y+=R()*.25;p.velocity.set(R()*1.36-.48,.28+R()*1.61,R()*.92-.46)
}
update(dt:N,gt?:GateState){
const{o,c,speed,p:sp,g,q:list}=this,oa=o.array as Float32Array,ca=c.array as Float32Array,sa=speed.array as Float32Array,pa=sp.array as Float32Array
let n=0,k=0
while(k<this.alive){
const q=list[k]
if(q.a>=q.l){list[k]=list[--this.alive];list[this.alive]=q;continue}
const v=q.velocity,p=q.p;q.a+=dt;v.y-=dt*q.g;p.addScaledVector(v,dt)
if(gt&&q.g>0){const fl=floorAt(p,gt);if(fl==null||abs(fl-q.floor)>.4){q.l=0;list[k]=list[--this.alive];list[this.alive]=q;continue}q.floor=fl}
if(p.y<q.floor+.015&&v.y<0){p.y=q.floor+.015;v.y*=-.36;ms(v,.8)}
ms(v,max(0,1-dt*q.d))
const f=max(0,1-q.a/q.l),lm=f*(.83+.17*cos(q.a*35)),tr=min(q.a,q.t),n3=n*3,n2=n*2
oa[n3]=p.x;oa[n3+1]=p.y;oa[n3+2]=p.z;ca[n3]=q.c.r*lm;ca[n3+1]=q.c.g*lm;ca[n3+2]=q.c.b*lm;sa[n3]=v.x*tr;sa[n3+1]=v.y*tr;sa[n3+2]=v.z*tr
pa[n2]=q.s*(q.k===2?1.5-f:.33+.67*f);pa[n2+1]=q.k===1?.51+.49*cos((q.a+q.s)*47):0
n++;k++
}
g.instanceCount=n
if(n>0){for(const d of[o,c,speed,sp]){d.clearUpdateRanges();d.addUpdateRange(0,n*d.itemSize);d.needsUpdate=!0}}
}
clear(){for(let i=0;i<this.alive;i++)this.q[i].l=0;this.alive=0;this.g.instanceCount=0}
}
