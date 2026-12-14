import {clamp,mix,byKey,keyOf,def,origin,bodyX} from './encounters.mjs';
const tau=2*Math.PI;
const floorY=b=>keyOf(b)==='air'?522:600;
const point=(x,y)=>({x,y});
const box=(x,y,w,h)=>({x:x-w/2,y:y-h/2,w,h});
const intersects=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
export const phaseAt=ratio=>ratio>.6?1:ratio>.3?2:3;
export function resetAttack(b) {
 b.attack=null;b.age=0;b.state=b.hp<=0?'dead':'idle';b.y=floorY(b);b.prevY=b.y;
 b.traces=[];b.bursts=[];b.guard=0;b.follow=null;b.dodge=0;b.airborne=!!b.flying;
}
export function changePhase(b) {
 resetAttack(b);b.surge=b.hp>0?.84:0;b.sinceSpecial=20;b.chainClock=9;b.pattern=0;b.lastMove=-1;b.breath=.22;
}
export function bossDamage(b,amount){
 if(!b.boss||!b.attack)return amount;
 if(b.guard>0 && b.state==='active'){
  if(keyOf(b)==='wastelander') b.attack.counter=true;
  return amount*(1-b.guard);
 }
 return b.state==='recover' && (b.attack.index>=3||b.attack.dash) ? amount*1.18 : amount;
}
// Compile one locked cast. The preview and the game sample these same paths for
// warning, movement and collision. No extra board surfaces or persistent hazards.
export function beginCast(b,index,h){
 const kit=def(b),m=kit.moves[index],k=kit.key,F=b.face,B=b.x;
 const X=clamp(h.x,265,1750),Y=clamp(h.y-44,80,560),[ox,oy]=origin(b,m);
 const a=b.attack={index,kind:m.name,pose:m.pose,name:m.name,warning:m.tell,duration:.38,recovery:index===4?1.17:index===3?.73:.48,
  x:B,y:b.y,targetX:X,targetY:Y,queue:[],shape:'score',zones:[]};
 b.state='windup';b.age=0;b.lastMove=index;b.pattern++;
 if(index===4)b.sinceSpecial=0;
 const add=(type,fx,x,y,w,h,at,life,power,more={})=>{
  const p={type,fx,x,y,w,h,at,life,power,age:-at,ox:x,oy:y,hit:[],...more};
  a.queue.push(p);a.duration=Math.max(a.duration,at+.25);return p;
 };
 const zone=(fx,x,w,height,at=0,life=.24,power=.92,bottom=600,more={})=>
  add('zone',fx,clamp(x,224+w/2,1815-w/2),bottom-height/2,w,height,at,life,power,more);
 const melee=(fx,reach,height=117,at=0,pow=1,side=F,bottom=600)=>
  zone(fx,B+side*(reach/2-6),reach+12,height,at,.24,pow,bottom,{side});
 const shot=(fx,speed,at=0,opts={})=>{
  let {x=ox,y=oy,tx=X,ty=Y,g=0,angle=0,r=12,power=.9,life=3.4,...rest}=opts;
  const theta=Math.atan2(ty-y,tx-x)+angle;
  let vx=speed*Math.cos(theta),vy=speed*Math.sin(theta);
  if(g){
   const flight=clamp(Math.abs(tx-x)/speed,.51,1.46);
   vx=(tx-x)/flight;vy=(ty-y)/flight-g*flight/2;
  }
  return add('shot',fx,x,y,r*2,r*2,at,life,power,{vx,vy,g,...rest});
 };
 const wave=(fx,dir,speed,at=0,x=B+dir*57,y=577,r=17,power=.83)=>
  shot(fx,speed,at,{x,y,tx:x+dir*100,ty:y,r,power});
 const ring=(fx,r,height,at=0,pow=.9)=>zone(fx,B,2*r,height,at,.31,pow);
 const dash=(kind,to,time,rise=0,at=0,power=1)=>{
  const end=bodyX(to),start=a.path?.at(-1)?.to??B;
  (a.path??=[]).push({kind,start,to:end,time,rise,at});a.duration=Math.max(a.duration,at+time+.09);
  if(kind==='rush'||kind==='spin'||kind==='dive'){
   a.dash=true;
   add('body',kind,start,b.y-56,b.w*.86,106,at,time,power,{start,end,rise});
  }
  return end;
 };
 const guard=(value,seconds)=>{a.protect=value;a.duration=Math.max(a.duration,seconds)};
 const pillar=(fx,x,at=0,w=91,p=1.08)=>zone(fx,x,w,547,at,.24,p);
 const orbit=(r,life,turns)=>{for(const dir of [-1,1])add('orbit','sun',B,b.y-98,41,41,0,life,.85,{r,dir,turns});a.duration=life+.1};
 const both=fn=>{for(const s of [-1,1])fn(s)};
 const cast={
 '1':[
  ()=>melee('rake',186),()=>shot('can',435,0,{g:660,r:15,bounces:1}),
  ()=>ring('muck',181,62),()=>{wave('lid',F,474);wave('lid',F,322,.39)},
  ()=>{for(let i=0;i<3;i++)zone('junk',X+(i-1)*176*F,120,106,i*.33,.35,.88);wave('lid',F,430,.94)}
 ],
 '2':[
  ()=>melee('branch',214,126),()=>shot('burr',493,0,{g:346,r:14}),
  ()=>wave('briar',F,403,0,B+F*111,574,20),
  ()=>{zone('root',X,112,129);zone('root',X,105,152,.64)},
  ()=>{both(s=>{zone('root',X+s*305,89,199);zone('root',X+s*176,105,142,.43)});zone('root',X,164,188,.98,.38,1.18)}
 ],
 '3':[
  ()=>{dash('step',B+F*52,.22);melee('crusher',218,128,.12)},
  ()=>shot('slug',482,0,{g:454,r:14,spill:'acid',ty:589}),
  ()=>{for(let i=0;i<4;i++)zone('rock',B+F*(100+105*i),109,75,.15*i,.28,.81)},
  ()=>{guard(.36,.69);dash('rush',B+F*Math.min(553,Math.abs(X-B)+66),.66)},
  ()=>{both(s=>zone('vent',X+s*207,108,240,0,.40,.81));zone('vent',X,181,330,1.01,.41,1.25)}
 ],
 '4':[
  ()=>melee('pincer',218,113),()=>shot('sting',612,0,{r:10,curve:38}),
  ()=>{melee('pincer',219,111);melee('pincer',196,79,.36,.83,-F)},
  ()=>{let x=dash('dig',X-F*80,.62);zone('crystal',x,195,145,.57,.3,1)},
  ()=>{for(let i=0;i<5;i++)zone('crystal',X+F*[0,-123,120,-231,235][i],84,113,.18*i,.23,.69);
    zone('pincer',X,165,199,1.08,.34,1.21)}
 ],
 '5':[
  ()=>melee('lash',258,124),()=>both(s=>shot('fang',535,0,{angle:.059*s})),
  ()=>melee('breath',309,131,0,.98),
  ()=>{dash('jump',B-F*207,.54,98);zone('venom',B,195,44,.14,2.35,.66)},
  ()=>{for(let i=0;i<3;i++)shot('pod',487,.24*i,{g:768,r:15,power:.72,spill:'venom',tx:clamp(X+(i-1)*202,305,1711),ty:593})}
 ],
 '6':[
  ()=>melee('umbra',160,155),()=>shot('star',424,0,{sine:39,r:15,frequency:Math.PI*2*424/Math.max(180,Math.hypot(X-ox,Y-oy))}),
  ()=>both(s=>wave('pulse',s,409,0,B+s*41,567,23)),
  ()=>{dash('blink',X+F*153,.38);zone('shatter',B,229,215,.28,.36)},
  ()=>{zone('well',X,205,146,0,1.23,0,600,{pull:268});zone('implode',X,211,202,1.23,.28,1.27)}
 ],
 '7':[
  ()=>melee('piston',230,135),()=>{for(let i=0;i<3;i++)shot('rocket',415+.4*i*95,.23*i,{angle:[0,-.12,.058][i]*F,power:.71,accel:235})},
  ()=>both(s=>{for(let j=0;j<3;j++)zone('lava',B+s*(104+j*111),101,83,.18*j,.45,.69)}),
  ()=>{guard(.51,1.07);both(s=>zone('steam',B+s*130,145,182,.12,.69,.79))},
  ()=>{let edge=F<0?225:1810;zone('beam',(ox+edge)/2,Math.abs(ox-edge),44,0,.43,1.13,oy+22,{side:F});
    both(s=>zone('lava',X+s*104,135,176,.8,.92,.84))}
 ],
 '8':[
  ()=>melee('crescent',210,167),()=>shot('moon',557,0,{r:17,turn:clamp(Math.abs(X-ox)/557+.26,.43,1.94),power:.85}),
  ()=>{both(s=>shot('sword',610,s>0?.38:0,{x:clamp(X+s*202,243,1784),y:80,tx:X-s*2,ty:539,r:12,portal:true}))},
  ()=>{dash('blink',X+F*133,.45);zone('rift',(B+X)/2,Math.max(122,Math.abs(B-X)),83,.38,.2,.84)},
  ()=>{both(s=>{pillar('solar',X+s*308,0,83,.85);pillar('solar',X+s*149,.59,86,.95)});
    wave('moon',F,621,1.05,B+F*69,555,29,1.14)}
 ],
 lightning:[
  ()=>melee('arc',186,135),()=>shot('bolt',371,0,{accel:632,r:10}),
  ()=>pillar('lightning',X,0,86,1.04),
  ()=>{wave('spark',F,478,0,B+F*57,577,19);zone('charge',X,136,51,.45,.68,.68)},
  ()=>[0,185,-185,0].forEach((d,i)=>pillar('lightning',X+d*F,.37*i,94+i*9,i===3?1.19:.88))
 ],
 air:[
  ()=>dash('dive',X+F*70,.69,b.y-600),()=>shot('gust',418,0,{sine:28,r:22}),
  ()=>zone('smog',X,328,157,0,2.23,.73,489),
  ()=>{shot('coal',455,0,{g:578,ty:594,r:14,spill:'smog'});dash('jump',B-F*128,.85,93)},
  ()=>zone('cyclone',X-F*164,118,278,0,2.51,.93,600,{move:328*F,pull:111})
 ],
 styrodog:[
  ()=>melee('claw',178,98),()=>shot('gear',597,0,{g:725,bounces:2,r:16}),
  ()=>dash('rush',B+F*314,.39,28),()=>{let dest=dash('jump',X,.76,227);zone('crash',dest,208,89,.72,.27,1.05)},
  ()=>{let l=dash('rush',X+F*202,.66,22);dash('rush',l-F*531,.61,14,1.09,.92)}
 ],
 sonic:[
  ()=>melee('tusk',211,187),()=>shot('hoop',429,0,{r:14,grow:22}),
  ()=>wave('bass',F,369,0,B+F*90,558,34),
  ()=>{dash('rush',X-F*57,.74);guard(.31,.72)},
  ()=>{both(s=>wave('bass',-s,395,0,clamp(X+s*351,238,1781),559,28,.87));wave('hoop',F,528,1.36,B+F*106,451,27,1.1)}
 ],
 styro:[
  ()=>melee('seal',162,153),()=>shot('foam',420,0,{g:898,bounces:3,r:16}),
  ()=>zone('press',X,111,114,0,.33),
  ()=>{guard(.55,1.09);both(s=>zone('press',X+s*137,91,82,.35,.34,.72))},
  ()=>{for(let i=0;i<3;i++)shot('foam',439+i*36,i*.28,{g:594+i*146,bounces:2,r:15,power:.67});
   both(s=>zone('press',X+s*175,117,154,s>0?.99:.23,.39,1))}
 ],
 wastelander:[
  ()=>melee('cross',184,138),()=>{shot('dart',667);shot('dart',501,.18,{power:.69})},
  ()=>ring('dust',238,75),
  ()=>{guard(.59,1.09);ring('dust',123,70,.58,.74);shot('dart',509,.81,{counter:true})},
  ()=>{let end=dash('spin',X+F*115,.94);both(s=>wave('dart',s,571,1.03,end+s*88,503,12,1.07))}
 ],
 venomis:[
  ()=>{melee('whip',259,79);melee('whip',223,86,.37,.81,F,531)},
  ()=>both(s=>shot('thorn',512,0,{x:ox-(s>0?21:0)*F,y:oy+s*28,curve:33*s})),
  ()=>zone('bile',B+F*142,248,59,0,2.15,.73),
  ()=>{both(s=>zone('vine',X+s*176,109,112,0,.41,.76,600,{move:-s*160}))},
  ()=>{for(let i=0;i<3;i++)shot('thorn',487,i*.21,{x:ox-(i===1?0:23)*F,y:oy+(i-1)*34,curve:(i-1)*98,power:.75});
   zone('flowers',X,237,135,1.15,1.22,1.02)}
 ],
 atomdust:[
  ()=>ring('flare',161,163),()=>both(s=>shot('ember',487,0,{sine:s*38,power:.76})),
  ()=>[0,-196,196].forEach((d,i)=>shot('meteor',499,i*.24,{x:clamp(X+d+F*68,250,1755),y:96,tx:X+d,ty:598,r:23,power:.84,portal:true})),
  ()=>{orbit(149,1.49,1);guard(.32,1.47)},
  ()=>{orbit(332,1.67,1.5);both(s=>pillar('sunfire',B+s*332,1.78,154,1.21))}
 ]};
 cast[k][index]();
 a.duration=Math.max(a.duration,...a.queue.filter(p=>p.type==='zone'&&p.life<1).map(p=>p.at+p.life*.76));
 if(index===4)a.duration=Math.max(a.duration,1.22);
 return a;
}

