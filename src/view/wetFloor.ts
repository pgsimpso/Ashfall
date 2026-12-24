import * as T from 'three'
import{mesh}from '../art/model.ts'
import{hall}from '../game/moves.ts'
import type{Maps}from '../art/materials.ts'

type M=T.MeshStandardMaterial;type N=number;type B=boolean
const C=new T.PerspectiveCamera(),D=new T.Vector3(),U=(value:unknown)=>({value})
export class WetFloor{
 readonly ground=new T.Group()
 readonly stone:M
 readonly slate:M
 #t:T.WebGLRenderTarget;#v=new T.Vector4(0,0,1,0)
 constructor(s:T.Scene,m:Maps,h:B,c=!0){
  const gr=this.ground,t=this.#t=new T.WebGLRenderTarget(1,1,{type:h?T.HalfFloatType:T.UnsignedByteType,stencilBuffer:!1}),v=this.#v,mat=(k:string)=>{
   const mt=new T.MeshStandardMaterial({map:m(k),normalMap:m(k+'-n'),color:0x9ba4ad,roughness:.74,metalness:.06,normalScale:new T.Vector2(.95,.95),envMapIntensity:.04})
   mt.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,{M:U(t.texture),K:U(m('flagstone-height')),Q:U(m('basalt-n')),U:U(v),O:U(k=='slate'?.055:0)})
    sh.vertexShader='varying float H;\n'+sh.vertexShader.replace('#include <begin_vertex>','$&\nH=(modelMatrix*vec4(position,1.)).y;')
    sh.fragmentShader='varying float H;uniform sampler2D M,K,Q;uniform vec4 U;uniform float O;vec3 C(vec2 p){return texture2D(M,p).rgb;}\n'+sh.fragmentShader
     .replace('#include <roughnessmap_fragment>','$&\nvec2 X=texture2D(Q,vMapUv*.38).xy-.5;float W=1.-smoothstep(.46,.76,texture2D(K,vMapUv).r+X.x*.46);roughnessFactor=mix(.84,.46,W);diffuseColor.rgb*=.84+.34*X.y-W*.28;')
     .replace('#include <normal_fragment_maps>','$&\nnormal=normalize(normal-(tbn[0]+tbn[1])*O);')
     .replace('#include <lights_fragment_maps>','')
     .replace('#include <opaque_fragment>','outgoingLight-=reflectedLight.directSpecular*(.94-W*.16);if(U.z>0.){vec2 p=gl_FragCoord.xy/U.xy,l=vec2(0.,roughnessFactor*.018);p.y=1.-p.y;vec3 v=geometryViewDir;p+=clamp((reflect(reflect(-v,normal),nonPerturbedNormal)+v).xy*vec2(.35*U.y/U.x,-.21)+.02*X+.009*(texture2D(Q,vMapUv*4.+vec2(-.009,.014)*U.w).xy-.5),-.065,.065)*(1.-W*.62)*smoothstep(0.,.08,min(p,1.-p));outgoingLight+=min(C(p)*.5+(C(p-l)+C(p+l))*.25,1.8)*(.018+.19*pow(1.-saturate(dot(v,normal)),2.8))*(.22+W*.72)*(1.-smoothstep(.02,.42,abs(H)));}\n$&')
   }
   return mt
  }
  s.add(gr)
  const st=this.stone=mat('flagstone'),sl=this.slate=mat('slate'),{width:W,length:L}=hall
  if(!c)return
  for(const[mt,x,w,u,q]of[[st,0,5.4,2,14],[sl,-6.7,8,1.9,7],[sl,6.7,8,1.9,7]]as const){
   const g=new T.PlaneGeometry(w*W,27*L),a=g.attributes.uv
   for(let i=0;i<a.count;i++)a.setXY(i,a.getX(i)*u*W,a.getY(i)*q*L)
   const b=mesh(gr,g,mt,[x*W,0,0]);b.rotation.x=-Math.PI/2;b.castShadow=!1
  }
 }
 resize(w:N,h:N,r:B,s=.42){this.#v.set(w,h,+r,this.#v.w);this.#t.setSize(r?Math.max(1,Math.ceil(w*s)):1,r?Math.max(1,Math.ceil(h*s)):1)}
 render(r:T.WebGLRenderer,s:T.Scene,c:T.PerspectiveCamera,t:N){
  const o=this,v=o.#v;v.w=t;if(!v.z)return
  C.copy(c);C.layers.set(0);C.position.y*=-1;c.getWorldDirection(D).y*=-1;C.lookAt(D.add(C.position));C.updateMatrixWorld()
  const P=C.projectionMatrix,w=C.matrixWorld.elements,p=P.elements,k=Math.abs(w[1]/p[0])+Math.abs(w[5]/p[5])-w[9]+w[13]/c.far
  if(k<=0)return
  const x=2/k,g=o.ground,u=r.shadowMap
  p[2]=w[1]*x;p[6]=w[5]*x;p[10]=w[9]*x+1;p[14]=w[13]*x;C.projectionMatrixInverse.copy(P).invert()
  g.visible=u.autoUpdate=!1;r.setRenderTarget(o.#t);r.render(s,C);g.visible=u.autoUpdate=!0
 }
}
