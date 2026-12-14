import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,decodeSave,LEVEL_CAP,xpForLevel} from '../../core.mjs';
import {monsterXP,maximumHP} from '../../progression.mjs';
import {LocalHeroStore} from '../../saves.mjs';
import {powerUpgradeSnapshot} from '../../power-upgrades.mjs';
import {validateSnapshot} from '../../cloud-validation.mjs';
import {guardPowerSave} from '../../../royale-v3-staging/power-policy.mjs';
import {preparePowerReset} from '../../../royale-v3-staging/power-reset.mjs';
import {LocalSession} from '../../local-coop/session.mjs';
import {EQUIPMENT,activeArmorShopDefinitions} from '../../equipment.mjs';
import {resaleValue} from '../../costume-catalog.mjs';
import {boardIndex,WORLD_REGIONS} from '../../world.mjs';
import {adventurer,fight,singleCast} from '../../../tools/release-build/citadel-trials.mjs';
import {regionPortals} from '../../../royale-v3-staging/gameplay/portal-layout.mjs';
import {guardEconomySave} from '../../../royale-v3-staging/gameplay/economy-save-guard.mjs';
const snap=g=>JSON.parse(g.save());
const ledger=g=>Object.values(g.powers.data.levels).reduce((a,b)=>a+b,g.powers.data.points);
const thresholds=[1,50,90,98,99,100,105,110,115,119,120];
for(const level of thresholds)test('level '+level+' local profile, cloud validation, XP and point conservation',()=>{
 const g=adventurer(level);assert.equal(g.hero.maxHp,100+15*(level-1));assert.equal(ledger(g),level-1);
 assert.equal(g.powers.data.equipped.length,4);
 const cost=xpForLevel(level);g.gainXP(cost-1);
 assert.equal(g.hero.xp,level===120?0:cost-1);
 const s=snap(g),data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 assert(new LocalHeroStore(storage).writeSlot(0,s).ok);
 const restored=new LocalHeroStore(storage).slot(0).snapshot;
 assert.deepEqual(validateSnapshot(restored).powers,{...s.powers,points:g.powers.data.points});
 const next=new Game({save:restored});next.gainXP(7);
 assert.equal(next.hero.level,Math.min(level+1,120));assert.equal(next.hero.xp,level>=119?0:6);
 assert.equal(ledger(next),next.hero.level-1);assert.equal(next.hero.hp,maximumHP(next.hero.level));
 assert.equal(guardPowerSave(s,snap(next)).level,next.hero.level);
 const coins=g.hero.coins;g.defeat();assert.equal(g.lastDefeatPenalty,level===120?0:Math.floor(cost*.02));
 assert.equal(g.hero.level,level);assert.equal(g.hero.coins,coins);assert.equal(ledger(g),level-1);
});
test('one level-99 hero takes the free exit with a Phase 7 win, levels up and spends point 119',()=>{
 const g=adventurer(99,{region:7,x:regionPortals(7).find(p=>p.role==='exit').x});
 g.world.bossVictories.push(7);g.bossProgress.records[7]={wins:1,chest:{state:'legacy',coins:0,roots:0,items:[]}};
 g.hero.coins=0;g.portalPickupGuard=null;g.enterPortal();assert.equal(g.regionId,8);
 g.gainXP(xpForLevel(99)+xpForLevel(100)+27);assert.equal(g.hero.level,101);assert.equal(g.hero.xp,27);
 g.gainXP(10000000);assert.equal(g.hero.level,120);assert.equal(g.hero.xp,0);assert.equal(ledger(g),119);
 assert(g.visitTree());const s=snap(g);assert.equal(powerUpgradeSnapshot(g,s,'fireball').ok,true);
 const spent=powerUpgradeSnapshot(g,s,'roots');assert(spent.ok);assert.equal(spent.snapshot.powers.points,20);
 const reset=preparePowerReset({...spent.snapshot,coins:1500});assert.equal(reset.points,119);assert.equal(reset.snapshot.coins,500);
 assert.equal(reset.snapshot.powers.levels.fireball,0);assert.deepEqual(reset.snapshot.world,s.world);
 assert.throws(()=>guardPowerSave(s,{...s,level:121}));assert.throws(()=>guardPowerSave(s,{...s,xp:1}));
});
test('all original costs and bounded new slope, three board ranges, no unwinnable XP gap',()=>{
 assert.equal(LEVEL_CAP,120);
 for(let level=1;level<=98;level++){
  const n=level-1;assert.equal(xpForLevel(level),Math.round((50+28*n+4*n*n)*(1+3*(Math.max(0,level-69)/29)**2)));
 }
 const game=adventurer(99);
 for(let i=0;i<3;i++){
  const foes=game.enemies.filter(e=>boardIndex(e.spawnX)===i);
  const range=[Math.min(...foes.map(e=>e.level)),Math.max(...foes.map(e=>e.level))];
  assert.deepEqual(range,[100+7*i,106+7*i]);
  for(let l=99+7*i;l<106+7*i;l++){
   assert(xpForLevel(l)>xpForLevel(l-1));
   assert(foes.every(e=>monsterXP(e.citadel.xp,l,e.level)>=2500));
  }
 }
 assert.deepEqual(WORLD_REGIONS.map(r=>r.levels),[[1,10],[11,20],[21,35],[36,50],[51,65],[66,80],[81,99],[100,120]]);
});
test('tiers include nine usable armor families, 25% resale and no stacking on reload',()=>{
 for(const [level,price] of [[100,13000],[110,17000],[120,22000]]){
  const sets=Object.values(EQUIPMENT).filter(d=>d.level===level&&d.shop&&d.part==='chest');assert.equal(sets.length,9);
  for(const d of sets){
   const g=adventurer(level,{set:d.setId});assert.equal(g.hero.coins,55000-price);
   const defs=activeArmorShopDefinitions(d);assert.equal(defs.reduce((a,b)=>a+resaleValue(b),0),price/4);
   assert(g.equipment.defense>0&&g.equipment.defense<=.25);
   const raw=snap(g);assert.deepEqual(validateSnapshot(raw).inventory,raw.inventory);
   assert.equal(decodeSave(JSON.stringify({...raw,level:level-1})),null);
   assert.deepEqual(new Game({save:raw}).equipment,g.equipment);
   if(d.fireballLevels)assert.equal(g.powers.stats('fireball').level,20+level/10);
  }
 }
});
test('mixed co-op shares scaled XP, preserves distinct saves, cap does not block teammate',async()=>{
 for(const levels of [[99,110],[105,120],[119,120]]){
  const saves=[],players=levels.map((level,i)=>{
   const g=adventurer(level);if(i===0)g.hero.xp=xpForLevel(level)-1;
   return {slot:1,profile:{identity:'team'+i,slots:[{slot_number:1,snapshot:snap(g)}],save:async(slot,s)=>{saves[i]=s;}}};
  });
  const session=new LocalSession(players);session.setPaused(false);
  const [a,b]=session.games;assert.equal(a.enemies,b.enemies);
  const foe=a.enemies.find(e=>e.level===117);foe.protection=0;foe.hp=1;a.damageEnemy(foe,9999);
  assert.equal(a.hero.level,levels[0]+1);assert.equal(ledger(a),levels[0]);
  assert.equal(b.hero.xp,levels[1]===120?0:foe.citadel.xp/2);
  for(let i=0;i<2;i++){assert((await session.saveOne(i)).ok);const old=players[i].profile.slots[0].snapshot;
   assert.equal(guardPowerSave(old,saves[i]).level,session.games[i].hero.level);
   assert.equal(decodeSave(JSON.stringify(saves[i])).coins,old.coins+95);}
 }
});
test('legacy Sovereign reward remains 1200 and cannot reopen, fresh reward and XP pay once',()=>{
 const g=adventurer(110);assert(g.enterBoss());for(const e of g.enemies){e.hp=0;e.state='dead';}
 assert(g.completeBoss());assert.equal(g.hero.xp,42000);assert.equal(g.availableChest().coins,3500);
 const old=snap(g);old.bossProgress.records[8].chest.coins=1200;
 const loaded=new Game({save:decodeSave(JSON.stringify(old))});assert(loaded.claimChest());
 const after=snap(loaded);assert.equal(after.coins,old.coins+1200);guardEconomySave(old,after);
 assert.throws(()=>guardEconomySave(after,old));assert(!loaded.claimChest());
});
test('real-time step simulation clears all Sovereign patterns with legal armor and powers',()=>{
 const finale=fight(120),prior=fight(120,true,7);
 assert(finale.won&&prior.won);assert(finale.seconds>prior.seconds);
 assert.deepEqual(new Set(finale.patterns),new Set(['Moon Cleave','Returning Moon','Rift Choir','Crown Exchange','Total Eclipse']));assert(finale.waves>0);assert.equal(fight(120,false).hp,0);
});

