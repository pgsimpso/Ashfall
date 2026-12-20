import * as T from 'three'
import type{Materials}from '../art/materials.ts'
import{clamp,lerp,randomSource,smooth}from '../game/math.ts'

type N=number
export const currents={value:(()=>{
 const n=64,rnd=randomSource(215),v=new Float32Array(n**3),lf=T.LinearFilter,rw=T.RepeatWrapping
 for(let s=8,wt=.55;s>=1;s/=2,wt*=.54){
  const w=n/s,w2=w*w,a=Float32Array.from({length:w*w2},()=>rnd()-.5),f=(i:N)=>smooth(i%s/s)
  for(let z=0,i=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const f0=(z/s|0)*w2,t0=(y/s|0)*w,t1=(t0+w)%w2,l=x/s|0,r=(l+1)%w,fx=f(x),fy=f(y),g=(p:N)=>lerp(lerp(a[p+t0+l],a[p+t0+r],fx),lerp(a[p+t1+l],a[p+t1+r],fx),fy)
   v[i++]+=wt*lerp(g(f0),g((f0+w2)%a.length),f(z))
  }
 }
 return Object.assign(new T.Data3DTexture(Uint8Array.from(v,x=>clamp(128+x*325,0,255)),n,n,n),{format:T.RedFormat,magFilter:lf,minFilter:lf,wrapS:rw,wrapT:rw,wrapR:rw,needsUpdate:!0})
})()}

export const stormGLSL='uniform sampler2D city,overcast;uniform highp sampler3D currents;uniform float altitude,lightning,clock;vec3 skyRadiance(vec3 r,float y,float b){vec3 d=normalize(r),g=vec3(.008,6e-4,.0032)*clock;float l=max(1e-4,length(d.xz)),u=(atan(d.x,d.z+1e-5)-.67)*.63661977,v=.5+(y+altitude-30.6)/138.+.732*d.y/l,o=smoothstep(.72,.967,dot(d.xz/l,vec2(-.183,-.983))),k=.39+.081*smoothstep(.53,.67,abs(mod(u+1.,2.)-1.))+.3*o,w=texture(currents,d*.49+g).r-.5,s=texture(currents,d*1.23+g*1.7+w*.076).r-.5,a=clock*.03;return mix(textureLod(city,vec2(u,v),b).rgb*mix(vec3(.87,.96,1.05),vec3(1.23),o),mix(textureLod(overcast,d.xz*.5/(1.+max(0.,d.y))+.5+(.022*vec2(w,s)+.012*vec2(sin(a),cos(a)))*smoothstep(.1,.72,d.y),b).rgb*vec3(.9,.985,1.11)*(1.+.46*w+.24*s),vec3(.28,.255,.217),(1.-smoothstep(.08,.34,d.y))*.52),smoothstep(k-.016,k+.2,v+.072*w))*(1.+.64*lightning)+vec3(.37,.62,.92)*lightning*pow(max(0.,dot(d,vec3(.628,.692,-.356))),5.);}'

export function storm(s:T.Scene,m:Materials,clock:{value:N}){
 const c=Object.assign(m.map('houston'),{wrapS:T.MirroredRepeatWrapping,wrapT:T.ClampToEdgeWrapping}),v=(value:unknown=0)=>({value}),u={city:v(c),overcast:v(m.map('overcast')),currents,clock,altitude:v(),lightning:v()},k=new T.Mesh(new T.BoxGeometry(2,2,2),new T.ShaderMaterial({side:T.BackSide,depthWrite:!1,uniforms:u,vertexShader:'varying vec3 D;void main(){D=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}',fragmentShader:`varying vec3 D;${stormGLSL}void main(){gl_FragColor=vec4(skyRadiance(D,cameraPosition.y,0.),1.);}`}))
 k.frustumCulled=!1;k.renderOrder=10;s.add(k);return u
}
