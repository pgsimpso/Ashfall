import {DynamicDrawUsage,Float32BufferAttribute,type Group,type Material,type Vector3} from 'three'
import {angleDelta,clamp,lerp as lp,ramp as rp,randomSource} from '../game/math.ts'
import type {Flight} from '../game/stairs.ts'
import {tint,type Materials} from './materials.ts'
import {ball,batched as bg,box,cylinder,grid,group,hoop,link,loft,mesh,plate,sweep,tau,type XYZ} from './model.ts'
import {garment} from './rig.ts'

type N=number
type M=Material
type V=Vector3
type T=Group
const {abs,cos:cs,exp,hypot,max,min,PI,sin:sn}=Math,U=undefined,pi2=PI/2,k=1e3,z0={metalness:0,roughnessMap:null},
  mm=(a:N[])=>a.map(v=>v/k),m3=(a:N[],i=0):XYZ=>[a[i]/k,a[i+1]/k,a[i+2]/k],
  G=(p:T,x=0,y=0,z=0,r?:N|XYZ,s?:N|XYZ)=>group(p,x/k,y/k,z/k,r,s),
  B=(g:T,s:M,...a:N[])=>box(g,s,m3(a),m3(a,3),a[6]/k,a[7]),
  O=(g:T,s:M,...a:N[])=>ball(g,s,m3(a),m3(a,3),a[6]),
  C=(g:T,s:M,...a:N[])=>cylinder(g,s,m3(a),...m3(a,3),a[6],a[7]),
  H=(g:T,s:M,...a:N[])=>hoop(g,s,m3(a),a[3]/k,a[4]/k,a[5],a[6]),
  L=(g:T,s:M,d:N[],n=32,c=3,f?:(p:V,a:N,v:N)=>void)=>loft(g,s,mm(d),n,f,c),
  S=(g:T,s:M,d:N[],n?:N,r?:N,x?:N,f?:(a:N,v:N)=>N)=>sweep(g,s,mm(d),n,r,f,x),
  P=(g:T,s:M,d:N[],t:N,b:N)=>plate(g,s,mm(d),t/k,b/k),
  sy=(f:(s:N)=>void)=>{f(-1);f(1)},fr=(n:N,f:(i:N)=>void)=>{for(let i=0;i<n;i++)f(i)}
export type {M,Materials,N,V,XYZ}
export {abs,B,bg,C,cs,fr,G,garment,grid,H,k,L,link,lp,max,mesh,O,P,PI,pi2,rp,S,sn,sweep,sy,tau,tint,U}

function gridNormals(pa:Float32Array,na:Float32Array,w:N,h:N){
  for(let j=0;j<h;j++){
    const j0=j>0?j-1:0,j1=j<h-1?j+1:h-1,rw=j*w,r0=j0*w,r1=j1*w
    for(let i=0;i<w;i++){
      const i0=i>0?i-1:0,i1=i<w-1?i+1:w-1
      const a=(rw+i0)*3,b=(rw+i1)*3,c=(r0+i)*3,d=(r1+i)*3,o=(rw+i)*3
      const ux=pa[b]-pa[a],uy=pa[b+1]-pa[a+1],uz=pa[b+2]-pa[a+2]
      const vx=pa[d]-pa[c],vy=pa[d+1]-pa[c+1],vz=pa[d+2]-pa[c+2]
      const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx
      const il=1/(hypot(nx,ny,nz)||1)
      na[o]=nx*il;na[o+1]=ny*il;na[o+2]=nz*il
    }
  }
}

const MANTLE_T=Float32Array.from({length:23},(_,r)=>r/22),
  MANTLE_T2=Float32Array.from(MANTLE_T,t=>t*t),
  MANTLE_E9=Float32Array.from(MANTLE_T,t=>.135+.88*exp(-9*t)),
  MANTLE_LG=Float32Array.from(MANTLE_T,t=>rp(.12,.9,t)),
  MANTLE_R36=Float32Array.from(MANTLE_T,t=>rp(0,.36,t)),
  MANTLE_R20=Float32Array.from(MANTLE_T,t=>rp(.2,1,t)),
  MANTLE_R40=Float32Array.from(MANTLE_T,t=>.054*rp(0,.4,t)),
  MANTLE_R77=Float32Array.from(MANTLE_T,t=>rp(0,.77,t))

