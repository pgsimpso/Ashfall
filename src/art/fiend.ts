import type { Group as Gr, Material as Mt, Object3D as O3, Vector3 } from 'three'
import { randomSource } from '../game/math.ts'
import { flame, halo } from '../view/flame.ts'
import type { Materials } from './materials.ts'
import * as F from './model.ts'
import { rig } from './rig.ts'
type N = number; type X = F.XYZ; type D = string | N[]; type Fn = (v: N, i: N) => N
const { abs, cos, sin } = Math, S = [-1, 1], Z: X = [0, 0, 0], U = undefined
const M = (d: D, f?: Fn) => {
  const a: N[] = []
  if (typeof d === 'string') for (let i = 0, c = 0; i < d.length;) a.push(((c = d.charCodeAt(i++)) > 92 ? c - 93 : c * 52 + d.charCodeAt(i++) - 3120) / 1e3)
  else d.map(v => a.push(v / 1e3))
  return f ? a.map(f) : a
}
const rough=(p:Vector3,a:N,v:N)=>{const r=.009*sin(a*9-v*8)+.006*cos(a*5-v*13);p.x+=r*sin(a);p.z+=r*cos(a);p.y+=.016*sin(4*a+3*v)}
const rel=[U,(a:N,v:N)=>1+sin(7*a+5*v)*.083+.051*sin(a*3+26*v),(a:N,t:N)=>1+.065*sin(99*t+sin(3*a)*1.1)+.069*cos(a*5-5*t)]
const w=(p:Gr,m:Mt,d:D,sx=1,s=9,r=0,f=0,t?:Fn)=>F.sweep(p,m,M(d,t),s,r||U,rel[f],sx)
const lf=(p:Gr,m:Mt,d:D,s:N,k=3,t?:Fn)=>F.loft(p,m,M(d,t),s,rough,k)
const bl=(p:Gr,m:Mt,d:D,n?:N)=>{const v=M(d);return F.ball(p,m,[v[0],v[1],v[2]],[v[3],v[4],v[5]],n)}
const G=(p:O3,x=0,y=0,z=0,r?:N|X,s?:X)=>F.group(p,x/1e3,y/1e3,z/1e3,r,s)
const B=(p:O3,f:(g:Gr)=>void,s?:X)=>F.batched(p,f,0,0,0,0,s)
const R=(n:N,f:(i:N)=>void)=>{for(let i=0;i<n;i++)f(i)}

