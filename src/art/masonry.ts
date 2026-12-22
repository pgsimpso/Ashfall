import*as T from'three'
import*as V from'./model.ts'
type N=number
type O=T.Group
type M=T.Material
type K={cut:M;iron:M}
const{box:B,cylinder:C,group:G,hoop:H,mesh:E}=V,SG=T.ShapeGeometry,S=[1,-1],dsCache=new WeakMap<M,M>(),
 dsMat=(m:M)=>{if(m.side===2)return m;let c=dsCache.get(m);if(!c){c=m.clone();c.side=2;dsCache.set(m,c)}return c},
 as=(a:N,b:N,r:N)=>{const s=new T.Shape().moveTo(a,0);S.map(k=>{for(let i=0;i<19;i++){const u=k>0?i/18:1-i/18;s.lineTo(k*a*(1-u*u),b+archY(r,u))}});return s.lineTo(-a,0)}
export const archY=(r:N,u:N)=>r*u*(1.32-.32*u),
 tile=(g:T.BufferGeometry,w:N,h:N)=>{const u=g.attributes.uv.array;for(let i=0;i<u.length;i+=2)u[i]*=w,u[i+1]*=h;return g},
 wall=(p:O,m:M,w:N,h:N)=>E(p,tile(new T.PlaneGeometry(w,h),w/3.9,h/3.9),dsMat(m),[0,h/2,0]),
 archWall=(p:O,m:M,w:N,h:N,a:N,b:N,r:N)=>{const x=w/2;E(p,tile(new SG(as(a,b,r).lineTo(-x,0).lineTo(-x,h).lineTo(x,h).lineTo(x,0).closePath()),1/3.9,1/3.9),dsMat(m))},
 arch=(p:O,m:M,a:N,b:N,r:N,t:N,d:N,z:N,n=10)=>{
  const f=G(p,0,b,z),q=t>=.1?Math.min(.011,t/14):0
  S.map(k=>{const v=(u:N,o=0)=>[(a+o)*(1-u*u)*k,archY(r+o,u)];for(let i=0;i<n;i++){const c=(i+.009)/n,e=(i+.991)/n;tile(V.plate(f,m,[v(c),v(c,t),v(e,t),v(e)],d,q).geometry,.55,.55)}})
 },
 pier=(p:O,m:K,x:N,z:N,h:N,s=1)=>{
  const c=G(p,x,0,z,void 0,[s,1,s]),k=m.cut,q=100;let y=0
  ;[[16,82],[7,82,71],[10,71,68],[35,64],[8,70],[12,69,52],[8,55],[0,48,43],[10,56],[36,51,71],[6,74,75],[8,80]]
   .map(([d,a,b=a])=>{const l=d?d/q:h-1.56;tile(C(c,k,[0,(y<0?h:0)+y/q+l/2,0],a/q,b/q,l,l>1?12:10).geometry,1.4,l*.6);y=d?y+d:-60})
  for(let i=0;i<8;i++){
   const r=G(c,0,0,0,V.tau*i/8)
   E(r,new T.CylinderGeometry(.107,.122,h-1.48,7,1,!0),k,[0,(h+.32)/2,.427]);[.98,1.05,h-.66,h-.59].map(y=>E(r,new T.CylinderGeometry(.15,.14,.058,6,1,!0),i%2?m.iron:k,[0,y,.43]))
   ;[-1,1].map(j=>V.link(r,k,[0,h-.53,.54],[j*.13,h-.13,.7],.03,.083,5));H(r,k,[0,h-.24,.679],.085,.035,8,-.28)
  }
 },
 lancet=(p:O,m:K,gl:M,w:N,b:N,r:N)=>{
  const g=new SG(as(w,b,r)),u=g.attributes.uv.array,a=b*.89,{cut:c,iron:I}=m
  for(let i=0;i<u.length;i+=2)u[i]=.5+u[i]/(w*2),u[i+1]/=b+r
  E(p,g,gl,[0,0,.055]);arch(p,c,w,b,r,.18,.24,.09,7);arch(p,I,w-.039,b,r,.055,.1,.103,5)
  S.map(k=>{arch(G(p,k*w/2,0,.11),I,w/2-.04,a,w*.72,.048,.065,0,5);C(p,c,[k*(w+.1),b/2,.12],.118,.118,b,10)})
  B(p,I,[0,a/2,.111],[.063,a,.085]);for(let i=1;i<6;i++)B(p,I,[0,a*i/5,.113],[w*2,.026,.05])
  H(p,I,[0,b+r*.45,.11],w*.29,.036,14);B(p,c,[0,-.115,.115],[2*w+.68,.23,.5],.04)
 }
