// Run with "node tools/release-build/check-citadel-migration.cjs" from the repo root.
// Read the release that shipped before the cap changed. No account credentials or live saves.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync}=require('node:child_process');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'citadel-baseline-'));
try{
 const rev='42e1f14be2868f870ee40f68ba9bc23ad195a21d';
 const list=execFileSync('git',['ls-tree','-r','--name-only',rev,'royale','royale-v3-staging','tools/release-build'],{encoding:'utf8',maxBuffer:8000000}).split('\n').filter(p=>/\.(mjs|cjs|js|json|html)$/.test(p));
 const tree=execFileSync('git',['archive',rev,'--',...list],{maxBuffer:120000000});
 execFileSync('tar',['-xf','-','-C',temp],{input:tree});
 const run=(root,code)=>execFileSync(process.execPath,['--import','./tools/release-build/register.mjs','--input-type=module'],{input:code.replaceAll('FIXTURE_PATH',JSON.stringify(path.join(temp,'old.json'))),cwd:root,stdio:['pipe','inherit','inherit']});
 run(temp,`
import {Game,decodeSave,LEVEL_CAP} from './royale/core.mjs';
import {maximumHP,xpForLevel} from './royale/progression.mjs';
import {normalizePowers,powerStats} from './royale/powers.mjs';
import {EQUIPMENT,armorOutfitPrice} from './royale/equipment.mjs';
import {LocalHeroStore,PROFILE_KEY} from './royale/saves.mjs';
import {monsterArmor} from './royale/combat-tuning.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const levels=[1,50,90,98,99];let profiles=[],m=new Map(),store=new LocalHeroStore({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)});
for(const level of levels){
 const g=new Game();g.look.name='Legacy '+level;Object.assign(g.hero,{level,hp:maximumHP(level)-10,maxHp:maximumHP(level),coins:60000,xp:level===99?0:Math.floor(xpForLevel(level)*.71)});
 g.powers.data=normalizePowers(null,level);g.loadRegion(8,{checkpoint:true});g.healthRoots=6;g.visitTree();
 for(const id of ['fireball','strength','whirlwind','seismicSmash','flight']){const n=Math.min(20,g.powers.data.points);if(n)assert(g.upgradePower(id,n).ok);}
 if(level>=90){for(const set of ['vanguard-ordinary','fireball-supernova']){const result=g.buyCostume(set,{confirmed:true,revision:g.costumePreview(set).revision});assert(result.ok);assert(g.equipItem(result.items[0].uid))}}
 g.leaveTree();g.paused=false;
 g.world.bossVictories.push(7);g.bossProgress.records[7]={wins:2,chest:{state:'claimed',coins:1200,roots:0,items:[],rewardVersion:1}};
 if(level===99){assert(g.enterBoss());for(const e of g.enemies){e.hp=0;e.state='dead'}assert(g.completeBoss())}
 const raw=g.save();assert(decodeSave(raw));profiles.push(JSON.parse(raw));
 if(level>=90)assert(store.writeSlot(levels.indexOf(level)-2,raw).ok);
}
const oldArmor=Object.values(EQUIPMENT).filter(d=>d.level<100).map(d=>[d.id,d,armorOutfitPrice(d)]);
const oldCombat=Array.from({length:99},(_,i)=>[monsterArmor(i+1),...['strength','superKick','fireball','roots','whirlwind','animalAllies','seismicSmash','steel','speed','flight'].map(id=>powerStats(id,20,{heroLevel:i+1}))]);
fs.writeFileSync(FIXTURE_PATH,JSON.stringify({profiles,ledger:m.get(PROFILE_KEY),key:PROFILE_KEY,oldArmor,oldCombat}));
console.log('Live baseline',LEVEL_CAP,oldArmor.length,profiles.map(s=>[s.level,s.xp,s.powers.points,s.inventory.items.length,s.bossProgress.records[8]?.chest.coins]));`);
 run(process.cwd(),`
import {Game,decodeSave,xpForLevel} from './royale/core.mjs';
import {LocalHeroStore,PROFILE_KEY} from './royale/saves.mjs';
import {validateSnapshot} from './royale/cloud-validation.mjs';
import {guardPowerSave} from './royale-v3-staging/power-policy.mjs';
import {guardEconomySave} from './royale-v3-staging/gameplay/economy-save-guard.mjs';
import {powerStats} from './royale/powers.mjs';
import {monsterArmor} from './royale/combat-tuning.mjs';
import {EQUIPMENT,armorOutfitPrice} from './royale/equipment.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';
const {profiles,ledger,key,oldArmor,oldCombat}=JSON.parse(fs.readFileSync(FIXTURE_PATH));
const store=new LocalHeroStore({getItem:k=>k===key?ledger:null});assert.equal(PROFILE_KEY,key);
assert(store.writable);assert.deepEqual(store.data.slots.map(d=>d?.snapshot.level),[90,98,99]);\nconsole.log('old slots',store.data.slots.map(d=>d?.snapshot.level),store.writable,store.message);
for(const [id,d,price]of oldArmor){assert.deepEqual(JSON.parse(JSON.stringify(EQUIPMENT[id])),d,id);assert.equal(armorOutfitPrice(d),price,id);}
console.log('identical armor stats and prices',oldArmor.length);
for(const [i,old] of oldCombat.entries())assert.deepEqual([monsterArmor(i+1),...['strength','superKick','fireball','roots','whirlwind','animalAllies','seismicSmash','steel','speed','flight'].map(id=>powerStats(id,20,{heroLevel:i+1}))],old);
console.log('99 armor levels and 990 skill stats match');
for(const raw of profiles){
 const s=decodeSave(JSON.stringify(raw));assert(s);validateSnapshot(raw);
 for(const key of ['look','level','xp','coins','inventory','cosmetics','healthRoots','bossProgress','legendary','economy','arena'])assert.deepEqual(s[key],raw[key],key);
 assert.deepEqual(s.world.bossVictories,raw.world.bossVictories);assert.deepEqual(s.powers.levels,{...raw.powers.levels,niixxii:0});
 assert.deepEqual(s.world.location,raw.world.location);
 const g=new Game({save:s});
 assert.equal(g.hero.level,s.level);assert.equal(g.hero.xp,s.xp);
 if(raw.level===99){assert.equal(g.availableChest().coins,1200);assert(g.claimChest());g.leaveBoss();g.gainXP(xpForLevel(99)+34);assert.equal(g.hero.level,100);assert.equal(g.hero.xp,34);g.combatTimer=0;}
 const now=JSON.parse(g.save());assert(now);validateSnapshot(now);guardEconomySave(raw,guardPowerSave(raw,now));
 console.log('passed',raw.level,now.level,now.xp,now.world.location.hp,now.coins);
}`);
}finally{fs.rmSync(temp,{recursive:true,force:true})}
