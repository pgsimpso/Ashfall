import*as T from'three'
import{RoundedBoxGeometry}from'three/addons/geometries/RoundedBoxGeometry.js'
import{mergeGeometries}from'three/addons/utils/BufferGeometryUtils.js'
import{lerp}from'../game/math.ts'
type N=number
type Z=string
type M=T.Material
type O=T.Object3D
type B=T.BufferGeometry
type V=T.Vector3
type Q=[N,N,N]
type F=readonly N[]
type R=readonly F[]
type P=F|R
export type XYZ=Q
export type Clock={value:N}
const{cos:C,max,min,round:R,sin:S}=Math,V3=T.Vector3,up=new V3(0,1,0),num=(x:unknown):x is N=>typeof x==='number',
 X=(p:O,b:B,m:M,q:Q,a=0)=>{const o=mesh(p,b,m,q);return a&&(o.rotation.x=a),o}
export const tau=Math.PI*2,
 group=(p:O,x=0,y=0,z=0,r?:N|Q,s?:N|Q)=>{const n=new T.Group();n.position.set(x,y,z);num(r)?n.rotation.y=r:r&&n.rotation.set(...r);num(s)?n.scale.setScalar(s):s&&n.scale.set(...s);return p.add(n),n},
 mesh=(p:O,b:B,m:M,q?:Q)=>{const o=new T.Mesh(b,m);q&&o.position.set(...q);o.castShadow=o.receiveShadow=!0;return p.add(o),o},
 box=(p:O,m:M,q:Q,s:Q,b=0,a=0)=>X(p,b>0?new RoundedBoxGeometry(...s,1,b):new T.BoxGeometry(...s),m,q,a),
 ball=(p:O,m:M,q:Q,r:Q,s=16)=>{const o=mesh(p,new T.SphereGeometry(1,s,max(5,s/1.55)),m,q);return o.scale.set(...r),o},
 cylinder=(p:O,m:M,q:Q,b:N,t:N,h:N,s=16,a=0)=>X(p,new T.CylinderGeometry(t,b,h,s),m,q,a),
 link=(p:O,m:M,a:Q,b:Q,r:N,e=r,s=10)=>{const v=new V3(...a),w=new V3(...b),d=w.clone().sub(v),o=cylinder(p,m,w.lerp(v,.5).toArray(),r,e,d.length(),s);return o.quaternion.setFromUnitVectors(up,d.normalize()),o},
 hoop=(p:O,m:M,q:Q,r:N,t:N,s=24,a=0)=>X(p,new T.TorusGeometry(r,t,6,s),m,q,a),
 plate=(p:O,m:M,a:P,d:N,b=.006)=>mesh(p,new T.ExtrudeGeometry(polyShape(a),{depth:d,bevelEnabled:b>0,bevelSegments:2,bevelSize:b,bevelThickness:b}).translate(0,0,-d/2),m),
 grid=(c:N,r:N,f:(u:N,v:N,p:V)=>void,l=!1)=>{
  const[v,x,t]:N[][]=[[],[],[]],p=new V3(),q=new V3(),A=T.Float32BufferAttribute,w=c+1
  for(let j=0;j<=r;j++)for(let i=0;i<=c;i++){f(i/c,j/r,p);v.push(p.x,p.y,p.z);t.push(i/c,j/r);if(i&&j){const k=j*w+i,a=k-c-2;x.push(a,a+1,k,a,k,k-1)}}
  const b=new T.BufferGeometry().setAttribute('position',new A(v,3)).setAttribute('uv',new A(t,2)).setIndex(x);b.computeVertexNormals()
  if(l){const n=b.attributes.normal;for(let j=r+1;j--;){const i=j*w;p.fromBufferAttribute(n,i).add(q.fromBufferAttribute(n,i+c)).normalize();[i,i+c].map(k=>n.setXYZ(k,p.x,p.y,p.z))}}
  return b
 },
 loft=(p:O,m:M,a:P,s=32,c?:(p:V,a:N,v:N)=>void,t=0)=>{
  const n=(t?a.length/t:a.length)-1,f=a as F
  return mesh(p,grid(s,n,(u,v,q)=>{const r=R(v*n),k=r*t,[y,w,d=w,z=0,x=0]=t?f.slice(k,k+t):(a as R)[r];u*=tau;q.set(x+S(u)*w,y,z+C(u)*d);c?.(q,u,v)},!0),m)
 },
 sweep=(p:O,m:M,a:P,s=9,h?:N,e?:(a:N,v:N)=>N,k=1)=>{
  const f=num(a[0]),c=f?a.length/4:a.length,n=h??c*2,ps:V[]=[],d:N[]=[]
  for(let i=0;i<c;i++){const[x,y,z,r]=f?(a as F).slice(i*4):(a as R)[i];ps.push(new V3(x*k,y,z));d.push(r)}
  const l=new T.CatmullRomCurve3(ps),fr=l.computeFrenetFrames(n,!1)
  return mesh(p,grid(s,n,(u,v,q)=>{u*=tau;const j=R(v*n),t=v*(c-1),i=min(t|0,c-2),r=lerp(d[i],d[i+1],t-i)*(e?.(u,v)??1);l.getPointAt(v,q).addScaledVector(fr.normals[j],C(u)*r).addScaledVector(fr.binormals[j],S(u)*r)},!0),m)
 },
 // Area-weighted vertex normals: large flat masonry/armor faces dominate bevel chamfers (mid-poly chiseled look).
 weightedNormals=(g:B)=>{
  const pos=g.attributes.position
  if(!pos)return g
  const idx=g.index,cnt=pos.count,acc=new Float32Array(cnt*3)
  const a=new V3(),b=new V3(),c=new V3(),ab=new V3(),ac=new V3(),fn=new V3()
  const triCount=idx?idx.count/3:cnt/3
  for(let t=0;t<triCount;t++){
   const i0=idx?idx.getX(t*3):t*3,i1=idx?idx.getX(t*3+1):t*3+1,i2=idx?idx.getX(t*3+2):t*3+2
   a.fromBufferAttribute(pos,i0);b.fromBufferAttribute(pos,i1);c.fromBufferAttribute(pos,i2)
   ab.subVectors(b,a);ac.subVectors(c,a);fn.crossVectors(ab,ac)
   // Weight by face area (|ab x ac| = 2*area) squared mildly so flat faces dominate tight bevels.
   const area=fn.length()
   if(area>1e-10){
    const w=area*Math.sqrt(area),nx=fn.x*w,ny=fn.y*w,nz=fn.z*w
    acc[i0*3]+=nx;acc[i0*3+1]+=ny;acc[i0*3+2]+=nz
    acc[i1*3]+=nx;acc[i1*3+1]+=ny;acc[i1*3+2]+=nz
    acc[i2*3]+=nx;acc[i2*3+1]+=ny;acc[i2*3+2]+=nz
   }
  }
  const nAttr=g.attributes.normal as T.BufferAttribute|undefined
  if(nAttr&&nAttr.count===cnt){
   for(let i=0;i<cnt;i++){
    const x=acc[i*3],y=acc[i*3+1],z=acc[i*3+2],l=Math.hypot(x,y,z)
    if(l>1e-10)nAttr.setXYZ(i,x/l,y/l,z/l)
   }
   nAttr.needsUpdate=!0
  }else{
   for(let i=0;i<cnt;i++){
    const x=acc[i*3],y=acc[i*3+1],z=acc[i*3+2],l=Math.hypot(x,y,z)||1
    acc[i*3]=x/l;acc[i*3+1]=y/l;acc[i*3+2]=z/l
   }
   g.setAttribute('normal',new T.Float32BufferAttribute(acc,3))
  }
  return g
 },
 batch=(r:T.Group)=>{
  r.updateWorldMatrix(!0,!0)
  const v=r.matrixWorld.clone().invert(),p=new Map<M,B[]>()
  r.traverse(n=>{if(n instanceof T.Mesh){const b=n.geometry.clone(),m=n.material,l=p.get(m);b.index||b.setIndex([...Array(b.attributes.position.count).keys()]);b.applyMatrix4(v.clone().multiply(n.matrixWorld));weightedNormals(b);l?l.push(b):p.set(m,[b])}})
  r.clear()
  for(const[m,g]of p){const o=mesh(r,g[1]?mergeGeometries(g):g[0],m);o.castShadow=o.receiveShadow=!m.transparent&&m.type[4]!=='B'}
  return r
 },
 batched=(p:O,f:(g:T.Group)=>void,x=0,y=0,z=0,r?:N|Q,s?:N|Q)=>{const n=group(p,x,y,z,r,s);return f(n),batch(n)},
 links=(p:O,m:M,r:R)=>r.map(a=>link(p,m,a.slice(0,3)as Q,a.slice(3,6)as Q,a[6],a[7],a[8])),
 cyls=(p:O,m:M,r:R)=>r.map(a=>cylinder(p,m,a.slice(0,3)as Q,a[3],a[4],a[5],a[6],a[7])),
 ptLight=(p:O,q:Q,c:N,w:N,d:N,k=2)=>{const l=new T.PointLight(c,w,d,k);l.position.set(...q);return p.add(l),l},
 ditherPatch=(m:M,u:Record<Z,T.IUniform>,a:Z,b:Z,c:Z,d:Z,e:Z)=>{
  const p=m.onBeforeCompile,k=m.customProgramCacheKey(),i=(s:Z,h:Z,t:Z,x:Z)=>h+'\n'+s.replace(t=`#include <${t}>`,t+'\n'+x)
  m.customProgramCacheKey=()=>k+e
  m.onBeforeCompile=(s,r)=>{
   p.call(m,s,r);Object.assign(s.uniforms,u);s.vertexShader=i(s.vertexShader,a,'begin_vertex',b)
   s.fragmentShader=i(s.fragmentShader,c,'clipping_planes_fragment',`float dither = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));\nif (${d}) discard;`)
  }
 }
export function polyShape<K extends T.Path=T.Shape>(a:P,C:new()=>K=T.Shape as never,k=!0):K{
 const s=new C(),f=num(a[0]);for(let i=0;i<a.length;i+=f?2:1){const[x,y]=f?(a as F).slice(i):(a as R)[i];i?s.lineTo(x,y):s.moveTo(x,y)}
 return k&&s.closePath(),s
}
