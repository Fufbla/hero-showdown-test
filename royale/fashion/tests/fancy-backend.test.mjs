// Exercise the exact deployable cloud handler with a revision-aware memory
// database. These checks never create, read or change a remote account.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {Game,decodeSave} from '../../core.mjs';
import {catalogIndex,cosmeticTransaction} from '../../cosmetics/state.mjs';
import {COLLECTION} from '../catalog.mjs';
import {NEW_OUTFITS} from '../definitions.mjs';
import {migratePowerSnapshot} from '../../four-powers/backend-v3/deploy/power-policy.mjs';

const deploy=process.env.FANCY_BACKEND_SOURCE_DIR?.replace(/\/?$/,'/')||'royale/four-powers/backend-v3/deploy/';
const id='golden-puppy-costume',piece=id+'.fullbody';
const index=catalogIndex({sets:COLLECTION});
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const clone=value=>structuredClone(value);
const snapshot=game=>JSON.parse(game.save());
function transact(game,type,costume=id){
 const result=cosmeticTransaction({state:game.cosmetics,look:game.look,coins:game.hero.coins,index,
  operation:{type,id:costume,revision:game.cosmetics.revision,confirmed:true},safe:true,atWardrobe:true});
 assert.ok(result.ok,result.error);game.cosmetics=result.state;game.hero.coins=result.coins;return result;
}
function hero(presentation='male'){
 const game=new Game({look:{presentation}});game.hero.coins=1500;
 transact(game,'purchase','robot-costume');
 return game;
}

const require=createRequire(import.meta.url),esbuild=require('../../../tools/release-build/node_modules/esbuild');
const built=await esbuild.build({entryPoints:[deploy+'cloud/backend-v3/index.ts'],bundle:true,write:false,
 platform:'node',format:'iife',plugins:[{name:'memory-cloud',setup(build){
  build.onResolve({filter:/^https:/},()=>({path:'database',namespace:'mock'}));
  build.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:'export const createClient=()=>__db;'}));
 }}]});
function backend(initial){
 const row={snapshot:clone(initial),revision:7},other={snapshot:clone(initial),revision:7};
 let handler,writes=0;
 const db={rpc:async()=>({data:true}),from(table){
  const filters={};let update;
  const query={select(){return query;},eq(key,value){filters[key]=value;return query;},gt(){return query;},
   update(value){update=value;return query;},
   async order(){
    assert.equal(table,'royale_v3_hero_slots');assert.equal(filters.profile_id,'fixture-owner');
    return {data:[{slot_number:1,...clone(row)}]};
   },
   async maybeSingle(){
    if(table==='royale_v3_sessions')return {data:{profile_id:'fixture-owner'}};
    assert.equal(table,'royale_v3_hero_slots');assert.equal(filters.profile_id,'fixture-owner');assert.equal(filters.slot_number,1);
    if(!update)return {data:clone(row)};
    if(filters.revision!==row.revision)return {data:null};
    Object.assign(row,clone(update));writes++;return {data:{revision:row.revision,updated_at:row.updated_at}};
   }};
  return query;
 }};
 new Function('Deno','__db',built.outputFiles[0].text)({env:{get:()=>''},serve:fn=>handler=fn},db);
 async function request(body,{auth=true,origin='https://fufbla.github.io'}={}){
  return handler(new Request('https://example.test/fancy-costume',{method:'POST',
   headers:{Origin:origin,'Content-Type':'application/json',...(auth?{Authorization:'Bearer '+'a'.repeat(64)}:{})},
   body:JSON.stringify(body)}));
 }
 return {row,other,request,writes:()=>writes};
}

