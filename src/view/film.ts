import * as T from 'three'
import{currents}from './storm.ts'

type RT=T.WebGLRenderTarget;type SM=T.ShaderMaterial;type R=T.WebGLRenderer;type N=number;type B=boolean
const U='varying vec2 U;',M=`
#define Q float
#define W vec3
#define Y vec2
#define G vec4
#define J smoothstep
#define X texture2D
#define H abs
#define _ uniform
#define O(a,b,x) (1.-J(a,b,x))
`,D='_ sampler2D Z;_ G K;Q z(Y u){return K.x/(1.-textureLod(Z,u,0.).r*K.y);}',V0='void main(){'
const F0=`_ sampler2D I;_ W T;${V0}Y a=T.xy,b=Y(a.x,-a.y);W c=(X(I,U+a).rgb+X(I,U-a).rgb+X(I,U+b).rgb+X(I,U-b).rgb)*.25;if(T.z>0.)c=min(c,9.)*J(.33,1.5,max(c.r,max(c.g,c.b)));gl_FragColor=G(c,1.);}`,F1=`${D}_ highp sampler3D C;_ highp sampler2DShadow S;_ mat4 V,M;_ G E,P;_ bool B;_ int N;${V0}W a=W((2.*U-1.)*K.zw,-1.),R=mat3(M)*normalize(a),b=W(.014,-.003,.005)*P.x;Q L=min(52.,z(U)*length(a)),e=fract(52.982*fract(dot(gl_FragCoord.xy,Y(.06711056,.00583715)))),F=1./Q(N);G A=G(0.);for(int i=0;i<N;++i){Q u=(Q(i)+.18+e*.64)*F,t=L*u*(.63+.37*u);W p=E.xyz+R*t;if(H(p.y)>14.)break;W q=p*W(.023,.083,.025),l;Q s=texture(C,q-b).r,v=texture(C,q*2.56-b*1.81+s*.119).r,c=J(.39,.66,s*.53+v*.31+texture(C,q*W(6.1,3.4,5.2)-4.2*b+.16*v).r*.16),g=0.,r=0.;if(!B)l=W(.057,.106,.18)+W(.19,.45,.84)*O(1.4,6.3,H(p.x-(p.z+16.)*.22))*O(1.3,6.,H(p.y+.37*(p.z+16.)-5.));else if(p.x>15.&&p.x<56.&&p.z<-2.5&&p.z>-57.4&&p.y<8.6){Q n=27.-H(p.z+30.),x=mod(p.x-n*.225-15.,20.)-10.,y=p.y+n*.62-2.16;W f=(p-W(25.,-2.,-42.))*W(.21,.26,.21);g=-9.;r=(.022+.155*c)*O(-10.,-7.6,p.y+s);l=W(.064,.139,.165)+W(.96,1.61,2.02)*O(.36,.83,H(mod(x+.97,1.94)-.97))*O(2.4,3.35,H(x)+.25*H(y))*O(1.45,2.78,H(y))*O(5.,25.,n)+W(1.15,.41,.104)/(1.+dot(f,f));}else if(p.z<-8.&&p.z>-36.6&&p.x>-15.&&p.x<14.&&p.y>-.1){Q k=p.z+36.5,x=p.x-.41*k,y=p.y+.67*k,w=p.x+15.;l=W(.165,.095,.072)+W(2.25,1.08,.38)*(O(.45,1.64,H(mod(x+2.05,4.1)-2.05))*O(8.4,10.,H(x))*J(2.56,4.86,y)*O(9.1,13.,y+H(x)*.36)+O(1.2,4.1,length(Y(x,y-17.04)))*.83)+O(.68,2.05,H(mod(p.z-w*.41+24.5,5.5)-2.75))*O(2.42,5.,H(p.y+.55*w-7.75))*W(.87,.21,.14);}else{g=-3.*clamp((p.z-4.)*.1,0.,1.);if(H(p.x-25.)<3.1&&p.z<13.&&p.z>=-2.5)g=-9.+(p.z+3.)*.375;if(p.y<-4.&&p.z<-33.)g=-9.;W j=(V*G(p-W(0.,E.w,0.),1.)).xyz;l=mix(W(.072,.113,.17),W(.57,.398,.218),mix(texture(S,j),.21,J(.39,.49,max(H(j.x-.5),H(j.y-.5)))))+W(.26,.43,.74)*P.w;}Q h=p.y-g,d=(.0035+.0057*c+.044*c*c*O(-.2,1.45,h+1.19-1.48*s-.84*v))*O(2.,13.,h)+r;A+=(1.-A.a)*(1.-exp(-d*L*F*(.63+.74*u)*J(1.1,5.2,t)))*G(l,1.);}gl_FragColor=A;}`,F2=`${D}_ sampler2D I,D,A,B,C,E;_ G P,S;_ bool F;W s(Y p){return X(I,p).rgb;}Q l(W c){return dot(c,W(.299,.587,.114));}W vp(Y u){return W((u*2.-1.)*K.zw,-1.)*z(u);}${V0}Y v=U*2.-1.,x=S.xy*.7,y=Y(x.x,-x.y);Q q=dot(v,v),a=l(s(U-x)),b=l(s(U+y)),d=l(s(U-y)),e=l(s(U+x)),M=max(max(a,b),max(d,e));W c=s(U);if(M-min(min(a,b),min(d,e))>=max(.008,M*.2)){Y r=Y(-a-b+d+e,a+d-b-e);r*=S.xy/max(length(r),.01)*.71;c=c*.4+.3*(s(U+r)+s(U-r));}if(F){W p=vp(U),n=normalize(cross(dFdx(p),dFdy(p)));if(-p.z<=32.){Y sz=.5/(-p.z*K.zw),r=Y(.84,.54);Q k=0.;for(int i=0;i<12;++i){r=mat2(-.73737,.67549,-.67549,-.73737)*r;Q t=(Q(i)+.5)/12.;W w=vp(U+r*sz*(.035+.58*t*t))-p;Q ln=max(.001,length(w));k+=max(0.,dot(n,w)/ln-.119)*O(.12,.73,ln);}c*=1.-min(.46,.145*k)*O(15.,32.,-p.z)*O(.18,1.,l(c));}}Q h=z(U),m=0.;Y o=U*S.zw-.5,j=floor(o),f=fract(o);G g=G(0.);for(int i=0;i<4;i++){Y k=Y(i%2,i/2),u=(j+k+.5)/S.zw,w=mix(1.-f,f,k);Q dl=(z(u)-h)/(h*.058+.25),t=w.x*w.y/(1.+dl*dl);g+=X(D,u)*t;m+=t;}g/=max(m,.005);c=c*(1.-g.a)+g.rgb+X(A,U).rgb*.14+X(B,U).rgb*.16+X(C,U).rgb*.23+X(E,U).rgb*.25;c=max(c*(1.-.58*J(.12,2.05,q))+(.06+q*q)*P.y*W(.29,.006,.001)+P.z*W(.19,.58,1.),0.);c=c*(2.25*c+.09)/(c*(2.2*c+.68)+.18);c=pow(clamp(mix(W(l(c)),c,.92),0.,1.),W(.4545));c+=W(.008,.014,.019)*(1.-c)+(fract(52.982*fract(dot(gl_FragCoord.xy,Y(.06711,.0058388))+P.x*.01))-.5)*.017;gl_FragColor=G(c,1.);}`
const O=new T.OrthographicCamera(-1,1,1,-1,0,2),Q=Object.assign(new T.Mesh(new T.PlaneGeometry(2,2)),{frustumCulled:!1}),S=new T.Scene().add(Q),{ceil:C,max:MX,min,sqrt}=Math,u=(value:unknown=0)=>({value}),v4=()=>u(new T.Vector4()),m4=()=>u(new T.Matrix4()),sm=(f:string,uniforms:Record<string,T.IUniform>)=>new T.ShaderMaterial({vertexShader:`${U}${V0}U=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:U+M+f,depthTest:!1,depthWrite:!1,uniforms}),pass=(r:R,m:SM,t:RT|null)=>{Q.material=m;r.setRenderTarget(t);r.render(S,O)}

export class Film{
 readonly input:RT
 #l:RT[];#h:RT;#a:SM;#b:SM;#f:SM
 constructor(hdr:B,district:B){
  const d=new T.DepthTexture(1,1),rt=(x?:T.RenderTargetOptions)=>new T.WebGLRenderTarget(1,1,{type:hdr?T.HalfFloatType:T.UnsignedByteType,depthBuffer:!1,...x}),K=v4(),P=v4(),Z=u(d),i=this.input=rt({depthBuffer:!0,depthTexture:d}),h=this.#h=rt(),l=this.#l=[0,0,0,0,0].map(()=>rt()),[,A,B,C,E]=l.map(t=>u(t.texture))
  this.#b=sm(F0,{I:u(),T:u(new T.Vector3())})
  this.#a=sm(F1,{C:currents,Z,K,P,E:v4(),M:m4(),B:u(district),N:u(22),V:m4(),S:u()})
  this.#f=sm(F2,{I:u(i.texture),Z,K,P,S:v4(),F:u(!0),D:u(h.texture),A,B,C,E})
 }
 resize(w:N,h:N,l:B){
  const o=this,u=o.#f.uniforms,r=min(l?.25:.5,sqrt((l?64000:342000)/(w*h))),x=C(w*r),y=C(h*r)
  o.input.setSize(w,h);o.#h.setSize(x,y);u.F.value=!l;u.S.value.set(1/w,1/h,x,y);o.#a.uniforms.N.value=l?11:22
  for(const t of o.#l)t.setSize(w=MX(1,C(w/2)),h=MX(1,C(h/2)))
 }
 finish(r:R,c:T.PerspectiveCamera,m:T.DirectionalLight,el:N,t:N,h:N,f:N,l:N){
  const o=this,i=o.input,a=o.#a.uniforms,b=o.#b.uniforms,e=c.projectionMatrix.elements,p=c.position,s=m.shadow,n=c.near
  a.P.value.set(t,h,f,l);a.E.value.set(p.x,p.y+el,p.z,el)
  a.K.value.set(n,1-n/c.far,1/e[0],1/e[5]);a.M.value.copy(c.matrixWorld)
  a.V.value.copy(s.matrix);a.S.value=s.map?.depthTexture
  pass(r,o.#a,o.#h)
  let x=i
  for(const d of o.#l){
   const k=x==i,q=k?.5:.93
   b.I.value=x.texture;b.T.value.set(q/x.width,q/x.height,+k)
   pass(r,o.#b,d);x=d
  }
  pass(r,o.#f,null)
 }
}