function createMantle(rt:T,m:Pick<Materials,'coat'>){
  const wl=tint(m.coat,0xa43c2f,{...z0,roughness:.98,vertexColors:true}),rng=randomSource(70),col:N[]=[],shades:N[]=[],borders:N[]=[],
    pl=Array.from({length:31},(_,i):XYZ=>{
      const u=i/30,h=.935+.118*sn(u*4.1)-.072*cs(u*11.2)-.034*rng()
      return [u,h-([5,20,24].includes(i)?.18:.048*rng()),.018*sn(17*u+.74)+.009*sn(29*u)]
    }),
    geo=grid(30,22,(u,v,p)=>{
      const s=(.49+.64*rp(0,.67,v))*(.88+.12*sn(17*u))*(.9+.19*rng())*(1-.48*rng()*(1-rp(.025,.23,v))),b=abs(u-.5)>.48||abs(v-.12)<.012
      shades.push(s);borders.push(b?1:0)
      col.push(s*(b?1.56:1),s*(b?4.1:1),s);p.set(u,v,0)
    })
  wl.normalScale.setScalar(.26);const ca=new Float32BufferAttribute(col,3);geo.setAttribute('color',ca)
  const cp=mesh(rt,geo,wl),ps=geo.getAttribute('position') as Float32BufferAttribute,nm=geo.getAttribute('normal') as Float32BufferAttribute,ro=rt.rotation
  cp.userData.dynamicGeo=true
  ps.setUsage(DynamicDrawUsage);nm.setUsage(DynamicDrawUsage)
  cp.frustumCulled=cp.receiveShadow=false
  const pa=ps.array as Float32Array,na=nm.array as Float32Array
  let ph=0,sp=0,sw=0,tr=0,hs=0,ht=0,ly=NaN,lx=0,lz=0,px=0
  const setTheme=(clothHex:N|null,borderRgb:readonly[N,N,N]=[1.56,4.1,1])=>{
    if(clothHex===null){cp.visible=false;return}
    cp.visible=true
    wl.color.setHex(clothHex)
    const arr=ca.array as Float32Array
    for(let i=0;i<shades.length;i++){
      const s=shades[i],b=borders[i],o=i*3
      arr[o]=b?s*borderRgb[0]:s;arr[o+1]=b?s*borderRgb[1]:s;arr[o+2]=b?s*borderRgb[2]:s
    }
    ca.needsUpdate=true
  }
  const update=(yaw:N,dt:N,amt:N,ri:N,tk:N,st?:{flight:Flight;grade:(z:N)=>N})=>{
    const pv=rt.parent,o=pv?.parent?.position,ox=o?.x??0,oz=o?.z??0,fc=yaw-ro.y,dx=ox-lx,dz=oz-lz
    if(ly===ly&&dt>0&&dt<=.125&&hypot(dx,dz)<max(.36,16*dt)){
      const sf=sn(fc),cf=cs(fc),r=1-amt,s=min(.05,dt),a=1-exp(-s*21),b=1-exp(-s*10),
        ns=lp(sw,clamp(.04*(angleDelta(ly,fc)/dt)-.19*ri*amt-.024*((dx*cf+dz*sf)/dt)*r,-.29,.29),a),
        nt=lp(tr,clamp((.036*((dx*sf-dz*cf)/dt)+.016*((px-ro.x)/dt))*r,-.06,.28),a)
      hs=lp(hs,(sw+ns)/2,b);ht=lp(ht,(tr+nt)/2,b);sw=ns;tr=nt;sp=lp(sp,amt,1-exp(-s*5));ph+=s*(1.85+sp*3.1)
    }
    ly=fc;px=ro.x;lx=ox;lz=oz;rt.updateWorldMatrix(true,false)
    const w=rt.matrixWorld.elements,wy=pv?w[13]:Infinity,ux=w[1],uy=w[5],uz=w[9],w2=w[2],w6=w[6],w10=w[10],w14=w[14],
      dr=1-tk*.55,stp=dr*1.04/22,q=1-tk,wn=sp*q,tk68=1-tk*.68,wn57=wn*.57,wn21=1-.21*wn,wn61=wn*.61,ampW=.079+.046*wn,flW=.006+wn*.009
    const flt=st?.flight,fz1=flt?flt.z1:0,fz2=flt?flt.z2:0,fhr=flt?.5*abs(flt.rise):0
    for(let i=0;i<31;i++){
      const plI=pl[i],u=plI[0],h=plI[1],f=plI[2],sx=-.253+.142*u,f33=f*3.3,f6=f*.6,u87=u*8.7,u78=ph+u*.78,
        drH=dr*(1.04-h),uEdge=.201*(1-u)+.019
      let z=.046+.083*u+f*.35,y=.526+.063*u
      for(let r=0;r<23;r++){
        const t=MANTLE_T[r],wv=u78-t*5.3,lg=MANTLE_LG[r]
        if(r>0){const p=MANTLE_E9[r]+(wn61+lp(tr,ht,lg)*q)*MANTLE_R36[r]+ampW*t*sn(wv)+f33;y-=stp*cs(p);z+=stp*sn(p)}
        const fl=sn(1.53*wv+u87),df=MANTLE_T2[r]*(lp(sw,hs,lg)*q+.03*sn(wv*.76)+flW*fl),
          tm=drH*MANTLE_R20[r],dp=z+f6*t+MANTLE_R40[r]+.007*t*fl-tm*wn57,
          lf=sx+(df-(df>0?df*u*(1-rp(.47,.68,dp)):0)-uEdge*MANTLE_R77[r])*tk68,lv=y+tm*wn21
        let f0=0;if(st){const at=w14+w2*lf+w6*lv+w10*dp;f0=st.grade(at)+fhr*rp(-.4,0,min(at-fz1,fz2-at))}
        const lt=max(0,f0+.016-(wy+ux*lf+uy*lv+uz*dp)),rr=dp+uz*lt,o=((22-r)*31+i)*3
        pa[o]=min(-.106+.31*rp(.47,.68,rr),lf+ux*lt);pa[o+1]=lv+uy*lt;pa[o+2]=rr
      }
    }
    gridNormals(pa,na,31,23)
    ps.needsUpdate=nm.needsUpdate=true
  }
  return {update,cloth:cp,setTheme}
}

