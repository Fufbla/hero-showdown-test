import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {Game,decodeSave,STEP} from '../../../royale/core.mjs';
import {WORLD_REGIONS,TYPES,regionSurfaces,regionSpawns,regionCamps} from '../../../royale/world.mjs';
import {BOSSES} from '../../../royale/boss-data.mjs';
import {stepBoss} from '../../../royale/bosses.mjs';
import {regionPortals,travelQuote} from '../../../royale-v3-staging/gameplay/portal-layout.mjs';
import {createPhaseEightSnapshot,createTestSnapshot,TEST_PREFIX} from '../review.mjs';
import {CloudProfile} from '../profile.mjs';
import {LocalSession} from '../../../royale/local-coop/session.mjs';
const fixture=()=>{const g=new Game({save:createPhaseEightSnapshot()});g.started=true;return g;};
test('Phase 8 advances enemy and boss strength with level 100–120 opponents',()=>{
 assert.deepEqual(WORLD_REGIONS.map(r=>r.id),[1,2,3,4,5,6,7,8]);
 const prior=Object.values(TYPES).filter(t=>t.region===7);
 for(const t of Object.values(TYPES).filter(t=>t.region===8)){assert.ok([100,110,120].includes(t.level));assert.ok(t.hp>Math.max(...prior.map(t=>t.hp)));assert.ok(t.damage>Math.max(...prior.map(t=>t.damage)));}
 assert.equal(BOSSES[8].hp,BOSSES[7].hp*1.5);assert.ok(BOSSES[8].damage>BOSSES[7].damage);assert.ok(BOSSES[8].speed>BOSSES[7].speed);
});
test('Fresh hero starts fully healed in Phase 8 with four upgraded powers',()=>{
 const g=fixture();assert.equal(g.regionId,8);assert.equal(g.hero.level,99);assert.equal(g.hero.hp,1570);assert.equal(g.hero.hp,g.hero.maxHp);assert.equal(g.healthRoots,10);
 assert.equal(g.powers.data.equipped.length,4);for(const id of g.powers.data.equipped)assert.equal(g.powers.data.levels[id],20);
 assert.ok(decodeSave(g.save()));
});
test('All spawns fit surfaces and three climb routes have reachable steps',()=>{
 const surfaces=regionSurfaces(8),spawns=regionSpawns(8);assert.equal(spawns.length,33);
 for(const [type,x,id] of spawns){assert.ok(TYPES[type]);const s=surfaces.find(s=>s.id===id);assert.ok(s);assert.ok(x>=s.x+TYPES[type].w/2&&x<=s.x+s.w-TYPES[type].w/2);for(const camp of regionCamps(8))if(camp.y===s.y)assert.ok(Math.abs(x-camp.x)>=210);}
 for(let board=0;board<3;board++){const route=surfaces.filter(s=>s.board===board&&/^citadel-\d-\d$/.test(s.id)).sort((a,b)=>a.tier-b.tier);assert.equal(route.length,4);let y=600;for(let i=0;i<route.length;i++){assert.ok(y-route[i].y<=160);if(i)assert.ok(route[i].x-route[i-1].x-route[i-1].w<=40);y=route[i].y;}}
});
test('Phase 7 connects to 8 and Phase 8 retains four portals',()=>{
 assert.equal(regionPortals(7).find(p=>p.role==='exit').destination.region,8);
 assert.equal(regionPortals(8).length,4);assert.equal(regionPortals(8).find(p=>p.role==='entrance').destination.region,7);assert.equal(regionPortals(8).find(p=>p.role==='exit').destination.hub,true);
 assert.equal(travelQuote(fixture(),{region:8,board:0}).cost,3500);
});
test('Phase 8 monster health and checkpoint survive save and respawn',()=>{
 const g=fixture();g.enemies[0].hp-=100;g.hero.hp-=100;const saved=decodeSave(g.save());assert.ok(saved);const loaded=new Game({save:saved});assert.equal(loaded.regionId,8);assert.equal(loaded.enemies[0].hp,g.enemies[0].hp);assert.equal(loaded.hero.hp,g.hero.hp);
 loaded.respawn();assert.equal(loaded.regionId,8);assert.equal(loaded.hero.hp,loaded.hero.maxHp);
});
test('Older test heroes retain appearance, wallet, location and powers',()=>{
 const old=createTestSnapshot();old.world.unlocked=[1,2,3,4,5,6,7];const before=structuredClone(old),loaded=decodeSave(JSON.stringify(old));assert.ok(loaded);for(const key of ['look','coins','powers'])assert.deepEqual(loaded[key],before[key]);assert.deepEqual(loaded.world.location,before.world.location);assert.deepEqual(old,before);assert.ok(loaded.world.unlocked.includes(8));const bad=structuredClone(old);bad.world.region=9;assert.equal(decodeSave(JSON.stringify(bad)),null);
});
test('Every boss pattern has a warning, finite attacks and recovery',()=>{
 for(let phase=1;phase<=3;phase++)for(let pattern=0;pattern<BOSSES[8].patterns[phase-1].length;pattern++){
  const g=fixture();g.startBossScene();g.hero.invulnerable=100;const b=g.bossEncounter.boss;b.phase=phase;b.pattern=pattern;b.age=2;stepBoss(g,b,STEP);assert.equal(b.state,'windup');assert.ok(b.attack.warning>=.65);assert.ok(b.attack.recovery>=.8);
  stepBoss(g,b,b.attack.warning+.01);assert.equal(b.state,'active');for(const p of g.enemyShots)assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.vx)&&Number.isFinite(p.vy));stepBoss(g,b,b.attack.duration+.01);assert.equal(b.state,'recover');stepBoss(g,b,b.attack.recovery+.01);assert.equal(b.state,'idle');
 }
});
test('Final boss stage summons helpers; victory chest can only be claimed once',()=>{
 const g=fixture();g.startBossScene();const b=g.bossEncounter.boss;b.phase=3;g.stepEncounter(.01);g.stepEncounter(10);assert.equal(g.enemies.filter(e=>e.summoned).length,3);for(const e of g.enemies){e.hp=0;e.state='dead';}assert.ok(g.completeBoss());assert.ok(g.world.bossVictories.includes(8));const save=decodeSave(g.save());assert.ok(save);const loaded=new Game({save});assert.equal(loaded.availableChest().coins,3500);const before=loaded.hero.coins;assert.ok(loaded.claimChest());assert.equal(loaded.hero.coins,before+3500);assert.equal(loaded.claimChest(),false);assert.ok(decodeSave(loaded.save()));
});
test('Both local co-op heroes start Phase 8 and share enemies',async()=>{
 const selections=[0,1].map(i=>({slot:1,profile:{identity:'phase8-'+i,slots:[{slot_number:1,snapshot:createPhaseEightSnapshot(i)}],save:async(_,s)=>assert.ok(decodeSave(JSON.stringify(s)))}}));
 const session=new LocalSession(selections);session.setPaused(false);for(let i=0;i<120;i++)session.step([{},{}]);for(const g of session.games)assert.equal(g.regionId,8);assert.equal(session.games[0].enemies,session.games[1].enemies);assert.ok((await session.saveAll()).every(r=>r.ok));
});
test('Reserved cloud adapter writes only the isolated local namespace',async()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>{assert.ok(k.startsWith(TEST_PREFIX));map.set(k,v);}};const profile=new CloudProfile({storage});await profile.login('0000000000');assert.equal(profile.slots[0].snapshot.world.region,8);assert.equal(profile.endpoint,null);await assert.rejects(profile.login('0000000001'));
});
test('Production includes Phase 8 and accepts its normal save format',()=>{
 const script="import {WORLD_REGIONS} from './royale/world.mjs';import {decodeSave} from './royale/core.mjs';import fs from 'node:fs';console.log(JSON.stringify({ids:WORLD_REGIONS.map(r=>r.id),decoded:!!decodeSave(fs.readFileSync(0,'utf8'))}));";
 const result=JSON.parse(execFileSync(process.execPath,['--import','./tools/release-build/register.mjs','--input-type=module','-e',script],{input:JSON.stringify(createPhaseEightSnapshot()),encoding:'utf8'}));assert.deepEqual(result,{ids:[1,2,3,4,5,6,7,8],decoded:true});
});

