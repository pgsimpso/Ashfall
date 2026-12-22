import {Bone,DoubleSide,Group,Mesh,MeshStandardMaterial,Skeleton,Vector3,type Object3D} from 'three'
import {flame,halo} from '../view/flame.ts'
import {
  ARMOR_HEAD_SPHERES,
  buildArmSleeve,
  buildBelfryArmor,
  buildBreachingMaul,
  buildHipFlask,
  buildHipVial,
  buildPikePole,
  buildSluiceArmor,
  buildThurible,
  CATALYST_FX,
  MANTLE_THEMES,
  normalizeSlot,
  VALID_ARMOR,
  VALID_LHAND,
  VALID_QUICK,
  VALID_RHAND,
  WEAPON_FX,
  type ArmorBundle,
  type ArmorId,
  type ArmSkinTarget,
  type EquipmentLoadout,
  type LeftHandId,
  type QuickId,
  type RightHandId,
} from './equipment.ts'
import {abs,B,bg,C,cs,fieldGear,fr,G,grid,H,k,L,link,lp,max,mesh,O,P,PI,pi2,rp,S,sn,sy,tau,tint,U,type M,type Materials,type N,type V,type XYZ} from './gear.ts'
import {batch,ptLight,type Clock} from './model.ts'
import {clothLimb,rig,skinBind} from './rig.ts'

// Split the loft seams at every facet before batching. Cloth keeps its smooth normals.
function facet(part:Mesh){
  if(part.geometry.index)part.geometry=part.geometry.toNonIndexed()
  part.geometry.computeVertexNormals()
}

const escutcheon=[0,82,45,33,53,-21,0,-68,-53,-21,-45,33]
const maltese=[0,34,27,49,10,10,49,27,34,0,49,-27,10,-10,27,-49,0,-34,-27,-49,-10,-10,-49,-27,-34,0,-49,27,-10,10,-27,49]

function coat(p:V,a:N,v:N,l=0){
  const x=sn(a),z=cs(a),x2=x*x,sh=rp(.84,1,v),rb=rp(.19,.68,v),ws=rp(0,.23,v),
    wr=(.006*cs(6*a+3*v)+.004*sn(12*a-2*v)+.003*sn(25*a+5*v)+.004*sn(39*v+4*cs(a*4)))*(.48+.52*x2)+l
  p.set(x*(.184-.022*ws+.052*rb-.107*sh+wr),-.026+v*.636-.044*x2*sh+.007*sn(5*a+2*v),z*(.131-.014*ws+.032*rb-.048*sh+wr+.022*x2)-.009*v)
}

