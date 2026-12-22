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
const Q=(p:O,m:Mt,...d:N[])=>{const[x,y,z,a,b,c]=D(d);M.ball(p,m,[x,y,z],[a,b,c],d[6]??10)}
const J=(p:O,m:Mt,...d:N[])=>{const[y,z,r,t]=D(d);return M.hoop(p,m,[0,y,z],r,t,d[4]??12,d[5])}
const Y=(p:O,m:Mt,...d:N[])=>{const[x,y,z,a,b,h]=D(d);M.cylinder(p,m,[x,y,z],a,b,h,d[6]??10)}
// Hammered diamond bosses, sized in the same millimetres as the loft profiles.
function boss(p:O,m:Mt,y:N,z:N,w:N,h:N,d:N,pitch=0){
 const o=M.mesh(p,new T.OctahedronGeometry(1),m,[0,y/1e3,z/1e3])
 o.scale.set(w/1e3,h/1e3,d/1e3);o.rotation.x=pitch
}

export function keeper(sc:O,m:Materials,ck:M.Clock){
 const facet=(mat:T.MeshStandardMaterial,color?:N)=>tint(mat,color,{flatShading:true})
 const A=facet(m.ash),B=facet(m.brass),Z=facet(m.bronze),H=facet(m.horn,0xb8a68c),iron=facet(m.iron,0x777779)
 const E=m.heart.clone(),eye=m.eye.clone(),bd=rig(sc,[.71,1.15,-.045],[1.05,1.095],.238,[1.05,.985],[0,1.28,-.245])
 E.userData.dynamicMat=eye.userData.dynamicMat=true
 const{root:rt,pelvis:pv,chest:ct,head:hd,right:rg,legs:lg}=bd,wl=(v:X)=>rt.worldToLocal(v)
 K(hd,g=>{
  const cg=F(g,tint(Z,0xffffff,{metalness:.59,roughness:.47,vertexColors:true}),[-53,606,-39,643,-7,650,36,645,85,577,164,522,285,465,450,412,690,370,780,352,824,347,892,326,956,246,989,141,995,0],16).geometry
  const c1=new Cl(0xb58c55),c2=new Cl(0x32766b),c=new Cl(),po=cg.attributes.position,cs=po.clone(),a=po.array
  for(let i=0;i<a.length;i+=3){const x=a[i],y=a[i+1],z=a[i+2];c.copy(c1).lerp(c2,ramp(-1.5,.88,S(x*22+z*9)+S(z*16-y*9)+.38*C(58*x+y*34))).multiplyScalar(.76+.19*C(14*y)).toArray(cs.array,i)}
  cg.setAttribute('color',cs);F(g,m.black,[780,10,730,301,350,384,120,495,-52,607],16)
  // Stepped iron belts with recessed channels and a brass lip.
  F(g,iron,[34,638,53,645,65,627,117,568,125,569,151,536],16)
  F(g,iron,[749,355,765,379,782,366,815,368,834,374,841,340],16)
  ;[[-31,632,22],[45,627,16],[144,534,19],[182,513,9],[762,359,14],[829,362,12],[974,214,26],[1e3,142,35]].map(([y,r,t])=>J(g,B,y,0,r,t,16,P))
  R(16,i=>{
   const p=G(g,0,0,0,i*tau/16)
   boss(p,B,94,595,88,51,21,-.84);boss(p,Z,795,367,50,27,17)
   if(i%2){
    W(p,iron,[0,164,522,35,0,417,429,21,0,726,369,26,0,863,341,32,0,964,238,18,0,1002,138,10],6,10)
    boss(p,B,896,339,39,144,36,-.14)
    return
   }
   // Each pair of lancet mouldings springs from the adjacent corner ribs.
   U.map(s=>W(p,B,[188,174,481,19,147,406,395,15,119,596,363,16,76,678,359,15,0,748,366,10],5,8,s))
   boss(p,iron,451,418,69,199,25,-.26);boss(p,B,473,439,36,106,22,-.24)
   J(p,B,624,387,32,9,8,-.18)
  })
  J(g,Z,1113,0,132,43,12);J(g,B,1113,0,123,18,12);Y(g,iron,0,190,-157,41,54,690);Q(g,B,0,-164,-157,100,139,100);J(g,E,-180,-157,93,7,12,P)
 })
 const skeleton=(g:O)=>{
  F(g,A,[-210,100,120,0,-85,365,225,0,116,368,214,0,250,156,120,46,530,95,82,112,865,91,110,144,1120,144,127,110,1390,79,92,-97],12,(p,a,v)=>{p.x*=sn(a,v)},4)
  U.map(s=>{
   W(g,H,[0,1060,45,127,250,1070,28,102,530,1157,0,85,727,1150,-45,159],12,11,s,1)
   W(g,H,[0,390,97,83,250,820,145,91,430,1018,150,75,700,1173,-18,69],8,10,s,1)
   R(7,i=>{
    const y=384+i*105,w=246+174*S(i*.368),d=224+i*21
    W(g,Z,[0,y+85,182,61,w*.73,y+90,203,46,w,y,37,39,w*.9,y-47,-d*.64,34,w*.57,y-61,-d,27,21,y+67,-d,26],6,12,s,1);Q(g,B,s*38,y+67,-d,42,43,43,8)
   })
   R(4,i=>{const y=170-i*51;W(g,m.hide,[0,y,190,43,379,y-30,0,56,203,y-97,-237,57,0,y-165,-253,35],8,11,s)})
  })
  M.link(g,Z,[0,.32,-.231],[0,1.09,-.355],.032,.059);R(6,j=>Q(g,H,0,190+j*109,177+j*14,124,70,69,8))
  J(g,B,356,-310,123,27);Q(g,E,0,356,-310,85,104,78);Q(g,eye,0,356,-356,61,75,59)
 }
 const cl=halo(hd,[0,-.16,-.158],0xff9c36,.87,.93),hr=halo(ct,[0,.356,-.443],0xff9126,1.26,.92)
 const wx=new Mat({color:0xffdfb7,roughness:.68,flatShading:true,emissive:0x642308,normalMap:m.map('grain-n')}),wk:M.XYZ[]=[]
 wx.userData.dynamicMat=true
 let q=rs(319)
 const brazier=(g:O,s:N)=>{
  const x=s*753,cup=G(g,x/1e3,1.19,-.04,[0,0,.19*s],[1,1,.89])
  F(cup,iron,[-155,0,-131,205,-114,234,-94,229,-18,364,32,390,65,389,81,370],12)
  J(cup,Z,-113,0,233,15,12,P);J(cup,Z,28,0,388,16,12,P)
  R(12,i=>{
   const fin=G(cup,0,0,0,i*tau/12)
   W(fin,Z,[0,-114,229,26,0,-23,361,31,0,26,394,26],5,4)
   boss(fin,iron,89,397,66,i%2?139:212,33,.14)
   boss(fin,Z,98,424,27,66,16,.14)
  })
  F(g,wx,[1184,343,303,1226,391,346,1266,402,357,1320,314,296,1350,0,0],16,(p,a,v)=>{
   p.x+=x/1e3;p.y+=.079*s*S(a)+.026*S(5*a)+.013*S(7*a);if(!v)p.y-=.06*C(a*3)**8;p.z-=.04
  },3)
  R(16,j=>{
   const a=tau*j/16,d=367*S(a),v=x+d*1.08,z=334*C(a)-40,y=1250+79*s*S(a),h=137+550*q()**2
   W(g,wx,[x+d,y,z,41,x+d*1.07,y-87,z,34,v,y-.7*h,z,11,v,y-h,z,4],5,4);Q(g,wx,v,y-h+10,z,11,17,11,6)
  })
  R(10,j=>{
   const a=j*2.4,r=85*sqrt(j),c=x+r*S(a),z=r*C(a)-40,y=1238+.29*(c-x)*s,h=228+360*q()+94*(1-j/9),w=35+24*q(),t=y+h
   Y(g,wx,c,y+h*.5,z,w*1.27,w,h,8);R(3,i=>{const d=22+q()*94;Q(g,wx,c+w*S(a+i*2.1),t-d,z+w*C(a+i*2.1),19,d+19,18,6)})
   Y(g,m.black,c,t+22,z,7,6,67,5);if(j-4&&j-8)wk.push(D([c,t+35,z])as M.XYZ)
  })
 }
 K(ct,g=>{skeleton(g);U.map(s=>brazier(g,s))})
 const gl=U.map(s=>halo(ct,[s*.753,1.732,-.231],0xff9229,1.42,.47)),fl=new IM(new T.ConeGeometry(.026,.127,7).translate(0,.051,0),m.candle,wk.length),fm=fl.instanceMatrix,fp=new O3()
 fm.setUsage(DU);ct.add(fl)
 const px=new Uint8Array(221184);q=rs(613)
 R(576,j=>R(96,i=>{
  const x=abs(i-48),y=abs(j%144-72),w=.53+.47*q(),[r,g,b]=x>41||abs(x-36)<1.4||abs(x+y*.51-29)<2||abs(x+y-11)<2||x<2&&y<48||y<2&&x<21||abs(x+y-20)<1?[239,186,82]:[49,72,79]
  px.set([r*w,g*w,b*w,j>576-(8+86*(x/48)**2+21*C(i*.58)+11*S(i*1.13))?0:255],(j*96+i)*4)
 }))
 const mt=new Mat({map:Object.assign(new T.DataTexture(px,96,576,u,u,u,u,u,T.LinearFilter,T.LinearMipmapLinearFilter),{colorSpace:T.SRGBColorSpace,generateMipmaps:true,needsUpdate:true}),side:T.DoubleSide,alphaTest:.53,roughness:.79,normalMap:m.canvas.normalMap,metalness:.25})
 const kn=V(),pt=V(),an=V(),bms:T.Mesh[]=[],pn=[-1,1,0].map(s=>{
  const bm=M.mesh(rt,M.grid(14,30,(x,y,p)=>p.set(x,y,0)),mt),g=bm.geometry
  bms.push(bm);bm.userData.dynamicGeo=true
  ;(g.attributes.position as T.BufferAttribute).setUsage(DU);(g.attributes.normal as T.BufferAttribute).setUsage(DU)
  return[s,g]as const
 })
 ;[bd.left,rg,...lg].map((L,n)=>{
  const q=G(L.upper),l=G(L.lower),e=G(L.end),k=n%2*2-1,f=n<2,b=f?1095:985,r=f?113:145
  W(q,H,[0,70,0,r*1.21,0,-120,0,r*1.34,37,-330,27,r*.84,41,-640,65,r*.55,25,-840,22,r*.61,0,-1050,0,r],8,10,k,1)
  W(q,A,[0,-40,-80,76,76,-260,-87,r*.46,35,-540,-24,r*.31,38,-920,-66,21],6,8,-k);Q(q,A,0,-1050,0,r*1.15,r*1.27,r*1.18,8)
  boss(q,H,-1040,-r,r*.76,r*1.29,r*.44)
  U.map(s=>{const x=k*s;Q(q,H,x*r*.72,-1050,0,r*.68,r,r*.88,8);W(l,s<0?H:A,[43,31,0,r*.71,66,-122,21,r*.68,66,-370,s*61,r*.46,42,-740,s*48,r*.32,14,127-b,0,r*.47,22,-b,0,r*.58],7,10,x,1)})
  R(3,j=>{J(q,Z,-116-j*72,13,r*(1.36-j*.08),19,12,1.44+j*.15).rotation.y=k*.12})
  R(4,i=>{const x=k*(i-1.5)*33;W(l,H,[x,-30,-74,38,x+30,-410,-63,22,x*.47,-840,-49,18,x,-b,-54,23],5,8)})
  if(f){
   Q(e,H,0,-93,-16,143,211,102,10)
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
  F(g,iron,[-331,0,-294,145,-191,264,-148,293,-63,321,7,337,124,302,181,265,257,198,310,121,372,121,383,0],12)
  ;[[-179,272],[15,338],[121,302],[293,151],[371,124]].map(([y,r])=>J(g,B,y,0,r,19,12,P))
  R(12,i=>{
   const f=G(g,0,0,0,i*tau/12)
   boss(f,B,-82,317,64,99,33,.29);boss(f,iron,-82,345,25,41,10,.29)
   boss(f,E,67,322,29,53,12,-.29)
   U.map(s=>W(f,B,[63,122,289,17,45,207,238,16,0,288,160,11],5,4,s))
  })
  J(g,iron,443,0,85,29)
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
 const target=G(ct,0,.612,-.32),animate=(t:N,p:N,q:N,life=1,ragdoll=false)=>{
  E.color.copy(m.heart.color).multiplyScalar(life);eye.color.copy(m.eye.color).multiplyScalar(life)
  cl.material.opacity=life*(.39+.61*q);hr.material.opacity=life*(.65+.21*S(t*4)+.14*q);wx.emissiveIntensity=life*(.73+q*1.7);gl.map(l=>l.material.opacity=life*(.65+.35*q))
  fl.visible=life>0
  if(fl.visible){
   wk.map((w,i)=>{const a=ck.value*14+i*4.32;fp.position.set(...w);fp.rotation.z=.145*S(a);fp.scale.setScalar(life*(1+.213*S(a*1.32)+q*.72));fp.updateMatrix();fl.setMatrixAt(i,fp.matrix)})
   fm.needsUpdate=true
  }
  pn.map(([s,g])=>{
   const o=g.attributes.position as T.BufferAttribute,no=g.attributes.normal as T.BufferAttribute,pa=o.array as Float32Array,na=no.array as Float32Array,b=s?-1:1
   wl(ct.localToWorld(an.set(.446*s,1.243,.305*b)))
   const cq=ct.quaternion,cp=ct.position,pq=pv.quaternion,pp=pv.position
   if(ragdoll){
    // Drape collapsed banners organically from the fallen chest onto the floor beneath the corpse.
    const spreadX=s?s*.48:.0,spreadZ=s?-.42:.68,wScale=s?.273:.618,fScale=s?2.25:2.95,sx446=.446*s
    for(let j=0;j<31;j++){
     const v=j/30,f=fScale*v,w=ramp(.08,.55,v),y=max(.046,an.y-f),drop=max(0,f-max(0,an.y-.046)),v2=v*v,zOff=.305+.12*ramp(0,.35,v),tx0=an.x+spreadX*v+.36*s*drop,tz0=an.z+spreadZ*v
     for(let i=0;i<15;i++){
      const k=i/14-.5,a=k*wScale,c=.024*S(k*17+v*11)+.023*C(k*8-v*8)
      pt.set(sx446+a,1.243-f*.55,b*(zOff+c)).applyQuaternion(cq).add(cp).applyQuaternion(pq).add(pp)
      const idx=(j*15+i)*3
      pa[idx]=lerp(pt.x,tx0+a,w);pa[idx+1]=max(.046,lerp(pt.y,y+.025*C(i*7)*v2,w));pa[idx+2]=lerp(pt.z,tz0+b*(c+.52*drop),w)
     }
    }
   }else{
    const z=s?min(-.328,wl(lg[s<0?0:1].lower.getWorldPosition(kn)).z-.22):.435+p*.58,wScale=s?.273:.618,fScale=s?2.793:3.613,sx446=.446*s,ampX=life*(.091+p*.209)
    for(let j=0;j<31;j++){
     const v=j/30,f=fScale*v,y=an.y-f,w=ramp(.108,.6,v),d=max(0,.05-y),x=.342*s+ampX*S(t*3.7-v*5+s)*v,v4=v*v*v*v,zOff=.305+.195*ramp(0,.31,v),wvZ=life*v*.034*S(t*4-v*9)
     for(let i=0;i<15;i++){
      const k=i/14-.5,a=k*wScale,c=.024*S(k*17+v*11)+.023*C(k*8-v*8)
      pt.set(sx446+a,1.243-f,b*(zOff+c)).applyQuaternion(cq).add(cp).applyQuaternion(pq).add(pp)
      const idx=(j*15+i)*3
      pa[idx]=lerp(pt.x,x+a+.32*s*d,w);pa[idx+1]=max(.046,lerp(pt.y,y+.04*C(i*7)*v4,w));pa[idx+2]=lerp(pt.z,z+b*(c+d)+wvZ,w)
     }
    }
   }
   for(let j=0;j<31;j++){
    const j0=j>0?j-1:0,j1=j<30?j+1:30,rw=j*15,r0=j0*15,r1=j1*15
    for(let i=0;i<15;i++){
     const i0=i>0?i-1:0,i1=i<14?i+1:14,a=(rw+i0)*3,b0=(rw+i1)*3,c0=(r0+i)*3,d0=(r1+i)*3,idx=(rw+i)*3
     const ux=pa[b0]-pa[a],uy=pa[b0+1]-pa[a+1],uz=pa[b0+2]-pa[a+2]
     const vx=pa[d0]-pa[c0],vy=pa[d0+1]-pa[c0+1],vz=pa[d0+2]-pa[c0+2]
     const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,il=1/(Math.hypot(nx,ny,nz)||1)
     na[idx]=nx*il;na[idx+1]=ny*il;na[idx+2]=nz*il
    }
   }
   o.needsUpdate=no.needsUpdate=true;g.computeBoundingSphere()
  })
 }
 rt.userData.rigMeta={exclude:[tip,ch,fl,...bms]}
 return{...bd,weapon:{tip,socket:sk,swing},target,animate}
}
