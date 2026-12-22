import{BufferGeometry,Float32BufferAttribute as A,Path,Points,ShaderMaterial,ShapeGeometry,type Group as G}from'three'
import{randomSource}from'../game/math.ts'
import{noiseGLSL}from'../view/flame.ts'
import{stormGLSL,type storm}from'../view/storm.ts'
import{tint,type Materials as M}from'./materials.ts'
import{batched,cylinder as c,grid,group as N,link,mesh,polyShape as Y,tau,type Clock}from'./model.ts'
import{outlets as Q,outletWidth as O,sillHeight}from'./outlets.ts'
const{sin,cos,hypot,min,max,abs}=Math,W=-3.65,T=3.52,
 B=[16.1,34.35].flatMap(x=>[-15.9,-31.17,-51.9].map(z=>[x,z])),
 E='S smoothstep|T(x) texture2D(R,x).xy|V vec2|W vec3|Q vec4|N normalize|C cameraPosition|O gl_FragColor|F float|U uniform|Y varying|K clock|Z sin|E sampler2D|X void main(){|M mix|D dot|P gl_Position=projectionMatrix*|A fract|H max|I abs|J position|G reflect|B length'.replace(/^|\|/g,'\n#define ')+'\n',
 v=(h='',a='',b='',q='J')=>`${h}Y W p;X ${a}p=(modelMatrix*Q(${q},1.)).xyz;${b}P viewMatrix*Q(p,1.);}`,
 F='Q(M(W(.07,.16,.17),c,exp(-.00029*D(v,v))),1.)',
 S=(u:{[k:string]:{value:unknown}},V:string,f:string,o={},p='')=>new ShaderMaterial({uniforms:u,vertexShader:E+V,fragmentShader:p+E+f,...o})
