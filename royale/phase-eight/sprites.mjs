// Authored full-body poses. One scale per creature; crouching never enlarges it.
const profiles={
 riftHound:{file:'hound',width:1254,height:1254,rows:[0,418,836,1254],feet:[350,760,1168],anchor:250,reference:240},
 voidEye:{file:'watcher',width:1290,height:1219,rows:[0,400,800,1219],feet:[350,750,1150],anchor:215,reference:320},
 eclipseWarden:{file:'warden',width:1254,height:1254,rows:[0,395,826,1254],feet:[380,805,1204],anchor:210,reference:360},
 sovereign:{file:'sovereign',width:1289,height:1221,rows:[0,380,800,1221],feet:[365,748,1110],anchor:245,reference:300}
};
const entries=new Map();
export function eclipseSpriteStatus(){return {ready:entries.size===4&&[...entries.values()].every(e=>e.ready),errors:[...entries.values()].filter(e=>e.error).map(e=>e.error)};}
export function prepareEclipseSprites(){
 if(typeof Image==='undefined')return Promise.resolve(false);
 return Promise.all(Object.values(profiles).map(p=>{
  if(entries.has(p.file))return entries.get(p.file).promise;
  const entry={ready:false};entries.set(p.file,entry);
  entry.promise=new Promise(resolve=>{
   const image=new Image();entry.image=image;
   image.onload=()=>{if(image.naturalWidth!==p.width||image.naturalHeight!==p.height){entry.error='Invalid Eclipse atlas dimensions: '+p.file;resolve(false);return;}entry.ready=true;resolve(true);};
   image.onerror=()=>{entry.error='Unable to load Eclipse sprite: '+p.file;resolve(false);};
   image.src=new URL('./assets/'+p.file+'.png?v=1',import.meta.url).href;
  });return entry.promise;
 })).then(results=>results.every(Boolean));
}
export function eclipsePose(e,t){
 if(e.state==='dead')return (e.age||0)<.22?7:8;
 if(e.flash>0||e.stagger>0)return 6;
 if(e.state==='warn'||e.state==='windup')return 3;
 if(['strike','active','attack'].includes(e.state))return 4;
 if(e.state==='recover')return 5;
 const moving=['patrol','chase','desperation'].includes(e.state)||Math.abs(e.x-(e.prevX??e.x))>.01;
 return moving?(Math.floor(t*(e.type==='riftHound'?10:6))%2)+1:0;
}
export function drawEclipseSprite(c,e,t,alpha=1){
 const boss=e.boss&&e.region===8,p=profiles[boss?'sovereign':e.type];if(!p)return false;
 const entry=entries.get(p.file);if(!entry?.ready){prepareEclipseSprites();return false;}
 const frame=eclipsePose(e,t),row=Math.floor(frame/3),col=frame%3;
 const sx=Math.floor(col*p.width/3),sy=p.rows[row],sw=Math.floor((col+1)*p.width/3)-sx,sh=p.rows[row+1]-sy;
 const scale=e.h/p.reference,a=Math.max(0,Math.min(1,alpha));
 const x=(e.prevX??e.x)+(e.x-(e.prevX??e.x))*a,y=(e.prevY??e.y)+(e.y-(e.prevY??e.y))*a;
 c.save();c.translate(x,y);
 if(e.state==='dead')c.globalAlpha*=Math.max(0,1-Math.max(0,(e.age||0)-.65)/.5);
 // Grounding shadow is separate from the painted body and its attack effects.
 c.save();c.globalAlpha*=e.flying?.18:.27;c.fillStyle='#080719';c.beginPath();c.ellipse(0,e.flying?15:1,e.w*.46,e.flying?5:7,0,0,Math.PI*2);c.fill();c.restore();
 if(boss&&e.phase>1&&e.state!=='dead'){
  c.save();c.globalAlpha*=.5;c.fillStyle=e.phase===3?'#f6d899':'#aff9ff';
  for(let i=0;i<(e.phase===3?10:6);i++){const angle=t*1.5+i*2.4;c.beginPath();c.arc(Math.cos(angle)*e.w*.45,-e.h*.5+Math.sin(angle*1.3)*e.h*.4,2,0,Math.PI*2);c.fill();}c.restore();
 }
 c.save();c.scale((e.face||1)*scale,scale);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
 if(e.protection>0)c.globalAlpha*=.78+.22*Math.sin(t*35)**2;
 // Fixed feet anchors preserve actual height in the authored crouch/fall poses.
 c.drawImage(entry.image,sx,sy,sw,sh,-p.anchor,-(p.feet[row]-sy),sw,sh);c.restore();
 if((e.flash>0||e.stagger>0)&&e.state!=='dead'){c.save();c.strokeStyle='#e7ffff';c.lineWidth=2;for(let i=0;i<5;i++){const angle=i*Math.PI*.4+t*3;c.beginPath();const r=e.w*.35;c.moveTo(Math.cos(angle)*r,-e.h*.55+Math.sin(angle)*r);c.lineTo(Math.cos(angle)*(r+7),-e.h*.55+Math.sin(angle)*(r+7));c.stroke();}c.restore();}
 if(!boss&&!e.summoned&&e.state!=='dead'&&e.level){
  c.save();c.font='bold 13px system-ui';c.textAlign='center';c.lineJoin='round';
  const y=-e.h-19,label='Lv '+e.level;
  c.strokeStyle='#120f28';c.lineWidth=4;c.strokeText(label,0,y);c.fillStyle='#fff3cc';c.fillText(label,0,y);c.restore();
 }
 if(['warn','windup'].includes(e.state)){c.font='bold 24px sans-serif';c.textAlign='center';c.strokeStyle='#121126';c.lineWidth=4;c.strokeText('!',0,-e.h-(boss||e.summoned?20:39));c.fillStyle='#ffe4a6';c.fillText('!',0,-e.h-(boss||e.summoned?20:39));}
 if(!boss&&e.state!=='dead'&&e.hp<e.maxHp){c.fillStyle='#111124';c.fillRect(-e.w/2,-e.h-12,e.w,5);c.fillStyle='#9dedf2';c.fillRect(-e.w/2,-e.h-12,e.w*Math.max(0,e.hp/e.maxHp),5);}
 c.restore();return true;
}
// Warm all four small atlases while the hero/profile screen is displayed.
// Assets load on first Phase 8 render; earlier phases do not download them.
