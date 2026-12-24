import {still} from './duel.ts'
import type {Command} from './moves.ts'
import {Devices} from './devices.ts'
export type Request=Command|'drinkFlask'|'useQuick'|'start'|'move'|'pause'|'mute'|'help'|'retry'|'fullscreen'|'quality'|'motion'|'retroScale'|'dither'|'ragdolls'|'solsticeVigil'|'lore'|'tabPrev'|'tabNext'|'catPrev'|'catNext'|'compact'|'explain'|'menuUp'|'menuDown'|'menuLeft'|'menuRight'|'menuConfirm'|'menuCancel'|'lock'|'use'|'mode'|'plus'|'beginPlus'|'explore'|'wipe'|'confirmWipe'|'next'|'previous'
const A:any='start,roll,heal,burst,burst,light,,heavy,,pause,,lock,use,mute,help,retry,pause'.split(','),
 C='Enter Space F Q - J - K - Escape - T E M H R P D A W S ARight ALeft AUp ADown SLeft SRight'.split(' '),
 {abs,hypot,max}=Math,pd=(e:any)=>e.preventDefault(),
 ci=(c:any)=>C.indexOf(c?.replace(/^Key|rrow|hift/,'')),
 on=(t:any,k:any,f:(e:any)=>any,o?:any)=>k.split(' ').map((n:any)=>t.addEventListener(n,f,o))