export function pierLights(d:G,m:M){
 B.map(([x,z])=>{const l=N(d,x,2.46,z+1.46);link(l,m.iron,[0,.53,-.7],[0,.53,0],.06);c(l,m.brass,[0,.4,0],.33,.07,.26);c(l,m.candle,[0,0,0],.144,.144,.52);[-.27,0,.27].map(h=>c(l,m.iron,[0,h,0],.21,.21,h?.071:.027));for(let i=6;i--;)c(l,m.bronze,[.18*cos(i*tau/6),0,.18*sin(i*tau/6)],.021,.021,.56,6)})
 return tint(m.stone,void 0,{onBeforeCompile:s=>{s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','{float f=cos(vMapUv.x*2.513274),h=2.9*vMapUv.y-8.5;totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.62,.78,.26)*max(0.,1.46*f-.86)/(3.05+h*h-2.7*f);}')}})
}
export function waterworks(g:G,m:M,clock:Clock){
 const[U,P,V]:number[][]=[[],[],[]],d=N(g,0,-9),R={value:m.map('basalt-n')},h=sillHeight+.35,r=randomSource(437),
  b=grid(48,60,(u,k,p)=>{const x=14.5+42*u,z=-2.5-55*k;p.set(x,W,z);let j=min(x-15,56-x,z+57,-3-z,hypot(x-25,z+42)-10),a=10;B.map(([X,Z])=>j=min(j,hypot(x-X,z-Z)-1));Q.map(([X,Z,y])=>{const u=x-X,w=z-Z,C=cos(y),s=sin(y);a=min(a,hypot(max(0,abs(u*C-w*s)-O*.44),u*s+w*C-T))});U.push(a,j)}).setAttribute('uv',new A(U,2)),
  o=mesh(d,b,S({clock,R,L:{value:B.flatMap(([x,z])=>[x,z+1.46])}},
   v('U F K;Y V e;','e=uv;','p.y+=Z(uv.x*5.1-K*7.+Z(p.x-p.z))*.16*(1.-S(0.,3.,uv.x))+.035*Z(D(p.xz,V(1.4,2.2))-K*1.8);'),
   `U F K;U E R;U V L[6];Y W p;Y V e;X V u=p.xz*V(.12,.72),a=T(u+V(.012,.11)*K),b=T(u*V(1.8,1.3)-V(.012,.14)*K),h=(a+b-1.)*.62+V(Z(u.x*18.-K),Z(u.y*11.+a.x+K*2.))*.043;W v=p-C,r=G(N(v),N(W(h.x,1.,h.y)));F s=1.-I(r.y),f=e.x+h.x*1.5+.41*Z(p.x*1.7+p.z*1.2+K);s*=s;s*=s;W c=M(W(.009,.024,.025),W(.095,.16,.17),s)+W(.25,.4,.42)*S(.8,1.,s);V q=p.xz+r.xz*6.11/H(r.y,.01);for(int i=0;i<6;++i){V o=q-L[i];c+=W(1.2,.55,.18)/(1.+D(o,o)*4.);}c=c*(.38+.62*S(0.,1.7,e.y))+W(.31,.46,.45)*(1.-S(.03,3.1,f+Z(f*6.-K*7.+Z(p.x-p.z))*.42+h.y*3.4))*(.17+.83*S(.36,.65,a.x));O=${F};}`)),
  w=S({clock,R},
   v('U F K;Y W f;','W q=J;f=W(Z(uv.x*6.2832)*8.+(q.x+q.z)*.12,uv.y*3.-K*3.1,uv.y);q.y+=.064*(Z(f.x*3.+f.y*3.2)+.58*Z(f.x*5.1-f.y*4.));','','q'),
   `U E R;Y W f,p;X V q=f.xy;q.x+=(noise(q*V(.73,1.5))-.5)*.55;V s=T(q*V(.26,.11))-.5;W v=p-C,c=M(W(.021,.059,.067),W(.38,.52,.51),S(.32,.91,fbm(q*V(3.1,2.5))+s.x*1.35+f.z*.07))*(.77+.29*clamp(N(cross(dFdx(p),dFdy(p))).y+s.y,0.,1.))*(.17+.74*S(.07,.84,f.z));O=${F};}`,{side:2},noiseGLSL),
  f=batched(d,K=>Q.map(([x,z,y])=>{
   mesh(N(K,x,0,z,y),grid(48,12,(u,k,p)=>{const l=sin(u*=tau),q=sin(l*21+x)*.11+cos(l*44+z)*.064,t=cos(u)*(.49-.21*k);p.set(l*(O*.47+.25*k),h+q+t-k*k*(h-W+.85),.06+k*(T+.42+q*2+t))},!0),w)
   const a=sin(y),C=cos(y);for(let i=850;i--;){const k=(r()-.5)*O,e=T+r()*.54,u=r()*2-1,q=r()*1.35;P.push(x+a*e+C*k,W,z+C*e-a*k);V.push(a*q+C*u,1.3+r()**2*4.25,C*q-a*u,r())}
  }))
 ;[o,f.children[0]].map(x=>x.castShadow=x.receiveShadow=!1)
 d.add(new Points(new BufferGeometry().setAttribute('position',new A(P,3)).setAttribute('L',new A(V,4)),S({clock},
  'U F K;attribute Q L;Y F o;X F l=L.y/4.905,h=A(K/l+L.w),t=h*l;W p=J+t*L.xyz;p.y-=4.905*t*t;Q v=modelViewMatrix*Q(p,1.);P v;bool m=L.w<.26;gl_PointSize=clamp((m?760.:124.-20.*L.y)/H(-v.z,1.),1.,96.);o=(m?.09:.48)*Z(h*3.1416)*exp(-.00054*v.z*v.z);}',
  'Y F o;X V p=gl_PointCoord*2.-1.;F a=H(0.,1.-D(p,p));O=Q(.64,.84,.84,o*a*a);}',{transparent:!0,depthWrite:!1})))
 return d
}
export function floodwater(g:G,m:M,k:ReturnType<typeof storm>){
 const s=165,f=Y([-s,-s,s,-s,s,s,-s,s]);f.holes.push(Y([-10,2,-10,46,15,46,15,58,57,58,57,2,28,2,28,-13,22,-13,22,2],Path))
 const o=mesh(g,new ShapeGeometry(f).rotateX(-tau/4),S({...k,R:{value:m.map('basalt-n')}},v(),
  'U E R;Y W p;X V q=p.xz;W r=p-C;F g=B(r);V h=T(q*V(.08,.21)+V(.018,.04)*K)+T(q.yx*V(.13,.27)-V(.04,.022)*K)-1.;if(g<19.){V b=q*.92;F s=hash12(floor(b)),a=A(K*(1.1+s*.66)+s*23.);V d=A(b)-.5+(V(s,A(s*17.))-.5)*.39;F v=B(d)-a*.29;h+=d*Z(v*60.)*exp(-v*v*288.)*(1.-a)*(1.-S(6.,19.,g))*2.;}F fm=S(15.,83.,g+h.x*6.);W c=W(0.);if(fm<1.){h.y+=.08*Z(D(q,V(1.8,3.1))+1.7*K+h.x);W n=N(W(h.x*.42,1.,h.y*.46)),u=N(r),f=G(u,n);f.y=I(f.y);c=M(W(.018,.046,.052),skyRadiance(f,p.y,1.),.19+.55*pow(1.-I(D(n,u)),3.));if(r.z<-.01&&q.y>-1.6){F t=(-1.6-q.y)/r.z;c=M(c,W(.028,.035,.039)+h.x*.045,(1.-S(20.,23.,I(q.x+r.x*t+h.x*4.-36.)))*(1.-S(8.,15.,-r.y*t*(1.+h.y*2.)))*.84);}}if(fm>0.){W sk=skyRadiance(r,C.y,0.);c=fm<1.?M(c,sk,fm):sk;}O=Q(c,1.);}',
  {},noiseGLSL+stormGLSL),[0,-3.18,0])
 o.castShadow=o.receiveShadow=!1;o.renderOrder=2;o.userData.zone='floodwater'
}
