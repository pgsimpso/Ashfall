import * as T from 'three'
import type{XYZ}from '../art/model.ts'
import{randomSource}from '../game/math.ts'

type N=number
const L=T.LinearFilter,R=T.RepeatWrapping,tex=(d:Uint8Array,r?:boolean)=>Object.assign(new T.DataTexture(d,128,128),{magFilter:L,minFilter:r?T.LinearMipmapLinearFilter:L,needsUpdate:!0},r&&{wrapS:R,wrapT:R,generateMipmaps:!0}),g=new Uint8Array(65536).fill(255),rnd=randomSource(8821)
for(let i=0;i<16384;i++){const r=Math.hypot((i&127)-63.5,(i>>7)-63.5)/64;g[i*4+3]=255*(.79*Math.max(0,1-r)**3.2+.21*Math.exp(-r*r*64))}
export const glowTex=tex(g),flowTex=tex(Uint8Array.from({length:65536},()=>rnd()*256),!0),flamePlane=new T.PlaneGeometry(1,1)

export function halo(p:T.Object3D,x:XYZ,c:N,s:N,i:N){
 const m=new T.SpriteMaterial({map:glowTex,color:new T.Color(c).multiplyScalar(i),depthWrite:!1,transparent:!0,blending:T.AdditiveBlending}),l=new T.Sprite(m)
 m.onBeforeCompile=o=>{o.fragmentShader=o.fragmentShader.replace('#include <fog_fragment>','\n#ifdef USE_FOG\ngl_FragColor.a*=smoothstep(.35,1.85,vFogDepth);\n#ifdef FOG_EXP2\nfloat d=fogDensity*vFogDepth;gl_FragColor.a*=exp(-d*d);\n#endif\n#endif\n')}
 l.position.set(...x);l.scale.set(s,s,1);l.renderOrder=6;l.userData.halo=!0;p.add(l);return l
}

export const noiseGLSL='float hash12(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float noise(vec2 p){vec2 a=floor(p),f=fract(p),e=vec2(1.,0.);f*=f*(3.-2.*f);return mix(mix(hash12(a),hash12(a+e),f.x),mix(hash12(a+e.yx),hash12(a+1.),f.x),f.y);}float fbm(vec2 p){return noise(p)*.53+noise(p*2.05)*.27+noise(p*4.16)*.14+noise(p*8.42)*.06;}'
const H=`#define J smoothstep
#define Q float
#define W vec3
#define Y vec2
#define G vec4
#define _ uniform
varying Y U;varying Q V;`,fV=`${H}_ G S;_ Q drift;
#ifdef FOG_EXP2
_ Q fogDensity;
#endif
void main(){U=uv;Q y=uv.y;G c=modelViewMatrix[3];V=J(.32,1.45,-c.z);
#ifdef FOG_EXP2
Q z=fogDensity*c.z;V*=exp(-z*z);
#endif
W u=mix(viewMatrix[1].xyz*length(modelMatrix[1].xyz),modelViewMatrix[1].xyz,S.w);c.xyz+=u*S.y*(y-.088);c.xy+=Y(u.y,-u.x)/max(length(u.xy),.001)*S.x*length(modelMatrix[0].xyz)*(position.x+drift*y*y);gl_Position=projectionMatrix*c;}`,fF=`${H}_ sampler2D F;_ G S;_ Q clock;G q(Y p){p+=S.z*Y(1.,1.618);Y f=fract(p);return texture2D(F,(p+f*(1.-f)*(2.*f-1.)+.5)/128.)-.5;}void main(){Q h=U.y,x=U.x*2.-1.,B=S.w,t=clock*(2.17-.4*B);G l=q(Y(x*1.34+h*.67,h*3.7-t));Q b=l.r*(.19+h*1.04);Y p=Y((x+b)*4.3,h*5.4-t*1.74)+l.gb*1.31;G c=q(p),d=q(p*Y(2.7,1.9)+c.rg*1.84);Q e=.84-abs(x+b+.23*c.g+.05*d.r)*(.9+h*.39)-h*(.9+h*.24)+.27*l.a+.43*c.b+.27*d.b+.09*q(p*5.4+d.rg*2.).a-.85*(1.-J(.01,.17,h+c.b*.044)),a=J(-.03,.19,e)*J(0.,.32,1.-abs(x))*J(0.,.09,h)*(1.-J(.68,1.,h));gl_FragColor=G(mix(mix(mix(W(1.33,.038,.002),W(.01,.14,1.8),B),mix(W(4.82,.82,.045),W(.048,1.67,4.2),B),J(.025,.36,e)),mix(W(7.3,3.87,.92),W(1.28,3.69,6.15),B),J(.32,.66,e+d.g*.29)),a*V);}`

export const flameInstVert=`${H}attribute G aS;attribute Q aD;varying G vS;
#ifdef FOG_EXP2
_ Q fogDensity;
#endif
void main(){U=uv;vS=aS;Q y=uv.y;mat4 wm=modelMatrix*instanceMatrix;mat4 mv=viewMatrix*wm;G c=mv[3];V=J(.32,1.45,-c.z);
#ifdef FOG_EXP2
Q z=fogDensity*c.z;V*=exp(-z*z);
#endif
W u=mix(viewMatrix[1].xyz*length(wm[1].xyz),mv[1].xyz,aS.w);c.xyz+=u*aS.y*(y-.088);c.xy+=Y(u.y,-u.x)/max(length(u.xy),.001)*aS.x*length(wm[0].xyz)*(position.x+aD*y*y);gl_Position=projectionMatrix*c;}`

export const flameInstFrag=`${H}varying G vS;_ sampler2D F;_ Q clock;G q(Y p){p+=vS.z*Y(1.,1.618);Y f=fract(p);return texture2D(F,(p+f*(1.-f)*(2.*f-1.)+.5)/128.)-.5;}void main(){Q h=U.y,x=U.x*2.-1.,B=vS.w,t=clock*(2.17-.4*B);G l=q(Y(x*1.34+h*.67,h*3.7-t));Q b=l.r*(.19+h*1.04);Y p=Y((x+b)*4.3,h*5.4-t*1.74)+l.gb*1.31;G c=q(p),d=q(p*Y(2.7,1.9)+c.rg*1.84);Q e=.84-abs(x+b+.23*c.g+.05*d.r)*(.9+h*.39)-h*(.9+h*.24)+.27*l.a+.43*c.b+.27*d.b+.09*q(p*5.4+d.rg*2.).a-.85*(1.-J(.01,.17,h+c.b*.044)),a=J(-.03,.19,e)*J(0.,.32,1.-abs(x))*J(0.,.09,h)*(1.-J(.68,1.,h));gl_FragColor=G(mix(mix(mix(W(1.33,.038,.002),W(.01,.14,1.8),B),mix(W(4.82,.82,.045),W(.048,1.67,4.2),B),J(.025,.36,e)),mix(W(7.3,3.87,.92),W(1.28,3.69,6.15),B),J(.32,.66,e+d.g*.29)),a*V);}`

export function flame(p:T.Object3D,x:XYZ,w:N,h:N,clock:{value:N},e=0,b=!1){
 const f=new T.Mesh(flamePlane,new T.ShaderMaterial({uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),S:{value:[w,h,e,+b]},clock,F:{value:flowTex},drift:{value:0}},side:T.DoubleSide,forceSinglePass:!0,depthWrite:!1,transparent:!0,fog:!0,vertexShader:fV,fragmentShader:fF}))
 f.frustumCulled=!1;f.position.set(...x);f.renderOrder=4;f.userData.flame=!0;p.add(f);return f
}
