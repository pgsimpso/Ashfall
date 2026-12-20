// Bake 120 Hz CMU BVH takes. See CREDITS.md.
import fs from'node:fs'
import{BVHLoader as B}from'three/examples/jsm/loaders/BVHLoader.js'
import{Euler as E,Matrix4 as T,Quaternion as Q,Vector3 as V}from'three'
const{PI:P,abs:A,asin,atan2:Y,hypot:H,round:R}=Math,S=process.argv[2]??'output/mocap/sources',
L=x=>x.clone(),K=(c,m)=>{if(c)throw Error(m)},D=(a,b)=>L(a).sub(b).normalize(),G=(v,q)=>v.applyQuaternion(q),
X=(x,r)=>new Q().setFromAxisAngle(new V(x,1-x,0),r),U=(a,p)=>a+2*P*R((p-a)/(2*P)),
N='Arm,ForeArm,Hand,UpLeg,Leg,Foot,ToeBase'.split(','),
M=(j,k,d)=>(d?D:(a,b)=>L(a).lerp(b,.5))(j['Right'+N[k]],j['Left'+N[k]]),
C=c=>String.fromCharCode(c+(c>58?34:c>1?33:32)),F=(x,o=0)=>C(o+(x/93|0))+C(x%93)
fs.writeFileSync('src/view/captureData.json',`{\n${[
['run','09_01',38,126,14],['walk','07_01',130,260,20],['sword','02_08',140,456,0,1.05],
['chop','79_01',40,200],['jab','14_01',1360,1450,0,.16],['roll','127_23',20,248]].map(([n,d,s,e,p=0,y=0])=>{
let{clip:c,skeleton:k}=new B().parse(fs.readFileSync(`${S}/${d}.bvh`,'utf8')),u=c.tracks[0].times,m={},l=n=='roll',a
K(u.length<e+p||A(u[1]-1/120)>1e-5,d)
k.bones.map(x=>m[x.name]=x)
let o=c.tracks.map(t=>[m[(a=t.name.split('.'))[0]][a[1]],a[1]<'q'?3:4,t.values]),
g=f=>{o.map(([t,w,v])=>t.fromArray(v,(f-1)*w));let j={};for(let k in m)j[k]=m[k].getWorldPosition(new V);return[j,M(j,3),m.Head.getWorldQuaternion(new Q)]},
[t,,b]=g(1),I=X(0,l?0:P+y),J=b.invert().multiply(X(0,P)),q=t.LeftLeg,
O=.886/(q.distanceTo(t.LeftUpLeg)+q.distanceTo(t.LeftFoot)),
x=G(g(s)[1],I).x,z=G(g(e)[1],I).x,Z=[],w=0,W=0;a=b=0
for(let f=s-p;f<=e+p;f+=2){
let[j,h,q]=g(f),u=G(D(M(j,0),h),I)
if(l){let o=G(D(h,M(j,4)),I);w=((a=U(Y(-u.z,u.y),a))+(b=U(Y(-o.z,o.y),b)))/2}
let r=X(1,w);G(u,r);r.multiply(I)
for(let k in j)G(j[k],r)
let B=M(j,0,1).cross(u).normalize(),y=M(j,3,1),
c=new Q().setFromRotationMatrix(new T().makeBasis(L(u).cross(B),u,B)),
v=[h.y*O,(G(h,I).x-x-(z-x)*(f-s)/(e-s))*O,W=U(Y(-y.z,y.x),W),asin(y.y),w,
...[c,q.premultiply(r).multiply(J).premultiply(L(c).invert())].flatMap(z=>new E().setFromQuaternion(z,'YXZ').toArray().slice(0,3)),
...[-1,1].flatMap(z=>{let b=N.map(k=>j[(z<0?'Left':'Right')+k]),f=i=>D(b[i+1],b[i]),o=(w,i,a)=>L(w).addScaledVector(f(i),a),e=o(G(new V(z*.219,.5,-.017),c),0,.326),k=o(L(y).multiplyScalar(z*.101),3,.444),t=f(5);return[...o(e,1,.361),...e,...k,...o(k,4,.442),Y(t.y,H(t.x,t.z))+.19]})]
K(!v.every(isFinite),d+' '+f)
Z.push(v.map(x=>R(x*1e3)))
}
if(p){
for(let i=0,n=Z.length-1-p,t,w;i<=p;i++)t=i/p,w=t*t*(3-2*t),Z[i]=Z[i+n]=Z[i].map((a,k)=>R(a*w+Z[i+n][k]*(1-w)))
let q=Z.slice(p/2,-p/2),v=0;q.map(f=>v+=f[1]);v=R(v/q.length);Z=q.map(([a,b,...r])=>[a,b-v,...r])
}
return`"${n}":${JSON.stringify({start:s,step:2,frames:Z.map((r,f)=>{
let o='',d=r.flatMap((v,c)=>l||c-4?[v-(f>1?2*Z[f-1][c]-Z[f-2][c]:f?Z[0][c]:0)]:[])
for(let i=0,a,w;i<d.length;i++){K((w=A(a=d[i]))>4324,a);o+=w<4&&A(d[i+1])<4?C((a+3)*7+d[++i]+3):w<20?C(a+68):w<186?F(a+186,88):C(92)+F(a+4324)}
return o})})}`}).join(',\n')}\n}\n`)
