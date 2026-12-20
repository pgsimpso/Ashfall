import*as T from'three'

type N=number
type Z=string
type S=T.MeshStandardMaterial
export const loadMaps=async()=>{
 const l=new T.TextureLoader(),m=new Map<Z,T.Texture>()
 await Promise.all(Object.entries(import.meta.glob<Z>(['../assets/*.webp','!../assets/equipment.webp','!../assets/print.webp'],{eager:true,query:'?url',import:'default'})).map(async([f,u])=>{
  const n=f.slice(10,-5),t=await l.loadAsync(u);t.name=n;t.anisotropy=4
  if(!/-(n|height)$/.test(n))t.colorSpace='srgb'
  if(n!=='angel'&&n!=='sky')t.wrapS=t.wrapT=1e3
  m.set(n,t)
 }))
 return(n:Z)=>{const t=m.get(n);if(!t)throw Error('Unknown texture '+n);return t}
},
 glow=(c:N,b:N)=>new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(b),side:2}),
 solid=(c:N,roughness=.55,metalness=.02)=>new T.MeshStandardMaterial({color:c,roughness,metalness}),
 materials=(map:Maps)=>{
  const I='iron',B='basalt',w=map(I).clone(),s=solid,g=glow,
   M=(c:N,r:N,m:N,nm:Z,q=1,o?:Partial<S>):S=>{const a=Object.assign(s(c,r,m),{normalMap:map(nm+'-n'),...o});return a.normalScale.setScalar(q),a},
   t=(n:Z,c:N,r:N,m:N,q=1,nm=n)=>M(c,r,m,nm,q,{map:map(n)}),l=(c:N,r:N,q=.4,side:T.Side=0)=>M(c,r,.19,'grain',q,{roughnessMap:w,map:w,side})
  w.colorSpace='';w.needsUpdate=!0
  const r={
   stone:t('ashlar',0xc0bdb7,.85,0,1.15),cut:t(I,0xbbb4aa,.79,.04,1.9,B),rock:t(B,0xe6edf7,.62,.21,.6),wood:t(I,0x905037,.68,.04),
   iron:t(I,0xa5a9b4,.39,.68),steel:t(I,0xe7efff,.34,.64),bronze:M(0x997047,.41,.72,I),brass:M(0xd9a856,.33,.67,I),
   black:s(0x151619,.48,.23),rubber:l(0x292729,1.48),coat:l(0x464545,1.12,.94,2),trim:l(0x665c54,1.32,.4,2),
   hide:l(0x65402b,1.47),canvas:l(0x544e46,1.84,1.04),helm:l(0x393934,.96,.51),stripe:l(0xf5ce48,1.56),
   tape:l(0xf3ecc7,1.42),glass:s(0x513314,.2,.68),armor:t(B,0xe6e6ef,.35,.52,.43),horn:t(I,0x8d8082,.48,.28,1.7),
   ash:t(I,0x6e696d,.58,.08,.48,B),hot:g(0xff3806,1.65),heart:g(0xff821b,3.55),eye:g(0xffcc65,13),aqua:g(0x62d8ff,6),candle:g(0xffbb5f,7),map,
  }
  return r.armor.color.multiplyScalar(2),r
 }
export function tint<K extends S|T.MeshBasicMaterial>(m:K,c?:N,p?:Partial<K>):K{const o=m.clone()as K;if(c!=null)o.color.set(c);return p?Object.assign(o,p):o}
export type Maps=Awaited<ReturnType<typeof loadMaps>>
export type Materials=ReturnType<typeof materials>