test('Canvas boss is immediately ready and switches back to atlas loading for other regions',async()=>{
 const {BossArt}=await import('../../../royale/boss-art.mjs');const art=new BossArt({loadImages:false});
 assert.equal(await art.prepare(8),true);assert.equal(art.ready,true);const g=fixture();g.startBossScene();const b=g.bossEncounter.boss;art.step(b,0,0,g.hero.x);assert.equal(art.inspect(b).loaded,true);assert.equal(art.ready,true);await art.prepare(7);assert.equal(art.ready,false);await art.prepare(8);assert.equal(art.ready,true);assert.deepEqual(art.errors,[]);
});

test('Eclipse sprites follow actual monster and boss combat states',async()=>{
 const {eclipsePose}=await import('../../../royale/phase-eight/sprites.mjs');
 for(const [state,frame]of [['warn',3],['windup',3],['strike',4],['active',4],['recover',5],['idle',0]])assert.equal(eclipsePose({state},0),frame);
 assert.equal(eclipsePose({state:'strike',flash:.1},0),6);
 assert.equal(eclipsePose({state:'dead',age:.1},0),7);assert.equal(eclipsePose({state:'dead',age:.8},0),8);
 assert.notEqual(eclipsePose({state:'chase',type:'riftHound'},0),eclipsePose({state:'chase',type:'riftHound'},.11));
});
test('Eclipse atlas loader checks dimensions and never claims failed art is ready',async()=>{
 const OldImage=globalThis.Image;
 const sizes={hound:[1254,1254],watcher:[1290,1219],warden:[1254,1254],sovereign:[1289,1221]};
 try{
  globalThis.Image=class{set src(url){const id=url.match(/(hound|watcher|warden|sovereign)\.png/)[1];[this.naturalWidth,this.naturalHeight]=sizes[id];queueMicrotask(()=>this.onload());}};
  const sprites=await import('../../../royale/phase-eight/sprites.mjs?load-test');assert.equal(await sprites.prepareEclipseSprites(),true);assert.deepEqual(sprites.eclipseSpriteStatus(),{ready:true,errors:[]});
  globalThis.Image=class{set src(url){queueMicrotask(()=>this.onerror());}};
  const failed=await import('../../../royale/phase-eight/sprites.mjs?failure-test');assert.equal(await failed.prepareEclipseSprites(),false);assert.equal(failed.eclipseSpriteStatus().ready,false);assert.equal(failed.eclipseSpriteStatus().errors.length,4);
 }finally{globalThis.Image=OldImage;}
});

