import*as E from'three'
import{engine}from'../game/layout.ts'
import{ramp,randomSource}from'../game/math.ts'
import{stormGLSL,type storm}from'../view/storm.ts'
import{solid,type Materials}from'./materials.ts'
import{batch,box,grid,group,hoop,link,mesh,plate,sweep,tau}from'./model.ts'

type N=number;type M=E.Material;type O=E.Group;type C=CanvasRenderingContext2D
const{PI,sin,cos,abs,min,max,round,hypot,floor}=Math,H=PI/2,FA=2410,RA=-2150,I=[-1,1],k=1e3,ag=Object.assign,
 DC=[[0,0,500,500],[512,0,500,500],[0,530,1024,102],[0,666,220,94]],
 mm=(a:N[])=>a.map(v=>v/k),V=(a:N[],i=0,s=1):[N,N,N]=>[a[i]*s/k,a[i+1]/k,a[i+2]/k],
 F=(n:N,f:(i:N)=>void,a=0)=>{for(let i=a;i<n;i++)f(i)},e=<T>(a:T[],f:(v:T,i:N)=>void)=>a.forEach(f),
 fr=(c:C,s:string|CanvasGradient,...a:N[])=>{c.fillStyle=s;c.fillRect(a[0],a[1],a[2],a[3])},
 el=(c:C,...a:N[])=>{c.beginPath();c.ellipse(a[0],a[1],a[2],a[3],a[4]||0,0,tau);c.fill()},
 sk=(c:C,s:string,w:N)=>{c.strokeStyle=s;c.lineWidth=w},
 ln=(c:C,a:N[],s=0)=>{c.beginPath();for(let i=0;i<a.length;i+=2)i?c.lineTo(a[i],a[i+1]):c.moveTo(a[i],a[i+1]);s?c.stroke():c.fill()},
 o=(p:O,x=0,y=0,z=0,r?:N|[N,N,N])=>q=group(p,x/k,y/k,z/k,r),
 b=(m:M,...a:N[])=>box(q,m,V(a),V(a,3),(a[6]||0)/k,a[7]),
 l=(m:M,...a:N[])=>link(q,m,V(a),V(a,3),a[6]/k,(a[7]||a[6])/k,a[8]),
 X=(d:(M|N[])[],sx=1)=>{let m!:M;for(const r of d)if(r instanceof E.Material)m=r;else{const p=sx>1?[0,...r]:r;e(sx?[sx]:I,s=>box(q,m,V(p,0,s),V(p,3),(p[6]||0)/k,p[7]))}},
 wall=(ax:N,r:N,z0:N,z1:N,y1:N,y0=560)=>{const p=[z0,y0];F(14,i=>{const a=PI*i/13;p.push(ax-r*cos(a),560+r*sin(a))});return p.push(z1,560,z1,y1,z0,y1),mm(p)},
 tex=(sz:N,draw:(c:C)=>void,srgb=0,rx=0,ry=rx,bg='')=>{
  if(typeof document==='undefined')return null
  const cv=document.createElement('canvas');cv.width=cv.height=sz
  const c=cv.getContext('2d')!,m=new E.CanvasTexture(cv)
  if(bg)fr(c,bg,0,0,sz,sz);draw(c);m.anisotropy=4;m.wrapS=m.wrapT=E.RepeatWrapping
  if(srgb)m.colorSpace=E.SRGBColorSpace;if(rx)m.repeat.set(rx,ry);return m
 },
 Z=(m:M,...a:N[])=>{
  const[w,h,j,d,r,z=0]=mm(a),r2=(w:N,h:N,r:N)=>{
   const x=w/2,y=h/2,s=new E.Shape();s.moveTo(-x+r,y)
   for(let i=0,u=1,v=0;i<4;i++,[u,v]=[v,-u]){const p=(u-v)*x,g=(u+v)*y;s.lineTo(p-u*r,g-v*r).quadraticCurveTo(p,g,p+v*r,g-u*r)}
   return s
  },s=r2(w,h,r)
  s.holes.push(r2(w-2*j,h-2*j,max(.03,r-j)));mesh(q,new E.ExtrudeGeometry(s,{depth:d,curveSegments:2,bevelEnabled:false}),m,[0,0,z-d])
 }
