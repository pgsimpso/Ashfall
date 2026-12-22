import * as T from 'three'
import type{Materials}from '../art/materials.ts'
import{clamp,randomSource,smooth}from '../game/math.ts'

type N=number
export const currents={value:(()=>{
 const n=64,rnd=randomSource(215),v=new Float32Array(n**3),lf=T.LinearFilter,rw=T.RepeatWrapping
 for(let s=8,wt=.55;s>=1;s/=2,wt*=.54){
  const w=n/s,w2=w*w,wm=w-1,a=new Float32Array(w*w2),ft=Float32Array.from({length:s},(_,k)=>smooth(k/s))
  for(let k=0;k<a.length;k++)a[k]=rnd()-.5
  let idx=0
  for(let z=0;z<n;z++){
   const z0=(z/s|0)*w2,z1=((z/s|0)+1&wm)*w2,fz=ft[z%s]
   for(let y=0;y<n;y++){
    const t0=(y/s|0)*w,t1=((y/s|0)+1&wm)*w,fy=ft[y%s]
    const p00=z0+t0,p01=z0+t1,p10=z1+t0,p11=z1+t1
    for(let x=0;x<n;x++){
     const l=x/s|0,r=(l+1)&wm,fx=ft[x%s]
     const a0=a[p00+l]+(a[p00+r]-a[p00+l])*fx,a1=a[p01+l]+(a[p01+r]-a[p01+l])*fx
     const b0=a[p10+l]+(a[p10+r]-a[p10+l])*fx,b1=a[p11+l]+(a[p11+r]-a[p11+l])*fx
     const g0=a0+(a1-a0)*fy,g1=b0+(b1-b0)*fy
     v[idx++]+=wt*(g0+(g1-g0)*fz)
    }
   }
  }
 }
 const out=new Uint8Array(v.length)
 for(let i=0;i<v.length;i++)out[i]=clamp(128+v[i]*325,0,255)
 return Object.assign(new T.Data3DTexture(out,n,n,n),{format:T.RedFormat,magFilter:lf,minFilter:lf,wrapS:rw,wrapT:rw,wrapR:rw,needsUpdate:!0})
})()}

export const stormGLSL='uniform sampler2D city,overcast;uniform highp sampler3D currents;uniform float altitude,lightning,clock;vec3 skyRadiance(vec3 r,float y,float b){vec3 d=normalize(r),g=vec3(.008,6e-4,.0032)*clock;float l=max(1e-4,length(d.xz)),u=(atan(d.x,d.z+1e-5)-.67)*.63661977,v=.5+(y+altitude-30.6)/138.+.732*d.y/l,o=smoothstep(.72,.967,dot(d.xz/l,vec2(-.183,-.983))),k=.39+.081*smoothstep(.53,.67,abs(mod(u+1.,2.)-1.))+.3*o,w=texture(currents,d*.49+g).r-.5,t=smoothstep(k-.016,k+.2,v+.072*w);vec3 ct=t<1.?textureLod(city,vec2(u,v),b).rgb*mix(vec3(.87,.96,1.05),vec3(1.23),o):vec3(0.),ov=vec3(0.);if(t>0.){float s=texture(currents,d*1.23+g*1.7+w*.076).r-.5,a=clock*.03;ov=mix(textureLod(overcast,d.xz*.5/(1.+max(0.,d.y))+.5+(.022*vec2(w,s)+.012*vec2(sin(a),cos(a)))*smoothstep(.1,.72,d.y),b).rgb*vec3(.9,.985,1.11)*(1.+.46*w+.24*s),vec3(.28,.255,.217),(1.-smoothstep(.08,.34,d.y))*.52);}vec3 res=t<=0.?ct:t>=1.?ov:mix(ct,ov,t);return lightning>0.?res*(1.+.64*lightning)+vec3(.37,.62,.92)*lightning*pow(max(0.,dot(d,vec3(.628,.692,-.356))),5.):res;}'

export function storm(s:T.Scene,m:Materials,clock:{value:N}){
 const c=Object.assign(m.map('houston'),{wrapS:T.MirroredRepeatWrapping,wrapT:T.ClampToEdgeWrapping}),v=(value:unknown=0)=>({value}),u={city:v(c),overcast:v(m.map('overcast')),currents,clock,altitude:v(),lightning:v()},k=new T.Mesh(new T.BoxGeometry(2,2,2),new T.ShaderMaterial({side:T.BackSide,depthWrite:!1,uniforms:u,vertexShader:'varying vec3 D;void main(){D=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}',fragmentShader:`varying vec3 D;${stormGLSL}void main(){gl_FragColor=vec4(skyRadiance(D,cameraPosition.y,0.),1.);}`}))
 k.frustumCulled=!1;k.renderOrder=10;s.add(k);return u
}
