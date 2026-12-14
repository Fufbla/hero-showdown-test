import test from 'node:test';
import assert from 'node:assert/strict';
import {POWER_IDS,POWER_CAP,normalizePowers,powerStats,attackRate} from '../powers.mjs';
import {Game,STEP,decodeSave} from '../core.mjs';
import {adventurer} from '../../tools/release-build/citadel-trials.mjs';
import {makeBoss} from '../bosses.mjs';
import {makeLegendary} from '../legendary-bosses.mjs';
import {LEGENDARY_IDS} from '../legendary-data.mjs';
import {validateSnapshot} from '../../royale-v3-staging/gameplay/cloud-validation.mjs';
import {guardPowerSave} from '../../royale-v3-staging/power-policy.mjs';
import {preparePowerReset} from '../../royale-v3-staging/power-reset.mjs';
import {damageToEnemy} from '../combat-tuning.mjs';

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b);
const ranks=[20,21,22,23,24,25];
const saved=adventurer(120,{x:5840,set:'eclipse-ordinary'}).save();
function fixture(id,n){
 const g=new Game({save:decodeSave(saved)});
 g.started=true;
 g.powers.data=normalizePowers({levels:Object.fromEntries(POWER_IDS.map(k=>[k,k===id?n:0])),equipped:[id,null,null,null]},120);
 Object.assign(g.hero,{x:1000,y:600,face:1,grounded:true});
 return g;
}
for(const id of POWER_IDS)for(const n of ranks)test(id+' rank '+n,()=>{
 const g=fixture(id,n),p=g.powers,s=p.stats(id),extra=n-20;
 const boosted={...g.equipment,[id+'Levels']:12};
 for(const equipment of [{},g.equipment,boosted]){
  const stats=r=>powerStats(id,r,{heroLevel:120,equipment});
  const b=stats(20),a=stats(n);
  assert.equal(a.level,b.level+extra);
  assert.equal(a.cooldown,b.cooldown);
  if(a.damage)near(a.damage,b.damage*(1+.05*extra));
  if(a.targets)assert.equal(a.targets,n===25?6:5);
  if(a.pierce)assert.equal(a.pierce,n===25?4:3);
  if(a.reduction)assert(a.reduction<=.85);
  if(id==="strength")near(a.bossEffectiveness,1);
 }
 if(id==='niixxii'){
  const target=g.enemies.find(e=>e.type==='riftHound');
  Object.assign(g.hero,{x:target.x,y:target.y});
  assert(p.activate(id));assert(target.possessed);
  assert.equal(s.duration,n+4);p.step(s.duration);
  assert(!target.possessed);assert.equal(p.cooldowns.niixxii,30);return;
 }
 if(id==='flight'){
  Object.assign(g.hero,{grounded:false,jumps:2});assert(p.startFlight());
  assert.equal(p.active.flight.duration,22+extra);
  p.step(s.duration);assert(!p.flying);assert.equal(p.cooldowns.flight,10);return;
 }
 if(id==='steel'){
  assert(p.activate(id));near(p.incoming(100),100*(.25-.01*extra)*(1-g.equipment.defense));
  p.step(8+.2*extra);assert.equal(p.cooldowns.steel,15);return;
 }
 if(id==='speed'){
  near(p.speed,.6+.02*extra);near(p.attackRate,1.5+.01*extra);near(attackRate(n,g.equipment),p.attackRate);return;
 }
 const surface=g.surfaces.find(x=>x.y===600);
 const enemies=['riftHound','voidEye','eclipseWarden'].map(t=>g.enemies.find(e=>e.type===t));
 for(const e of [...enemies,makeBoss(8,surface),...LEGENDARY_IDS.map(k=>makeLegendary(k,surface))]){
  e.protection=0;
  const hp=e.hp;
  assert(g.damageEnemy(e,s.damage,{kind:id,stagger:false}));
  near(hp-e.hp,Math.min(hp,damageToEnemy(s.damage,120,e)));
 }
 g.enemies=Array.from({length:8},(_,i)=>({...enemies[2],id:i+1,x:1035+i*5,y:600,w:12,h:65,surface,hp:1e6,protection:0,state:'idle'}));
 const hits=new Map();
 g.damageEnemy=(e,d)=>{if(!hits.has(e.id))hits.set(e.id,[]);hits.get(e.id).push(d);return true};
 assert(p.activate(id));assert(!p.activate(id));
 for(let i=0;i<390;i++){
  if(g.hero.attack){p.melee(g.hero.attack,g.enemies);g.hero.attack=null;}
  p.step(STEP);
 }
 assert.equal(hits.size,s.targets??s.pierce??1);
 for(const [index,group] of [...hits.values()].entries()){
  assert.equal(group.length,s.projectiles??s.kicks??s.duration??1);
  for(const damage of group)near(damage,s.damage*(s.pierce&&index?.75:1));
 }
});
test('existing ledger, paid upgrades, reset and rejected saves',()=>{
 assert.equal(POWER_CAP,25);
 const g=new Game({save:decodeSave(saved)});g.started=true;
 assert.equal(g.powers.data.levels.fireball,20);
 assert.equal(g.powers.data.points,19);
 assert(g.visitTree());
 for(let n=21;n<=25;n++){
  assert(g.upgradePower('fireball').ok);
  assert.equal(g.powers.data.points,39-n);
 }
 assert(!g.upgradePower('fireball').ok);
 const current=validateSnapshot(g.save());
 assert.equal(guardPowerSave(decodeSave(saved),current).powers.levels.fireball,25);
 const reset=preparePowerReset(current);
 assert.equal(reset.points,119);assert.equal(reset.refunded,105);assert.equal(reset.snapshot.coins,current.coins-1000);
 for(const levels of [{fireball:26},{roots:15}]){
  const bad=structuredClone(current);Object.assign(bad.powers.levels,levels);
  assert.throws(()=>guardPowerSave(null,bad));assert.throws(()=>validateSnapshot(bad));
 }
});