let q!:O

export function pumper(root:O,m:Materials,sky?:ReturnType<typeof storm>){
 const t=q=group(root,engine.x,engine.y,engine.z),B=m.brass,im=m.iron.map?.image,
 rf=tex(128,c=>{
  const g=c.createRadialGradient(64,64,8,64,64,85)
  g.addColorStop(0,'#ffffff');g.addColorStop(.52,'#ad9f95');g.addColorStop(1,'#121212')
  fr(c,g,0,0,128,128);c.fillStyle='#12121266';F(22,i=>c.fillRect(i*6,0,2,128));F(10,i=>c.fillRect(0,i*13,128,1))
 }),
 pr=tex(1024,c=>{
  const g='#ffd885',d='#271209',fs=(s:string)=>c.fillStyle=s,bp=()=>c.beginPath()
  c.textAlign='center';c.lineJoin='round';c.save();c.translate(250,250);sk(c,g,12)
  F(4,()=>{bp();c.moveTo(-77,-82);c.lineTo(-117,-201);c.quadraticCurveTo(0,-265,117,-201);c.lineTo(77,-82);fs('#9e170a');c.fill();c.stroke();fs(g);e([-52,0,52],x=>el(c,x,-181,8,14));c.rotate(H)})
  fs('#142336');bp();c.arc(0,0,137,0,tau);c.fill();c.stroke()
  fs(g);bp();F(10,i=>{const r=i%2?47:118;c.lineTo(r*sin(i*tau/10),-r*cos(i*tau/10))});c.fill();c.restore()
  c.font='bold 515px "Times New Roman", serif';fs(d);sk(c,d,25);c.fillText('7',773,436);c.strokeText('7',762,418);fs(g);c.fillText('7',762,418)
  fr(c,'#cd160b',0,526,1024,110);sk(c,'#ffdb61',40);F(6,i=>{bp();e(I,s=>{c.moveTo(512+s*(i*114+110),636);c.lineTo(512+s*i*114,526)});c.stroke()})
  fr(c,'#eee7d9',0,666,220,94);fs(d);c.font='bold 58px Arial';c.fillText('071938',110,734,192)
 },1),
 so=tex(512,c=>{
  const r=randomSource(731);c.globalAlpha=.31;if(im)c.drawImage(im as ImageBitmap,0,0,512,512);c.fillStyle='#271a13'
  F(2800,i=>{const x=r()*512,y=r()*512,w=.55+1.45*r()**2;c.globalAlpha=.12+.58*r()**4;el(c,x,y,w,1.44*w);if(i<850){c.globalAlpha*=.36;const h=11+110*r()**3;ln(c,[x-w,y,x+w,y,x+1.8*r(),y-h])}})
 },0,0,0,'#f4f2ee'),
 di=tex(64,c=>{c.fillStyle='white';F(4,i=>el(c,16+(i&1)*32,16+(i>>1)*32,16,4,(i&1)===(i>>1)?.785:-.785))},0,26),
 tr=tex(256,c=>{
  c.fillStyle='#c5c5c5';e([14,24,64,79],y=>c.fillRect(0,y,256,2));F(32,i=>c.fillRect(i*8,69,3,8));sk(c,'#202020',4)
  F(8,i=>{const x=i*32;fr(c,'#545454',x,91,5,24);fr(c,'#939393',x+4,35,19,20);ln(c,[x,96,x+11,132,x-3,172,x+13,204],1)})
 },0,12,1,'#9e9e9e'),
 [R,W,C,S,P,J,G,U,K,L,T,D]=([
  [0xb52814,.26,.19],[0xd4c5ac,.28,.16],[0xd9caba,.24,.81],[0x999081,.36,.69],[0xafb3b5,.39,.68,{bumpMap:di,bumpScale:.012}],
  [0x253237,.16,.55,{map:null,transparent:true,opacity:.82,bumpScale:.034,depthWrite:false}],
  [0xeab764,.31,.52],[0x202123,.74,.005],[0x101115,.46,.22],[0xb48647,.74,.03],
  [0x313132,.64,.02,{map:tr,bumpMap:tr,bumpScale:.015}],[0xffffff,.34,.17,{map:pr,alphaTest:.35}],
 ]as const).map(([c,r,m,x],i)=>ag(solid(c,r,m),i<6?{map:so,bumpMap:so,bumpScale:.008,vertexColors:true}:null,x)),
 [Y,A,Q]=[[0xec1002,.58],[0xff7508,1.15],[0xffe5b9,2.5]].map(([c,i])=>{const m=ag(solid(c,.2,.22),{map:rf,emissiveMap:rf});m.emissive.set(c).multiplyScalar(i);return m}),
 dm=tex(256,c=>{
  c.translate(128,128);c.textAlign='center';c.font='bold 20px Arial'
  F(31,i=>{const a=(i/30-.5)*tau*.74,x=sin(a),y=-cos(a),j=i%5===0,r=j?91:103,u=i>=25?'#b41d10':'#17181a';c.fillStyle=u;sk(c,u,j?5:2);ln(c,[116*x,116*y,r*x,r*y],1);if(j)c.fillText(String(i*10),71*x,71*y+6)})
 },1,0,0,'#d6cfb5'),
 dl:M=dm?new E.MeshBasicMaterial({map:dm,color:0xbbb4a5}):W,
 dc=(j:N,...a:N[])=>{
  const[dx,dy,w,h]=DC[j],g=new E.PlaneGeometry(a[3]/k,a[3]*h/w/k),u=g.getAttribute('uv')
  F(u.count,i=>u.setXY(i,(dx+u.getX(i)*w)/1024,1-(dy+(1-u.getY(i))*h)/1024));mesh(q,g,D,V(a)).rotation.y=(a[4]||0)*H
 },
 st=(...a:N[])=>e([-109,0,109],dy=>b(dy?G:W,a[0],1540+dy,a[1],a[2]+(dy?a[4]||0:0),dy?16:170,a[3]+(dy?a[5]||0:0))),
 pn=(w:N,h:N,f=0)=>{
  Z(W,w,h,43,82,27);Z(K,w-64,h-64,42,48,97,7)
  mesh(q,grid(8,3,(u,v,pt)=>{const x=u-.5,y=v-.5;pt.set(x*(w-91)/k,y*(h-91)/k,-.009-((f?.114:.043)*x*x+.025*y*y))}),J)
  if(f){l(K,-390,-487,24,-62,-317,39,17);l(K,-441,-354,30,380,-266,30,14);l(S,-243,-322,44,127,-284,44,8)}
 },
 wh=(s:N,z:N)=>{
  const ax=o(t,0,560,z,s<0?PI:0),u=z===RA,d=u?-32:129,
   rv=(m:M,a:N[],n=18)=>mesh(q,new E.LatheGeometry(Array.from({length:a.length/2},(_,i)=>new E.Vector2(a[i*2]/k,a[i*2+1]/k)),n),m).rotateZ(-H),
   ar=(m:M,a:N[])=>{const p=mm(a),n=p.length/2-1;mesh(ax,grid(12,n,(u,v,pt)=>{const g=(1-u)*PI,j=round(v*n)*2;pt.set(p[j],p[j+1]*sin(g),p[j+1]*cos(g))}),m)},
   p=[304,-140,420,-176,510,-160,544,-138]
  o(ax,1067);e([-72,0,72],x=>p.push(560,x-10,540,x,560,x+10))
  p.push(544,138,510,160,470,169,465,177,450,173,390,177,369,172,356,164,332,165,306,147);rv(T,p)
  if(u)rv(U,[300,-538,506,-530,560,-483,560,-252,506,-204,310,-191],14)
  rv(C,[319,-156,323,153,319,166,302,169,292,152,278,d,253,d-12,197,d-2,167,d+16,114,d+16,102,d+24,96,d+83,74,d+97,0,d+97])
  l(K,u?-534:-150,0,0,d-20,0,0,302)
  F(10,i=>{const a=tau*i/10,y=cos(a),w=sin(a),p=y*233,g=w*233,j=y*143,c=w*143;l(K,d-22,p,g,d-1,p,g,34,32,6);l(S,d,j,c,d+48,j,c,23,17,5)})
  ar(C,[1224,713,1282,717,1299,704,1309,658,1296,646]);ar(K,[1301,663,1288,628,648,628,641,717])
  q=t;b(U,s*1048,373,z-673,461,492,29);b(S,s*1048,172,z-696,415,43,26)
 },
 sh=mm([-157,548,157,548,144,332,0,236,-144,332]),cs=wall(FA,673,831,3657,1754,568)
 if(sky){
  const h='#include <opaque_fragment>'
  e([J,C],m=>m.onBeforeCompile=s=>{
   ag(s.uniforms,sky,{reflectionGain:{value:m===J?.49:.8}})
   s.fragmentShader=`${stormGLSL}\nuniform float reflectionGain;\n`+s.fragmentShader.replace(h,`vec3 eye=normalize(vViewPosition),ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
outgoingLight=outgoingLight*vec3(.79,.69,.59)+skyRadiance(ray,cameraPosition.y,1.45)*reflectionGain*smoothstep(-.29,.16,ray.y)*(1.-.53*saturate(dot(eye,normal)));
${h}`)
  })
 }

 X([R,[1154,3550,2483,1218,562,113],[1132,868,2462,1156,92,27],U,[1623,798,2367,2060,122],
  K,[925,RA,1380,740,1384],[1434,2275,2326,380,2910],[1712,3477,2366,167,517,49],[2241,961,2332,1042,52],
   [2693,2303,2337,57,2728],[511,4196,405,205,43,12],[3025,3376,2192,126,314,40],
  W,[2254,884,2441,1122,154,47],[2779,2256,2511,190,2918,86],[2921,1620,2433,235,1570,107],
  C,[2750,2258,2539,22,2942,10],[508,3959,2584,319,443,65],[2941,3376,2267,60,351,28],[3090,3376,2251,21,349,10],
  P,[676,3947,2544,26,379,12],[2510,-1700,2490,99,4880]],2)
 b(U,67,1893,3399,497,238,227,34);b(K,67,1995,3417,541,47,273,17);b(S,207,1911,3519,96,72,23)
 X([K,[470,555,-70,213,230,7970],[1249,2235,2181,36,681,379,17],[1222,2220,3208,42,865,38],[749,2896,3362,170,82,225],
  W,[1173,2224,3629,145,1060,204,38,-.119],[1185,2223,2181,124,998,584],C,[1232,1147,3655,61,211,121,26],Y,[1262,1147,3655,42,182,87,19]],0)
 e([FA,RA],z=>{l(K,-1020,559,z,1020,559,z,127);b(K,0,915,z,1284,710,1610)})
 l(K,0,510,FA,0,510,RA,76);l(K,730,1701,3407,730,1944,3216,41);l(K,529,1944,3216,931,1944,3216,19)
 l(K,788,3090,1443,788,3650,1341,9,3,6);l(S,788,3013,1443,788,3108,1443,51,24);hoop(t,K,[.73,1.944,3.216],.213,.019,24,.91)
 F(6,i=>b(i<2?Y:A,i*46-128,1926,3514,33,11,11));F(6,i=>b(abs(i)===3?Q:Y,i*203,3029,3376,196,114,330,27),-5)
 e([-1023,-213,0,213,1023],x=>{b(C,x,2805,3707,133,79,47,21);b(A,x,2805,3734,110,57,48,22)})
 dc(2,0,505,4182,2357);dc(3,0,510,4220,347)
 o(t,0,1129,3954);X([K,[0,-98,1195,864,84,40],C,[0,-8,30,813,31],[514,-137,1257,36,75,17]],2)
 Z(C,1249,890,47,163,112);Z(S,1180,812,18,48,69,-7);F(14,i=>b(S,i*41.4,0,-34,10,758,28),-13);F(10,i=>b(C,0,i*40,-21,1122,i%3?8:15,22,0,.39),-9)
 plate(q,G,sh,.046,.008).position.z=.011
 const n=plate(q,R,sh,.006,.002);n.scale.set(.91,.91,1);n.position.set(0,.036,.046);dc(1,0,415,53,304)
 o(t,-584,841,4090);b(S,0,-129,-33,148,91,118);l(C,0,0,-121,0,0,139,127,139,24);l(K,0,0,139,0,0,145,119,0,24);F(4,i=>b(C,0,i*29,149,250-i*i*9,13,13),-3)

 plate(t,R,wall(-RA,672,-760,4150,2484),2.476,.011).rotation.y=H
 e(I,s=>{
  e([FA,RA],z=>wh(s,z))
  const w=plate(t,R,cs,.111,.009),x=s*916;w.position.x=s*1.185;w.rotation.y=-H
  o(t,s*593,2237,3756,[-.119,0,0]);pn(1186,1002,1);e([[1394,996],[3036,1126]],([z,d])=>{o(t,s*1247,2228,z,s*H);pn(d,994)})
  q=t;F(11,i=>{b(S,s*1275,1950+i*56,2181,46,17,338).rotation.z=-s*.58})
  e([1121,2670],z=>{b(U,s*756,1947,z,538,797,195,67,-.14);b(K,s*756,2368,z-51,360,210,168,64);b(L,s*766,1983,z+116,53,723,12).rotation.set(-.18,0,-s*.69)})
  st(s*1252,2270,12,2850,1);st(x,3830,475,21,0,2)
  e([[913,570],[1885,1056],[2474,1269],[3573,570]],([z,v])=>b(K,s*1259,(2670+v)/2,z,11,2670-v,12))
  e([1719,2645],z=>{const u=s*1324;b(C,s*1276,1353,z,53,101,214,20);b(K,s*1301,1353,z,13,61,166);l(C,u,1358,z-83,u,1358,z+83,16);e([-80,80],d=>l(C,s*1286,1358,z+d,u,1358,z+d,15))})
  e([[1275,818],[3427,603]],([z,d])=>X([P,[1202,599,z,182,190,d],[1191,351,z,317,64,d,14],K,[1086,435,z,93,220,d],C,[1351,351,z,18,45,d],A,[1298,605,z,32,62,133,13]],s))
  sweep(t,C,[[1246,1243],[1319,1293],[1319,1768],[1246,1818]].map(([a,c])=>[s*a/k,c/k,1.976,.022]),8)
  dc(1,s*1253,1047,1296,622,s);dc(0,s*1254,1078,3326,492,s);e([1893,2404],y=>l(C,s*1207,y,3568,s*1477,y,3742,20))
  hoop(t,R,[s*.534,.319,4.105],.078,.023,16);hoop(t,C,[x/k,.509,4.23],.067,.006,18)
  l(C,x,509,4157,x,509,4221,88,114,22);l(K,x,509,4216,x,509,4226,100,0,22)
  o(t,s*1448,2148,3739,-s*.3);X([C,[0,0,215,526,101,43],K,[0,-43,202,504,44,19],S,[79,-65,177,321,21,10],[-171,-65,177,130,21,10]],2)
  o(t,x,1138,3847);b(C,0,0,0,479,548,119,49);b(K,0,0,56,432,489,41,20)
  e([Y,Q,A],(m,i)=>{const y=[170,9,-151][i];X([C,[y,79,423,142,35,16],[y,117,19,128,10],m,[y,91,394,116,53,25]],2);X([W,[108,y+25,118,111,9,4]],0)})
  e([987,1118],v=>{o(t,v*s,2955,2743);l(C,0,0,-308,0,0,83,22,32);l(C,0,0,83,0,0,216,32,64);l(K,0,0,214,0,0,219,57);b(S,0,-41,-109,41,115,61)})

  const g=o(t,1250*s,0,0,s*H)
  e([[1048,786,683],[2150,1269,1349],[3450,1180,683]],([f,w,d])=>{
   const u=f*s,h=2404-d,y=d+h/2,j=d>k?1790:d+136
   X([K,[u,y,3,w,h,23],[u,j,32,247,118,29,12],[u,j-14,62,148,28,13],R,[u,y,18,w-25,h-24,24,10],C,[u,j,49,200,74,30]])
   e(I,v=>{b(C,u+v*(w/2-27),y,30,19,h-40,18);b(S,u+v*(w/2-61),2260,43,47,133,22)});st(u,35,w-80,8)
   if(d<k){b(P,u,588,10,w,130,119);b(A,u,589,79,147,53,28);F(4,i=>{b(K,u,930+i*41,33,w*.55,21,12);b(R,u,942+i*41,40,w*.56,19,25)});if(f>3*k)dc(1,u,1953,43,497)}
  })
  b(C,s*2380,2443,20,3410,44,102);o(g,1750*s,2715,88)
  const sg=(m:M,a:N,c:N,r:N,n=10)=>l(m,a,0,0,c,0,0,r,0,n)
  sg(U,-2010,2010,84,10);F(17,i=>sg(K,i*116-18,i*116+18,90,6),-16)
  e(I,d=>{const u=d*2010;sg(S,u,u-d*104,101);sg(G,u,u+d*153,120,8);sg(K,u+d*152,u+d*160,85)})
  e([-1780,0,1780],v=>{b(S,v,0,-79,120,311,76);b(R,v,0,113,58,66,25);sg(C,v-40,v+40,114)})

  o(g,-60*s)
  const ks=(u:N,y:N,d:(M|N[])[])=>{let m!:M;for(const r of d)if(r instanceof E.Material)m=r;else l(m,u,y,r[0],u,y,r[0]+r[2],r[1],0,r[3]??12)},
   ga=(u:N,y:N,r:N,v:N)=>{ks(u,y,[C,[40,r,38,12],K,[77,r*.91,7,12],[87,r*.106,10]]);mesh(q,new E.CircleGeometry(r*.84/k,12),dl,[u/k,y/k,.085]);l(R,u,y,87,u+r*.67*sin(v),y+r*.67*cos(v),87,6,2,5)}
  X([C,[1540,9,1280,1890,42,20],[2495,40,1340,49,202],K,[1540,31,1210,1820,20],S,[1080,42,1170,870,20],Q,[2456,110,970,30,39]],2)
  e(I,d=>{l(C,d*650,740,111,d*650,2210,111,18);e([740,2210],y=>ks(d*650,y,[C,[0,30,130]]));e([686,1366],y=>ks(d*514,y,[C,[52,23,65,6]]))})
  ga(-340,2164,189,-.57);ga(104,2164,189,.29)
  F(6,i=>{const u=(i-2.5)*190,m=[R,G,W][i%3];ga(u,1840,78,sin(i*3.8)*1.49);b(m,u,1710,50,136,25,22);b(i<4?A:S,447,2030+i*57,50,117,33,20);ks(u,1613,[C,[41,22,77],m,[115,47,26],K,[140,26,5]])})
  e([-340,42,390],v=>{
   const f=v===-340,c=f&&s>0
   ks(v,1090,[K,[52,177,23],C,[72,156,35,16],B,...(c?[[106,128,41]]:[[106,126,123],[247,48,26,6],S,[218,105,32]])])
   if(c){sweep(q,B,mm([v,1090,107,91,v,1071,169,91,v,1031,204,91,v,982,217,91,v,924,217,92]),14,10);l(B,v,954,217,v,866,217,111,115,10);l(K,v,867,217,v,852,217,104)}
   else{F(6,i=>{const a=i*tau/6;b(B,v+130*cos(a),1090+130*sin(a),170,33,42,82).rotation.z=a});sweep(q,K,mm([v+88,1060,260,7,v+40,840,210,7,v-128,950,59,7]),5,8)}
   ks(v,1371,[K,[46,45,94],C,[150,25,18,6]]);ks(v,774,[B,[52,29,51,6]]);b(R,v,1371,141,197,29,25).rotation.z=f?.4:-.1;l(C,v,774,103,v,686,103,14)
  })
  l(B,-510,686,103,510,686,103,16);l(C,-514,1366,103,514,1366,103,18)
  if(s>0){const p=plate(q,P,mm([-680,-150,680,-150,680,220,-210,220,-210,67,-470,67,-470,220,-680,220]),.08,.009);p.rotation.x=H;p.position.y=.483}
  else b(P,0,483,39,1370,98,380,20)
 })

 q=t
 e([-1190,-510,530,1190],x=>{b(R,x,2722,-1700,92,370,4880,18);b(C,x,2919,-1700,110,26,4880)})
 F(2,i=>{const y=2613+i*107,w=(477-i*118)/2;e(I,s=>b(C,860+s*w,y,-1700,42,107,4700));F(16,j=>l(S,860-w,y,-3930+j*294,860+w,y,-3930+j*294,16))})
 e([-852,-286,6,298],x=>F(5,i=>b(x<-500?W:L,x,2602+i*78,-1720+(i%2)*41,x<-500?466:267,79,4730,38)))
 e([-3740,-1890,300],z=>X([K,[-333,2970,z,1705,28,98],[860,2794,z,610,47,118],S,[-1160,2934,z,60,113,129],[502,2934,z,60,113,129]]))
 o(t,0,0,-4150,PI)
 X([P,[428,45,2570,171,417,33],K,[1520,20,1740,1835,47],[783,78,340,146,46],R,[1520,46,1693,1783,25],C,[783,103,274,63,43]],2)
 e([1681,2012,2343],y=>b(P,1096,y,57,212,62,294))
 X([C,[1040,1050,61,264,820,138,40],[1173,2711,17,144,244,107,28],Y,[1173,2711,77,110,203,61,19]],0)
 e(I,s=>{
  for(let y=.66;y<3.23;y+=.436){
   let p=[[0,y],[.833,y-.833],[.833,y-.621],[0,y+.212]]
   e([[.646,1],[2.405,-1]],([u,d])=>{const o:N[][]=[];e(p,([x,h],i)=>{const[a,c]=p[(i+1)%p.length],j=(h-u)*d>=0;if(j)o.push([x,h]);if(j!==((c-u)*d>=0))o.push([x+(a-x)*(u-h)/(c-h),u])});p=o})
   plate(q,G,p.map(([x,h])=>[s*x,h]),.005,0).position.z=.061
  }
  const u=s*930;e([Y,A,Q,Y],(m,i)=>b(m,s*1040,761+i*189,137,208,146,47,23));l(C,u,1530,136,u,2384,136,22);e([1530,2384],y=>l(C,u,y,0,u,y,136,24))
 })
 dc(3,-516,428,256,274);dc(0,0,1636,67,582)

 for(const p of batch(t).children)if(p instanceof E.Mesh&&p.material.vertexColors){
  const{position:d,normal:n,uv}=p.geometry.attributes,a=d.array,g=n.array,c=new Float32Array(d.count*3)
  F(d.count,i=>{const j=i*3,y=a[j+1],z=a[j+2],v=g[j+1];uv.setXY(i,(abs(g[j])>.68?z:a[j])/2.4,(abs(v)>.68?z:y)/2.4);c[j]=c[j+1]=c[j+2]=(.42+.58*ramp(.15,1.27,y))*(1+.49*min(0,v))})
  p.geometry.setAttribute('color',new E.Float32BufferAttribute(c,3))
 }
 const shd=tex(128,c=>{
  const g=c.createImageData(128,128)
  F(16384,i=>{const x=abs((i%128+.5)/128-.5)*4.6,z=((floor(i/128)+.5)/128-.5)*10;g.data[i*4+3]=168*ramp(1.93,.8,x)*ramp(5,3.49,abs(z))+135*ramp(.55,.12,hypot(x-1.067,min(abs(z-2.41),abs(z+2.15))))})
  c.putImageData(g,0,0)
 })
 if(shd){const p=mesh(t,new E.PlaneGeometry(4.6,10),new E.MeshBasicMaterial({map:shd,transparent:true,depthWrite:false}),[0,.009,0]);p.rotation.x=-H;p.castShadow=p.receiveShadow=false;p.layers.set(1)}
}