test('Cloud package changes only progression, reset and economy policies from version 21',()=>{
 const manifest=JSON.parse(fs.readFileSync('royale/four-powers/backend-v3/package.json','utf8'));
 assert.equal(manifest.projectId,'adakwbhxiuatjvphutgo');assert.equal(manifest.functionName,'royale-v3-staging');
 assert.equal(manifest.baselineVersion,21);assert.equal(manifest.verifyJWT,false);assert.equal(manifest.databaseMigration,false);assert.equal(manifest.accountWrites,false);
 assert.deepEqual([...manifest.changedFiles].sort(),['gameplay/economy-save-guard.mjs','gameplay/economy.mjs','levels.mjs','power-policy.mjs','power-reset.mjs']);
 assert.equal(Object.keys(manifest.files).length,15);assert.deepEqual(Object.keys(manifest.files).sort(),[...Object.keys(manifest.baselineFiles),'levels.mjs'].sort());
 for(const [name,digest]of Object.entries(manifest.files)){
  const source=fs.readFileSync(deploy+name);assert.equal(hash(source),digest,name);
  assert.equal(digest!==manifest.baselineFiles[name],manifest.changedFiles.includes(name),name);
  assert.doesNotMatch(source.toString(),/puppyCoinGrant|applyPuppyTestCoins|royale-four-powers-0000000000-v1:/,name);
 }
 for(const name of manifest.changedFiles)assert.deepEqual(fs.readFileSync(deploy+name),fs.readFileSync('royale-v3-staging/'+name),name);
});

test('Actual cloud handler saves a 700-coin Fancy Costume purchase, equip and reload for both presentations',async()=>{
 for(const presentation of ['male','female']){
  // Existing cloud saves already use this unchanged power normalization.
  const game=hero(presentation),before=migratePowerSnapshot(snapshot(game)),service=backend(before),other=clone(service.other);
  assert.equal(index.get(id).name,'Fancy Costume');assert.equal(transact(game,'purchase').debit,700);
  const purchased=snapshot(game),purchase=await service.request({action:'save',slot:1,revision:7,snapshot:purchased});
  assert.equal(purchase.status,200,JSON.stringify(await purchase.json()));
  assert.equal(service.row.snapshot.coins,800);assert.ok(service.row.snapshot.cosmetics.owned.includes(piece));
  assert.ok(service.row.snapshot.cosmetics.owned.includes('robot-costume.fullbody'));
  assert.deepEqual(service.row.snapshot.cosmetics.equipped,{});
  assert.equal(transact(game,'equip').debit,0);
  const equip=await service.request({action:'save',slot:1,revision:8,snapshot:snapshot(game)});
  assert.equal(equip.status,200,JSON.stringify(await equip.json()));
  const reload=await service.request({action:'slots'});assert.equal(reload.status,200);
  const loaded=(await reload.json()).slots[0];
  assert.equal(loaded.revision,9);assert.equal(loaded.snapshot.coins,800);
  assert.deepEqual(loaded.snapshot.cosmetics.equipped,{fullbody:piece});
  assert.ok(decodeSave(JSON.stringify(loaded.snapshot)));
  for(const key of Object.keys(before).filter(key=>!['coins','cosmetics'].includes(key)))assert.deepEqual(loaded.snapshot[key],before[key],presentation+': '+key);
  assert.deepEqual(service.other,other);assert.equal(service.writes(),2);
 }
});

test('Actual cloud handler retains Fancy ownership while buying, equipping and reloading Vice for both presentations',async()=>{
 for(const presentation of ['male','female']){
  const game=hero(presentation);game.hero.coins=2200;
  transact(game,'purchase');transact(game,'equip');
  const before=migratePowerSnapshot(snapshot(game)),service=backend(before),other=clone(service.other);
  assert.equal(before.coins,1500);assert.equal(before.cosmetics.equipped.fullbody,piece);
  assert.equal(index.get('vice-costume').name,'Vice Costume');
  assert.equal(transact(game,'purchase','vice-costume').debit,700);
  const purchase=await service.request({action:'save',slot:1,revision:7,snapshot:snapshot(game)});
  assert.equal(purchase.status,200,JSON.stringify(await purchase.json()));
  assert.equal(service.row.snapshot.coins,800);
  assert.equal(service.row.snapshot.cosmetics.equipped.fullbody,piece,'Buying does not replace the equipped Fancy Costume');
  assert.equal(transact(game,'equip','vice-costume').debit,0);
  const equip=await service.request({action:'save',slot:1,revision:8,snapshot:snapshot(game)});
  assert.equal(equip.status,200,JSON.stringify(await equip.json()));
  const reload=await service.request({action:'slots'});assert.equal(reload.status,200);
  const loaded=(await reload.json()).slots[0];
  assert.equal(loaded.revision,9);assert.equal(loaded.snapshot.coins,800);
  assert.deepEqual(loaded.snapshot.cosmetics.equipped,{fullbody:'vice-costume.fullbody'});
  for(const owned of ['robot-costume.fullbody',piece,'vice-costume.fullbody'])assert.ok(loaded.snapshot.cosmetics.owned.includes(owned),owned);
  assert.ok(decodeSave(JSON.stringify(loaded.snapshot)));
  for(const key of Object.keys(before).filter(key=>!['coins','cosmetics'].includes(key)))assert.deepEqual(loaded.snapshot[key],before[key],presentation+': '+key);
  assert.deepEqual(service.other,other);assert.equal(service.writes(),2);
 }
});

