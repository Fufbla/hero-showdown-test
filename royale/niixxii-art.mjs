const tau = 2*Math.PI;
function ellipse(c,x,y,rx,ry,color) {
  c.fillStyle=color;
  c.beginPath(); c.ellipse(x,y,rx,ry,0,0,tau); c.fill();
}
function glow(c,x,y,r,center,edge="#7b13ff00") {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,center); g.addColorStop(1,edge);
  ellipse(c,x,y,r,r,g);
}
export function eyes(c,points,r=3) {
  c.save();
  for(const [x,y] of points) {
    glow(c,x,y,r*3.2,"#dc67ff");
    ellipse(c,x,y,r*1.4,r,"#8915e9");
    ellipse(c,x,y,r,r*0.58,"#fbb9ff");
    ellipse(c,x,y,r*0.4,r*0.64,"#fffaff");
  }
  c.restore();
}
// Per-cel landmarks for the three Citadel atlases (normalized around the feet).
const iris = {
  riftHound:[[.421,-.713],[.45,-.571],[.408,-.6],[.404,-.321],[.358,-.908],[.362,-.388]],
  eclipseWarden:[[.085,-.804],[.113,-.78],[.156,-.797],[.09,-.77],[.19,-.634],[.142,-.7]],
  voidEye:[[.226,-.49],[.37,-.49],[.33,-.49],[.21,-.44],[.24,-.5],[.25,-.44]]
};
export function citadelEyes(c,e,frame) {
  const [x,y]=iris[e.type]?.[frame] || [.13,-.65];
  const watcher=e.type==="voidEye";
  eyes(c,[[x*e.h,y*e.h]],watcher ? e.h*.1 : Math.max(3,e.h*.032));
  if(watcher) ellipse(c,x*e.h,y*e.h,e.h*.024,e.h*.09,"#ffe1ff");
}
export function aura(c,w,h,t,fast=false) {
  const pulse=.5+.5*Math.sin(t*(fast?18:4)), radius=Math.max(35, w*.64, h*.55);
  c.save(); c.translate(0,-h*.48); c.scale(1,Math.max(.85,h/(radius*1.62)));
  glow(c,0,0,radius*1.7,"#180528e6","#14032200");
  c.globalAlpha=.58+.36*pulse;
  glow(c,0,0,radius*(1.65+.20*pulse),"#eab1ff","#9621fb00");
  for(let i=0; i<15; i++){
    const k=(i*.618+t*.61)%1, side=i%2 ? 1 : -1;
    const x=radius*side*(.56+.48*Math.sin(k*3.14)+.1*Math.sin(t*4+i)), y=radius*(1.05-2.36*k);
    c.globalAlpha=Math.sin(k*Math.PI)*(.68+.32*pulse);
    c.beginPath(); c.moveTo(x,y);
    c.quadraticCurveTo(x-side*radius*.31,y-radius*.12,x+side*radius*.09,y-radius*.59);
    c.quadraticCurveTo(x+side*radius*.09,y-radius*.29,x,y);
    c.fillStyle=i%3===0?"#210637":i%3===1?"#af60ff":"#f1bfff"; c.fill();
    ellipse(c,x+side*4,y-7,1.1,1.7,"#fce4ff");
  }
  c.restore();
}
function wave(c,x,y,f,exit) {
  if(f<0 || f>=1) return;
  c.save(); c.translate(x,y); c.globalAlpha=1-f;
  const r=(exit ? 120 : 94)*(1-(1-f)**3)+2;
  glow(c,0,0,r,"#f5daff");
  c.scale(1,.48);
  for(const [scale,col,width] of [[1,"#6c1ee9",9],[1,"#f7d8ff",2],[.78,"#d88bff",3]]){
    c.strokeStyle=col; c.lineWidth=width*(1-f)+.6;
    c.beginPath(); c.arc(0,0,r*scale,0,tau); c.stroke();
  }
  c.scale(1,1/.48);
  for(let i=0; i<18; i++){
    const a=i*tau/18, d=r*(.46+(i%4)*.17);
    ellipse(c,d*Math.cos(a),d*Math.sin(a),1.4,3,"#e9baff");
  }
  c.restore();
}
function spirit(c,x,y,tx,ty,f) {
  if(f<0||f>1) return;
  c.save();
  for(let i=10;i>=0;i--){
    const u=Math.max(0,f-i*.032), a=x+(tx-x)*u,b=y+(ty-y)*u-Math.sin(u*Math.PI)*48;
    c.globalAlpha=(1-i/11)*Math.min(1,(1-f)*6);
    glow(c,a,b,36-i*2,"#be6aff");
    ellipse(c,a,b,14-i,17-i,"#12051e");
    if(!i) eyes(c,[[-5+a,b],[5+a,b]],3.4);
  }
  c.restore();
}
export function drawExit(c,g,pos) {
  const d=g.spiritExit;
  if(!d) return;
  const dt=g.time-d.time;
  if(dt>.65) return;
  wave(c,d.x,d.y,dt/.65,true);
  spirit(c,d.x,d.y,pos.x,pos.y-45,dt/.36);
}
// Spectral extensions follow the real attack window and reach for bodies
// whose native attacks use claws, horns, teeth or a single floating eye.
function strike(c,g,h,attack,def,height) {
  const kick=attack.kind==="kick", powered=!!attack.power;
  const f=Math.min(1,attack.age/def.startup,Math.max(0,(def.duration-attack.age)/(def.duration-def.startup-def.active)));
  const reach=g.attackBox().w;
  const x=(reach-10)*f, y=-(kick?.31:.55)*Math.min(height,92);
  c.save(); c.translate(x,y); c.globalAlpha=f;
  c.lineCap="round";
  for(let k=-1;k<=1;k++){
    c.beginPath(); c.moveTo(-x,k*6+5); c.quadraticCurveTo(-x*.5,k*12+(kick?11:-6),0,k*3);
    c.strokeStyle=powered?"#fff29f":k?"#a65afa":"#ffedff"; c.lineWidth=k?2:5; c.stroke();
  }
  glow(c,0,0,19, powered?"#fcae42":"#c76bff");
  c.fillStyle="#e7caff"; c.strokeStyle="#5827a6"; c.lineWidth=1.7;
  c.beginPath();
  if(kick){
    c.moveTo(-14,-9); c.lineTo(-3,-10); c.lineTo(-1,-3);
    c.quadraticCurveTo(14,0,11,6); c.lineTo(-9,6);
  } else {
    c.roundRect(-10,-10,19,18,5);
  }
  c.closePath(); c.fill(); c.stroke();
  if(!kick) for(let i=0;i<3;i++) ellipse(c,6,-6+i*5,4,2.2,"#fffaff");
  c.restore();
}
export function drawHost(c,g,h,pos,height,attacks,paint) {
  const s=g.powers.active.niixxii, t=g.time, host=g.enemies.find(e=>e.id===s.hostId && e.possessed);
  if(!host) return;
  const attack=h.attack, def=attack && attacks[attack.kind], cast=h.powerPose || h.castAge<.28;
  let state = h.grounded ? Math.abs(h.vx)>8?"chase":"idle" : "chase", age=s.age;
  if(attack) {
    const u=attack.age;
    state=u<def.startup?"warn":u<def.startup+def.active?"strike":"recover";
    age=state==="warn"?u/def.startup*.52:state==="strike"?(u-def.startup)/def.active*.26:u-def.startup-def.active;
  } else if(cast) { state="strike"; age=h.powerPose?.age ?? h.castAge; }
  const e={...host, state, age, face:attack?.face || h.face, walkCycle:h.cycle*1.6, protection:0,
    flash:0, prevX:0, prevY:0, x:0, y:0, maxHp:host.hp};
  const size=height[e.type]||h.h;
  c.save(); c.translate(pos.x,pos.y);
  if(s.age>.26) aura(c,h.w,size,t,s.duration-s.age<=3);
  if(h.steel || h.flying) {
    c.strokeStyle=h.steel?"#dcf4ff":"#65f9ff"; c.lineWidth=2;
    c.beginPath(); c.ellipse(0,-size/2,h.w*.72,size*.65,0,0,tau); c.stroke();
  }
  c.save();
  if(!h.grounded) { c.translate(0,-size/2); c.rotate(Math.max(-.19,Math.min(.19,h.vy/2500))*e.face); c.translate(0,size/2); }
  if(attack) c.translate(e.face*Math.sin(Math.PI*attack.age/def.duration)*5,0);
  if(s.age>.22) { c.shadowColor="#c469ff"; c.shadowBlur=9; }
  paint(e);
  c.restore();
  if(attack){ c.save(); c.scale(e.face,1); strike(c,g,h,attack,def,size); c.restore(); }
  wave(c,0,-size*.4,(s.age-.24)/.5,false);
  c.restore();
  if(s.age<.32) spirit(c,s.origin.x,s.origin.y-s.origin.h/2,pos.x,pos.y-size*.55,s.age/.32);
}
