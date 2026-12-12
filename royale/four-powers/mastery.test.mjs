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
