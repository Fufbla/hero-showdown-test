import {drawChampion,drawAttacks,skyLayer,stageSurface} from '../../royale/encounters/performance.mjs';
import {eyes as spiritEyes,drawHost,drawExit} from '../../royale/niixxii-art.mjs';
import {drawEclipseEnemy} from '../../royale/phase-eight/art.mjs';
import {costumeForState} from '../costumes/catalog.mjs';
import {outfitTrial} from '../costumes/trial.mjs';
import {costumeSprites} from '../costumes/engine.mjs';
// Generated staging renderer; original renderer remains unchanged.
import {kingJamesSprites} from './outfit-engine.mjs?v=outfits-1';
import {kingJamesFX} from './motion-fx.mjs';
import {kingJamesAttackFX} from './attack-fx.mjs';
import {drawBossShot} from '../../royale/boss-effects.mjs';
import {stableTouchScale} from '../../royale/landscape-layout.mjs';
import {EnvironmentArt} from '../../royale/environment-art.mjs';
import {MonsterAtlas,MONSTER_HEIGHT} from '../../royale/monster-art.mjs';
import {CapeCloth} from '../../royale/cape.mjs';
import {trackCamera,inView} from '../../royale/camera.mjs';
import { drawLegendarySky, drawLegendaryWorld, drawMergeWorld } from '../../royale/legendary-art.mjs';
import { BossArt } from '../../royale/boss-art.mjs';
import { drawArena } from '../../royale/boss-ui.mjs';
import { worldLandmarks } from '../../royale/world-art.mjs';
import { drawPowerWorld, drawPowerHero } from '../../royale/power-art.mjs';
import { SURFACES, WORLD_WIDTH, CAMPS, TYPES } from '../../royale/world.mjs';
import { clamp, ATTACKS } from '../../royale/core.mjs';
import { drawHero } from '../../royale/hero-art.mjs';
import {poseFor} from '../../royale/style-c-rig.mjs';
import {v2GeneratedSprites} from '../../royale/v2-sprites/runtime.mjs';
import {approvedMotionSprites} from '../../royale/v2-sprites/approved-motion.mjs';
import {drawV2PowerPreview} from '../../royale/v2-sprites/power-preview.mjs';
import {drawSteelSilhouette} from '../../royale/v2-sprites/steel-silhouette.mjs';
import {universalPowerStates,drawUniversalPowerFX} from '../../royale/v2-sprites/universal-power-fx.mjs';
import {drawHeroPowerOverlays,heroPowerOverlayStates} from '../../royale/v2-sprites/hero-power-overlays.mjs';
import {clothingRuntime} from '../../royale/cosmetics/runtime.mjs';
export { drawHero } from '../../royale/hero-art.mjs';
const PI = Math.PI;
const OUTLINE = '#183c43';
function path(c, points, fill, stroke = OUTLINE, width = 2) {
  c.beginPath(); points.forEach(([x,y], i) => i ? c.lineTo(x,y) : c.moveTo(x,y)); c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
}
function oval(c,x,y,rx,ry,fill,stroke=null,width=2) {
  c.beginPath(); c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,PI*2); c.fillStyle=fill;c.fill(); if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
}
function line(c,points,color,width=2) {c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.stroke();}
function limb(c,points,color,width) {line(c,points,OUTLINE,width+4);line(c,points,color,width);}
function round(c,x,y,w,h,r,color) {c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();}
const lerp=(a,b,t)=>a+(b-a)*t;
export class Renderer {
  constructor(canvas) {
    this.environment=new EnvironmentArt();this.monsterAtlas=new MonsterAtlas();this.cloth=new CapeCloth();this.bossArt=new BossArt();this.canvas=canvas;this.c=canvas.getContext('2d',{alpha:false});this.camera=0;this.cameraY=0;this.particles=Array.from({length:96},()=>({life:0}));this.particleCursor=0;this.width=1280;this.height=720;this.v2SpriteTest=false;
    this.resize();this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(canvas);
  }
  resize(){const r=this.canvas.getBoundingClientRect();if(!r.width||!r.height)return;this.dpr=Math.min(window.devicePixelRatio||1,2);if(this.arenaLimit)this.dpr=Math.min(this.dpr,Math.sqrt(this.arenaLimit/(r.width*r.height)));const w=Math.round(r.width*this.dpr),h=Math.round(r.height*this.dpr);if(this.canvas.width!==w)this.canvas.width=w;if(this.canvas.height!==h)this.canvas.height=h;const compact=window.matchMedia?.('(pointer:coarse)').matches||document.body?.classList.contains('force-touch')||Math.min(window.innerWidth||1280,window.innerHeight||720)<=600;if(compact){this.touchScale=stableTouchScale(r.width,r.height);this.scale=this.touchScale;this.height=r.height/this.scale;}else{this.height=720;this.scale=r.height/720;}this.width=r.width/this.scale;}
  destroy(){this.observer.disconnect();this.clearParticles();this.monsterAtlas.destroy();}
  clearParticles(){for(const p of this.particles)p.life=0;this.particleCursor=0;}
  event(e){if(['hit','reward','jump','land','level','spawn'].includes(e.type)){const count=e.type==='level'?26:e.type==='reward'?12:e.type==='hit'?9:6;for(let i=0;i<count;i++){const a=i/count*PI*2;Object.assign(this.particles[this.particleCursor++%96],{x:e.x??0,y:e.y??0,vx:Math.cos(a)*(35+i*6),vy:-40-Math.abs(Math.sin(a))*100,life:.5+i*.02,max:.5+i*.02,color:e.type==='reward'?'#ffe19b':e.type==='hit'?'#fffbe1':'#c8f3d1',size:e.type==='reward'?4:3});}}}
  palm(x,y,scale,t){const c=this.c;c.save();c.translate(x,y);c.scale(scale,scale);line(c,[[0,0],[-11,-64],[-9,-125],[4,-180]],'#a77e50',16);line(c,[[-4,-5],[-15,-65],[-12,-121],[1,-178]],'#d3ae6e',5);for(let i=0;i<6;i++){const a=(i/5)*PI+PI;const ex=Math.cos(a)*96,ey=-175+Math.sin(a)*48+Math.sin(t+i)*3;c.beginPath();c.moveTo(4,-179);c.quadraticCurveTo(ex*.4,-235,ex,ey);c.quadraticCurveTo(ex*.5,-187,4,-179);c.fillStyle=i%2?'#328b73':'#247c66';c.fill();}oval(c,2,-174,9,7,'#8b643d');c.restore();}
  lighthouse(x,y,s=1){const c=this.c;c.save();c.translate(x,y);c.scale(s,s);path(c,[[-30,0],[-20,-160],[20,-160],[30,0]],'#faf0cd','#4b7473',3);path(c,[[-25,-70],[-23,-100],[23,-100],[25,-70]],'#d57c61',null);round(c,-25,-182,50,28,3,'#315a66');round(c,-18,-178,36,20,1,'#ffd993');path(c,[[-35,-184],[0,-208],[35,-184]],'#b56950','#3b5b60',2);round(c,-8,-30,16,30,4,'#325e69');line(c,[[-35,-150],[35,-150]],'#406a70',5);c.restore();}
  terrain(surface){this.environment.surface(this.c,surface,this.regionTheme);}
  enemy(e,t,alpha){if(e.boss&&e.type.startsWith('boss-')){drawChampion(this.c,e,t,alpha);return;}
    if(drawEclipseEnemy(this.c,e,t,alpha))return;
    const dead=e.state==='dead',fade=Math.min(1,(e.deadAge||0)/.55);if(dead&&fade>=1)return;
    if(e.legendaryHelper){if(dead)return;this.bossArt.step(e,t,0);this.bossArt.draw(this.c,e,{time:t,alpha});const x=lerp(e.prevX,e.x,alpha),y=lerp(e.prevY,e.y,alpha);round(this.c,x-25,y-e.h-13,50,5,3,'#203329');round(this.c,x-24,y-e.h-12,48*e.hp/e.maxHp,3,2,'#b8e887');return;}
    const c=this.c,x=lerp(e.prevX,e.x,alpha),y=lerp(e.prevY,e.y,alpha),height=MONSTER_HEIGHT[e.type]||e.h;
    oval(c,x,y+1,e.w*.56,4,'#152b4438');c.save();c.translate(x,y);c.scale(e.face,1);
    if(e.lifted){c.translate(0,-e.h/2);c.rotate(t*7+e.id);c.translate(0,e.h/2);}
    if(dead){c.globalAlpha=1-fade;if(!this.monsterAtlas.hasAnimation(e.type)){c.scale(1+fade*.15,1-fade*.8);c.rotate(-fade*.25);}}
    else if(e.protection>0)c.globalAlpha=.65;
    if(e.flash>0)c.translate(-Math.sin(e.flash/.12*Math.PI)*2,0);
    this.monsterAtlas.draw(c,e,t,this.night);c.restore();if(dead)return;
    round(c,x-27,y-height-12,54,6,3,'#112735');round(c,x-26,y-height-11,52*e.hp/e.maxHp,4,2,e.desperate?'#f5ba78':'#b8e887');
    if(e.state==='warn'){oval(c,x,y-height-29,9,10,'#ffe4a0');c.fillStyle='#774b31';c.font='bold 15px sans-serif';c.textAlign='center';c.fillText('!',x,y-height-24);line(c,[[x-30,y+5],[x+30,y+5]],'#f8c87b',2);}
    if(e.state==='strike')line(c,[[x+e.face*24,y-28],[x+e.face*42,y-20],[x+e.face*31,y-8]],'#fff2c8',2);
  }
  // Shared solo/co-op presentation; the caller owns the world camera.
  drawPlayer(game,alpha,dt,{cloth=this.cloth}={}){const savedCostume=costumeForState(game.cosmetics,game.look),costume=this.prototypeSession?outfitTrial.selected(savedCostume):savedCostume;const c=this.c,h=game.hero,t=game.time;
    const attackPresentation=this.prototypeSession&&!game.powers.active.niixxii&&!costume&&kingJamesSprites.selected(game.look)&&kingJamesAttackFX.ready;
    if(attackPresentation){drawPowerWorld(c,{...game,powers:{...game.powers,projectiles:[]}});kingJamesAttackFX.world(c,game);}else drawPowerWorld(c,game);
    drawMergeWorld(c,game);
    const pos=globalThis.HealthiaMotionCore?.renderPosition({x:h.prevX,y:h.prevY,face:h.prevFace},{x:h.x,y:h.y,face:h.face},alpha,h.dead)||{x:lerp(h.prevX,h.x,alpha),y:lerp(h.prevY,h.y,alpha)};
    let visualHero={...h,cycle:h.cycle-(1-alpha)*Math.abs(h.x-h.prevX)/52,attack:h.attack?{...h.attack,age:Math.max(0,h.attack.age-(1-alpha)/60*game.powers.attackRate)}:null};
    if(game.powers.active.niixxii){
      drawHost(c,game,visualHero,pos,MONSTER_HEIGHT,ATTACKS,e=>{
        if(drawEclipseEnemy(c,e,t,1))return;
        if(e.legendaryHelper){
          this.bossArt.step(e,t,0);this.bossArt.draw(c,e,{time:t,alpha:1});
          spiritEyes(c,[[e.face*9,-e.h*.72]],3);return;
        }
        c.save();c.scale(e.face,1);this.monsterAtlas.draw(c,e,t,false);c.restore();
      });
      return pos;
    }
    drawExit(c,game,pos);
    if(h.dead&&!h.grounded){
      const floor=Math.min(...game.surfaces.filter(s=>h.x+h.w/2>s.x&&h.x-h.w/2<s.x+s.w&&s.y>=h.y).map(s=>s.y));
      pos.y=Math.min(floor,h.y+520*h.defeatAge*h.defeatAge);visualHero={...h,grounded:pos.y>=floor};
    }
    oval(c,pos.x,pos.y+2,24,5,'#284f4b2f');
    // Only the 0000000000 sandbox can enable the generated atlas renderer.
    // Every other hero continues through the original Style C renderer.
    // Attach a read-only view of active powers only for the isolated sprite test.
    const spriteHero=this.v2SpriteTest?{...visualHero,v2Active:game.powers?.active}:visualHero;
    // Preserve the detailed full-body character captured in the Nov 10 4:48 PM
    // recording. The V2 test hero uses the original illustrated atlas for
    // idle, walking, running, jumping and double-jumping. Do not substitute
    // the articulated Style C body for ordinary movement.
    // Later approved illustrations remain available for actual power casts.
    // This changes artwork selection ONLY; simulation and cloud heroes are
    // intentionally untouched.
    const active=game.powers?.active||{};
    const prototype=this.prototypeSession&&!costume&&kingJamesSprites.selected(game.look);
    const steelMode=(this.v2SpriteTest||!!prototype)&&!!spriteHero.steel;
    const universalFX=(this.v2SpriteTest||!!prototype)&&universalPowerStates(game,spriteHero).length>0;
    const wrappingPower=heroPowerOverlayStates(game).length>0||universalFX||steelMode;
    // No full-character storyboard for abilities. Original user-approved
    // blue-cape body remains alive under six universal power effects.
    // Villain Merge retains its separate approved art until its own VFX pass.
    const specialArt=this.v2SpriteTest&&!!(
      game.legendary?.active&&(game.mergeEffects?.length||game.mergeShots?.length)
    );
    const approved=!wrappingPower&&!!specialArt&&approvedMotionSprites.draw(c,pos.x,pos.y,spriteHero,game,1);
    // Back effects -> existing hero OR anonymous chrome figure -> front effects.
    // This keeps the power artwork independent of costume, face and hairstyle.
    drawHeroPowerOverlays(c,game,pos,t,'back');
    if(prototype)kingJamesFX.draw(c,game,pos,t,'back',spriteHero,kingJamesSprites);else if(this.v2SpriteTest)drawUniversalPowerFX(c,game,pos,t,'back',spriteHero);
    const costumeBody=costume&&costumeSprites.draw(c,pos.x,pos.y,game.look,spriteHero,t,{id:costume.id,owner:game.hero});
    const fullBody=costumeBody||prototype&&kingJamesSprites.draw(c,pos.x,pos.y,game.look,{...visualHero,v2Active:game.powers?.active},t,{owner:game.hero});
    const generated=!!fullBody||!steelMode&&(approved||(this.v2SpriteTest&&v2GeneratedSprites.draw(c,pos.x,pos.y,spriteHero,t,1)));
    const pose=fullBody||(generated||steelMode?poseFor(game.look,visualHero,t,'game'):
      drawHero(c,pos.x,pos.y,game.look,visualHero,t,1,{
        outfit:game.visualOutfit(),clothing:clothingRuntime.layers(game.cosmetics,game.look),
        cloth,dt:game.paused?0:dt
      }));
    if(fullBody){Object.assign(this.canvas.dataset,{motionFx:JSON.stringify(kingJamesFX.lastStats),attackFx:JSON.stringify([...kingJamesAttackFX.seen]),powerPolicy:String(game.powers.data.movementPolicy?.version||0)});const f=costumeBody?costumeSprites.lastFrame:kingJamesSprites.lastFrame;this.steelSeen??=new Set();if(f.outfit==='steel-universal')this.steelSeen.add(f.state+':'+f.frame+':'+f.direction);this.canvas.dataset.steelSeen=JSON.stringify([...this.steelSeen]);this.spriteSeen??=new Set();this.spriteSeen.add(f.state+':'+f.frame+':'+f.direction);Object.assign(this.canvas.dataset,{outfit:f.outfit,spriteState:f.state,spriteFrame:String(f.frame),spriteDirection:String(f.direction),spriteSeen:[...this.spriteSeen].join(',')});}else{delete this.canvas.dataset.outfit;delete this.canvas.dataset.spriteState;delete this.canvas.dataset.spriteFrame;delete this.canvas.dataset.spriteDirection;}
    if(steelMode&&!fullBody)drawSteelSilhouette(c,game,pos,t,spriteHero);
    if((!prototype||!steelMode)&&!(attackPresentation&&h.attack?.power==='strength'))drawPowerHero(c,game,pos,pose);
    if(attackPresentation)kingJamesAttackFX.hero(c,game,pos,visualHero);
    drawHeroPowerOverlays(c,game,pos,t,'front');
    if(prototype)kingJamesFX.draw(c,game,pos,t,'front',spriteHero,kingJamesSprites);else if(this.v2SpriteTest)drawUniversalPowerFX(c,game,pos,t,'front',spriteHero);
    // Do not re-paint previous full-body Steel or duplicate power previews.
    // Existing projectile and hit effects are still painted by game systems.
    if(!(prototype&&steelMode)&&!(fullBody&&!h.attack?.power)&&!(attackPresentation&&h.attack?.power==='strength')&&h.attack&&h.attack.power!=='superKick'){const a=h.attack,d=ATTACKS[a.kind];if(a.age>=d.startup&&a.age<d.startup+d.active){c.save();c.translate(h.x,h.y-43);c.scale(a.face,1);c.strokeStyle='#fff7d8c9';c.lineWidth=3;c.beginPath();c.arc(24,-8,a.kind==='kick'?48:35,-.7,.7);c.stroke();c.restore();}}
    return pos;
  }
  draw(game,alpha,dt){const c=this.c,h=game.hero,t=game.time;
    // Keep world geometry and HUD at their original scale. If drawing falls behind
    // for sustained frames, adapt just the canvas backing store for this arena.
    if(game.arenaScene) {
      const tick=performance.now(),delta=tick-(this.arenaTick||tick);
      this.arenaTick=tick;
      if(delta>0&&delta<240&&!game.paused){
        this.slowFrames=delta>30?(this.slowFrames||0)+1:Math.max(0,(this.slowFrames||0)-.45);
        if(this.slowFrames>=7&&this.canvas.width*this.canvas.height>435000){
          this.arenaLimit=360000;this.slowFrames=0;this.resize();
        }
      }
    }else if(this.arenaTick){
      this.arenaTick=0;this.slowFrames=0;this.combatSky=null;
      if(this.arenaLimit){this.arenaLimit=0;this.resize()}
    }
    this.regionTheme=game.getRegion();this.night=game.clock().night;if(this.spriteRegion!==game.regionId){this.spriteRegion=game.regionId;this.monsterAtlas.preload(game.regionId);}
    const scene=`${game.regionId}:${game.arenaScene?.id||game.arenaScene?.region||'world'}`;
    const camera=trackCamera({x:this.camera,y:this.cameraY},h,this.width,this.height,dt,{worldWidth:game.arenaScene?1880:WORLD_WIDTH,arena:!!game.arenaScene,reset:this.scene!==scene});
    if(game.arenaScene?.boss?.hp>0){
      const b=game.arenaScene.boss;
      const center=h.x+Math.max(-this.width*.27,Math.min(this.width*.27,(b.x-h.x)*.5));
      const goal=Math.min(Math.max(0,1830-this.width), Math.max(0,center-this.width/2));
      camera.x=this.scene===scene?this.camera+(goal-this.camera)*(1-Math.exp(-7*dt)):goal;
    }
    this.scene=scene;this.camera=camera.x;this.cameraY=camera.y;
    const visible=(x,y,w,h)=>inView(x,y,w,h,camera,this.width,this.height);
    c.setTransform(this.dpr*this.scale,0,0,this.dpr*this.scale,0,0);c.save();c.scale(1,this.height/720);if(game.arenaScene)skyLayer(this,game,drawLegendarySky);else this.environment.sky(c,game.getRegion(),this.width,720,this.camera,this.cameraY,t,this.night);c.restore();
    c.save();c.translate(-this.camera,-this.cameraY);
    if(!game.arenaScene&&!this.environment.illustrated.ready(this.regionTheme)&&game.regionId===1)for(const x of [40,330,1350,1860,2720,2990,3980,4550,5430,6080]){if(x>this.camera-150&&x<this.camera+this.width+150)this.palm(x,600,.7+(x%3)*.11,t);}
    if(!game.arenaScene&&!this.environment.illustrated.ready(this.regionTheme)&&game.regionId===1&&5750>this.camera-100&&5750<this.camera+this.width+100)this.lighthouse(5750,600,.9);
    for(const s of game.surfaces)if(visible(s.x,s.y,s.w,s.h+80)){if(game.arenaScene)stageSurface(this,s);else this.terrain(s);}
    if(!game.arenaScene){worldLandmarks(c,game,this.camera,this.width);}else{drawArena(c,game);if(game.arenaScene.legendary)drawLegendaryWorld(c,game);}
    for(const shot of game.enemyShots){if(!visible(shot.x-12,shot.y-12,24,24))continue;if(drawBossShot(c,shot,t))continue;oval(c,shot.x,shot.y,7,5,shot.color,'#283b43',2);line(c,[[shot.x-shot.vx*.025,shot.y-shot.vy*.025],[shot.x,shot.y]],'#eadcac',2);}
    for(const e of game.enemies){if(e.possessed)continue;const vw=e.boss||e.legendaryHelper?e.w:Math.max(e.w,192),vh=e.boss||e.legendaryHelper?e.h:Math.max(e.h,MONSTER_HEIGHT[e.type]||e.h);if(visible(e.x-vw/2,e.y-vh-40,vw,vh+50))this.enemy(e,t,alpha);}
    if(game.arenaScene)drawAttacks(c,game.arenaScene.boss,t);
    this.drawPlayer(game,alpha,dt);
    for(const p of this.particles){if(p.life<=0)continue;if(!game.paused){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=210*dt;}c.globalAlpha=Math.max(0,p.life/p.max);oval(c,p.x,p.y,p.size,p.size,p.color);}c.globalAlpha=1;
    // Small foreground details give continuous ground a readable silhouette.
    for(let x=65;game.regionId!==8&&!game.arenaScene&&!this.environment.illustrated.ready(this.regionTheme)&&x<WORLD_WIDTH;x+=190){if(x<this.camera-60||x>this.camera+this.width+60)continue;const surface=SURFACES.find(s=>!s.oneWay&&s.kind==='sand'&&x>s.x+20&&x<s.x+s.w-20);if(!surface)continue;const y=surface.y+8;for(let i=0;i<5;i++)line(c,[[x+i*3,y],[x-8+i*6,y-14-(i%2)*10]],'#448d67',2);if(x%3===0)oval(c,x+25,y+4,7,3,'#fff1cb');}
    c.restore();
  }
}
