function replace(s,a,b){if(!s.includes(a))throw Error('Phase 8 source boundary changed: '+a.slice(0,100));return s.replace(a,b);}
module.exports=function phaseEight(file,s){
 if(file==='royale/world.mjs'){
  s="import {ECLIPSE_REGION,ECLIPSE_TYPES,ECLIPSE_SURFACES,ECLIPSE_SPAWNS} from '../test-only/four-powers/phase-eight/data.mjs';\n"+s;
  s=replace(s,'export function regionSurfaces(id){','export function regionSurfaces(id){if(id===8)return ECLIPSE_SURFACES.map(s=>({...s}));');
  s=replace(s,'export function regionSpawns(id){','export function regionSpawns(id){if(id===8)return ECLIPSE_SPAWNS.map(s=>[...s]);');
  s+='\nWORLD_REGIONS.push(ECLIPSE_REGION);Object.assign(TYPES,ECLIPSE_TYPES);\n';
 }
 if(file==='royale/world-state.mjs'){s=replace(s,'[1,2,3,4,5,6,7]','[1,2,3,4,5,6,7,8]');s=replace(s,'integers(raw.unlocked,1,7)','integers(raw.unlocked,1,8)');s=replace(s,'integers(raw.bossVictories,1,7)','integers(raw.bossVictories,1,8)');s=s.replaceAll('[1-7]:[0-2]','[1-8]:[0-2]');}
 if(file==='royale/progression.mjs')s=s.replaceAll('region>7','region>8').replaceAll('region<7','region<8');
 if(file==='royale/audio.mjs')s=replace(s,'export const EXPLORATION_MUSIC=Object.freeze({',"export const EXPLORATION_MUSIC=Object.freeze({'region-8':{tempo:108,root:130.81,wave:'triangle',notes:[0,7,3,10,12,7,6,2],style:'eclipse citadel'},");
 if(file==='royale-v3-staging/gameplay/portal-layout.mjs')s=replace(s,'region<7?','region<8?');
 if(file==='royale-v3-staging/gameplay/world-loot.mjs')s=replace(s,'o.region<=7','o.region<=8');
 if(file==='royale-v3-staging/gameplay/boss-data.mjs'){
  s="import {ECLIPSE_MOVEMENT,ECLIPSE_BOSS,ECLIPSE_ATTACKS} from '../../test-only/four-powers/phase-eight/data.mjs';\n"+s;
  s=replace(s,'export const BOSS_MOVEMENT=Object.freeze({','export const BOSS_MOVEMENT=Object.freeze({8:ECLIPSE_MOVEMENT,');
  s=replace(s,'export const BOSSES=Object.freeze({','export const BOSSES=Object.freeze({8:ECLIPSE_BOSS,');
  s=replace(s,'export const BOSS_ATTACKS=Object.freeze({','export const BOSS_ATTACKS=Object.freeze({...ECLIPSE_ATTACKS,');
 }
 if(file==='royale-v3-staging/gameplay/boss-state.mjs')s=s.replaceAll('chest-[1-7]','chest-[1-8]');
 if(file==='royale-v3-staging/gameplay/bosses.mjs')s=replace(s,'w:region===4?240:140,h:region===4?165:180','w:region===8?170:region===4?240:140,h:region===8?216:region===4?165:180');
 if(file==='royale-v3-staging/bosses/art.mjs'){
  s="import {drawEclipseEnemy} from '../../test-only/four-powers/phase-eight/art.mjs';\n"+s;
  s="import {eclipseSpriteStatus} from '../../test-only/four-powers/phase-eight/sprites.mjs';\n"+s;
  s="import {eclipseEnvironmentStatus} from '../../test-only/four-powers/phase-eight/environment.mjs';\n"+s;
  s=replace(s,'get ready(){return this.current?',"get ready(){return this.current==='eclipse-phase-eight'?true:this.current?");
  s=replace(s,'prepare(region,{legacy=false}={}){',"prepare(region,{legacy=false}={}){if(region===8){this.current='eclipse-phase-eight';this.whenLoaded=Promise.resolve(true);return this.whenLoaded;}");
  s=replace(s,'step(b,time,dt,heroX){',"step(b,time,dt,heroX){if(b.boss&&b.region===8){this.prepare(8);return this.inspect(b);}");
  s=replace(s,'inspect(b){',"inspect(b){if(b.boss&&b.region===8)return {id:'eclipse-phase-eight',loaded:true,temporary:false,redesigned:true,error:null,sprites:eclipseSpriteStatus(),environment:eclipseEnvironmentStatus()};");
  s=replace(s,'draw(c,b,{time=0,alpha=1}={}){',"draw(c,b,{time=0,alpha=1}={}){if(b.boss&&b.region===8){drawEclipseEnemy(c,b,time,alpha);return;}");
 }
 if(file==='royale/boss-effects.mjs'){s=replace(s,'export const BOSS_FX_THEMES=Object.freeze({',"export const BOSS_FX_THEMES=Object.freeze({eclipse:['#ad87f5','#a5f1ff','atom'],");s=replace(s,"'atomdust','pollution'][b?.region]","'atomdust','pollution','eclipse'][b?.region]");}
 if(file==='royale/environment-art.mjs'){
  s="import {drawEclipseSky,drawEclipseSurface} from '../test-only/four-powers/phase-eight/art.mjs';\n"+s;
  s=replace(s,'sky(c,region,width,height,cameraX,cameraY,time,night){','sky(c,region,width,height,cameraX,cameraY,time,night){if(region.id===8){this.time=time;return drawEclipseSky(c,width,height,cameraX,cameraY,time,night);}');
  s=replace(s,'surface(c,s,region){','surface(c,s,region){if(region.id===8)return drawEclipseSurface(c,s,this.time);');
 }
 if(file==='royale-v3-staging/kingjames/renderer.mjs'){
  s="import {drawEclipseEnemy} from '../../test-only/four-powers/phase-eight/art.mjs';\n"+s;
  s=replace(s,'enemy(e,t,alpha){','enemy(e,t,alpha){if(drawEclipseEnemy(this.c,e,t,alpha))return;');
  s=replace(s,'for(let x=65;!game.arenaScene&&','for(let x=65;game.regionId!==8&&!game.arenaScene&&');
 }
 if(file==='royale-v3-staging/portals/journey-menu.mjs')s=replace(s,"'✧','✦'][region.id]","'✧','✦','◉'][region.id]");
 if(file==='royale-v3-staging/portals/runtime.mjs'){
  s="import {drawEclipsePortal} from '../../test-only/four-powers/phase-eight/art.mjs';\n"+s;
  s=replace(s,"export function drawPortal(c,x,y,region,time,label='FAST TRAVEL · PAID',game=null,kind='regular'){","export function drawPortal(c,x,y,region,time,label='FAST TRAVEL · PAID',game=null,kind='regular'){if(region===8)return drawEclipsePortal(c,x,y,time,label,kind);");
 }
 return s;
};