import {LocalSession,captureProgress} from '../local-coop/session.mjs';
test('two heroes retain independent mastery ranks and cooldowns',async()=>{
 const saves=[];
 const selections=[25,20].map((n,i)=>{
  const g=fixture('steel',n);
  const profile={identity:'test-'+i,slots:[{slot_number:1,snapshot:captureProgress(g)}],async save(slot,snapshot){saves[i]=snapshot}};
  return {profile,slot:1};
 });
 const room=new LocalSession(selections);
 room.paused=false;
 for(const g of room.games){g.paused=false;g.enemies=[];}
 room.step([{powers:[true]},{powers:[true]}]);
 assert.deepEqual(room.games.map(g=>g.powers.active.steel.duration),[9,8]);
 for(let i=0;i<500;i++)room.step([{},{}]);
 assert(room.games[0].powers.active.steel);assert(room.games[1].powers.cooldowns.steel>0);
 await room.saveAll('mastery');
 assert.deepEqual(saves.map(s=>decodeSave(JSON.stringify(s)).powers.levels.steel),[25,20]);
});

import {EQUIPMENT} from '../equipment.mjs';
import {guardPowerSave as backendGuard} from './backend-v3/deploy/power-policy.mjs';

const foes=['riftHound','voidEye','eclipseWarden','sovereign',...LEGENDARY_IDS];
for(const id of POWER_IDS)for(const n of ranks)test(id+' '+n+' contacts and defense against all twelve opponents',()=>{
 for(const foe of foes){
  const g=fixture(id,n),p=g.powers,s=p.stats(id),h=g.hero;
  const surface=g.surfaces.find(x=>x.y===600);
  const e=foe==='sovereign'?makeBoss(8,surface):LEGENDARY_IDS.includes(foe)?makeLegendary(foe,surface):g.enemies.filter(x=>x.type===foe).at(-1);
  // Stationary contacts in reach. Keep HP, defense, flight and grounding rules.
  Object.assign(e,{surface,x:1045,y:e.flying?580:600,state:'idle',protection:0});
  g.enemies=[e];
  const before=e.hp, incoming=e.boss?e.damage:g.monsterDamage(e);
  assert(incoming>0,foe);
  if(id==='niixxii'){
   assert.equal(p.activate(id),!e.boss);
   if(!e.boss){
    h.invulnerable=0;
    assert.equal(g.hurt(incoming,e.x,e),false);
    assert.equal(g.damageEnemy(e,100),false);
    assert(p.activate(id));assert.equal(p.cooldowns.niixxii,30);
   }
   assert.equal(e.hp,before);continue;
  }
  if(id==='speed'){
   near(p.speed,.6+.02*(n-20));
   near(p.attackRate,1.5+.01*(n-20));
   assert.equal(p.activate(id),false);
   assert.equal(e.hp,before);continue;
  }
  if(id==='flight'){
   h.grounded=false;h.jumps=2;assert(p.startFlight());
   g.random=()=>.75;assert.equal(p.incoming(incoming,e),null);
   g.random=()=>.25;
   if(e.boss)near(p.incoming(incoming,e),incoming*(1-g.equipment.defense));
   else assert.equal(p.incoming(incoming,e),null);
   p.step(s.duration);assert.equal(p.cooldowns[id],10);continue;
  }
  assert(p.activate(id));
  if(id==='steel'){
   near(p.incoming(incoming,e),incoming*(1-s.reduction)*(1-g.equipment.defense));
   p.step(s.duration);assert.equal(p.cooldowns[id],15);continue;
  }
  // Drive attack and projectile handlers without advancing the target AI.
  const steps=id==='roots'||id==='whirlwind'?360:id==='superKick'?6:60;
  for(let i=0;i<steps;i++){
   if(h.attack){p.melee(h.attack,[e]);h.attack=null;}
   p.step(STEP);
  }
  const count=id==='roots'&&e.flying?0:s.projectiles??s.kicks??s.duration??1;
  near(before-e.hp,Math.min(before,damageToEnemy(s.damage*count,120,e)));
  const startsAfter=['superKick','roots','whirlwind'].includes(id);
  near(p.cooldowns[id],s.cooldown-(startsAfter?0:steps*STEP));
 }
});

