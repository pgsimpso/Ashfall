import*as T from'three'
import{clamp,lerp as lp,ramp as rp}from'../game/math.ts'
import{grid,group,tau,type XYZ as X}from'./model.ts'

type N=number
type G=T.Group
type O=T.Object3D
type B=T.BufferGeometry
type M=T.Material
type Q=T.Quaternion
type P=[N,N]
const{abs,cos:C,max,PI,sin:S,sqrt}=Math,V=T.Vector3,dn=new V(0,-1,0),rt=new T.Euler(),iv=new T.Quaternion(),dr=new V(),el=new V(),or=new V(),
 pm=(q:Q,r:Q)=>q.premultiply(iv.copy(r).invert())

export class Limb{
 upper:G;lower:G;end:G
 #l:P;#p:G|null
 constructor(r:G,v:X,l:P,c:boolean){
  this.#p=c?r:null;this.#l=l
  const u=this.upper=group(r,...v),w=this.lower=group(u,0,-l[0],0);this.end=group(w,0,-l[1],0)
 }
 pose(t:X,l:X,g:X,o:T.EulerOrder='YXZ'){
  const[a,b]=this.#l,p=this.#p,u=this.upper,q=u.quaternion,w=this.lower.quaternion
  or.copy(u.position);p&&or.applyQuaternion(p.quaternion).add(p.position)
  const d=clamp(dr.set(...t).sub(or).length(),abs(a-b)+.001,a+b-.0001),k=(a*a-b*b+d*d)/(2*d)
  el.set(...l).addScaledVector(dr.normalize(),-dr.dot(el)).normalize().multiplyScalar(sqrt(max(0,a*a-k*k))).addScaledVector(dr,k)
  dr.multiplyScalar(d).sub(el);q.setFromUnitVectors(dn,el.normalize());w.setFromUnitVectors(dn,dr.normalize())
  pm(this.end.quaternion.setFromEuler(rt.set(...g,o)),w);pm(w,q);p&&pm(q,p.quaternion)
 }
}
export const rig=(o:O,h:X,a:P,y:N,l:P,k:X)=>{
 const r=group(o),p=group(r),c=group(p),A=(s:N)=>new Limb(c,[h[0]*s,h[1],h[2]],a,!0),L=(s:N)=>new Limb(p,[s*y,0,0],l,!1)
 return{root:r,pelvis:p,chest:c,head:group(c,...k),left:A(-1),right:A(1),legs:[L(-1),L(1)]}
},
 skinBind=(p:O,g:B,m:M|M[],i:N[],w:N[],s?:T.Skeleton)=>{
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(i,4)).setAttribute('skinWeight',new T.Float32BufferAttribute(w,4))
  const o=new T.SkinnedMesh(g,m);p.add(o);s&&o.bind(s);return o.castShadow=o.receiveShadow=!0,o.frustumCulled=!1,o
 },
 garment=(r:G,...j:G[])=>{
  const s=new T.Skeleton([r,...j].map(p=>{const b=new T.Bone();return p.add(b),b.updateWorldMatrix(!0,!1),b}))
  return(g:B,m:M|M[],f:(p:T.Vector3,v:N)=>P)=>{
   const{position:q,uv}=g.attributes,[a,b]:N[][]=[[],[]],t=new V()
   for(let i=0;i<q.count;i++){const[k,w]=f(t.fromBufferAttribute(q,i),uv.getY(i));a.push(0,k,0,0);b.push(1-w,w,0,0)}
   return skinBind(r,g,m,a,b,s)
  }
 },
 clothLimb=(l:Limb,m:M,e:boolean,x:N,w=1,z?:{stripe:M;tape:M})=>{
  const j=-l.lower.position.y,b=j-l.end.position.y-(e?.025:.055),h=z?(e?58:48):(e?24:20),cols=12,q=(u:N,v:N,t:N)=>1-rp(u,v,abs(t)),
   k=(e?[-46,63,42,125,130,121,220,112,290,99,389,86,445,88,508,81,582,102,643,95,746,76,798,84,0,77]:[-95,18,-68,69,0,107,60,109,160,99,245,82,307,69,360,77,401,89,468,84,565,68,0,64]).map(v=>v/1e3),s=k[0],L=k.length-2
  k[L]=b
  const g=grid(cols,h,(u,v,p)=>{
   u*=tau;const d=lp(b,s,v);let i=2;while(i<L&&k[i]<d)i+=2
   const r=lp(k[i-1],k[i+1],(d-k[i-2])/(k[i]-k[i-2])),n=d*77+2.4*C(2*u+7*d)+1.3*S(4*u-3*d),
    f=.0047*C(7*u-3*d)+.0033*S(12*u+d*13)+(.0031+.007*q(.025,.155,j-d))*S(n)+.003*C(1.8*n),o=e?.021*q(0,.159,d-j-.159):.012*q(.034,.172,d-.18)
   p.set((S(u)*(r*.92+f)+x*.009*S(v*PI))*w,-d+.005*C(3*u+9*d),(C(u)*(r*(e?1.08:1)+f)+o)*w)
  },!0)
  if(z){let n=0,st=cols*6,A=(a:N,c:N,i:N)=>g.addGroup(a*st,c*st,i);(e?[8]:[5,28]).map(r=>{A(n,r-n,0);A(r,1,1);A(r+1,1,2);A(r+2,1,1);n=r+3});A(n,h-n,0)}
  garment(l.upper,l.lower)(g,z?[m,z.stripe,z.tape]:m,(_p,v)=>[1,rp(j-.091,j+.103,lp(b,s,v))])
 }
export type Rig=ReturnType<typeof rig>
