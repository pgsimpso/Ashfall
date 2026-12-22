import*as T from'three'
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
const{abs:AB,cos:C,max,min,round:R,sin:S}=Math,V3=T.Vector3,up=new V3(0,1,0),num=(x:unknown):x is N=>typeof x==='number',
 X=(p:O,b:B,m:M,q:Q,a=0)=>{const o=mesh(p,b,m,q);return a&&(o.rotation.x=a),o},
 _m0=new T.Matrix4(),_m1=new T.Matrix4()
// Fast 44-triangle chamfered box (vs 108-tri non-indexed RoundedBoxGeometry): identical chamfered silhouette & box UVs.
function chamferBox(w:N,h:N,d:N,b:N):B{
 const hx=w*.5,hy=h*.5,hz=d*.5,r=min(b,hx*.99,hy*.99,hz*.99)
 if(r<=1e-5)return new T.BoxGeometry(w,h,d)
 const ix=hx-r,iy=hy-r,iz=hz-r,pos:N[]=[],uv:N[]=[],idx:N[]=[]
 const iw=w>1e-6?1/w:1,ih=h>1e-6?1/h:1,id=d>1e-6?1/d:1
 const uvFor=(x:N,y:N,z:N,nx:N,ny:N,nz:N):[N,N]=>{
  const ax=AB(nx),ay=AB(ny),az=AB(nz)
  return ax>=ay&&ax>=az?[.5+(nx>0?-z:z)*id,.5+y*ih]:ay>=ax&&ay>=az?[.5+x*iw,.5+(ny>0?-z:z)*id]:[.5+(nz>0?x:-x)*iw,.5+y*ih]
 }
 const addTri=(a:Q,b0:Q,c:Q,ox:N,oy:N,oz:N)=>{
  const e1x=b0[0]-a[0],e1y=b0[1]-a[1],e1z=b0[2]-a[2],e2x=c[0]-a[0],e2y=c[1]-a[1],e2z=c[2]-a[2]
  const cx=e1y*e2z-e1z*e2y,cy=e1z*e2x-e1x*e2z,cz=e1x*e2y-e1y*e2x
  const base=pos.length/3
  const pts=cx*ox+cy*oy+cz*oz>=0?[a,b0,c]:[a,c,b0]
  for(const p of pts){pos.push(p[0],p[1],p[2]);const[u,v]=uvFor(p[0],p[1],p[2],ox,oy,oz);uv.push(u,v)}
  idx.push(base,base+1,base+2)
 }
 const addQuad=(a:Q,b0:Q,c:Q,d0:Q,ox:N,oy:N,oz:N)=>{
  const e1x=b0[0]-a[0],e1y=b0[1]-a[1],e1z=b0[2]-a[2],e2x=c[0]-a[0],e2y=c[1]-a[1],e2z=c[2]-a[2]
  const flip=(e1y*e2z-e1z*e2y)*ox+(e1z*e2x-e1x*e2z)*oy+(e1x*e2y-e1y*e2x)*oz<0
  const base=pos.length/3
  const pts=flip?[a,d0,c,b0]:[a,b0,c,d0]
  for(const p of pts){pos.push(p[0],p[1],p[2]);const[u,v]=uvFor(p[0],p[1],p[2],ox,oy,oz);uv.push(u,v)}
  idx.push(base,base+1,base+2,base,base+2,base+3)
 }
 // 6 main flat faces
 for(const s of[-1,1]){
  addQuad([s*hx,-iy,-iz],[s*hx,iy,-iz],[s*hx,iy,iz],[s*hx,-iy,iz],s,0,0)
  addQuad([-ix,s*hy,-iz],[ix,s*hy,-iz],[ix,s*hy,iz],[-ix,s*hy,iz],0,s,0)
  addQuad([-ix,-iy,s*hz],[ix,-iy,s*hz],[ix,iy,s*hz],[-ix,iy,s*hz],0,0,s)
 }
 // 12 edge chamfers
 for(const a of[-1,1])for(const b0 of[-1,1]){
  addQuad([a*hx,b0*iy,-iz],[a*ix,b0*hy,-iz],[a*ix,b0*hy,iz],[a*hx,b0*iy,iz],a,b0,0)
  addQuad([a*hx,-iy,b0*iz],[a*ix,-iy,b0*hz],[a*ix,iy,b0*hz],[a*hx,iy,b0*iz],a,0,b0)
  addQuad([-ix,a*hy,b0*iz],[-ix,a*iy,b0*hz],[ix,a*iy,b0*hz],[ix,a*hy,b0*iz],0,a,b0)
 }
 // 8 corner facets
 for(const sx of[-1,1])for(const sy of[-1,1])for(const sz of[-1,1]){
  addTri([sx*hx,sy*iy,sz*iz],[sx*ix,sy*hy,sz*iz],[sx*ix,sy*iy,sz*hz],sx,sy,sz)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(idx)
 g.computeVertexNormals()
 return g
}
export const tau=Math.PI*2,
 group=(p:O,x=0,y=0,z=0,r?:N|Q,s?:N|Q)=>{const n=new T.Group();n.position.set(x,y,z);num(r)?n.rotation.y=r:r&&n.rotation.set(...r);num(s)?n.scale.setScalar(s):s&&n.scale.set(...s);return p.add(n),n},
 mesh=(p:O,b:B,m:M,q?:Q)=>{const o=new T.Mesh(b,m);q&&o.position.set(...q);o.castShadow=o.receiveShadow=!0;return p.add(o),o},
 box=(p:O,m:M,q:Q,s:Q,b=0,a=0)=>X(p,b>0?chamferBox(s[0],s[1],s[2],b):new T.BoxGeometry(...s),m,q,a),
 ball=(p:O,m:M,q:Q,r:Q,s=16)=>{const mr=max(AB(r[0]),AB(r[1]),AB(r[2])),seg=mr<=.06?min(s,8):s,o=mesh(p,mr<=.014?new T.OctahedronGeometry(1):new T.SphereGeometry(1,seg,max(5,seg/1.55)),m,q);return o.scale.set(...r),o},
 cylinder=(p:O,m:M,q:Q,b:N,t:N,h:N,s=16,a=0)=>X(p,new T.CylinderGeometry(t,b,h,s),m,q,a),
 link=(p:O,m:M,a:Q,b:Q,r:N,e=r,s=10)=>{const v=new V3(...a),w=new V3(...b),d=w.clone().sub(v),o=cylinder(p,m,w.lerp(v,.5).toArray(),r,e,d.length(),s);return o.quaternion.setFromUnitVectors(up,d.normalize()),o},
 hoop=(p:O,m:M,q:Q,r:N,t:N,s=24,a=0)=>X(p,new T.TorusGeometry(r,t,s<=12?5:6,s),m,q,a),
 plate=(p:O,m:M,a:P,d:N,b=.006)=>mesh(p,new T.ExtrudeGeometry(polyShape(a),{depth:d,curveSegments:1,bevelEnabled:b>0,bevelSegments:1,bevelSize:b,bevelThickness:b}).translate(0,0,-d/2),m),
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
  const pa=pos.array,idx=g.index,ia=idx?.array,cnt=pos.count,acc=new Float32Array(cnt*3)
  const triCount=(ia?ia.length:cnt)/3|0
  for(let t=0;t<triCount;t++){
   const t3=t*3,i0=ia?ia[t3]:t3,i1=ia?ia[t3+1]:t3+1,i2=ia?ia[t3+2]:t3+2
   const p0=i0*3,p1=i1*3,p2=i2*3
   const ax=pa[p0],ay=pa[p0+1],az=pa[p0+2]
   const abx=pa[p1]-ax,aby=pa[p1+1]-ay,abz=pa[p1+2]-az
   const acx=pa[p2]-ax,acy=pa[p2+1]-ay,acz=pa[p2+2]-az
   const fx=aby*acz-abz*acy,fy=abz*acx-abx*acz,fz=abx*acy-aby*acx
   const area=Math.hypot(fx,fy,fz)
   if(area>1e-10){
    const w=area*Math.sqrt(area),nx=fx*w,ny=fy*w,nz=fz*w
    acc[p0]+=nx;acc[p0+1]+=ny;acc[p0+2]+=nz
    acc[p1]+=nx;acc[p1+1]+=ny;acc[p1+2]+=nz
    acc[p2]+=nx;acc[p2+1]+=ny;acc[p2+2]+=nz
   }
  }
  const nAttr=g.attributes.normal as T.BufferAttribute|undefined
  if(nAttr&&nAttr.count===cnt){
   const na=nAttr.array as Float32Array
   for(let i=0;i<cnt*3;i+=3){
    const x=acc[i],y=acc[i+1],z=acc[i+2],l=Math.hypot(x,y,z)
    if(l>1e-10){const il=1/l;na[i]=x*il;na[i+1]=y*il;na[i+2]=z*il}
   }
   nAttr.needsUpdate=!0
  }else{
   for(let i=0;i<cnt*3;i+=3){
    const x=acc[i],y=acc[i+1],z=acc[i+2],il=1/(Math.hypot(x,y,z)||1)
    acc[i]=x*il;acc[i+1]=y*il;acc[i+2]=z*il
   }
   g.setAttribute('normal',new T.Float32BufferAttribute(acc,3))
  }
  return g
 },
 batch=(r:T.Group)=>{
  r.updateWorldMatrix(!0,!0)
  _m0.copy(r.matrixWorld).invert()
  const p=new Map<M,{g:B[];sh:boolean}>()
  r.traverse(n=>{
   if(!(n instanceof T.Mesh))return
   const b=n.geometry.clone(),m=n.material,hadIdx=!!b.index,cnt=b.attributes.position.count
   if(!hadIdx){
    const arr=cnt<65536?new Uint16Array(cnt):new Uint32Array(cnt)
    for(let i=0;i<cnt;i++)arr[i]=i
    b.setIndex(new T.BufferAttribute(arr,1))
   }
   b.applyMatrix4(_m1.multiplyMatrices(_m0,n.matrixWorld))
   // Non-indexed geometries already carry unique per-triangle vertices whose normals equal face normals.
   if(hadIdx||!b.attributes.normal)weightedNormals(b)
   const e=p.get(m)
   if(e){e.g.push(b);if(n.castShadow)e.sh=!0}else p.set(m,{g:[b],sh:n.castShadow})
  })
  r.clear()
  for(const[m,{g,sh}]of p){
   const mg=g[1]?mergeGeometries(g):g[0]
   if(g[1])for(const x of g)x.dispose()
   const o=mesh(r,mg,m)
   const lit=!m.transparent&&m.type[4]!=='B'
   o.castShadow=lit&&sh;o.receiveShadow=lit
  }
  return r
 },
 batched=(p:O,f:(g:T.Group)=>void,x=0,y=0,z=0,r?:N|Q,s?:N|Q)=>{const n=group(p,x,y,z,r,s);return f(n),batch(n)},
 links=(p:O,m:M,r:R)=>r.map(a=>link(p,m,a.slice(0,3)as Q,a.slice(3,6)as Q,a[6],a[7],a[8])),
 cyls=(p:O,m:M,r:R)=>r.map(a=>cylinder(p,m,a.slice(0,3)as Q,a[3],a[4],a[5],a[6],a[7])),
 ptLight=(p:O,q:Q,c:N,w:N,d:N,k=2)=>{const l=new T.PointLight(c,w,d,k);l.position.set(...q);return p.add(l),l},
 ditherPatch=(m:M,u:Record<Z,T.IUniform>,a:Z,b:Z,c:Z,d:Z,e:Z)=>{
  const p=m.onBeforeCompile,k=m.customProgramCacheKey(),i=(s:Z,h:Z,t:Z,x:Z)=>h+'\n'+s.replace(t=`#include <${t}>`,t+'\n'+x)
  if(p===T.Material.prototype.onBeforeCompile)m.userData.ditherTag=e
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
