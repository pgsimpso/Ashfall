import{clamp as C,distance as ds,type Point as P}from'./math.ts'
type N=number;type S=string;type B=boolean
const M=Math,A=M.abs,Q=M.PI,K=Object.keys,U=void 0,E=<T extends S>(x:N,z:N,y:N,yaw:N,kind:T,name:S)=>({x,z,y,yaw,kind,name}),
R=(h:P&{yaw:N},[leave,...r]:N[])=>{let o=[{...h,leave}];for(let i=0;i<r.length;)o.push({x:r[i++],z:r[i++],yaw:r[i++],leave:r[i++]});return o},
I=(p:P,r:N[])=>p.x>=r[0]&&p.x<=r[1]&&p.z>=r[2]&&p.z<=r[3],fb=[40,49,-27,-4],cl=[-24,-15.8,-40,-1.54],
W=(b:N[],pace:N,h:P&{yaw:N},a:N[])=>({floor:(p:P)=>I(p,b),pace,stops:R(h,a)}),
V=(x:N,z:N,y:N,name:S,reward:S,text:S)=>({x,z,y,name,reward,text})
export const areas={
street:'Engine 7 · Floodline',steps:'St. Jude Steps',quay:'The Spillway',descent:'Flood Control',
intake:'The Intake',bridge:'Chainwalk',foundry:'The Forebay',cistern:'Cistern of Mercy',
lift:'Service Lift',gallery:'West Cloister',porch:'The Narthex',nave:'St. Jude Parish'}
export type Area=keyof typeof areas;type G={doors:B;sluice:B;lift:N;veil:B};export type GateState=G
const en={
road:E(20,18.5,-3,-Q/2,'hound','Glassback Hound'),east:E(44,-16.5,-9,Q,'watch','Sluice Watchman'),
west:E(-19.8,-18,0,0,'choir','Choir Watchman'),fiend:E(25,-44.4,-9,Q,'fiend','Ash Fiend'),
bell:E(0,-23,0,Q,'bell','The Bell Keeper')}
export type EnemyId=keyof typeof en
export const engine={x:-5.15,y:-3,z:27.6},bowl={x:25,y:-9,z:-42},hoist={x:0,z:-42},
entryPier={x:3.38,z:.29,clearance:1.04},veilPier={x:3.65,z:-8.19,clearance:1.14},
lanterns=[
{x:-2.46,z:32,y:-3,name:'Engine 7',spawn:[0,35,0]},
{x:21,z:-9.5,y:-9,name:'The Intake',spawn:[23.6,-8.1,0]},
{x:4.2,z:-4.6,y:0,name:'The Narthex',spawn:[2.6,-4.4,0]}]as const,
evidence=[
V(-2.43,24.7,-3,'Split coupling','+1 healing flask','Someone cut Engine 7’s line from the inside. The hose runs east, down the spillway stairs.'),
V(46.7,-21.5,-9,'Votive glass','+20% axe damage','A saint’s red halo, still hot under the water. The forebay crew tried to seal the fire below the nave.'),
V(-22,-32.6,0,'Bell wire','+35% lantern damage','Copper from a bell pull. Each toll carried fire down the wire to the pumps. The bell keeper started the blaze.')]as const,
enemyIds=K(en)as EnemyId[],roadPack=[en.road,{x:22.7,y:-3,z:21.8,yaw:2.55},{x:23.4,y:-3,z:15.65,yaw:-.74}],
patrolPeriod=20,houndRounds=[
[.65,17.9,18.28,-1.29,4.9,22.5,18.56,1.5,14.35],
[1.85,24.35,21.6,2.18,5.4,19.2,21.9,-1.83,12.8],
[4,19.6,15.52,-1.87,9.6,24.66,15.37,.16,16.9]].map((a,i)=>R(roadPack[i],a)),
watchPeriod=26,watchRounds={
watch:W(fb,1.28,en.east,[.75,44.1,-12.4,-2.68,6.35,45.7,-13.35,1.53,13.65,44,-19.5,-1.04,21.25]),
choir:W(cl,1.36,en.west,[.95,-20.4,-22.65,.12,6.95,-21.2,-20.1,-1.7,14.45,-19.85,-14.4,2.65,21.15])}
const ak=K(areas)as Area[],Z=[
[-4.36,4.36,.58,14,1],[11,30,13,24,2],[22.63,27.37,-3,13,3],[19,31,-14,-3.35,4],[22.63,27.37,-3.35,-3,4],
[23.13,26.87,-34,-14,5],[31,40,-9.67,-6.33,6],[...fb,6],[26.87,40,-25.67,-22.33,6],
[2.3,16,-43.77,-40.23,7,1],[-2.3,2.3,-44.05,-39.95,8],[-24,-2.3,-44,-40,9],[...cl,9],
[-15.8,-6.3,-6.16,-2.84,10],[-9.45,9.45,-7.53,-.58,10],[-1.88,1.88,-.59,.59,10,2],
[-2.56,2.56,-9.05,-7.52,11,3],[-9.45,9.45,-32.9,-9,11]],
D=(p:P)=>p.z>=0&&p.z<2.9&&A(A(p.x)-2.42)<.54,
ar=(p:P,g:G)=>{
if(I(p,[-10,11,14,40]))return I(p,[-5.15-1.82,-3.33,23.05,32.15])?U:'street'
for(let r of Z)if([1,g.sluice,g.doors,g.veil][r[5]|0]&&I(p,r))return ak[r[4]]
return ds(p,bowl)<=9.74?'cistern':U},
el=(a:Area,z:N,g:G)=>{let i=ak.indexOf(a);return i==1?-3*C((z-4)/10):i==3?-9+6*C((z+3)/16):i==8?g.lift:i<0?0:i<3?-3:i<8?-9:0},
wk=(p:P,g:G,h?:N)=>{let a=ar(p,g),y=a?el(a,p.z,g):NaN
return!!a&&!(h!==U&&A(h-y)>(a=='lift'?0:.09))&&!(g.doors&&D(p))&&!(y===0&&[entryPier,veilPier].some(r=>M.hypot(A(p.x)-r.x,p.z-r.z)<r.clearance))&&!lanterns.some(l=>y===l.y&&ds(p,l)<.71)}
export{en as enemies,ar as areaAt,el as elevation,wk as walkable}
export const floorAt=(p:P,g:G)=>{let a=ar(p,g);return a?el(a,p.z,g):U},
clearDoor=(p:P,g:G)=>{if(!D(p))return;let s=M.sign(p.x),x=s*2.97;p.x=A(p.x)>2.42&&wk({x,z:p.z},g)?x:s*1.87},
constrain=(p:P,b:P,g:G)=>{let a=ar(b,g),z=p.z,h;if(!a)throw Error('No floor beneath actor')
h=el(a,b.z,g);if(g.lift<0&&b.x<0&&a=='lift')p.x=M.max(p.x,-1.76)
p.z=b.z;if(!wk(p,g,h))p.x=b.x;p.z=z;if(!wk(p,g,h))p.z=b.z},
bellBoundary=(p:P)=>{p.x=C(p.x,-9.38,9.38);p.z=C(p.z,-32.6,-9.34)}
