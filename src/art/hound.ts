import*as T from'three'
import{clamp,randomSource as rs}from'../game/math.ts'
import{halo}from'../view/flame.ts'
import{tint,type Materials}from'./materials.ts'
import*as V from'./model.ts'
import{rig,skinBind}from'./rig.ts'

type N=number
type O=T.Group
type A=T.Material
type Q=string|N[]
type Fn=(v:N,i:N)=>N
const{abs,atan,cos:C,floor:fl,min,PI,sin:S}=Math,H=PI/2,U=[-1,1],q=1e3,G=V.group,L=V.link,F=T.Float32BufferAttribute,
 M=(d:Q,f?:Fn)=>{let a:N[]=[];if(Array.isArray(d))a=d.map(v=>v/q);else for(let i=0,c:N;i<d.length;)a.push(((c=d.charCodeAt(i++))>92?c-93:c*57+d.charCodeAt(i++)-3430)/q);return f?a.map(f):a},
 R=(n:N,f:(i:N)=>void)=>{for(let i=0;i<n;i++)f(i)},
 W=(p:O,m:A,d:Q,x=1,k=9,r?:N,f?:Fn)=>V.sweep(p,m,M(d,f),k,r,void 0,x),
 B=(p:O,m:A,d:string,sx=1)=>{let[x,y,z,a,b,c,s]=M(d);V.ball(p,m,[x*sx,y,z],[a,b,c],s*q)},
 hi=(p:O,m:A,d:Q,raw=0)=>{V.loft(p,m,raw?d as N[]:M(d),raw?10:12,(v,a,t)=>{v.x*=1+.034*S(a*4+t*15);v.z+=.006*S(a*3+t*32)},4).rotation.x=H}

// A broken lancet with a central diamond. The frame and the pane share their corners.
function lancet(p:O,glass:A,bronze:A,brass:A,crest:A,w:N,h:N,u:N,c:T.Color){
 const outline=[[-.46,0],[-.49,.43],[-.29,.56],[-.35,.68],[.18,1],[.24,.68],[.45,.46],[.38,0]],
  points=outline.map(([x,y]):V.XYZ=>[x*w,y*h,0]),r=.012*(h+.52),
  geo=new T.ShapeGeometry(V.polyShape(points)),uv=geo.attributes.uv,colors:N[]=[]
 R(uv.count,i=>{
  const x=uv.getX(i)/w,y=uv.getY(i)/h
  uv.setXY(i,u+.54*x,u===.5?.31+y*.682:.03+.72*y)
  colors.push(c.r,c.g,c.b)
 })
 geo.setAttribute('color',new F(colors,3));V.mesh(p,geo,glass)
 points.forEach((a,i)=>L(p,bronze,a,points[(i+1)%points.length],r,r,4))
 const top:V.XYZ=[.055*w,.72*h,0],base:V.XYZ=[0,.13*h,0]
 for(const edge of [points[1],points[6]]){
  L(p,bronze,edge,top,r*.66,r*.66,4)
  L(p,bronze,edge,base,r*.66,r*.66,4)
 }
 for(const joint of [points[1],points[6],top,base])V.mesh(p,new T.OctahedronGeometry(r*1.6),brass,joint)
 L(p,crest,[.18*w,h-.024,0],[.29*w,h*1.108,0],.018,.001,4)
}

