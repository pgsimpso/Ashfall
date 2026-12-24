import*as T from'three'
import type{Rig}from'../art/rig.ts'
import{group,type Clock}from'../art/model.ts'
import{areaAt,elevation,floorAt}from'../game/layout.ts'
import{clamp,randomSource}from'../game/math.ts'
import{hall}from'../game/moves.ts'
import type{Parish}from'../game/parish.ts'
import{steps}from'../game/stairs.ts'
import{noiseGLSL}from'./flame.ts'
import{flightAt}from'./motion.ts'
type N=number
type G=T.Group
const{abs,cos,floor,max,min,round,sin}=Math,pl=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
export const contactShadowPlane=pl
const H='\n#define '+'S smoothstep;I(a,b,x) (1.-smoothstep(a,b,x));F float;W vec2;V vec3;Q vec4;Y varying;U uniform;A attribute;M modelViewMatrix;P projectionMatrix;G gl_Position;C gl_FragColor;O modelMatrix;E viewMatrix;Z position;L length;D fwidth;B abs;X max'.replace(/;/g,'\n#define ')+'\n'
const soft=new T.ShaderMaterial({transparent:!0,depthWrite:!1,vertexShader:H+'Y W v;void main(){v=uv*2.-1.;G=P*M*Q(Z,1.);}',fragmentShader:H+'Y W v;void main(){F a=X(1.-dot(v,v),0.);C=Q(0.,0.,0.,.8*a*a*a);}'})
export const contactShadowInstMat=new T.ShaderMaterial({transparent:!0,depthWrite:!1,vertexShader:H+'Y W v;void main(){v=uv*2.-1.;G=P*M*instanceMatrix*Q(Z,1.);}',fragmentShader:H+'Y W v;void main(){F a=X(1.-dot(v,v),0.);C=Q(0.,0.,0.,.8*a*a*a);}'})
const sh=(g:G,w:N,h:N)=>{const m=new T.Mesh(pl,soft);m.scale.set(w,1,h);m.renderOrder=1;m.userData.contactShadow=!0;g.add(m);return m}
export const v3=(x?:N,y?:N,z?:N)=>new T.Vector3(x,y,z)
export const iba=(n:N|Float32Array,s:N,d?:N)=>{const b=new T.InstancedBufferAttribute(typeof n==='number'?new Float32Array(n*s):n,s);return d?b.setUsage(T.DynamicDrawUsage):b}
export function fx(sc:T.Object3D,g:T.BufferGeometry,ord:N,u:Record<string,{value:unknown}>,v:string,f:string,n?:N,vis?:N){
const[vd,vb]=v.split('@'),[fd,fb]=f.split('@'),m=new T.Mesh(g,new T.ShaderMaterial({uniforms:u,transparent:!0,side:T.DoubleSide,forceSinglePass:!0,depthWrite:!1,blending:T.AdditiveBlending,vertexShader:H+vd+'void main(){'+vb+'}',fragmentShader:H+fd+(n?noiseGLSL:'')+'void main(){'+fb+'}'}))
m.frustumCulled=!1;m.visible=!!vis;m.renderOrder=ord;sc.add(m);return m
}
export function instancedQuad(cnt:N,attrs:Record<string,T.InstancedBufferAttribute>){
const g=new T.InstancedBufferGeometry()
g.setIndex(pl.index);g.setAttribute('position',pl.getAttribute('position'));g.setAttribute('uv',pl.getAttribute('uv'))
for(const k in attrs)g.setAttribute(k,attrs[k])
g.instanceCount=cnt;return g
}
export function contactShadows(g:G,rig:Rig,s:N,q=!1,p?:Parish,ragdollPos?:()=>T.Vector3|null){
const c=group(g,0,.012),b=sh(c,1.86*s,1.34*s),legs=q?[...rig.legs,rig.left,rig.right]:rig.legs,ft=legs.map(()=>sh(c,.77*s,.97*s)),t=v3(),rt=rig.root
return()=>{
if(!(c.visible=rt.visible))return
const rp=ragdollPos?.()
if(rp){
const lv=p?p.height:0,fl=p?floorAt(rp,p.gates):0
if(fl==null){b.visible=!1;ft.forEach(o=>o.visible=!1);return}
const h=clamp(1-(rp.y-fl-.15)*.75)
b.visible=h>.05;b.scale.set(1.86*s*h,1,1.34*s*h);b.position.set(rp.x,fl-lv,rp.z);b.rotation.y=0
for(let i=0;i<legs.length;i++){
const o=ft[i];legs[i].end.localToWorld(t.set(0,-.05*s,0))
const lfl=p?floorAt(t,p.gates):0
if(lfl==null){o.visible=!1;continue}
const sf=lfl-lv,w=clamp(1-(t.y-sf)*2.3)
o.visible=w>.05;o.position.set(t.x,sf,t.z);o.rotation.y=0;o.scale.set(.68*s*w,1,.82*s*w)
}
return
}
const{x,y,z}=rt.position,ry=rt.rotation.y,f=p&&flightAt(x,z,0,.94),lv=f?p.height:0,cl=f?clamp(max(f.z1-z,z-f.z2)/.94):1
b.visible=cl>0;b.scale.set(1.86*s*cl,1,1.34*s*cl);b.position.set(x,y,z);b.rotation.y=ry
for(let i=0;i<legs.length;i++){
const o=ft[i];legs[i].end.localToWorld(t.set(0,-.09*s,-.085*s))
const sf=f?f.height(t.z)-lv:y,w=clamp(1-(t.y-sf)*2.3),l=f?max(f.z1-t.z,t.z-f.z2):0
o.visible=w>.05;o.position.set(t.x,sf,f&&l<0?f.z1+(floor((t.z-f.z1)/f.run)+.5)*f.run:t.z);o.rotation.y=f?0:ry;o.scale.set((f?.66:.74*s)*w,1,(f?l>=0?min(1,l*2):f.run:s)*w)
}
}
}
const wrap=(v:N,s:N)=>v-s*round(v/s)
const puddle=(p:Parish,x:N,z:N,r:boolean)=>{
const a=areaAt({x,z},p.gates)
if(!a||/^(descent|bridge|lift)$/.test(a)||a==='steps'&&z>steps.z1||a==='foundry'&&x<40||a==='cistern'&&x<16||r&&!/^(street|steps|quay|gallery)$/.test(a))return
return elevation(a,z,p.gates)
}
export class Ripples{
p?:Parish;ev=iba(60,4);ph=iba(new Float32Array(60).fill(1),1);m:T.Mesh;i=0
constructor(g:G,p?:Parish){
this.p=p;this.m=fx(g,instancedQuad(60,{c:this.ev,a:this.ph}),0,{},
'A Q c;A F a;Y W o;Y F h,w;@h=a;o=2.*uv-1.;w=mix(.12,.34,S(.16,.55,c.w));G=P*M*Q(c.xyz+Z*(a<1.?sqrt(a)*c.w:0.)*2.,1.);',
'Y W o;Y F h,w;@F r=L(o),e=.027*sin(o.x*16.+o.y*9.+h*5.),b=X(.032,D(r)),s=w*(.64+.36*sin(o.x*8.+o.y*4.))*(1.-h)*(1.-h)*min(1.,.12/b)*I(.88,1.,r);C=Q(.46,.66,.86,(I(0.,b,B(r+e-.86))+I(0.,b,B(r-e-.58))*.52)*s);')
this.m.layers.set(1)
}
spawn(x:N,z:N,sz:N,r=!1){
const{p,ev,ph}=this;let y=0
if(p){const s=puddle(p,x,z,r);if(s==null)return!1;y=s;for(const d of[-sz,sz])if(puddle(p,x+d,z,r)!==y||puddle(p,x,z+d,r)!==y)return!1}
ev.setXYZW(this.i,x,y+.01,z,sz);ev.needsUpdate=!0;ph.setX(this.i,0);this.i=(this.i+1)%60;return!0
}
update(dt:N){
const{m,ph,p}=this;m.position.y=-(p?.height??0);m.visible=!1
for(let i=0;i<60;i++){const a=ph.getX(i);if(a<1){ph.setX(i,min(1,a+dt*1.85));m.visible=!0}}
ph.needsUpdate=m.visible
}
}
export function atmosphere(g:G,clk:Clock,p?:Parish){
const rnd=randomSource(7198),cnt=p?8084:1702,dr=v3(),wd=v3(.98,0,.27),sv={value:0},sd=Float32Array.from({length:cnt*4},rnd)
const st=fx(g,instancedQuad(cnt,{s:iba(sd,4)}),0,{t:clk,d:{value:dr},w:{value:wd},sv},
`U F t,sv;U V d,w;A Q s;Y W v;Y F g;@v=uv;V z=V(32.,32.,32.),e=cameraPosition-O[3].xyz,f=sv>.5?V(sin(t*1.1+s.x*29.)*.42,1.35+1.05*s.w,cos(t*.85+s.z*23.)*.35):V(0.,10.+4.*s.w,0.),k=(fract(s.xyz-(d*(sv>.5?.24:1.)+f*t+e)/z)-.5)*z;F l2=dot(k,k);if(l2<=1.||l2>=256.){G=Q(2.,2.,2.,1.);g=0.;return;}V q=e+k;${p
?'if(!(q.z>.51||q.x<-15.4||(q.z<-37.&&q.x<14.))){G=Q(2.,2.,2.,1.);g=0.;return;}F y=q.z<.51?0.:-3.7;if(B(q.x-25.)<2.85&&q.z<13.)y=-9.+.375*(q.z+3.);if(B(q.x)<5.4)y=-3.*clamp((q.z-4.)/10.,0.,1.);if(q.y<=y){G=Q(2.,2.,2.,1.);g=0.;return;}'
:`if(q.z>${-11.96*hall.length}||q.y<=0.){G=Q(2.,2.,2.,1.);g=0.;return;}`}Q m0=M*Q(q,1.);if(m0.z>.5){G=Q(2.,2.,2.,1.);g=0.;return;}Q c0=P*m0;if(B(c0.x)>c0.w*1.05+.25||B(c0.y)>c0.w*1.05+1.05){G=Q(2.,2.,2.,1.);g=0.;return;}F l=sqrt(l2),a=S(1.,2.6,l)*I(5.,16.,l)*${p?'S(y,y+.18,q.y)':'S(0.,.18,q.y)'};if(sv>.5){Q m=Q(m0.xyz,1.);m.xy+=(uv-.5)*(.013+.012*s.w)*(1.+.35*sin(t*2.+s.x*19.));G=P*m;g=a*(.22+.36*s.w*s.w);}else{V b=mat3(M)*(w+f);Q m=Q(m0.xyz+b*((.012+.017*fract(s.x*47.))*uv.y),1.);W u=normalize(b.xy-m.xy*b.z/min(m.z,-.01));m.xy+=W(u.y,-u.x)*(uv.x-.5)*.0038*-m.z;G=P*m;g=a*(.066+.226*s.w*s.w);}`,
'U F sv;Y F g;Y W v;@if(sv>.5){F r=L(v*2.-1.);C=Q(.74,.71,.68,g*I(.15,1.,r));}else{C=Q(.36,.48,.58,g*(1.-B(v.x*2.-1.))*(1.-v.y)*S(0.,.12,v.y));}',0,1),ripples=new Ripples(g,p)
st.layers.set(1)
if(!p){
const f=group(g);f.scale.set(hall.width,1,hall.length)
for(const s of[-1,1]){for(const[x,z]of[[3.48,-9.8],[4.14,8.57]])sh(f,2,1.8).position.set(s*x,.017,z);for(const z of[-10,-5,0,5,10])sh(f,4.4,4.4).position.set(s*6,.018,z)}
}
return{ripples,quality(on:boolean){st.visible=on},solstice(on:boolean){sv.value=on?1:0},update(dt:N){
const t=clk.value;wd.x=.98+.54*.83*sin(t*.83);dr.set(.98*t-.54*cos(t*.83),0,wd.z*t)
if(p&&st.visible&&sv.value<.5){
const h=p.height,{x,z}=p.hero;st.position.y=-h
if(!(h<-3&&z<-3))for(let i=0;i<sd.length;i+=52){
const r=sd[i+3],sp=10+4*r,y=wrap((sd[i+1]-.5)*32-sp*t,32),dk=y<-2?-3:0,dt0=(dk-y)/sp
if(dt0<0||dt0>=dt)continue
const dx=wrap((sd[i]-.5)*32-dr.x-x,32)+wd.x*dt0,dz=wrap((sd[i+2]-.5)*32-dr.z-z,32)+wd.z*dt0
if(abs(dx)<=9.5&&abs(dz)<=9.5&&dk===(z+dz>steps.z1?-3:0))ripples.spawn(x+dx,z+dz,.13+.18*r,!0)
}
}
ripples.update(dt)
}}
}
