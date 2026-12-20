import { evidence as E } from './layout.ts'
import type { Parish } from './parish.ts'
const a=Math.abs,m=(label:string,z:number,x=0)=>({label,x,z}),I=m('Intake',-8,25),C=m('Cistern',-42,25),G=m('Cloister',-42,-20),F='Floodline',P='Parish',S='Spillway',W='Chainwalk',V='Evidence'
export function waypoint(p:Parish){
  const {file:{doors:d,clues:k,bell:b,sluice:s},hero:{x,z},gates:{lift:l,veil:v}}=p
  if(p.enemy||p.riding||p.gesture)return null
  if(b){const c=E.find((e,i)=>!(k&1<<i)&&e.y===p.height&&Math.hypot(x-e.x,z-e.z)<8);return c?m(V,c.z,c.x):null}
  return({
    street:x<-6.97&&z>21?m(F,20,-8):x<-1&&z>32.15?m(F,34):d?a(x)>3?m('Steps',16):m(P,1):z>21||x<-1?m('Follow yellow hose',19):m(S,19,25),
    steps:d?m(P,a(x)>1.88?3.5:-4):m(S,19),
    quay:a(x-25)>1.65?m(S,18,25):I,descent:I,bridge:C,nave:m('Bell Keeper',-23),
    intake:a(x-25)>1.32?m(W,-11,25):C,
    foundry:k&2?m(W,-24,a(z+24)>1.1?44:25):x<41.5?m('Forebay',z<-16?-24:-8,44):m(V,E[1].z,E[1].x),
    cistern:!s?m('Brass wheel',-40.7,16.9):m('Lift',-42,a(z+42)>1.4?20:0),
    lift:!l?G:null,
    gallery:x>-16&&z<-39?G:m('Side entrance',-4.5,a(z+4.5)>1.1?-20:0),
    porch:a(x)>2.2?m('Narthex',-4.5):!d&&!v?m('Open shortcut',-1.3):v?m('Nave',-17):m('Veil',-7),
  })[p.area]
}