// Fixed-step paths are also exported to the illustration layer for aiming guides.
export function sample(p,t){
 const q=clamp(t/p.life,0,1);
 if(p.type==='orbit'){
  const theta=tau*p.turns*q,rad=p.r*(.22+.78*q);
  return point(p.ox+Math.cos(theta)*rad*p.dir,p.oy+Math.sin(theta)*76*p.dir);
 }
 if(p.type!=='shot')return point(p.ox+(p.move||0)*q,p.oy);
 const u=p.turn&&t>p.turn?2*p.turn-t:t,
       scale=1+(p.accel||0)*t/(2*Math.max(1,Math.hypot(p.vx,p.vy))),
       swing=(p.sine||0)*Math.sin(t*(p.frequency||8.6))+(p.curve||0)*Math.sin(Math.min(1,t/.72)*Math.PI);
 return point(p.ox+u*p.vx*scale,p.oy+u*p.vy*scale+p.g*t*t/2+swing-(p.turn&&t>p.turn?Math.min(78,(t-p.turn)*197):0));
}
function burst(b,p){
 if(b.bursts.length>=16)b.bursts.shift();
 b.bursts.push({x:p.x,y:p.type==='zone'?p.y+p.h*.42:p.y,age:0,fx:p.fx,scale:p.power});
}
function strike(g,b,p,targets){
 if(!p.power&&!p.pull)return false;
 const hitBox=box(p.x,p.y,p.w,p.h);
 let touched=false;
 for(const target of targets){
  const {hero:h}=target.game;
  if(h.dead||target.game.powers.active.niixxii)continue;
  const bounds=target.bounds();
  if(p.pull&&h.grounded&&Math.abs(p.x-h.x)<p.pull+50)
   h.vx+=clamp((p.x-h.x)*.55,-46,46);
  if(!p.power||!intersects(hitBox,bounds)||p.hit.includes(target.id))continue;
  p.hit.push(target.id);touched=true;
  target.hurt(b.damage*p.power,p.x,b);
 }
 return touched;
}
function updateFX(g,b,dt,targets){
 const list=b.traces;b.bursts=b.bursts.filter(p=>(p.age+=dt)<.42);
 for(let i=list.length-1;i>=0;i--){
  const p=list[i];p.age+=dt;
  if(p.age<0)continue;
  if(p.type==='body'){p.x=b.x;p.y=b.y-56}
  else {
   const prev=point(p.x,p.y),at=sample(p,p.age);
   p.x=at.x;p.y=at.y;
   if(p.grow)p.w=p.h=Math.min(72,28+2*p.grow*p.age);
   if(p.type==='shot')p.rot=Math.atan2(p.y-prev.y,p.x-prev.x);
  }
  if(p.type==='shot'&&p.y+p.h/2>=600&&p.vy+p.g*p.age>0&&p.bounces>0){
   p.oy=p.y=599-p.h/2;p.ox=p.x;p.vy=-Math.max(186,Math.abs(p.vy+p.g*p.age)*.64);
   p.life-=p.age;p.age=0;p.bounces--;burst(b,p);g.emit('boss-impact',{kit:keyOf(b),index:b.lastMove});
  }
  if(!p.born){p.born=true;if(p.type==='zone')burst(b,p)}
  const contact=strike(g,b,p,targets);
  if(contact||p.age>=p.life||p.x<193||p.x>1820||p.y<0||p.y>605||p.type==='shot'&&p.y+p.h*.46>=600){
   if(contact||p.type==='shot'){burst(b,p);if(contact||p.spill||p.y>560)g.emit('boss-impact',{kit:keyOf(b),index:b.lastMove})}
   if(p.type!=='shot'&&p.age<p.life)continue;
   if(p.spill&&p.x>230&&p.x<1780){
    const height=p.spill==='smog'?125:42,x=clamp(p.x,305,1723),y=600-height/2;
    list.push({type:'zone',fx:p.spill,x,y,ox:x,oy:y,w:136,h:height,power:.53,age:-.24,life:1.95,hit:[]});
   }
   list.splice(i,1);
  }
 }
}
function animatePath(b,a){
 for(const s of a.path||[]){
  if(b.age<s.at)break;
  let q=clamp((b.age-s.at)/s.time,0,1);
  let t=s.kind==='blink'?Number(q>.5):s.kind==='dig'?q*q*(3-2*q):q;
  b.x=mix(s.start,s.to,t);b.y=a.y-s.rise*4*q*(1-q);
  if(s.kind==='rush'||s.kind==='spin')b.face=Math.sign(s.to-s.start)||b.face;
  if(s.kind==='blink'&&q>.5)b.face=Math.sign(a.targetX-b.x)||b.face;
  b.airborne=!!b.flying||b.y<599;
 }
}
// Techniques refresh at different tempos. Keep a pocket move ready when the
// target is on a ledge, outside the melee arc or already behind the attacker.
const comboTime={1:8.3,2:7.8,3:8.4,4:6.8,5:7.1,6:8.45,7:9.75,8:6.1,
 lightning:6.7,air:8.1,styrodog:6.25,sonic:8.6,styro:9.6,wastelander:7.34,venomis:8.2,atomdust:9.45};
