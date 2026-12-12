import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Game,decodeSave} from '../../core.mjs';
import {WORLD_REGIONS} from '../../world.mjs';
import {regionPortals,travelQuote} from '../../../royale-v3-staging/gameplay/portal-layout.mjs';
import {guardEconomySave} from '../../../royale-v3-staging/gameplay/economy-save-guard.mjs';
import {LocalSession} from '../../local-coop/session.mjs';
test('existing seven-phase hero keeps progress and gains access to Eclipse Citadel',()=>{
 const g=new Game();g.hero.level=73;g.hero.xp=123;g.hero.coins=4567;g.loadRegion(7);const old=decodeSave(g.save());old.world.unlocked=[1,2,3,4,5,6,7];const d=decodeSave(JSON.stringify(old));assert(d);for(const key of ['level','xp','coins','look','inventory','cosmetics','powers','bossProgress'])assert.deepEqual(d[key],old[key],key);assert.deepEqual(d.world.location,old.world.location);assert.equal(d.world.region,7);assert.deepEqual(d.world.unlocked,[1,2,3,4,5,6,7,8]);assert.deepEqual(WORLD_REGIONS.map(r=>r.id),[1,2,3,4,5,6,7,8]);
});
test('free Phase 7 exit enters Phase 8; its entrance returns to Phase 7',()=>{
 const g=new Game(),exit=regionPortals(7).find(p=>p.role==='exit');g.loadRegion(7,{x:exit.x,y:exit.y});g.hero.coins=0;g.combatTimer=0;g.portalPickupGuard=null;g.enterPortal();assert.equal(g.regionId,8);assert.equal(g.hero.coins,0);assert(decodeSave(g.save()));const entry=regionPortals(8).find(p=>p.role==='entrance');g.hero.x=entry.x;g.hero.y=entry.y;g.portalPickupGuard=null;g.combatTimer=0;g.enterPortal();assert.equal(g.regionId,7);assert.equal(travelQuote(g,{region:8}).cost,3500);
});
test('Phase 8 boss reward is accepted once by the cloud save guard',()=>{
 const g=new Game();g.loadRegion(8);g.hero.level=99;const before=JSON.parse(g.save());assert(g.enterBoss());for(const e of g.enemies){e.hp=0;e.state='dead';}assert(g.completeBoss());const won=JSON.parse(g.save());assert.doesNotThrow(()=>guardEconomySave(before,won));assert.equal(g.availableChest().coins,3500);assert(g.claimChest());const claimed=JSON.parse(g.save());assert.doesNotThrow(()=>guardEconomySave(won,claimed));assert(decodeSave(JSON.stringify(claimed)));assert(!g.claimChest());const reopened=structuredClone(claimed);reopened.bossProgress.records[8].chest.state='available';assert.throws(()=>guardEconomySave(claimed,reopened));const invalid=structuredClone(claimed);invalid.bossProgress.records[8].chest.coins++;assert.throws(()=>guardEconomySave(claimed,invalid));
});
test('regular local co-op loads two existing Phase 8 heroes into shared combat',()=>{
 const selections=[0,1].map(i=>{const g=new Game();g.loadRegion(8);return {slot:1,profile:{identity:'live-eclipse-'+i,slots:[{slot_number:1,snapshot:JSON.parse(g.save())}],save:async()=>{}}};});const session=new LocalSession(selections);session.setPaused(false);for(let i=0;i<60;i++)session.step([{},{}]);assert(session.games.every(g=>g.regionId===8));assert.equal(session.games[0].enemies,session.games[1].enemies);
});
test('live bundle uses canonical Phase 8 art without the reserved profile',()=>{
 const manifest=JSON.parse(fs.readFileSync('_site/royale/release-manifest.json'));for(const f of ['data','art','sprites','environment'])assert(manifest.sourceHashes['royale/phase-eight/'+f+'.mjs']);assert(!Object.keys(manifest.sourceHashes).some(p=>p.startsWith('test-only/')));for(const f of ['hound','watcher','warden','sovereign','citadel-backdrop','citadel-platform','citadel-portal','citadel-masonry'])assert(fs.statSync('_site/royale/phase-eight/assets/'+f+'.png').size>1000);
});