test('Actual cloud handler preserves Fancy and Vice while buying, equipping and reloading all four released looks',async()=>{
 for(const presentation of ['male','female']){
  const game=hero(presentation);game.hero.coins=4900;
  transact(game,'purchase');transact(game,'purchase','vice-costume');transact(game,'equip','vice-costume');
  const before=migratePowerSnapshot(snapshot(game)),service=backend(before),other=clone(service.other);
  assert.equal(before.coins,3500);let revision=7,coins=3500;
  for(const outfit of NEW_OUTFITS){
   const previous=clone(service.row.snapshot.cosmetics.equipped);
   assert.equal(transact(game,'purchase',outfit.id).debit,700);coins-=700;
   const purchase=await service.request({action:'save',slot:1,revision:revision++,snapshot:snapshot(game)});
   assert.equal(purchase.status,200,JSON.stringify(await purchase.json()));
   assert.equal(service.row.snapshot.coins,coins);assert.deepEqual(service.row.snapshot.cosmetics.equipped,previous);
   assert.equal(transact(game,'equip',outfit.id).debit,0);
   const equip=await service.request({action:'save',slot:1,revision:revision++,snapshot:snapshot(game)});
   assert.equal(equip.status,200,JSON.stringify(await equip.json()));
   const reload=await service.request({action:'slots'});assert.equal(reload.status,200);
   const loaded=(await reload.json()).slots[0];
   assert.equal(loaded.revision,revision);assert.equal(loaded.snapshot.coins,coins);
   assert.equal(loaded.snapshot.cosmetics.equipped.fullbody,outfit.id+'.fullbody');
   for(const owned of ['robot-costume.fullbody',piece,'vice-costume.fullbody',outfit.id+'.fullbody'])assert(loaded.snapshot.cosmetics.owned.includes(owned));
   for(const key of Object.keys(before).filter(key=>!['coins','cosmetics'].includes(key)))assert.deepEqual(loaded.snapshot[key],before[key],presentation+': '+outfit.id+': '+key);
   assert(decodeSave(JSON.stringify(loaded.snapshot)));
  }
  assert.equal(service.row.snapshot.coins,700);assert.equal(service.writes(),8);assert.deepEqual(service.other,other);
  const unchanged=game.save();assert.equal(cosmeticTransaction({state:game.cosmetics,look:game.look,coins:game.hero.coins,index,
   operation:{type:'purchase',id:NEW_OUTFITS[0].id,confirmed:true,revision:game.cosmetics.revision},safe:true,atWardrobe:true}).ok,false);
  assert.equal(game.save(),unchanged);
 }
});

