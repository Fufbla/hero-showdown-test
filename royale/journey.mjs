import {LEVEL_CAP} from './progression.mjs';
import {regularMonsterDamage} from './combat-tuning.mjs';
import {matchingFlightBonus,refreshFlightEffect} from './flight-armor.mjs';
import {matchingAgilityBonus,refreshAgilityEffect} from './agility-armor.mjs';
import {matchingSpeedBonus} from './speed-armor.mjs';
import {matchingSuperKickBonus,refreshSuperKickEffect} from './super-kick-armor.mjs';
import {matchingWhirlwindBonus,refreshWhirlwindEffect} from './whirlwind-armor.mjs';
import {matchingStrengthBonus} from './strength-armor.mjs';
import {matchingRootsBonus,refreshRootsEffect} from './roots-armor.mjs';
import {matchingSteelBonus, refreshSteelEffect} from './steel-armor.mjs';
import {matchingFireballBonus} from './power-armor.mjs';
import {spawnLoot,normalizeLoot} from './world-loot.mjs';
import { matchingMerge, mergeEntitlement } from './legendary-state.mjs';
import { WORLD_REGIONS, TYPES, regionDefinition, regionCamps, regionSpawns, regionSurfaces, boardIndex, GATES } from './world.mjs';
import { LOOT, RESPAWN, worldClock, monsterXP, xpForLevel, maximumHP, regularLootOutcome } from './progression.mjs';
import { emptyInventory, equipmentBonuses, equipmentOutfit, itemDefinition, rollEquipment, armorOutfitForItem, equippedArmorOutfit, isRetiredHeadwear } from './equipment.mjs';
import { initialWorld } from './world-state.mjs';
import { equipmentStats, isBoss } from './powers.mjs';
import {ProjectilePool,clearProjectiles,compactProjectiles} from './projectiles.mjs';
import {cosmeticAppearance} from './cosmetics/state.mjs';

