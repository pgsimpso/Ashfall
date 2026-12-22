import*as Z from'three'
import{entryPier,veilPier}from'../game/layout.ts'
import{clamp,ramp,randomSource as rs,type Point}from'../game/math.ts'
import{hall}from'../game/moves.ts'
import type{Parish}from'../game/parish.ts'
import{flame as fl,halo as hl,noiseGLSL as NG}from'../view/flame.ts'
import type{WetFloor}from'../view/wetFloor.ts'
import{block,doorPair,doorVisible,paving as pv,rail}from'./construction.ts'
import{chapelRetroProps}from'./retroProps.ts'
import{arch as A,archWall as AW,archY,lancet as ln,pier as pi,tile,wall as W}from'./masonry.ts'
import{solid,tint,type Materials as Mt}from'./materials.ts'
import{ball,batch,box,cylinder,grid,group as G,hoop,link,loft,mesh as ms,plate,ptLight as PL,sweep,tau,type Clock,type XYZ}from'./model.ts'
type N=number
type Gr=Z.Group
type M=Z.Material
type F=(g:Gr,s:M,...a:N[])=>Z.Mesh
const{abs,atan,ceil,cos,floor,hypot,PI,sign,sin}=Math,H=tau/4,S=[-1,1]as const,U=void 0,wax=solid(0xceb793,.9),
oct1=new Z.OctahedronGeometry(1),ico1=new Z.IcosahedronGeometry(1,0),zeroMat=new Z.Matrix4().makeScale(0,0,0),
E=16,Q=23.75,pt=(Q-E)/15,rl=(x:N)=>Q-pt*abs(x),bays=[-10,-5,0,5,10],cx=6.08,
v=(a:N[],i=0):XYZ=>[a[i],a[i+1],a[i+2]],
mt=(m:Mt)=>[m.cut,m.stone,m.iron,m.bronze,m.brass,m.wood,m.black]as const,
lp=(n:N,f:(i:N)=>void)=>{for(let i=0;i<n;i++)f(i)},
B:F=(g,s,...a)=>box(g,s,v(a),v(a,3),a[6],a[7]),C:F=(g,s,...a)=>cylinder(g,s,v(a),a[3],a[4],a[5],a[6],a[7]),
O:F=(g,s,...a)=>ball(g,s,v(a),v(a,3),a[6]),L:F=(g,s,...a)=>link(g,s,v(a),v(a,3),a[6],a[7],a[8]),
R:F=(g,s,...a)=>hoop(g,s,v(a),a[3],a[4],a[5],a[6]),T=(p:Z.Mesh,u:N,w:N)=>(tile(p.geometry,u,w),p),
K=(g:Gr,s:M,...a:N[])=>{for(let i=0;i<a.length;i+=6)block(g,s,v(a,i),v(a,i+3))},
C0=(g:Gr,s:M,...a:N[])=>{for(let i=0;i<a.length;i+=5)cylinder(g,s,[0,a[i],0],a[i+1],a[i+2],a[i+3],a[i+4])},
P=(g:Gr,s:M,d:N[],t:N,b=0,z=0)=>{let q=plate(g,s,d,t,b);if(z)q.position.z=z;return q},
bm=(m:Mt,t:string,c:N,fog=!0)=>new Z.MeshBasicMaterial({map:m.map(t),color:c,fog,side:Z.DoubleSide}),
og=(w:N,b:N,r:N)=>grid(36,12,(u,v,p)=>{let t=1-abs(u*2-1);p.set(sign(u-.5)*w*(1-t*t),v*(b+archY(r,t)),0)}),
pewEnd=[-.38,0,.32,0,.32,.105,.23,.17,.23,.47,.33,.61,.33,.72,.14,.74,-.12,.77,-.19,.99,-.31,1.04,-.39,1,-.31,.16,-.38,.12],
star:N[]=[],lb=[1.12,0,1.04,.84,.966,.77,.991,1.41,.958,1.99,.89,2.18,.807,1.98,.78,1.38,.716,1.38,.701,1,.32,1,.17,1.5],
co=(w:N)=>{
let e=[-w*1.4,-1.57,w*1.4,-1.57,w,-.43]
lp(3,i=>{let c=cos(i*H),s=sin(i*H),f=(j:N,k:N)=>e.push(c*lb[j]-s*lb[j+1]*w*k,s*lb[j]+c*lb[j+1]*w*k);lp(11,j=>f(22-j*2,-1));lp(12,j=>f(j*2,1))})
return[...e,-w,-.43]
},
cn=(p:Gr,m:Mt,n:N,rn:()=>N)=>{
for(let i=0,rw=ceil(n/4);i<n;i++){
let x=(i%4-1.5)*.185+(rn()-.5)*.089,z=(floor(i/4)-(rw-1)/2)*.125+(rn()-.5)*.03,r=.025+rn()*.021,h=.08+.36*rn()
C(p,wax,x,h/2,z,r,r,h,7);let flm=ms(p,ico1,m.candle,[x,h+.048,z]);flm.scale.set(.014,.049,.014);flm.rotation.z=rn()*.42;flm.castShadow=!1
}
},
br=(p:Gr,m:Mt,blue=!1)=>{
let[,,r,b]=mt(m)
lp(3,i=>{let g=G(p,0,0,0,i*tau/3);L(g,r,0,0,.39,0,1.28,.125,.047,.029);L(g,r,0,.72,.21,0,1.46,.503,.04,.042);C(g,b,0,.04,.385,.09,.065,.08);C(g,b,0,1.535,.513,.051,0,.21)})
loft(p,r,[1.01,.05,1.14,.27,1.35,.5,1.46,.54,1.47,.508,1.4,.46],18,U,2);[[.27,.54],[.47,1.33],[.544,1.45]].map(([rd,y])=>R(p,b,0,y,0,rd,.026,16,H));C0(p,blue?m.aqua:m.hot,1.415,.46,.47,.012,12)
},
sc=(p:Gr,m:Mt)=>{
let[,,r,b,,d]=mt(m),c=G(p,0,.18,.55,[.32,0,0])
B(p,r,0,-.2,0,.18,.52,.075,.024);L(p,r,0,-.33,0,0,-.18,.43,.038);L(p,d,0,-.69,.18,0,.26,.601,.051,.079);[-.48,-.15,.12].map(y=>C(p,b,0,y,.49+y*.43,.08,.08,.067,10,.43))
C0(c,r,0,.078,.145,.17,8);R(c,r,0,.27,0,.179,.02,14,H);C0(c,m.heart,.16,.1,.15,.18,8);lp(7,i=>L(G(c,0,0,0,i*tau/7),r,0,.07,.113,0,.45,.22,.026,.009))
},
cr=(p:Gr,m:Mt,gl:Z.MeshBasicMaterial)=>{
let[c,t,r,z,a,w,k]=mt(m),l0=15.38,rh=rl(l0),sp=l0/36,rk=pt-.047,sw=sp*hypot(1,rk)+.017,sr=atan(rk),r7=rl(7.35),r5=rl(.54),
sl=tint(r,0x8098b4,{map:m.map('slate'),normalMap:m.map('slate-n'),metalness:.08,roughness:.62})
sl.normalScale.setScalar(.74);T(P(p,r,[-l0,rh-.18,0,Q-.18,l0,rh-.18,l0,rh+.18,0,Q+.18,-l0,rh+.18],37.25,0,-18.25),.15,.15)
lp(27,i=>P(p,c,[-.41,0,0,.24,.41,0,.41,.17,0,.424,-.41,.17],1.32,.012).position.set(0,Q,-1.39-i*1.34))
S.map(s=>{
lp(36,i=>{let x=s*(i+.5)*sp,sh=B(p,sl,x,rl(x)+.216,-18.25,sw,.063,37.22),uv=sh.geometry.attributes.uv;sh.rotation.z=-s*sr;lp(uv.count,j=>uv.setXY(j,(i+uv.getX(j))*.1,uv.getY(j)*6.7+(i%2)*.05))})
for(let q=-5;q>=-35;q-=6)L(p,r,s*.28,rl(.28)+.25,q,s*l0,rh+.25,q,.084,.084,8)
let x7=s*7.35,x5=s*.54,rx=s*10.36,rt=G(p,rx),ws=s<0,h=ws?5.94:3.38,ph=ws?5.11:4.39,nh=ws?13.5:6.44
L(p,z,s*l0,rh+.14,.38,s*l0,rh+.14,-36.9,.127);L(p,c,x7,r7,.32,x5,r5,.32,.31);L(p,z,x7,r7-.25,.54,x5,r5-.25,.54,.067);[1.52,2.89,4.26,5.63].map(x=>C0(G(p,s*x,rl(x)+.19,.34),c,.18,.116,.069,.4,6,.44,.143,.01,.27,6))
K(rt,t,0,10.3,1.36,6.23,20.6,2.7);T(P(rt,t,[-3.115,rl(rx-3.115),3.115,rl(rx+3.115),3.115,20.6,-3.115,20.6],3.28,0,-1.62),.25,.25);[.48,8.49,9.24,17.41,20.01].map(y=>K(rt,c,0,y,1.46,6.52,.24,2.89))
S.map(u=>{
[1.23,9.95].map(y=>ln(G(rt,u*1.19,y,2.71),m,gl,.85,4.23,2.04));let bt=G(rt,u*2.84,0,2.7);[[0,8.47,1.19],[8.47,17.52,.99],[17.52,20.57,.83]].map(([b,tp,bw])=>{let w1=bw+.16;K(bt,t,0,(b+tp)/2,0,bw,tp-b,bw);K(bt,c,0,b+.23,0,w1,.46,w1,0,tp-.18,0,w1,.24,w1)})
})
let bf=G(rt,0,20.6,-.08),tp=ph-.63,hb=h*.48,hr=h*.41,cs=ws?1.42:1,bl=G(bf,0,h*.3,0,0,cs),yk=h*.3+1.97*cs,ng=G(bf,0,h+.52),pr=[0,2.74,.61,2.28,nh*.48,1.17,nh,.112]
K(bf,c,0,-.13,0,6.61,.38,6.61,0,h+.14,0,6.28,.39,6.28);K(bf,t,0,h+.43,0,6.59,.19,6.59)
lp(4,i=>{
let by=G(G(bf,0,0,0,i*H),0,0,2.83),q=G(by,2.83,h+.51)
S.map(u=>{let wn=G(by,u*1.39);AW(wn,t,2.78,h,1,hb,hr);A(wn,c,1,hb,hr,.23,.46,0,5)})
K(by,c,0,h*.23,0,.72,h*.54,.5);K(by,t,2.83,h/2,0,.91,h,.91);[.22,hb,h-.28].map(y=>B(by,c,2.83,y,0,1.05,.21,1.05))
C0(q,c,.45,.47,.38,.92,8,(.99+tp)/2,.39,.055,tp-.99,8);C0(q,t,.98,.45,.44,.17,8);[.15,.44,.7].map(u=>C0(q,c,1+u*(tp-1),.45-u*.36,.404-u*.36,.12,8))
C0(q,z,tp+.24,.072,.036,.56,6,ph-.14,.117,.002,.36,6);O(q,a,0,tp+.16,0,.12,.15,.12,8)
})
loft(bl,z,[0,1.12,.17,1.15,.31,.92,.66,.69,1.64,.53,1.82,.36,1.89,.07],12,U,2)
C0(bl,r,.86,.072,.072,2.16,8);O(bl,r,0,-.23,0,.17,.21,.17,8);B(bf,w,0,yk,0,5.68,.29,.42);S.map(u=>B(bf,r,u*.19,yk-.05,0,.09,.41,.49))
lp(3,i=>{
let j=i*2,y=pr[j],rd=pr[j+1],top=pr[j+2],end=pr[j+3]
T(C(ng,r,0,(y+top)/2,0,rd,end,top-y,8),4,(top-y)/3);C0(ng,z,y+.047,rd+.08,rd+.042,.121,8)
lp(8,q=>{let ag=q*tau/8,sa=sin(ag),ca=cos(ag);L(ng,z,rd*sa,y,rd*ca,end*sa,top,end*ca,.062,.046,6)})
})
lp(8,i=>{
let g=nh*(i%2?.18:.24),by=G(G(ng,0,0,0,(i+.5)*tau/8),0,0,1.96)
P(by,c,[-.59,0,.59,0,.59,g*.59,0,g,-.59,g*.59],1.18);P(by,k,[-.32,.12,.32,.12,.32,g*.52,0,g*.79,-.32,g*.52],.036,0,.6)
S.map(u=>{L(by,c,u*.68,g*.56,.63,0,g,.63,.094,.077,6);B(by,z,u*.125,g*.29,.63,.046,g*.53,.06)});C(by,a,0,g+.14,.63,.082,.004,.44,6)
})
C0(ng,z,nh+.74,.086,.037,1.54,8);O(ng,a,0,nh+.15,0,.21,.22,.21,8);B(ng,z,0,nh+1.02,0,.73,.085,.086)
})
let sk=G(p,0,Q),d=.16-pt*.74,cr0=G(sk,0,2.88)
P(sk,c,[-.74,d,0,.16,.74,d,.74,.39,-.74,.39],1.43,.024);B(sk,t,0,.48,0,1.62,.18,1.54,.027);P(sk,t,[-.35,-.78,.35,-.78,.6,-.13,0,.18,-.6,-.13],.73,.016,.34)
C0(sk,c,.79,.65,.42,.44,8);C0(sk,t,1.06,.52,.53,.14,8);C0(sk,z,1.22,.34,.245,.2,8);P(cr0,r,co(.112),.234,.018);R(cr0,z,0,0,0,.425,.041,28)
S.map(f=>{P(cr0,a,co(.054),.026,.006,f*.147).scale.set(.95,.95,1);C(cr0,z,0,0,f*.176,.174,.174,.058,12,H);O(cr0,a,0,0,f*.216,.124,.124,.06,12)})
return cr0
}
lp(10,i=>{let a=tau*i/10,r=i%2?.181:.433;star.push(sin(a)*r,cos(a)*r)})
export const pew=(p:Gr,m:Mt,w:N)=>{
let[,,r,b,,d]=mt(m)
B(p,d,0,.46,0,w,.095,.55,.017);B(p,d,0,.65,.258,w,.68,.096,.018,.135);B(p,d,0,.965,.306,w+.01,.086,.13,.018);B(p,r,0,.23,.083,w,.12,.087)
S.map(s=>{let e=G(p,s*w/2,0,0,H);P(e,d,pewEnd,.09,.016);C(e,d,-.29,1.06,0,.083,.027,.11);O(e,b,-.29,1.14,0,.045,.07,.045,8);[.22,.59].map(y=>[-.21,.15].map(x=>{let st=ms(e,oct1,b,[x,y,0]);st.scale.set(.019,.019,.079);st.castShadow=!1}))})
},
debris=(p:Gr,m:Mt,rn:()=>N)=>{
let[c,,,,,d]=mt(m)
S.map(s=>{
lp(260,i=>{
let x=(2.62+rn()*2.41)*s,z=(rn()-.5)*17-1.1,r=(.02+.22*rn()**4)*(abs(x)>4.8?1:.44)
if(hypot(abs(x)-3.48,z+9.8)<.68)return
let g=ms(p,oct1,i%3?c:m.rock,[x,0,z]);g.rotation.set(rn()*.55,tau*rn(),rn()*.53);g.scale.set(r*1.4,r*.63,r*.88);g.castShadow=!1
})
lp(21,()=>B(p,d,(3.87+rn()*.76)*s,.032,(rn()-.5)*16-.56,.25+rn(),.06,.05+.16*rn()).rotation.set(rn()*.2,tau*rn(),rn()*.19))
})
},
altar=(p:Gr,m:Mt,rn:()=>N)=>{
let[c,t,,b,a]=mt(m),r=G(p,0,1.38,-.46)
lp(4,i=>B(p,c,0,.095+i*.19,-.47-i*.22,9-.58*i,.19,3.14-i*.44,.03))
B(p,t,0,1.37,-1.2,3.9,1.3,1.39);[.82,1.91,2].map(y=>B(p,c,0,y,-1.2,4.24,.108,1.61,.016))
S.map(s=>{lp(3,i=>cn(G(p,s*(2.69+i*.41),.76-i*.19,-.44+i*.44),m,12,rn));cn(G(p,s*1.36,2.055,-1.14),m,10,rn);B(p,b,s*1.74,1.32,-.478,.098,1.13,.09)})
R(r,a,0,0,0,.41,.021);P(r,a,star,.04,.006);B(p,a,0,3.45,-1.3,.168,2.95,.17,.034);B(p,a,0,4.18,-1.3,1.72,.175,.17,.034);R(p,a,0,4.18,-1.3,.526,.038)
},
basilica=(p:Gr,gd:Gr,m:Mt,fw:WetFloor,clock:Clock,pr:Parish,eg=p)=>{
let[c,t,r,b,a,w]=mt(m),o=G(p),n=G(p),oFx=G(p),nFx=G(p),rn=rs(3173),vz=veilPier.z,gl=bm(m,'angel',0xe6ad82),rg=tint(gl,0xffffff),
win=(q:Gr,...d:N[])=>ln(G(q,d[0],d[1],d[5],d[6]),m,gl,d[2],d[3],d[4]),
lit=(host:Gr,...d:N[])=>PL(host,v(d),0xffac5c,23,9,1.75),
glow=(host:Gr,...d:N[])=>{fl(host,v(d),d[3],d[4],clock,d[5]);hl(host,[d[0],d[6],d[2]],0xff9239,d[7]??3.5,d[8]??.44)},
rose=(rt:Gr,rd:N)=>{
ms(rt,new Z.CircleGeometry(rd,24),rg);[.23,.26,.88,.93,1,1.044,1.08].map(k=>R(rt,k===.93?a:c,0,0,.07,k*rd,.078,24))
lp(16,j=>{let g=G(rt,0,0,0,[0,0,j*tau/16]);R(g,b,0,.57*rd,.13,.163*rd,.045,8).scale.set(.68,1.93,1);R(g,r,0,.31*rd,.15,.061*rd,.04,8);C(g,c,0,.56*rd,.155,.052,.041,.64*rd,6)})
},a0=-24.45,z0=-44.82,a1=-15.15,z1=-39.18,z2=-1.19,fr=G(o),rr=G(o,0,0,-36.5),sn=G(o,-15,0,-4.5,H),vs=G(o,0,0,vz),
dr=doorPair(p,m,0,2.42,4.7,tint(w,0x9a2316)),vh='varying vec2 p;varying float e;uniform float clock,'
o.userData.zone=o.userData.staticZone=oFx.userData.zone='basilicaExt';n.userData.zone=n.userData.staticZone=nFx.userData.zone='basilicaNave'
gl.color.multiplyScalar(2);rg.color.multiplyScalar(2.3);([[fw.stone,0,-18.25,30,36.5,0],[fw.slate,-19.875,-22.98,9.75,44,8.78],[fw.stone,-8.65,-42,12.7,5.96,2.18]]as const).map(([s,x,z,wd,d,h])=>{pv(gd,s,x,0,z,wd,d);h&&K(o,t,x,-h/2-.01,z,wd,h,d)})
;[[a0,z0,a0,z2,1],[a0,z0,-2.27,z0,1,1],[a1,-36.5,a1,z1],[a1,z1,-2.27,z1,0,1],[a0,z2,-15,z2,0,1]].map(([x,z,ax,az,f,i])=>rail(eg,m,[x,0,z],[ax,0,az],!!f,i?'interior':U))
AW(fr,t,30,E,2.42,4.7,3.18);W(rr,t,30,E);W(G(o,15,0,-18.25,H),t,36.5,E);AW(sn,t,5,E,1.96,3.4,2.76);A(sn,c,1.96,3.4,2.76,.32,.87,0);AW(vs,t,30,13.44,3.03,5.86,4.28);A(vs,c,3.03,5.85,4.28,.58,1.08,0)
;[fr,rr].map(e=>T(P(e,t,[-15,E,15,E,0,Q],.1),1/3.9,1/3.9));lp(5,i=>A(fr,i%2?b:c,2.42+i*.22,4.7,3.18+i*.22,.22,.94-i*.12,.15,12))
ms(fr,og(2.42,0,3.18),gl,[0,4.7,0]);B(fr,c,0,4.81,.07,5.6,.22,.69);cr(fr,m,gl);rose(G(rr,0,17.04,.19),3.82);altar(G(n,0,0,-34.4),m,rn)
lp(5,i=>{i-=2;win(rr,i*4.1,2.76,1.52,7.16-abs(i)*1.476,3.17)})
S.map(s=>{
rose(G(fr,0,13.88,.12*s,s<0?PI:0),4.02);pi(fr,m,s*entryPier.x,entryPier.z,4.7,.89)
K(fr,c,s*5.55,.052,1.9,1.45,.12,2.23);K(sn,c,s*2.12,1.7,0,.32,3.4,.87);pi(vs,m,veilPier.x*s,0,5.86);[.18,3.24].map(y=>B(sn,c,s*2.16,y,0,.42,.28,.99,.024));[6.7,11].map(x=>win(vs,s*x,1.64,1.62,4.64,2.73))
let zb=-4.5+s*2.12,sd=G(o,s<0?-15:13.36,0,-21.75,-s*H),sh=s<0?E:E+.84,sp=s<0?2:7,k0=G(o,sd.position.x,0,-sp/2,-s*H)
sc(G(o,-15.46,2.5,zb,-H),m);glow(oFx,-16.1,2.79,zb,.79,1.01,zb,3.15,2.67,.51);W(sd,t,29.5,sh);W(k0,t,sp,sh);s>0&&win(k0,-.45,2.77,1.85,6.4,3.84)
lp(5,i=>(s<0?[0,1]:[0]).map(f=>win(sd,(i-2)*5.5,3.22,2.12,6.4,3.84,f*-.04,f*PI)))
lp(5,i=>{let z=-10-i*6;pi(n,m,s*10.88,z,8.68,1.24);s>0&&A(G(n,0,0,z),c,10.3,8.65,11.37,.52,.78,0,14);if(i<4){A(G(n,s*10.88,0,z-3,1.57),c,2.63,8.68,4.43,.68,.96,0);[2,4].map(dz=>pew(G(n,s*11.95,0,z-dz),m,1.86))}})
})
let op={value:0},vl=ms(p,og(3.03,5.86,4.28),new Z.ShaderMaterial({
uniforms:{clock,opening:op,halfWidth:{value:3.03}},side:Z.DoubleSide,forceSinglePass:!0,transparent:!0,depthWrite:!1,
vertexShader:vh+'halfWidth;void main(){p=position.xy;e=min(halfWidth-abs(p.x),(1.-uv.y)*6.);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,position.z+.09*sin(p.x*4.5+clock+p.y*.72)*smoothstep(0.,.6,e),1.);}',
fragmentShader:`${vh}opening,halfWidth;\n${NG}\n#define S smoothstep\n#define V vec3\nvoid main(){vec2 u=p-vec2(0.,clock*1.54);float c=fbm(u*vec2(1.43,.77))-.5;u.x+=c*.64+.088*sin(u.y*.92+p.x);float s=fbm(u*vec2(3.4,.88)+c),k=noise(u*vec2(21.,2.3)+s*3.),h=s+.19*(k-.5)+.46*(exp(-max(e,0.)*3.)+exp(-p.y*1.44)),w=abs(p.x)-opening*(halfWidth+1.1)+.46+c+.13*sin(p.y);gl_FragColor=vec4(mix(V(.092,.011,.007),V(.85,.067,.007),S(.3,.78,h))+V(2.8,.68,.043)*S(.72,1.12,h)+V(1.55,.37,.043)*((1.-S(.006,.036,abs(h-.66)))*k+2.-2.*S(0.,.21,abs(w))),S(-.13,.02,w)*(.71+.29*S(.28,.83,h)));}`,
}),[0,0,vz]),tg=-1,ch=-1
vl.castShadow=vl.receiveShadow=!1;vl.renderOrder=4
sc(G(o,-15.035,2.62,-35.8,-H),m);glow(oFx,-15.68,2.91,-35.8,.86,1.1,11,3.27);lit(oFx,-15.89,3.28,-35.8);[[5.55,.112,1.79],[-11,0,-1.45,1],[10.65,0,-19],[7.56,0,-34.65]].map(([x0,y,z,u])=>(u?[1]:S).map(k=>{let x=x0*k,t0=z<-8?n:o,fx0=z<-8?nFx:oFx;br(G(t0,x,y,z),m);glow(fx0,x,y+1.4,z,1.05,1.34,z+x,y+1.77);cn(G(t0,x,y,z+.72),m,9,rn);lit(fx0,x,y+2,z)}))
batch(o);batch(n)
return(cm:Point)=>{
let{gates:gt,hero:hr}=pr,open=+gt.veil
dr[0].rotation.y=-(dr[1].rotation.y=ramp(0,1,pr.doorProgress)*H);dr.map(d=>d.visible=!gt.doors||doorVisible(d.position.x,hr,cm))
if(tg>=0&&tg!==open)ch=clock.value
tg=open;let k=ramp(0,.37,clock.value-ch);op.value=open?k:1-k;vl.visible=!(hr.z<vz&&cm.z>=vz-.12)&&op.value<1
}
},
makeChapel=(host:Z.Scene,m:Mt,clock:Clock)=>{
let[c,t,r,,,w]=mt(m),{width:W0,height:Y,length:L0}=hall,s0=G(host,0,0,0,0,[W0,Y,L0]),bd=G(s0),rn=rs(239),
fx:[N,N,N,Gr,((v:boolean)=>void)[]][]=[],lt:[Z.PointLight,N,N][]=[],src:XYZ[]=[],
pl=(x:N,z:N,rd:N)=>{let rt=G(s0),cbs:((v:boolean)=>void)[]=[];fx.push([x,z,rd,rt,cbs]);return{rt,cbs}},
inst=(build:(g:Gr)=>void,items:{fxIdx:N;mat:Z.Matrix4}[])=>{
 let proto=batch((()=>{let g=new Z.Group();build(g);return g})()),ims:Z.InstancedMesh[]=[],meta={list:ims,staticBounds:!0}
 for(let ch0 of proto.children){
  if(!(ch0 instanceof Z.Mesh))continue
  let im=new Z.InstancedMesh(ch0.geometry,ch0.material,items.length)
  im.castShadow=ch0.castShadow;im.receiveShadow=ch0.receiveShadow;im.frustumCulled=!1;im.userData.instGroup=meta
  items.forEach((it,i)=>im.setMatrixAt(i,it.mat));im.instanceMatrix.needsUpdate=!0
  s0.add(im);ims.push(im)
 }
 items.forEach((it,i)=>fx[it.fxIdx][4].push(v=>{for(let im of ims){im.setMatrixAt(i,v?it.mat:zeroMat);im.instanceMatrix.needsUpdate=!0}}))
},
mkMat=(x:N,y:N,z:N,ry=0)=>new Z.Matrix4().compose(new Z.Vector3(x,y,z),new Z.Quaternion().setFromAxisAngle(new Z.Vector3(0,1,0),ry),new Z.Vector3(1,1,1)),
pewItems:{fxIdx:N;mat:Z.Matrix4}[]=[],candleItems:{fxIdx:N;mat:Z.Matrix4}[]=[],pierItems:{fxIdx:N;mat:Z.Matrix4}[]=[],sconceItems:{fxIdx:N;mat:Z.Matrix4}[]=[],brazierItems:{fxIdx:N;mat:Z.Matrix4}[]=[],
fire=(p:Z.Object3D,x:N,y:N,z:N,sz:N,pw:N)=>{
let sd=src.length*87.17;src.push([x*W0,y*Y,z*L0]);fl(p,[x,y,z],sz*.83,sz*1.15,clock,sd);hl(p,[x,y+sz*.34,z],0xff792b,sz*3.33,.28)
lt.push([PL(s0,[x,y+.32,z],0xff923f,pw,10.8,1.7),pw*2.28,sd])
},e=G(bd,0,0,-11.5),gl=bm(m,'angel',0x9aafc4)
AW(e,t,19,13.5,2.56,4.21,3.28);T(pv(e,t,0,-.015,-10,5.6,20),.75,.855);[[2.55,.21,1.35,-.41],[2.77,.144,.48,.18],[2.92,.12,.655,.19],[3.05,.42,.53,.12],[3.47,.08,.69,.12],[3.55,.164,.53,.05]].map(([wd,tr,d,i])=>A(e,c,wd,4.21,wd+.72,tr,d,i,13))
S.map(s=>{
pi(e,m,s*3.14,.2,4.21,.83);B(e,t,s*2.8,2.1,-.54,.5,4.21,1.045);[.18,.49,3.85,4.04].map(h=>T(B(e,c,s*5.65,h,.08,4.67,.185,.52,.037),2,.27));[[4.8,2.1],[6.8,3.2],[8,3.4]].map(([x,h])=>{let a=G(e,s*x,0,.21);A(a,c,.65,5+h,1.5,.17,.32,0,6);S.map(k=>B(a,c,.72*k,4.45+h/2,0,.15,h+1.1,.24))})
lp(14,i=>{let p=G(e,2.45*s,0,-2-i*1.24);B(p,c,0,.29,0,.27,.58,.29);B(p,c,0,.59,0,.33,.16,.36);C0(p,r,.96,.19,.015,.67,4);if(i<13){B(p,r,0,.38,-.62,.065,.065,1.24);lp(5,j=>C(p,r,0,.32,-(j+1)*.21,.022,.011,.64,5))}})
let ai=G(bd,s*9.2,0,0,-s*H);W(ai,t,24,12);lp(5,i=>ln(G(ai,(i-2)*5,1.44),m,gl,1.04,3.24,1.58))
lp(4,i=>{
let z=i*5-7.5,ar=G(bd,s*cx,0,z,-s*H),fxIdx=fx.length;pl(s*7.17,z,2.12)
AW(G(ar,0,4.52),t,5,8.48,2.09,0,3.44);[[0,.18,.96],[.185,.083,1.1],[.28,.24,.8]].map(([q,tr,d])=>A(ar,c,2.04+q,4.52,3.44+q,tr,d,0))
pewItems.push({fxIdx,mat:mkMat(s*7.17,0,z-.755,PI)},{fxIdx,mat:mkMat(s*7.17,0,z+.755,PI)})
candleItems.push({fxIdx,mat:mkMat(s*(7.17-1.55),0,z,PI)})
});[.09,.31,1.12,7.06,7.2].map(h=>T(B(ai,c,0,h,.1,24,.16,.27),9,.25))
lp(22,i=>T(B(bd,c,s*2.72,.011,i-10.5,.155,.04,.993,.011),.19,.48));T(B(bd,w,s*3.35,9.79,0,9.1,.21,24),3,9).rotation.z=-s*.71
bays.map(z=>{let fxIdx=fx.length,{rt}=pl(s*cx,z,1.57);pierItems.push({fxIdx,mat:mkMat(s*cx,0,z)});if(abs(z)<10){sconceItems.push({fxIdx,mat:mkMat(s*(cx-.52),2.42,z,-s*H)});fire(rt,s*(cx-1.16),2.71,z,.82,22)}})
;[-9.8,8.57].map(z=>{let x=s*(z<0?3.48:4.98),fxIdx=fx.length,{rt}=pl(x,z,1.11);brazierItems.push({fxIdx,mat:mkMat(x,0,z)});fire(rt,x,1.41,z,1.1,25);S.map(k=>fl(rt,[x+k*.22,1.4,z+.055],.54,.76,clock,z+s+k))})
})
bays.map(z=>{let tr=G(bd,0,0,z);A(tr,c,5.56,4.52,6.4,.28,.44,0,14);A(tr,w,5.83,4.52,6.68,.41,.33,0,14);S.map(s=>S.map(dz=>sweep(tr,c,[s*5.73,4.42,0,.155,s*5.2,6.9,dz*.54,.134,s*3.2,9.27,dz*1.57,.113,0,10.96,dz*2.5,.099])))})
B(bd,w,0,12.5,0,20,.36,28);debris(bd,m,rn)
let rr=G(bd,0,0,11.5,PI),sn=tint(gl,0xbcc7d9),sm=bm(m,'sky',0xbad3ed,!1),sk=new Z.Color(0xadc2cf),sky=ms(s0,new Z.PlaneGeometry(47,26.46),sm,[0,3.55,-34.5])
sm.userData.dynamicMat=!0
W(rr,t,19,13);[-1,0,1].map(i=>ln(G(rr,i*3,i?1.95:3.15),m,sn,1.23,3.8,2.26))
let altFx=pl(0,10.6,2.91),altG=G(altFx.rt);altar(G(altG,0,0,9.34,PI),m,rs(173));batch(altG);altG.userData.staticZone='chapelAltar';bd.userData.staticZone='chapel'
inst(g=>pew(g,m,3.3),pewItems);inst(g=>cn(g,m,5,rn),candleItems);inst(g=>pi(g,m,0,0,4.52),pierItems);inst(g=>sc(g,m),sconceItems);inst(g=>br(g,m),brazierItems)
batch(bd);sky.castShadow=sky.receiveShadow=!1;PL(s0,[0,3.1,9.4],0xffac5a,39,10)
hl(s0,[0,1.3,-12.32],0x91c9ff,11,.39).scale.y=6;hl(s0,[0,.68,-17.6],0x9fcfff,14,.74).scale.y=4.7
let cpProps=chapelRetroProps(G(host),m,clock)
return{sources:src,update(tm:N,lg:N,cm:Point,hr:Point){
let x0=cm.x/W0,z0=cm.z/L0,dx=hr.x/W0-x0,dz=hr.z/L0-z0,q=dx*dx+dz*dz
fx.map(([ax,az,rd,rt,cbs])=>{let x=ax-x0,z=az-z0,u=clamp((x*dx+z*dz)/q,0,.93),vis=hypot(x-u*dx,z-u*dz)>rd+(rt.visible?0:.17);if(vis!==rt.visible){rt.visible=vis;for(let cb of cbs)cb(vis)}})
lt.map(([p,bs,sd])=>p.intensity=bs*(1+.09*sin(tm*12+sd)+.06*sin(tm*21-sd)));sm.color.copy(sk).multiplyScalar(.99+lg*1.7);cpProps(tm)
}}
}
export{E as eave,Q as ridge,cn as candles,br as brazier,sc as sconce,cr as cathedralRoof}
