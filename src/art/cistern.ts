import { CircleGeometry, DoubleSide, FrontSide, MeshBasicMaterial, type Group as Gr, type Material as Mt } from 'three'
import type { Parish } from '../game/parish.ts'
import { flame, halo } from '../view/flame.ts'
import type { WetFloor } from '../view/wetFloor.ts'
import { block, paving, rail as R } from './construction.ts'
import { arch as A, archWall, archY, tile } from './masonry.ts'
import { tint, type Materials as Ms } from './materials.ts'
import { batch, batched as D, box, cylinder, grid, group as G, hoop as O, link as L, loft, mesh, plate as P, ptLight, sweep, tau, type Clock } from './model.ts'
import { pierLights } from './waterworks.ts'

type N = number
const {abs,asin,ceil,cos,sin} = Math, H = tau/4, X = 25, Q = -42, T = 24.76, J = 1.57, V = -39.08,
  PX = [16.1,34.35], PZ = [-15.9,-31.17,-51.9],
  E = (n:N,f:(i:N,a:N)=>void) => { for (let i=0;i<n;i++) f(i,i*tau/n) },
  M = (f:(v:N)=>void,...a:N[]) => a.map(f), S = (f:(s:N)=>void) => (f(-1),f(1)),
  F = (f:typeof block) => (p:Gr,m:Mt,...a:N[]) => E(a.length/6,i=>f(p,m,[a[i*=6],a[i+1],a[i+2]],[a[i+3],a[i+4],a[i+5]])),
  B = F(box), K = F(block), C = (p:Gr,m:Mt,...[x,y,z,r,h,s,t,rx]:N[]) => cylinder(p,m,[x,y,z],r,t||r,h,s,rx),
  cr = (...[x,r,b,h]:N[]) => b+archY(h,(1-abs(x/r))**.5),
  ol = (r:N,s:N,b:N,h:N,p=[-r,s,r,s]) => (E(33,i=>p.push(i=(16-i)*r/16,cr(i,r,b,h))),p)
export const outletWidth = 8.4, sillHeight = -1.05, outlets = [
  [X,-57.16,0,20],[45,-57.16,0,20],[56.02,-41.6,-H,20.74],[56.02,-23.53,-H,15.27],[15.21,-23.53,H,15.27],
] as const

export function shell(d:Gr,m:Ms,ext:Gr=d,interior:Gr=d) {
  const c = tint(m.stone,0x748585,{side:DoubleSide,roughness:.61}), cSolid = tint(m.stone,0x748585,{side:FrontSide,roughness:.61}), {cut:U,iron:I} = m, Y = 5.38, W = 14.76, Z = -2.29, o = G(d,X,0,-2.58)
  K(ext,cSolid,
    0,.985,-18.42,30.42,15.97,37.05,0,-.545,6.92,21.4,12.91,14.08,0,6.97,1.97,10.12,3.94,4.06,0,-.515,27.4,22.1,12.97,27.25,
    20.8,-.515,18.86,19.6,12.97,11.72,-8.9,.945,Q,13.2,15.89,4.7,-15.11,.965,-22.36,.7,15.93,42.75)
  K(d,cSolid,
    36,Y,-57.9,43,T,1.48,
    56.81,Y,-30,1.58,T,56.8,W,Y,-19.9,.83,T,36,W,Y,-51.8,.83,T,12.6,W,12.555,Q,.83,10.41,9.1,36,17.98,-30,42.5,.78,57.1,
    18.26,Y,Z,7.68,T,1.38,42.89,Y,Z,29.98,T,1.38,X,-3.565,Z,6.7,6.87,1.38,X,12.925,-2.28,6.7,10.25,1.45,
    X,-3.655,4.1,5.72,6.69,16.1,-2.79,.955,Q,.99,15.91,8.02,8.75,8.155,Q,12.59,1.65,7.4)
  archWall(o,c,6.33,8,2.85,4.21,3.58);A(o,U,2.85,4.21,3.58,.48,1.67,.23);A(o,I,2.86,4.21,3.58,.18,1.88,.23)
  S(s=>{const z=Q+s*3.89,x=X+s*3.38
    K(d,cSolid,X+s*3.3,-.42,5.4,.8,13.16,14,X+s*8.49,-.595,5.52,10.01,12.81,15.04,6.1,1,Q+s*4.08,18.64,16,.96)
    K(d,U,X+s*3.33,6.24,5.4,.8,.2,14);M(h=>B(d,U,5.94,h,Q+s*3.61,18.68,.23,.37),1.11,3.7,5.49)
    R(d,m,[x,6.34,-.38],[x,6.34,12],!0);R(d,m,[-2.27,9,z],[14.38,9,z],!0);R(d,m,[-2.27,9,z],[-2.27,9,Q+s*3.11],!0,'skipFirst')})
  ;[[25.22,9.47],[45.14,10.86]].map(([x,w])=>tile(mesh(interior,grid(40,4,(u,v,p)=>p.set(x+(u=2*u-1)*w,cr(u,1,8.51,8.89),-57.9+v*55.72)),c).geometry,7.66,14.53))
  PZ.map(z=>(tile(C(interior,cSolid,55.4,1.1,z,1.2,15.7,16,.94).geometry,2,5.7),A(G(interior,45.14,0,z),U,9.84,8.47,8.23,.93,1.36,0,11),
    M(x=>M(h=>C(interior,U,x,h,z,1.12,.48,12,1.37),7.25,7.7,8.26),...PX,55.4)))
  ;[[-9.2,6.22],[-23.53,7.13],[-41.6,9.82]].map(([z,r])=>PX.map(x=>A(G(interior,x,0,z,H),U,r,8.23,6.38,.78,1.16,0,10)))
  M(x=>{const r=G(interior,x,0,Q,H);A(r,U,3.16,3.85,2.65,.61,.68,0);S(s=>C(r,I,3.36*s,0,0,.39,7.95,16,.33))},2.82,8.18,13.52)
  R(d,m,[2.79,9,-45.89],[2.79,9,-38.11])
}

