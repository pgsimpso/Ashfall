import type { Duel } from '../game/duel.ts'
import { clamp as C, lerp as L, ramp as R } from '../game/math.ts'
import { actions as A } from '../game/moves.ts'
import { take } from './capture.ts'
import { blend as B, curve as V, elbowBlend, pose as P, type Pose } from './motion.ts'
type N = number
export type Cut = 'light'|'return'|'cleave'|'heavy'
const { abs, cos, max, min, PI, sin } = Math,
  d=P(.817,-.294,-.558,-.146,.181,.505,.083,-.281,.244,-.647,.647,.309,-.066,.36,.24,-1.454),
  s=P(.761,-.515,.642,.13,.365,-.587,-.11,-.667,.216,.245,.107,.526,-1.036,.91,1.365,-1.661),
  x=P(.736,-.474,1.173,.21,.299,-.917,-.14,-.369,.283,.59,-.629,.278,-.687,.64,3.316,-1.984),
  o=P(.795,-.353,.903,.105,.253,-.814,-.111,-.517,.066,.447,-.52,.086,-.577,-.412,3.14,-1.926),
  b=P(.802,-.39,.146,-.103,.317,-.128,.124,-.72,.064,-.154,-.074,.394,-.978,-1.15,1.794,-1.454),
  e=P(.897,-.147,-.947,.131,.002,.807,-.138,-.247,.396,-.819,.783,.823,.127,-.913,-.172,-.94),
  h=P(.841,-.158,-.756,.106,.043,.681,-.071,-.164,.349,-.657,.547,.71,.259,-.493,-.463,-.879),
  l=P(.747,-.461,-.616,-.174,.377,.577,.154,-.275,.318,-.821,.577,.139,.281,.043,.656,-1.475),
  r=P(.931,.208,-.576,.143,-.261,.482,-.125,-.381,.599,-.628,.393,1.089,.194,.025,1.398,1.066),
  k=P(.724,-.692,.322,-.138,.519,-.288,.131,-.765,.224,.154,.088,.553,-1.091,.095,1.645,-1.687),
  g:Pose={ ...k,torso:[-.603,.536,.007],grip:[.494,1.529,-1.725] },
  w=P(.654,-.911,.537,-.147,.594,-.451,.13,-.792,.39,.264,-.078,.128,-.991,.03,1.836,-2.404),
  u=P(.759,-.516,.265,-.121,.418,-.236,.095,-.563,.032,-.127,.284,.033,-.683,.17,1.598,-2.39),
  rg=(n:'sword'|'chop',f:N,tg:Pose,rt?:N)=>({ n,f,tg,rt,m:take(n,f) }),
  sk={ light:rg('sword',223,s,700),return:rg('sword',360,b,710),cleave:rg('chop',125,g),heavy:rg('chop',125,k) },
  gd=(c:Cut,t:N,st:Pose,id:Pose)=>{
    const { contact:ct,duration:du }=A[c], at=t-ct, en=du-ct
    if (c==='light') return V(at,[-ct,st],[-.071,d],[-.037,P(.795,-.38,-.053,-.05,.239,.058,.069,-.585,.224,-.402,.69,.566,-.536,.719,.531,-1.227)],[0,s],[.074,x],[.152,o],[en,recovery(1,id)])
    if (c==='return') return V(at,[-ct,st],[-.082+.024*R(-.36,.29,st.right[0]),{ ...o,height:.712,right:[-.611,.088,-.663],grip:[-1.224,3.275,-1.753] }],[0,b],[.101,e],[.18,h],[en,recovery(2,id)])
    if (c==='cleave') return V(at,[-ct,st],[-.108,P(.9,.054,-.796,.122,-.261,.482,-.125,-.381,.599,-.628,.632,.991,-.01,.28,.724,-.136)],[0,g],[.068,{ ...w,right:[-.297,.159,-.896],grip:[.39,2.138,-2.39] }],[.189,u],[en,id])
    const ga=B(l,P(.747,-.419,-.147,-.086,.377,.577,.154,-.617,.136,-.405,.254,.238,-.743,.064,1.643,-1.59),1-R(-.31,.198,st.right[0]))
    return V(at,[-ct,st],[-.221,ga],[-.123,r],[-.076,P(.876,-.137,-.264,.038,.066,.185,-.04,-.62,.438,-.351,.338,1.04,-.456,.016,1.495,.699)],[0,k],[.07,w],[.143,{ ...w,head:[.756,-.427,.109] }],[.252,u],[en,id])
  },
  st=(c:Cut,t:N)=>{
    const { n,f,rt,tg,m }=sk[c], at=t-A[c].contact, sw=n==='sword', wt=R(sw?.021:.042,sw?.08:.151,t)*(1-R(sw?.055:.104,sw?.15:.237,at))
    return { s:take(n,f+at*(rt??116+392*abs(at))),m,wt,sw,tg }
  }
