import{hints}from'./hints.ts'
import type{Request}from'../game/controls.ts'
import type{Duel,Move}from'../game/duel.ts'
import{attacks,maxFocus}from'../game/moves.ts'
import{clamp}from'../game/math.ts'
import{enemies as en}from'../game/layout.ts'
import type{Parish}from'../game/parish.ts'
import{findItem,type EquipSlot}from'./lore.ts'
import{createDarkSoulsMenu,type MenuAudioHooks,type NavDir}from'./menu.ts'
import{duration as dr,preferences as pf,progress,record}from'./preferences.ts'
type S=string;type Pt={x:number;y:number;z:number};type Pg='pause'|'help'|'result'|'credits'|'plus'|'wipe'
const creditTime=5600
const EP='LIFE EXTINGUISHED',IN=new Set(['roll','heal','burst','light','heavy','useQuick']),W={flasks:'Empty',stamina:'Exhausted',focus:'Axe hits recharge',healthy:'Full health'},
D=document,{abs,min,max,round,hypot}=Math,E=(s:S)=>D.getElementById(s)!,G=(s:S)=>D.querySelector<HTMLElement>(s)!,
ar=(e:any,k:S,v:any)=>e.setAttribute('aria-'+k,''+v),cl=(e:any,k:S,v:boolean)=>e.classList.toggle(k,v),
on=(t:any,e:S,f:(e:any)=>any)=>t.addEventListener(e,f),tx=(e:any,s:any)=>{const v=''+s;if(e.textContent!==v)e.textContent=v},
ib=(b:any,l:S,id:S)=>{b.title=l;ar(b,'label',l);b.querySelector('use')?.setAttribute('href','#'+id)},
bt=(b:any,t:S,a:Request,h=!1)=>{tx(b,t);b.dataset.a=a;b.hidden=h},
mt=(bar:any)=>{let p=-1,m=0;return(v:number,l=100)=>{if(m!==l)ar(bar,'valuemax',l);if(v!==p||l!==m){bar.style.setProperty('--v',''+v/l);ar(bar,'valuenow',v.toFixed(2));p=v;m=l}}},
CT="background:|width:|var(--|em|linear-gradient(|font-size:|height:|;box-shadow:|;letter-spacing:|color:#|{display:|;border:1px solid #|bottom:|padding:|button|::after|margin|font:500 |px #000|inset|filter:drop-shadow(|::before|gap:.|[data-|;border|radial-gradient(|0 0 |}@media(|%90deg,#0000,#|top:|0 1px |max(|none|calc(|right|tion:|filter:|;stroke|left:|min-|text-shadow:|:env(safe-area-|pointer-events:| span|1px solid #|100%|,#0000|}}.|trans|:center|aspect-ratio|}@keyframes | svg|gap:1.|{opacity:|{justify-content|:not(|width<=|%,#|px |min(|;rotate:45deg|;--|0px){|saturate(|flex|line|color:|{scale:-1 1}|50%|1.1|;0 .| :is(|block|-radius:|backdrop|height<=|s ease-out}|column|clip-path:|white-space:nowrap|auto;|.p .b| strong|*ff".split("|"),
CS=":root{--g:Georgia,serif^eu:clamp(.8px,^c.071vw,.131vh),1.58px)^ei:^C35*_u))^et^K^4-top)^eb^K^4-bottom)^ee^K^4-left)^er^K^4-^D)}.p .i,body^Z.Q) .j,.W^o.B,.r,.H),.P^o.x,.i .o,.K),.m .K^+^B!important}.T,.O,.G,#pn,.y,.H,.N^+^B}.v,.u,.b,.I,.w,#t,#f .M,.t b,.S,#d,#n,.T ^/,#s,#s^M{posi^Eabsolute}.M^6,.M .ls,.f^0,#t^0,#f .lt^0,#f .rt^0,.F^6,.r^6,.r^0,.r .M^0,.V^6{content:'';posi^Eabsolute}.M,.M i,.t,.F,.r,.A,.V{posi^Erelative}.v,.u,.I,.w,.B,.R div,.k,.s,#v^+^h;align-it`s^S}.i,.D,.C^+^h}^/,kbd,.i>*,.R^M^Z.G,.O),.P .N^M^+in^i-^h;align-it`s^S}^/,kbd,.B,.i,.k,.s,#v,.D,.C,.H,.N^Y^S}.F,.C^z,.M i^+^p}.t{^h-direc^E^u}h1,#n,.i,#u,.R^M,.R .O,.C^z,.P .H,.P .N{^w}.T ^/,#s,#s^M{border^q^l}#t,.r^6,.r^0,.V^6{^Rlate:-^l -^l^d}.b,#n{^H^l;^Rlate:-^l}#h,#t{^L^B}.b,dialog{text-align^S}#h,.d .A{^J^@3^3,0 2^b12^3,^;18^3a}.k^V,.s `,#v ^/,#pn{^*dbb981}^/{^.0^9:0;$^B;font:inherit^)inherit;^jinherit;cursor:pointer;^L^x^Ri^Ecolor .16s,filter .16s,opacity .16s,background .16s;&:hover{^^{f;^Fb^Dness(1.27)}&:active{^Fb^Dness(1.7)}}^/:focus-visible,.P dialog ^/:focus{out^i:^Nffe4bb;out^i-offset:4px}^/^V,.R^V,.N^V{fill:^B^G:currentColor^G-^icap:round^G-^ijoin:round}^/^V{?1.28`;^'1.28`^G-?1.65;^5^@3^3) drop-shadow(^@9^3)}#h{^&^C16*_u));$^%#03070a91^P 18% 76^a050608b8)}.v>div+div{?^c22.5vw,21.8`);^1-^H-1.08`}.M{^'1`;^..155`;$^%#322619,#ccac76 11^a31271c 21^a382b1e 75^abb975f 90^a211b14)^(^@4^3;isola^Eisolate;&^6{^4:.132`;$#0c0b0ada^(^4 ^@4^3}& i{?^O;^'^O;scale:_v,1) 1;^Rform-origin:0;$_n)^(^;2^39 ^4,^@1^b#fff4 ^4}.ls{^4:.155`;?^x^'^x$#be792e;^Ri^Escale .52s .18s^Qh{--n:^%#e98267,#ba2f27 29^a8c1613 82^adc5844)}.a{--n:^%#b4db83,#789e4e 34^a3f622f 88^a7ea252);?83%}.f{--n:^%#a9e6ff,#4bafd6 38^a24679e 81^a68badd);?63%;&^0{^4-^p:.09`;^H^C^l - .07`);?.14`;$#110f0b^(1^b0 #a78f6f^Qv{^>^A1.65`,_t));^H^A_i),_e));^50 3^b5^39);.M{^vpolygon(0 0,^C^O - .7`) 0,^O ^l,^C^O - .7`) ^O,0 ^O);padding-^D:.705`;&^6{^D:.44`^Qh{^'^m`}.ls{^D:.7`}.a,.f{^1-^>.26`;^'.87`}.f{^'.74`^Qu{^>^A1.9`,_t));^D:^A_i),_r));^768`;^*ead9bd;& ^/{^I?2.38`;^I^'2.38`}[aria-pressed=false]{--p:0}[aria-pressed=true]{^^{e1a6}}#t{?.63`;^'.63`^,fff7d6^(^;3^b#040408,^4 ^;3^b#040408,^;.34` #ffe7b8cc;&^0{^4:25%;$#fff^(^;.4` #fff^Qg^V{?1.51`}#f{.M{^>0;^H0;?clamp(49px,9vw,105px);^'clamp(7px,.61`,12px);^.1px^(^@4^3,^;^@#130e08;$#b89b72;&^6{^4:1px}}[aria-current=true]{out^i:^Nffedb9^(^;7^b#ffcc75,^;0 2^b#1f1007;& b{posi^Eabsolute;$#fff4cd^(^@4^3;?6px;^'6px^d;^H^C^l - 3px);^>-10px^Qig{--n:^%#fff198,#ff943c 47^abd3f0e);$#ffd889}.lt^0,.rt^0{^>^l;?7px;^'7px;^1-^>-5px^9:solid #ffe6af^9-?2^b2^b0 0;^5^@1^3)}.lt^0{^H-12px;rotate:-135deg}.rt^0{^D:-12px^d}}#sw{^755`;^I^'2.1`;^.0 1`;^^{efce^).04`}.I,.w{^768`;^-2.22`}.I{^H^A_i),_e))}.w{^D:^A_i),_r));^W05`;^-2.73`}.t{^732`;^50 .21` .28` #000b);& b{^-.06`;^D:.37`;^21.27` _g);^J^;4^3,^@2^3,^;7^3}&.e .S{^F^g0) b^Dness(.45)}&.e b{^*d69b84^QF{?4.6`;^T:1;$^%130deg,#654b30,#ffe4a4 16^a7b6039 34^a58452c 70^ad5b47c 88^a5a3d27)^ec:polygon(0 13%,13% 0,87% 0,^O 13%,^O 87%,87% ^O,13% ^O,0 87%);^v_c);&^6{^4:.1`;^v_c);$^:at ^l 60%,_q,#652c07),#100e0c 72%)^(^4 ^;0 2^b#15110d,^4 ^;0 3^b#816945a1^QX .F{?5.3`}.S{^4:8%;^F^g.95)}.R i{?2.2`;^'2.2`}.l{--q:#641018^es:200%^ej:100% 0%}.q{--q:#12334d^es:200%^ej:0% 100%}.X{--s:200%^ej:100% 100%}kbd{^2.77`/1.35 _g);text-^Rform:uppercase;^'1.72`;^I?1.76`;^.0 .37`^9^q3px^,bfaa86a1^(^@3^38,^4 0 -1^b#d4c19f47;^J^@2^3;$#110f0cc9;^*efe2c8}.L^+grid;^771`;& ^/^Y:^h-end;^769`;^&.978`;^*ecddc6;^i-^'1}&^V{?^m3`;^'1.42`^Qn^k.b{?^c50vw,51`);^-2.22`;^Ri^Ebottom .48s}.B{^795`;^1-^-.41`;&^V{?6`;^'^m`;fill:#ceaa72;^51^b1^b2^3);&:last-child^k}}h1{^21.55`/^m8 _f);^^{f0d9^).1`;^1:0}.r{^50 2^b6^3b);&^6,&^0{^>^l;?.76`;^'.76`;z-index:2^9:.091` solid #ba9566;$^%140deg,#e4c98e,#8c592e)^(^4 ^^n15` #281812,^^n075` #21140f}&^6{^H-.045`}&^0{^H^C^O + .045`)}.M{^'^m45`;^..203`^en:^%#ea8d66,#b22e20 20^a811211 74^aaa3021);&^0{^4:.2`;$repeating-^%90deg,#000^;^C10% - 1px),#17060191 0 10%)^Qls{^4:.203`}}#d{^-1.23`;^D:0;^&^m8`;^^{dfa1;font-variant-numeric:tabular-nums}#n{^-^C^O + ^m`);^^{e1a7;^&1.04`^).056`}.i{^1-^>^m`;^W95`;^&.96`;^*e7d8c2;&>*{^72`}& ^/.z{^^{e2ad^Qi ^/,.H ^/{^756`}.z{& b{^21.02` _f)^).08`}& kbd{^^{e8bd^9-^*dcb579^QW^y{^-3.6`}#u{^..64` 2.2`;^773`;^2.99` _f)^).044`^9-^p:^Nc49e60a3;^^{ebc9;$^^=130f0bdd 17% 83%^P)}dialog{^&clamp(14px,^c^m7vw,1.97vh),22px);?^c92vw,40`);max-?^B;max-^'94dvh;^..38`^,947046;$#0c0d0edb;^*f3e6d1^(0 1` 7` #000c,^^n21` #0e0c0a9e;scrollbar-?thin;scrollbar-^*96784b #0b0c0d;&[open]^Z.d){anima^Ea .23^t&::^r{$#0305097d;^r-^Fblur(5px) ^g.75)}^Ua{from^X0;^Rlate:0 6px^QA{^.2.2` 2.9` 2.4`;$^:at top,#2e2822ba,#0c1012d9 61^a08080a)^,b4935c66}h2{^22.44`/1 _f)^).07`;^1:^;.55`;^^{f1d5;^J^;.73` #eeaf663d}.V{^'1px;$^^=96784b^P);^1:^;1.52`;&^6{^H^l;^>^l;?.45`;^'.45`;$#d3ad6b^(^;0 3^b#211f1a,^;0 4^b#735739^QR^+grid;grid-t`plate-^us:1fr 1fr;^718` 2.45`;text-align:left;^i-^'2.45`;& div^Y:space-between^9-^-^Nc5a57624}&^M,.O{^&.91`;^*e6d6b8}&^M^Z.G,.O){^726`}& kbd{^1-^H.18`;^&.9`^QR^V,.N^V{?1.54`;^'1.6`^G-?1.53}.k,.s{^W8`;^h-wrap:wrap;& ^/{^762`;^..65` 0^Qk{border-^-^N96784b59;^..24` 0 1.05`;^1-^-.92`;& ^/{^2.92` _f)^).06`^Qs{& ^/{^&.96`;^*e3d7c6}& `{font-style:normal^9-^-1^bdotted #96784b}}#v{^785`;^1-^>.65`;^2.95` _f)^).05`;&^M{^I?8`}& ^/{?1.65`;^'1.42`;font:1.91`/1 _g)^QD{^W14`;^1-^>1.6`;& ^/{^I?11`;^I^'3.16`^,775e3e;^..75` ^m9`;^*e9d4af;^2.92`/1.3 _f)^).072`;$#08070870}#p{box-shadow:^4 ^^n2` #281d1280,^4 ^^n254` #edd1a150^9-^*c6a367;$^%#6a4d30,#3e2b1b);^^{f4d0}}:where(.D) ^/:hover{background-^*7150335c}.C{gap:2.35`;& div{^2.81` _f)^).071`;^*ccb994}&^z{font:400 1.79`/1.68 _g);^^{f1d9^QP{.y,#pn^+^p}.O^+in^i-^h}.H,.N{^752`;align-it`s^S;^1-^>.93`;^&.91`;^*eee2cb}.p .H,.N^+^h}.N^M{^744`}& kbd^8b]{font:700 .89`/1 Arial,sans-serif;^I?2.1`;^I^'1.58`;^..22` .49`;^*f3e3cc^,d6c8af^9^q.48`;$#151515ec^(^@3^b#070605,^4 0 -2^b3^b#61493250}& kbd:is(^8b=start],^8b=roll],^8b=heal],^8b=burst]){border^q^l;?_k,1.7`);^'_k,1.7`);^I?0;^I^'0;^&_z,.89`);^.0^9-^jcurrentColor}&^Z^8i=nintendo]){^8b=start]{^j_1)}^8b=roll]{^j_2)}^8b=heal]{^j_3)}^8b=burst]{^j_4)}}}^8i=xbox]{--1:#97e484^e2:#ff897f^e3:#82caff^e4:#fbd36b}^8i=playstation]{--1:#a2beff^e2:#ff9080^e3:#ffc4e6^e4:#7aedd2^ek:1.44`^ez:^m2`}#r^Z[hidden])~.N^M^+^B}.H ^/+^/,.N>kbd,.N^M{^1-^H1`}#pn{^2.94` _f);^1-^-.6`^<^T<=5/4){.b{?48vw}.L{^&.91`}.w{^761`}.i{^W1`;^&.91`}^<^[92^f:root{--i:18px}.L{^763`}.u{^722`}.b{?48vw}^<^[760px),(^s49^f:root{--i:14px^eu:.72px}.v{^>1.24`}.u{^>1.25`;^738`;& ^/{^I?2.8`;^I^'2.8`^QL{^&1`}.F{?4.12`}.X .F{?4.6`}.I,.w,.b{^-1.23`}.i{^791`;^&.96`}.L .K,.i .o^+^B}.B^V{?4.6`}.A{^.1.46`}.R{^718` ^m7`}.C{^W16`^Qm{.G^+in^i-^h}#sw{^I^'44px;^&^m`}.L,& kbd,.i>^Z.z)^+^B}.i{^1:0}.z{^21.08` _f)^).07`;^I^'2.78`}.T^+^p}.u{^>^A.74`,_t));& ^/{^I?3.18`;^I^'3.36`^Qw{^D:^A1.73`,_r));^-^A1.96`,_b))}.I{^-^x^>^A6.86`,^C_t) + 6.4`));.F{?4.68`^Qb,^y{^-^A1.34`,_b));?^c46vw,38`)^QT{& ^/{^'5`;?5`^,d6ba80c9^(^^n21` #0e0b076e,^4 ^^n25` #0a0c10a1;$^:#201c18bd,#060606b3);^21` _f);&^V{?2.3`;^'2.3`^QJ{^-^A1.53`,_b));^D:^A8.48`,^C_r) + 8`))}.Y{^-^A8.61`,^C_b) + 8.1`));^D:^A1.9`,_r))}}#s{?9.2`;^T:1;^L^x^H^A2.9`,_e));^-^A2.75`,_b))^,e5ca9d75;$#0c0f117d^(^^n27` #0a0a0b4f,^4 ^;18^37;&^M{?45%;^'45%;^>^l;^H^l;^Rform:^Rlate(-^l,-^l) ^Rlate(_x,0),_y,0));$^:circle at 42% 18^a84755eaf,#181713b0)^(^4 ^^n19` #1c1208a3^,d8b77c}^<^[67^f.m{.b,^y{?77vw;^-^A16`,^C_b) + 15`))}#h^Z.p) .b{^-^A13`,^C_b) + 12`))}.I{^>11`;^75`}.u ^/{^I?3`}.u ^8a=mute],.g^+^B}}^<^s525px){.m{.I{^>^A6.49`,^C_t) + 6`));^h-direc^E^u;.F{?4`^Qb,^y,#h^Z.p) .b{?39vw;^-^A^m3`,_b))}#s{?8.46`;^-^A1.9`,_b))}}^<^[60^f.u{^&1.08`;^705`}.v .c{?4.58`}.v>div+div{?27vw}.b{?^c81vw,32`);^-10.56`}.B{&^V{?5.6`}& h1{^&1.61`^QI,.w{^-2.33`}.i{^&^m2`;gap:2`}.R{grid-t`plate-^us:1fr}.k{^W05`;& ^/{^&.89`^QA{^.1.5` ^m7`}.C{gap:1`;^h-wrap:wrap;&^z{^&1.47`}& div{^&.72`^Qs{^72` 1.07`}.D{^777`;& ^/{^I?8.56`}}h2{^&1.98`}.k^V,.u^o^8a=mute],^8a=fullscreen])^+^B}^y,.W^y{^-10.7`}.L{^777`}}^8d]{#game{^F^g.12) b^Dness(.85);anima^Eaf 1.42^t#h{visibility:hidden}&^Z:has([open]))^0{content:attr(data-d);anima^Eex .94s .72s both}}^8d]^0,.d h2{posi^Efixed;^4:0;^1:0;^L^B;display:grid;place-it`s^S;padding-^-8dvh;$^:49% 10% at ^l 46^a1e050687^P),^%#0000 27^a0704058c 41^a040303ac 46^a0704058c 51%^P 65%),^:at ^l 44%^P 44^a0303059e);^2^c6.45vw,12dvh)/1 _f);^*c83c35^).046`;^w;^J0 .02` .04` #2b0101,^;.36` #820b0b96,^;.07` #000^Uaf{from{^F^B}^Uex{from^X0;^Fblur(.072`)^).013`}65%^X1;^*e74d3c;^Fblur(0)^Qd{?^O;max-^'38dvh;^4:auto 0 0;^.0^9:0^(^B;^1:0;$^%#0000,#040404c4 76%);&::^r{$^B;^r-^F^B}.A{$^B^9:0;^..86` .4` ^A4dvh,_b))}.V^+^B}&^o#r,.D,.N){anima^Eaa .43^t.D{^1-^>.95`}& ^/{$^^=1a1613b3 24% 76%^P)^(^B^9:0;^I^'^A44px,3`);^I?^c11`,41vw)}#p{$^^=97552e80^P)^9-image:^^=e9b27d^P) 1^9-^p:1^bsolid}^Uaa{from^X0}^<^s49^fdialog{?^c87vw,56`);^&12.5px}.A{^.1.24` 2.44`}h2{^&1.93`;^1:^;.59`}.V{^1-^-1`}.R{^i-^'1.89`;^u-gap:3.16`}.D{^1-^>.94`}#n{^-^C^O + .41`)}.d{.A{padding-^p:.1` ^A2dvh,_b))}&^o.D,.N){^1-^>.3`}}^<^s319px){.d .C^+^B^QZ^8d]^0,.Z^8d] #game,.Z .d^o#r,.D,.N){anima^E^B!important}"