test('Fancy Costume saves retain authentication, origin, revision and paid-ownership protection',async()=>{
 const game=hero(),service=backend(snapshot(game));transact(game,'purchase');transact(game,'equip');
 const body={action:'save',slot:1,revision:7,snapshot:snapshot(game)};
 assert.equal((await service.request(body,{auth:false})).status,401);
 assert.equal((await service.request(body,{origin:'https://invalid.example'})).status,403);
 assert.equal(service.writes(),0);
 const responses=await Promise.all([service.request(body),service.request(body)]);
 assert.deepEqual(responses.map(response=>response.status).sort(),[200,409]);assert.equal(service.writes(),1);
 const current=clone(service.row);
 for(const variant of ['unknown','remove-owned','stale-wardrobe']){
  const invalid=clone(current.snapshot);invalid.cosmetics.revision++;
  if(variant==='unknown')invalid.cosmetics.owned.push('unregistered.fullbody');
  if(variant==='remove-owned'){invalid.cosmetics.owned=invalid.cosmetics.owned.filter(value=>value!==piece);invalid.cosmetics.equipped={};}
  if(variant==='stale-wardrobe')invalid.cosmetics.revision=0;
  assert.equal((await service.request({action:'save',slot:1,revision:8,snapshot:invalid})).status,409,variant);
  assert.deepEqual(service.row,current,variant);
 }
 assert.equal(service.writes(),1);
});

test('actual account-save handler accepts Phase 8 victory and claim, rejects reopening and preserves other slots',async()=>{
 const g=new Game();g.hero.level=99;g.loadRegion(8);const before=migratePowerSnapshot(snapshot(g)),service=backend(before),other=clone(service.other);assert(g.enterBoss());for(const e of g.enemies){e.hp=0;e.state='dead';}assert(g.completeBoss());const victory=await service.request({action:'save',slot:1,revision:7,snapshot:snapshot(g)});assert.equal(victory.status,200,JSON.stringify(await victory.json()));assert(g.claimChest());const claimed=snapshot(g);assert.equal(claimed.coins,3500);const claim=await service.request({action:'save',slot:1,revision:8,snapshot:claimed});assert.equal(claim.status,200,JSON.stringify(await claim.json()));const bad=clone(claimed);bad.bossProgress.records[8].chest.state='available';const reopen=await service.request({action:'save',slot:1,revision:9,snapshot:bad});assert.equal(reopen.status,409);assert.equal(service.writes(),2);assert.deepEqual(service.other,other);assert(decodeSave(JSON.stringify(service.row.snapshot)));
});

test('cloud handler saves former cap through 120, rejects stale or invalid levels and restores reset points',async()=>{
 const {adventurer}=await import('../../../tools/release-build/citadel-trials.mjs');
 const {xpForLevel}=await import('../../core.mjs');
 const g=adventurer(99,{set:'vanguard-ordinary'});transact(g,'purchase');transact(g,'equip');
 const before=migratePowerSnapshot(snapshot(g)),service=backend(before),other=clone(service.other);
 let revision=7;
 for(const [amount,level]of [[xpForLevel(99)+11,100],[10000000,120]]){
  g.gainXP(amount);
  const body={action:'save',slot:1,revision:revision++,snapshot:snapshot(g)};
  const r=await service.request(body);assert.equal(r.status,200,JSON.stringify(await r.json()));
  assert.equal((await service.request(body)).status,409);
  const restored=(await (await service.request({action:'slots'})).json()).slots[0];
  assert.equal(restored.revision,revision);
  assert.equal(restored.snapshot.level,level);assert.equal(restored.snapshot.xp,level===120?0:11);
  for(const key of ['cosmetics','inventory','coins','bossProgress'])assert.deepEqual(restored.snapshot[key],before[key]);
  assert.deepEqual(restored.snapshot.world,body.snapshot.world);
  assert(decodeSave(JSON.stringify(restored.snapshot)));
 }
 const body={action:'save',revision,slot:1,snapshot:snapshot(g)};
 for(const bad of [{level:121},{xp:1}])assert.equal((await service.request({...body,snapshot:{...body.snapshot,...bad}})).status,409);
 const reset=await service.request({...body,action:'reset-powers',confirmed:true});
 assert.equal(reset.status,200,JSON.stringify(await reset.json()));
 assert.equal(service.row.snapshot.powers.points,119);assert.equal(service.row.snapshot.coins,before.coins-1000);
 assert.deepEqual(service.row.snapshot.inventory,before.inventory);assert.deepEqual(service.other,other);assert.equal(service.writes(),3);
});