const reach0={1:184,2:217,3:214,4:212,5:245,6:155,7:225,8:208,lightning:177,
 air:425,styrodog:170,sonic:201,styro:157,wastelander:181,venomis:247,atomdust:151};
const reach2={1:182,2:1225,3:469,4:215,5:303,6:1100,7:375,8:1700,lightning:1700,
 air:1500,styrodog:315,sonic:1200,styro:1700,wastelander:234,venomis:246,atomdust:1500};
function choose(b,h,d){
 const f=def(b),cool=f.key==='1'?10:8.6;
 if(b.phase===3&&b.sinceSpecial>=cool+f.moves[3].tell*2&&b.lastMove!==4)return 4;
 if(b.follow!=null){let i=b.follow;b.follow=null;if((i!==0||d<=reach0[f.key])&&(i!==2||d<=reach2[f.key]))return i}
 if(b.phase>=2&&b.lastMove!==3&&b.chainClock>=comboTime[f.key]){
  b.chainClock=0;b.follow=f.combo[1];return 3;
 }
 const near=d<reach0[f.key],high=h.y<511;
 const lane=reach2[f.key]>=d;
 const highField=['8','lightning','atomdust','air'].includes(f.key);
 const options=[];
 if(near&&(!high||f.key==='sonic'))options.push(0);
 if(high||!lane||d>375)options.push(1);
 if(lane&&(!high||highField))options.push(2);
 if(!options.includes(1))options.push(1);
 let priority=options.filter(i=>i!==b.lastMove);
 if(priority.length===0&&d>reach0[f.key]){
   // Close distance instead of throwing the same missile twice.
   if(!b.rooted&&b.age<2.2)return -1;
   priority=[2];
 }
 if(d>335&&['3','styrodog','air','wastelander'].includes(f.key)&&b.phase>1&&b.lastMove!==3&&b.chainClock>3.2){
  b.chainClock=0;b.follow=0;return 3;
 }
 return priority.find(i=>i!==b.lastMove&&i!==b.beforeLast)??priority[0]??(b.lastMove===1?2:1);
}
function approach(g,b,d,dt){
 const f=def(b),t=b.clock,F=b.face;
 const cadence={lumber:.85+.42*Math.sin(t*5),weave:1+.37*Math.sin(t*6),stalk:.9+.65*Math.sin(t*3),
  scuttle:1+.66*Math.cos(t*14),feint:1+.5*Math.sin(t*6),drift:.94,piston:1+.66*Math.sin(t*7),
  blink:1.23,strobe:1+.92*Math.sin(t*11),soar:1.03,hound:1.3,march:1+.43*Math.cos(t*5),
  retreat:1.05,draw:.89,coil:1+.3*Math.sin(t*7),orbit:.88}[f.style];
 let dir=d>f.reach?F:d<f.keep?-F:0;
 if(!dir&&['coil','orbit','weave','scuttle','soar'].includes(f.style))dir=Math.sin(t*3.2)*.63;
 if(b.lastMove===1&&d>reach2[f.key]&&d>reach0[f.key])dir=F;
 let speed=(dir===F&&b.lastMove===1&&d>reach2[f.key]?Math.max(191,f.speed):f.speed)*cadence*(1+.19*(b.phase-1))*(b.rooted?.42:1);
 const threat=g.powers.projectiles?.some(p=>Math.abs(p.x-b.x)<244&&(p.x-b.x)*p.vx<0);
 if(!b.rooted&&threat&&b.evadeClock>6&&b.phase>=2){
  b.evadeClock=0;
  if(['step','blink','soar'].includes(f.evade))b.dodge=.35;
  else if(f.evade==='guard'||f.evade==='counter')b.chainClock=9;
 }
 if(b.dodge>0){
  dir=-F;speed=383;b.dodge=Math.max(0,b.dodge-dt);
  b.y=floorY(b)-Math.sin(Math.PI*b.dodge/.35)*(f.evade==='step'?54:117);
 }else b.y=floorY(b)+(b.flying?Math.sin(t*3.4)*21:0);
 b.x=bodyX(b.x+dir*speed*dt);
}
export function stepFight(g,b,dt,party=null){
 b.prevX=b.x;b.prevY=b.y;b.flash=Math.max(0,b.flash-dt);b.age+=dt;
 if(b.state==='dead'||b.hp<=0)return;
 b.clock=(b.clock||0)+dt;b.chainClock=(b.chainClock??6)+dt;
 b.sinceSpecial=(b.sinceSpecial??20)+dt;b.evadeClock=(b.evadeClock??4)+dt;
 b.traces??=[];b.bursts??=[];
 if(b.surge>0){b.surge=Math.max(0,b.surge-dt);b.age=0;return}
 const h=g.hero,a=b.attack,d=Math.abs(h.x-b.x);
 if(b.state==='idle'){
  b.face=Math.sign(h.x-b.x)||b.face;
  approach(g,b,d,dt);
  if(!b.dodge&&b.age>=(b.breath??[0,1.05,.63,.48][b.phase])){
   const next=choose(b,h,d);
   if(next<0){if(b.traces.length||b.bursts.length)updateFX(g,b,dt,party||[{id:0,game:g,bounds:()=>g.heroBox(),hurt:(...args)=>g.hurt(...args)}]);return}
   b.beforeLast=b.lastMove;b.breath=null;
   beginCast(b,next,h);
  }
 }else if(b.state==='windup'&&b.age>=a.warning){
   b.state='active';b.age=0;b.guard=a.protect||0;
   g.emit('boss-attack',{kit:keyOf(b),index:a.index,kind:a.kind});
 }
 if(b.state==='active'){
  animatePath(b,b.attack);
  for(const p of b.attack.queue)if(!p.launched&&p.at<=b.age+1e-6){
   p.launched=true;
   if(p.counter&&!b.attack.counter)continue;
   p.age=-dt;b.traces.push(p);
  }
  if(b.age>=b.attack.duration){
   b.state='recover';b.age=0;b.guard=0;b.y=floorY(b);b.airborne=!!b.flying;
  }
 }else if(b.state==='recover'&&b.age>=a.recovery){
   b.state='idle';b.age=0;b.attack=null;
   if(b.follow!=null)b.breath=.11;
 }
 if(b.traces.length||b.bursts.length)updateFX(g,b,dt,party||[{id:0,game:g,bounds:()=>g.heroBox(),hurt:(...args)=>g.hurt(...args)}]);
}
