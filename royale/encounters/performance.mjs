import {def,byKey,keyOf,mix,clamp,origin,cast} from './encounters.mjs';

import {atlas} from './atlas.mjs';
const pi=Math.PI,tau=2*pi,white='#fffcdf',black='#130f23';
const sheets=new Map();
export const sheetURL=k=>new URL(k==='8'?'../phase-eight/assets/sovereign.png?v=1':'../../royale-v3-staging/bosses/assets/'+atlas[k][0]+'.png',import.meta.url);
export function preloadChampion(b){
 const k=keyOf(b);if(sheets.has(k))return sheets.get(k).ready;
 if(typeof Image==='undefined')return;
 const img=new Image(),item={img};sheets.set(k,item);
 if(sheets.size>2)sheets.delete(sheets.keys().next().value);
 item.ready=new Promise((resolve,reject)=>{img.onload=()=>prepareFX().then(()=>{item.loaded=true;resolve(img)},reject);img.onerror=()=>{
   if(!item.retried){item.retried=true;img.src=sheetURL(k).href+(k==='8'?'&':'?')+'retry=1';return}
   if(sheets.get(k)===item)sheets.delete(k);
   if(typeof document!=='undefined'&&!document.querySelector('#stage')&&!document.querySelector('#art-retry')){
    const el=document.createElement('button');el.id='art-retry';el.textContent='Boss artwork unavailable · Retry';
    el.style.cssText='position:fixed;left:50%;top:45%;transform:translateX(-50%);padding:16px;z-index:10001;background:#18142f;color:white;border:2px solid #f4cc86;border-radius:12px';
    el.onclick=()=>location.reload();document.body.append(el);
    item.failed=true;sheets.set(k,item);
   }
   reject(Error('Missing atlas '+k))
  }});
 item.ready.catch(()=>{});img.src=sheetURL(k).href;return item.ready;
}
function disc(c,x,y,r,color,h=r,stroke=null,l=1){
 c.beginPath();c.ellipse(x,y,r,h,0,0,tau);if(color){c.fillStyle=color;c.fill()}
 if(stroke){c.strokeStyle=stroke;c.lineWidth=l;c.stroke()}
}
function aura(c,x,y,r,col,opacity=.6){
 const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col+'00');
 c.save();c.globalAlpha*=opacity;c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore();
}
// The atlas is arranged in the same order as the two eight-boss rosters.
const textures=[];
export function useSheets(shots,hits){textures[0]=shots;textures[1]=hits}
let loading;
function prepareFX(){
 if(!loading)loading=Promise.all(['strike-v2','eruption-v2'].map(name=>new Promise((resolve,reject)=>{
  let img=new Image(),attempts=0;
  const src=new URL('./'+name+'.webp',import.meta.url);
  img.onload=()=>resolve(img);
  img.onerror=()=>{if(++attempts<3){img.src=src.href+'?retry='+attempts;return}
   if(typeof document!=='undefined'&&!document.getElementById('reload-effects')){
    const el=document.createElement('button');el.id='reload-effects';el.textContent='Reload battle effects';
    el.style.cssText='position:fixed;top:45%;left:50%;transform:translateX(-50%);padding:1em;background:#121625;color:white;z-index:12000';
    el.onclick=()=>location.reload();document.body.append(el)
   }
   reject(Error('Effects unavailable'))
  };img.src=src.href
 }))).then(([a,b])=>useSheets(a,b));
 return loading;
}
function tile(c,s,n,x,y,w,h,r=0,opacity=1,add=false,anchor=.5){
 const sheet=textures[s];if(!sheet||opacity<=0||!w||!h)return;
 c.save();c.translate(x,y);if(r)c.rotate(r);
 c.globalAlpha*=Math.min(1,opacity);
 if(add)c.globalCompositeOperation='lighter';
 if(w<0){c.scale(-1,1);w=-w}
 c.drawImage(sheet,n%4*224,Math.floor(n/4)*224,224,224,-w*anchor,-h*.5,w,h);
 c.restore();
}
const slots={can:0,lid:10,burr:1,briar:1,slug:2,sting:3,fang:4,pod:4,star:5,pulse:5,rocket:6,moon:7,sword:7,bolt:8,spark:8,gust:9,coal:9,gear:10,hoop:11,bass:11,foam:12,dart:13,thorn:14,ember:15,meteor:15,sun:15};
function motes(c,x,y,col,t,r,num=10,fall=false){
 c.save();c.globalCompositeOperation='lighter';c.fillStyle=col;
 for(let j=1;j<=num;j++){
  const u=(j*.618+t*1.95)%1,l=j*2.399,dx=Math.sin(l)*r,dy=Math.cos(l)*r;
  c.globalAlpha=Math.sin(pi*u)*.89;
  c.beginPath();c.ellipse(x+dx*u,y+dy*u+(fall?u*u*r*.73:0),(.75+j%3)*1.32,.84,l,0,tau);c.fill();
 }
 c.restore()
}
export function missile(c,p,f,t){
 const {x,y,fx}=p,i=slots[fx]??cast.indexOf(f),a=p.rot??Math.atan2(p.vy||0,p.vx||1);
 const scale=[2,2.1,1.94,2.86,2.27,2.37,2.75,1.85,3.75,1.72,1.86,1.5,1.78,2.57,2.86,1.77][i];
 const w=p.w*scale,h=w*(1+.045*Math.sin(t*23+i));
 c.save();c.translate(x,y);c.rotate(a);
 if(fx==='sword'){tile(c,0,13,0,0,76,36,0,1,false,.75);tile(c,0,7,0,0,59,34,0,.65,true,.71)}
 else if(fx==='pod')tile(c,1,14,0,0,w,h,t*5.6);
 else if(fx==='sun'){tile(c,1,15,0,0,w,h,t*2.6);motes(c,0,0,f.lit,t,w*.63,6)}
 else {
  const anchor=i===12||i===11?.56:.70;
  const wobble=i===8||i===14?Math.sin(t*52)*.055:i===3?.10*Math.sin(t*19):0;
  for(let n=3;n>0;n--)tile(c,0,i,-n*w*.23,Math.sin(21*t-n)*w*.026*n,w*.83,h*(1-.18*n),wobble,.26/n,true,anchor);
  tile(c,0,i,0,0,w,h,wobble,1,false,anchor);
  if(i===10||i===12||i===0||i===1||i===5){
   c.save();c.beginPath();c.arc(0,0,w*.304,0,tau);c.clip();
   tile(c,0,i,0,0,w,h,t*(i===10?14:6),1,false,anchor);c.restore()
  }
  if(i===7||i===8||i===15||i===11)tile(c,0,i,0,0,w,h,0,.24+.15*Math.sin(t*30),true,anchor);
 }
 c.restore()
}
const cuts={rake:10,branch:1,crusher:13,pincer:3,lash:14,breath:4,umbra:5,piston:6,crescent:7,arc:8,claw:10,tusk:11,seal:12,cross:13,whip:14,rift:7,vine:1};
const eruptions={rock:13,root:1,crystal:3,junk:0,flowers:14,press:12,crash:13,vent:2,lightning:8,solar:7,sunfire:6,steam:9,lava:6,charge:8,acid:2,venom:4,bile:4,muck:0,flare:15,dust:13,shatter:5};
function field(c,p,f,t){
 const {x,y,w,h,fx:n}=p,q=clamp(p.age/p.life,0,1),osc=Math.sin(t*23+x);
 const e=Math.min(1,(1-q)*5),rise=.44+.56*Math.sin(pi*.5*Math.min(1,q*7));
 c.save();c.translate(x,y);c.globalAlpha*=e;
 if(p.type==='body'){
  const dir=Math.sign(p.end-p.start)||1;c.scale(dir,1);
  const id=f.key==='styrodog'?10:f.key==='sonic'?11:f.key==='3'?2:9;
  tile(c,0,id,-w*.65,6,w*1.75,h*1.1,0,.86);
  tile(c,1,f.key==='air'?9:13,-w*.5,32,w*1.25,54+osc*10,0,.8);
  if(n==='spin')tile(c,1,11,0,0,w*1.7,h*1.4,q*tau*2,.95,true);
 }else if(Object.hasOwn(cuts,n)){
  c.scale(p.side||1,1);const j=cuts[n],swipe=(q-.5)*.95;
  if(n==='branch'||n==='vine'||n==='whip'||n==='lash'){
   tile(c,1,n==='branch'?1:14,0,0,h*1.15,w*1.15,pi/2+swipe*.58);
   tile(c,0,n==='branch'?1:14,w*.35,swipe*h*.38,w*.62,h*.74,swipe*.6);
  }else if(n==='pincer'){
   for(const s of [-1,1])tile(c,0,3,0,s*h*.14,w,h*.9,s*(1-q)*.6)
  }else if(n==='breath'){tile(c,1,4,0,0,h,w,pi/2);tile(c,0,4,0,0,w,h,.1,.52,true)}
  else if(n==='piston'||n==='crusher'||n==='cross'){
   tile(c,0,n==='piston'?6:j,0,0,w*1.18,h*1.1,0,.87);
   tile(c,1,n==='piston'?15:j,w*.33,0,h*rise,h*rise,0,.92);
  }else if(n==='arc')tile(c,1,8,0,0,h,w,pi/2+swipe*.35);
  else if(n==='seal')tile(c,1,12,0,0,w,h*1.2,-.29);
  else tile(c,[5,7].includes(j)?0:1,j,0,0,w*1.1,h*1.3,n==='rift'?0:swipe,.98);
 }else if(n==='beam'){
  tile(c,1,6,0,0,h*2.1,w,pi*.5,.96);
  tile(c,1,7,0,0,h*1.4,w,pi*.5,.59,true)
 }else if(n==='well'||n==='implode'){
  let r=n==='implode'?1.5-q:1;
  tile(c,1,5,0,0,w*1.36*r,h*1.45*r,t*2.9);
  tile(c,1,5,0,0,w*1.7*r,h*1.7*r,-t*2.2,.4,true);
 }else if(n==='smog'){
  for(let j=-1;j<=1;j++)tile(c,0,9,j*w*.26,Math.sin(t*6+j)*12,w*.65,h*1.32,Math.sin(t*4+j)*.34,.9)
 }else if(n==='cyclone'){
  for(let j=0;j<2;j++)tile(c,1,9,osc*4,0,(j?-1:1)*w*(1.65+j*.43),h*1.06,.043*osc,j?.42:1);
  tile(c,1,13,0,h*.44,w,48,0,.89);
 }else{
  const i=eruptions[n]??cast.indexOf(f),column=['solar','sunfire','lightning','vent'].includes(n);
  const W=w*(column?1.58:1.12),H=h*(column?1.07:1.12)*rise;
  tile(c,1,i,0,(h-H)*.5,W,H,0,.99);
  if(column||n==='lava'||n==='charge')tile(c,1,i,osc*3,(h-H)*.5,-W*(.87+.07*osc),H,0,.36,true);
  if(n==='lightning'||n==='charge')tile(c,1,8,osc*6,0,-w*1.61,h,0,.73,true);
  if(['rock','crash','junk','crystal','press'].includes(n))motes(c,0,h*.32,f.lit,t,w*.65,12,true)
 }
 c.restore()
}