export function pipework(d:Gr,{iron:I,bronze}:Ms) {
  const q = tint(I,0xaf7953,{metalness:.48,roughness:.54})
  ;[[17.86,5.64,-29.35],[35.97,5.64,-36],[51,3.87,-36]].map(([x,y,e])=>E(3,i=>{
    const k=i&1,p=x+i*1.1,r=k?.42:.33,h=y+k*.12,f=r+.078
    sweep(d,q,[p,h,-2.87,r,p,h,-5,r,p,h,e+3.5,r,p,h,e+1.4,r,p,h-.41,e+.36,r,p,h-1.44,e,r,p,-6,e,r],12,42)
    C(d,I,p,h,-3.04,r+.11,.18,16,0,H);M(v=>C(d,I,p,v,e,f,.18),-1,1.65)
    for (let z=-5;z>e+1.6;z-=4) {
      M(o=>C(d,I,p,h,z+o,f,.101,16,0,H),-.065,.065);E(8,(_,a)=>C(d,bronze,p+(r+.042)*cos(a),h+(r+.042)*sin(a),z,.029,.29,6,0,H))
      k&&z%8===-5&&(B(d,I,p,y-.53,z,3.93,.19,.22),S(s=>L(d,I,[p+s*1.86,y-.53,z],[p+s*1.86,15.8,z],.053)))
    }}))
}

export function spillways(d:Gr,m:Ms) {
  const {brass:Y,cut:U,iron:I,stone:W} = m, q = new MeshBasicMaterial({color:0xd1e8dc}), r = 4.2, c = -1.05, b = 2.58, h = 3.66
  for (const [x,z,a,w] of outlets) {
    const g = G(d,x,0,z,a)
    P(g,m.black,ol(r,c,b,h),.16,0).position.z=.13;A(g,W,r,b,h,.69,.96,.41,10);A(g,Y,r,b,h,.095,.14,.85,8)
    S(s=>{const k=s*4.58;K(g,W,k,-1.55,.43,.78,8.26,.94)
      M(y=>(B(g,U,k,y,.43,1.13,.37,1.24),B(g,m.bronze,k,y-.23,.43,1,.1,1.14)),2.38,-1.17,-3.7)
      M(u=>L(g,I,[s*u,5.21,0],[s*u,7,1.38],.12,.12,6),5.36,w/2-.42)})
    K(g,U,0,-1.29,.47,8.4,.48,1,0,7.25,.72,w,.39,1.64);B(g,I,0,7,1.33,w,.17,.22)
    E(21,i=>{const u=(i-10)*r/11,t=cr(u,r,b,h);C(g,m.steel,u,(t+c)/2,.45,.083,t-c,6);i%2||B(g,Y,u,.29,.607,.08,.08,.06)})
    B(g,Y,0,.29,.5,8.4,.16,.16,0,b,.5,8.4,.16,.16);R(g,m,[-w/2,7.44,1.41],[w/2,7.44,1.41])
  }
  M(z=>M(x=>{const g=G(d,x,8.56,z,z>-3?H*2:0)
    M(o=>{const v=G(g,o),y=o?3.34:5.16
      P(v,U,ol(1.26,-.23,y,2.1),.36,0);P(v,q,ol(1,0,y,1.86),.05,0).position.z=.21
      B(v,U,0,-.12,.14,2.84,.32,.49);O(v,I,[0,y+.61,.26],.55,.072,14);E(5,j=>B(v,I,0,(j||2)*y/4,.26,j?2:.1,j?.062:y,.12))},-3.02,0,3.02)
    z<-3&&S(s=>(K(g,W,s*6.67,-3.8,.17,1.14,18.64,.49),M(y=>B(g,U,s*6.67,y,.17,1.45,.27,.75),-6.21,-.46,3.34)))},25.22,45.14),-57.16,-2.98)
}

