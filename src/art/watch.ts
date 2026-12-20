import type{Group as O,Material as E,Object3D as F,Vector3 as I}from'three'
import{halo}from'../view/flame.ts'
import{tint,type Materials}from'./materials.ts'
import*as V from'./model.ts'
import{clothLimb,rig}from'./rig.ts'

type N=number
type J=[N,N,N]
type Q=string|N[]
type Fn=(v:N,i:N)=>N
const{abs,cos:C,max,PI,sin:S}=Math,H=PI/2,U=[-1,1],q=1e3,T=V.tau,
 M=(d:Q,f?:Fn)=>{let a:N[]=[];if(Array.isArray(d))a=d.map(v=>v/q);else for(let i=0,c:N;i<d.length;)a.push(((c=d.charCodeAt(i++))>92?c-93:c*57+d.charCodeAt(i++)-2830)/q);return f?a.map(f):a},
 G=(p:F,x=0,y=0,z=0,r?:N|J,s?:N|J)=>V.group(p,x/q,y/q,z/q,r,s),
 B=(p:O,f:(g:O)=>void,s?:J,x=0,y=0,z=0,r?:N|J)=>V.batched(p,f,x/q,y/q,z/q,r,s),
 L=(p:O,m:E,d:Q,s=32,k=3,f?:(p:I,a:N,v:N)=>void)=>V.loft(p,m,M(d),s,f,k),
 W=(p:O,m:E,d:Q,x=1,s=9,r=0,f?:0|Fn,t?:Fn)=>V.sweep(p,m,M(d,t),s,r||void 0,f||void 0,x),
 Y=(p:O,m:E,d:Q)=>{let[y,b,h,s,t=b,z=0,r=0,x=0]=M(d);return V.cylinder(p,m,[x,y,z],b,t,h,s?s*q:16,r?H:0)},
 A=(p:O,m:E,d:Q,sx=1)=>{let[x,y,z,a,b=a,c=b,s]=M(d);V.ball(p,m,[x*sx,y,z],[a,b,c],s&&s*q)},
 P=(p:O,m:E,d:Q,sx=1)=>{let[x,y,z,r,t,s]=M(d);return V.hoop(p,m,[x*sx,y,z],r,t,s&&s*q)},
 K=(p:O,m:E,d:Q,sx=1)=>{let[a,b,c,x,y,z,r,e=r,s]=M(d);V.link(p,m,[a*sx,b,c],[x*sx,y,z],r,e,s&&s*q)},
 D=(p:O,m:E,d:string,sx=1)=>{let[x,y,z,w,h,k,v]=M(d);return V.box(p,m,[x*sx,y,z],[w,h,k],v)},
 R=(n:N,f:(i:N)=>void,a=0)=>{for(let i=a;i<n;i++)f(i)}