const crests=['can','burr','slug','sting','fang','star','rocket','moon','bolt','gust','gear','hoop','foam','dart','thorn','sun'];
const sigil=k=>crests[cast.findIndex(f=>f.key===k)];
const poseRows={
  '1':[4,8,12,8,12],'2':[4,8,4,12,12],'3':[4,8,12,4,12],'4':[4,8,4,12,8],
  '5':[4,8,8,12,8],'6':[4,8,12,4,12],'7':[4,8,12,12,8],lightning:[4,8,12,12,12],
  air:[4,8,12,8,12],styrodog:[4,8,4,12,4],sonic:[4,8,12,4,8],styro:[4,8,12,12,8],
  wastelander:[4,8,12,4,12],venomis:[4,8,12,4,8],atomdust:[4,8,12,4,12]
};
const curls=[.04,.13,.09,.035,.085,.026,.08,.055,.04,.075,.16,.08,.069,.105,.083,.038];
export function pose(b,t){
 const k=keyOf(b),eclipse=k==='8',a=b.attack,walking=Math.abs(b.x-b.prevX)>.012;
 if(b.state==='dead')return eclipse?(b.age<.18?6:b.age<.54?7:8):(b.age<.16?7:11);
 if(b.surge>0)return eclipse?3:15;
 if(b.flash>.031&&(!a||b.state==='recover'))return eclipse?6:7;
 if(a){
  const row=eclipse?3:poseRows[k][a.index];
  if(b.state==='windup')return b.age<.105&&!eclipse&&a.index===4?15:row;
  if(b.state==='active'){
   if(eclipse&&[1,2,4].includes(a.index))return b.age<a.duration*.67?3:4;
   if(a.path?.[0].kind==='jump'&&b.y<522&&!b.flying)return 4;
   return row+1;
  }
  return b.age<a.recovery*.8?row+2:0;
 }
 return walking?(eclipse?1:2)+(Math.floor(t*(b.dodge?11:6.5))%2):eclipse?0:Math.floor(t*2.5)%2;
}
export function drawChampion(c,b,t,alpha=1,image=null){
 if(!b||b.hp<=0&&b.age>1.19)return;
 const f=def(b),key=f.key,idx=cast.indexOf(f),a=b.attack;
 const x=mix(b.prevX??b.x,b.x,alpha),y=mix(b.prevY??b.y,b.y,alpha),dead=b.state==='dead';
 if(!image){preloadChampion(b);const s=sheets.get(key);if(!s?.loaded)return;image=s.img}
 const frame=pose(b,t),winding=b.state==='windup',active=b.state==='active',walking=b.state==='idle'&&Math.abs(b.x-b.prevX)>.01;
 const ratio=dead?Math.min(1,b.age/1.15):winding?b.age/a.warning:active?clamp(b.age/a.duration,0,1):b.state==='recover'?b.age/a.recovery:0;
 const weight=winding?-Math.sin(ratio*1.84):active?Math.sin(pi*ratio):0;
 let dx=0,dy=0,tilt=0,brightness=1;
 if(walking){const stride=b.clock*(b.dodge?23:10+idx%5);dy=-Math.abs(Math.sin(stride))*(idx%4+2);tilt=curls[idx]*.36}
 else if(!dead&&!a)dy=-Math.sin(t*2.8+idx)*1.8;
 if(winding||active){
  tilt=curls[idx]*weight*(a.index===0?1.5:.53);
  dx=weight*(a.index===0?9:3);
  if(a.index===4){dy=-Math.sin(pi*ratio)*(key==='6'||key==='8'||key==='atomdust'?24:4);tilt=-.04*weight}
  if(b.guard){tilt=-.048;dx=-5}
  if(active&&a.path){
   for(let s of a.path)if(b.age>=s.at&&b.age<s.at+s.time){
    let u=(b.age-s.at)/s.time;
    if(s.kind==='dig'){dy=96*Math.sin(u*pi);brightness=.57}
    if(s.kind==='blink')brightness=.28+.72*Math.abs(Math.cos(pi*u));
    if(s.kind==='jump')tilt=(u-.5)*.28;
    if(s.kind==='rush')tilt=.21;
   }
  }
 }
 if(b.flash>0&&!dead){dx-=Math.sin(b.flash*pi/.12)*5;tilt-=b.flash*.36}
 if(dead){brightness*=clamp((1.2-b.age)/.4,0,1);tilt=-.08*Math.sin(ratio*pi)}
 c.save();c.translate(x,600);c.globalAlpha*=brightness;disc(c,0,1,b.w*.55,'#12112663',8);
 if(dy>14){c.beginPath();c.rect(-340,-800,680,808);c.clip()}
 c.translate(0,y-600);c.scale(b.face,1);
 if(!dead&&b.phase>1){
  aura(c,0,-b.h*.51,b.h*(b.phase===3?.86:.63),f.ink,b.surge?.82:.3);
  if(b.phase===3)motes(c,0,-b.h*.49,f.lit,t*.26,b.h*.64,9)
 }
 c.translate(dx,dy);c.rotate(tilt);
 if(key==='8'){
  let row=Math.floor(frame/3),col=frame%3,sy=[0,380,800][row],sx=Math.floor(col*1289/3);
  let sw=Math.floor((col+1)*1289/3)-sx,sh=[380,800,1221][row]-sy;
  c.scale(.72,.72);c.drawImage(image,sx,sy,sw,sh,-245,-([365,748,1110][row]-sy),sw,sh);
 }else{
  let [,height,frames]=atlas[key],s=b.h/height,[sx,sy,w,h,ax,ay]=frames[frame];
  c.drawImage(image,sx,sy,w,h,-ax*s,-ay*s,w*s,h*s);
 }
 c.restore();
 if(b.surge>0||dead&&ratio<.85){
  let q=b.surge?1-b.surge/.84:ratio;
  for(let i=0;i<7;i++){
   const angle=tau*i/7+idx*.52+q*(idx%2?2:-2),rad=dead?40+q*127:134-q*70;
   c.save();c.globalAlpha*=Math.min(1,4*(1-q));
   missile(c,{fx:sigil(key),x:x+rad*Math.cos(angle),y:y-b.h*.6+rad*Math.sin(angle)*.68+(dead?q*q*87:0),w:10+q*6,rot:angle},f,t);c.restore()
  }
 }
 if(b.guard>0){
  const side=b.face;
  tile(c,1,11,x+side*b.w*.24,y-b.h*.53,side*b.w*.89,b.h*1.07,0,.66+.1*Math.sin(t*15),true)
 }
}
export function drawGround(c,b,t){
 if(!b||b.hp<=0||b.state!=='active'||b.attack?.index!==4||keyOf(b)!=='8')return;
 const x=clamp(b.attack.targetX,335,1600);
 c.save();c.globalAlpha*=.52;c.fillStyle='#08061f';c.fillRect(-120,-600,2200,1500);c.restore();
 tile(c,1,15,x,305,198,198,t*.65,.91);
 disc(c,x,305,57,'#0a0619')
}
export function drawAttacks(c,b,t){
 if(!b||b.hp<=0)return;
 const f=def(b);
 for(const p of b.traces||[])if(p.age>=0){
  if(p.type==='shot'||p.type==='orbit')missile(c,p,f,t);
  else field(c,p,f,t)
 }
 for(const p of b.bursts||[]){
  const q=p.age/.42,r=(23+Math.sqrt(q)*81)*(p.scale||1),i=cast.indexOf(f);
  c.save();c.translate(p.x,p.y);c.globalAlpha*=Math.max(0,1-q);
  tile(c,1,[0,1,2,3,4,5,15,7,8,9,10,11,12,13,14,15][i],0,0,r,r,i===5?q*4:0,.84);
  aura(c,0,0,r*.6,f.lit,.47);
  motes(c,0,0,f.lit,q*.45,r*.87,11,true);c.restore()
 }
}

