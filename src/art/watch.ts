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
 L=(p:O,m:E,d:Q,s=12,k=3,f?:(p:I,a:N,v:N)=>void)=>V.loft(p,m,M(d),s,f,k),
 W=(p:O,m:E,d:Q,x=1,s=9,r=0,f?:0|Fn,t?:Fn)=>V.sweep(p,m,M(d,t),s,r||void 0,f||void 0,x),
 Y=(p:O,m:E,d:Q)=>{let[y,b,h,s,t=b,z=0,r=0,x=0]=M(d);return V.cylinder(p,m,[x,y,z],b,t,h,s?s*q:16,r?H:0)},
 A=(p:O,m:E,d:Q,sx=1)=>{let[x,y,z,a,b=a,c=b,s]=M(d);V.ball(p,m,[x*sx,y,z],[a,b,c],s?s*q:10)},
 P=(p:O,m:E,d:Q,sx=1)=>{let[x,y,z,r,t,s]=M(d);return V.hoop(p,m,[x*sx,y,z],r,t,s?s*q:16)},
 K=(p:O,m:E,d:Q,sx=1)=>{let[a,b,c,x,y,z,r,e=r,s]=M(d);V.link(p,m,[a*sx,b,c],[x*sx,y,z],r,e,s&&s*q)},
 D=(p:O,m:E,d:string,sx=1)=>{let[x,y,z,w,h,k,v]=M(d);return V.box(p,m,[x*sx,y,z],[w,h,k],v)},
 R=(n:N,f:(i:N)=>void,a=0)=>{for(let i=a;i<n;i++)f(i)},
 // Plate coordinates and thickness are millimetres, like the loft profiles.
 plate=(p:O,m:E,xy:N[],depth:N,side=1,bevel=0)=>V.plate(p,m,M(xy,(v,i)=>i%2?v:v*side),depth/q,bevel/q)

