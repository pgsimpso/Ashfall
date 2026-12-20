import*as T from'three'
import{clamp,lerp,ramp,randomSource as rs}from'../game/math.ts'
import{halo}from'../view/flame.ts'
import{tint,type Materials}from'./materials.ts'
import*as M from'./model.ts'
import{rig}from'./rig.ts'

type N=number;type O=T.Object3D;type Mt=T.Material;type X=T.Vector3
const{abs,cos:C,max,min,sin:S,sqrt}=Math,{batched:K,group:G,tau}=M,P=tau/4,U=[-1,1],u=undefined
const{Color:Cl,DynamicDrawUsage:DU,InstancedMesh:IM,MeshStandardMaterial:Mat,Object3D:O3}=T,V=()=>new T.Vector3()
const D=(a:N[])=>a.map(v=>v/1e3),sn=(a:N,v:N)=>1+.11*S(5*a+v*2)+.046*C(9*a-v*6),R=(n:N,f:(i:N)=>void,a=0)=>{for(let i=a;i<n;i++)f(i)}
const W=(p:O,m:Mt,d:N[],n:N,r:N,s=1,f=0)=>M.sweep(p,m,D(d),n,r,f?sn:u,s),F=(p:O,m:Mt,d:N[],n:N,f?:(p:X,a:N,v:N)=>void,k=2)=>M.loft(p,m,D(d),n,f,k)
const Q=(p:O,m:Mt,...d:N[])=>{const[x,y,z,a,b,c]=D(d);M.ball(p,m,[x,y,z],[a,b,c],d[6])}
const J=(p:O,m:Mt,...d:N[])=>{const[y,z,r,t]=D(d);return M.hoop(p,m,[0,y,z],r,t,d[4],d[5])}
const Y=(p:O,m:Mt,...d:N[])=>{const[x,y,z,a,b,h]=D(d);M.cylinder(p,m,[x,y,z],a,b,h,d[6])}