const voices=new WeakMap();
export function playCue(ctx,out,event){
 if(event.type==="boss-charge")return;
 const f=byKey[event.kit];if(!f||!ctx||ctx.state!=='running')return;
 const {type,index=0}=event,[freq,wave,bend]=f.sound,charge=type==='boss-charge',impact=type==='boss-impact',special=index===4;
 const root=freq*(impact?.58:type==='boss-down'?.39:charge?1.38:1)*(1+index*.079);
 let pattern=impact?[1,.51]:type==='boss-phase'?[.5,1,1.5,2]:special?[1,bend,.75,1.5,.5]:[1,charge?1.5:bend];
 let time=ctx.currentTime;
 for(let i=0;i<pattern.length;i++){
  if((voices.get(ctx)||0)>=16)return;
  const o=ctx.createOscillator(),gain=ctx.createGain(),start=time+i*(special?.098:.046);
  const duration=impact?.12:special?.4:.23;
  o.type=i===0?wave:'sine';o.frequency.setValueAtTime(root*pattern[i],start);
  o.frequency.exponentialRampToValueAtTime(Math.max(31,root*pattern[i]*(charge?1.58:.43)),start+duration);
  gain.gain.setValueAtTime(.0001,start);gain.gain.linearRampToValueAtTime(wave==='square'?.022:.042,start+.009);
  gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
  o.connect(gain);gain.connect(out);voices.set(ctx,(voices.get(ctx)||0)+1);
  o.onended=()=>{voices.set(ctx,voices.get(ctx)-1);o.disconnect();gain.disconnect()};o.start(start);o.stop(start+duration+.01);
 }
}
export function championReady(b){
 const k=keyOf(b);return !!sheets.get(k)?.loaded;
}