export function watch(scene:F,m:Materials,choir:boolean){
 // Helmet and reliquary lights fade separately from the shared district materials.
 const source=choir?m.eye:m.aqua,lamp=source.clone(),medal=choir?m.candle.clone():null,halos:ReturnType<typeof halo>[]=[]
 let{black:J,brass:E,bronze:Z,hide:X,iron:I,rubber:Q}=m,c=choir,
  o=rig(scene,[c?.185:.195,.531,-.012],[.365,.375],.1,[.462,.463],[0,.636,-.044]),{chest:ch,pelvis:pv}=o,
  F=tint(m.coat,c?0x246469:0xac7336,{roughness:c?1.71:.94}),
  pt=(p:O,r:N)=>{
   let k=r*.87;Y(p,Z,[0,r,85,28,r,22,1]);P(p,E,[0,0,-24,k,11]);A(p,m.glass,[0,0,-22,r*.78,r*.78,17]);A(p,lamp,[0,0,-32,r*.59,r*.59,10])
   R(12,i=>{let a=i*T/12;A(p,I,[k*C(a),k*S(a),-35,8,8,5,8])})
   U.map(s=>{let gr=G(p,0,0,0,[0,0,.58*s]);R(2,i=>Y(gr,Z,[0,7,r*(1.65-.24*abs(i)),7,7,-45,0,i*r*.405]),-1)})
  }
 B(ch,g=>{
  L(g,F,"/%4:3<s4S3O3/4;3Q5.4I3V6[5)428V5:48:85(3P;=3;2X=(2H2E",36,3,(p,a,v)=>{p.z+=.012*S(11*a-4*v)+.007*C(a*7+v*5);p.y+=.013*S(4*a+v*3)})
  if(c){
   let hd=B(o.head,h=>{
    L(h,F,".G5)402(0<453U{2D4.3[}5$4'42g6C3?3Mo8$1U292*8A_b2:",36,4,(p,a,v)=>{p.x+=.013*S(8*a+v);p.z+=.021*S(9*a-2*v)+.074*max(0,-C(a))**4})
    A(h,J,"]3</%3L4-2Xu");let mk=G(h,0,120,-170);L(mk,E,".0r}0=/,232&0G0G3)2+0F1U3,2F]3$352B]3D2)2+]4.`b]",14,4,(p,a)=>{p.z-=.023*max(0,-C(a))**7})
    U.map(s=>{
     let e=G(mk,54*s,36,-91,[0,-s*.4,s*.21]);A(e,J,"]]]1Zxsk");A(e,lamp,"]]0Kveeg");K(e,E,"0.l0S2(~0Tke",s)
     R(3,i=>{let x=(12+i*19)*s;K(mk,I,[x,-43,-112+i*8,x*.72,-112+i*10,-101+i*4,5])});W(h,Z,"]7+.Tn365:.Lo3F2E/%i3-07.8r4'.M.6_",s)
    })
    K(mk,E,"]2</2]0R.@hpb");R(5,i=>{let a=i*.348,x=S(a),y=C(a),t=i%2?288:366;K(h,Z,[x*212,134+212*y,110,t*x,134+y*t,154,25,1,5])},-4)
    P(h,E,"]392Z4Xm");P(h,Z,"]392Z5;f")
   },[.623,.682,.686],0,27)
   U.map(s=>halos.push(halo(hd,[.055*s,.157,-.29],0xff9434,.18,.61)))
   R(3,i=>{let y=451+i*42;L(g,F,[y,312-i*54,219,y+44,282-i*54,199,y+142,111,126],42,3,(p,a,v)=>{p.y+=(.065*C(a)-.044*C(a*2)+.018*S(7*a+i*.66))*(1-v);p.z+=.011*S(11*a+i)})})
   R(23,i=>{let t=i/22,s=S(t*PI);P(g,E,[430*t-215,461-s*204,-180-60*s,18,3.8,8]).rotation.y=i%2?1.03:0})
   let ic=G(g,0,224,-244);P(ic,E,"]]]1Uf");R(8,i=>Y(G(ic,0,0,0,[0,0,T*i/8]),E,[44,15,i%2?37:88,4,1]));A(ic,medal!,"]]]tyng")
  }else{
   let cp=tint(I,0xf19550,{metalness:.43}),hl=B(o.head,h=>{
    A(h,cp,"]]]4Z525%}");pt(G(h,0,0,-204),147);U.map(s=>{pt(G(h,196*s,0,0,-s*H),85);P(h,Z,"2D]]5&i",s).rotation.y=H;A(h,E,"224A.Numsg",s)})
    let v=G(h,-134,117,148,[.79,0,0]);Y(v,I,"u1V2Fm1N");Y(v,E,"2<1Wzc1P");W(h,Q,"3+294$1H58376@1I6I058#1I5/-%8P1I2&.$671H|/S4A1I",1,9,88,(_,u)=>1+.12*C(T*u*36))
   },[.675,.701,.688],0,124,-18)
   halos.push(halo(hl,[0,0,-.269],0x53ebff,.54,.4));L(g,cp,"8/514U9)5R5':A5P4D;K4C4'<24+3Y",36,3,(p,a)=>{p.y-=.056*C(a)**2})
   ;[581,608,626].map(y=>Y(g,E,[y,190,9,28,188,-22]));R(14,i=>{let a=T*i/14;A(g,E,[272*S(a),460-56*C(a)**2,230*C(a),10,10,10,8])})
   U.map(s=>{D(g,X,"3,4G.;1U8.1Hf",s).rotation.z=-s*.14;D(g,E,"3,4H.%2%1Ooc",s)})
   let d=G(g,74,313,-195,0,.77);Y(d,Z,"]2;1Xu28]^");Y(d,m.tape,"]2%bu2%0D^");K(d,I,"]]0?1G1H0?b_")
   R(3,i=>W(g,m.trim,"]:,3Nm];Qlm]:J.3m]6C-Jm/I1S.Cm/Fh3*m]5N3Zm]:,3Nm",1,8,84,(a,v)=>1+.14*C(3*a-v*T*22),(v,k)=>k%4?k-17?k-21?v:v-i*.019:v-i*.018:v-.177-i*.021))
  }
 },[c?.771:.829,1,.778])
 B(pv,g=>{
  L(g,X,"0/4?3Iw493J");P(g,E,"]0T./~c").scale.x=1.31;K(g,E,"030T.-h0T.(b")
  ;[.65,-.65,1.54,-1.54,2.26,-2.26].map(a=>{let p=G(g,194*S(a),-10,151*C(a),a);D(p,X,"]]]}2Eoc");A(p,Z,"]0Lieebe")})
 })
 let hem=B(pv,g=>V.mesh(g,V.grid(74,19,(u,v,p)=>{
  let t=1-v,a=(2*u-1)*(2.87-.89*t),f=.023*C(12*a)+.012*S(19*a+u*4),fr=.061*S(39*u)+.029*S(131*u)+.014*S(292*u),l=(c?.721:.379)-.091*S(2.6*a+.8)
  p.set(S(a)*(.189+t*(.096+f)),-.01-l*t+fr*t**4,C(a)*(.139+t*(.074+f))+(c?.125:.034)*t**2+t*f)
 }),F)),
  tabs=c?U.map(s=>B(pv,g=>{
   V.mesh(g,V.grid(8,12,(u,v,p)=>{let t=1-v;p.set(.134*(u-.5)+.044*S(5*t)*t,-.68*t+t**4*.052*C(9*u),.042*t*S(t*6)-.055*t+.009*S(u*7))}),F)
   ;[-.06,.06].map(x=>W(g,Z,"]]]ch,N0Pb0P(A/Ub08&)/K`",1,5,9,0,(v,k)=>k%4?v:v+x))
  },[.76,1,1],104*s,-27,-131,[0,0,s*.181])):[],
  wl=tint(m.canvas,c?0x38414a:0x534234,{metalness:.015})
 wl.normalScale.setScalar(.47);L(pv,wl,".<2Db.L3V2L/M42331#4(3;",28,3,(p,a)=>{p.z+=.008*S(9*a+p.y*22);p.y+=.013*C(6*a)})
 U.map((s,n)=>{
  let a=n?o.right:o.left,l=o.legs[n];clothLimb(a,c?wl:F,!1,s,.71);clothLimb(l,wl,!0,s,.75)
  B(a.upper,g=>{
   if(c)R(7,i=>{let y=-190+34*i,r=130-34*(i/6)**4;L(g,i%3?I:Z,[y,r,r*1.13,y+42,r-18,r-11],36,3,(p,t)=>{p.y+=.008*S(12*t)+.031*s*S(t)})})
   else{L(g,X,".F3+3-0D3.3;2329282Dii");Y(g,Z,".A3/zm30")}
  },[.721,.91,.726])
  B(a.lower,g=>{L(g,I,"+&1Y1Z,:2#2'.R2128/0262;",18);[-331,-291,-122].map(y=>Y(g,Z,[y,y>-200?76:57,14,18]))})
  B(a.end,g=>{
   A(g,X,"]]v252E2/")
   R(4,i=>{let y=(i-1.5)*.031,d=abs(i-1.7);W(g,c?I:X,"x]1Zr2%]0Hq1G0Z/Ro0K]/Zm030[0Fi",s,8,11,0,(v,k)=>k%4-1?k-10?k-18?v:v-.014*d:v+.006*d:v+y)})
   W(g,X,"0B1[1U|/Y1Qi{/Zt0:r0<g0$k",s,8,9)
  },[.79,.806,.841])
  B(l.lower,g=>{L(g,X,")%2)25]*F2-26],U282Ci.*2?2Mp.X2B2Gm",22,4);[-381,-193,-136].map(y=>{let r=y<-300?69:87;Y(g,I,[y,r,19,16,r,y<-300?0:17]).scale.z=1.16})})
  B(l.end,g=>{
   L(g,X,"/;2/3G/Z0.213J/Y0G2,3:0)~2*2I0N2=2,2;]",22,4);A(g,I,"]0$.>2-1L2:")
   L(g,Q,"/.2/3M/S/7253P/S/J243P/S",28,4,(p,t)=>{p.x*=1-.12*S(3*t)**2});Y(g,Q,"/221es20/S").scale.z=2.23
  })
 })
 let sh=G(o.right.end),ed=tint(m.steel,void 0,{emissiveIntensity:0});ed.emissive.set(0xff4c10)
 B(sh,g=>{
  Y(g,m.wood,"76wS;it");Y(g,I,"%G^3Xe1U");M("&6(Z3I@'D)EB").map(y=>Y(g,E,[y*q,32,29,10]));R(15,i=>{Y(g,X,[-387+i*34,29,32,9]).rotation.z=-.25})
  let b=G(g,0,1160)
  if(c){V.plate(b,ed,M(".>300$5)0+7-o:81M6X4(674T3F3Q1I3Q4$2?4L1I3Ru]0:]003N"),.037);V.plate(b,I,M("0C]0:63k90y62386.3Y5<j4Kn]"),.055);U.map(s=>P(b,E,[21,260,32*s,38,8]))}
  else{Y(b,I,"341V5Te1G");Y(b,ed,"7T2$6(b_");U.map(s=>{V.plate(G(b,0,0,0,s>0?0:PI),ed,M("qq3K2R3L5<2S4%2V3/s2X"),.024);K(b,ed,"o6[]2V4O]|^b",s)});R(7,i=>Y(g,m.trim,[921+i*22,38,23,8]))}
 })
 let tip=G(sh,0,1692),fl=halo(sh,[0,1.43,0],0xff4916,1.09,2.1)
 return{model:{...o,weapon:{tip}},target:G(ch,0,399,-148),hem,tabs,adjust(y:N,w:N,light:N){
  sh.position.y=y;ed.emissiveIntensity=4.2*w;fl.material.opacity=w;fl.visible=w>.01
  lamp.color.copy(source.color).multiplyScalar(light)
  if(medal)medal.color.copy(m.candle.color).multiplyScalar(light)
  for(const h of halos){h.material.opacity=light;h.visible=light>0}
 }}
}