export function investigator(scene:Object3D,m:Materials,clock:Clock){
  const {black:K,brass:A,bronze:Z,canvas:V,coat:J,hide:D,hot:F,iron:I,rubber:R,steel:E,stripe:Y,tape:W,trim:T}=m,
    b=rig(scene,[.219,.5,-.017],[.326,.361],.101,[.444,.442],[0,.594,-.034]),lg=b.legs,re=b.right.end,ws=G(b.pelvis),
    hp=lg.map(l=>l.upper.position.clone()),z0:XYZ=[0,0,0],
    shiftWeight=(yaw:N,bank:N)=>{ws.rotation.set(0,yaw,bank,'YXZ');lg.forEach((l,i)=>l.upper.position.copy(hp[i]).applyQuaternion(ws.quaternion))}
  b.root.scale.set(.92,1,.966)

  const chestMount=G(b.chest),salletChest=G(chestMount)
  bg(salletChest,g=>{
    const pt=(mt:M,c:N,r:N,fn:(u:N,v:N)=>[N,N],l=0,cl=false)=>mesh(g,grid(c,r,(u,v,p)=>coat(p,...fn(u,v),l),cl),mt),q=new Vector3()
    pt(J,22,16,(u,v)=>[tau*(u-.5),v],0,true)
    pt(Y,14,2,(u,v)=>[PI+(u-.5)*3.6,lp(.434,.506,v)],.004)
    pt(W,14,2,(u,v)=>[PI+(u-.5)*3.6,lp(.454,.486,v)],.007)
    L(g,J,[488,142,135,572,129,127,612,118,124,655,129,135,662,116,119,654,110,117],16,3,(p,a)=>p.y+=.047*cs(a)+.005*sn(5*a))

    // Shingled boiled hide, with a dropped centre and turned ribs under the harness.
    fr(6,i=>{
      const row=(u:N,h:N)=>[PI+(u-.5)*2.65,.167+.091*i+h-.064*(1-abs(2*u-1))] as const
      const rib=(mt:M,h:N,d:N,h2:N,d2:N)=>facet(mesh(g,grid(12,1,(u,v,p)=>
        coat(p,...row(u,lp(h,h2,v)),lp(d,d2,v))),mt))
      rib(K,0,.003,.008,.019)
      rib(T,.008,.019,.022,.019)
      rib(D,.022,.019,.111,.009)
      sy(s=>{coat(q,...row(.5+s*.114,.048),.02);O(g,Z,q.x*k,q.y*k,q.z*k,6,6,5,8)})
    })
    sy(s=>{
      const at=(u:N,v:N):[N,N]=>[PI-s*(.63+.18*v)+.294*(u-.5),.093+.796*v]
      pt(R,4,18,at,.025);coat(q,...at(.5,.472),.025)
      const bk=G(g,q.x*k,q.y*k,q.z*k,-s*.47);B(bk,I,0,0,-8,58,59,23,5);B(bk,D,0,0,-19,41,44,10,4);B(bk,Z,0,0,-25,52,9,9,3)
      fr(4,i=>{coat(q,...at(.5,.2+i*.069),.026);O(g,A,q.x*k,q.y*k,q.z*k-3,6,6,5,8)})
    })
  })
  bg(ws,g=>{
    L(g,D,[-20,180,133,-14,199,148,56,197,147,65,179,132],16);[-12,51].map(y=>L(g,T,[y,200,149,y+5,200,149],16))
    B(g,E,0,23,-150,90,64,25,5);B(g,Z,0,23,-164,67,47,13,4)
    fr(14,i=>{const a=(i+.5)*tau/14,p=G(g,199*sn(a),21,147*cs(a),a);B(p,R,0,0,0,24,87,14,4);O(p,Z,0,22,8,5,5,4,8);if(i%3===0)H(p,E,0,-57,12,19,4)})
    ;[.84,1.53,-1.15,-1.79].map(a=>{const s=G(g,203*sn(a),0,152*cs(a),a);B(s,D,0,-27,14,96,134,58,16);B(s,T,0,14,23,103,61,62,11);B(s,D,0,-12,55,26,78,14,4);O(s,Z,0,-35,64,9,9,7,9)})
    const tk=G(g,-116,-29,144,[0,0,-.12]);C(tk,Z,0,0,0,40,40,155);sy(s=>{O(tk,E,0,s*77,0,40,31,40);C(tk,R,0,s*49,0,44,44,24)});C(tk,I,0,115,0,14,17,32)
    S(g,K,[-102,93,144,9,-143,112,119,11,-190,53,81,11,-194,34,54,10],6,18,1,(_,v)=>1+.096*sn(v*87));O(g,V,0,-43,0,184,145,136,12)
  })
  const tl=G(ws),tlM=[J,Y,W,T].map(mt=>tint(mt,U,{side:DoubleSide})),salletTails=G(tl),tailsTmp=new Group()
  sy(s=>{([[0,1,tlM[0]],[.814,.892,tlM[1]],[.837,.872,tlM[2]],[.97,1.006,tlM[3]]] as const).map(([f,to,mt])=>{
    mesh(tailsTmp,grid(20,f===0?10:2,(u,v,p)=>{
      const t=lp(to,f,v),a=s*(.046*t+u*(PI-.21*t)),z=cs(a),o=f===0?0:mt===tlM[2]?.004:.002,
        r=.016*sn(a*9+t*1.3)+.006*sn(a*17-t)+.005*cs(a*23),d=.268+z*.034-.052*abs(z)**30-(.009*sn(a*9)+t**16*(.013*sn(a*33)+.006*sn(a*42)))
      p.set(sn(a)*(.186+r*t+.057*t+o),.026-t*d,(.127+.067*t+r*t+o)*z+.026*t*t)
    }),mt)
  })})
  batch(tailsTmp)
  b.root.updateMatrixWorld(true)
  const tailsBones=[tl,...lg.map(l=>l.upper)].map(p=>{const bn=new Bone();p.add(bn);bn.updateWorldMatrix(true,false);return bn})
  const tailsSkeleton=new Skeleton(tailsBones),tailsBindMatrix=tl.matrixWorld.clone()
  const makeArmTarget=(arm:typeof b.left):ArmSkinTarget=>{
    const bones=[arm.upper,arm.lower].map(p=>{const bn=new Bone();p.add(bn);bn.updateWorldMatrix(true,false);return bn})
    return {skeleton:new Skeleton(bones),bindMatrix:arm.upper.matrixWorld.clone(),upperLen:-arm.lower.position.y,lowerLen:-arm.end.position.y}
  }
  const armTargets=[makeArmTarget(b.left),makeArmTarget(b.right)] as const
  for(const p of [...tailsTmp.children]){
    if(!(p instanceof Mesh))continue
    const q=p.geometry.attributes.position,a:N[]=[],bw:N[]=[],pt=new Vector3()
    for(let i=0;i<q.count;i++){
      pt.fromBufferAttribute(q,i)
      const bk=pt.x<0?1:2,w=rp(.018,.178,-pt.y)*(.42+.49*(1-rp(0,.18,pt.z)))
      a.push(0,bk,0,0);bw.push(1-w,w,0,0)
    }
    const sm=skinBind(salletTails,p.geometry,p.material,a,bw)
    sm.bind(tailsSkeleton,tailsBindMatrix)
  }
  const quickMount=G(ws),flaskMesh=buildHipFlask(m)
  quickMount.add(flaskMesh)

  const fg=fieldGear(b.chest,b.head,m,salletChest)
  const headMount=G(b.head)
  const hl=bg(headMount,g=>{
    O(g,V,0,128,14,118,166,137,14)
    L(g,T,[-126,124,136,51,-40,117,123,45,23,108,119,36,73,109,126,41,184,124,142,27],16,4,(p,a,v)=>{
      p.z+=(sn(a*7)*.01+sn(a*5+v*3)*.01)*(1-v);p.y+=sn(a*4)*.017*(1-v)
    })
    const ht=G(g,0,221,5,[.049,0,0])
    facet(L(ht,m.helm,[0,151,178,0,60,145,166,3,113,114,126,7,143,69,82,9,152,0,0,8],16,4))
    // The comb runs fore to aft, tucked inside the roll clearance above the crown.
    const comb=G(ht,0,0,0,-pi2)
    P(comb,I,[-172,36,-132,112,-59,169,27,181,108,161,153,123,113,121,177,48,132,57,60,118,-68,112],23,4)
    P(comb,Z,[-134,110,-58,169,27,181,108,161,146,127,97,147,24,165,-54,155],27,2)
    const flare=(p:V,a:N)=>{
      const tail=max(0,cs(a)),r=rp(.144,.2,Math.hypot(p.x,p.z*.82))
      p.y+=r*(.017-.103*tail*tail-.016*abs(cs(a)))
      p.z+=r*.041*tail
    }
    facet(L(ht,I,[-11,139,156,-11,197,224,0,199,225,12,151,173],16,3,flare))
    facet(L(ht,Z,[-12,198,225,-9,202,228,-2,202,228,2,198,224],16,3,flare))
    facet(L(ht,K,[7,154,179,33,152,177,39,145,172],16))
    fr(16,i=>{const a=tau*i/16;O(ht,A,153*sn(a),22,178*cs(a),6,6,6,8)})
    const sh=G(ht,0,38,-187,[.35,0,0]),shield=[-92,-23,-80,65,-56,72,0,138,56,72,80,65,92,-23,0,-36]
    P(sh,Z,shield,12,4)
    const inset=P(sh,K,shield,8,2);inset.scale.set(.91,.91,1);inset.position.z=-.009
    P(G(sh,0,43,-18),A,maltese,6,2)
    sy(s=>{fr(3,i=>O(sh,A,s*(76-i*5),-12+i*32,-15,5,5,4,8));O(sh,A,s*24,88,-16,5,5,4,8)})
    O(g,R,0,115,-79,116,139,99,14)
    const lens=tint(m.glass,0x36291b)
    sy(s=>{
      const e=G(g,s*57,147,-159,[0,-s*.42,s*.19],[1.07,.84,1])
      facet(C(e,I,0,0,14,55,52,52,12,pi2))
      H(e,Z,0,0,-17,46,9,12);H(e,K,0,0,-16,36,6,12)
      O(e,lens,0,0,-15,34,34,6,12);O(e,E,12,11,-21,7,4,2,8)
      B(g,D,126*s,136,-24,23,202,49,8,.34);B(g,Z,134*s,127,-26,17,44,60,5)
      const fl=G(g,s*99,54,-124,[.15,-s*.96,0])
      facet(C(fl,I,0,0,9,52,40,65,6,pi2))
      facet(C(fl,Z,0,0,-26,51,53,12,6,pi2))
      C(fl,K,0,0,-32,41,41,5,6,pi2)
      fr(5,i=>B(fl,A,0,(i-2)*12,-36,65-abs(i-2)*10,4,6))
      link(g,E,[s*.052,.016,-.172],[s*.135,.112,-.207],.023,.001,5)
    })
    const mask=G(g,0,56,-172,[-.32,0,0])
    facet(L(mask,I,[-62,17,23,-18,-37,59,57,-10,11,73,63,-11,39,42,43,-7,85,12,15,3],8,4))
    P(G(mask,0,0,-65),Z,[0,40,34,12,27,-26,0,-49,-27,-26,-34,12],26,2)
    fr(5,i=>B(mask,K,0,14-i*11,-80,42-abs(2-i)*9,6,6))
  },0,.041,0,U,.79)
  sy(s=>halo(hl,[s*.075,.144,-.193],0xffcf89,.065,.11))

  const pauldronL=G(b.left.upper),pauldronR=G(b.right.upper),sleeveL=G(b.left.upper),sleeveR=G(b.right.upper)
  let salletPauldronL!:Group,salletPauldronR!:Group,salletSleeveL!:Group,salletSleeveR!:Group
  sy(s=>{
    const arm=s<0?b.left:b.right,leg=lg[s<0?0:1],pHost=s<0?pauldronL:pauldronR,sHost=s<0?sleeveL:sleeveR,armTgt=armTargets[s<0?0:1]
    const pMesh=bg(pHost,g=>{
      const cap=G(g,s*14)
      // Each overlapping lame comes to a point on the outside of the arm.
      fr(3,i=>{
        const y=-154+i*48,w=86+12*i,tip=(p:V,a:N)=>{
          p.y-=.026*max(0,s*sn(a))**6+.012*abs(cs(a))**4
          p.z*=1+.09*abs(cs(a))**8
        }
        facet(L(cap,I,[y, w-9,w-3, y+7,w,w+5, y+21,w,w+5, y+53,w-8,w-3, y+70,w-18,w-12],12,3,tip))
        facet(L(cap,A,[y+4,w-2,w+3, y+9,w+2,w+7, y+15,w+2,w+7, y+18,w,w+5],12,3,tip))
        sy(j=>O(cap,Z,s*w*.5,y+19,j*(w+5)*.89,7,7,7,8))
      })
      facet(L(cap,I,[-35,93,99,8,107,111,38,98,105,71,76,86,89,35,46,95,0,0],12,3,(p,a)=>p.y+=.013*s*sn(a)))
      const crest=G(cap,s*105,4,0,s*pi2,.83)
      P(crest,Z,escutcheon,14,3)
      P(G(crest,0,2,10,U,.86),K,escutcheon,5,2)
      P(G(crest,0,7,15,U,.69),A,maltese,5,1)
    })
    const sMesh=buildArmSleeve(J,s,.73,armTgt,{stripe:Y,tape:W})
    sHost.add(sMesh)
    if(s<0){salletPauldronL=pMesh;salletSleeveL=sMesh}else{salletPauldronR=pMesh;salletSleeveR=sMesh}
    bg(arm.lower,g=>{
      const flute=(p:V,a:N)=>{
        p.y+=.026*max(0,s*sn(a))**4
        p.x*=1+.09*sn(a)**8
      }
      facet(L(g,I,[-303,54,55,-286,62,63,-242,59,64,-124,77,81,-92,81,84,-78,75,78],12,3,flute))
      ;[-275,-109].forEach((y,i)=>{
        const r=65+16*i
        facet(L(g,Z,[y-9,r-4,r, y-5,r,r+4, y+6,r+1,r+5, y+9,r-2,r+2],12,3,flute))
        O(g,A,s*(r+5),y+26,0,8,8,8,8)
      })
      const ridge=G(g,s*79,-161,0,[0,0,-s*.12])
      P(G(ridge,0,0,0,s*pi2),E,[0,96,17,37,0,-92,-17,37],9,3)
      O(g,R,0,-320,0,47,61,46,12)
    })
    bg(arm.end,g=>{
      const gr=G(g,0,0,0,s<0?[0,0,pi2]:U);O(gr,D,s*19,0,12,44,60,46,12)
      fr(4,i=>{
        const y=(i-1.5)*24,r=i?14:12
        S(gr,R,[45,y,18,r*1.2,45,y,-25,r*1.1,17,y,-45,r,-23-i*3,y,-35,r,-37,y+2,-12,r*.48],8,12,s)
        B(gr,I,s*47,y,-13,29,23,46,5)
        link(gr,E,[s*.059,y/k,-.022],[s*.083,y/k,-.039],.012,.001,5)
      })
      S(gr,D,[16,18,33,25,-34,41,34,23,-52,36,3,18,-38,18,-39,14,-30,17,-44,4],9,U,s)
    })
    bg(leg.upper,g=>{const p=G(g,s*81,-246,4,[0,0,-s*.084]);B(p,T,0,0,0,39,146,117,19);B(p,V,s*16,43,0,27,52,122,11);sy(j=>O(p,Z,s*29,31,j*34,4,6,6,8))})
    clothLimb(leg,V,true,s,.77,m)
    bg(leg.lower,g=>{
      // Allow for the trouser folds at the back of the calf and pinch the front into a keel.
      const keel=(p:V,a:N)=>{
        p.x*=1.17-.1*rp(-.17,-.09,p.y)
        p.z+=.023*max(0,cs(a))-.017*max(0,-cs(a))**6
      }
      facet(L(g,I,[-379,60,67,-352,65,70,-293,61,68,-169,81,90,-96,86,94,-76,78,84],12,3,keel))
      facet(L(g,Z,[-358,65,71,-351,67,72,-341,66,72],12,3,keel))
      facet(L(g,Z,[-112,86,94,-105,88,96,-95,88,96],12,3,keel))
      facet(L(g,E,[-114,12,23,-64,-52,72,59,-48,1,87,72,-44,47,71,56,-41,78,23,33,-46,83,0,0,-46],10,4))
      sy(j=>O(g,Z,j*68,-6,-83,10,10,10,8))
      facet(L(g,I,[-75,0,0,-99,4,20,19,-109,57,0,0,-88],4,4))
      C(g,R,0,-374,0,60,67,81,12)
    })
    bg(leg.end,g=>{
      L(g,R,[-106,0,0,-67,-106,58,147,-67,-99,63,151,-67,-74,63,150,-67,-68,61,149,-67],16,4,(p,a)=>{p.x*=1+.14*cs(a*2)-.13*cs(a);p.y+=.009*max(0,-cs(a))**8})
      L(g,D,[-82,57,145,-67,-56,61,146,-67,-35,61,137,-59,-17,56,109,-39,11,52,81,-14,52,56,67,-6,101,60,65,-3,117,53,57,0],16,4)
      facet(L(g,I,[-77,58,65,-146,-56,61,70,-145,-35,55,58,-140,-20,34,37,-132,-14,2,2,-127],12,4))
      fr(4,i=>{const y=-.013+i*.021,z=-.116+i*.021-.003*i*i;sy(j=>link(g,T,[j*.037,y,z+.008],[0,y+.009,z-.009],.005))});B(g,T,s*53,42,12,14,95,48,6)
    })
  })
  const head=G(re,32,648),rhandMount=G(re)
  const axeMesh=bg(rhandMount,g=>{
    const char=tint(m.wood,0x482b20)
    facet(S(g,char,[-33,-247,0,35,-8,-157,0,30,0,40,0,26,0,230,0,30,25,436,0,26,32,708,0,38],10,16))
    fr(13,i=>{const y=-210+i*28;C(g,D,-max(-y-100,0)*.17,y,0,34,32,28,10).rotation.z=-.19})
    facet(C(g,Z,28,446,0,33,43,40,10))
    facet(O(g,I,-35,-239,0,45,44,38,10));H(g,Z,-41,-281,0,27,7,12)
    const bl=G(g,32,648),fire=new MeshStandardMaterial({map:m.map('iron'),color:0xd89a7a,emissive:0xff5411,emissiveIntensity:2.2,normalMap:m.map('basalt-n'),roughness:.3,metalness:.62})
    // A diamond-section pick curves down from the eye. Both ends stay within the swing probes.
    facet(L(G(bl,0,0,0,[0,0,pi2]),E,[34,74,40,0,21, 92,63,32,0,34, 161,38,21,0,48, 215,17,10,0,40, 258,0,0,0,22],4,5))
    P(bl,I,[32,79,105,68,180,87,229,102,226,35,214,-46,162,-165,128,-108,136,-60,103,-31,47,-39],44,7)
    P(bl,fire,[212,94,251,114,254,62,241,49,252,44,240,-14,227,-24,234,-32,213,-87,166,-180,147,-139,178,-82,198,-29,216,42],39,4)
    P(bl,m.heart,[249,106,252,63,239,49,247,43,235,-12,221,-25,228,-34,207,-85,166,-174,188,-113,215,-37,222,-13,237,46],46,1)
    B(bl,I,0,18,0,105,155,99,10)
    facet(C(bl,Z,0,88,0,54,46,17,10))
    sy(s=>{
      const f=G(bl,0,0,s*51)
      H(f,Z,0,18,0,39,5,12)
      P(G(f,0,18,0,U,.46),F,maltese,6,1)
      P(G(bl,-4,0,s*32),I,[-26,-39,30,-39,16,-243,0,-308,-16,-243],11,3)
      fr(4,i=>O(bl,Z,-3,-86-i*55,s*41,8,8,5,8))
      const cheek=G(bl,0,0,s*30)
      P(cheek,K,[57,33,147,54,207,76,162,29,142,3,112,18],4,1)
      P(cheek,E,[55,41,143,59,213,83,154,51],6,1)
      P(cheek,E,[64,27,112,14,144,-3,176,37,144,9,106,24],6,1)
      fr(3,i=>O(cheek,Z,81+i*41,32+i*8,s*4,7,7,5,8))
      S(cheek,F,[121,-3,0,1,159,-29,0,4,151,-49,0,2,174,-69,0,4,162,-111,0,6],6,9)
    })
  })
  const fires=[[.205,-.035,0,.32,.53,19],[.182,.102,.026,.29,.39,52],[.137,-.115,.035,.22,.29,86],[.091,.015,-.036,.21,.32,81]].map(([x,y,z,w,h,sd])=>flame(head,[x,y,z],w,h,clock,sd)),
    edge=G(head,195,30),al=ptLight(edge,z0,0xff6926,2.52,3.4,1.6),axeHalo=halo(edge,z0,0xff5716,1.3,.31),
    hanger=G(b.left.end),lm=G(hanger,0,-264),lhandMount=G(lm),lanternMesh=G(lhandMount),
    glass=tint(m.aqua,U,{transparent:true,opacity:.14,depthWrite:false})
  glass.userData.dynamicMat=true
  bg(lanternMesh,f=>{
    H(f,Z,0,211,0,62,9,12)
    facet(L(f,I,[77,120,93,127,104,110,140,44,158,29,171,26],6,2))
    facet(C(f,Z,0,151,0,40,28,20,6))
    facet(L(f,I,[-209,0,-177,24,-156,72,-132,120,-103,117,-90,102,-90,0],6,2))
    ;[-134,-98,91].forEach(y=>facet(C(f,Z,0,y,0,122,122,10,6)))
    fr(6,i=>{
      const post=G(f,0,0,0,i*tau/6),pane=G(f,0,0,0,(i+.5)*tau/6)
      facet(C(post,I,0,-6,110,11,9,202,6))
      facet(L(post,I,[88,19,105,12,115,16,154,0],5,2,(p,_a,v)=>p.z+=.11+.013*v))
      O(post,A,0,104,122,9,9,9,8)
      O(pane,A,0,-116,105,8,8,6,8)
      // Open lancets leave a clear window around the animated ghost flame.
      P(G(pane,0,0,96),I,[-56,84,56,84,56,-95,47,-95,47,13,33,39,0,67,-33,39,-47,13,-47,-95,-56,-95],9,1)
      sy(s=>{
        link(pane,Z,[0,.068,.102],[s*.034,.04,.102],.004,.004,5)
        link(pane,Z,[s*.034,.04,.102],[s*.05,.012,.102],.004,.006,5)
        link(pane,I,[0,-.093,.096],[s*.049,-.056,.096],.006,.004,5)
      })
    })
  })
  C(lanternMesh,glass,0,-10,0,98,105,187,6)
  const core=G(lm),lanternFlame=flame(core,[0,-.11,0],.155,.26,clock,622,true),
    lampLight=ptLight(lm,z0,0x2c96ff,1.7,3.2,1.55),lampAura=halo(lm,z0,0x208cff,.99,.87)

  const axeState={
    head,edge,fires,light:al,halo:axeHalo,lightScale:1,
    trailTip:WEAPON_FX.axe.trailTip,trailHeel:WEAPON_FX.axe.trailHeel,
    probes:WEAPON_FX.axe.probes,rollSpheres:WEAPON_FX.axe.rollSpheres,
  }
  const lampState={hanger,lamp:lm,light:lampLight,core,aura:lampAura,glass}
  const rollBounds={head:ARMOR_HEAD_SPHERES.sallet}

  // Equipment caches (default gear is built eagerly above; reserve variants build lazily on first equip)
  const rhandCache=new Map<RightHandId,Group>([['axe',axeMesh]])
  const lhandCache=new Map<LeftHandId,Group>([['lantern',lanternMesh]])
  const quickCache=new Map<QuickId,Group>([['flask',flaskMesh]])
  const armorCache=new Map<ArmorId,ArmorBundle>([
    ['sallet',{head:hl,chest:salletChest,pauldronL:salletPauldronL,pauldronR:salletPauldronR,sleeveL:salletSleeveL,sleeveR:salletSleeveR,tails:salletTails}],
  ])

  const equipped={rhand:'axe' as RightHandId,lhand:'lantern' as LeftHandId,armor:'sallet' as ArmorId,insignia:'badge',quick:'flask' as QuickId}
  let prepareGroup:((obj:Object3D)=>void)|null=null
  const optGroup=(g:Object3D)=>{prepareGroup?.(g);return g}

  const swapChild=(mount:Group,prev:Group,next:Group)=>{
    if(prev===next)return
    prev.visible=false
    if(prev.parent===mount)mount.remove(prev)
    next.visible=true
    mount.add(next)
  }

  function equip(loadout:EquipmentLoadout){
    if(loadout.rhand!==undefined){
      const id=normalizeSlot(loadout.rhand,VALID_RHAND,'axe')
      if(id!==equipped.rhand){
        let next=rhandCache.get(id)
        if(!next){
          next=id==='pike_pole'?buildPikePole(m):buildBreachingMaul(m)
          optGroup(next)
          rhandCache.set(id,next)
        }
        swapChild(rhandMount,rhandCache.get(equipped.rhand)!,next)
        equipped.rhand=id
        const fx=WEAPON_FX[id]
        head.position.set(...fx.head)
        edge.position.set(...fx.edge)
        axeState.trailTip=fx.trailTip
        axeState.trailHeel=fx.trailHeel
        axeState.probes=fx.probes
        axeState.rollSpheres=fx.rollSpheres
        axeState.lightScale=fx.lightScale
        al.color.setHex(fx.lightColor)
        if(fx.lightScale===0)al.intensity=0
        for(const f of fires)f.visible=fx.fires
        axeHalo.visible=fx.haloVisible
        axeHalo.scale.set(fx.haloScale,fx.haloScale,1)
        axeHalo.material.color.setHex(fx.haloColor).multiplyScalar(fx.haloIntensity)
      }
    }
    if(loadout.lhand!==undefined){
      const id=normalizeSlot(loadout.lhand,VALID_LHAND,'lantern')
      if(id!==equipped.lhand){
        let next=lhandCache.get(id)
        if(!next){
          next=buildThurible(m)
          optGroup(next)
          lhandCache.set(id,next)
        }
        swapChild(lhandMount,lhandCache.get(equipped.lhand)!,next)
        equipped.lhand=id
        const fx=CATALYST_FX[id]
        lampLight.color.setHex(fx.lightColor)
        lampAura.material.color.setHex(fx.auraColor).multiplyScalar(fx.auraIntensity)
        lanternFlame.position.set(...fx.flamePos)
        lanternFlame.scale.set(...fx.flameScale)
        ;(lanternFlame.material.uniforms.S.value as number[])[3]=fx.flameBlue
      }
    }
    if(loadout.armor!==undefined){
      const id=normalizeSlot(loadout.armor,VALID_ARMOR,'sallet')
      if(id!==equipped.armor){
        let next=armorCache.get(id)
        if(!next){
          next=id==='coat_choir'?buildSluiceArmor(m,tailsSkeleton,tailsBindMatrix,armTargets):buildBelfryArmor(m,tailsSkeleton,tailsBindMatrix,armTargets)
          optGroup(next.head);optGroup(next.chest);optGroup(next.pauldronL);optGroup(next.pauldronR);optGroup(next.sleeveL);optGroup(next.sleeveR);optGroup(next.tails)
          armorCache.set(id,next)
        }
        const prev=armorCache.get(equipped.armor)!
        swapChild(headMount,prev.head,next.head)
        swapChild(chestMount,prev.chest,next.chest)
        swapChild(pauldronL,prev.pauldronL,next.pauldronL)
        swapChild(pauldronR,prev.pauldronR,next.pauldronR)
        swapChild(sleeveL,prev.sleeveL,next.sleeveL)
        swapChild(sleeveR,prev.sleeveR,next.sleeveR)
        swapChild(tl,prev.tails,next.tails)
        fg.hose.visible=id==='sallet'
        const mantleTheme=MANTLE_THEMES[id]
        fg.setTheme(mantleTheme?mantleTheme.cloth:null,mantleTheme?.border)
        rollBounds.head=ARMOR_HEAD_SPHERES[id]
        equipped.armor=id
      }
    }
    if(loadout.quick!==undefined){
      const id=normalizeSlot(loadout.quick,VALID_QUICK,'flask')
      if(id!==equipped.quick){
        let next=quickCache.get(id)
        if(!next){
          next=buildHipVial(m)
          optGroup(next)
          quickCache.set(id,next)
        }
        swapChild(quickMount,quickCache.get(equipped.quick)!,next)
        equipped.quick=id
      }
    }
    if(loadout.insignia!==undefined){
      equipped.insignia=loadout.insignia||'badge'
    }
  }

  // Exclude swappable default gear groups from mergeRig so each consolidates in-place and swaps cleanly at runtime.
  b.root.userData.rigMeta={
    exclude:[axeMesh,lanternMesh,hl,salletChest,salletPauldronL,salletPauldronR,salletSleeveL,salletSleeveR,salletTails,flaskMesh,fg.hose],
  }
  return {
    ...b,
    tails:tl,
    shiftWeight,
    mantle:fg.update,
    axe:axeState,
    lamp:lampState,
    rollBounds,
    mounts:{rhand:rhandMount,lhand:lhandMount,head:headMount,chest:chestMount,pauldronL,pauldronR,sleeveL,sleeveR,quick:quickMount,tails:tl},
    get equipped(){return {...equipped}},
    equip,
    setOptimizer(fn:(obj:Object3D)=>void){prepareGroup=fn},
  }
}

export type Investigator=ReturnType<typeof investigator>
