import*as E from'three'
import type{Point as P}from'../game/math.ts'
import type{Flight}from'../game/stairs.ts'
import{tile as T}from'./masonry.ts'
import type{Materials as K}from'./materials.ts'
import{batched,box as B,cylinder as C,cyls,link as L,mesh,type XYZ as Q}from'./model.ts'

type N=number
type G=E.Group
type M=E.Material
const{abs,ceil,max,min,PI}=Math,H=[.37,1.02],U=[-1,1]
export const paving=(p:G,m:M,x:N,y:N,z:N,w:N,d:N)=>{const o=mesh(p,T(new E.PlaneGeometry(w,d),w/3,d/3),m,[x,y,z]);return o.rotation.x=-PI/2,o.castShadow=!1,o},
 block=(p:G,m:M,a:Q,s:Q)=>{const o=B(p,m,a,s);return T(o.geometry,max(s[0],s[2])/3.6,s[1]/3.6),o},
 rail=(r:G,m:K,[x,y,z]:Q,[X,Y,Z]:Q,f=!1,p:'all'|'skipFirst'|'interior'='all')=>{
  const n=ceil(Math.hypot(X-x,Z-z)/(f?.29:2.2)),I=m.iron
  for(let i=+(p>'b');i<=n-+(p[0]==='i');i++){
   const u=i/n,a=x+(X-x)*u,b=y+(Y-y)*u,c=z+(Z-z)*u,k=!f||!(i%7)
   mesh(r,new E.CylinderGeometry(k?.049:.019,k?.054:.021,1.11,k?6:5,1,!0),I,[a,b+.52,c]);f&&C(r,I,[a,b+1.13,c],k?.097:.051,.001,k?.32:.17,4)
  }
  H.map(h=>L(r,f?I:m.brass,[x,y+h,z],[X,Y+h,Z],.048,.048,8))
 },
 stairs=(r:G,m:K,{x,width:w,count:n,run,rise,y1,y2,z1,z2,tread:tr}:Flight)=>{
  const Z=m.bronze,q=ceil((z2-z1)/2.1)
  for(let i=0;i<n;i++){const y=tr(i),z=z1+run*(i+.5);T(B(r,m.cut,[x,y-.18,z],[w,.36,run+.008],.012).geometry,w/2,.24);B(r,Z,[x,y-.004,z-Math.sign(rise)*(run/2-.036)],[w-.04,.012,.032])}
  U.map(s=>{
   const e=x+(w/2-.16)*s,ps:[N,N][]=[]
   for(let i=0;i<=q;i++){
    const k=i*n/q|0,[y,z]=!i?[y1,z1-.14]:i===q?[y2,z2+.14]:[tr(k),z1+run*(k+.5)]
    ps.push([y,z]);cyls(r,m.iron,[[e,y+.028,z,.112,.09,.056,8],[e,y+.55,z,.06,.05,1.01,8]]);[.121,...H].map(h=>C(r,Z,[e,y+h,z],.079,.079,.13,8))
   }
   ps.slice(1).map(([b,c],i)=>H.map(h=>L(r,m.brass,[e,ps[i][0]+h,ps[i][1]],[e,b+h,c],.045)))
  })
 },
 doorVisible=(x:N,h:P,c:P)=>{
  const d=c.x-h.x,a=d?(x-.23-h.x)/d:0,b=d?(x+.23-h.x)/d:1,s=max(0,min(a,b)),e=min(1,max(a,b)),dz=c.z-h.z,p=h.z+dz*s,q=h.z+dz*e
  return!d&&abs(x-h.x)>.23||s>e||max(p,q)<-.25||min(p,q)>abs(x)+.31
 },
 doorPair=(r:G,m:K,z:N,w:N,h:N,d:M)=>U.map(s=>batched(r,g=>{
  const x=-s*w/2,Z=m.bronze;B(g,d,[x,h/2,0],[w,h,.23],.03)
  for(let i=0;i<5;i++)B(g,d,[x+(i-2)*w/5,h/2,0],[w*.19,h-.1,.29],.022)
  ;[.22,1.27,h-1,h-.17].map(y=>{B(g,Z,[x,y,0],[w,.137,.33]);C(g,Z,[0,y,0],.18,.18,.29,12);for(let i=0;i<6;i++)C(g,m.brass,[-s*(i+.5)*w/6,y,0],.039,.039,.39,8,1.57)})
 },s*w,0,z))