export function controls(cv:HTMLCanvasElement,d:(r:Request)=>void,lk=()=>true,sw=()=>false){
 const D=document,W=window,ui=D.querySelector<HTMLDialogElement>('#panel')!,an={...still},
  dv=new Devices(globalThis.matchMedia?.('(pointer: coarse)').matches),
  use=(t?:any)=>dv.use(t?'touch':'keyboard'),
  cy=(n:any)=>d(n>0?'next':'previous'),
  rst=()=>(sp=gs=false,gr=gf=0),
  clear=()=>{dn=dr=tp=px=py=sx=sy=0; Object.assign(an,still); rst()},
  // Clicking the backdrop can focus the dialog instead of a button. Treat its
  // primary action as selected for both confirmation and the first D-pad step.
  strictLive=()=>ui.open&&!!ui.classList?.contains('ds-live'),
  liveMenu=()=>ui.open&&(!ui.classList||ui.classList.contains('ds-live')),
  selection=(n=0)=>{
   const buttons=[...ui.querySelectorAll('button')].filter(b=>b.offsetWidth&&!b.disabled)
   const current=buttons.find(b=>b===D.activeElement)??buttons.find(b=>b.autofocus)??buttons[0]
   return current&&buttons.at((buttons.indexOf(current)+n)%buttons.length)
  },
  nav=(n:number)=>selection(n)?.focus(),
  restore=()=>{
   if(!ui.open)return
   if(strictLive()){
    const ex=ui.querySelector?.<HTMLElement>('.ds-shell.ds-explaining .ds-ex-item.ex-on')
    if(ex){ex.focus({preventScroll:true});return}
    const ae=D.activeElement as HTMLElement|null
    if(ae&&ae!==ui&&ae.dataset?.dsExplainIdx!==undefined)return
   }
   selection()?.focus({preventScroll:true})
  },
  h=(i:any)=>dn>>i&1,k=(i:any)=>h(i)||(lk()?h(i+4):0)
 let dn=0,gr=0,gf=0,gs=false,sp=false,fl=false,lw=-1/0,retryAt=0,
  dr:any,tp:any,px=0,py=0,sx=0,sy=0
 on(W,'keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey)return
  use(); const c=e.code,i=ci(c)
  if(c==='Tab'&&!ui.open&&sw())return pd(e),e.repeat||cy(+!e.shiftKey)
  if(c==='KeyC'&&!ui.open){pd(e);if(!e.repeat)d('useQuick');return}
  if(strictLive()){
   if(c==='Tab'||c==='KeyV'){pd(e);if(!e.repeat)d('compact');return}
   if(c==='KeyH'){pd(e);if(!e.repeat)d('explain');return}
   if(c==='BracketLeft'){pd(e);if(!e.repeat)d('catPrev');return}
   if(c==='BracketRight'){pd(e);if(!e.repeat)d('catNext');return}
   if(c==='ArrowUp'||c==='KeyW'){pd(e);if(!e.repeat)d('menuUp');return}
   if(c==='ArrowDown'||c==='KeyS'){pd(e);if(!e.repeat)d('menuDown');return}
   if(c==='ArrowLeft'||c==='KeyA'){pd(e);if(!e.repeat)d('menuLeft');return}
   if(c==='ArrowRight'||c==='KeyD'){pd(e);if(!e.repeat)d('menuRight');return}
   if(e.key==='Enter'||c==='NumpadEnter'||c==='Space'){pd(e);if(!e.repeat)d('menuConfirm');return}
   if(c==='Escape'||c==='Backspace'){pd(e);if(!e.repeat)d('menuCancel');return}
  }
  // Holding confirm must not activate a second button when a menu changes.
  if(ui.open&&(e.key==='Enter'||c==='Space')){
   if(e.repeat)return pd(e)
   if(!(e.target instanceof HTMLButtonElement))return pd(e),selection()?.click()
  }
  if(liveMenu()){
   if(c==='KeyL'||c==='KeyF'){pd(e);if(!e.repeat)d('lore');return}
   if(c==='KeyQ'||c==='BracketLeft'){pd(e);if(!e.repeat)d('tabPrev');return}
   if(c==='KeyE'||c==='BracketRight'){pd(e);if(!e.repeat)d('tabNext');return}
  }
  if(i<0||i<2&&e.target instanceof HTMLButtonElement)return
  pd(e)
  if(!e.repeat)ui.open&&i>20&&i<25?nav(i&2?-1:1)
   :i<17?(!ui.open||i===9||i===13||i===14||i===15||i===16)&&d(A[i]):(dn|=1<<i-17,(i<21||lk()&&i<25)&&d('move'))
 })
 on(W,'keyup',e=>dn&=~(1<<ci(e.code)-17))
 on(W,'blur',clear)
 on(W,'focus',()=>{retryAt=0;restore()})
 on(W,'click',restore)
 on(W,'pointerdown',e=>use(e.pointerType==='touch'),true)
 on(W,'pointermove',e=>e.pointerType==='mouse'&&hypot(e.movementX,e.movementY)>4&&use())
 on(cv,'contextmenu',pd)
 on(cv,'wheel',e=>{
  if(ui.open||e.ctrlKey||!e.deltaY||!sw())return
  pd(e); use(); if(e.timeStamp-lw>110)cy(e.deltaY); lw=e.timeStamp
 },{passive:false})
 on(cv,'pointerdown pointermove pointerup lostpointercapture',e=>{
  if(ui.open)return
  const{pointerId:i,clientX:x,clientY:y,button:b}=e,c=e.type[7],t=e.pointerType==='touch',
   si=tp?.i===i,di=dr?.i===i,cap=()=>cv.setPointerCapture(i)
  if(c==='d')t&&sw()?(cap(),tp={i,x,y})
   :b===1?(pd(e),d(A[11]))
   :!lk()&&!b&&!dr?(pd(e),cap(),dr={i,x,y,c:!t})
   :!t&&(!b||b===2)&&(pd(e),d(A[b+5]))
  else if(c==='m'){
   const p=si&&sw()?tp:di&&dr
   if(!p)return
   const dx=x-p.x,dy=y-p.y
   if(p===tp){if(abs(dx)>44&&abs(dx)>abs(dy))cy(dx),tp=0}
   else if(!p.c||hypot(dx,dy)>=5){
    const s=t?4/max(380,innerWidth):.005
    px+=dx*s; py+=dy*s; dr={i,x,y}
   }
  }else{if(c==='n'&&si)tp=0; if(di)c==='u'&&dr.c&&d(A[5]),dr=0}
 })
 return{
  clear,analog:an,
  move:()=>({right:k(0)-k(1)+an.right+gr,forward:k(2)-k(3)+an.forward+gf,sprint:!!(dn&768)||an.sprint||gs}),
  look(dt:number){const r={yaw:px+(sx+h(4)-h(5))*dt*2.54,pitch:py+(sy+h(7)-h(6))*dt*1.53}; return px=py=0,r},
  poll(act:boolean,run=true){
   sx=sy=0; if(!navigator.getGamepads||retryAt&&performance.now()<retryAt)return dv.current
   const f=D.hasFocus()||(W.self!==undefined&&W.top!==undefined&&W.self!==W.top&&!D.hidden); let pads
   // Retry a transient failure on the next frame. Back off if access stays blocked.
   try{pads=navigator.getGamepads();retryAt=0}catch{retryAt=performance.now()+(retryAt?250:0)}
   const s=dv.sample(pads??[],f)
   if(!s)return fl=false,rst(),dv.current
   const x=s.pad.axes,b=s.hit,ch=s.changed,st=f&&!ui.open,
    ax=(i:any)=>st&&abs(x[i])>.18?x[i]:0,
    mv=!!(gr=ax(0),gf=-ax(1)||0,gr||gf),tx=x[2]||0
   sx=ax(2); sy=ax(3)
   if(ch||abs(tx)<.31)fl=false
   if(abs(tx)>.7)!fl&&act&&st&&sw()&&cy(tx),fl=true
   sp=st&&run&&(b(10)?ch||!sp:!ch&&sp&&(mv||!gs))
   gs=sp&&mv
   if(f&&ui.open){
    if(strictLive()){
     b(12)&&d('menuUp'); b(13)&&d('menuDown'); b(14)&&d('menuLeft'); b(15)&&d('menuRight')
     b(4)&&d('tabPrev'); b(5)&&d('tabNext'); b(6)&&d('catPrev'); b(7)&&d('catNext')
     b(2)&&d('lore'); b(11)&&d('compact'); b(8)&&d('explain')
     b(9)?d(A[9]):b(1)?d('menuCancel'):b(0)&&d('menuConfirm')
    }else{
     (b(12)||b(14))&&nav(-1); (b(13)||b(15))&&nav(1)
     if(!ui.classList){b(4)&&d('tabPrev'); b(5)&&d('tabNext'); b(2)&&d('lore'); b(11)&&d('compact')}
     b(1)||b(9)?d(A[9]):b(0)&&selection()?.click()
    }
   }else if(st){
    !act&&hypot(gr,gf)>.35&&d('move')
    for(let i=0;i<12;i++)A[i]&&b(i)&&d(A[i])
    b(13)&&d('useQuick')
   }
   return dv.current
  },
 }
}