export function initializeJourney(g,save,now){
  g.loot=normalizeLoot(save?.loot||[],now());g.now=now;g.world=structuredClone(save?.world||initialWorld(now()));g.regionId=g.world.region;
  g.camps=regionCamps(g.regionId);g.healthRoots=save?.healthRoots||0;g.inventory=structuredClone(save?.inventory||emptyInventory());
  g.enemyShots=[];g.enemyShotPool=new ProjectilePool(64);g.treeVisit=false;g.bossEncounter=null;g.board=0;
}
export const journeyMethods={
  spawnEnemyShot(values){const p=this.enemyShotPool.acquire({...values,fxKind:values.bossShot?values.source?.attack?.kind:null});if(p)this.enemyShots.push(p);return p;},
  clearEnemyShots(){clearProjectiles(this.enemyShots,this.enemyShotPool);},
  removeEnemyShots(source){compactProjectiles(this.enemyShots,this.enemyShotPool,p=>p.source!==source);},
  nearPortal(){return !this.arenaScene&&!this.treeVisit&&this.camps.some(c=>Math.abs(this.hero.x-(c.x+90))<=90&&Math.abs(this.hero.y-c.y)<100);},
  getRegion(){return regionDefinition(this.regionId);},
  clock(){return worldClock(this.world.clockReference,this.now(),this.regionId);},
  refreshEquipment(){
    this._outfitInventory = null;
    const earned=equipmentBonuses(this.inventory,this.hero?.level||LEVEL_CAP),base=this.baseEquipment;
    const active=matchingMerge(this.inventory,this.hero?.level||LEVEL_CAP);if(this.legendary.active!==active)this.cancelMergeEffects();this.legendary.active=active;if(this.powers)this.powers.mergeEntitlement=mergeEntitlement(active);
    const previousSuperKickBonus=this.equipment?.superKickLevels||0;
    const previousWhirlwindBonus=this.equipment?.whirlwindLevels||0;
    const previousStrengthBonus=this.equipment?.strengthLevels||0;
    const previousRootsBonus=this.equipment?.rootsLevels||0;
    const previousFlightBonus=this.equipment?.flightLevels||0;
    const previousAgilityBonus=this.equipment?.agilityLevels||0;
    const previousSteelBonus=this.equipment?.steelLevels||0;
    this.equipment=equipmentStats(Object.fromEntries(Object.keys(earned).map(k=>[k,earned[k]+(base?.[k]||0)])));
    const bonus=matchingFireballBonus(this.inventory,this.hero?.level||1);
    if(bonus)this.equipment.fireballLevels=bonus;
    const steelBonus=matchingSteelBonus(this.inventory,this.hero?.level||1);
    if(steelBonus)this.equipment.steelLevels=steelBonus;
    if(previousSteelBonus!==steelBonus)refreshSteelEffect(this.powers);
    const rootsBonus=matchingRootsBonus(this.inventory,this.hero?.level||1);
    if(rootsBonus)this.equipment.rootsLevels=rootsBonus;
    if(previousRootsBonus!==rootsBonus)refreshRootsEffect(this.powers);
    const flightBonus=matchingFlightBonus(this.inventory,this.hero?.level||1);
    if(flightBonus)this.equipment.flightLevels=flightBonus;
    if(previousFlightBonus!==flightBonus)refreshFlightEffect(this.powers);
    const agilityBonus=matchingAgilityBonus(this.inventory,this.hero?.level||1);
    if(agilityBonus)this.equipment.agilityLevels=agilityBonus;
    if(previousAgilityBonus!==agilityBonus)refreshAgilityEffect(this.powers);
    const speedBonus=matchingSpeedBonus(this.inventory,this.hero?.level||1);
    if(speedBonus)this.equipment.speedLevels=speedBonus;
    const superKickBonus=matchingSuperKickBonus(this.inventory,this.hero?.level||1);
    if(superKickBonus)this.equipment.superKickLevels=superKickBonus;
    if(previousSuperKickBonus!==superKickBonus)refreshSuperKickEffect(this.powers);
    const whirlwindBonus=matchingWhirlwindBonus(this.inventory,this.hero?.level||1);
    if(whirlwindBonus)this.equipment.whirlwindLevels=whirlwindBonus;
    if(previousWhirlwindBonus!==whirlwindBonus)refreshWhirlwindEffect(this.powers);
    const strengthBonus=matchingStrengthBonus(this.inventory,this.hero?.level||1);
    if(strengthBonus)this.equipment.strengthLevels=strengthBonus;
    if(previousStrengthBonus!==strengthBonus && this.hero?.attack?.power==='strength'){
      this.hero.attack.stats=this.powers.stats('strength');
    }
  },
  visualOutfit(){const e=this.inventory.equipped;if(this._outfitInventory!==this.inventory||this._outfitSuit!==e.suit||this._outfitChest!==e.chest||this._outfitBoots!==e.boots||this._outfitBase!==this.outfit){this._outfitInventory=this.inventory;this._outfitSuit=e.suit;this._outfitChest=e.chest;this._outfitBoots=e.boots;this._outfitBase=this.outfit;this._visualOutfit=equipmentOutfit(this.inventory,this.outfit);}return {...this._visualOutfit,cosmetics:cosmeticAppearance(this.cosmetics)};},
  canSave(){return !this.hero.dead&&!this.inCombat();},
  canTravel(){return !this.treeVisit&&this.canSave()&&!this.bossEncounter&&this.inventory.pending.length===0&&!this.pendingMergeReward();},
  visitTree(){if(!this.canTravel())return false;this.treeVisit=true;return true;},
  leaveTree(){this.treeVisit=false;}, // Visiting is a modal sanctuary; the world location is never changed.
  useHealthRoot(){
    const h=this.hero;if(h.dead||this.healthRoots<1||h.hp>=h.maxHp)return false;
    this.healthRoots--;h.hp=Math.min(h.maxHp,h.hp+h.maxHp*.25);this.recordEconomy('heal');this.emit('heal');return true;
  },
  buyHealthRoot(){
    if(!this.nearTree()||!this.canSave()||this.healthRoots>=LOOT.rootLimit||this.hero.coins<LOOT.rootPrice)return false;
    this.hero.coins-=LOOT.rootPrice;this.healthRoots++;this.emit('purchase');return true;
  },
  equipItem(uid){
    if(!this.canSave()||!this.paused)return false;
    const item=this.inventory.items.find(i=>i.uid===uid);if(!item||isRetiredHeadwear(item))return false;
    const next=armorOutfitForItem(this.inventory,uid,this.hero.level),worn=equippedArmorOutfit(this.inventory,this.hero.level);
    if(!next.ok||((next.rarity==='legendary'||worn?.rarity==='legendary')&&!this.treeVisit))return false;
    this.inventory.equipped=next.equipped?{}:{...next.selection};
    this.recordEconomy('equip');this.refreshEquipment();return true;
  },
  discardItem(uid,confirmed=false){
    if(!confirmed||!this.canSave())return false;
    const i=this.inventory.items.findIndex(item=>item.uid===uid);if(i<0)return false;
    this.retireItem(uid);this.recordEconomy('discard');this.inventory.items.splice(i,1);for(const [part,id] of Object.entries(this.inventory.equipped))if(id===uid)delete this.inventory.equipped[part];
    this.refreshEquipment();return true;
  },
  resolveReward(uid,confirmed=false){
    // Pending boss rewards remain unclaimed, outside the carried equipment limit.
    if(!confirmed||!this.canSave()||!this.inventory.pending.length||isRetiredHeadwear(this.inventory.pending[0]))return false;
    if(uid===null){this.retireItem(this.inventory.pending[0].uid);this.recordEconomy('discard');this.inventory.pending.shift();return true;}
    const index=this.inventory.items.findIndex(i=>i.uid===uid);if(index<0)return false;
    this.retireItem(uid);this.recordEconomy('reward');this.inventory.items.splice(index,1,this.inventory.pending.shift());this.refreshEquipment();return true;
  },
  gainXP(amount){
    const h=this.hero;if(!Number.isFinite(amount)||amount<=0||h.level>=LEVEL_CAP)return;
    h.xp+=Math.floor(amount);
    while(h.level<LEVEL_CAP&&h.xp>=xpForLevel(h.level)){
      h.xp-=xpForLevel(h.level);h.level++;h.maxHp=maximumHP(h.level);h.hp=h.maxHp;this.powers.data.points++;this.emit('level',{level:h.level});
    }
    if(h.level===LEVEL_CAP)h.xp=0;
  },
  reward(e){
    if(e.rewarded||!Number.isFinite(e.hp)||e.hp>0||e.state!=='dead')return;e.rewarded=true;
    const h=this.hero,info=TYPES[e.type];if(!info)return;
    this.kills++;this.species.add(e.type);this.world.kills[e.type]=(this.world.kills[e.type]||0)+1;
    const summoned=e.summoned===true,xp=summoned?0:monsterXP(info.xp,h.level,e.level||info.level),regular=!isBoss(e),coins=regular&&!summoned?(this.clock().night?2:1):0;
    h.coins=Math.min(999999,h.coins+coins);this.gainXP(xp);
    let root=false,item=null;
    if(regular&&!summoned){
      const outcome=regularLootOutcome(this.random());
      if(outcome==='root'){spawnLoot(this,e,'root');root=true;}
      if(outcome==='equipment')item=rollEquipment(info.region,this.random,this.inventory.nextId);
      if(item){
        this.inventory.nextId++;
        // Reveal every item before the player accepts it, even when capacity remains.
        spawnLoot(this,e,'equipment',item);
      }
    }
    this.emit('reward',{x:e.x,y:e.y-24,xp,coins,root,item:!!item,enemy:info.name});
  },
  loadRegion(id,{x,y,checkpoint=false}={}){
    if(this.treeVisit)return false;
    if(this.arenaScene)this.leaveBoss('travel');
    this.powers.cancelEffects();this.hero.attack=null;this.hero.attackBuffer=null;this.clearEnemyShots();
    this.regionId=id;this.world.region=id;this.camps=regionCamps(id);this.surfaces=regionSurfaces(id);
    this.enemies=regionSpawns(id).map(([type,sx,surface],i)=>this.makeEnemy(type,sx,surface,i));
    const camp=this.camps[0],h=this.hero;
    Object.assign(h,{x:x??camp.x,y:y??camp.y,prevX:x??camp.x,prevY:y??camp.y,vx:0,vy:0,grounded:true,jumps:0,jumpBuffer:0,invulnerable:2,pose:'idle'});
    this.board=boardIndex(h.x);this.combatTimer=0;
    if(checkpoint){this.checkpoint=0;this.world.checkpoint={region:id,index:0};const key=`${id}:0`;if(!this.world.activated.includes(key))this.world.activated.push(key);}
    this.world.visits[`${id}:${this.board}`]=(this.world.visits[`${id}:${this.board}`]||0)+1;
    this.emit('region',{name:this.getRegion().name});
  },
  fastTravel(destination,revision){
    if(revision!==this.economy.revision||!this.canTravel()||this.hero.coins<100)return false;
    const {region,board=0,legendary}=destination||{};
    if(legendary){
      // Reserve the spend before the boss-entry snapshot so reopening cannot refund it.
      const before=structuredClone(this.economy),coins=this.hero.coins;
      this.hero.coins-=100;this.recordEconomy('purchase',-100);
      if(!this.enterLegendary(legendary)){this.hero.coins=coins;this.economy=before;return false;}
    }else{
      if(!Number.isInteger(region)||region<1||region>7||!Number.isInteger(board)||board<0||board>2)return false;
      if(!this.arenaScene&&region===this.regionId&&board===boardIndex(this.hero.x))return false;
      const camp=regionCamps(region)[board];
      this.loadRegion(region,{x:camp.x,y:camp.y});
      this.checkpoint=board;this.world.checkpoint={region,index:board};
      const key=`${region}:${board}`;if(!this.world.activated.includes(key))this.world.activated.push(key);
      this.hero.coins-=100;this.recordEconomy('purchase',-100);
    }
    this.emit('fast-travel');return true;
  },
  portalTravel(id){if(!this.nearPortal())return false;return this.travel(id);},
  travel(id){
    if(!this.canTravel()||!Number.isInteger(id)||id<1||id>7)return false;
    this.loadRegion(id,{checkpoint:true});return true;
  },
  usePassage(){
    if(!this.canTravel()||!this.hero.grounded)return false;
    const x=this.hero.x,id=this.regionId;
    if(x<110&&id>1){this.loadRegion(id-1,{checkpoint:true});return true;}
    if(x>GATES.forward-75&&id<7){
      this.loadRegion(id+1,{checkpoint:true});return true;
    }
    if(Math.abs(x-GATES.arena)<110)return this.enterBoss();
    return false;
  },
  // Retired menu command: only defeat may call respawn.
  returnCheckpoint(){return false;},
  enterBoard(index){
    if(index===this.board)return;this.board=index;
    const key=`${this.regionId}:${index}`,returning=!!this.world.visits[key];this.world.visits[key]=(this.world.visits[key]||0)+1;
    if(returning)for(const e of this.enemies)if(boardIndex(e.spawnX)===index&&e.state==='dead')e.respawn=0;
    this.emit('board');
  },
  respawnDelay(e){return RESPAWN[TYPES[e.type]?.rank]||RESPAWN.common;},
  // Lighting is universal; retain the established region 3–7 night difficulty.
  monsterDamage(e){if(e.legendaryHelper)return e.damage;if(isBoss(e))return e.damage??TYPES[e.type]?.damage??0;return regularMonsterDamage(TYPES[e.type].damage,this.regionId,this.clock().night);},
};