// Reuse the painted sky between small camera shifts. The actors, scenery on
// the ground, hazards, particles and combat lighting still update every frame.
export function skyLayer(renderer,g,legendarySky){
 const r=renderer,c=r.c,key=keyOf(g.arenaScene.boss),w=r.canvas.width,h=r.canvas.height;
 const x=r.camera,y=r.cameraY,t=g.time;
 let cache=r.combatSky;
 if(!cache||cache.w!==w||cache.h!==h||cache.key!==key||cache.night!==r.night){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  cache=r.combatSky={canvas,w,h,key,night:r.night,at:-20,x:0,y:0};
 }
 if(t-cache.at>.16||t<cache.at||Math.abs(cache.x-x)>20||Math.abs(cache.y-y)>15){
  const d=cache.canvas.getContext('2d',{alpha:false});
  d.setTransform(w/r.width,0,0,h/720,0,0);
  if(g.arenaScene.legendary){
   legendarySky(d,g,r.width,x);
   d.save();d.globalAlpha=.56;r.environment.sky(d,g.getRegion(),r.width,720,x,y,t,true);d.restore();
  }else r.environment.sky(d,g.getRegion(),r.width,720,x,y,t,r.night);
  Object.assign(cache,{at:t,x,y});
 }
 c.save();c.resetTransform();c.drawImage(cache.canvas,0,0);c.restore();
}

