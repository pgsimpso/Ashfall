import*as T from'three'

type N=number
type Z=string
type S=T.MeshStandardMaterial
const retroTiles=new Set(['ashlar','flagstone','slate','iron','basalt','ashlar-n','flagstone-n','slate-n','iron-n','basalt-n'])
export const loadMaps=async()=>{
 const l=new T.TextureLoader(),m=new Map<Z,T.Texture>()
 await Promise.all(Object.entries(import.meta.glob<Z>(['../assets/*.webp','!../assets/equipment.webp','!../assets/relics.webp','!../assets/print.webp'],{eager:true,query:'?url',import:'default'})).map(async([f,u])=>{
  const n=f.slice(10,-5),t=await l.loadAsync(u);t.name=n
  if(!/-(n|height)$/.test(n))t.colorSpace='srgb'
  if(n!=='angel'&&n!=='sky')t.wrapS=t.wrapT=T.RepeatWrapping
  if(retroTiles.has(n)){
   // Neo-retro PS2/early-PS3 crisp texel craft: sharp nearest magnification + mipmapped minification.
   t.magFilter=T.NearestFilter
   t.minFilter=T.LinearMipmapNearestFilter
   t.anisotropy=2
  }else{
   t.anisotropy=4
  }
  m.set(n,t)
 }))
 return(n:Z)=>{const t=m.get(n);if(!t)throw Error('Unknown texture '+n);return t}
},
 glow=(c:N,b:N)=>new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(b),side:2}),
 // De-PBR base material: higher roughness floor, clamped metalness, restrained specular response.
 solid=(c:N,roughness=.78,metalness=.06)=>new T.MeshStandardMaterial({color:c,roughness:Math.max(.52,roughness),metalness:Math.min(.48,metalness),envMapIntensity:.32}),
 materials=(map:Maps)=>{
  const I='iron',B='basalt',w=map(I).clone(),s=solid,g=glow,
   M=(c:N,r:N,m:N,nm:Z,q=1,o?:Partial<S>):S=>{const a=Object.assign(s(c,r,m),{normalMap:map(nm+'-n'),...o});return a.normalScale.setScalar(q),a},
   t=(n:Z,c:N,r:N,m:N,q=1,nm=n)=>M(c,r,m,nm,q,{map:map(n)}),l=(c:N,r:N,q=.45,side:T.Side=0)=>M(c,r,.12,'grain',q,{roughnessMap:w,map:w,side})
  w.colorSpace='';w.needsUpdate=!0
  const r={
   stone:t('ashlar',0xb5b2aa,.94,0,1.25),cut:t(I,0xa8a196,.88,.04,1.65,B),rock:t(B,0xcfd6df,.82,.12,.85),wood:t(I,0x7d4c37,.84,.04),
   iron:t(I,0x8d929c,.62,.42,1.15),steel:t(I,0xc0c9d4,.56,.46,1.05),bronze:M(0x8a643d,.62,.44,I,1.05),brass:M(0xbd904a,.56,.46,I,1.0),
   black:s(0x16171a,.76,.14),rubber:l(0x28272a,1.42),coat:l(0x414042,1.28,.88,2),trim:l(0x5e554c,1.38,.44,2),
   hide:l(0x5c3a27,1.45),canvas:l(0x4e4942,1.76,.98),helm:l(0x363632,1.02,.56),stripe:l(0xd6b03e,1.52),
   tape:l(0xd9d0ae,1.44),glass:s(0x483018,.48,.42),armor:t(B,0xc8c8d4,.6,.36,.62),horn:t(I,0x847674,.74,.16,1.55),
   ash:t(I,0x645f64,.82,.06,.75,B),hot:g(0xff420a,1.55),heart:g(0xff821b,3.15),eye:g(0xffc966,11.5),aqua:g(0x58ccf2,5.4),candle:g(0xffb657,6.4),map,
  }
  return r.armor.color.multiplyScalar(1.65),r
 }
export function tint<K extends S|T.MeshBasicMaterial>(m:K,c?:N,p?:Partial<K>):K{const o=m.clone()as K;if(c!=null)o.color.set(c);return p?Object.assign(o,p):o}
export type Maps=Awaited<ReturnType<typeof loadMaps>>
export type Materials=ReturnType<typeof materials>