export function pumpHouse(p:Gr,{black:Y,bronze:Z,candle,cut:U,iron:I,stone}:Ms) {
  const f = G(p,X,0,-1.6), q = G(f,0,3.62,.2)
  for (const [w,l,n,b,c,e] of [[f,-10.8,6,7.2,-1.61,-3.2],[G(p,14.35,0,-57.8,-H),0,3,6.8,1.16,0]] as const) {
    const W=n*b,u=l+W/2
    K(w,U,u,7.57,.12,W,.22,.65,u,8.38,.12,W,.48,.83,u,8.84,.12,W,.26,1.31)
    E(n+1,i=>{const x=l+b*i
      K(w,stone,x,(8.89+e)/2,.24,1.18,8.89-e,.72);C(w,Z,x,(8.22+e)/2,.89,.16,8.22-e,10)
      M(y=>K(w,U,x,y,.31,1.45,.36,1.06),c,4.77,7.52,8.74);M(y=>C(w,I,x,y,.89,.23,.16,10),c,1.94,4.77,7.52)
      if (i===n||w===f&&i===1) return
      const v=G(w,x+b/2,c,.1),h=4.77-c
      P(v,Y,[-1.82,0,-1.82,h,-1.54,h+1,0,h+2.08,1.54,h+1,1.82,h,1.82,0],.1,0)
      A(v,U,1.8,h,2.02,.33,.56,.1,6);O(v,Z,[0,h+.78,.16],.55,.085,16);K(v,U,0,0,.29,b,.32,.85)
      S(s=>(K(v,U,s*1.96,h/2,.1,.33,h,.56),B(v,Z,s*.79,h/2+.56,.23,.095,h+1.12,.12)))
      E(12,j=>box(v,I,[0,h*(j+1)/12,.14],[3.62,.11,.28],0,.67))})
  }
  A(f,U,2.86,-4.79,3.62,.62,.91,.19);C(q,Y,0,0,0,2.51,.21,40,0,H);C(q,Z,0,0,.32,.41,.3,12,.32,H)
  M(r=>O(q,r>2.5?U:Z,[0,0,.3],r,.17,40),.45,2.22,2.63)
  E(16,(_,a)=>{const s=G(q,0,0,.24,[0,0,a]);P(s,I,[0,.42,.16,.45,.73,2.04,.31,2.16],.09,0);C(s,Z,0,1.33,.13,.055,1.8,6,.082)})
  S(s=>{const x=s*2.89
    M(y=>(L(f,Z,[x,y,-.08],[x,y,8.55],.047),M(z=>L(f,I,[x,y,z],[x,y,z+.09],.065),.24,2.8,5.43,8.2)),-3.14,-3.38)
    B(f,I,x,-3.26,8.63,.16,.56,.29)
    M(z=>{const l=G(f,s*3.11,-2.16,z)
      C(l,I,0,-.47,0,.15,.06,8,.13);C(l,Z,0,-.34,0,.075,.2,8,.09);C(l,candle,0,0,0,.12,.39,8)
      S(a=>(C(l,I,0,a*.22,0,.16,.08,8,.15),S(k=>B(l,I,k*.094,0,a*.094,.026,.4,.026))))},1,5,9,12)
    M(g=>sweep(f,Y,[3.6,7.5,1,.043,7.2,6.6-g,1.3,.043,10.8,5.6,.92,.043],6,10,void 0,s),1.3,1.7)})
}

