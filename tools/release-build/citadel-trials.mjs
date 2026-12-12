import {Game,STEP,decodeSave,xpForLevel} from '../../royale/core.mjs';
import {maximumHP} from '../../royale/progression.mjs';
import {normalizePowers} from '../../royale/powers.mjs';
import assert from 'node:assert/strict';
export function adventurer(level,{set,region=8,x,powers=['fireball','animalAllies','seismicSmash','steel']}={}){
 const game=new Game();
 Object.assign(game.hero,{level,hp:maximumHP(level),maxHp:maximumHP(level),coins:55000});
 game.powers.data=normalizePowers(null,level);
 game.loadRegion(region,{x,checkpoint:true});
 game.healthRoots=10;
 assert(game.visitTree());
 for(const id of [...powers,'speed']){
  const n=Math.min(20,game.powers.data.points);
  if(n)assert(game.upgradePower(id,n).ok);
 }
 game.powers.data.equipped=powers.map(id=>game.powers.data.levels[id]?id:null);
 if(set){
  const q=game.costumePreview(set);
  const result=game.buyCostume(set,{confirmed:true,revision:q.revision});
  assert(result.ok,result.error);assert(game.equipItem(result.items[0].uid));
 }
 assert(game.leaveTree());game.paused=false;
 return new Game({save:decodeSave(game.save())});
}
// Only ordinary controls and healing. No edits to protection, health, enemy AI or cooldowns.
export function fight(level,smart=true,region=8,set=level===120?'eclipse-ordinary':'vanguard-ordinary'){
 const g=adventurer(level,{set,region,x:5840});g.started=true;
 assert(g.enterBoss());let frame=0,hits=0,patterns=new Set(),waves=0;
 const boss=g.arenaScene.boss;
 for(;frame<60*180&&!g.hero.dead&&g.bossEncounter;frame++){
  const h=g.hero,b=boss.hp>0?boss:g.enemies.find(e=>e.hp>0)||boss;
  const gap=b.x-h.x,d=Math.abs(gap),facing=h.face===Math.sign(gap);
  const imminent=boss.state==='windup'&&boss.attack.warning-boss.age<.26;
  if(boss.attack)patterns.add(boss.attack.kind);
  waves=Math.max(waves,g.bossEncounter.waves);
  if(smart&&h.hp<h.maxHp*.63&&g.healthRoots)g.useHealthRoot();
  g.step(STEP,{move:smart&&(d>52||!facing)?Math.sign(gap):0,run:true,
   jump:smart&&imminent&&h.grounded&&['sweep','wave','projectile'].includes(boss.attack.shape),
   kickHeld:smart&&d<75,powers:smart?[facing&&d<510,d<=230,d<151,imminent]:[]});
  hits+=g.drain().filter(e=>e.type==='hurt').length;
 }
 return {level,region,smart,won:g.arenaScene?.cleared===true,hits,waves,patterns:[...patterns],seconds:+(frame*STEP).toFixed(2),hp:Math.round(g.hero.hp),bossHP:Math.round(boss.hp),roots:10-g.healthRoots};
}

 // Measure a single rank-20 activation. Keep the Warden in reach and remove crowd interference.
export function singleCast(level,id){
 const g=adventurer(level,{powers:[id,...['fireball','roots','steel','seismicSmash'].filter(p=>p!==id)].slice(0,4)});
 g.started=true;
 const e=g.enemies.find(e=>e.level===120&&!e.flying);
 g.enemies=[e]; Object.assign(e,{x:625,y:600,spawnX:625,hp:e.maxHp,protection:0,stun:10});
 Object.assign(g.hero,{x:574,y:600,grounded:true,face:1});
 const stats=g.powers.stats(id);
 const cast=g.powers.activate(id);
 for(let i=0;i<390&&e.hp>0;i++)g.step(STEP,{});
 return [cast,Math.round(e.maxHp-e.hp),Math.round(stats.damage),stats.cooldown,g.hero.hp];
}
