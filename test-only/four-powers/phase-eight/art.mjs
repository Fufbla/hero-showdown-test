import {drawPaintedSky,drawPaintedSurface,drawPaintedPortal} from './environment.mjs';
import {drawEclipseSprite} from './sprites.mjs';
const INK='#101125',GOLD='#e7b779',ICE='#9dedf2';
function poly(c,p,fill,stroke){c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.stroke();}}
function oval(c,x,y,rx,ry,color){c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=color;c.fill();}
function line(c,p,color,width=2){c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=color;c.lineWidth=width;c.stroke();}
function crystal(c,x,y,size,color){poly(c,[[x,y-size],[x+size*.55,y],[x,y+size],[x-size*.55,y]],color);line(c,[[x,y-size],[x,y+size]],'#ffffff70',1);}
function spire(c,x,y,h,w,color){poly(c,[[x-w/2,y],[x-w/2,y-h*.67],[x-w*.26,y-h*.67],[x-w*.26,y-h*.85],[x,y-h],[x+w*.26,y-h*.85],[x+w*.26,y-h*.67],[x+w/2,y-h*.67],[x+w/2,y]],color);for(let j=0;j<3;j++){c.fillStyle='#bb91df35';c.fillRect(x-2,y-h*.57+j*23,4,13);}}
export function drawEclipseSky(c,w,h,cx,cy,t,night){if(drawPaintedSky(c,w,h,cx,cy,t,night))return;
 c.save();const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,night?'#100d24':'#171331');g.addColorStop(.6,'#44325f');g.addColorStop(1,'#ad7d88');c.fillStyle=g;c.fillRect(0,0,w,h);
 for(let i=0;i<65;i++){c.globalAlpha=.25+.35*(1+Math.sin(t*.6+i))/2;c.fillStyle=ICE;c.fillRect(((i*173.7-cx*.025)%w+w)%w,(i*73.3)%Math.max(160,h*.65),i%9===0?2:1,2);}c.globalAlpha=1;
 const ex=w*.74-cx*.018,ey=154-cy*.065,halo=c.createRadialGradient(ex,ey,50,ex,ey,182);halo.addColorStop(0,'#ffca8c65');halo.addColorStop(.45,'#bd91ed35');halo.addColorStop(1,'#bd91ed00');c.fillStyle=halo;c.fillRect(ex-182,ey-182,364,364);oval(c,ex,ey,68,68,GOLD);oval(c,ex-3,ey-2,64,64,'#15132d');c.beginPath();c.ellipse(ex,ey,102,24,-.3,0,Math.PI*2);c.strokeStyle='#e7b77950';c.lineWidth=1;c.stroke();
 for(let layer=0;layer<3;layer++){const factor=[.055,.14,.29][layer],spacing=[280,360,480][layer],floor=545+layer*33-cy*factor;for(let i=-2;i<w/spacing+3;i++){const x=i*spacing-((cx*factor)%spacing);spire(c,x,floor,170+(i+7)%3*57,70+layer*22,['#453451','#332c48','#25253e'][layer]);line(c,[[x,floor-70],[x+spacing,floor-83]],['#453451','#332c48','#25253e'][layer],10);}}
 const fx=w*.46-cx*.08,fy=470-cy*.09;poly(c,[[fx-170,fy],[fx+170,fy],[fx+102,fy+38],[fx+12,fy+91],[fx-64,fy+52]],'#242039');for(let i=0;i<4;i++)spire(c,fx-110+i*72,fy,130+(i%2)*66,55,'#29223e');
 for(let i=0;i<8;i++)crystal(c,((i*281-cx*.13)% (w+160)+w+160)%(w+160)-80,290+(i*97)%250+Math.sin(t*.5+i)*9-cy*.1,9+i%3*3,'#a1d7e940');
 for(let i=0;i<18;i++){c.globalAlpha=.3;oval(c,((i*139+t*6-cx*.22)%(w+80)+w+80)%(w+80),h*.3+(i*71)%(h*.7),2,2,ICE);}c.restore();
}
export function drawEclipseSurface(c,s,t=0){if(drawPaintedSurface(c,s,t))return;c.save();const g=c.createLinearGradient(0,s.y,0,s.y+s.h);g.addColorStop(0,'#4c4668');g.addColorStop(1,'#191b30');c.fillStyle=g;c.fillRect(s.x,s.y,s.w,s.h);c.fillStyle='#756b8c';c.fillRect(s.x,s.y,s.w,11);c.fillStyle=ICE;c.fillRect(s.x,s.y,s.w,3);for(let x=s.x+25;x<s.x+s.w;x+=78){line(c,[[x,s.y+12],[x+9,s.y+27],[x-5,s.y+47]],'#b6a1cd28',1);if(s.oneWay)crystal(c,x,s.y+16,4,GOLD);}if(s.oneWay)poly(c,[[s.x+8,s.y+s.h],[s.x+s.w-8,s.y+s.h],[s.x+s.w*.76,s.y+s.h+16],[s.x+s.w*.42,s.y+s.h+29]],'#24213a');else{for(let x=s.x+45;x<s.x+s.w;x+=210)line(c,[[x,s.y+24],[x+22,s.y+58],[x+10,s.y+80],[x+38,s.y+111]],'#a591eb40',2);}c.restore();}
function knight(c,t,attack,boss){
 if(boss)poly(c,[[-26,-85],[-48,-15],[-40,0],[35,0],[22,-85]],'#653e83');
 for(const side of [-1,1]){const step=Math.sin(t*5)*4*side;poly(c,[[side*8,-40],[side*20,-38],[side*23+step,-3],[side*5+step,-3]],'#393b55', '#8e86ac');poly(c,[[side*5+step,-7],[side*23+step,-7],[side*27+step,0],[side*3+step,0]],'#171c30');}
 poly(c,[[-23,-85],[23,-85],[18,-39],[-17,-39]],'#55506e','#a49bbb');poly(c,[[-21,-82],[0,-69],[21,-82],[15,-53],[0,-43],[-15,-53]],'#292e48');crystal(c,0,-65,12,ICE);
 for(const side of [-1,1])poly(c,[[side*18,-87],[side*35,-82],[side*31,-67],[side*17,-74]],'#6d6287','#b4a1c5');
 poly(c,[[-15,-108],[15,-108],[18,-89],[0,-79],[-18,-89]],'#32344f','#988bac');line(c,[[-11,-94],[-2,-92]],ICE,3);line(c,[[2,-92],[11,-94]],ICE,3);
 if(boss){poly(c,[[-19,-106],[-23,-123],[-9,-114],[0,-132],[9,-114],[23,-123],[19,-106]],GOLD);c.beginPath();c.ellipse(0,-99,39,39,0,0,Math.PI*2);c.strokeStyle='#e7b77980';c.lineWidth=2;c.stroke();}else{poly(c,[[-14,-105],[-23,-118],[-22,-98]],'#8e7ca9');poly(c,[[14,-105],[23,-118],[22,-98]],'#8e7ca9');poly(c,[[-28,-69],[-49,-65],[-46,-30],[-31,-22],[-21,-40]],'#434361',ICE);crystal(c,-35,-49,9,'#8d77b7');}
 c.save();c.translate(29,-77);c.rotate(attack?-.8:Math.sin(t*2)*.06);line(c,[[0,0],[6,27]],'#82718f',11);line(c,[[6,27],[12,-16]],GOLD,4);if(boss){poly(c,[[6,-12],[10,-76],[19,-12]],ICE);line(c,[[0,-13],[24,-13]],GOLD,4);}else crystal(c,13,-21,16,'#ac98ce');c.restore();
}
export function drawEclipseEnemy(c,e,t,alpha=1){
 if(drawEclipseSprite(c,e,t,alpha))return true;
 const boss=e.boss&&e.region===8;if(!boss&&!['riftHound','voidEye','eclipseWarden'].includes(e.type))return false;
 c.save();const x=(e.prevX??e.x)+(e.x-(e.prevX??e.x))*alpha,y=(e.prevY??e.y)+(e.y-(e.prevY??e.y))*alpha;c.translate(x,y);if(e.state==='dead'){c.globalAlpha=Math.max(0,1-(e.age??0)/1.1);c.rotate(.35);}else if(e.protection>0)c.globalAlpha=.65;
 c.save();c.scale(e.face||1,1);const attack=e.state==='windup'||e.state==='attack';
 if(boss||e.type==='eclipseWarden'){const scale=e.h/112;c.scale(scale,scale);knight(c,t,attack,boss);}
 else if(e.type==='riftHound'){
 for(let i=0;i<4;i++){const x=-22+i*15,step=Math.sin(t*9+i)*7;line(c,[[x,-23],[x+step,-12],[x+step-5,0]],i%2?'#624b83':'#a17abd',7);}
 poly(c,[[-29,-31],[-20,-47],[16,-44],[29,-29],[14,-16],[-20,-18]],'#825ba4','#bca0d7');for(let i=0;i<4;i++)crystal(c,-18+i*10,-45,9,ICE);poly(c,[[17,-43],[26,-57],[28,-43],[42,-32],[38,-24],[21,-27]],'#ae87ca');line(c,[[28,-36],[34,-34]],ICE,3);poly(c,[[34,-25],[32,-16],[28,-25]],'#f6e4dc');line(c,[[-27,-31],[-43,-41],[-44,-54]],'#a37bc6',6);crystal(c,-44,-54,8,ICE);
 }else{const bob=Math.sin(t*3)*4;c.translate(0,bob);for(let i=-1;i<=1;i++)line(c,[[i*12,-30],[i*19+Math.sin(t*3+i)*8,-15],[i*15+Math.cos(t*3+i)*8,-1]],'#9c7acb',4);poly(c,[[-18,-49],[-39,-65],[-31,-37],[-17,-28]],'#7d66a0');poly(c,[[18,-49],[39,-65],[31,-37],[17,-28]],'#7d66a0');oval(c,0,-43,25,23,'#c1e2e7');oval(c,5,-43,14,16,'#8f63bb');oval(c,9,-43,5,12,INK);oval(c,10,-49,3,4,'#fff');c.beginPath();c.ellipse(0,-43,34,15,-.35,0,Math.PI*2);c.strokeStyle=GOLD;c.lineWidth=2;c.stroke();for(let i=0;i<4;i++)crystal(c,Math.cos(t+i*Math.PI/2)*33,-43+Math.sin(t+i*Math.PI/2)*25,4,ICE);}
 c.restore();if(e.state==='windup'){c.font='bold 24px sans-serif';c.textAlign='center';c.fillStyle=GOLD;c.fillText('!',0,-e.h-22);}if(!boss&&e.state!=='dead'&&e.hp<e.maxHp){c.fillStyle=INK;c.fillRect(-e.w/2,-e.h-13,e.w,5);c.fillStyle=ICE;c.fillRect(-e.w/2,-e.h-13,e.w*Math.max(0,e.hp/e.maxHp),5);}c.restore();return true;
}
export function drawEclipsePortal(c,x,y,t,label,kind){if(drawPaintedPortal(c,x,y,t,label,kind))return;c.save();c.translate(x,y);oval(c,0,-60,32,58,'#16132ae8');const g=c.createRadialGradient(0,-60,3,0,-60,54);g.addColorStop(0,'#aa77e6aa');g.addColorStop(1,'#35244800');c.fillStyle=g;c.fillRect(-54,-114,108,108);for(let i=0;i<3;i++){c.beginPath();c.ellipse(0,-60,26+i*5,47+i*6,Math.sin(t*.4+i)*.1,t*(i%2?1:-1)+i,t*(i%2?1:-1)+i+4.6);c.strokeStyle=i===2?GOLD:ICE;c.lineWidth=2;c.stroke();}crystal(c,-39,-44,24,'#8a78ad');crystal(c,39,-44,24,'#8a78ad');crystal(c,0,-125,10,GOLD);c.font='bold 11px sans-serif';c.textAlign='center';c.lineWidth=4;c.strokeStyle=INK;c.strokeText(label,0,-145);c.fillStyle=ICE;c.fillText(label,0,-145);c.restore();}
