import encounter from'../assets/encounter.mp3?url'
import type{Duel}from'../game/duel.ts'
import{bearing,distance,ramp,randomSource}from'../game/math.ts'
import type{Parish}from'../game/parish.ts'
import{actions,isRing,isSweep}from'../game/moves.ts'
import{preferences as pf}from'../ui/preferences.ts'
type N=number
const M=Math,no=()=>{},H=[[0,7,12,15],[-4,3,8,12],[-7,0,5,8],[-5,2,7,11]],hz=(s:N)=>65.406*2**(s/12),Q:Record<string,string>={
 denied:'r520 .6 .18;P118 .16 .28 .003 53;p104 .08 .23 .12 .003 48',door:'r740 .47 1.23;P94 .096 1.27 .28 51;p184 .039 .59 .26 .17 283;n81 .16 .5 1.06 .008 38',
 arrival:'r283 .57 .56;N96 .22 .54 .004 34;b392 .056 .15',clue:'r2860 .14 .48 .12;b784 .046 .41;b1175 .031 .56',rest:'r1930 .18 1.3;b261.63 .072 .27;b392 .052 .55',
 veil:'r590 .36 1.74;b65.4 .14 .23',victory:'b65.4 .087 .46',aroll:'c3.21 3.68 .29 1.09 0 .1;r1560 .38 .51 .09;c.216 .79 .39 1.33 .342',aheal:'b523 .028',
 aburst:'N150 .074 .42 .275 795;c6.5 6.82 .63 1 0 .035',wharpoon:'r3890 .31 .39;P116 .078 .27 .021 352',whook:'r2210 .31 .36;P535 .061 .29 .033 834;b466 .047 .07',
 ww:'r1590 .42 .32;P548 .071 .26 .023 206',wc:'r1590 .42 .32;b311 .078',iharpoon:'r831 .55 .37;P162 .14 .32 .004 51;n488 .048 .31 .045',
 ihook:'r1160 .49 .49;P697 .059 .42 .006 211',ijab:'r980 .48 .21;P672 .052 .23 .003 420',burst:'c6.819 8.85 .73 1 0 1.09;r870 .36 1.44;b392 .073',
 damage:'c5.178 5.72 .48 .58;N136 .28 .45 .003 40',heal:'b784 .053;b1046 .031 .15',evade:'b1318 .039',stagger:'P75 .103 .82 .06 37',
 abackstab:'r1460 .27 .18;c4.96 5.178 .64 .93 .115 .024;r748 .38 .21 .14',
 backstab:'c5.176 5.98 .84 .78;P196 .21 .24 .002 48;n91 .185 .58 .028 .013 34;r3880 .46 .095;b233 .051 .025',
 extract:'r2350 .38 .17;P416 .07 .145 .004 162;c5.178 5.48 .41 1.23 .034 .08;n117 .112 .26 .042 .006 51',
 dh:'p208 .081 .51 .05 .012 61;r2830 .22 .41 .16;n1210 .039 .35 .19;n985 .031 .39 .23',df:'p110 .127 1.14 .07 .04 36;r418 .56 .83 .42',win:'c7.24 9.93 .5 .83;b196 .13 .46;b261.63 .1 1;b392 .053 1.54',
}
function createMix(sc:Promise<ArrayBuffer|null>){
 const x=new AudioContext(),S=AudioBufferSourceNode,F=BiquadFilterNode,sn=new Set(),lv:N[]=[],sv='setValueAtTime',er='exponentialRampToValueAtTime',
  t0=()=>x.currentTime,g=(gain=1)=>new GainNode(x,{gain}),to=(...n:AudioNode[])=>n.reduce((a,b)=>a.connect(b)),tg=(n:GainNode,v:N,k:N)=>n.gain.setTargetAtTime(v,t0(),k),m=g(),rn=randomSource(1043),
  ar=(d:N,k:N)=>{const sr=x.sampleRate,n=sr*d|0,b=x.createBuffer(2,n,sr);for(let c=0;c<2;c++)for(let w=b.getChannelData(c),i=0;i<n;i++)w[i]=(rn()*2-1)*(k?M.exp(-6.2*i/n):1);return b},
  hl=new ConvolverNode(x,{buffer:ar(1.85,1)}),bs=()=>{const b=g();to(b,m);to(b,hl);return b},pw=new PeriodicWave(x,{imag:[0,1,.43,.23,.067,.091,.019,.045,.011]}),
  ns=ar(2.2,0),rg=g(0),dz=new S(x,{buffer:ns,loop:!0})
 to(m,new DynamicsCompressorNode(x,{threshold:-11,knee:10,ratio:8,attack:.002,release:.18}),x.destination)
 to(hl,new F(x,{frequency:3900}),g(.46),m);to(dz,new F(x,{frequency:3210}),rg,m);dz.start()
 let vs=bs(),rc:AudioBuffer|undefined,rl=0,la:Duel|undefined,bt=0,nx=0,i0=1,l0=!1
 sc.then(d=>d&&x.decodeAudioData(d)).then(b=>b&&(rc=b)).catch(no)
 const ev=(t:N,l:N,v:N,a:N,r:N,pan=0)=>{const n=g();n.gain[sv](0,t).linearRampToValueAtTime(v,t+a)[sv](v,M.max(t+a,t+l-r))[er](.0001,t+l);M.abs(pan)>.03?to(n,new StereoPannerNode(x,{pan}),vs):to(n,vs);return n},
  c=(a:N,b:N,v:N,r=1,d=0,tl=.23,pan=0)=>{if(!rc)return 0;const t=t0()+d,n=new S(x,{buffer:rc,playbackRate:r});to(n,ev(t,(b-a)/r,v,.006,tl,pan));n.start(t,a,b-a);return 1},
  nt=(f:N,v:N,l:N,d=0,a=.006,e=f,o=0,pan=0)=>{const t=t0()+d,n=new OscillatorNode(x,o?{periodicWave:pw}:{}),q=n.frequency;q[sv](f,t);if(e!=f)q[er](e,t+l*.67);to(n,ev(t,l,v,a,l*.82,pan));n.start(t);n.stop(t+l)},
  p=(s:string,pan=0,v=1)=>{for(const u of s.split(';')){const o=u[0],[a,b,l=0,d,e,f]=u.slice(1).split(' ').map(Number)
   if(o=='r'){const t=t0()+(d||0),k=new S(x,{buffer:ns}),q=new F(x,{type:'bandpass'});q.frequency[sv](a,t)[er](a*.22,t+l);to(k,q,ev(t,l,b*v,l*.11,l*.83,pan));k.start(t,0,l)}
   else if(o=='b')[1,2.012,2.73,4.19,5.58].map((r,i)=>nt(a*r,b/(i+1),3.9/(i+1),l))
   else if(o=='c')c(a,b,l*v,d,e,f,pan)
   else{const h=o<'a';nt(a,b*v,l,h?0:d,h?d:e,h?e:f,+/p/i.test(o),pan)}
  }},
  up=(d:Duel,hs:N,st:readonly N[],pr?:Parish)=>{
   const rs=d.result,wv=!rs&&(!pr||pr.height>=-3&&!/^[pn]/.test(pr.area))?.029:0
   if(rl!=wv)tg(rg,rl=wv,wv?.47:.18);if(pf.muted||x.state[0]!='r')return
   const lo=rs=='lose',t=t0(),w=d.inWorld,fs=d.foes,h0=d.hero,fc=d.locked?bearing(h0,d.fiend):d.viewYaw
   if(lo!=l0){l0=lo;tg(vs,0,.045);vs=bs();if(lo)p('P118 .19 .41 .009 37;r1170 .24 .63;n93 .23 .84 .72 .016 32;r331 .49 1.21 .72;p49 .172 3.67 .73 .083 43;n98.7 .094 3.29 .75 .23 86.4;p146 .081 2.52 .79 .69 136')}
   if(lo)return;if(la!=d){la=d;bt=0;nx=t}
   if(!rs&&t>=nx){const z=!w&&d.fiend.phase==2,T=z?.56:.795,b=bt++;if(w){if(!(b&7)){const r=hz(H[b>>3&3][0]);nt(r,.06,7.7,0,1.4,r,1);nt(r*3,.019,6.3,.7,1.7)}}else{const n=b&3,C=H[b>>2&3];if(!n){C.map((k,i)=>{const f=hz(k);nt(f,i?.037:.076,T*6.2,0,T,f,1);nt(f*2.008,.021,T*5.4,0,T*1.1)});c(5.86,6.57,.31,2**(C[0]/12),.09,.6)};if(!(n&1)||z){nt(88,n?.087:.147,.55,0,.008,34);p('r144 .28 .4')};if(z)p(`p${hz(C[n])*2} .037 ${T} ${T*.5} .056;r381 .16 .2 ${T*.48}`)};nx=M.max(nx+T,t+.1)}
   if(!w&&i0&&d.elapsed>.22&&(d.elapsed>1.4||c(1.62,3.193,.86)))i0=0
   let sm=0;st.map((s,i)=>sm+=lv[i]=!s||!d.targetable(fs[i])?0:w?1-ramp(2,12,distance(h0,fs[i])):1)
   st.map((s,i)=>{if(lv[i]<.02)return;const f=fs[i],k=f.kind,v=lv[i]/M.max(1,sm),z=.75*M.sin(bearing(h0,f)-fc),g=/w|c/.test(k),b=k[0]=='b',u=s>0?.203:.928;p(k[0]=='h'?`r850 .25 .19;r1890 .15 .11 .069;n${s>0?1250:1392} .014 .096 .07`:`c${u} ${u+.559} ${g?.32:.53} ${g?1.24:b?.72:.91};N${g?105:71} ${g?.063:.105} .29 .043 42${b?';p327 .031 .69 .059 .009':''}`,z,v)})
   if(hs)p(`c.935 1.418 .33 ${hs>0?1.45:1.59};r1760 .17 .24 .029`)
   sn.clear()
   for(const e of d.events){
    const ek=e.kind,k=e.foe?.kind??d.kind
    if(/^(st|do|bu)/.test(ek)&&sn.size==sn.add(ek).size)continue
    if(Q[ek])p(Q[ek])
    else if(ek=='action'){const a=e.action,dt=M.max(0,actions[a].contact-.166);p(Q['a'+a]??`c4.96 5.178 .53 ${a=='heavy'?.92:1.06} ${dt} .026;r936 .25 .27 ${dt}`)}
    else if(ek=='warning'){const a=e.attack,y=bearing(h0,e.at)-fc,z=.85*M.sin(y),q=Q['w'+a]??Q['w'+k[0]];if(k[0]=='h'){p(`P68 .12 .34 .026 ${a[0]=='p'?178:113};P73 .076 .33 .019 121;r${a[0]=='t'?1890:807} .48 .31`,z);if(M.cos(y)<.45)p('n1408 .055 .122;n1876 .039 .137 .071')}else if(q)p(q,z);else{c(3.258,3.68,.66,1.4,0,.045);p('r460 .56 .351',z);if(k[0]=='b')p('r3100 .27 .28 .081')}}
    else if(ek=='impact'){const a=e.attack,q=Q['i'+a];if(k[0]=='h')p(`r${a[0]=='t'?1160:520} .54 .37;P176 .16 .21 .003 46;n1610 .037 .21 .029;n2381 .026 .17 .063`);else if(q)p(q);else if(isSweep(a))p('r674 .49 .45');else{const r=isRing(a);p(`${a[0]=='k'?'b130.8 .21;':''}c3.683 4.57 .77 ${r?.71:a=='leap'?.84:1} 0 .47;N100 .26 .75 .004 27;r245 .71 ${r?1.52:.61}`)}}
    else if(ek=='strike'){const a=e.action,h=/v/.test(a);if(a==='backstab')p(Q.backstab);else if(a!=='burst')p(`c5.176 5.98 ${h?.82:.58} ${h?.91:a=='return'?1.12:1.02};N143 ${h?.19:.128} .34 .005 53;b${h?297:466} .034`)}
    else if(ek=='down')p(Q['d'+k[0]]??`r470 .41 .61 .35;p${k[0]=='c'?311:196} .048 .72 .39 .008 153`)
    else if(ek=='rage'){if(!w)c(7.88,9.2,.42,.68);p('P48 .17 1.92 1.4 123')}
   }
   if(pr)for(const s of pr.signals)if(Q[s])p(Q[s]);else{const l=s[0]=='l';p(`P${l?57:81} .087 ${l?4.08:.91} ${l?.63:.15} ${l?73:44};r370 .45 ${l?1.8:.89}`);for(let i=0;i<(l?17:7);i++){const dt=i*(l?.22:.107);p(`r1730 .17 .11 ${dt};p${i&1?436:361} .036 .13 ${dt} .003 307`)}}
  }
 return{syn:(off:boolean)=>{if(off)x.suspend().catch(no);else{const u=pf.muted;if(!u&&x.state[0]!='r')x.resume().catch(no);tg(m,u?0:.87,.012)}},up}
}
type Mix=ReturnType<typeof createMix>
export function sound(){
 const sc=fetch(encounter).then(r=>r.arrayBuffer()).catch(()=>null)
 let m:Mix|undefined,ok=!!window.AudioContext
 return{sync(off:boolean){if(!off&&!pf.muted&&ok)try{m??=createMix(sc)}catch{ok=!1};m?.syn(off)},update:(...a:Parameters<Mix['up']>)=>m?.up(...a)}
}
