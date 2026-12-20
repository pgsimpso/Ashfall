import{areas,evidence,lanterns}from'../game/layout.ts'
import{waypoint}from'../game/wayfinder.ts'
import type{Parish}from'../game/parish.ts'
const W=' stroke-width=',F=' fill=#',K=' stroke=#',N=' fill=none',
P=(d:any,a='')=>`<path${a} d="${d}"/>`,U=(i:any,x:any,y:any)=>`<use href=#${i} x=${x} y=${y} />`,
T=(x:any,y:any,r='')=>` transform="translate(${x} ${y})${r}"`,S=(o:any,x:any,y:any)=>U(o?'cl':'br',x,y),
PN=lanterns.map(l=>U('sv',l.x,l.z)).join(''),
TX='-29,-19,Cloister;54,-16,Forebay;35,3,Spillway;0,-20,Nave;25,-41,Cistern;0,-48,Lift;0,40,Engine 7;48,-47,N'.split(';').map((s,i)=>{const[x,y,t]=s.split(',');return`<text x=${x} y=${y}${i<3?` transform="rotate(-90 ${x} ${y})"`:''}>${t}</text>`}).join('')
let ST='';for(let i=0;i<13;i++)ST+=(i<8?`M-4.5 ${4+1.18*i}h9`:'')+`M22.7 ${-2.2+1.18*i}h4.6`
export function drawChart(el:HTMLElement,p:Parish){
const{hero:h,file:f,gates:g}=p,nx=waypoint(p),
tg=evidence.map((e,i)=>`<g${T(e.x,e.z)} class="E${f.clues&1<<i?' U':''}">${P('M-2.1-1.7H2.1V1.7H-2.1Z')}<text y=.92>${i+1}</text></g>`).join('')
el.innerHTML=`<svg viewBox="-37 -56 97 100" aria-label="Map of St. Jude Parish" role=img><defs><pattern id=w patternUnits=userSpaceOnUse width=5 height=3>${P('M0 1q1-1 2.5 0t2.5 0',K+'9ba3a2'+W+'.13 opacity=.39')}</pattern>${P('M0-2.4q-4 4 0 4.4Q3.2 1 0-2.4',' id=sv'+F+'8fe9ff'+K+'222'+W+'.4')}<g id=br${K}ff9877${W}.56${N}>${P('M-1-.5v-1a1 1 0 0 1 2 0v1')}<rect x=-1.6 y=-.5 width=3.2 height=2.35${F}491f15 /></g>${P('M-1.9 0l1.4 1.5 2.6-3',' id=cl'+K+'dfc289'+W+'.6'+N)}</defs>${P('M-36-55H59V43H-36Z',' fill=url(#w)')}<g${F}34291e${K}c9a26e${W}.34 stroke-linejoin=round>${P('M-24-44H0v4h-15.8v33.85h7v3.3h-7v1.4H-24Z')}${P('M-10 0v-31l5-4H5l5 4V0H-10ZM-4.5 0H4.5V14h-9Z')}${P('M-10 40V14h21v-1h19v11H11v16Z')}</g><g${F}18282e${K}92afb2${W}.34>${P('M0-43.8h16v3.6H0ZM22.7 13V-3H19v-11h4v-20h4v8.3h13V-27h9v23h-9v-2.3h-9V-3h-3.7v16ZM27-22.3v8.3h4v4.3h9v-12.6Z',' fill-rule=evenodd')}<circle cx=25 cy=-42 r=9.65 /><circle cx=25 cy=-42 r=8.05${N} />${P('M-2.3-44.1h4.6v4.2h-4.6Z',K+'e4b872')}</g>${P(`M-10-8h7m6 0h7M-8-9v-21l4-3H4l4 3v21M-8-13h-3m19 0h3M-8-19h-3m19 0h3M-8-25h-3m19 0h3${ST}M-9 21v14h6V21ZM-9 31h6M-9 24h6M-1.8-43.7l3.6 3.4m0-3.4-3.6 3.4`,K+'d2b886'+W+'.21 opacity=.76'+N)}${TX}${P('M48-46l-2 7 2-2 2 2Z',F+'d6ae75')}${S(f.doors,0,0)}${S(f.sluice,15,-42)}${S(g.veil,0,-8)}${PN}${tg}${nx?P('M0-2.3 2.3 0 0 2.3-2.3 0Z',T(nx.x,nx.z)+F+'ffd77a55'+K+'ffda86'+W+'.5'):''}<g${T(h.x,h.z,` rotate(${h.yaw*180/Math.PI})`)}><circle r=3.9${F}151008a0${K}fbf1cc${W}.22 />${P('M0-3.4 2.3 2.6 0 1.4-2.3 2.6Z',F+'fff5d4')}</g></svg><div><span>${areas[p.area]}</span><span>${nx?'◇ '+nx.label:''}</span></div>`
}
