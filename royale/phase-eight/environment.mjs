// Painted scenery is presentation only: all collision and portal rules stay in data.mjs.
const assets={backdrop:{file:'citadel-backdrop',w:1536,h:1024},portal:{file:'citadel-portal',w:1024,h:1536},platform:{file:'citadel-platform',w:2172,h:724},masonry:{file:'citadel-masonry',w:1254,h:1254}};
const cache=new Map(),patterns=new WeakMap();
export function eclipseEnvironmentStatus(){return {ready:cache.size===4&&[...cache.values()].every(e=>e.ready),errors:[...cache.values()].filter(e=>e.error).map(e=>e.error)};}
export function prepareEclipseEnvironment(){
 if(typeof Image==='undefined')return Promise.resolve(false);
 return Promise.all(Object.entries(assets).map(([key,p])=>{
  if(cache.has(key))return cache.get(key).promise;
  const e={ready:false};cache.set(key,e);e.promise=new Promise(resolve=>{
   const im=e.image=new Image();im.onload=()=>{if(im.naturalWidth!==p.w||im.naturalHeight!==p.h){e.error='Wrong environment dimensions: '+key;resolve(false);return;}e.ready=true;resolve(true);};
   im.onerror=()=>{e.error='Unable to load environment: '+key;resolve(false);};im.src=new URL('./assets/'+p.file+'.png?v=1',import.meta.url).href;
  });return e.promise;
 })).then(r=>r.every(Boolean));
}
function asset(key){const e=cache.get(key);if(e?.ready)return e.image;prepareEclipseEnvironment();return null;}
export function backdropLayout(w,h,cx,cy){
 const scale=Math.max(w/1536,h/1024)*1.15,tw=1536*scale,th=1024*scale;
 return {tw,th,offset:cx*.11+(tw-w)*.5,y:Math.max(h-th,Math.min(0,(h-th)*.45-cy*.075))};
}
export function drawPaintedSky(c,w,h,cx,cy,t,night){
 const im=asset('backdrop');if(!im)return false;
 const {tw,th,offset,y}=backdropLayout(w,h,cx,cy),start=Math.floor(offset/tw);
 c.save();c.fillStyle='#17132c';c.fillRect(0,0,w,h);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
 // Mirrored repeats join identical painted edge pixels without a hard wrap seam.
 for(let i=start;i<=start+Math.ceil(w/tw)+1;i++){const x=i*tw-offset;c.save();c.translate(x+(Math.abs(i)%2?tw:0),y);c.scale(Math.abs(i)%2?-1:1,1);c.drawImage(im,0,0,tw+.5,th);c.restore();}
 c.fillStyle=night?'#090d272b':'#e7bba30a';c.fillRect(0,0,w,h);
 // Slow atmospheric mist and faster drifting motes give the painted depth motion.
 const fog=c.createLinearGradient(0,h*.5,0,h);fog.addColorStop(0,'#aaa6df00');fog.addColorStop(1,'#7474b51c');c.fillStyle=fog;c.fillRect(0,h*.5,w,h*.5);
 for(let i=0;i<26;i++){const px=((i*157.7+t*(4+i%3)-cx*.24)%(w+40)+w+40)%(w+40)-20,py=((i*93.1-cy*.14)%(h+30)+h+30)%(h+30);c.globalAlpha=.12+.18*(1+Math.sin(t*.7+i))/2;c.fillStyle=i%5?'#b8e5f2':'#edd4a4';c.beginPath();c.arc(px,py,i%4===0?1.7:.8,0,Math.PI*2);c.fill();}
 c.restore();return true;
}
export function platformSlices(s){
 // 1:1 collision edge at s.y; the carved underside is decorative on one-way ledges.
 const scale=.16,cap=Math.min(260*scale,s.w/2),pieces=[];
 const add=(sx,sw,x,w)=>{if(w>0)pieces.push({sx,sy:187,sw,sh:392,x,y:s.y,w,h:392*scale});};
 add(27,260,s.x,cap);const end=s.x+s.w-cap;
 for(let x=s.x+cap;x<end-.001;){const w=Math.min(1598*scale,end-x);add(287,w/scale,x,w);x+=w;}
 add(1885,260,end,cap);return pieces;
}
export function drawPaintedSurface(c,s,t=0){
 const im=asset('platform'),wall=asset('masonry');if(!im||!wall)return false;
 c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
 if(!s.oneWay){
  c.save();c.beginPath();c.rect(s.x,s.y,s.w,s.h);c.clip();
  let pattern=patterns.get(c);if(!pattern){pattern=c.createPattern(wall,'repeat');patterns.set(c,pattern);}
  if(pattern){c.translate(s.x,s.y);c.scale(.22,.22);c.fillStyle=pattern;c.fillRect(0,0,s.w/.22,s.h/.22);}c.restore();
  const shade=c.createLinearGradient(0,s.y,0,s.y+s.h);shade.addColorStop(0,'#080b1800');shade.addColorStop(1,'#080b18b5');c.fillStyle=shade;c.fillRect(s.x,s.y,s.w,s.h);
 }
 for(const p of platformSlices(s))c.drawImage(im,p.sx,p.sy,p.sw,p.sh,p.x,p.y,p.w,p.h);
 // Subtle top-edge light marks the exact landing line, without a bulky neon bar.
 c.globalAlpha=.32;c.strokeStyle='#ccf7ff';c.lineWidth=1;c.beginPath();c.moveTo(s.x+3,s.y+.5);c.lineTo(s.x+s.w-3,s.y+.5);c.stroke();c.restore();return true;
}
export function drawPaintedPortal(c,x,y,t,label,kind){
 const im=asset('portal');if(!im)return false;
 c.save();c.translate(x,y);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
 const glow=c.createRadialGradient(0,-94,12,0,-94,100);glow.addColorStop(0,'#9773ed20');glow.addColorStop(1,'#9773ed00');c.fillStyle=glow;c.fillRect(-100,-194,200,200);
 c.drawImage(im,23,16,978,1455,-67,-200,134,200);
 // Animate only energy inside the portal, keeping its stone arch firmly planted.
 c.save();c.beginPath();c.ellipse(0,-85,36,63,0,0,Math.PI*2);c.clip();c.globalCompositeOperation='screen';
 for(let i=0;i<4;i++){c.globalAlpha=.12+.08*Math.sin(t*1.7+i);c.strokeStyle=i%2?'#d0a1ff':'#9dfaff';c.lineWidth=1.3;c.beginPath();c.ellipse(0,-85,17+i*6,25+i*11,t*.45+i*.6,0,Math.PI*1.35);c.stroke();}c.restore();
 for(let i=0;i<7;i++){const a=t*.65+i*Math.PI*2/7;c.globalAlpha=.35+.3*Math.sin(t+i)**2;c.fillStyle=i%2?'#a9f3ff':'#e7bd81';c.beginPath();c.arc(Math.cos(a)*53,-91+Math.sin(a)*77,1.2,0,Math.PI*2);c.fill();}
 c.globalAlpha=1;c.font='bold 11px sans-serif';c.textAlign='center';c.lineWidth=4;c.strokeStyle='#101125';c.strokeText(label,0,-216);c.fillStyle='#d1faff';c.fillText(label,0,-216);c.restore();return true;
}
// Assets load on first Phase 8 render; earlier phases do not download them.