function learn(g,id,n){
 g.powers.data=normalizePowers({levels:Object.fromEntries(POWER_IDS.map(k=>[k,k===id?n:0])),equipped:[id,null,null,null]},120);
}
test('27 Citadel sets retain their bonuses across six ranks and reloads',()=>{
 const sets=Object.values(EQUIPMENT).filter(d=>d.level>=100&&d.shop&&d.part==='chest');
 assert.equal(sets.length,27);
 for(const d of sets){
  const g=adventurer(120,{set:d.setId});
  for(const id of POWER_IDS)for(const n of ranks){
   learn(g,id,n);
   const expected=powerStats(id,20,{heroLevel:120,equipment:g.equipment});
   const actual=g.powers.stats(id);
   assert.equal(actual.level,n+(d[id+'Levels']||0));
   if(actual.damage)near(actual.damage,expected.damage*(1+(n-20)*.05));
   if(actual.targets)assert.equal(actual.targets,n===25?6:5);
   if(actual.pierce)assert.equal(actual.pierce,n===25?4:3);
   const snapshot=backendGuard(null,validateSnapshot(g.save()));
   const loaded=new Game({save:snapshot});
   assert.deepEqual(loaded.powers.stats(id),actual);
   assert.equal(loaded.powers.data.points,119-n);
   assert.deepEqual(loaded.inventory,g.inventory);assert.equal(loaded.hero.coins,g.hero.coins);
  }
 }
});
test('all-mastery profiles are rejected by normal saves and backend policy',()=>{
 const raw=JSON.parse(saved);for(const id of POWER_IDS)raw.powers.levels[id]=25;
 assert.equal(decodeSave(JSON.stringify(raw)),null);
 assert.throws(()=>validateSnapshot(raw));assert.throws(()=>backendGuard(null,raw));
});
test('local co-op persists separate builds and equipment at every mastery rank',async()=>{
 for(const id of POWER_IDS)for(const n of ranks){
  const writes=[];
  const rows=[n,45-n].map((rank,i)=>{
   const g=adventurer(120,{set:i?'obsidian-ordinary':'eclipse-ordinary',x:5840});learn(g,id,rank);
   return {slot:1,profile:{identity:'test-'+i,slots:[{slot_number:1,snapshot:captureProgress(g)}],async save(slot,s){writes[i]=s;}}};
  });
  const room=new LocalSession(rows);room.setPaused(false);room.step([{},{}]);
  await room.saveAll('mastery');
  for(const i of [0,1]){
   const before=rows[i].profile.slots[0].snapshot;
   const after=backendGuard(before,writes[i]);
   assert.deepEqual(after.powers.levels,before.powers.levels);
   assert.deepEqual(after.inventory,before.inventory);
   assert.equal(after.powers.points,119-(i?45-n:n));
  }
 }
});
