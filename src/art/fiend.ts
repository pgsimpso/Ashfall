import type { Group as Gr, Material as Mt, Object3D as O3, Vector3 } from 'three'
import { randomSource } from '../game/math.ts'
import { flame, halo } from '../view/flame.ts'
import { tint, type Materials } from './materials.ts'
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
const w=(p:Gr,m:Mt,d:D,sx=1,s=7,r=0,f=0,t?:Fn)=>F.sweep(p,m,M(d,t),s,r||U,rel[f],sx)
const lf=(p:Gr,m:Mt,d:D,s:N,k=3,t?:Fn)=>F.loft(p,m,M(d,t),s,rough,k)
const bl=(p:Gr,m:Mt,d:D,n=8)=>{const v=M(d);return F.ball(p,m,[v[0],v[1],v[2]],[v[3],v[4],v[5]],n)}
const G=(p:O3,x=0,y=0,z=0,r?:N|X,s?:X)=>F.group(p,x/1e3,y/1e3,z/1e3,r,s)
const B=(p:O3,f:(g:Gr)=>void,s?:X)=>F.batched(p,f,0,0,0,0,s)
const R=(n:N,f:(i:N)=>void)=>{for(let i=0;i<n;i++)f(i)}

export function fiend(scene: O3, m: Materials, clock: F.Clock) {
  const { black: K, hide: D, steel: T } = m
  const facets = { flatShading: true }
  const A = tint(m.armor, 0x787685, facets), C = tint(m.ash, undefined, facets)
  const N = tint(m.horn, undefined, facets), I = tint(m.iron, undefined, facets)
  const E=m.eye.clone(), H=m.heart.clone(), O=m.hot.clone()
  E.userData.dynamicMat=H.userData.dynamicMat=O.userData.dynamicMat=true
  const body = rig(scene,[.356,.76,-.012],[.545,.592],.155,[.655,.632],[0,.922,-.143]), { head, chest: ch, pelvis, left, right, legs } = body
  head.scale.set(.77, .91, .87)
  B(head, g => {
    F.loft(g,C,M(':P<*<:9R<,=3=J:<=9=P>9:S?9>O>H]@L>H><tB/=T=G~B[im]'),14,(p,a,t)=>{p.z+=sin(9*a+t*4)*.009},4)
    const jaw = G(g,0,35,-110); bl(jaw,K,']<.9[=9<W<0'); bl(jaw,O,'];X9I=-<7;V')
    for (let i = -5; i <= 5; i++) {
      const x = i*.0184, y = .036+.014*abs(i), z = -.125+.00122*i*i
      F.link(jaw,N,[x,y+.035,z],[x*.93,y-(i%3?.003:.019),z-.003],.013,.001,6); F.link(jaw,A,[x,y-.041,z],[x,y-(i%2?.015:.007),z-.004],.012,.001,6)
    }
    w(g,N,']<N8P<Q]:Z7T<E]9A83f',1,10,8)
    S.map(s => {
      const r = G(g,s*122,303,28)
      // A hooked horn with snapped-back barbs along the outer bend.
      w(r,N,[0,0,0,105, 157,57,33,119, 269,184,95,82, 253,271,139,60,
        142,379,101,41, 127,458,31,23, 181,563,-86,1],s,10,16,1)
      R(3,i=>{
        const x=97+74*i,y=35+i*72,z=15+i*42
        w(r,A,[x,y,z,65,x+115,y+23,z+5,41,x+161,y+119,z+36,1],s,6,5)
      })
      w(r,O,[39,31,-91,9,133,78,-86,7,153,73,-87,6,237,163,2,2],s,6,7)
      w(g,A,'=W??q<Z@)@A<R<KATAB>-</CAC??,mCEDR?P^',s,8,10,1)
      const prong = G(g,s*99,310,-103,[.18,-s*.52,-s*.29])
      F.plate(prong,I,M([-46,-27, -26,74, -43,94, 0,285, 43,94, 26,74, 46,-27]),.047,.009)
      F.plate(G(prong,0,0,-34),A,M([0,5, -19,96, 0,219, 19,96]),.009,.004)
      bl(g,K,[s*81,211,-158,96,50,40]).rotation.z = s*.32; const lid = G(g,s*78,212,-200,[0,-s*.32,s*.38])
      F.plate(lid,O,M('9X]:M:Nz:V<Oshj',(v,i)=>i%2?v:v*s),.006,0); bl(lid,E,']];.;Wkc',12)
      w(g,A,']?B7Aw<F@A7B<0>BA)8=<1@7BU9Ra',s,9,16,2); w(g,N,'u>A78s=.>:7R;V>L?-8V</@(@A:2^',s,9,12)
      w(g,A,'<Z=?8<<,=[=Q9A<3?=>Hm~@K@6<L_',s,9,12); w(g,N,'=U>:9V<.=:</8U;Y<6:N8-;Xs9K7Pb',s,9,12)
      F.link(g,A,[s*.09,.097,-.209],[s*.096,.023,-.227],.018,.001,7); w(g,O,'r@57Da<LAG8Kc=)BF:,^',s)
    })
    w(g,A,[0,137,-252,7,0,217,-179,41,0,316,-149,66,0,456,-62,27,0,579,-18,1],1,6,9)
    const crest = G(g,0,279,-189,[.36,0,0])
    F.plate(crest,I,M([0,-46,-54,63,-32,112,-48,137,0,394,48,137,32,112,54,63]),.042,.01)
    F.plate(G(crest,0,0,-33),O,M([0,5,-14,72,0,159,14,72]),.005,0)
  })
  const glow=S.map(s=>halo(head,[s*.078,.212,-.224],0xff3c00,.29,1.28))
  glow.push(halo(head,[0,.073,-.244],0xff5505,.29,.47))
  const chest = G(ch,0,0,0,0,[.82,1,.85]), hips = G(pelvis,0,0,0,0,[.8,.86,.82])
  B(chest, g => {
    lf(g,C,'9@?7>L]=+?N>Z]@9?X?)]B7@P?1]DJAR?A]FZBJ?R]HLCG@(]J4C4?=]KVAA>U]LS?Z>Q:[PD>.>;9:',12,4)
    S.map(s => {
      // The cuirass flares away from the furnace, leaving the centre split open.
      const breast = G(g,s*44,619,-284,[.1,-s*.43,0])
      const mirror:Fn = (v,i)=>i%2?v:s*v
      F.plate(breast,A,M([0,-31,111,-95,205,-84,343,14,374,183,245,134,165,158,23,103],mirror),.112,.012)
      F.plate(G(breast,0,0,-72),I,M([9,3,135,-56,266,21,336,150,142,52,83,67],mirror),.027,.009)
      F.plate(G(breast,0,0,-95),O,M([14,6,88,6,118,23,131,12,248,79,139,30,116,38,83,24],mirror),.006,0)
      R(3, k => {
        const sm=G(g,0,-k*97),q=1-.078*k,sx:Fn=(v,i)=>i&&!(i%4)?v*q:v
        w(sm,O,'tF(6Be>3DZ63l@8E)7>hATF293a',s,6,9,0,sx)
        w(sm,A,[18,544,-256,3,110,461,-251,38,226,443,-223,55,357,523,-104,71,345,583,83,52,404,651,185,1],s,6,9,0,sx)
        w(sm,I,[38,517,-265,3,127,450,-285,11,235,436,-266,16,354,508,-150,1],s,5,6,0,sx)
        w(sm,N,'uK?7-c>(JD6IuA3K,7P<)CDK[9In',s,8,11,1,(v,i)=>i===1?v-k*.037:v); w(sm,A,']GF?<<*?+HA?(<FA=J*=P<IBML)?3o',s,9,12,1)
      })
      w(g,N,']JG7O<E?-LN9K<LA8NR=H<7BCRH?M_',s,11,13,1)
      R(3,i=>{const y=338-i*96;bl(g,C,[s*84,y,-150,111,87,89],14);w(g,N,'o]6Uh=7:Z6Rz>3w70v?J=38.^',s,8,8,0,(v,j)=>j%4===1?v+y/1e3:v)})
    })
    w(g,O,[0,114,-202,3,0,291,-229,11,0,513,-251,16,0,588,-291,47,0,687,-302,31,0,850,-219,5],1,9,15,1)
    bl(g,H,[0,606,-332,18,67,15],9)
    R(9,i=>{const b=G(g,0,227+84*i,196);w(b,A,[0,-52,0,81,0,0,74,57,0,84,132+i*18,3],1,8,6,1);bl(b,O,']v<E<Am{',8)})
  })
  glow.push(halo(chest,[0,.604,-.317],0xff3d02,.62,.23))
  B(hips, g => {
    bl(g,C,']:0]@Q?O?:'); lf(g,I,':4A9?T<)A*?L=G@5?.',14); const rand = randomSource(317)
    R(11, i => {
      const l=G(g,0,0,0,(i-5)*.571+F.tau/2),h=i===5?450:190+150*rand()
      w(l,A,[0,44,162,105,0,-55,213,86,0,-h*.62,296,68,0,-h,351,1],1,8,11,1); w(l,N,[0,45,226,37,0,-82,289,24,0,-h*.69,369,2],1,8,9)
    })
    S.map(s=>w(g,N,']9@5<r=L<,6N<3@Q=58F<CB0@49:_',s,9,12,1))
  })
  S.map(s => {
    const arm = s < 0 ? left : right, leg = legs[s < 0 ? 0 : 1]
    B(arm.upper, g => {
      lf(g,C,'0@<U<[]2Z=4=?]4V=T>6:N6C>0>@:O8B=X=Z]<E=D=X]',12,4)
      lf(g,A,'64<(<):6=N7F=K>?:H<Y9B>Y?B:W<)m?7?C]]=5>A>8]:T>+;W<>]9L',12,5,(v,i)=>i%5===4?v*s:v)
      S.map(k=>w(g,N,'8D=6=1;W<(</>X;Z>-:J>M{>W8==)^',s,8,12,1,(v,i)=>i%4===2?v*k:v))
      for (const [z,h,a] of [[-110,190,-.61],[25,285,.14],[150,217,.76]]) {
        const b=G(g,s*63,0,z,-s*a); w(b,A,[0,-57,0,119,71,109,18,96,188,h*.57,43,56,234,h*.79,62,29,263,h,70,2],s,10,13,1); w(b,N,[103,111,-66,20,180,h*.6,-13,11,244,h*.89,34,1],s,6,7)
      }
      w(g,O,';W7U7?g=A6.8Ld<J5,7Xh=+4V8,`;Z2N9/a',s,7,10); bl(g,C,']1C]===4=L')
    }, [.78,1.09,.81])
    B(arm.lower, g => {
      lf(g,A,'0E<X<W2,=+=25G=N>17E>.>28H>+>,e=5=M',12); R(2,i=>w(G(g,0,i*-119),N,'<F5H:Jw=P8@:I<=?6:Fo;X?Mz<@^',s,10,12,1))
      w(g,O,':W9L8Lc<D8,8Ci;Y6D81e<K5T8Ld:U2C92_',s); for (const [y,r] of [[-.46,.1],[-.411,.108],[-.229,.154]]) F.hoop(g,I,[0,y,0],r,.019,16,1.66)
    }, [.78,1.06,.81])
    B(arm.end, g => {
      bl(g,C,']:Y]=5>)=>')
      lf(g,A,[-114,84,96,-56,136,131,63,119,123,125,81,96],10)
      R(4, i => {
        const z=(i-1.5)*55,f=G(g,s<0?0:2,s<0?0:z,s<0?z:-5,[(1.5-i)*.15,0,0])
        if (s < 0) {
          w(f,I,[71,-51,0,34,118,-147,0,43,97,-248,0,26,76,-292,0,19],s,6,6)
          w(f,N,[95,-236,0,25,74,-315,0,17,-38,-361+i*17,0,1],s,5,4)
          F.link(f,A,[-.127,-.147,0],[-.198,-.109,0],.038,.001,5)
        } else {
          w(f,I,[105,0,0,37,66,0,-96,41,-39,0,-103,35,-94,0,-62,21],s,6,6)
          w(f,N,[-73,0,-79,24,-108,0,-32,17,-86,0,33,1],s,5,4)
          F.link(f,A,[.064,0,-.11],[.127,0,-.169],.035,.001,5)
        }
      }); w(g,N,']<B9[<@9::W8R<88A8M8M~9+7)97_',s,9,12)
    }, [.88,.96,.86])
    B(leg.upper, g => {
      lf(g,C,'.X=<=H1)>+>,37>2>C5M>X?37E>Z?6:<>4>?;[=H>8',12); R(3,i=>w(G(g,s*88,-i*128),A,']518Rr<R7C9A=*=18P;X<U>1:J?:_',s,9,11,1))
      w(g,O,']7V7;b<55L7;eh4O7;b;W1S86`',s); bl(g,A,']/W]>1><>/')
    }, [.78,1.08,.84])
    B(leg.lower, g => {
      lf(g,A,'/J=C=>]0H=@==]3C=+=D]5.=I>+]7N>0>O|9:>>>2];[=6=M]',12,4); w(g,N,']0@9Er]8H8R<5]]7W=+]?76D_',1,10,13,1)
      S.map(k=>w(g,A,'<?659.j=9998W<>=Uo:)<B>?=Pi^',k,9,9)); R(3,i=>F.hoop(g,I,[0,-.427-i*.05,0],.116,.019,12,1.65))
    }, [.76,1.09,.8])
    B(leg.end, g => {
      bl(g,C,']:N:2=M=R?3',16); for (let i = -1; i <= 1; i++) w(g,N,'<@d9V<><X9O79<N=49B5K<4=F8@3D_',i,9,11,1,(v,j)=>j===14?v+.05*abs(i):v)
    }, [.8,.94,.89])
  })
  const mace = B(right.end, g => {
    const cy = F.cylinder; cy(g,I,[0,.484,0],.043,.058,2.24,8); R(9,i=>{cy(g,D,[0,-.427+.09*i,0],.052,.054,.082,8).rotation.z=.08})
    for (const y of [-.603,-.407,.41,.94,1.002]) cy(g,T,[0,y,0],.074,.071,.052,8)
    cy(g,A,[0,-.695,0],.001,.11,.258,6); const mh = G(g,0,1287,0,0,[.83,.92,.83]); F.loft(mh,I,M('6=<G7V=I>N=[A+=(D5_'),8,U,2)
    // Seven buttressed flanges. Keep the striking corners on the original contact arc.
    R(7,i=>{
      const fl=G(mh,0,0,0,F.tau*i/7)
      F.plate(fl,I,M([64,-304,209,-290,176,-225,327,-140,234,-91,218,22,
        262,103,360,190,241,184,249,334,164,250,86,307]),.042,.01)
      F.plate(fl,A,M([91,-231,177,-161,273,-141,195,-94,173,18,214,121,
        293,164,207,153,220,263,121,159]),.068,.006)
      // Inlaid fissures pass through both faces of each raised rib.
      F.plate(fl,O,M([149,-154,157,-57,135,-42,166,63,151,83,204,187,
        168,86,187,64,152,-37,174,-56]),.083,0)
    })
    for(const y of [-.192,.225]) cy(mh,T,[0,y,0],.141,.144,.034,14)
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
  body.root.userData.rigMeta = { exclude: [mace, power, blaze] }
  return { ...body, weapon: { tip, mesh: mace, power, aura, light }, furnace, blaze, heat }
}

export type Fiend = ReturnType<typeof fiend>