export function watch(scene:F,m:Materials,choir:boolean){
 // Helmet and reliquary lights fade separately from the shared district materials.
 const source=choir?m.eye:m.aqua,lamp=source.clone(),medal=choir?m.candle.clone():null,halos:ReturnType<typeof halo>[]=[]
 lamp.userData.dynamicMat=true;if(medal)medal.userData.dynamicMat=true
 const metal=(base:Materials['iron'])=>tint(base,undefined,{flatShading:true}),
  I=metal(m.iron),E=metal(m.brass),Z=metal(m.bronze)
 let{black:J,hide:X,rubber:Q}=m,c=choir,
  o=rig(scene,[c?.185:.195,.531,-.012],[.365,.375],.1,[.462,.463],[0,.636,-.044]),{chest:ch,pelvis:pv}=o,
  F=tint(m.coat,c?0x246469:0xac7336,{roughness:c?1.71:.94,flatShading:true,side:2})
 B(ch,g=>{
  L(g,F,"/%4:3<s4S3O3/4;3Q5.4I3V6[5)428V5:48:85(3P;=3;2X=(2H2E",18,3,(p,a,v)=>{p.z+=.012*S(8*a-4*v)+.007*C(a*7+v*5);p.y+=.013*S(4*a+v*3)})
  if(c){
   let hd=B(o.head,h=>{
    L(h,F,".G5)402(0<453U{2D4.3[}5$4'42g6C3?3Mo8$1U292*8A_b2:",16,4,(p,a,v)=>{p.x+=.013*S(7*a+v);p.z+=.021*S(6*a-2*v)+.074*max(0,-C(a))**4})
    A(h,J,[0,137,-114,153,179,108,12])
    const mk=G(h,0,120,-170)
    L(mk,I,[-164,8,25,-45,-98,72,68,-30,-19,121,79,-18,49,129,92,0,111,132,82,0,183,5,9,0],12,4,
     (p,a)=>{p.z-=.021*max(0,-C(a))**7})
    // Recessed eye slits under a pitched brow. The jaw grille follows the chin taper.
    U.map(s=>{
     const e=G(mk,0,34,-119,-s*.43)
     plate(e,J,[9,3,124,40,92,-8,42,-30],25,s)
     plate(G(e,0,0,-14),lamp,[23,0,102,24,72,-5,40,-14],4,s)
     K(e,E,[6,8,-15,124,43,-14,16,6,4],s)
     K(mk,E,[0,156,-68,62,95,-90,8,6,4],s)
     K(mk,E,[62,95,-90,111,77,-58,6,4,4],s)
     K(mk,Z,[114,24,-53,45,-105,-96,13,4,4],s)
     R(3,i=>{let x=13+i*18;K(mk,J,[x,-31,-115+i*9,x*.58,-121+i*10,-108+i*6,8,4,5],s)})
     W(h,Z,"]7+.Tn365:.Lo3F2E/%i3-07.8r4'.M.6_",s)
    })
    K(mk,E,[0,156,-68,0,111,-109,4,9,4])
    K(mk,E,[0,111,-109,0,79,-108,9,13,4])
    K(mk,E,[0,79,-108,0,-24,-145,13,18,4])
    K(mk,I,[0,-24,-145,0,-153,-83,18,3,4])
    P(h,E,[0,134,110,222,14,18]);P(h,I,[0,134,110,250,10,18])
    R(5,i=>{
     const ray=G(h,0,134,110,[0,0,i*PI/9])
     K(ray,I,[0,202,0,0,247,9,12,32,4])
     K(ray,I,[0,247,9,0,i%2?319:366,44,32,0,4])
     K(ray,E,[0,218,-18,0,266,-12,12,0,4])
    },-4)
   },[.623,.682,.686],0,27)
   U.map(s=>halos.push(halo(hd,[.055*s,.157,-.29],0xff9434,.18,.61)))
   R(3,i=>{
    const y=451+i*42,r=312-i*54,d=219-i*9
    L(g,i===1?Z:I,[y,r,d,y+22,r-6,d-9,y+99,111,126],12,3,(p,a,v)=>{
     p.y+=(.065*C(a)-.044*C(a*2)-.031*C(6*a))*(1-v)
    })
   })
   R(23,i=>{let t=i/22,s=S(t*PI);P(g,E,[430*t-215,461-s*204,-180-60*s,18,3.8,8]).rotation.y=i%2?1.03:0})
   let ic=G(g,0,224,-244);P(ic,E,"]]]1Uf");R(8,i=>Y(G(ic,0,0,0,[0,0,T*i/8]),E,[44,15,i%2?37:88,4,1]));A(ic,medal!,"]]]tyng")
  }else{
   const cp=tint(I,0xf19550,{metalness:.43})
   const port=(p:O,r:N)=>{
    const k=r*.84,bar=r>100?14:10
    Y(p,I,[0,r,84,12,r,19,1])
    Y(p,J,[0,k,12,12,k,-24,1])
    Y(p,lamp,[0,r*.68,6,12,r*.68,-32,1])
    P(p,E,[0,0,-27,k,r*.15,12])
    R(12,i=>{let a=i*T/12,x=k*C(a),y=k*S(a);K(p,I,[x,y,-35,x,y,-52,10,10,6])})
    // Pointed window grille, carried into the side ports.
    U.map(s=>{
     const x=r*.35
     K(p,E,[x,-r*.68,-44,x,r*.34,-44,bar,bar,6],s)
     K(p,E,[x,r*.34,-44,0,r*.76,-44,bar,bar,6],s)
    })
    K(p,E,[-k,-r*.22,-44,k,-r*.22,-44,bar,bar,6])
   }
   const hl=B(o.head,h=>{
    L(h,cp,[-241,174,162,-151,218,211,51,224,228,161,189,186,222,99,97])
    Y(h,Z,[-148,226,34,12,230]);Y(h,Z,[163,201,21,12,190])
    Y(h,E,[222,105,29,12,93])
    R(12,i=>{
     const rib=G(h,0,0,0,i*T/12)
     K(rib,I,[0,161,179,0,170,206,11,11,6])
     K(rib,I,[0,-148,211,0,-148,243,12,12,6])
     if(i%2)K(rib,Z,[0,166,190,0,225,92,10,8,5])
    })
    port(G(h,0,0,-204),147)
    U.map(s=>port(G(h,196*s,0,0,-s*H),85))
    let v=G(h,-134,117,148,[.79,0,0]);Y(v,I,"u1V2Fm1N");Y(v,E,"2<1Wzc1P");W(h,Q,"3+294$1H58376@1I6I058#1I5/-%8P1I2&.$671H|/S4A1I",1,8,40,(_,u)=>1+.14*C(T*u*20))
   },[.675,.701,.688],0,124,-18)
   halos.push(halo(hl,[0,0,-.269],0x53ebff,.54,.4))
   L(g,I,[381,241,209,442,282,230,540,271,202,608,201,173,640,177,166],12,3,(p,a)=>{p.y-=.056*C(a)**2})
   R(2,i=>{
    let y=402+i*85,r=279-i*6,d=238-i*15
    L(g,cp,[y,r,d,y+46,r+7,d,y+116,r-63,d-40],12,3,(p,a)=>{p.y-=.06*C(a)**2})
    L(g,E,[y,r+4,d+4,y+14,r+6,d+4],12,3,(p,a)=>{p.y-=.06*C(a)**2})
    R(12,j=>{
     const a=T*j/12,b=y+34-60*C(a)**2
     K(g,I,[r*S(a),b,(d-5)*C(a),(r+18)*S(a),b,(d+16)*C(a),13,12,6])
    })
   })
   ;[581,608,626].map(y=>Y(g,E,[y,190,9,12,188,-22]))
   U.map(s=>{D(g,X,"3,4G.;1U8.1Hf",s).rotation.z=-s*.14;D(g,E,"3,4H.%2%1Ooc",s)})
   let d=G(g,74,313,-215,0,.77);Y(d,Z,[0,79,51,12,76,0,1]);Y(d,m.tape,[0,57,5,12,57,-26,1]);K(d,I,"]]0?1G1H0?b_")
   P(d,E,[0,0,-25,64,8,12])
   R(3,i=>W(g,m.trim,"]:,3Nm];Qlm]:J.3m]6C-Jm/I1S.Cm/Fh3*m]5N3Zm]:,3Nm",1,7,36,(a,v)=>1+.14*C(3*a-v*T*10),(v,k)=>k%4?k-17?k-21?v:v-i*.019:v-i*.018:v-.177-i*.021))
  }
 },[c?.771:.829,1,.778])
 B(pv,g=>{
  L(g,X,"0/4?3Iw493J");P(g,E,"]0T./~c").scale.x=1.31;K(g,E,"030T.-h0T.(b")
  ;[.65,-.65,1.54,-1.54,2.26,-2.26].map(a=>{let p=G(g,194*S(a),-10,151*C(a),a);D(p,X,"]]]}2Eoc");A(p,Z,"]0Lieebe")})
 })
 let hem=B(pv,g=>V.mesh(g,V.grid(36,10,(u,v,p)=>{
  let t=1-v,a=(2*u-1)*(2.87-.89*t),f=.023*C(12*a)+.012*S(19*a+u*4),fr=.061*S(39*u)+.029*S(131*u)+.014*S(292*u),l=(c?.721:.379)-.091*S(2.6*a+.8)
  p.set(S(a)*(.189+t*(.096+f)),-.01-l*t+fr*t**4,C(a)*(.139+t*(.074+f))+(c?.125:.034)*t**2+t*f)
 }),F)),
  tabs=c?U.map(s=>B(pv,g=>{
   V.mesh(g,V.grid(8,12,(u,v,p)=>{let t=1-v;p.set(.134*(u-.5)+.044*S(5*t)*t,-.68*t+t**4*.052*C(9*u),.042*t*S(t*6)-.055*t+.009*S(u*7))}),F)
   ;[-.06,.06].map(x=>W(g,Z,"]]]ch,N0Pb0P(A/Ub08&)/K`",1,5,9,0,(v,k)=>k%4?v:v+x))
  },[.76,1,1],104*s,-27,-131,[0,0,s*.181])):[],
  wl=tint(m.canvas,c?0x38414a:0x534234,{metalness:.015})
 wl.normalScale.setScalar(.47);L(pv,wl,".<2Db.L3V2L/M42331#4(3;",16,3,(p,a)=>{p.z+=.008*S(7*a+p.y*22);p.y+=.013*C(6*a)})
 U.map((s,n)=>{
  let a=n?o.right:o.left,l=o.legs[n];clothLimb(a,c?wl:F,!1,s,.71);clothLimb(l,wl,!0,s,.75)
  B(a.upper,g=>{
   if(c)R(4,i=>{
    const y=-191+54*i,r=129+i*4
    const rim=(p:I,t:N)=>{p.y+=.24*s*p.x-.027*C(t*4)*Math.min(1,Math.hypot(p.x,p.z)*10)}
    L(g,I,[y,r,r*1.13,y+41,r-9,r+2,y+103,80,90,...(i===3?[y+134,6,7]:[])],12,3,rim)
    L(g,i===3?E:Z,[y,r+3,r*1.13+3,y+12,r+1,r*1.13],12,3,rim)
   })
   else{
    L(g,X,".F3+3-0D3.3;2329282Dii");Y(g,Z,".A3/zm30")
    Y(g,Z,[46,131,102,12,72]);Y(g,E,[0,136,14,12,131])
   }
  },[.721,.91,.726])
  B(a.lower,g=>{L(g,I,"+&1Y1Z,:2#2'.R2128/0262;",18);[-331,-291,-122].map(y=>Y(g,Z,[y,y>-200?76:57,14,18]))})
  B(a.end,g=>{
   A(g,X,"]]v252E2/")
   R(4,i=>{let y=(i-1.5)*.031,d=abs(i-1.7);W(g,c?I:X,"x]1Zr2%]0Hq1G0Z/Ro0K]/Zm030[0Fi",s,8,11,0,(v,k)=>k%4-1?k-10?k-18?v:v-.014*d:v+.006*d:v+y)})
   W(g,X,"0B1[1U|/Y1Qi{/Zt0:r0<g0$k",s,8,9)
  },[.79,.806,.841])
  B(l.lower,g=>{L(g,X,")%2)25]*F2-26],U282Ci.*2?2Mp.X2B2Gm",12,4);[-381,-193,-136].map(y=>{let r=y<-300?69:87;Y(g,I,[y,r,19,12,r,y<-300?0:17]).scale.z=1.16})})
  B(l.end,g=>{
   L(g,X,"/;2/3G/Z0.213J/Y0G2,3:0)~2*2I0N2=2,2;]",12,4);A(g,I,"]0$.>2-1L2:")
   L(g,Q,"/.2/3M/S/7253P/S/J243P/S",12,4,(p,t)=>{p.x*=1-.12*S(3*t)**2});Y(g,Q,[-101,69,8,12,68,-68]).scale.z=2.23
  })
 })
 let sh=G(o.right.end),ed=metal(m.steel);ed.emissiveIntensity=0;ed.emissive.set(0xff4c10);ed.userData.dynamicMat=true
 B(sh,g=>{
  Y(g,m.wood,"76wS;it");Y(g,I,"%G^3Xe1U");M("&6(Z3I@'D)EB").map(y=>Y(g,E,[y*q,32,29,10]));R(15,i=>{Y(g,X,[-387+i*34,29,32,9]).rotation.z=-.25})
  let b=G(g,0,1160)
  if(c){
   // Long thrusting point, back spur and a deeply undercut return hook.
   plate(b,ed,[-33,0,-48,184,-150,115,-98,226,-50,259,-61,346,18,530,
    45,327,143,311,136,286,169,297,221,174,192,179,210,145,143,34,
    157,174,115,222,64,192,30,127,26,0],32,1,2)
   plate(b,I,[-26,0,-35,303,14,456,25,310,127,277,171,221,96,250,35,213,15,0],54,1,2)
   U.map(s=>{
    P(b,E,[12,260,32*s,38,8,10])
    K(b,E,[12,318,30*s,12,413,30*s,11,1,4])
    K(b,E,[12,204,30*s,0,100,30*s,10,2,4])
   })
  }else{
   Y(b,I,"341V5Te1G")
   Y(b,ed,[389,56,286,5,0])
   U.map(s=>{
    plate(b,ed,[15,38,69,74,158,-8,124,151,43,231,27,212],26,s,2)
    plate(b,ed,[18,222,63,239,112,174,94,303,17,413],23,s,2)
    K(b,I,[17,127,0,127,63,0,28,0,4],s)
   })
   ;[12,58,232].map(y=>Y(b,E,[y,y>200?46:51,19,8]))
   R(7,i=>Y(g,m.trim,[921+i*22,38,23,8]))
  }
 })
 let tip=G(sh,0,1692),fl=halo(sh,[0,1.43,0],0xff4916,1.09,2.1)
 o.root.userData.rigMeta={exclude:[sh]}
 return{model:{...o,weapon:{tip,mesh:sh}},target:G(ch,0,399,-148),hem,tabs,adjust(y:N,w:N,light:N){
  if(sh.parent===o.right.end)sh.position.y=y
  ed.emissiveIntensity=4.2*w;fl.material.opacity=w;fl.visible=w>.01
  lamp.color.copy(source.color).multiplyScalar(light)
  if(medal)medal.color.copy(m.candle.color).multiplyScalar(light)
  for(const h of halos){h.material.opacity=light;h.visible=light>0}
 }}
}
