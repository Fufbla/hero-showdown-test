import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,STEP} from '../../../royale/core.mjs';
import {cast} from '../../../royale/encounters/encounters.mjs';
import {beginCast,stepFight,phaseAt} from '../../../royale/encounters/combat.mjs';
import {drawGround,drawAttacks,useSheets} from '../../../royale/encounters/performance.mjs';
import {BOSSES} from '../../../royale/boss-data.mjs';
import {LEGENDARY} from '../../../royale/legendary-data.mjs';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const {createCanvas,loadImage}=createRequire(import.meta.url)('@napi-rs/canvas');
const sheets=await Promise.all(['strike-v2','eruption-v2'].map(name=>loadImage(fileURLToPath(new URL('../../../royale/encounters/'+name+'.webp',import.meta.url)))));
useSheets(...sheets);
test('production encounter roster, phases and unique techniques',()=>{
 assert.deepEqual(cast.map(f=>f.key),[...Object.keys(BOSSES),...Object.keys(LEGENDARY)]);
 assert.equal(new Set(cast.flatMap(f=>f.moves.map(m=>m.name))).size,80);
 assert.deepEqual([1,.601,.60,.301,.30,0].map(phaseAt),[1,1,2,2,3,3]);
 for(const im of sheets)assert.equal(im.width,896);
});
for(const kit of cast)for(const m of kit.moves)test(kit.title+' / '+m.name+' starts without markers and cleans up',()=>{
 const g=new Game(),id=kit.key;
 g.loadRegion((LEGENDARY[id]||BOSSES[id]).region,{checkpoint:true});
 if(LEGENDARY[id])g.startLegendaryScene(id);else g.startBossScene();
 const b=g.arenaScene.boss,h=g.hero;
 b.phase=m.index===4?3:m.index===3?2:1;
 h.x=b.x-170;h.invulnerable=30;
 const a=beginCast(b,m.index,h);
 const noDraw=new Proxy({},{get(){throw Error('Premature attack effect')}});
 drawGround(noDraw,b,0);drawAttacks(noDraw,b,0);
 const c=createCanvas(480,180).getContext('2d');c.scale(.25,.25);
 for(const op of ['strokeRect','fillText','strokeText','setLineDash'])c[op]=()=>assert.fail(op);
 let seen=false;
 for(let frame=0;frame<380;frame++){
  g.time+=STEP;
  b.breath=100;stepFight(g,b,STEP);
  if(g.time<a.warning-1e-6)assert.equal(b.traces.length,0);
  if(!seen&&b.traces.some(p=>p.age>=0)){
   drawGround(c,b,g.time);drawAttacks(c,b,g.time);
   seen=c.getImageData(0,0,480,180).data.some((v,i)=>i%4===3&&v>0);
  }
 }
 assert(seen);assert.equal(b.traces.length,0);assert.equal(b.guard,0);assert.equal(b.attack,null);
 beginCast(b,m.index,h);g.damageEnemy(b,1e9);
 assert.equal(b.state,'dead');assert.equal(b.attack,null);assert.equal(b.traces.length,0);
});