export function pumpRails(d:Gr,m:Ms) {
  const r = 10.16, u = asin(2.32/r), v = asin(2.22/r), a = 39.56, b = 31.44, c = 27.32, f = -14.42,
    g = (s:N,e:N,n=ceil(abs(e-s)*r/1.52),p:N[]=[]) => (E(n+1,i=>p.push(X+r*sin(i=s+(e-s)*i/n),Q+r*cos(i))),p),
    w = (p:N[],k=0) => { if (k) p.push(p[0],p[1]); E(p.length/2-1,i=>R(d,m,[p[i*=2],0,p[i+1]],[p[i+2],0,p[i+3]],!1,i?k&&i>p.length-5?'interior':'skipFirst':'all')) }
  w([18.56,-2.98,18.56,f,22.68,f,...g(-u,-H+v),15,-39.78])
  w([15,-44.22,...g(3*H-v,u),c,-26.11,a,-26.11,a,-27.44,49.44,-27.44,49.44,-3.56,a,-3.56,a,-5.89,b,-5.89,b,-2.98])
  w([b,-10.11,a,-10.11,a,-21.89,c,-21.89,c,f,b,f],1);M(z=>w([2.34,z,14.4,z]),-44.22,-39.78)
}

export function cistern(p:Gr,q:Gr,m:Ms,f:WetFloor,k:Clock,a:Parish) {
  const {brass:Y,bronze:Z,cut:U,iron:I,steel:W} = m, ds = new CircleGeometry(10.26,48), j = 14.7
  tile(ds,7,7);const bowlMesh=mesh(q,ds,f.stone,[X,-9,Q]);bowlMesh.rotation.x=-H;bowlMesh.userData.zone='cistern'
  // Exterior foundation skirts stay visible above ground; cistern shell walls/roof stay visible from Street/Quay; enclosed interior skips sun shadow pass.
  const extHost=G(p),cisShell=G(p),cisRoot=G(p)
  extHost.userData.zone=extHost.userData.staticZone='outerSkirt';extHost.userData.staticRenderOrder=1
  cisShell.userData.zone=cisShell.userData.staticZone='cisShell'
  cisRoot.userData.zone='cistern'
  const cisDetail=G(cisRoot);cisDetail.userData.staticZone='cistern'
  {
    const extD=G(extHost,0,-9),d=G(cisShell,0,-9),dd=G(cisDetail,0,-9),o=G(dd,X,0,Q),c=pierLights(dd,m)
    ;[[X,-8.8,13.2,11.6],[44.5,-15.5,10.2,24.2]].map(([x,z,w,l])=>{const pm=paving(q,f.slate,x,-9,z,w,l);pm.userData.zone='cistern';K(dd,m.stone,x,-4.1,z,w,8.14,l)})
    ;[[-5.23,10.28,9.82],[-.38,.66,10.14],[-1.2,.41,10.1]].map(([h,w,r])=>tile(C(o,I,0,h,0,r,w,40).geometry,20,4))
    M(r=>O(o,Y,[0,0,0],r,.024,40,H),4.15,4.25,9.64,9.85)
    pumpRails(dd,m);M(x=>M(h=>L(dd,Z,[x,h,-2.97],[x,h,-3.13],.154,.091),.37,1.02),18.56,31.44)
    ;[[X,-23.32,17.48,4.84],[35.5,-8,7.84,4.42,H],[33.41,-24,12.04,4.42,H],[8.78,Q,12.96,4.64,H]].map(([x,z,l,w,r])=>{
      const b=G(dd,x,0,z,r),q=l/2,v=w/2,n=ceil(l/2.8),e=l/n
      tile(box(b,I,[0,-.17,0],[w,.22,l]).geometry,v,q);E(19,i=>B(b,I,(i-9)*.21,-.03,0,.046,.073,l))
      for (let i=-q+.09;i<q;i+=.18) B(b,W,0,-.03,i,w,.08,.035)
      E(n,j=>{const u=j*e-q,f=u+e/2;B(b,Z,0,-.014,u+.07,w,.069,.14)
        S(s=>{const a=s*(v-.18);B(b,I,a,-1.34,f,.28,.18,e);B(b,Y,a*.85,.022,u+.07,.081,.023,.08);M(z=>L(b,W,[a,-.34,z],[a,-1.34,f],.087,.087,4),u,u+e)})})
      S(s=>{const e=s*(v-.1);B(b,Z,e,-.11,0,.23,.32,l);B(b,I,e*.92,-.32,0,.17,.67,l)})})
    S(s=>{const z=Q+s*2.57,y=Q+s*2.82
      B(dd,U,j,1,z,.62,13.4,.62);L(dd,I,[14.55,4.14,z],[11.8,7.35,z],.12);M(h=>B(dd,Z,j,h,z,.84,.23,.74),.34,4.2,7.18)
      M(x=>B(dd,I,x,3.66,z-s*.34,.14,7.4,.17),14.5,14.9);B(dd,I,j+s*.29,4.37,Q,.31,.27,5.66)
      B(extHost,I,0,8.68,y,5.28,.64,.9,s*2.27,8.68,Q,.68,.56,5.64);S(k=>(C(extHost,U,k*2.27,-4,y,.35,25.3,12,.31),C(extHost,I,k*1.78,-.78,y,.068,19,10)))})
    B(dd,I,j,1.75,-38.94,.52,.72,1);L(dd,Z,[14.91,1.75,V],[15.32,1.75,V],.13)
    PX.map(x=>PZ.map(z=>(tile(C(dd,c,x,1.21,z,1,14.5,12,.895).geometry,2.5,5),M(y=>C(dd,I,x,y,z,1.07,.24,12),-1.77,1.2),x<20&&A(G(dd,25.2,0,z),U,8.58,8.47,8.23,1,1.4,0,11))))
    shell(d,m,extD,dd);pipework(dd,m);spillways(dd,m)
    const u=G(o,0,6.25)
    loft(u,Z,[-1,.41,-.62,1,0,2.4,.22,2.7,1.55,3.25,1.88,3.61,2,3.66],36,void 0,2)
    ;[[-.68,1.03],[.22,2.76],[1.61,3.38],[2,3.68]].map(([y,r])=>O(u,Y,[0,y,0],r,.096,36,J))
    E(32,(i,a)=>{const b=G(u,0,0,0,a);L(b,Y,[0,.13,2.64],[0,J,3.29],.066,.135,6);i%8===4&&E(22,j=>O(G(b,0,2+j*.426,3.41+j*.068,(j%2)*J,[1,1.38,1]),I,[0,0,0],.21,.073,7))})
    C(u,m.candle,0,1.98,0,3.51,.077,28)
    dd.traverse(n=>{if('castShadow'in n)n.castShadow=false})
    batch(extHost);batch(cisShell);batch(cisDetail)
  }
  const g=D(cisRoot,g=>(E(15,i=>C(g,I,0,2.13,(i-7)*.29,.058,4.24,6)),M(y=>B(g,Z,0,y,0,.19,.119,4.38),.16,1.31,3.1,3.94)),j,-9,Q),
    v=D(cisRoot,g=>(O(g,Y,[0,0,0],.49,.069,16),E(6,(_,a)=>L(g,Y,[0,0,0],[.49*sin(a),.49*cos(a),0],.034))),15.23,-7.25,V,H),
    l=D(p,g=>(B(g,I,0,-.22,0,4.54,.44,4.78),M(r=>O(g,Y,[0,.01,0],r,.037,32,J),1.4,1.5,1.99),
      S(a=>(R(g,m,[-2.22,0,a*2.32],[2.22,0,a*2.32]),S(s=>B(g,Z,s*1.78,-.22,a*2.63,.32,.38,.71))))),0,-9,Q),
    h=halo(cisRoot,[15.48,-7.25,V],0xffbd44,2.7,.8)
  g.traverse(n=>{if('castShadow'in n)n.castShadow=false});v.traverse(n=>{if('castShadow'in n)n.castShadow=false})
  E(14,(i,a)=>flame(cisRoot,[X+sin(a)*2.4,-.81,Q+2.4*cos(a)],2.85,2.6+cos(a*5),k,80*i))
  halo(cisRoot,[X,.14,Q],0xffbc72,13,.72);ptLight(cisRoot,[X,-3.88,Q],0xffbc6b,135,18,1.7)
  return (r=a.sluiceProgress) => {
    l.position.y=a.gates.lift;g.position.y=-9+r*r*(3-2*r)*4.6;v.rotation.z=r*tau*1.5
    h.visible=!a.file.sluice;h.material.opacity=.7+.3*sin(k.value*3)
  }
}