test('every offensive power damages a level 120 Warden and retains its cooldown',()=>{
 for(const [id,cooldown] of Object.entries({strength:8,superKick:6,fireball:5,roots:10,whirlwind:12,animalAllies:6,seismicSmash:6})){
  const low=singleCast(99,id),high=singleCast(120,id);
  assert(low[0]&&high[0],id);assert(low[1]>0&&high[1]>low[1],id);
  assert(high[2]>low[2],id);assert.equal(low[3],cooldown);assert.equal(high[3],cooldown);
 }
});
test('armor requirements are checked at purchase and a failed transaction does not spend coins',()=>{
 for(const [level,set,price]of [[100,'riftguard-ordinary',13000],[110,'obsidian-ordinary',17000],[120,'eclipse-ordinary',22000]]){
  for(const [l,coins]of [[level-1,55000],[level,price-1]]){
   const g=adventurer(l);g.hero.coins=coins;assert(g.visitTree());
   const rev=g.costumePreview(set).revision;
   assert(!g.buyCostume(set,{confirmed:true,revision:rev}).ok);assert.equal(g.hero.coins,coins);assert.equal(g.inventory.items.length,0);
  }
 }
});
test('repeat Sovereign wins pay once with no duplicate chest',()=>{
 const g=adventurer(120);const win=()=>{assert(g.enterBoss());for(const e of g.enemies){e.hp=0;e.state='dead';}assert(g.completeBoss());};
 win();assert(g.claimChest());assert(g.leaveBoss('travel')!==false);
 assert(!g.enterBoss());for(let tick=0;tick<310;tick++)g.step(1/60,{});
 const after=g.hero.coins;win();assert.equal(g.hero.coins-after,450);
 assert(!g.claimChest());assert.equal(g.hero.xp,0);assert.equal(g.bossProgress.records[8].wins,2);
});

