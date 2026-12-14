import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,decodeSave} from '../../../royale/core.mjs';
import {LEGENDARY_IDS} from '../../../royale/legendary-data.mjs';
import {normalizePowers,POWER_IDS} from '../../../royale/powers.mjs';
import {powerSlots} from '../../../royale/local-coop/power-hud.mjs';
import {guardPowerSave} from '../../power-policy.mjs';

function win(id){
 const g=new Game();
 g.started=true;g.hero.level=99;g.paused=true;
 g.powers.data=normalizePowers({levels:Object.fromEntries(POWER_IDS.map(k=>[k,1])),equipped:['strength','fireball','steel','roots']},99);
 assert.equal(g.equipPower(0,'legend:'+id),false);
 g.startLegendaryScene(id);
 g.pendingLegendaryVictory=id;
 for(const e of g.enemies){e.state='dead';e.hp=0;}
 assert(g.prepareLegendaryVictory());
 return g;
}
for(const [n,id] of LEGENDARY_IDS.entries())test('Learn and restore '+id+' without armor',()=>{
 const slot=n%4,g=win(id),key='legend:'+id,old=g.powers.data.equipped[slot];
 const before=decodeSave(g.save());
 assert(before);
 const forged=structuredClone(before);forged.powers.equipped[slot]=key;
 assert.equal(decodeSave(JSON.stringify(forged)),null);
 assert.throws(()=>guardPowerSave(before,forged),/legendary boss/);
 const opts={confirmed:true,revision:g.legendary.revision};
 assert.equal(g.claimMergeReward(id,[],[],{...opts,powerSlot:4}),false);
 assert(g.claimMergeReward(id,[],[],{...opts,powerSlot:slot}));
 const after=guardPowerSave(before,decodeSave(g.save()));
 assert.equal(after.powers.equipped[slot],key);
 assert.deepEqual(after.powers.levels,before.powers.levels);
 assert.equal(after.powers.points,before.powers.points);
 const hero=new Game({save:after});hero.paused=true;
 assert.equal(hero.legendary.active,null);
 assert(hero.equipPower(slot,old));assert(hero.equipPower(slot,key));
 assert.equal(hero.upgradePreview(key).ok,false);
 hero.paused=false;hero.hero.grounded=true;
 assert(hero.powers.activateSlot(slot));
 assert.equal(hero.powers.activateSlot(slot),false);
 for(let i=0;i<410;i++)hero.stepMerge(1/60);
 assert(powerSlots(hero)[slot].remaining>0);
 assert.equal(hero.mergeEffects.length+hero.mergeShots.length,0);
});
test('Existing victory with no chosen slot grants later access',()=>{
 const g=win('air');
 assert(g.claimMergeReward('air',[],[],{confirmed:true,revision:g.legendary.revision}));
 const hero=new Game({save:decodeSave(g.save())});hero.paused=true;
 assert.equal(hero.powers.data.equipped[0],'strength');
 assert(hero.equipPower(0,'legend:air'));
});
test('Suit bonus and copied ability share one cooldown',()=>{
 const g=win('sonic'),r=g.legendary.defeated.sonic;
 assert(g.claimMergeReward('sonic',r.pieces.map(p=>p.uid),[],{confirmed:true,revision:g.legendary.revision,powerSlot:0}));
 g.legendary.active='sonic';g.paused=false;
 assert(g.powers.activateSlot(0));
 assert.equal(g.mergeCooldowns.sonic,6);
 assert.equal(g.powers.activateSlot(4),false);
 assert.equal(g.mergeShots.length,1);
});