test('Painted platform spans exactly the collision width with fixed top and no gaps',async()=>{
 const {platformSlices}=await import('../../../royale/phase-eight/environment.mjs');
 for(const s of regionSurfaces(8)){const original=structuredClone(s),pieces=platformSlices(s);let edge=s.x;for(const p of pieces){assert.ok(Math.abs(p.x-edge)<.001);assert.equal(p.y,s.y);assert.ok(p.sw>0&&p.w>0);assert.ok(p.sx>=0&&p.sx+p.sw<=2172);assert.ok(p.sy+p.sh<=724);edge=p.x+p.w;}assert.ok(Math.abs(edge-s.x-s.w)<.001);assert.deepEqual(s,original);}
});
test('Painted background covers every viewport throughout camera travel',async()=>{
 const {backdropLayout}=await import('../../../royale/phase-eight/environment.mjs');
 for(const [w,h]of [[1440,900],[844,390],[390,844]])for(const cx of [-100,0,2000,6200])for(const cy of [-600,0,600]){const p=backdropLayout(w,h,cx,cy);assert.ok(p.tw>=w);assert.ok(p.y<=0);assert.ok(p.y+p.th>=h);assert.ok(Number.isFinite(p.offset));}
});
test('Environment assets report readiness only after all four images load',async()=>{
 const OldImage=globalThis.Image;const sizes={'citadel-backdrop':[1536,1024],'citadel-portal':[1024,1536],'citadel-platform':[2172,724],'citadel-masonry':[1254,1254]};
 try{globalThis.Image=class{set src(url){const key=url.match(/(citadel-[a-z]+)\.png/)[1];[this.naturalWidth,this.naturalHeight]=sizes[key];queueMicrotask(()=>this.onload());}};const art=await import('../../../royale/phase-eight/environment.mjs?test-success');assert.equal(await art.prepareEclipseEnvironment(),true);assert.deepEqual(art.eclipseEnvironmentStatus(),{ready:true,errors:[]});
 globalThis.Image=class{set src(url){queueMicrotask(()=>this.onerror());}};const bad=await import('../../../royale/phase-eight/environment.mjs?test-failure');assert.equal(await bad.prepareEclipseEnvironment(),false);assert.equal(bad.eclipseEnvironmentStatus().ready,false);assert.equal(bad.eclipseEnvironmentStatus().errors.length,4);
 }finally{globalThis.Image=OldImage;}
});
