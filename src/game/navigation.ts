import { areaAt as A, elevation as E, walkable as W, type GateState as G } from './layout.ts'
import { distance as D, type Point as P } from './math.ts'
export function clearFraction(a:P,b:P,g:G){
  if(!W(a,g))return 0
  const n=Math.ceil(D(a,b)/.2)||1,p={x:0,z:0}
  let r=A(a,g)!,y=E(r,a.z,g)
  for(let i=1;i<=n;i++){
    p.x=i<n?a.x+(b.x-a.x)*i/n:b.x;p.z=i<n?a.z+(b.z-a.z)*i/n:b.z
    const t=W(p,g,y)&&A(p,g),h=t?E(t,p.z,g):0
    if(!t||(r==='lift'||t==='lift')&&y!==h)return(i-1)/n
    r=t;y=h
  }
  return 1
}
const V=(a:P,b:P,g:G)=>clearFraction(a,b,g)===1,C=76,N=7296,
  pt=[...Array(N)].map((_,i)=>({x:-24.5+i%C,z:-52.5+(i/C|0)})),
  maps=new WeakMap<G,{s:number;e:number[][];r:WeakMap<P,Int16Array>}>()
export { V as visible }
export function nextStep(a:P,b:P,g:G):P|null{
  if(V(a,b,g))return b
  if(!W(a,g)||!W(b,g))return null
  const s=+g.doors|+g.sluice<<1|+g.veil<<2|(!g.lift?8:g.lift+9?0:16)
  function anc(p:P){
    let c=(p.x+25|0)+(p.z+53|0)*C,k=-1,l=1/0
    if(V(p,pt[c],g))return c
    for(let i=0;i<9;i++){const j=c+i%3-1+((i/3|0)-1)*C,d=D(p,pt[j]);if(d<l&&V(p,pt[j],g))k=j,l=d}
    return k
  }
  let m=maps.get(g)
  if(m?.s!==s){
    const e=pt.map(()=>[] as number[])
    for(let i=0;i<N;i++)if(W(pt[i],g))for(const j of[i-1,i-C])if(V(pt[i],pt[j],g))e[i].push(j),e[j].push(i)
    maps.set(g,m={s,e,r:new WeakMap()})
  }
  let t=anc(b),c=anc(a),r=m.r.get(b)
  if(t<0||c<0)return null
  if(r?.[t]!==t){
    r=new Int16Array(N).fill(-1);r[t]=t
    for(let q=[t],i=0;i<q.length;i++)for(const k of m.e[q[i]])if(r[k]<0)r[k]=q[i],q.push(k)
    m.r.set(b,r)
  }
  if(r[c]<0)return null
  for(let i=0;i<5&&c!==t&&V(a,pt[r[c]],g);i++)c=r[c]
  return pt[c]
}