export const recovery=(c:N,id:Pose)=>B(id,c===1?o:h,.73),
  swing=(c:Cut,t:N,s0:Pose,id:Pose)=>{
    const p=gd(c,t,s0,id), { s:a,m,wt,sw,tg }=st(c,t)
    if (!wt) return p
    const { right:pr,torso:pt,head:ph }=p, { right:sr,torso:so,head:sh }=a, { right:mr,torso:mo,head:mh }=m, { right:tr,torso:to,head:th }=tg
    const dx=sr[0]-mr[0], dy=sr[1]-mr[1], dz=sr[2]-mr[2], K=wt*.8
    pr[0]=L(pr[0],tr[0]+(sw?1.1*dx:1.4*dx+(c==='cleave'?.55*dy:0)),K)
    pr[1]=L(pr[1],tr[1]+(sw?-.63*dy+(c==='light'?-.45*dx*dx:.53*dx):(.75+.53*R(0,.28,dy))*dy),K)
    pr[2]=L(pr[2],tr[2]+dz*(sw?1-.5*R(0,.44,-dx):2.3),K)
    pt[0]=L(pt[0],to[0]+(so[0]-mo[0])*(sw?1:1.63),K); pt[1]=L(pt[1],to[1]+(so[1]-mo[1])*(sw?.95:1.8),K); pt[2]+=wt*.48*(so[2]-mo[2])
    ph[0]=L(ph[0],th[0]+sh[0]-mh[0],wt*.48); ph[1]=L(ph[1],th[1]+sh[1]-mh[1],wt*.56); ph[2]+=wt*.4*(sh[2]-mh[2])
    p.height+=wt*(a.height-m.height); p.left[1]=L(p.left[1],tg.left[1]+a.left[1]-m.left[1],wt*.45)
    return Object.assign(p,elbowBlend(p,{ elbowR:a.elbowR,elbowL:a.elbowL,elbows:sw?.26:.39 },wt))
  },
  crowding=(dl:Duel)=>{
    if (dl.kind==='roam'&&!dl.inWorld) return 0
    const { x:hx,z:hz,yaw }=dl.hero, sn=sin(yaw), cs=cos(yaw)
    let p=0
    for (const f of dl.foes) {
      const dx=f.x-hx, dz=f.z-hz, fw=dx*sn-dz*cs, sd=abs(dx*cs+dz*sn), q=f.kind
      if (fw<.2||fw>2.4||sd>.85||(!dl.targetable(f)&&!dl.events.some(v=>v.kind==='strike'&&v.foe===f))) continue
      p=max(p,C((1.661+(q==='hound'?.52:q==='bell'||q==='fiend'?.31:.072)-fw)/.57)*(1-R(.18,.85,sd)))
    }
    return p
  },
  shorten=(p:Pose,pr:N,c:Cut,t:N)=>{
    const ct=A[c].contact, K=pr*R(ct*.4,ct,t)*(1-R(.014,c==='heavy'||c==='cleave'?.198:.092,t-ct))
    p.torso[0]+=.234*K; p.torso[1]-=.217*K; p.right[0]+=.347*K; p.right[2]+=.407*K; p.grip[1]+=.495*K
  },
  lungeFor=(cut:Cut,time:N,adv:N,sc:N,pl?:N)=>{
    const { contact:ct,step }=A[cut], pg=R(0,ct+.05,time), tv=C(adv,0,step)/sc, ln=pl??min(step/sc,tv/max(.01,pg)), { s:a,m,wt }=st(cut,time)
    return { cut,time,travel:tv,progress:pg,length:ln,sway:(a.sway-m.sway)*wt*.48,planted:pg>=.79?ln:undefined }
  },
  attackStep=(lg:ReturnType<typeof lungeFor>,s0:N,sd:N)=>{
    const { cut,time:t,travel,progress:pg,length:ln }=lg, { contact:ct,duration:du }=A[cut], fr=sd===(cut==='return'?-1:1)
    const sr=fr?R(0,.79,pg):R(.7*ct,ct+.076,t), rc=fr?R(ct+.115,du,t):R(ct+.092,du-.046,t), rs=sd*.136, K=sr*(1-rc)
    return { z:L(rs,rs+travel+sr*((fr?-.296:.246)-rs-ln),(1-rc)*(1-.56*s0)),lift:sin(PI*sr)+.54*sin(PI*rc),keep:1-sr,width:.053*K,turn:(fr?.17:-.25)*K }
  }