export function fiend(scene: O3, m: Materials, clock: F.Clock) {
  const { armor: A, ash: C, black: K, hide: D, horn: N, iron: I, steel: T } = m
  const E=m.eye.clone(), H=m.heart.clone(), O=m.hot.clone()
  const body = rig(scene,[.356,.76,-.012],[.545,.592],.155,[.655,.632],[0,.922,-.143]), { head, chest: ch, pelvis, left, right, legs } = body
  head.scale.set(.77, .91, .87)
  B(head, g => {
    F.loft(g,C,M(':P<*<:9R<,=3=J:<=9=P>9:S?9>O>H]@L>H><tB/=T=G~B[im]'),24,(p,a,t)=>{p.z+=sin(9*a+t*4)*.009},4)
    const jaw = G(g,0,35,-110); bl(jaw,K,']<.9[=9<W<0'); bl(jaw,O,'];X9I=-<7;V')
    for (let i = -5; i <= 5; i++) {
      const x = i*.0184, y = .036+.014*abs(i), z = -.125+.00122*i*i
      F.link(jaw,N,[x,y+.035,z],[x*.93,y-(i%3?.003:.019),z-.003],.013,.001,6); F.link(jaw,A,[x,y-.041,z],[x,y-(i%2?.015:.007),z-.004],.012,.001,6)
    }
    w(g,N,']<N8P<Q]:Z7T<E]9A83f',1,10,8)
    S.map(s => {
      const r = G(g,s*122,303,28); w(r,N,']]]=5=K<:s=??R>M<W<W?K@B<Q<:>-B=};[=JCT:Sr=VE29G^',s,16,68,2)
      R(3,i=>{const x=65*i,y=68*i;w(r,A,[x,y,-43,48,x+120,y+77,-23,34,x+144,y+172,25,1],s,8,8)}); w(r,O,'<)<*9@h=J=(9Ie=V=J:*d?D>M;,_',s,6,9)
      w(g,A,'=W??q<Z@)@A<R<KATAB>-</CAC??,mCEDR?P^',s,12,18,2); w(g,N,'<?AI:P<@=:C5g<,=1E<b^',s,10,11,2)
      bl(g,K,[s*81,211,-158,96,50,40]).rotation.z = s*.32; const lid = G(g,s*78,212,-200,[0,-s*.32,s*.38])
      F.plate(lid,O,M('9X]:M:Nz:V<Oshj',(v,i)=>i%2?v:v*s),.006,0); bl(lid,E,']];.;Wkc',12)
      w(g,A,']?B7Aw<F@A7B<0>BA)8=<1@7BU9Ra',s,9,16,2); w(g,N,'u>A78s=.>:7R;V>L?-8V</@(@A:2^',s,9,12)
      w(g,A,'<Z=?8<<,=[=Q9A<3?=>Hm~@K@6<L_',s,9,12); w(g,N,'=U>:9V<.=:</8U;Y<6:N8-;Xs9K7Pb',s,9,12)
      F.link(g,A,[s*.09,.097,-.209],[s*.096,.023,-.227],.018,.001,7); w(g,O,'r@57Da<LAG8Kc=)BF:,^',s)
    })
    w(g,A,']=U6<d]?=7Q<)]A88;<B]CL:4|]D[<,^',1,8,18,2)
  })
  const glow=S.map(s=>halo(head,[s*.078,.212,-.224],0xff3c00,.29,1.28))
  glow.push(halo(head,[0,.073,-.244],0xff5505,.29,.47))
  const chest = G(ch,0,0,0,0,[.82,1,.85]), hips = G(pelvis,0,0,0,0,[.8,.86,.82])
  B(chest, g => {
    lf(g,C,'9@?7>L]=+?N>Z]@9?X?)]B7@P?1]DJAR?A]FZBJ?R]HLCG@(]J4C4?=]KVAA>U]LS?Z>Q:[PD>.>;9:',32,4)
    S.map(s => {
      lf(G(g,s*190,657,-159,[0,0,s*.23]),A,'8Z=3<;99>?<Z:7>S=Fr?3===F>P=/>J=5<?',24)
      R(3, k => {
        const sm=G(g,0,-k*97),q=1-.078*k,sx:Fn=(v,i)=>i&&!(i%4)?v*q:v
        w(sm,O,'tF(6Be>3DZ63l@8E)7>hATF293a',s,7,11,0,sx); w(sm,A,'yE?6Oh=ID66K<*?QCW7F<;AME<9?<GADF6<N<6B@G*>L^',s,11,16,1,sx)
        w(sm,N,'uK?7-c>(JD6IuA3K,7P<)CDK[9In',s,8,11,1,(v,i)=>i===1?v-k*.037:v); w(sm,A,']GF?<<*?+HA?(<FA=J*=P<IBML)?3o',s,9,12,1)
      })
      w(g,N,']JG7O<E?-LN9K<LA8NR=H<7BCRH?M_',s,11,13,1)
      R(3,i=>{const y=338-i*96;bl(g,C,[s*84,y,-150,111,87,89],14);w(g,N,'o]6Uh=7:Z6Rz>3w70v?J=38.^',s,8,8,0,(v,j)=>j%4===1?v+y/1e3:v)})
    })
    w(g,O,']=>7:`]@S6Sh]E-6Lm]FD62</]H?61|]KF7)b',1,11,24,1)
    R(6,i=>{const y=.546+i*.046;w(g,i%2?O:H,']]66p<=y6,i<Gq5Sg>,<B5Fb>Z<D5Y^',i%2?-1:1,6,9,0,(v,j)=>j%4===1?y+v:v)})
    bl(g,H,']FJ5Co<Cl',9)
    R(9,i=>{const b=G(g,0,227+84*i,196);w(b,A,[0,-52,0,81,0,0,74,57,0,84,132+i*18,3],1,8,6,1);bl(b,O,']v<E<Am{',8)})
  })
  glow.push(halo(chest,[0,.604,-.317],0xff3d02,.62,.23))
  B(hips, g => {
    bl(g,C,']:0]@Q?O?:'); lf(g,I,':4A9?T<)A*?L=G@5?.',28); const rand = randomSource(317)
    R(11, i => {
      const l=G(g,0,0,0,(i-5)*.571+F.tau/2),h=i===5?450:190+150*rand()
      w(l,A,[0,44,162,105,0,-55,213,86,0,-h*.62,296,68,0,-h,351,1],1,8,11,1); w(l,N,[0,45,226,37,0,-82,289,24,0,-h*.69,369,2],1,8,9)
    })
    S.map(s=>w(g,N,']9@5<r=L<,6N<3@Q=58F<CB0@49:_',s,9,12,1))
  })
  S.map(s => {
    const arm = s < 0 ? left : right, leg = legs[s < 0 ? 0 : 1]
    B(arm.upper, g => {
      lf(g,C,'0@<U<[]2Z=4=?]4V=T>6:N6C>0>@:O8B=X=Z]<E=D=X]',21,4)
      lf(g,A,'64<(<):6=N7F=K>?:H<Y9B>Y?B:W<)m?7?C]]=5>A>8]:T>+;W<>]9L',22,5,(v,i)=>i%5===4?v*s:v)
      S.map(k=>w(g,N,'8D=6=1;W<(</>X;Z>-:J>M{>W8==)^',s,8,12,1,(v,i)=>i%4===2?v*k:v))
      for (const [z,h,a] of [[-110,190,-.61],[25,285,.14],[150,217,.76]]) {
        const b=G(g,s*63,0,z,-s*a); w(b,A,[0,-57,0,119,71,109,18,96,188,h*.57,43,56,234,h*.79,62,29,263,h,70,2],s,10,13,1); w(b,N,[103,111,-66,20,180,h*.6,-13,11,244,h*.89,34,1],s,6,7)
      }
      w(g,O,';W7U7?g=A6.8Ld<J5,7Xh=+4V8,`;Z2N9/a',s,7,10); bl(g,C,']1C]===4=L')
    }, [.78,1.09,.81])
    B(arm.lower, g => {
      lf(g,A,'0E<X<W2,=+=25G=N>17E>.>28H>+>,e=5=M',20); R(2,i=>w(G(g,0,i*-119),N,'<F5H:Jw=P8@:I<=?6:Fo;X?Mz<@^',s,10,12,1))
      w(g,O,':W9L8Lc<D8,8Ci;Y6D81e<K5T8Ld:U2C92_',s); for (const [y,r] of [[-.46,.1],[-.411,.108],[-.229,.154]]) F.hoop(g,I,[0,y,0],r,.019,16,1.66)
    }, [.78,1.06,.81])
    B(arm.end, g => {
      bl(g,C,']:Y]=5>)=>')
      R(4, i => {
        const z=(i-1.5)*55,f=G(g,s<0?0:2,s<0?0:z,s<0?z:-5,[(1.5-i)*.15,0,0])
        if (s < 0) w(f,N,'<6:)]<(=68,];Z=/6E]t<E53]m:B47]^',s,8,10,1,(v,j)=>j===17?v+i*.017:v)
        else w(f,N,'=2]];Z<<]9D<):D]99;W92]:Kj',s,8,9)
      }); w(g,N,']<B9[<@9::W8R<88A8M8M~9+7)97_',s,9,12)
    }, [.88,.96,.86])
    B(leg.upper, g => {
      lf(g,C,'.X=<=H1)>+>,37>2>C5M>X?37E>Z?6:<>4>?;[=H>8',22); R(3,i=>w(G(g,s*88,-i*128),A,']518Rr<R7C9A=*=18P;X<U>1:J?:_',s,9,11,1))
      w(g,O,']7V7;b<55L7;eh4O7;b;W1S86`',s); bl(g,A,']/W]>1><>/')
    }, [.78,1.08,.84])
    B(leg.lower, g => {
      lf(g,A,'/J=C=>]0H=@==]3C=+=D]5.=I>+]7N>0>O|9:>>>2];[=6=M]',20,4); w(g,N,']0@9Er]8H8R<5]]7W=+]?76D_',1,10,13,1)
      S.map(k=>w(g,A,'<?659.j=9998W<>=Uo:)<B>?=Pi^',k,9,9)); R(3,i=>F.hoop(g,I,[0,-.427-i*.05,0],.116,.019,24,1.65))
    }, [.76,1.09,.8])
    B(leg.end, g => {
      bl(g,C,']:N:2=M=R?3',16); for (let i = -1; i <= 1; i++) w(g,N,'<@d9V<><X9O79<N=49B5K<4=F8@3D_',i,9,11,1,(v,j)=>j===14?v+.05*abs(i):v)
    }, [.8,.94,.89])
  })
  B(right.end, g => {
    const cy = F.cylinder; cy(g,I,[0,.484,0],.043,.058,2.24,12); R(13,i=>{cy(g,D,[0,-.427+.063*i,0],.052,.054,.062,10).rotation.z=.08})
    for (const y of [-.603,-.407,.41,.94,1.002]) cy(g,T,[0,y,0],.074,.071,.052,10)
    cy(g,A,[0,-.695,0],.001,.11,.258,6); const mh = G(g,0,1287,0,0,[.83,.92,.83]); F.loft(mh,I,M('6=<G7V=I>N=[A+=(D5_'),8,U,2)
    R(7,i=>{const fl=G(mh,0,0,0,F.tau*i/7);F.plate(fl,A,M('<@5<?K5G?479AC8D?O:9?S<HB0>V@0?<@1AL=9@6<DA2'),.048,.012);w(fl,N,'A58D]j?S:5]r?V<A]rB*>Y]a',1,7,10)})
  })
  const tip = G(right.end,0,1360), power = G(tip), aura = halo(power,Z,0xff1802,1.44,1.92), light = F.ptLight(tip,Z,0xff3811,0,4)
  const furnace = F.ptLight(ch,[0,.633,-.445],0xff4915,1.1,2.7,1.7), blaze = G(ch)
  S.map(s=>{flame(power,[s*.183,0,.043],.49,.8,clock,s*67);flame(blaze,[s*.36,.853,.069],.49,.82,clock,349+s)})
  function heat(value:N) {
    E.color.copy(m.eye.color).multiplyScalar(value)
    H.color.copy(m.heart.color).multiplyScalar(value)
    O.color.copy(m.hot.color).multiplyScalar(value)
    for (const sprite of glow) sprite.material.opacity=value
    for (const fire of blaze.children) fire.scale.setScalar(value)
  }
  return { ...body, weapon: { tip, power, aura, light }, furnace, blaze, heat }
}

export type Fiend = ReturnType<typeof fiend>
