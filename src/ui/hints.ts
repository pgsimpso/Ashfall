import type{Device}from'../game/devices.ts'
const k='start roll heal burst heavy light lock sprint pause alt'.split(' '),m=(s:any)=>Object.fromEntries(s.split(' ').map((v:any,i:number)=>[k[i],v]))
export const labels={xbox:m('A B X Y RT RB RS LS Menu LB'),playstation:m('× ○ □ △ R2 R1 R3 L3 Options L1'),nintendo:m('B A Y X ZR R RS LS + L')}
const kb=m('Enter Space F Q K J T Shift Esc'),nm={xbox:'Xbox',playstation:'PlayStation',nintendo:'Nintendo'}
export function hints(){
const d=document
let pv:Device|''=''
const paint=(v:Device,root:ParentNode=d)=>{
const p=v!='keyboard'&&v!='touch',t=p?labels[v]:kb
const pn=root===d?d.getElementById('pn'):root.querySelector('#pn')
if(pn)pn.textContent=p?nm[v]:''
for(const n of root.querySelectorAll<HTMLElement>('[data-b]'))n.textContent=!p&&'u'in n.dataset?'E':t[n.dataset.b!]??''
}
return Object.assign((v:Device)=>{
if(v==pv)return;pv=v
const p=v!='keyboard'&&v!='touch',b=d.body,c=b.classList
c.toggle('P',p);c.toggle('m',v=='touch');b.dataset.i=v
paint(v)
},{sync:(root:ParentNode=d)=>{if(pv)paint(pv,root)}})
}