export function hound(scene:T.Object3D,m:Materials,slot=0){
 const facets={flatShading:true},
  // Backstab raycasts identify the hide by its shared ash material.
  K=tint(m.armor,0x434057,{...facets,roughness:.24}),E=m.ash,
  J=tint(m.black,undefined,facets),Z=tint(m.bronze,undefined,facets),D=tint(m.horn,undefined,facets),
  b=rig(scene,[.214,.101,-.82],[.538,.772],.166,[.517,.797],[0,.096,-1.343]),{chest:ch,head:hd}=b,
  X=tint(D,0xe3c69c,{roughness:.51}),Y=tint(m.tape,0xffebbf,{...facets,roughnessMap:null,roughness:.61}),
  P=tint(E,0xffffff,{...facets,vertexColors:true}),glass=new T.MeshBasicMaterial({map:m.map('angel'),side:T.DoubleSide,vertexColors:true})
 glass.userData.dynamicMat=true
 V.batched(ch,g=>{
  hi(g,E,"#-=(=/9:%Q>#>%91(<>8>K9*+E?,?99A-U?7?J9V0,?)@#:.3?>S?7:<6<=T>(:48T=@=K:&:Z>0=R:B=7>5>*:J>X<A<J;%")
  let rg=rs(215),sd=M("=-?Q*I@9BXA-@H]=C?E1:AAE5D@D6]=->F8C?YAMG?H0]]?5&=?$@3C8G[4.]@&*<@*CZA#@DE%]@+.LB@H&?OD60,]?:3WA'E5E%D6GI]>>8&@EBYHS@Y5;]=?v@>B0KOH.BX"),
   sc='88aaffffc884fc6d42cc8464ffb36bffcb9fa4c0ffffc868f4794b'
  const collar=new T.TorusGeometry(.036,.011,3,6),chain=new T.TorusGeometry(.029,.0082,3,6)
  R(23,i=>{let a=i*2*PI/23,r=V.mesh(g,collar,Z,[.168*S(a),.06+.275*C(a),-1.115+.079*C(a)]);r.rotation.set(.28,i%2?.1:1.38,-a,'XZY');r.scale.x=1.35})
  U.map(s=>{
   W(g,D,"<N>H#K<9=J>N(%<K>2?S,K<U>Y>[/Q<D>O>D35c",s)
   // Diamond sections give each rib a raised outer edge and a narrow sternum.
   R(7,i=>{
    const z=-.714+i*.078,w=s*(.155+.087*S(1.61+i*.317)),y=.289-.011*i
    V.loft(g,X,[
     [-abs(w)*.82,.001,.001,z+.014],[-abs(w)*.58,.023,.021,z+.064,.77*w],
     [.011,.038,.026,z+.097,w],[y-.105,.045,.032,z+.086,.93*w],
     [y-.025,.034,.027,z+.045,.57*w],[y,.019,.017,z,s*.033]
    ],4)
   })
   R(19,i=>{let u=i/18,r=V.mesh(g,chain,Z,[s*(.18+.085*S(u*PI)),-.043-.283*S(PI*u),-.956+.822*u]);r.rotation.set(atan(1.08*C(PI*u)),H,i%2?1.31:.09,'XZY');r.scale.x=1.38})
   R(16,()=>{let z=-1308+rg()*1460,x=s*(78+rg()*53),e=-231-260*rg(),d=rg()*196-56;W(g,E,[x,64,z,25,x+s*47,-86,z+33,19,x,-120,z+68,14,x+15,e*.81,z+d,7,x-36,e,z+d-19,1],1,4,4)})
  })
  R(15,i=>{
   const z=-1.22+i*.097,y=.211+.103*S(.763+i*.202),s=i%2?1:-1
   V.loft(g,K,[
    [y-.116,.001,.001,z],[y-.085,.067,.075,z],[y+.022,.045,.092,z+.028,s*.028],
    [y+.13+.05*S(i*2),.001,.001,z+.164,s*.074]
   ],4)
  })
  ;[-1,1,0].map(s=>R(9,k=>{
   let[x,y,z,w,h,ln,u,ct]=sd.slice(k*8)
   if(!(s?x:!x))return
   if(k===5){if(slot===1)h=.425;if(slot===2)ln=.58}
   let p=G(g,s*x,y,z)
   p.rotation.set(-s*.31,-H+s*.34,-ln,'YXZ');p.rotateY(ct)
   lancet(p,glass,Z,m.brass,K,w,h,u,new T.Color('#'+sc.slice(k*6,k*6+6)))
  }))
 })
 let u=G(hd),j=G(hd),rg=rs(28)
 hi(u,D,"/%mk:H/9<M<7:A0,<Y<B:<1D<M<,:H4.<T<7:?7#=/<O:(8B>#=)9P9[>/=;9J<2>5=Z:8>6=J=6:C?G<4<-:H")
 hi(j,D,"/=xh<1/W<Ix<;1[<Gt<J6>='{<P94=?<7<C<2=O<O</=L<K<1f")
 B(j,J,"];#6(<OkACi");B(u,J,"]t5#<Rk@Ti")
 U.map(s=>{
  B(u,J,"<5=)/Ktlwf",s);B(u,J,"=H=X8P<7<7<Ii",s);B(u,m.eye,"=V=Z8.spyi",s)
  W(u,K,"<9=13We<W>/7As=Z>S9?~>(>5<-<;>9><>1i>T?%?*^",s,5,6)
  W(u,D,"=+<.6>k=Q<58Dw>C<E:R<1>,=0<L<C>7<S>Y_",s,5,5)
  W(j,Y,[52,-53,-671,4,76,-68,-425,12,101,-86,-208,19,122,-35,-72,26,141,-9,77,1],s,4,5)
  R(16,i=>{
   const z=-.676+i*.031,x=s*(.069+.03*(i/15)**2)
   if(i===2||i===11){
    V.loft(u,Y,[[-.111,.001,.001,z+.034,x*1.18],[-.042,.016,.019,z+.004,x*1.26],[.043,.024,.029,z,x],[.061,.004,.004,z,x*.71]],4)
   }else L(u,Y,[x,.032,z],[x*1.07,-.032-rg()*.036,z+.016],.014,.001,4)
   L(j,Y,[x*.84,-.054,z+.014],[x*.89,.003+rg()*.045,z+.007],.012,.001,4)
  })
  R(6,k=>{let z=-590+k*85,x=s*(49+41*rg()),l=132+130*rg();W(j,E,[x,-50,z,9,x,-110,z+18,6,x+14,-l*.92,z+11,4,x,-l,z+24,1],1,5,7)})
  R(4,k=>W(u,Z,"<<>F9-t<H?+9[<-<Y@0]^",s,6,void 0,(v,i)=>i%4===2?v+.058*k:v))
 })
 V.batch(u);V.batch(j)
 let tip=G(hd,0,.018,-.697),flare=halo(tip,[0,0,-.054],0xff7d28,1.14,3.4),tg=G(b.pelvis,0,.068,.097),ln=2.207,sp=ln/13,rad=(v:N)=>.1*(1-v)**1.7+.016
 let bd=V.batched(tg,g=>{
  let c:N[]=[];R(25,i=>{let v=i/24,r=rad(v)*(i%2?.94:1.12);c.push(v*ln,r,r,0)});hi(g,D,c,1)
  R(15,i=>{let v=i/15,z=v*ln,r=rad(v),x=(i%2?1:-1)*r*.53;L(g,D,[0,.43*r,z],[0,1.77*r,z+.17*(1-v*.57)],r*.67,.001,5);L(g,D,[x,0,z],[x*1.25,-2.2*r,z+.043],r*.23,.001,4)})
  L(g,D,[0,0,ln-.093],[0,.043,ln+.131],.032,.001,6)
 })
 let geo=(bd.children[0]as T.Mesh).geometry;tg.remove(bd)
 let vp=geo.attributes.position,ix:N[]=[],wt:N[]=[]
 R(vp.count,i=>{let v=clamp(vp.getZ(i)/sp,0,13),k=min(12,fl(v)),t=v-k;ix.push(k,k+1,0,0);wt.push(1-t,t,0,0)})
 let ts=skinBind(tg,geo,D,ix,wt),bn:T.Bone[]=[]
 R(14,i=>{let n=new T.Bone();if(i)n.position.z=sp;(i?bn[i-1]:ts).add(n);bn.push(n)})
 tg.updateWorldMatrix(true,true);ts.bind(new T.Skeleton(bn))
 let tt=G(bn[13],0,0,.104),tail={bones:bn,flare:halo(tt,[0,0,0],0xffab42,1.27,3.4),tip:tt}
 U.map((s,i)=>[i?b.right:b.left,b.legs[i]].map((l,f)=>{
  let th=G(l.upper),sn=G(l.lower),pw=G(l.end),a=-l.lower.position.y,y2=-l.end.position.y,h=f?.129:.103,k=f?.232:.04
  V.loft(th,E,M(":Nqs]<J<G=#<9<B6+<@<Y8CM)QS:RNJT><PJHNT=J<:=5>+uk",(v,n)=>n%3&&n>11&&n<21?h*v:n<7&&!(n%3)?v-a:v),10,(p,ag,v)=>{p.x+=.011*S(ag*4+v*8)},3)
  W(th,X,f?"{<V=8i=Rs<?<3=R9W:Tx<B3Z;,pt2?c<9":"{<V=8i=8s<?<3=89W:Tx<B3E;,pt2*c<9",s,7)
  B(sn,X,"]]]<Q<R<Tg")
  W(sn,E,"]<4]<7]:2<M<B]8$B&<5]EMM)<C]H.F2<.]M)]<8",1,7,11,(v,n)=>n%4===1&&n>9?-y2*v:n%4===2&&v?k*v:v)
  W(sn,X,"<.]]y<.B0F3kzEMM)<,~HVE/mrM)q}",s,6,9,(v,n)=>n%4===1&&v?-y2*v:n%4===2&&n<15&&v?k*v:v)
  L(sn,E,[0,-y2*.08,.028],[0,-y2*.58,k+.065],.019,.014,6);if(f)L(sn,X,[0,-y2*.59,k],[0,-y2*.524,k+.114],.046,.002,7)
  B(pw,E,"];5;%=$<V=Jh")
  ;[-1.46,-.52,.52,1.46].map(n=>{
   const x=n*.062,d=(f?.233:.287)-.056*abs(n)
   W(pw,E,"@*g;9<.I';-9Y</M):Q<>sM):H~p",1,6,5,(v,r)=>r%4?r%4===2&&r>7?v-d:v:x*v)
   V.loft(pw,X,[
    [-.101,.001,.001,-d-.02,x*1.15],[-.065,.016,.023,-d-.004,x*1.12],
    [-.04,.025,.041,.025-d,x],[-.028,.009,.015,.048-d,x]
   ],4)
  })
  ;[th,sn,pw].map(g=>{(g.children as T.Mesh[]).map(p=>{let d=p.geometry,c=(p.material===X?X:E).color,cs:N[]=[];R(d.attributes.position.count,()=>cs.push(c.r,c.g,c.b));d.setAttribute('color',new F(cs,3));p.material=P});V.batch(g)})
 }))
 b.root.userData.rigMeta={exclude:[ts]}
 return{model:{...b,weapon:{tip}},target:G(ch,0,.078,-.763),jaw:j,glass,flare,tip,tail}
}
