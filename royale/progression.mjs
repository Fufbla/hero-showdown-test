export {LEVEL_CAP, PROGRESSION, xpForLevel, maximumHP} from '../royale-v3-staging/levels.mjs';
export function xpMultiplier(heroLevel,monsterLevel){
  const gap=heroLevel-monsterLevel;
  return gap<=3?1:gap<=6?.75:gap<=10?.35:.1;
}
// Keep weaker enemies worthwhile without turning zero-reward helpers into XP sources.
export function monsterXP(base,heroLevel,monsterLevel){
  if(!Number.isFinite(base)||base<=0)return 0;
  return Math.max(1,Math.floor(base*xpMultiplier(heroLevel,monsterLevel)));
}
export const CLOCK=Object.freeze({day:30*60*1000,night:10*60*1000});
export function worldClock(reference,now=Date.now(),region=1){
  // Every region shares the existing epoch and 30-minute day / 10-minute night.
  // A hero's starting region must not opt their account out of the cycle.
  const phase=Math.max(0,now-reference)%(CLOCK.day+CLOCK.night),night=phase>=CLOCK.day;
  return {night,remaining:Math.ceil(((night?CLOCK.day+CLOCK.night:CLOCK.day)-phase)/1000),phase:night?'Night':'Day'};
}
export function formatClock(clock){
  if(clock.remaining===null)return 'Permanent day';
  return `${clock.night?'☾':'☀'} ${clock.phase} · ${Math.floor(clock.remaining/60)}:${String(clock.remaining%60).padStart(2,'0')}`;
}
export const LOOT=Object.freeze({equipmentChance:.02,rootChance:.04,rootPrice:50,rootLimit:10,ordinaryChance:.12,rareChance:[0,0,0,0,.07,.08,.09,.10],inventoryLimit:20});
export function regularLootOutcome(roll){return roll<LOOT.equipmentChance?'equipment':roll<LOOT.equipmentChance+LOOT.rootChance?'root':null;}
export const RESPAWN=Object.freeze({common:18,strong:36,elite:150,safeDistance:160});
// A Phase 5 encounter coordinator will call this after a verified victory. No battle is fabricated here.
export function bossVictory(world,region){
  if(!Number.isInteger(region)||region<1||region>8||!world.unlocked.includes(region))return {ok:false};
  const first=!world.bossVictories.includes(region);
  if(first)world.bossVictories.push(region);
  if(region<8&&!world.unlocked.includes(region+1))world.unlocked.push(region+1);
  return {ok:true,first,coins:first?100:region===8?450:10};
}