export function hud(dp:(r:Request)=>void,an:Move,pa?:Parish,menuAudio?:MenuAudioHooks,onEquip?:(equipped:Readonly<Record<EquipSlot,string>>)=>void,initialEquipped?:Partial<Record<EquipSlot,string>>){
let cs=CS;for(let i=CT.length;i--;)cs=cs.replaceAll(i<4?'$?_`'[i]:'^'+String.fromCharCode(i<30?i+33:i<58?i+34:i+39),CT[i])
D.head.append(Object.assign(D.createElement('style'),{textContent:cs}))
const f0=' fill=currentColor',ah=' aria-hidden=true',P=(d:any,a='')=>`<path${a} d="${d}"/>`,cn=P('M3 9H7L12 5V19L7 15H3Z',f0),mr='<rect x=2 y=1 width=14 height=22 rx=7 />',kr='h1m3 0'.repeat(4)+'h1',
A=(s:any)=>s?` aria-label="${s}"`:'',U=(id:any,a='')=>`<svg${a}><use${id?` href=#${id} `:''}/></svg>`,K=(b:any,a='')=>`<kbd data-b=${b}${a}></kbd>`,
S0=(b:any,c='')=>`<span${c?` class=${c}`:''}>${b}</span>`,Sv=(b:any,a='',vb='24 24')=>`<svg viewBox="0 0 ${vb}"${a}>${b}</svg>`,
Sc=(a:any,b:any,al='')=>`<section ${a}${A(al)}>${b}</section>`,
B=(a:any,b:any,al='',ti='',ex='')=>{const t=ti=='1'?al:ti[0]=='('?al+' '+ti:ti;return`<button${ex?ex[0]==' '?ex:` class="${ex}"`:''}${a?` data-a=${a}`:''}${A(al)}${t?` title="${t}"`:''}>${b}</button>`},
M=(id:any,al:any,mx:any,c:any,ls=0)=>`<div id=${id} class="M ${c}" role=meter${A(al)} aria-valuemin=0 aria-valuemax=${mx}>${ls?'<i class=ls></i>':''}<i></i></div>`,
IT=(a:any,c:any,al:any,ti:any,id='',k='')=>B(a,S0(`<i class=S></i>${id?`<b id=${id}></b>`:''}`,'F')+(k?K(k):''),al,ti,` class="t ${c}"${id?` aria-describedby=${id}`:''}`),
wd='<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>',rl=B('roll',K('roll')+U('rl'),'Dodge','1'),Uf=(id:any)=>U(id,' class=G'),I=(c:any)=>`<i class="G ${c}"></i>`,F=(s:any)=>S0(s,'G'),C=(s:any)=>S0(s,'O'),
sy:[S,S,S?][]=[
['a1',cn+P('M16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14')],['a0',cn+P('m16 9 6 6m0-6-6 6')],['pa',P('M4 6h16M4 12h16M4 18h16')],
['f1','M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6'],['f0','M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4'],
['kb','<rect x=1 y=4 width=26 height=16 rx=2 />'+P('M5 8'+kr+'M5 12'+kr+'M9 16h10'),'28 24'],
['ms',mr+P('M9 1v9m-7 0h14')+P('M3.8 8.2Q4 4 7.5 3v5.2z',f0),'18 24'],
['lk','<circle cx=12 cy=12 r=7.5 />'+P('M12 2v5m0 10v5M2 12h5m10 0h5')+`<circle cx=12 cy=12 r=2${f0} stroke=none style=opacity:var(--p,1) />`],
['cp',P('M5 2Q21 7 18 21 14 9 5 2Z',f0)+P('M2 18l8 2m-4-7 6 4m9 4h-9')],['rl',P('M6 5a9 9 0 1 1-3 9m0-5 4-1-3-3')+'<circle cx=11 cy=11 r=2.4 />'+P('M10 16q7 1 6-6')],
['or','m0 9 86-1 12-4 8 5-8 5-12-4Zm78 0 14 3 6 5 5-4-5 2-5-4Zm0 0 14-3 6-5 5 4-5-2-5 4ZM99 9l9-2 5-5-2 5 8 2-8 2 2 5-5-5Z','120 18']]
G('body>svg').innerHTML=sy.map(([i,b,v='24 24'])=>`<symbol id=${i} viewBox="0 0 ${v}">${b[0]=='<'?b:P(b)}</symbol>`).join('')
E('h').innerHTML=
`<div class=v><div class=c></div><div>${M('hp','Health',100,'h',1)}${M('sp','Stamina',100,'a')}${M('fp','Lantern power',2,'f')}</div></div>`+
`<i id=t${ah} hidden></i><div id=f hidden></div><nav class=u${A('Game options')}>`+
B('help',U('kb',' class=x')+Sv(P('M8 4h14q3 0 4 4l2 9q-1 6-8-1H10q-7 7-8 1l2-9q1-4 4-4Z')+P('M7 10h6m-3-3v6m9-2h1m2-3h1'),' class=y','30 22'),'Bindings','Controls ledger (H)','g')+
B('lock',U('lk'),'Target lock','Unlock camera (T)',' aria-pressed=true')+B('mute',U(''),'Mute sound','Mute (M)')+B('fullscreen',U(''),'Enter fullscreen','1')+B('pause',U('pa'),'Pack & Menu','Pack & Menu (Esc · World Live)')+'</nav>'+
Sc('class=I',IT('heal','l','Healing flask','(F)','fl','heal')+IT('burst','q','Lantern burst','(Q)','cg','burst')+IT('useQuick','qk','Bitter Ash-Salt Phial','(C)','ov','quick'),'Equipment')+
Sc('class=w',`<div class=L>${B('light',Sv(P('M2 20Q9 5 23 4 13 7 2 20Zm4 0Q11 11 21 8',' stroke-width=1.3'+f0))+U('ms',' class=K')+K('light'),'Light attack','(J)')}${B('heavy',U('cp')+U('ms',' class="K n"')+K('heavy'),'Heavy attack','(K)')}</div>${IT('light','X','Swing axe','Ember-forged Halligan axe')}`,'Halligan axe')+
Sc('class=b',`<div id=n role=status aria-live=polite></div>${B('use',K('start',' data-u')+'<span></span>','','',' id=u hidden')}<div class=B>${U('or')}<h1></h1>${U('or')}</div>${B('next',`<kbd class=K>Tab</kbd><kbd class=O>R ↔</kbd>${F('↔')}Switch target`,'Switch target','',' id=sw hidden')}<div class=r>${M('bh','Ash Fiend health',680,'h',1)}<span id=d${ah}></span></div><div class=i><span class=o${A('Move')}>${wd}</span>${B('start',K('start')+'<b>Fight</b>','','','z')}${rl}</div><div class=H>${rl}${B('lock',K('lock')+U('lk'),'Target lock','1')}</div>`,'Encounter')+
Sc('class=T',`<div id=s${A('Move')}><span></span></div>${B('roll',U('rl'),'Dodge','','J')}${B('heavy',U('cp'),'Heavy attack','','Y')}`,'Touch controls')
const pr:[S,S,number?][]=[
['Move',S0(wd,'K')+C('L')+F('Stick')],
['Look',S0(Sv(P('M2 12h20M6 8l-4 4 4 4m12 0 4-4-4-4M12 2v20M8 6l4-4 4 4M8 18l4 4 4-4'),A('Drag'))+'<kbd>←↑↓→</kbd>','K')+C('R')+F('Drag')],
['Sprint',S0(C('Toggle')+K('sprint')+F('Extend stick'))],
['Lock',S0(Sv(mr+P('M2 10h14M9 4v3',' stroke-width=2.4'),' class=K'+A('Middle click'),'18 24')+K('lock')+Uf('lk'))],
['Light',S0(U('ms',' class=K'+A('Left click'))+K('light')+I('X'))],['Heavy',S0(U('ms',' class="K n"'+A('Right click'))+K('heavy')+Uf('cp'))],
['Dodge',K('roll')+Uf('rl')],['Heal',K('heal')+I('l')],['Quick Item',K('quick')+I('qk')],['Burst',S0(K('burst')+K('alt',' class=O')+I('q'))],['Pack / Menu',K('pause')+Uf('pa')],
['Toggle Lore',S0('<kbd>F</kbd> / <kbd>L</kbd>','K')+C(K('heal'))+F('Tap')],
['Switch Tab',S0('<kbd>Q</kbd><kbd>E</kbd> · <kbd>[</kbd><kbd>]</kbd>','K')+C(K('lb')+K('rb')+' · '+K('lt')+K('rt'))+F('Tap')],
['Compact View',S0('<kbd>Tab</kbd> / <kbd>V</kbd>','K')+C(K('lock'))+F('Tap')],
['Explain Stats',S0('<kbd>H</kbd>','K')+C(K('back'))+F('Tap')],
['Interact',K('start',' data-u')+F('Tap'),1],['Switch target',S0('<kbd>Tab</kbd> / Wheel','K')+C('Flick R ↔')+F('Swipe ↔'),1]]
const controlsHtml=`<div id=pn></div><div class=R>${pr.map(([l,v,j])=>`<div${j?' class=j':''}>${l} ${v}</div>`).join('')}</div>`
E('panel').innerHTML=`<div id=ds-root hidden></div><div class=A>
<div class=crest aria-hidden=true>${U('or')}<div class=c></div>${U('or')}</div>
<div id=cycle hidden></div><h2 id=hd></h2><p id=sub hidden></p><div class=V></div>`+
Sc('id=credits hidden',`<div style="--roll:${creditTime}ms">
<p><span>Rendering</span>Three.js</p>
<p><span>Physics</span>crashcat Ragdoll Solver</p>
<p><span>Motion capture</span>CMU Graphics Lab</p>
<p><span>Typeface</span>Ashfall Condensed (Linux Libertine)</p>
</div>`,'Credits')+
Sc('id=restart hidden',`Every enemy and boss grows stronger. Restarting at Engine&nbsp;7 replaces this save and resets your evidence, upgrades and checkpoints.`)+
Sc('id=wipe hidden',`This permanently deletes all saved progress, including your campaign save, checkpoints, evidence, New Game Plus progress, and Practice Duel records. You will start completely fresh as though you have never played before. This cannot be undone.`)+
Sc('id=r hidden','<div class=C></div>')+`<div class=D>${B('start','','','',' id=p autofocus')}${B('retry','','','',' id=rs')}</div>`+
`<div class=N>${Sv(P('M9 2h6v7h7v6h-7v7H9v-7H2V9h7Z'))}${K('start')} Select <span>${K('roll')} Back</span></div></div>`
const BD=D.body,[ui,hd,rs,re,fl,cg,bh,nt,dm,tg,sk,us,fc,sw,dsRoot]='h hd rs r fl cg bh n d t s u f sw ds-root'.split(' ').map(E),
pl:any=E('panel'),pm:any=E('p'),panelBox=G('#panel .A'),H=(e:any,v:any)=>(e.hidden=v),
[hl,bt0,bn,st,sn,fs,lk]='.l,.q,h1,.z,[data-a=mute],[data-a=fullscreen],[data-a=lock]'.split(',').map(G),
qkBtn=D.querySelector<HTMLElement>('.qk'),ovEl=D.getElementById('ov'),subEl=D.getElementById('sub'),
[hp,sp,fp,bs]='hp sp fp bh'.split(' ').map(i=>mt(E(i))),
lb=us.lastChild,rc:any=re.firstChild,
credits=E('credits'),restart=E('restart'),wipeMsg=E('wipe'),cycle=E('cycle'),axe=G('.w'),axeBtn=D.querySelector<HTMLElement>('.X'),device=hints()
let creditTimer:number|undefined
let bars:any[]=[],ch=1,cu=1,ic=!1,wn=!1,nl=1,sc:Pg='pause',pt:number|null=null,ex=0,du=0,ac=0,pd:any,ld:Duel|undefined,rt:any
const backStack:Pg[]=[]
const selectVigil=(delta:number)=>{
 if(pa)return
 const la=progress.unlocked
 ch=ch+delta<1?la:ch+delta>la?1:ch+delta
}
const applySlotArt=(btn:HTMLElement|null,itemId:string,glowHex:string,label:string,title:string)=>{
 if(!btn)return
 const it=findItem(itemId)
 if(!it)return
 const cols=it.atlas==='ar'?3:2,col=it.cell%cols,row=Math.floor(it.cell/cols)
 const x=cols>1?(col/(cols-1))*100:0,y=cols>1?(row/(cols-1))*100:0
 btn.style?.setProperty('--atlas',it.atlas==='ar'?'var(--ar)':it.atlas==='rl'?'var(--rl)':'var(--a)')
 btn.style?.setProperty('--s',`${cols*100}%`)
 btn.style?.setProperty('--j',`${x}% ${y}%`)
 btn.style?.setProperty('--q',glowHex)
 btn.title=title
 ar(btn,'label',label)
}
const applyEquippedArt=(eq:Readonly<Record<EquipSlot,string>>)=>{
 const rh=findItem(eq.rhand),lh=findItem(eq.lhand),flk=findItem('flask'),qk=eq.quick==='oil_vial'?findItem('oil_vial'):undefined
 if(rh)applySlotArt(axeBtn,rh.id,rh.id==='pike_pole'?'#1a2026':rh.id==='sledge'?'#281812':'#221814','Swing '+rh.name,rh.name)
 if(lh)applySlotArt(bt0,lh.id,lh.id==='thurible'?'#301b0d':'#0f2332',lh.name,lh.name+' (Q)')
 if(flk)applySlotArt(hl,flk.id,'#2d1114',flk.name,flk.name+' (F)')
 if(qkBtn){H(qkBtn,!qk);if(qk)applySlotArt(qkBtn,qk.id,'#0d2832',qk.name,qk.name+' (C)')}
}
const syncEquipped=(eq:Readonly<Record<EquipSlot,string>>)=>{
 applyEquippedArt(eq)
 onEquip?.(eq)
}
const dsMenu=createDarkSoulsMenu(dsRoot,controlsHtml,dp,selectVigil,()=>ch,()=>cu,()=>ic,pa,()=>device.sync(dsRoot),menuAudio,syncEquipped,initialEquipped)
applyEquippedArt(dsMenu.state.equipped)
const settings=()=>{
const m=pf.muted,t=m?'Enable sound (M)':'Mute (M)',i=m?'a0':'a1',fe=D.fullscreenElement
ib(sn,t,i);cl(BD,'Z',pf.reduced)
H(fs,!D.fullscreenEnabled);ib(fs,(fe?'Exit':'Enter')+' fullscreen',fe?'f0':'f1')
if(pl.open&&(sc==='pause'||sc==='help'))dsMenu.refresh(ld)
},
ready=()=>{cl(BD,'Q',!!pa);if(pa){tx(G('.z b'),'Explore')}E('loading').remove();H(ui,!1);settings()},
message=(t:S,n:number,s=1.4)=>{ex=n+s;tx(nt,t)},
close=()=>{delete BD.dataset.d;sc='pause';backStack.length=0;dsMenu.onClose();cl(pl,'ds-live',false);cl(pl,'ds-is-compact',false);cl(BD,'ds-menu-open',false);cl(BD,'ds-menu-compact',false);pl.close();H(ui,!1);(D.activeElement as any)?.blur?.()},
nextRun=()=>pa&&pa.file.level>1?'Start NG+'+pa.file.level:'New Game Plus',
page=(v:Pg,fromBack=false)=>{
clearTimeout(creditTimer)
const complete=pa&&wn
const liveMenu=v==='pause'||v==='help'
if(!fromBack){
 if((v==='plus'||v==='wipe'||(v==='help'&&sc==='result'))&&pl.open)backStack.push(sc)
 else backStack.length=0
}
sc=v;pl.dataset.p=v
cl(pl,'ds-live',liveMenu)
cl(BD,'ds-menu-open',liveMenu)
if(!liveMenu)cl(BD,'ds-menu-compact',false)
if(liveMenu){
 H(panelBox,true);H(dsRoot,false)
 cl(pl,'d',false);cl(pl,'complete',false)
 if(!fromBack&&v==='help')dsMenu.openTab('system','controls',ld)
 else dsMenu.refresh(ld)
 // Deliberate Dark Souls refusal to pause: open non-modal over live world, keep HUD quiet but alive.
 H(ui,false)
 if(pl.open)pl.close()
 pl.show()
 ;(dsRoot.querySelector<HTMLElement>('[autofocus]:not(:disabled)')??dsRoot.querySelector<HTMLElement>('button:not(:disabled)')??dsRoot).focus({preventScroll:!0})
 pl.scrollTop=0
 return
}
H(dsRoot,true);H(panelBox,false);cl(pl,'ds-is-compact',false)
if(v==='plus'&&pa){
 tx(hd,'New Game Plus')
 bt(pm,'Begin NG+'+pa.file.level,'beginPlus');bt(rs,'Back','pause')
}else if(v==='wipe'){
 tx(hd,'Delete progress')
 bt(pm,'Cancel','pause');bt(rs,'Delete progress','confirmWipe')
}else if(v==='credits'){
 tx(hd,'Game Complete');bt(pm,'Skip credits','pause');H(rs,true)
 creditTimer=window.setTimeout(()=>page('result'),creditTime)
}else if(complete){
 tx(hd,'Game Complete');bt(pm,nextRun(),'plus');bt(rs,'Explore','explore')
}else{
 tx(hd,wn?'Fiend slain':EP)
 bt(pm,wn?'Vigil '+nl:pa?'Respawn':'Retry','start')
 bt(rs,wn?'Rematch':'Controls',wn?'retry':'help')
}
if(subEl){
 const subText=v==='credits'||(v==='result'&&wn)?(pa&&pa.clueCount<3?`Asterisk Victory * — Evidence ${pa.clueCount}/3`:'Asterisk Victory * — Settled in ash and tallow.'):v==='result'&&!wn?'Dying Is Harder Than I Expected.':''
 H(subEl,!subText);if(subText)tx(subEl,subText)
}
cl(pl,'d',v=='result'&&!wn)
const ending=!!complete&&(v==='credits'||v==='result')
cl(pl,'complete',ending)
if(!H(cycle,!ending||!pa||pa.file.level===1))tx(cycle,'NG+'+(pa!.file.level-1))
H(re,v!='result');H(credits,v!=='credits');H(restart,v!=='plus');H(wipeMsg,v!=='wipe')
H(ui,!0)
if(pl.open)pl.close()
pl.showModal()
pm.focus({preventScroll:!0});pl.scrollTop=0
},
back=():boolean=>{
if(sc==='credits'){backStack.length=0;page('result',true);return true}
const prev=backStack.pop()
if(prev){page(prev,true);return true}
return false
},
reset=()=>{clearTimeout(creditTimer);wn=false;ic=false;ch=cu=1;backStack.length=0;pd=undefined;ld=undefined;rt=undefined;tx(nt,'');tx(dm,'');ex=du=ac=0;dsMenu.resetEquipped()},
pause=(a:boolean,v:'pause'|'help',l:number,d?:Duel)=>{ic=a;cu=ch=l;backStack.length=0;if(d)ld=d;page(v)},
finish=(d:Duel,restored=false)=>{
ld=d;cu=ch=pa?.file.level??d.level;ic=!restored
wn=restored||d.result=='win';nl=d.level+1;const{best:b0,improved:im}=rt??{best:0,improved:!1},f=pa?.file,s=d.stats
const ss=f?[['Time',dr(f.elapsed)],['Deaths',f.deaths],wn?['Evidence',pa!.clueCount+'/3']:['Lantern',pa!.rested]]
:[['Time',dr(d.elapsed)],['Dodges',s.dodges],b0?[im?'Record':'Best',dr(b0)]:['Hits',s.hits]]
rc.innerHTML=ss.map(([k,v])=>`<div><strong>${v}</strong><span>${k}</span></div>`).join('')
page(pa&&wn&&!restored?'credits':'result')
},
update=(d:Duel,t:number,a:boolean,aim:Pt,mks:Pt[],cs:boolean,move:Move)=>{
ld=d
const{hero:h,fiend:fi,inWorld:iw0,locked:lo,result:r0,level:lv}=d
if(r0=='lose'&&!BD.dataset.d){if(pl.open&&(sc==='pause'||sc==='help'))close();BD.dataset.d=EP}
if(pa&&r0==='win')return H(ui,true)
if(pd!==d){
pd=d;rt=undefined;tx(nt,'');tx(dm,'');ex=du=0;cl(ui,'W',iw0)
if(!iw0){const s=pa?en.bell.name:'Ash Fiend'+(lv>1?' · '+lv:'');tx(bn,s);ar(bh,'label',s+' health')}
}
if(pa){
const pr=pa.prompt()
cl(axe,'ready',a&&!pa.gesture&&!pa.riding&&!!d.backstabOpening(move))
H(us,!pr||!a||pa.noticeTime>0);if(pr)tx(lb,pr.text)
}else if(r0)rt??=record(lv,d.elapsed,r0=='win')
cl(ui,'p',a)
if(lk.getAttribute('aria-pressed')!==''+lo){ar(lk,'pressed',lo);lk.title=lo?'Unlock camera (T)':'Lock on (T)'}
if(!H(tg,!a||!lo||!!r0||abs(aim.z)>1))tg.style.cssText=`left:${aim.x*50+50}%;top:${50-aim.y*50}%`
st.tabIndex=a?-1:0
hp(h.health);sp(h.stamina);fp(h.focus,maxFocus);if(!iw0)bs(fi.health,fi.maxHealth)
H(sw,!cs)
if(!H(fc,!iw0||!!r0)){
if(!bars.length){fc.innerHTML=d.foes.map(f=>`<div class="M h" role=meter aria-label="${en[f.id].name}${f.kind=='hound'?' '+(f.slot+1):''} health"><i></i><b></b></div>`).join('');bars=[...fc.children].map(n=>({n,h:mt(n)}))}
const iw=innerWidth,ih=innerHeight,w=clamp(iw*.09,49,105),m=w/2+17,ms=d.foes.map((f,i)=>{
const{n,h:mh}=bars[i],p=mks[i];mh(f.health,f.maxHealth)
const hd0=H(n,!p||p.z===2||(!f.alerted&&!(lo&&f===fi))||!d.targetable(f))
const sl=''+(!hd0&&lo&&f===fi);if(n.ariaCurrent!==sl)n.ariaCurrent=sl
if(hd0)return
const u=f.attack?attacks[f.attack].contact-f.time:Infinity;cl(n,'ig',u>0&&u<.42)
const k=abs(p.z)>1,pr=k?(p.x>0?-1:iw+1):iw*(.5+p.x/2),x=clamp(pr,m,iw-m)
return{n,pr,x,y:k?ih*.58:clamp(ih*(.5-p.y/2)-5,88,ih*.62)}
}),px:any[]=[]
for(const k of ms){
if(!k)continue;let{n,pr,x,y}=k
for(const o of ms)if(o&&abs(o.x-x)<w*.8)y=min(y,o.y)
const ov=()=>px.some(b=>abs(b.x-x)<w+5&&abs(b.y-y)<22)
while(y>=110&&ov())y-=22;while(ov())y+=22;px.push({x,y});cl(n,'lt',pr<x);cl(n,'rt',pr>x)
n.style.transform=`translate(${round(x-w/2)}px,${round(y)}px)`
}
}
tx(fl,h.flasks);cl(hl,'e',!h.flasks)
if(qkBtn&&ovEl){const showQk=dsMenu.state.equipped.quick==='oil_vial';H(qkBtn,!showQk);if(showQk){const ov=dsMenu.state.consumableCounts.oil_vial??0;tx(ovEl,ov);cl(qkBtn,'e',!ov)}}
tx(cg,h.focus|0);cl(bt0,'e',h.focus<1)
for(const e of d.events){const k=e.kind;k=='blocked'?message(W[e.reason],t,.88):k=='evade'?message('Perfect dodge',t,.71):k=='stagger'?message('Staggered',t,.88):k=='strike'&&(tx(dm,ac=(t<du?ac:0)+e.damage),du=t+1.05)}
if(t>ex)tx(nt,'')
if(pa&&pa.noticeTime>0&&nt.textContent!==pa.notice)message(pa.notice,t,pa.noticeTime)
if(t>du)tx(dm,'')
if(pl.open&&(sc==='pause'||sc==='help'))dsMenu.tickLive(d)
},
releaseStick=()=>{pt=null;an.forward=an.right=0;an.sprint=!1;sk.style.cssText=''},
drag=(e:any)=>{
if(pt!==e.pointerId)return
const r=sk.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,mx=.36*r.width,s=max(mx,hypot(x,y))
an.forward=-y/s;an.right=x/s;an.sprint=s>mx*1.53;sk.style.cssText=`--x:${an.right*mx}px;--y:${-an.forward*mx}px`
},
ab=(e:any)=>e.target?.closest?.('button[data-a]')
on(sk,'pointerdown',e=>{sk.setPointerCapture(pt=e.pointerId);drag(e);dp('move')})
on(sk,'pointermove',drag);on(sk,'lostpointercapture',releaseStick)
on(D,'pointerdown',e=>{const a=ab(e)?.dataset.a;if(a&&IN.has(a)&&!e.button){e.preventDefault();dp(a)}})
on(D,'click',e=>{const b=ab(e),a=b?.dataset.a;if(!a)return;if(!IN.has(a)||!e.detail)dp(a);if(!pl.open)b.blur()})
on(pl,'cancel',e=>{e.preventDefault();dp('pause')});on(D,'fullscreenchange',settings)
return{
 ready,device,update,close,pause,page,back,reset,
 toggleLore:()=>dsMenu.toggleLore(),
 toggleCompact:()=>dsMenu.toggleCompact(),
 toggleExplain:()=>dsMenu.toggleExplain(),
 stepTab:(dir:number)=>dsMenu.stepTab(dir),
 stepCategory:(dir:number)=>dsMenu.stepCategory(dir),
 menuMove:(dir:NavDir)=>dsMenu.move(dir),
 menuConfirm:()=>dsMenu.confirm(),
 menuCancel:()=>dsMenu.cancel(),
 get equipped(){return{...dsMenu.state.equipped}},
 refillQuick:()=>dsMenu.refillConsumables(),
 useQuick(d:Duel,now:number){
  const res=dsMenu.useOilVial(d)
  message(res==='ok'?'Ash-Salt Phial (+30 SP)':res==='empty'?'Phials depleted':'Stamina full',now,.88)
  return res==='ok'
 },
 get screen(){return sc},finish,settings,message,releaseStick,get choice(){return ch},
}
}
