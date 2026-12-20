import{newCase,type CaseFile}from'../game/parish.ts'
import{areaAt}from'../game/layout.ts'
const S:any={},{isInteger:I,isFinite:F}=Number,P='ashfall.',
rd=(k:any)=>{try{return k in S?S[k]:localStorage.getItem(P+k)}catch{return null}},
wr=(k:any,v:any)=>{const s=''+v;try{localStorage.setItem(P+k,s);delete S[k]}catch{S[k]=s}}
export const preferences={muted:rd('muted')=='true',reduced:(rd('reduced')??''+matchMedia('(prefers-reduced-motion: reduce)').matches)=='true',low:rd('low')=='true'},
toggle=(k:keyof typeof preferences)=>wr(k,preferences[k]=!preferences[k]),
progress={get unlocked(){let l=1;while(+rd('best.'+l)!>0)l++;return l},get selected(){const n=+rd('selected')!;return I(n)&&n>0?Math.min(n,this.unlocked):1},set selected(n:number){wr('selected',n)}},
record=(l:number,s:number,w:boolean)=>{const k='best.'+l,b=+rd(k)!||0;return w&&(!b||s<b)?(wr(k,s),{best:s,improved:b>0}):{best:b,improved:!1}},
duration=(s:number)=>{const t=Math.round(s*10);return(t/600|0)+':'+((t%600)/10).toFixed(1).padStart(4,'0')},
saveCase=(f:CaseFile)=>wr('case.1',JSON.stringify(f)),
loadCase=():CaseFile=>{
const r=newCase(),w=rd('case.1')
if(w)try{
const d=JSON.parse(w)
if(d&&typeof d=='object'){
// Leave three digits of headroom for scaled enemy health to stay exact.
if(I(d.level)&&d.level>0&&Number.isSafeInteger(d.level*1000))r.level=d.level
const q=r.sluice=d.sluice===!0
r.fiend=d.fiend===!0;r.bell=q&&d.bell===!0;r.doors=q&&d.doors===!0
for(const id of ['fiend','bell'] as const){
  const p=d.fallen?.[id]
  if(!r[id]||!p||!F(p.x)||!F(p.z)||!F(p.yaw))continue
  // The veil can close again after a pursuer dies in the threshold.
  const area=areaAt(p,{doors:r.doors,sluice:q,veil:q,lift:0})
  if(id==='bell'?area==='nave':area&&area!=='lift')r.fallen[id]={x:p.x,z:p.z,yaw:p.yaw}
}
if(d.rest===1||q&&d.rest===2)r.rest=d.rest
if(I(d.clues))r.clues=d.clues&7
if(I(d.deaths)&&d.deaths>=0)r.deaths=d.deaths
if(F(d.elapsed)&&d.elapsed>0)r.elapsed=d.elapsed
}
}catch{}
return r
}