export function keeper(sc:O,m:Materials,ck:M.Clock){
 const{ash:A,brass:B,bronze:Z,horn:H}=m,E=m.heart.clone(),eye=m.eye.clone(),bd=rig(sc,[.71,1.15,-.045],[1.05,1.095],.238,[1.05,.985],[0,1.28,-.245])
 const{root:rt,pelvis:pv,chest:ct,head:hd,right:rg,legs:lg}=bd,wl=(v:X)=>rt.worldToLocal(v)
 K(hd,g=>{
  const cg=F(g,tint(Z,0xffffff,{metalness:.59,roughness:.47,vertexColors:true}),[-53,606,-39,643,-7,650,36,645,85,577,164,522,285,465,450,412,690,370,780,352,824,347,892,326,956,246,989,141,995,0],80).geometry
  const c1=new Cl(0xb58c55),c2=new Cl(0x38665e),c=new Cl(),po=cg.attributes.position,cs=po.clone(),a=po.array
  for(let i=0;i<a.length;i+=3){const x=a[i],y=a[i+1],z=a[i+2];c.copy(c1).lerp(c2,ramp(.24,1.82,S(x*22+z*9)+S(z*16-y*9)+.38*C(58*x+y*34))).multiplyScalar(.76+.19*C(14*y)).toArray(cs.array,i)}
  cg.setAttribute('color',cs);F(g,m.black,[780,10,730,301,350,384,120,495,-52,607],48)
  ;[[-31,632,22],[45,627,16],[144,534,26],[182,513,9],[762,359,14],[806,357,16],[974,214,26],[1e3,142,35]].map(([y,r,t])=>J(g,B,y,0,r,t,48,P))
  R(12,i=>{
   const p=G(g,0,0,0,i*tau/12)
   U.map(s=>W(p,B,[106,170,510,17,86,395,416,14,68,615,370,13,46,703,361,11,0,750,366,8],5,11,s))
   M.links(p,B,[[0,.258,.474,0,.56,.394,.011,.013,6],[-.045,.465,.421,.045,.465,.421,.012,.012,6]])
   J(p,B,611,389,33,8,10,-.18);[-94,0,94].map(x=>Q(p,B,x,85,574,17,18,21,7))
  })
  J(g,Z,1115,0,132,43,22);J(g,B,1115,0,123,18,22);Y(g,m.iron,0,190,-157,41,54,690);Q(g,B,0,-164,-157,100,139,100);J(g,E,-180,-157,93,7,24,P)
 })
 K(ct,g=>{
  F(g,A,[-210,100,120,0,-85,365,225,0,116,368,214,0,250,156,120,46,530,95,82,112,865,91,110,144,1120,144,127,110,1390,79,92,-97],28,(p,a,v)=>{p.x*=sn(a,v)},4)
  U.map(s=>{
   W(g,H,[0,1060,45,127,250,1070,28,102,530,1157,0,85,727,1150,-45,159],12,11,s,1)
   W(g,H,[0,390,97,83,250,820,145,91,430,1018,150,75,700,1173,-18,69],8,10,s,1)
   R(7,i=>{
    const y=384+i*105,w=246+174*S(i*.368),d=224+i*21
    W(g,Z,[0,y+85,182,61,w*.73,y+90,203,46,w,y,37,39,w*.9,y-47,-d*.64,34,w*.57,y-61,-d,27,21,y+67,-d,26],8,18,s,1);Q(g,B,s*38,y+67,-d,42,43,43,8)
   })
   R(4,i=>{const y=170-i*51;W(g,m.hide,[0,y,190,43,379,y-30,0,56,203,y-97,-237,57,0,y-165,-253,35],8,11,s)})
  })
  M.link(g,Z,[0,.32,-.231],[0,1.09,-.355],.032,.059);R(6,j=>Q(g,H,0,190+j*109,177+j*14,124,70,69,8))
  J(g,B,356,-310,123,27);Q(g,E,0,356,-310,85,104,78);Q(g,eye,0,356,-356,61,75,59)
 })
 const cl=halo(hd,[0,-.16,-.158],0xff9c36,.87,.93),hr=halo(ct,[0,.356,-.443],0xff9126,1.26,.92)
 const wx=new Mat({color:0xffdfb7,roughness:.68,emissive:0x642308,normalMap:m.coat.normalMap}),wk:M.XYZ[]=[]
 let q=rs(319)
 K(ct,g=>U.map(s=>{
  const x=s*753
  Q(g,Z,x,1198,-40,385,123,346)
  F(g,wx,[1124,372,341,1207,397,346,1266,402,357,1320,314,296,1350,0,0],72,(p,a,v)=>{
   p.x+=x/1e3;p.y+=.079*s*S(a)+.036*S(9*a)+.013*S(19*a);if(!v)p.y-=.08*C(a*11)**8;p.z-=.04;p.z+=.012*C(16*a+2*v)
  },3)
  R(26,j=>{
   const a=tau*j/26,d=367*S(a),v=x+d*1.08,z=334*C(a)-40,y=1250+79*s*S(a),h=137+550*q()**2
   W(g,wx,[x+d,y,z,41,x+d*1.07,y-87,z,34,v,y-.7*h,z,11,v,y-h,z,4],6,8);Q(g,wx,v,y-h+10,z,11,17,11,6)
  })
  R(13,j=>{
   const a=j*2.4,r=85*sqrt(j),c=x+r*S(a),z=r*C(a)-40,y=1238+.29*(c-x)*s,h=228+360*q()+94*(1-j/12),w=35+24*q(),t=y+h
   Y(g,wx,c,y+h*.5,z,w*1.27,w,h,10);R(4,i=>{const d=22+q()*94;Q(g,wx,c+w*S(a+i*1.6),t-d,z+w*C(a+i*1.6),19,d+19,18,6)})
   Y(g,m.black,c,t+22,z,7,6,67,5);if(j-4&&j-8)wk.push(D([c,t+35,z])as M.XYZ)
  })
 }))
 const gl=U.map(s=>halo(ct,[s*.753,1.732,-.231],0xff9229,1.42,.47)),fl=new IM(new T.ConeGeometry(.026,.127,7).translate(0,.051,0),m.candle,wk.length),fm=fl.instanceMatrix,fp=new O3()
 fm.setUsage(DU);ct.add(fl)
 const px=new Uint8Array(221184);q=rs(613)
 R(576,j=>R(96,i=>{
  const x=abs(i-48),y=abs(j%144-72),w=.53+.47*q(),[r,g,b]=x>41||abs(x-36)<1.4||abs(x+y*.51-29)<2||abs(x+y-11)<2||x<2&&y<48||y<2&&x<21||abs(x+y-20)<1?[239,186,82]:[49,72,79]
  px.set([r*w,g*w,b*w,j>576-(8+86*(x/48)**2+21*C(i*.58)+11*S(i*1.13))?0:255],(j*96+i)*4)
 }))
 const mt=new Mat({map:Object.assign(new T.DataTexture(px,96,576,u,u,u,u,u,T.LinearFilter,T.LinearMipmapLinearFilter),{colorSpace:T.SRGBColorSpace,generateMipmaps:true,needsUpdate:true}),side:T.DoubleSide,alphaTest:.53,roughness:.79,normalMap:m.canvas.normalMap,metalness:.25})
 const kn=V(),pt=V(),an=V(),pn=[-1,1,0].map(s=>[s,M.mesh(rt,M.grid(14,30,(x,y,p)=>p.set(x,y,0)),mt).geometry]as const)
 ;[bd.left,rg,...lg].map((L,n)=>{
  const q=G(L.upper),l=G(L.lower),e=G(L.end),k=n%2*2-1,f=n<2,b=f?1095:985,r=f?113:145
  W(q,H,[0,70,0,r*1.21,0,-120,0,r*1.34,37,-330,27,r,41,-640,65,r*.72,25,-840,22,r*.66,0,-1050,0,r],11,14,k,1)
  W(q,A,[0,-40,-80,76,76,-260,-87,r*.46,35,-540,-24,r*.31,38,-920,-66,21],6,8,-k);Q(q,A,0,-1050,0,r*1.15,r*1.27,r*1.18,11)
  U.map(s=>{const x=k*s;Q(q,H,x*r*.72,-1050,0,r*.68,r,r*.88,10);W(l,s<0?H:A,[43,31,0,r*.71,66,-122,21,r*.68,66,-370,s*61,r*.53,42,-740,s*48,r*.39,14,127-b,0,r*.47,22,-b,0,r*.58],9,12,x,1)})
  R(3,j=>{J(q,Z,-116-j*72,13,r*(1.36-j*.08),19,12,1.44+j*.15).rotation.y=k*.12})
  R(4,i=>{const x=k*(i-1.5)*33;W(l,H,[x,-30,-74,38,x+30,-410,-63,22,x*.47,-840,-49,18,x,-b,-54,23],5,8)})
  if(f){
   Q(e,H,0,-93,-16,143,211,102,14)
   R(4,j=>{
    const d=j-1.5,x=k*d,t=1-.35*abs(d),y=-250-t*40,h=487+t*230,p=[88,y,-43]
    W(e,A,[34,15,24,44,74,-140,-26,41,...p,51],7,7,x);Q(e,H,x*88,y,-43,51,64,51,8)
    k<0?W(e,H,[...p,46,131,-399,-80,39,163,-474,-130,46,153,53-h,-145,32,119,-h,-76,2],7,13,x,1):W(e,H,[...p,47,94,-325,-160,43,87,-267,-251,36,64,-150,-215,7],7,10,x)
   })
   W(e,H,[83,-60,-21,65,180,-110,-108,54,193,-190,-200,43,107,-243,-263,6],8,9,-k,1);[86,150].map(y=>J(l,Z,y-b,0,99,23,13,1.56))
  }else{
   Q(e,A,0,-18,8,128,131,172,12)
   R(2,i=>{const z=-450+abs(i)*72;W(e,H,[60,37,-55,65,112,-40,-184,76,135,-83,z+77,53,171,-158,z,3],8,9,i,1)},-1)
   W(e,H,[0,15,74,70,0,-36,182,55,0,-150,261,5],7,7)
  }
  ;[q,l,e].map(M.batch)
 })
 const sk=G(rg.end,0,-.19,-.14),tip=K(rt,g=>{
  Q(g,Z,0,0,0,328,331,328,24);F(g,Z,[5,337,138,297,257,198,310,121,372,121,383,2],28)
  ;[[-179,272],[15,338],[121,302],[293,151],[371,124]].map(([y,r])=>J(g,B,y,0,r,19,24,P))
  R(12,i=>{const f=G(g,0,0,0,i*tau/12);Q(f,B,0,-82,319,35,35,32,7);M.link(f,B,[0,.12,.304],[0,.286,.157],.012);Q(f,E,0,65,324,14,22,11,6)})
  J(g,Z,443,0,85,29)
 })
 const h=(3-.474)/19,ch=new IM(new T.TorusGeometry(.052,.021,6,12),Z,19),cm=ch.instanceMatrix,qs=[...Array(49)].map(V),ar=new Float32Array(49),ax=V(),up=V().setY(1),bw=V(),o=new O3()
 cm.setUsage(DU);ch.castShadow=ch.receiveShadow=true;rt.add(ch);o.scale.y=(h+.044)/.104
 const swing=(g:X)=>{
  const s=wl(sk.getWorldPosition(qs[0])),e=tip.position.copy(g),l=s.distanceTo(e)
  l>3&&e.lerp(s,1-3/l);bw.set(-.09,-.38,.15).multiplyScalar(ramp(.32,1.8,l)*(1-ramp(1.8,3,l)))
  R(49,i=>{const t=i/48,p=qs[i].lerpVectors(s,e,t).addScaledVector(bw,4*t*(1-t));p.y=max(.059,p.y);ar[i]=ar[i-1]+p.distanceTo(qs[i-1])},1)
  let j=1
  const f=(d:N,p:X)=>{
   if(d<0)return p.set(s.x-.13*min(1,-d),max(.07,s.y+d),s.z+.19*ramp(0,.19,-d)+max(0,-d-max(0,s.y-.07)))
   while(j<48&&ar[j]<d)j++
   p.lerpVectors(qs[j-1],qs[j],clamp((d-ar[j-1])/max(1e-4,ar[j]-ar[j-1])))
  }
  const L=ar[48]-.474,k=19*h-L
  R(19,i=>{
   f((i+.5)*h-k,o.position);f((i+1)*h-k,ax);o.quaternion.setFromUnitVectors(up,ax.sub(o.position).normalize());i%2&&o.rotateY(P);o.updateMatrix()
   // The ring and its wire both need clearance when a slack link falls on its side.
   if(o.position.y<.13){
    const m=o.matrix.elements, radius=Math.hypot(m[1],m[5])
    m[13]=max(m[13],.052*radius+.021*Math.hypot(radius,m[9]))
   }
   ch.setMatrixAt(i,o.matrix)
  })
  f(L,ax);tip.quaternion.setFromUnitVectors(up,ax.sub(e).normalize());cm.needsUpdate=true;ch.computeBoundingSphere()
 }
 const target=G(ct,0,.612,-.32),animate=(t:N,p:N,q:N,life=1)=>{
  E.color.copy(m.heart.color).multiplyScalar(life);eye.color.copy(m.eye.color).multiplyScalar(life)
  cl.material.opacity=life*(.39+.61*q);hr.material.opacity=life*(.65+.21*S(t*4)+.14*q);wx.emissiveIntensity=life*(.73+q*1.7);gl.map(l=>l.material.opacity=life*(.65+.35*q))
  fl.visible=life>0
  if(fl.visible){
   wk.map((w,i)=>{const a=ck.value*14+i*4.32;fp.position.set(...w);fp.rotation.z=.145*S(a);fp.scale.setScalar(life*(1+.213*S(a*1.32)+q*.72));fp.updateMatrix();fl.setMatrixAt(i,fp.matrix)})
   fm.needsUpdate=true
  }
  pn.map(([s,g])=>{
   const o=g.attributes.position,b=s?-1:1,z=s?min(-.328,wl(lg[s<0?0:1].lower.getWorldPosition(kn)).z-.22):.435+p*.58
   wl(ct.localToWorld(an.set(.446*s,1.243,.305*b)))
   R(31,j=>{
    const v=j/30,f=(s?2.793:3.613)*v,y=an.y-f,w=ramp(.108,.6,v),d=max(0,.05-y),x=.342*s+life*(.091+p*.209)*S(t*3.7-v*5+s)*v
    R(15,i=>{
     const k=i/14-.5,a=k*(s?.273:.618),c=.024*S(k*17+v*11)+.023*C(k*8-v*8)
     pt.set(.446*s+a,1.243-f,b*(.305+.195*ramp(0,.31,v)+c)).applyQuaternion(ct.quaternion).add(ct.position).applyQuaternion(pv.quaternion).add(pv.position)
     o.setXYZ(j*15+i,lerp(pt.x,x+a+.32*s*d,w),max(.046,lerp(pt.y,y+.04*C(i*7)*v**4,w)),lerp(pt.z,z+b*(c+d)+life*v*.034*S(t*4-v*9),w))
    })
   })
   o.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere()
  })
 }
 return{...bd,weapon:{tip,socket:sk,swing},target,animate}
}