// The five arena platforms are stationary. Keep their native art off the
// critical path while continuing to draw animated Eclipse tiles directly.
export function stageSurface(r,s){
 const region=r.regionTheme,env=r.environment;
 if(region.id===8||!env.illustrated.ready(region))return r.terrain(s);
 const id=[region.id,r.night,r.dpr*r.scale,s.x,s.y,s.w,s.h].join('/');
 r.surfaceTiles??=new Map();
 let tile=r.surfaceTiles.get(id);
 if(!tile){
  if(r.surfaceTiles.size>=15)r.surfaceTiles.clear();
  const px=Math.min(1.5,r.dpr*r.scale),width=s.w+4,height=Math.max(76,s.h)+8;
  const image=document.createElement("canvas");image.width=Math.ceil(px*width);image.height=Math.ceil(px*height);
  const ctx=image.getContext("2d");
  ctx.scale(image.width/width,image.height/height);ctx.translate(2-s.x,2-s.y);
  env.surface(ctx,s,region);
  tile={image,width,height};r.surfaceTiles.set(id,tile);
 }
 r.c.drawImage(tile.image,s.x-2,s.y-2,tile.width,tile.height)
}

// Player casts share the encounter textures, including on a fresh world load.
export function drawInherited(c,g){
 if(!textures[0]){
  if(!loading&&typeof Image!=='undefined'&&(g.legendary?.active||g.powers?.data?.equipped?.some(id=>id?.startsWith('legend:'))))
   prepareFX().catch(()=>{});
  return false;
 }
 const t=g.time||0,h=g.hero;
 for(const a of g.mergeEffects||[]){
  if(a.ended)continue;
  const x=a.x,y=a.y,pulse=Math.sin(t*18),fade=a.fired?clamp(1-(a.age-a.delay)/.35,0,1):1;
  switch(a.id){
   case 'lightning':
    if(a.fired)tile(c,1,8,x,y-203,225+pulse*22,464,0,fade);
    else tile(c,0,8,h.x+h.face*30,h.y-55,58,58,t*9);
    break;
   case 'atomdust':{
    const r=a.fired?540*(1-.55*fade):60+60*a.age/a.delay;
    tile(c,1,15,x,y-54,r,r,t*4,fade);
    tile(c,1,15,x,y-54,r*.79,r*.79,-t*2,.56*fade,true);
    break;
   }
   case 'styrodog':
    tile(c,0,10,h.x-h.face*40,h.y-43,h.face*172,104,0,.93);
    tile(c,1,13,h.x-h.face*45,h.y-14,130,52,0,.66);break;
   case 'air':
    tile(c,1,9,x+6*pulse,y-86,215+pulse*15,224);
    tile(c,0,9,x,y-66,144,117,t*4,.45,true);break;
   case 'venomis':
    for(const e of g.enemies)if(a.targets.includes(e.id)&&e.state!=='dead')
     tile(c,1,14,e.x,e.y-39,124,116+9*pulse,.09*pulse);
    break;
   case 'styro':
    tile(c,1,12,h.x,h.y-49,144,154,pulse*.1,.76);
    motes(c,h.x,h.y-48,'#fffadb',t,69,12);break;
  }
 }
 for(const p of g.mergeShots||[]){
  if(p.id==='sonic')missile(c,{...p,fx:'hoop',w:55},cast[11],t);
  else tile(c,1,13,p.x,p.y-8,p.face*110,84+6*Math.sin(t*19));
 }
 return true;
}