test('Citadel sprites retain health and warning cues without floating level text',async()=>{
 const {drawEclipseSprite,prepareEclipseSprites}=await import('../sprites.mjs?render-test');
 const original=globalThis.Image;
 try{
  globalThis.Image=class {
   set src(url){
    const dims={hound:[1254,1254],watcher:[1290,1219],warden:[1254,1254],sovereign:[1289,1221]};
    [this.naturalWidth,this.naturalHeight]=dims[new URL(url).pathname.split('/').pop().split('.')[0]];
    this.onload();
   }
  };
  assert(await prepareEclipseSprites());
 }finally{if(original===undefined)delete globalThis.Image;else globalThis.Image=original;}
 for(const [type,level] of [['riftHound',100],['voidEye',110],['eclipseWarden',120]]){
  for(const state of ['patrol','warn','strike','recover','dead']){
   const text=[],bars=[];
   const c=new Proxy({globalAlpha:1,fillText:s=>text.push(s),strokeText:s=>text.push(s),fillRect:(...args)=>bars.push(args)},{get:(obj,k)=>obj[k]??(()=>{})});
   const enemy={type,state,level,x:100,y:200,h:70,w:60,hp:50,maxHp:100,face:1};
   assert(drawEclipseSprite(c,enemy,1));
   assert.deepEqual(text,state==='warn'?['!','!']:[]);
   assert.equal(bars.length,state==='dead'?0:2);
   assert.equal(enemy.level,level);
  }
 }
});
