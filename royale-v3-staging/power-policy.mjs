// Shared production and staging policy. The point ledger is derived, never additively credited.
import {LEVEL_CAP,xpForLevel,maximumHP} from './levels.mjs';
export const MOVEMENT_POLICY_VERSION=1;
export const ACTIVE_POWER_SLOTS=4;
export const NEW_POWER_IDS=Object.freeze(['animalAllies','seismicSmash','niixxii']);
export const CURRENT_POWER_IDS=Object.freeze(['strength','superKick','fireball','flight','steel','roots','speed','whirlwind',...NEW_POWER_IDS]);
export const POWER_CAP=25;
const int=n=>Number.isInteger(n)&&n>=0&&n<=POWER_CAP;
const legacyRefund=n=>int(n)&&n<=20;
export function retireMovementPower(raw,heroLevel,{allowOverBudget=false}={}){
 const earned=Math.max(0,Math.floor(Number(heroLevel)||1)-1);
 const prior=raw?.movementPolicy;
 const removed=raw?.levels?.agility??0;
 const resetRevision=raw?.resetRevision??0;
 if(!Number.isSafeInteger(resetRevision)||resetRevision<0)return null;
 if(!legacyRefund(removed)||prior&&(prior.version!==1||!legacyRefund(prior.refunded)))return null;
 if(heroLevel<99&&(raw?.levels?.niixxii||raw?.equipped?.includes?.('niixxii')))return null;
 if(raw?.equipped?.includes?.('niixxii')&&!(raw?.levels?.niixxii>0))return null;
 if(raw?.levels){
  const values=CURRENT_POWER_IDS.map(id=>raw.levels[id]??(NEW_POWER_IDS.includes(id)?0:undefined));
  if(values.some(n=>!int(n)))return null;
  if(!allowOverBudget&&values.reduce((a,b)=>a+b,0)+removed>earned)return null;
 }
 const levels=Object.fromEntries(CURRENT_POWER_IDS.map(id=>[id,raw?.levels?.[id]??0]));
 const recovery=Object.fromEntries(CURRENT_POWER_IDS.filter(id=>id!=='speed').map(id=>[id,raw?.recovery?.[id]??0]));
 const equipped=Array.from({length:ACTIVE_POWER_SLOTS},(_,i)=>{
  const id=raw?.equipped?.[i];if(heroLevel>=99&&typeof id==='string'&&/^legend:(lightning|air|styrodog|sonic|styro|wastelander|venomis|atomdust)$/.test(id))return id;
  return CURRENT_POWER_IDS.includes(id)&&id!=='speed'?id:null;
 });
 return {...raw,levels,equipped,recovery,resetRevision,points:Math.max(0,earned-Object.values(levels).reduce((a,b)=>a+b,0)),
  movementPolicy:{version:1,refunded:prior?.refunded??removed}};
}
export function migratePowerSnapshot(snapshot,options){
 if(snapshot===null)return null;
 if(!snapshot||typeof snapshot!=='object'||Array.isArray(snapshot))throw Error('Invalid hero snapshot');
 const powers=retireMovementPower(snapshot.powers,snapshot.level,options);
 if(!powers)throw Error('Power ledger requires recovery; no progress was changed');
 const trophies=powers.equipped.filter(id=>id?.startsWith('legend:'));
 if(new Set(trophies).size!==trophies.length||trophies.some(id=>snapshot.legendary?.defeated?.[id.slice(7)]?.claimed!==true))
  throw Error('Defeat the legendary boss and claim its reward before equipping this power.');
 return {...snapshot,powers};
}
export function guardPowerSave(previous,incoming){
 const {level,xp,world}=incoming||{};
 if(!Number.isInteger(level)||level<1||level>LEVEL_CAP||!Number.isSafeInteger(xp)||xp<0||xp>=(level===LEVEL_CAP?1:xpForLevel(level)))throw Error('Invalid level or XP.');
 if(world?.location?.hp>maximumHP(level))throw Error('Invalid hero health.');
 const before=previous?migratePowerSnapshot(previous):null;
 const next=migratePowerSnapshot(incoming);
 if(before){
  if(before.powers.equipped[3]&&(!Array.isArray(incoming.powers?.equipped)||incoming.powers.equipped.length<ACTIVE_POWER_SLOTS))throw Error('This game tab has only three power slots. Reload before saving your four-slot hero.');
  if(next.powers.resetRevision!==before.powers.resetRevision)throw Error('Skill reset changed; reload the latest hero');
  if(next.level<before.level||CURRENT_POWER_IDS.some(id=>next.powers.levels[id]<before.powers.levels[id]))throw Error('Power progress changed; reload your hero');
  if(previous.powers?.movementPolicy?.version===1&&(incoming.powers?.levels?.agility||incoming.powers?.equipped?.includes('agility')))throw Error('Power rules changed; reload this game tab');
  next.powers.movementPolicy=before.powers.movementPolicy;
 }
 return next;
}
