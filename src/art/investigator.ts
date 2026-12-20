import {DoubleSide,Mesh,MeshStandardMaterial,Vector3,type Object3D} from 'three'
import {flame,halo} from '../view/flame.ts'
import {abs,B,bg,C,cs,fieldGear,fr,G,garment,grid,H,k,L,link,lp,max,mesh,O,P,PI,pi2,rp,S,sn,sweep,sy,tau,tint,U,type M,type Materials,type N,type V,type XYZ} from './gear.ts'
import {batch,ptLight,type Clock} from './model.ts'
import {clothLimb,rig} from './rig.ts'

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
  bg(b.chest,g=>{
    const pt=(mt:M,c:N,r:N,fn:(u:N,v:N)=>[N,N],l=0,cl=false)=>mesh(g,grid(c,r,(u,v,p)=>coat(p,...fn(u,v),l),cl),mt),q=new Vector3()
    pt(J,96,52,(u,v)=>[tau*(u-.5),v],0,true);sy(s=>fr(5,i=>pt(W,16,3,(u,v)=>[s*(.19+(.89-i*.081)*u),.662-.066*i+.108*u*u+.04*v*(1-u**5)],.004)))
    pt(Y,72,4,(u,v)=>[PI+(u-.5)*3.6,lp(.434,.506,v)],.003);pt(W,72,4,(u,v)=>[PI+(u-.5)*3.6,lp(.454,.486,v)],.006);pt(T,6,42,(u,v)=>[PI+(u-.5)*.22,.08+.81*v],.009)
    L(g,J,[488,142,135,572,129,127,612,118,124,655,129,135,662,116,119,654,110,117],48,3,(p,a)=>p.y+=.047*cs(a)+.005*sn(5*a))
    sy(s=>{
      const at=(u:N,v:N):[N,N]=>[PI-s*(.63+.18*v)+.294*(u-.5),.093+.796*v];pt(D,8,39,at,.012);coat(q,...at(.5,.472),.012)
      const bk=G(g,q.x*k,q.y*k,q.z*k,-s*.47);B(bk,I,0,0,-8,58,59,23,5);B(bk,D,0,0,-19,41,44,10,4);B(bk,Z,0,0,-25,52,9,9,3)
      fr(3,i=>{coat(q,...at(.5,.583+i*.073),.012);O(g,Z,q.x*k,q.y*k,q.z*k-5,6,6,5,8)})
    })
    fr(4,i=>{coat(q,PI,.235+i*.159,.013);B(g,E,0,q.y*k,q.z*k,72,13,12,3);O(g,A,0,q.y*k,q.z*k-9,9,9,6)})
  })
  bg(ws,g=>{
    L(g,D,[-20,180,133,-14,199,148,56,197,147,65,179,132],48);[-12,51].map(y=>L(g,T,[y,200,149,y+5,200,149],48))
    B(g,E,0,23,-150,90,64,25,5);B(g,Z,0,23,-164,67,47,13,4)
    fr(14,i=>{const a=(i+.5)*tau/14,p=G(g,199*sn(a),21,147*cs(a),a);B(p,R,0,0,0,24,87,14,4);O(p,Z,0,22,8,5,5,4,8);if(i%3===0)H(p,E,0,-57,12,19,4)})
    ;[.84,1.53,-1.15,-1.79].map(a=>{const s=G(g,203*sn(a),0,152*cs(a),a);B(s,D,0,-27,14,96,134,58,16);B(s,T,0,14,23,103,61,62,11);B(s,D,0,-12,55,26,78,14,4);O(s,Z,0,-35,64,9,9,7,9)})
    const tk=G(g,-116,-29,144,[0,0,-.12]);C(tk,Z,0,0,0,40,40,155);sy(s=>{O(tk,E,0,s*77,0,40,31,40);C(tk,R,0,s*49,0,44,44,24)});C(tk,I,0,115,0,14,17,32)
    S(g,K,[-102,93,144,9,-143,112,119,11,-190,53,81,11,-194,34,54,10],8,32,1,(_,v)=>1+.096*sn(v*87));O(g,V,0,-43,0,184,145,136)
  })
  const tl=G(ws)
  sy(s=>{([[0,1,J],[.814,.892,Y],[.837,.872,W],[.97,1.006,T]] as const).map(([f,to,mt])=>{
    mt.side=DoubleSide;mesh(tl,grid(80,f===0?16:3,(u,v,p)=>{
      const t=lp(to,f,v),a=s*(.046*t+u*(PI-.21*t)),z=cs(a),o=f===0?0:mt===W?.004:.002,
        r=.016*sn(a*9+t*1.3)+.006*sn(a*17-t)+.005*cs(a*23),d=.268+z*.034-.052*abs(z)**30-(.009*sn(a*9)+t**16*(.013*sn(a*33)+.006*sn(a*42)))
      p.set(sn(a)*(.186+r*t+.057*t+o),.026-t*d,(.127+.067*t+r*t+o)*z+.026*t*t)
    }),mt)
  })})
  batch(tl);const bind=garment(tl,...lg.map(l=>l.upper));[...tl.children].map(p=>{if(p instanceof Mesh){tl.remove(p);bind(p.geometry,p.material,q=>[q.x<0?1:2,rp(.018,.178,-q.y)*(.42+.49*(1-rp(0,.18,q.z)))])}})
  const mantle=fieldGear(b.chest,b.head,m)
  const hl=bg(b.head,g=>{
    O(g,V,0,128,14,118,166,137,28);L(g,T,[-126,124,136,51,-40,117,123,45,23,108,119,36,73,109,126,41,184,124,142,27],40,4,(p,a,v)=>{p.z+=(sn(a*11)*.01+sn(a*5+v*3)*.01)*(1-v);p.y+=sn(a*4)*.017*(1-v)})
    const ht=G(g,0,221,5,[.049,0,0]),pf=(p:V,a:N,v:N,o=0)=>{const t=v*1.57;p.set(sn(a)*cs(t)*(.151+o),sn(t)*(.166+o),cs(a)*cs(t)*(.177+o))},
      br=(a:N,r:N):XYZ=>{const z=cs(a),x=sn(a);return [x*(.137+.064*r),.008*cs(a*2)-r*z*.024+r*r*.018*x*x,z*(.16+.093*r)+.032*r]},
      rm=(mt:M,r:N,dy:N,rd:N,n:N,rw:N)=>sweep(ht,mt,Array.from({length:49},(_,i)=>{const [x,y,z]=br(tau*i/48,r);return [x,y+dy,z,rd]}),n,rw)
    mesh(ht,grid(64,24,(u,v,p)=>pf(p,u*tau,v),true),m.helm)
    fr(8,i=>{const a=(i+.5)*PI/4;mesh(ht,grid(10,18,(u,v,p)=>pf(p,a+.105*(u-.5),v,.01*sn(u*PI)**.6)),K);if(i%2===0||i===5)mesh(ht,grid(12,10,(u,v,p)=>pf(p,a-PI/8+(u-.5)*(.55-v*.17),.13+v*.27,.001)),Y)})
    mesh(ht,grid(72,8,(u,v,p)=>p.set(...br(u*tau,v)),true),J);rm(K,1,0,.009,9,84);rm(Z,.94,.003,.0017,6,64);L(ht,R,[-8,154,177,28,156,180,34,153,177],48)
    fr(12,i=>{const a=tau*i/12;O(ht,Z,156*sn(a),19,180*cs(a),6,6,6,9)});C(ht,Z,0,167,0,30,19,9)
    const sh=G(ht,0,45,-180,[.32,0,0],.89),pts=[-101,-22,-79,88,-43,118,0,160,43,118,79,88,101,-22]
    P(sh,Z,pts,14,4);const bd=P(sh,D,pts,12,3);bd.scale.set(.92,.94,1);bd.position.z=-.007;[[35,77,-33,77,-33,67,4,2,21,2,-16,64,24,64,26,56,35,56],[0,137,6,115,22,109,6,103,0,86,-6,103,-22,109,-6,115]].map(p=>P(sh,A,p,5,1.5).position.z=-.018)
    sy(s=>fr(3,i=>O(sh,A,s*(76-i*7),1+i*30,-16,5,5,4)));B(ht,Z,0,-15,279,34,14,32,4);H(ht,Z,0,-40,286,18,4);O(g,R,0,115,-79,116,139,99,28)
    const ln=tint(m.glass,0x635343)
    sy(s=>{
      const e=G(g,s*57,146,-159,[0,-s*.42,s*.13],[1.07,.84,1]),fl=G(g,s*102,50,-106,-s*1.19)
      C(e,I,0,0,15,56,51,48,24,pi2);H(e,Z,0,0,-15,44,6);H(e,K,0,0,-14,35,5);O(e,ln,0,0,-17,36,36,9,20);O(e,E,11,12,-26,8,5,2,10)
      C(fl,K,0,0,15,50,46,56,20,pi2);fr(5,i=>H(fl,E,0,0,-14,10+i*9,2.7,18));B(g,D,126*s,136,-24,23,202,49,8,.34);B(g,Z,134*s,127,-26,17,44,60,5)
    })
    const mh=G(g,0,50,-175,[-.31,0,0]);C(mh,I,0,0,0,56,67,82,24,pi2);fr(5,i=>H(mh,K,0,0,-i*10,65-i*2,5));for(let i=-3;i<=3;i++)B(mh,K,0,i*13,-43,92-i*i*4,7,6,1)
  },0,.041,0,U,.79)
  sy(s=>halo(hl,[s*.075,.144,-.193],0xffcf89,.065,.11))
  sy(s=>{
    const arm=s<0?b.left:b.right,leg=lg[s<0?0:1],tilt=(p:V,a:N)=>p.y+=.019*s*sn(a)
    bg(arm.upper,g=>{
      const cap=G(g,s*6);L(cap,I,[-117,76,85,-109,84,91,-52,90,99,4,88,94,41,75,80,69,51,56,80,3,3],32,3,tilt);L(cap,Z,[-114,84,91,-102,86,94],32,3,tilt)
      const pt=G(cap,s*91,-6,0,s*pi2);H(pt,Z,0,0,0,38,3);fr(5,i=>C(G(pt,0,0,0,[0,0,i*PI*.4]),A,0,13,4,12,2,35,4))
    })
    clothLimb(arm,J,false,s,.73,m)
    bg(arm.lower,g=>{L(g,D,[-319,43,45,-289,53,53,-257,56,57],24);C(g,R,0,-278,0,55,58,18,22);B(g,Z,s*55,-278,0,11,24,31,3);O(g,R,0,-320,0,47,61,46)})
    bg(arm.end,g=>{
      const gr=G(g,0,0,0,s<0?[0,0,pi2]:U);O(gr,D,s*19,0,12,44,60,46)
      fr(4,i=>{const y=(i-1.5)*24,r=i?14:12;S(gr,R,[45,y,18,r*1.2,45,y,-25,r*1.1,17,y,-45,r,-23-i*3,y,-35,r,-37,y+2,-12,r*.48],8,12,s);O(gr,T,s*47,y,-14,16,r,19,9)})
      S(gr,D,[16,18,33,25,-34,41,34,23,-52,36,3,18,-38,18,-39,14,-30,17,-44,4],9,U,s)
    })
    bg(leg.upper,g=>{const p=G(g,s*81,-246,4,[0,0,-s*.084]);B(p,T,0,0,0,39,146,117,19);B(p,V,s*16,43,0,27,52,122,11);sy(j=>O(p,Z,s*29,31,j*34,4,6,6,8))})
    clothLimb(leg,V,true,s,.77,m)
    bg(leg.lower,g=>{L(g,R,[-109,32,36,-46,-88,55,56,-46,-19,74,63,-43,31,72,56,-46,63,52,41,-46,80,20,26,-42],24,4);[-66,-22,22].map(y=>{const d=y<-40?-104:-111;S(g,T,[-56,y,d+33,5,0,y+4,d,8,56,y,d+33,5])});C(g,R,0,-374,0,60,67,81,24)})
    bg(leg.end,g=>{
      L(g,R,[-106,0,0,-67,-106,58,147,-67,-99,63,151,-67,-74,63,150,-67,-68,61,149,-67],40,4,(p,a)=>{p.x*=1+.14*cs(a*2)-.13*cs(a);p.y+=.009*max(0,-cs(a))**8})
      L(g,D,[-82,57,145,-67,-56,61,146,-67,-35,61,137,-59,-17,56,109,-39,11,52,81,-14,52,56,67,-6,101,60,65,-3,117,53,57,0],36,4)
      L(g,K,[-77,58,65,-146,-56,61,70,-145,-35,55,58,-140,-20,34,37,-132,-14,2,2,-127],30,4)
      fr(4,i=>{const y=-.013+i*.021,z=-.116+i*.021-.003*i*i;sy(j=>link(g,T,[j*.037,y,z+.008],[0,y+.009,z-.009],.005))});B(g,T,s*53,42,12,14,95,48,6)
    })
  })
  const head=G(re,32,648)
  bg(re,g=>{
    S(g,m.wood,[-33,-247,0,35,-8,-157,0,30,0,40,0,26,0,230,0,30,25,436,0,26,32,708,0,38],14,32);C(g,I,32,560,0,31,49,260,12)
    fr(13,i=>{const y=-210+i*28;C(g,D,-max(-y-100,0)*.17,y,0,34,32,28,12).rotation.z=-.19})
    C(g,Z,28,446,0,33,43,40,12);O(g,I,-35,-239,0,45,44,38);H(g,Z,-41,-281,0,27,7)
    const bl=G(g,32,648),fire=new MeshStandardMaterial({map:m.map('iron'),color:0xd89a7a,emissive:0xff5411,emissiveIntensity:2.2,normalMap:m.map('basalt-n'),roughness:.3,metalness:.62})
    P(bl,E,[-255,19,-197,64,-104,92,54,76,165,90,251,124,244,34,224,-66,165,-169,116,-103,32,-55,-70,-47,-91,-18,-171,12],48,8)
    P(bl,fire,[256,123,258,40,245,-20,215,-100,168,-180,147,-135,183,-75,208,35,222,104],49,5);B(bl,I,0,18,0,105,155,99,10)
    sy(s=>{const f=G(bl,0,0,s*51),z=s*33;H(f,Z,0,18,0,41,6);B(f,F,0,11,0,7,72,2);B(f,F,0,26,0,45,7,2);fr(4,i=>O(bl,Z,78+i*40,48,s*31,11,11,6,8));S(bl,F,[114,46,z,1,125,10,z,4,152,-14,z,5,142,-34,z,3,169,-103,z,7])})
  })
  const fires=[[.205,-.035,0,.32,.53,19],[.182,.102,.026,.29,.39,52],[.137,-.115,.035,.33,.38,86],[.091,.015,-.036,.21,.32,81]].map(([x,y,z,w,h,sd])=>flame(head,[x,y,z],w,h,clock,sd)),
    edge=G(head,195,30),al=ptLight(edge,z0,0xff6926,2.52,3.4,1.6),hanger=G(b.left.end),lm=G(hanger,0,-264),glass=tint(m.aqua,U,{transparent:true,opacity:.14,depthWrite:false})
  halo(edge,z0,0xff5716,1.3,.31)
  bg(lm,f=>{
    H(f,Z,0,211,0,62,9);C(f,Z,0,151,0,38,28,50);L(f,I,[77,126,95,131,106,98,140,44,155,22],6,2);[-132,-103,96].map(y=>C(f,Z,0,y,0,120,121,14,6))
    C(f,I,0,-119,0,126,115,27,6);C(f,I,0,-150,0,20,115,43,6);C(f,Z,0,-183,0,0,30,56,6)
    fr(6,i=>{const u=G(f,0,0,0,i*tau/6);C(u,I,0,-16,104,12,10,251,8);O(u,Z,0,92,126,14,14,14,9);sy(s=>[[.02,.046,.081],[-.062,.06,-.11]].map(([y1,x2,y2])=>link(u,Z,[0,y1,.105],[s*x2,y2,.084],.004,.008,6)))})
  })
  C(lm,glass,0,-10,0,98,105,187,6);const core=G(lm);flame(core,[0,-.11,0],.155,.26,clock,622,true)
  return {...b,tails:tl,shiftWeight,mantle,axe:{head,edge,fires,light:al},lamp:{hanger,lamp:lm,light:ptLight(lm,z0,0x2c96ff,1.7,3.2,1.55),core,aura:halo(lm,z0,0x208cff,.99,.87),glass}}
}

export type Investigator=ReturnType<typeof investigator>