export function mantle(rt:T,m:Pick<Materials,'coat'>){
  return createMantle(rt,m).update
}

export function fieldGear(c:T,h:T,m:Materials,gearHost:T=c){
  const {black:K,brass:A,bronze:Z,coat:J,hide:D,iron:I,rubber:R,steel:E}=m,
    tM=tint(I,0xffb340,{roughness:.55,metalness:.27}),wv=tint(J,0x923a26,{...z0,roughness:.93})
  tM.color.multiplyScalar(2.1)
  bg(gearHost,p=>{
    B(p,R,0,-15,-101,263,514,109,43);L(p,tM,[-335,16,-324,51,-302,89,-270,103,-206,108,221,108,258,101,291,77,307,44,312,2],20,2)
    const rs=G(p,0,0,108);P(rs,K,[0,170,12,39,41,51,24,18,65,0,24,-18,41,-51,12,-39,0,-170,-12,-39,-41,-51,-24,-18,-65,0,-24,18,-41,51,-12,39],6,2)
    H(rs,K,0,0,-8,52,5,16);H(rs,Z,0,0,8,24,5,12);O(rs,tM,0,0,9,16,16,6,8);[-243,224].map(y=>{C(p,I,0,y,0,111,111,41,18);H(p,Z,0,y+22,0,111,4,16,pi2);B(p,Z,110,y,-6,42,65,69,8)})
    C(p,E,0,-350,0,35,31,47,12);link(p,Z,[-.085,-.377,0],[.074,-.377,0],.023,.023,8);C(p,D,-90,-377,0,54,54,36,10).rotation.z=1.57
    S(p,R,[79,-377,0,11,156,-390,11,14,202,-258,27,14,197,-86,-31,12,154,108,-91,15,126,246,-154,15,136,329,-240,14,136,331,-357,17,110,264,-467,17,108,157,-511,20],7,36,1,(a,t)=>1+.118*sn(t*306+a))
  },.044,.324,.229,U,[.78,.85,.78])
  bg(gearHost,v=>{C(v,I,0,0,0,31,31,56,12,pi2);H(v,Z,0,0,-27,29,5,12)},.129,.454,-.165)
  const hs=S(c,R,[129,454,-187,18,107,430,-208,14,40,434,-218,13,2,493,-223,14,0,573,-217,14,0,653,-191,20],7,24,1,(a,t)=>1+.127*sn(t*133+a))
  c.remove(hs);const hose=garment(c,h)(hs.geometry,R,(_,v)=>[1,rp(.25,.9,v)])
  bg(gearHost,g=>{
    fr(4,i=>{const r=238-i*28;L(g,wv,[418+i*54,r,158,493+i*46,r*.98,161,578+i*26,r*.65,114],22,3,(p,a,v)=>{p.y+=sn(a+.73)*(.048-i*.004)+.019*cs(4*a+i*.43);p.x-=.043-.008*i;p.z+=cs(9*a+v)*.009-.016})})
    fr(25,j=>{const a=PI*(j/24-.5),rn=H(g,A,-2+130*sn(a),450-169*cs(a),-181-8*cs(a),11,2.5,6);rn.rotation.set(0,j%2?1.09:-.15,a-pi2,'ZYX');rn.scale.y=1.22})
    B(g,A,-2,236,-189,11,87,9,2);B(g,A,-2,254,-189,50,11,10,2);const cl=G(g,-132,455,-167,.38);C(cl,Z,0,0,0,46,46,23,12,1.57)
    fr(6,i=>{const a=tau*i/6;O(cl,A,34*cs(a),34*sn(a),-14,7,7,7,6)});H(cl,A,0,0,-17,26,4,12)
  })
  const {update,cloth,setTheme}=createMantle(c,m)
  return {update,hose,cloth,setTheme}
}
