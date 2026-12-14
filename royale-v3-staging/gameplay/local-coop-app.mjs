import {championReady,preloadChampion} from '../../royale/encounters/performance.mjs';
import {LEVEL_CAP} from '../levels.mjs';
import {returnToWelcome} from '../../royale/welcome/navigation.mjs';
// Staging economy UI v1.
import {travelQuote} from './portal-layout.mjs?v=phase-portals-1';
import {coopRenderView} from '../../royale/local-coop/render-view.mjs';
// Generated staging equipment labels; co-op behavior is shared.
import {CloudProfile} from '../../royale/local-coop/cloud.mjs?v=20261108-coop-menus';
import {LocalSession,AUTOSAVE_MS,captureProgress} from '../../royale/local-coop/session.mjs?v=20261108-coop-menus';
import {HeroManager} from '../../royale/local-coop/hero-manager.mjs';
import {makePowerHUD} from '../../royale/local-coop/power-hud.mjs';
import {LocalInput,samplePad} from '../../royale/local-coop/input.mjs';
import {Game,STEP,decodeSave,xpForLevel} from '../../royale/core.mjs';
import {Renderer,drawHero} from '../../royale/renderer.mjs';
import {CapeCloth} from '../../royale/cape.mjs';
import {prepareStyleCMaterials} from '../../royale/style-c-materials.mjs';
import {bindStyleCGame} from '../../royale/style-c-live.mjs';
import {styleCDefault} from '../../royale/style-c-defaults.mjs';
import {WORLD_REGIONS} from '../../royale/world.mjs';
import {POWERS,POWER_CAP,ACTIVE_SLOTS} from '../../royale/powers.mjs';
import {skillResetPreview,applySkillReset} from '../../royale/skill-reset.mjs';
import {itemDefinition,ownedArmorOutfits,equipmentItemActive} from '../../royale/equipment.mjs';
import {clothingRuntime} from '../../royale/cosmetics/runtime.mjs';
import {selectedOutfit} from '../../royale/cosmetics/state.mjs';
import {STAT_KEYS,STAT_LABELS,formatStat} from '../../royale/costume-catalog.mjs';
import {LEGENDARY,MERGE_POWERS} from '../../royale/legendary-data.mjs';
import {BOSSES} from '../../royale/boss-data.mjs';
import {nearbyInteractions} from '../../royale/world-loot.mjs';
import {GameAudio,musicScene} from '../../royale/audio.mjs';

const $=id=>document.getElementById(id),qa=new URLSearchParams(location.search).get('qa')==='1';
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
const button=(label,action,disabled=false)=>{const b=el('button',label);b.type='button';b.disabled=disabled;b.onclick=action;return b;};
const statText=stats=>STAT_KEYS.filter(k=>stats?.[k]).map(k=>`${STAT_LABELS[k]} +${formatStat(k,stats[k])}`).join(' · ');
const cloudConfig=await fetch(new URL('../../royale/local-coop/config.json',import.meta.url),{cache:'no-store'}).then(r=>r.json());
const players=[0,1].map(()=>({profile:null,slot:null,ready:false,tab:'stats',focus:0,previous:new Set(),repeat:0,statusText:'',leaving:false}));
let session=null,renderer=null,cloth=new CapeCloth(),timer=null,artReady=false,starting=false,recovering=false,last=performance.now(),accumulator=0,hudTime=0,lastDraw=0,lastControllers=0,padSignature='',frameCap=60;
let testPads=null,measurement=null;const autosaveTimes=[];
const metrics=[];
const getPads=()=>testPads||navigator.getGamepads?.()||[];
const input=new LocalInput({getPads,onMenu:i=>{if(session?.active.has(i)){if(!session.paused)openMenu();else{session.ready[i]=false;renderPanel(i);}}},onDisconnect:i=>{if(session?.active.has(i)){openMenu();panelNote(i,'Controller disconnected. Reconnect it; this assignment stays with you.');}}});
const audio=new GameAudio({getItem:()=>null,setItem:()=>{}});
function note(message){($('setup').hidden?$('session-status'):$('setup-status')).textContent=message;}
function profileStatus(i,message){players[i].status.textContent=message;const status=$('save-'+i);if(status)status.textContent=message;}
function panelNote(i,message){players[i].statusText=message;const n=$('panel-'+i).querySelector('.menu-status');if(n)n.textContent=message;}
function controllersValid(){const pads=getPads(),sources=players.map(p=>p.control.value);return sources.every(s=>/^pad:\d+$/.test(s)&&pads[+s.slice(4)]?.connected)&&sources[0]!==sources[1];}
function updateStart(){
 const duplicate=players.every(p=>p.profile)&&players[0].profile.identity===players[1].profile.identity;
 $('start').disabled=starting||recovering||!!session||!artReady||manager.active||!controllersValid()||players.some(p=>!p.profile||!p.slot||!p.ready||p.busy)||duplicate;
 players.forEach((p,i)=>{p.readyButton.disabled=!p.profile||!p.slot||!getPads()[+p.control.value.slice(4)]?.connected||duplicate;p.readyButton.textContent=p.ready?'Ready ✓':'Ready';p.readyButton.setAttribute('aria-pressed',String(p.ready));});
 if(duplicate)note('Each player needs their own 10-digit account code.');
}
function configureInput(){
 const sources=players.map(p=>p.control.value||'keyboard');
 if(sources[0]===sources[1]&&sources[0].startsWith('pad:'))return;
 if(sources.join('|')!==input.sources.join('|'))input.configure(sources);
}
function renderChoices(i){
 const p=players[i];p.choices.replaceChildren();
 for(const row of p.profile.slots){
  const snap=row.snapshot,holder=el('div'),choice=button(snap?'':`Slot ${row.slot_number} · Create New Hero`,()=>{if(!snap){manager.open(i,row.slot_number,'create');return;}p.slot=row.slot_number;p.ready=false;renderChoices(i);updateStart();});holder.className='hero-slot';
  choice.className='hero-choice';choice.setAttribute('aria-pressed',String(p.slot===row.slot_number));
  if(snap){
   const canvas=el('canvas');canvas.width=240;canvas.height=180;choice.append(canvas);const g=new Game({save:decodeSave(JSON.stringify(snap))});
   const draw=clothing=>{const c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);drawHero(c,120,170,g.look,g.hero,0,1.45,{outfit:g.visualOutfit(),clothing});};
   draw(clothingRuntime.layers(g.cosmetics,g.look));
   const outfit=selectedOutfit(g.cosmetics);if(outfit&&g.cosmetics.visible)void clothingRuntime.loadOutfit(outfit).then(layers=>{if(canvas.isConnected)draw(layers);}).catch(()=>{});
   choice.append(el('span',snap.look.name),el('small',`Slot ${row.slot_number} · Level ${snap.level}`));
  }holder.append(choice);if(snap){const remove=button('Delete Hero',()=>manager.open(i,row.slot_number,'delete'));remove.className='delete-hero';remove.setAttribute('aria-label',`Delete ${snap.look.name} from Player ${i+1} Slot ${row.slot_number}`);holder.append(remove);}p.choices.append(holder);
 }
}
for(let i=0;i<2;i++){
 const p=players[i],card=el('article');card.className='player-card';
 card.innerHTML=`<h2>Player ${i+1}</h2><form class="login"><input id="code-${i}" type="password" inputmode="numeric" autocomplete="off" maxlength="10" placeholder="Your 10-digit code" aria-label="Player ${i+1} ten-digit code" required pattern="[0-9]{10}"><button type="submit">Load Heroes</button></form><p class="profile-status" role="status">Your account stays separate.</p><div class="hero-choices"></div><label for="control-${i}">Assign your controller</label><select id="control-${i}" aria-label="Player ${i+1} controller"><option value="">Connect a controller and press a button</option></select><button class="ready-button" aria-pressed="false" disabled>Ready</button>`;
 $('players').append(card);Object.assign(p,{card,status:card.querySelector('.profile-status'),choices:card.querySelector('.hero-choices'),control:$('control-'+i),readyButton:card.querySelector('.ready-button')});
 p.control.onchange=()=>{p.ready=false;configureInput();updateStart();};p.readyButton.onclick=()=>{p.ready=!p.ready;updateStart();};
 card.querySelector('form').onsubmit=async e=>{
  e.preventDefault();if(p.busy)return;p.busy=true;p.ready=false;updateStart();const submit=e.target.querySelector('button');submit.disabled=true;
  try{
   const profile=new CloudProfile({endpoint:cloudConfig.endpoint,heroEndpoint:cloudConfig.heroEndpoint,onStatus:message=>profileStatus(i,message)});await profile.login($('code-'+i).value.trim());$('code-'+i).value='';
   for(const row of profile.slots.filter(r=>r.snapshot)){await profile.prepare(row.slot_number);if(!decodeSave(JSON.stringify(row.snapshot)))throw Error('This hero needs recovery in the solo game.');}
   p.profile?.forget();p.profile=profile;p.slot=profile.slots.find(r=>r.snapshot)?.slot_number||null;profileStatus(i,p.slot?'Signed in · choose a hero.':'Choose an empty slot to create your hero.');renderChoices(i);
  }catch(e){profileStatus(i,e.message);}finally{p.busy=false;submit.disabled=false;updateStart();}
 };
}
const manager=new HeroManager({players,getPads,isPlaying:()=>!!session,onChange:i=>{renderChoices(i);updateStart();},onStatus:profileStatus});
function refreshControllers(now){
 if(now-lastControllers<500)return;lastControllers=now;
 const pads=[...getPads()].filter(p=>p?.connected&&p.mapping==='standard'),signature=pads.map(p=>p.index+':'+p.id).join('|');
 if(signature===padSignature)return;padSignature=signature;
 for(let i=0;i<2;i++){
  const p=players[i],old=p.control.value;p.control.querySelectorAll('option[data-pad]').forEach(o=>o.remove());
  for(const pad of pads){const o=el('option',`${qa?'Simulated c':'C'}ontroller ${pad.index+1} · ${pad.id.slice(0,38)}`);o.value='pad:'+pad.index;o.dataset.pad='';p.control.append(o);}
  if(old&&pads.some(p=>'pad:'+p.index===old))p.control.value=old;
  else if(!session){p.control.value=pads[i]?'pad:'+pads[i].index:'';p.ready=false;}
 }
 if(!session){configureInput();updateStart();}
}
const powerHUD=[];
function initHUD(){for(let i=0;i<2;i++){$('hud-'+i).hidden=false;$('hud-'+i).innerHTML=`<strong id="name-${i}"></strong><div class="health"><span id="hp-${i}"></span></div><div class="power-status" id="powers-${i}"></div><small id="stats-${i}"></small><small id="xp-${i}"></small><small class="save-status" id="save-${i}">Autosave every 8 seconds</small>`;powerHUD[i]=makePowerHUD($('powers-'+i),i);}}
async function start(){
 if($('start').disabled||starting||session)return;starting=true;updateStart();note('Loading both saved heroes…');
 let deadline;
 try{
  if(!controllersValid())throw Error('Assign two different connected controllers.');input.configure(players.map(p=>p.control.value));
  if(!qa){
   // Work on temporary slot lists. A timed-out load must not later replace the
   // profiles of a successful retry or create a second session.
   const selections=players.map(p=>({profile:p.profile,slot:p.slot}));
   const loaded=await Promise.race([
    Promise.all(selections.map(async({profile,slot})=>{
     const fresh=new CloudProfile({endpoint:profile.endpoint,heroEndpoint:profile.heroEndpoint});
     Object.assign(fresh,{access:profile.access,refresh:profile.refresh,identity:profile.identity});
     await fresh.load();await fresh.prepare(slot);return fresh;
    })),
    new Promise((_,reject)=>{deadline=setTimeout(()=>reject(Error('Hero loading took too long. Check your connection and press Start Game to retry.')),30000);})
   ]);
   if(selections.some((s,i)=>players[i].profile!==s.profile||players[i].slot!==s.slot))throw Error('Hero selection changed. Select Ready and try again.');
   loaded.forEach((p,i)=>Object.assign(players[i].profile,{access:p.access,refresh:p.refresh,slots:p.slots}));
  }
  if(!controllersValid())throw Error('Reconnect both assigned controllers and try again.');
  session=new LocalSession(players);$('setup').hidden=true;$('play').hidden=false;renderer?.destroy();renderer=new Renderer($('world'));bindStyleCGame(renderer.cloth,session.games[0]);bindStyleCGame(cloth,session.games[1]);initHUD();
  // Validate the complete first frame before enabling input or autosaving.
  renderer.draw(coopRenderView(session.games[0],session.visualLoot()),1,0);drawFollower(session.games[1],0,1);
  const Context=window.AudioContext||window.webkitAudioContext;if(Context)void audio.enable(Context).catch(()=>{});
  session.setPaused(false);input.clear();input.enabled=true;last=performance.now();accumulator=0;lastDraw=0;
  clearInterval(timer);timer=setInterval(()=>{if(qa)autosaveTimes.push(performance.now());void saveAll();},AUTOSAVE_MS);updateHUD();note(qa?'Practice · simulated controllers':'Local co-op · autosave on');
 }catch(e){await recoverSession(e,{save:false});}
 finally{clearTimeout(deadline);starting=false;updateStart();}
}
async function recoverSession(error,{save=true}={}){
 if(recovering)return;recovering=true;
 const failed=session;session=null;clearInterval(timer);timer=null;input.enabled=false;input.clear();accumulator=0;
 failed?.pause();audio.update('',false);renderer?.destroy();renderer=null;
 if($('menu').open)$('menu').close();$('play').hidden=true;$('setup').hidden=false;updateStart();
 note('Local co-op stopped: '+error.message+(save?' Preserving both checkpoints…':' Press Start Game to retry.'));
 try{
  if(save&&failed){const saved=await failed.saveAll();note('Local co-op stopped: '+error.message+(saved.every(r=>r.ok)?' Both heroes saved. Press Start Game to retry.':' A save is pending. Reconnect and press Start Game to recover your checkpoint.'));}
 }finally{
  for(const s of failed?.selections||[])s.profile.activeSlots?.delete(s.slot);
  recovering=false;updateStart();
 }
}
$('start').onclick=start;
$('setup-back')?.addEventListener('click',()=>{if(!session&&!manager.active)returnToWelcome();});
$('coop-creator-back')?.addEventListener('click',()=>manager.cancel());
function toast(text){$('toast').textContent=text;$('toast').hidden=false;$('toast').dataset.until=String(performance.now()+4500);}
async function saveOne(i){
 const active=session;if(!active?.active.has(i)||players[i].powerResetPending)return {ok:true};
 const result=await active.saveOne(i);if(session!==active)return result;
 if(result.ok&&players[i].travelPending){players[i].travelPending=false;renderPanel(i);}
 const label=$('save-'+i);label.textContent=result.ok?(qa?'Practice checkpoint':`Saved ${new Date().toLocaleTimeString()}`):'Save pending · retrying';label.dataset.error=String(!result.ok);
 if(!result.ok){panelNote(i,result.error);if(result.conflict){openMenu();panelNote(i,result.error);}}return result;
}
function saveAll(){return Promise.all([...session?.active||[]].map(saveOne));}
function openMenu(){
 if(!session)return;
 if(!session.paused)session.pause();input.enabled=false;input.clear();accumulator=0;
 if(!$('menu').open)$('menu').showModal();renderPanels();audio.update('',false);
}
function markReady(i){
 if(players.some(p=>p.travelPending||p.powerResetPending))return;
 if(players.some(p=>p.leaveRequested||p.leaving))return;
 if(players[i].profile.blocked?.has(players[i].slot)){panelNote(i,'A newer cloud save exists. Reload before continuing. Your checkpoint is retained.');return;}
 const source=input.sources[i],pad=getPads()[+source.slice(4)];if(!pad?.connected){panelNote(i,'Reconnect your assigned controller before selecting Ready.');return;}
 const resumed=session.markReady(i,!session.ready[i]);renderPanels();
 if(resumed){$('menu').close();input.clear();input.enabled=true;last=performance.now();accumulator=0;}
}
function requestLeave(i){
 if(!session?.active.has(i)||players[i].leaving||players.some(p=>p.powerResetPending))return;
 players[i].leaveRequested=true;session.ready[i]=false;players[i].focus=0;renderPanel(i);
 $('panel-'+i).querySelector('[data-keep-playing]')?.focus();
}
function cancelLeave(i){players[i].leaveRequested=false;players[i].focus=0;renderPanel(i);}
async function leave(i){
 if(!players[i].leaveRequested){requestLeave(i);return;}
 players[i].leaveRequested=false;
 if(players[i].leaving||players.some(p=>p.powerResetPending))return;players[i].leaving=true;renderPanel(i);
 const result=await session.leave(i);players[i].leaving=false;
 if(!result.ok){panelNote(i,'Final save is pending. Retry Leave when connected. '+result.error);renderPanel(i);return;}
 players[i].profile.forget?.();$('hud-'+i).hidden=true;$('panel-'+i).hidden=true;
 if(!session.active.size){clearInterval(timer);session=null;input.enabled=false;input.clear();$('menu').close();$('play').hidden=true;$('setup').hidden=false;players.forEach((p,i)=>{p.profile=null;p.slot=null;p.ready=false;p.choices.replaceChildren();profileStatus(i,'Signed out. Enter your code to play again.');});updateStart();note('Both heroes saved.');return;}
 if(session.leaving.size||players.some(p=>p.leaveRequested)){session.setPaused(true);renderPanels();return;}
 $('menu').close();input.clear();input.enabled=true;last=performance.now();accumulator=0;renderer.scene=null;bindStyleCGame(renderer.cloth,session.games[session.leader]);note(`Player ${session.leader+1} continues solo · autosave on`);
}
$('pause').onclick=openMenu;$('menu').addEventListener('cancel',e=>{e.preventDefault();const panel=document.activeElement?.closest('.menu-panel'),i=panel?Number(panel.id.slice(-1)):-1;if(players[i]?.leaveRequested)cancelLeave(i);});
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('play').requestFullscreen();}catch{note('Full screen is unavailable in this browser.');}};
$('frame-rate').onchange=()=>{frameCap=+$('frame-rate').value;};
async function act(i,method,args=[]){
 if(method==='enterLegendary'&&players.some(p=>p.powerResetPending))return false;
 if(!session.active.has(i)||session.ready[i]||players[i].leaving||players[i].travelPending||players[i].powerResetPending||players[i].profile.blocked?.has(players[i].slot))return false;
 try{const result=session.command(i,method,args);if(result===false||result?.ok===false){panelNote(i,result?.error||'Check this action’s requirements and leave combat first.');return false;}
  if(method==='enterLegendary'){for(const n of session.active)players[n].travelPending=true;renderPanels();updateHUD();await Promise.all([...session.active].map(n=>saveOne(n)));return true;}
  if(method==='fastTravel')players[i].travelPending=true;
  renderPanel(i);updateHUD();if(method==='fastTravel')await saveOne(i);else void saveOne(i);return true;
 }catch(e){panelNote(i,e.message);return false;}
}
async function resetPlayerSkills(i){
 const p=players[i],g=session.games[i],choice=p.resetChoice;
 if(!choice||p.powerResetPending||session.ready[i]||p.profile.blocked?.has(p.slot))return;
 delete p.resetChoice;
 if(choice.revision!==g.economy.revision){renderPanel(i);panelNote(i,'Your hero changed. Review the reset again.');return;}
 const quote=skillResetPreview(g);if(!quote.ok){renderPanel(i);panelNote(i,quote.error);return;}
 p.powerResetPending=true;renderPanels();
 try{
  const result=await p.profile.resetPowers(p.slot,captureProgress(g));
  if(!result?.ok||!result.snapshot)throw Error('The reset was not confirmed. Reload this hero before continuing.');
  applySkillReset(g,result.snapshot);p.selectedPower=null;delete p.chooseSlot;
  p.statusText=`Skills reset for 1,000 coins. ${g.powers.data.points} Power Points available.`;
 }catch(error){p.statusText=error.message;}finally{p.powerResetPending=false;renderPanels();updateHUD();}
}
function renderPanels(){$('pause-panels').classList.toggle('solo',session.active.size===1);$('menu').querySelector('.pause-header p').textContent=session.active.size===2?'D-pad / stick: move · A / Cross: select · B / Circle: back · LB / RB: tabs. Both select Ready to resume.':'Your hero continues solo. Select Ready to resume.';for(let i=0;i<2;i++)renderPanel(i);}
function renderPanel(i){
 const root=$('panel-'+i),p=players[i],g=session.games[i];const previous=menuItems(root)[p.focus],focusKey=previous?.dataset.menuKey||previous?.getAttribute('aria-label')||previous?.textContent;p.selectMenu=null;root.hidden=!session.active.has(i);if(root.hidden)return;root.replaceChildren();
 root.append(el('h3',`PLAYER ${i+1} · ${g.look.name}`),el('p',`LV ${g.hero.level} · ${g.hero.coins} coins · ${g.powers.data.points} Power Points`));
 if(p.leaveRequested){
  const prompt=el('section');prompt.className='leave-confirm';prompt.setAttribute('role','group');prompt.setAttribute('aria-label',`Confirm Player ${i+1} leaving co-op`);
  const keep=button('Keep Playing',()=>cancelLeave(i));keep.dataset.keepPlaying='';
  prompt.append(el('h4','Are you sure you want to leave co-op?'),el('p',session.active.size>1?'Your hero will be saved before you leave. The other player can keep playing.':'Your hero will be saved before returning to co-op setup.'),keep,button('Yes, Save & Leave',()=>void leave(i)));
  root.append(prompt);highlight(root,p);return;
 }
 const back=button('‹ Back',()=>{if(p.tab==='stats')markReady(i);else{p.tab='stats';p.focus=0;renderPanel(i);}});back.className='coop-panel-back';root.prepend(back);
 if(session.ready[i]){const message=el('p',`PLAYER ${i+1} READY — WAITING FOR PLAYER ${i===0?2:1}`);message.className='ready-message';root.append(message);}
 else{
  const nav=el('nav');nav.className='menu-tabs';
  for(const [id,label] of [['stats','Hero Stats'],['tree','Tree of Eris'],['gear','Equipment'],['travel','World'],]){const b=button(label,()=>{p.tab=id;p.portal=false;p.focus=0;if(id==='tree')void act(i,'visitTree');else renderPanel(i);});b.setAttribute('aria-pressed',String(p.tab===id));nav.append(b);}root.append(nav);
  const content=el('div');content.className='menu-section';root.append(content);
  const row=(label,...controls)=>{const r=el('div');r.className='item-row';r.append(el('span',label),...controls);content.append(r);};
  if(p.tab==='stats'){
   const stats=el('p',`Health ${Math.ceil(g.hero.hp)} / ${g.hero.maxHp}\n${g.hero.level===LEVEL_CAP?'MAX LEVEL':'XP '+g.hero.xp+' / '+xpForLevel(g.hero.level)}\nHealth Roots ${g.healthRoots} / 10\nEquipment ${g.inventory.items.length} / 20\n${g.getRegion().name}`);stats.className='stats';stats.style.whiteSpace='pre-line';content.append(stats);
   content.append(el('p',`Natural strength ${10+2*(g.hero.level-1)} · Running speed +${formatStat('moveSpeed',g.powers.speed)} · Attack speed +${formatStat('attackSpeed',g.powers.attackRate-1)}`),el('p','Equipment bonuses: '+(statText(g.equipment)||'None')));
   content.append(button('Save My Hero',()=>void saveOne(i)),button('Use Health Root',()=>act(i,'useHealthRoot'),!g.healthRoots||g.hero.dead));
   content.append(el('p','Power slots: LB, RB, RT, LT. Push the left stick fully to run. View/Select: Villain Merge. Autosave every 8 seconds. If your controller disconnects, reconnect the same controller. Your assignment is retained.'));
  }
  if(p.tab==='tree'){
   content.append(el('h4','Tree of Eris'),button('Upgrade Powers',()=>{p.treeSection='powers';renderPanel(i);}),button('Costume Wardrobe',()=>{p.treeSection='wardrobe';renderPanel(i);}));
   if(p.treeSection==='wardrobe'){content.append(button('Equipment & wardrobe',()=>{p.tab='gear';renderPanel(i);}),button('Villain Merge',()=>{p.tab='merge';renderPanel(i);}));}
   else{
   content.append(button(g.treeVisit?'At Tree of Eris':'Visit Tree of Eris',()=>act(i,'visitTree'),!g.canTravel()));
   content.append(el('p','Flight is passive: press Jump three times to fly, steer with the directions, and double-tap Jump again to cancel. It uses no power slot.'));
   if(!g.canSave())content.append(el('p','Resume and spend five seconds out of combat before changing powers.'));
   const slots=el('div');slots.className='slot-actions';content.append(el('p',p.selectedPower?`Assign ${POWERS[p.selectedPower].name} to a slot. An equipped power swaps places.`:'Select an owned power below, then choose a slot.'),slots);
   for(let slot=0;slot<ACTIVE_SLOTS;slot++){
    const current=g.powers.data.equipped[slot],choose=button(`Slot ${slot+1} · ${POWERS[current]?.name||'Empty'}`,()=>{
     if(p.selectedPower)void act(i,'equipPower',[slot,p.selectedPower]);
     else{p.chooseSlot=slot;renderPanel(i);focusMenu(i,`power-choice-${Object.keys(POWERS).find(id=>!POWERS[id].passive&&g.powers.data.levels[id])}`);}
    },!g.canSave());choose.dataset.menuKey=`assign-slot-${slot}`;choose.setAttribute('aria-label',`Player ${i+1} ${p.selectedPower?'Assign '+POWERS[p.selectedPower].name+' to ':'Choose power for '}Slot ${slot+1}`);slots.append(choose);
    if(current){const clear=button(`Clear Slot ${slot+1}`,()=>act(i,'equipPower',[slot,null]),!g.canSave());clear.dataset.menuKey=`clear-slot-${slot}`;slots.append(clear);}
   }
   for(const [id,def] of Object.entries(POWERS)){
    if(def.boss&&!g.ownsActivePower(id))continue;
    const owned=g.ownsActivePower(id),choice=button(def.boss?'★ '+def.name+' · Legendary':g.hero.level<def.requiredLevel?'Niixxii · Locked until hero level 99':`${def.icon} ${def.name} · Lv ${g.powers.data.levels[id]}/${POWER_CAP}${g.powers.data.levels[id]===POWER_CAP?" ★":""}${def.passive?' · Passive':''}`,()=>{
     p.selectedPower=id;if(p.chooseSlot!==undefined){const slot=p.chooseSlot;delete p.chooseSlot;void act(i,'equipPower',[slot,id]);}else{renderPanel(i);focusMenu(i,'assign-slot-0');}
    },!owned||def.passive||!g.canSave());choice.dataset.menuKey=`power-choice-${id}`;choice.setAttribute('aria-pressed',String(p.selectedPower===id));
    if(def.boss){row('',choice);continue;}
    const upgrade=button('+1',()=>act(i,'upgradePower',[id,1]),!g.upgradePreview(id,1).ok||!g.canSave());upgrade.setAttribute('aria-label',`Upgrade ${def.name}`);row('',choice,upgrade);
    if(id==='niixxii'){
      const rank=g.powers.data.levels[id],info=el('p',def.summary+' '+(rank?(rank+4)+' s':'Unlearned')+' · '+(rank===POWER_CAP?'Maximum rank':'Next rank '+(rank+5)+' s')+' · 30 s cooldown after exit.');
      info.className='spirit-info';content.append(info);
    }
   }
   if(p.selectedPower||p.chooseSlot!==undefined)content.append(button('Cancel power selection',()=>{p.selectedPower=null;delete p.chooseSlot;renderPanel(i);}));
   const reset=skillResetPreview(g);
   const resetButton=button('Reset skills · 1,000 coins',()=>{p.resetChoice={revision:g.economy.revision};renderPanel(i);},!reset.ok||!p.profile.resetPowers);
   resetButton.setAttribute('aria-label',`Player ${i+1} Reset skills · 1,000 coins`);content.append(resetButton);
   if(!reset.ok)content.append(el('p',reset.error));
   if(p.resetChoice&&reset.ok)content.append(el('p',`Spend 1,000 coins to refund ${reset.refunded} invested points? You will have ${reset.points} Power Points to reassign. Your four power slots will be cleared. Your hero level, equipment and Villain Merge stay the same.`),button('Confirm reset · 1,000 coins',()=>void resetPlayerSkills(i)),button('Keep my skills',()=>{delete p.resetChoice;renderPanel(i);}));
   const merge=g.mergeAbility();if(merge)content.append(el('p',`Slot 4 · ${merge.icon} ${merge.name} · Villain Merge`));
   if(g.treeVisit)content.append(button('Buy Health Root · 50 coins',()=>act(i,'buyHealthRoot'),!g.canSave()));
  }
  }
  if(p.tab==='gear'){
   content.append(el('p',`${g.inventory.items.length}/20 equipment. Armor grants stat bonuses only and never changes your appearance. Sales use your own coin balance.`));
   content.append(el('h4','Matching armor sets'));
   for(const outfit of ownedArmorOutfits(g.inventory,g.hero.level))row(`${outfit.name}${outfit.equipped?' · equipped':outfit.ok?' · complete':' · '+outfit.error}\n${statText(outfit.stats)}`,button(outfit.equipped?'Unequip armor':'Equip armor',()=>act(i,'equipItem',[outfit.uid]),!g.canSave()||!outfit.ok));
   content.append(el('h4','Owned equipment'));
   for(const item of g.inventory.items.filter(equipmentItemActive)){const def=itemDefinition(item),worn=Object.values(g.inventory.equipped).includes(item.uid),sale=g.salePreview(item.uid);row(`${def?.name||item.catalogId}${worn?' · equipped':''} · LV ${def?.level||1} · ${def?.rarity||''}\n${statText(def?.stats)}`,button(`Sell · ${sale.value||0} coins`,()=>act(i,'sellItem',[item.uid,{confirmed:true,revision:g.economy.revision}]),!sale.ok||worn));}
   for(const hit of nearbyInteractions(g).filter(x=>x.kind==='loot'))row(hit.label,button('Pick up my copy',()=>act(i,'pickupLoot',[hit.id]),hit.loot.kind==='equipment'&&g.inventory.items.length>=20));
   if(g.inventory.pending.length){
    const reward=g.inventory.pending[0];content.append(el('p',`${g.inventory.pending.length} boss rewards waiting. Next: ${itemDefinition(reward)?.name||reward.catalogId}.`),button('Keep next reward',()=>act(i,'acceptReward'),g.inventory.items.length>=20||!g.canSave()));
    const choose=el('select');choose.setAttribute('aria-label',`Player ${i+1} reward replacement`);choose.append(new Option('Discard the new reward',''));
    for(const item of g.inventory.items)choose.append(new Option('Replace '+(itemDefinition(item)?.name||item.catalogId),item.uid));
    content.append(choose,button('Review reward choice',()=>{p.rewardChoice={uid:choose.value||null,reward:reward.uid,revision:g.economy.revision};renderPanel(i);},!g.canSave()));
    if(p.rewardChoice){const choice=p.rewardChoice;content.append(el('p',choice.uid?'Replace the selected carried item? The old item will be permanently discarded.':'Discard this new boss reward? It cannot be recovered.'),button('Confirm reward choice',()=>{p.rewardChoice=null;if(choice.revision!==g.economy.revision||choice.reward!==g.inventory.pending[0]?.uid){renderPanel(i);panelNote(i,'Equipment changed. Review your choice again.');return;}void act(i,'resolveReward',[choice.uid,true]);},!g.canSave()),button('Keep my equipment',()=>{p.rewardChoice=null;renderPanel(i);}));}
   }
   content.append(button('Collect Boss Chest',()=>act(i,'claimChest'),!g.availableChest()||!g.canSave()));
  }
  if(p.tab==='travel'){
   content.append(el('p',session.active.size>1?'Individual fast travel is unavailable while sharing one screen. Use entrance and exit portals together for free.':'Every fast-travel trip is paid. Return trips are charged separately.'));
   if(g.treeVisit)content.append(button('Leave Tree to travel',()=>act(i,'leaveTree')));
   for(const region of WORLD_REGIONS){const quote=travelQuote(g,{region:region.id,board:0});const b=button(`${region.name} · ${quote?quote.cost.toLocaleString()+' Coins':'Locked'}`,()=>{p.travelChoice={region:region.id,board:0,revision:g.economy.revision};renderPanel(i);},!quote||!g.canTravel()||session.active.size>1||region.id===g.regionId&&g.board===0);b.className='region-button';content.append(b);}
   if(p.travelChoice){const q=p.travelChoice,quote=travelQuote(g,q);if(quote){const cost=quote.cost,price=cost.toLocaleString();content.append(el('h4',`Fast Travel — ${price} Coins`),el('p',g.hero.coins<cost?`Not enough coins! This trip costs ${price} coins.`:`Teleport to this destination for ${price} coins?`),button(`Travel — ${price} Coins`,()=>{delete p.travelChoice;void act(i,'fastTravel',[{region:q.region,board:q.board},q.revision]);},g.hero.coins<cost||session.active.size>1),button('Cancel',()=>{delete p.travelChoice;renderPanel(i);}));}}
  }
  if(p.tab==='merge'){
   const id=g.pendingMergeReward();
   if(id){const record=g.legendary.defeated[id],keep=new Set(record.pieces.map(p=>p.uid)),discard=new Set();content.append(el('p','Select new pieces to keep and carried equipment to discard. Unselected new pieces are destroyed when confirmed.'));
    let powerSlot=null;
    const caption=el('p','Learn '+MERGE_POWERS[id].name+' · Equip later in Superpowers');
    content.append(caption);
    for(const slot of [0,1,2,3,null]){
     const text=slot===null?'Equip later':'Slot '+(slot+1)+' · '+(POWERS[g.powers.data.equipped[slot]]?.name||'Empty');
     content.append(button(text,()=>{powerSlot=slot;caption.textContent=MERGE_POWERS[id].name+' · '+(slot===null?text:'Equip in slot '+(slot+1));}));
    }
    for(const [items,set,verb,checked] of [[record.pieces,keep,'Keep',true],[g.inventory.items,discard,'Discard',false]])for(const item of items){const label=el('label'),check=el('input');check.type='checkbox';check.checked=checked;check.onchange=()=>{check.checked?set.add(item.uid):set.delete(item.uid);};label.append(check,document.createTextNode(`${verb} ${itemDefinition(item)?.name||item.catalogId}`));content.append(label,el('br'));}
    content.append(button('Confirm equipment choices',()=>{if(g.inventory.items.length-discard.size+keep.size>20){panelNote(i,'Choose enough equipment to discard to stay within 20 slots.');return;}void act(i,'claimMergeReward',[id,[...keep],[...discard],{confirmed:true,revision:g.legendary.revision,powerSlot}]);},!g.canSave()));
   }
   for(const [id,def] of Object.entries(LEGENDARY))content.append(button(def.name+' · 3,500 Coins per hero',()=>{p.legendaryTravel={id,revisions:Object.fromEntries([...session.active].map(n=>[n,session.games[n].economy.revision]))};renderPanel(i);},g.hero.level<99||!g.canTravel()));
   if(p.legendaryTravel){const choice=p.legendaryTravel;content.append(el('h4','Shared arena travel — 3,500 Coins per hero'),el('p','Every active hero pays 3,500 coins after successful entry. Both heroes must meet the arena requirements. Return visits also cost coins.'),button('Confirm paid arena travel',()=>{delete p.legendaryTravel;void act(i,'enterLegendary',[choice.id,choice.revisions]);},[...session.active].some(n=>session.games[n].hero.coins<3500)),button('Cancel',()=>{delete p.legendaryTravel;renderPanel(i);}));}
   for(const [id,record] of Object.entries(g.legendary.defeated))if(record.claimed)content.append(button('Activate '+LEGENDARY[id].name,()=>act(i,'activateMergeSet',[id]),!g.treeVisit||!g.canSave()));
  }
 }
 if(p.powerResetPending)root.append(el('p','Saving skill reset…'));
 if(p.travelPending)root.append(el('p','Fast travel save pending. Retry before resuming.'),button('Retry travel save',()=>void saveOne(i)));
 const status=el('p',p.statusText);status.className='menu-status';status.setAttribute('role','status');root.append(status);
 const footer=el('footer');footer.className='menu-actions';footer.append(button(session.ready[i]?'Cancel Ready':'Ready / Resume',()=>markReady(i),p.leaving||p.travelPending||players.some(p=>p.powerResetPending)),button(p.leaving?'Saving…':'Leave Local Co-op',()=>requestLeave(i),p.leaving||players.some(p=>p.powerResetPending)));root.append(footer);if(p.powerResetPending||p.profile.blocked?.has(p.slot))root.querySelectorAll('button,select,input').forEach(n=>n.disabled=true);const restored=menuItems(root).findIndex(n=>(n.dataset.menuKey||n.getAttribute('aria-label')||n.textContent)===focusKey);if(restored>=0)p.focus=restored;highlight(root,p);
}
const menuItems=root=>[...root.querySelectorAll('button,select,input'),...(!session&&root.classList.contains('player-card')?[$('setup-back'),...(!$('start').disabled?[$('start')]:[])]:[])].filter(n=>!n.disabled&&n.getClientRects().length);
function highlight(root,p){const controls=menuItems(root);p.focus=Math.max(0,Math.min(p.focus,controls.length-1));root.querySelectorAll('.controller-focus').forEach(n=>n.classList.remove('controller-focus'));controls[p.focus]?.classList.add('controller-focus');return controls;}
function focusMenu(i,key){const root=$('panel-'+i),p=players[i],controls=menuItems(root);const index=controls.findIndex(n=>n.dataset.menuKey===key);if(index>=0)p.focus=index;highlight(root,p);controls[p.focus]?.scrollIntoView({block:'nearest'});}
function closeSelector(i){const p=players[i],menu=p.selectMenu;if(!menu)return;menu.remove();p.selectMenu=null;p.focus=p.selectorFocus;highlight(session?$('panel-'+i):p.card,p);}
function openSelector(i,source){
 const p=players[i],root=session?$('panel-'+i):p.card,menu=el('div');menu.className='local-selector';menu.setAttribute('role','group');menu.setAttribute('aria-label',source.getAttribute('aria-label')||'Choose an option');
 menu.append(el('h3',source.getAttribute('aria-label')||'Choose an option'));
 for(const option of source.options){if(option.disabled||option.hidden)continue;menu.append(button(option.textContent,()=>{source.value=option.value;closeSelector(i);source.dispatchEvent(new Event('change',{bubbles:true}));}));}
 menu.append(button('Cancel',()=>closeSelector(i)));p.selectorFocus=p.focus;p.focus=0;p.selectMenu=menu;root.append(menu);highlight(menu,p);menu.scrollIntoView({block:'nearest'});
}
function navigateController(i,now,managementHandled=false){
 const source=input.sources[i];if(!source?.startsWith('pad:'))return;
 const p=players[i],pad=getPads()[+source.slice(4)];if(!pad?.connected)return;
 const state=samplePad(pad,p.previous);p.previous=state.held;
 if(managementHandled||manager.active||p.busy)return;
 const root=p.selectMenu||(session?$('panel-'+i):p.card);if(session&&(!session.paused||!session.active.has(i)||p.leaving))return;
 const controls=highlight(root,p),active=controls[p.focus];if(!active)return;
 if(state.edges.has('kick')){
  if(p.selectMenu){closeSelector(i);return;}
  if(!session){returnToWelcome();return;}
  if(session){if(p.leaveRequested){cancelLeave(i);return;}if(session.ready[i]){session.ready[i]=false;}else if(p.resetChoice)delete p.resetChoice;else if(p.rewardChoice)p.rewardChoice=null;else if(p.selectedPower||p.chooseSlot!==undefined){p.selectedPower=null;delete p.chooseSlot;}else{p.tab='stats';p.focus=0;}renderPanel(i);}return;
 }
 if(session&&!p.selectMenu&&!p.leaveRequested&&!session.ready[i]&&(state.edges.has('power0')||state.edges.has('power1'))){const tabs=['stats','tree','gear','travel'];p.tab=tabs[(tabs.indexOf(p.tab)+tabs.length+(state.edges.has('power1')?1:-1))%tabs.length];p.focus=0;p.portal=false;if(p.tab==='tree')void act(i,'visitTree');else renderPanel(i);return;}
 if(state.edges.has('jump')){
  if(active.type==='checkbox'){active.checked=!active.checked;active.dispatchEvent(new Event('change'));}
  else if(active.tagName==='INPUT')manager.text(i,active);
  else if(active.tagName==='SELECT')openSelector(i,active);
  else active.click();return;
 }
 const dy=state.y||Number(state.held.has('down'))-Number(pad.buttons[12]?.pressed),dx=state.x||Number(state.held.has('right'))-Number(state.held.has('left'));
 if(!dy&&!dx){p.repeat=0;return;}if(now<p.repeat)return;p.repeat=now+180;
 p.focus=(p.focus+(dy>0||dx>0?1:-1)+controls.length)%controls.length;highlight(root,p);controls[p.focus]?.scrollIntoView({block:'nearest'});
}
function updateHUD(){
 if(!session)return;
 for(const i of session.active){const g=session.games[i];$('name-'+i).textContent=`P${i+1} · ${g.look.name}`;$('stats-'+i).textContent=`LV ${g.hero.level} · HP ${Math.ceil(g.hero.hp)}/${g.hero.maxHp} · ${g.hero.coins} coins`;$('hp-'+i).style.width=100*g.hero.hp/g.hero.maxHp+'%';$('xp-'+i).textContent=g.hero.level===LEVEL_CAP?'MAX LEVEL':`${g.hero.xp}/${xpForLevel(g.hero.level)} XP`;powerHUD[i](g);}
 const g=session.games[session.leader],boss=g.arenaScene?.boss;$('boss').hidden=!boss||boss.hp<=0;if(boss)$('boss').textContent=`${boss.legendaryId?LEGENDARY[boss.legendaryId].name:BOSSES[g.regionId].name} · ${Math.ceil(boss.hp)} / ${boss.maxHp} · P${boss.phase}`;
 $('interaction').textContent=[...session.active].map(i=>{const target=nearbyInteractions(session.games[i])[0];return target?`P${i+1}: ${target.label}`:'';}).filter(Boolean).join(' · ')||g.getRegion().name;
 if(+$('toast').dataset.until<performance.now())$('toast').hidden=true;
}
function drawFollower(g,dt,alpha){
 const c=renderer.c,h=g.hero;c.save();c.setTransform(renderer.dpr*renderer.scale,0,0,renderer.dpr*renderer.scale,0,0);c.translate(-renderer.camera,-renderer.cameraY);
 const pos=renderer.drawPlayer(g,alpha,session.paused?0:dt,{cloth});
 if(g.teleportEffectUntil>g.time){const t=(g.teleportEffectUntil-g.time)/.3;c.strokeStyle=`rgba(90,255,150,${t})`;c.lineWidth=4;c.beginPath();c.ellipse(h.x,h.y-h.h/2,25+(1-t)*28,60,0,0,Math.PI*2);c.stroke();}
 c.font='bold 13px system-ui';c.textAlign='center';c.lineWidth=3;c.strokeStyle='#132f29';c.fillStyle='#fff1bb';c.strokeText('P2 · '+g.look.name,pos.x,pos.y-112);c.fillText('P2 · '+g.look.name,pos.x,pos.y-112);c.restore();
}
function events(){
 for(const i of session.active){const g=session.games[i];for(const event of g.drain()){
  renderer.event(event);audio.effect(event.type,event);
  if(event.type==='tree'){session.command(i,'visitTree');players[i].tab='powers';openMenu();}
  if(['world-portal','chest-preview'].includes(event.type)){players[i].tab=event.type==='chest-preview'?'gear':'travel';players[i].portal=event.type==='world-portal';openMenu();}
  if(event.message)toast(`P${i+1}: ${event.message}`);
  if(event.type==='level')toast(`P${i+1}: Level ${event.level}!`);
  if(['level','loot-picked','equipment','boss-victory','chest-claimed','legendary-clear-ready'].includes(event.type))void saveOne(i);
 }}
}
function frame(now){
 try{
 const wall=Math.max(0,(now-last)/1000),elapsed=Math.min(.1,wall);last=now;const begun=performance.now();input.poll();refreshControllers(now);const managementHandled=manager.poll(now);for(let i=0;i<2;i++)navigateController(i,now,managementHandled);
 if(session&&!document.hidden){
  session.expireLoot();let g=session.games[session.leader],artPending=false;
  for(const enemy of g.enemies)if(enemy.boss)preloadChampion(enemy);else if(enemy.legendaryHelper)renderer.bossArt.step(enemy,g.time,elapsed,g.hero.x);
  if(g.arenaScene&&!championReady(g.arenaScene.boss))artPending=true;
  const simStart=performance.now();
  if(!session.paused&&!artPending){accumulator+=elapsed;while(accumulator>=STEP&&!session.paused){session.step([input.sample(0),input.sample(1)],{x:renderer.camera,y:renderer.cameraY,width:renderer.width,height:renderer.height});accumulator-=STEP;events();}}else accumulator=0;
  const simMs=performance.now()-simStart;let drawMs=0,drawn=false;
  if(now-lastDraw>=1000/frameCap-1){g=session.games[session.leader];const d=performance.now();const alpha=session.paused?1:accumulator/STEP;renderer.draw(coopRenderView(g,session.visualLoot()),alpha,Math.min(.1,(now-lastDraw)/1000));if(session.active.size===2)drawFollower(session.games[1],elapsed,alpha);drawMs=performance.now()-d;lastDraw=now;drawn=true;}
  hudTime+=elapsed;if(hudTime>.12){updateHUD();hudTime=0;}audio.update(musicScene(g),!session.paused);
  if(measurement){const sample={intervalMs:wall*1000,simulationMs:simMs,drawMs,cpuMs:performance.now()-begun,drawn,heap:performance.memory?.usedJSHeapSize||null};metrics.push(sample);if(metrics.length>7200)metrics.shift();}
 }
 }catch(error){void recoverSession(error);}
 finally{requestAnimationFrame(frame);}
}
window.addEventListener('pagehide',()=>{
 if(!session)return;
 let released=false;
 for(const i of session.active){
  const powers=session.games[i].powers;
  if(powers.active.niixxii){powers.end('niixxii');released=true;}
 }
 if(released)void saveAll();
});
window.addEventListener('blur',()=>{if(session)openMenu();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&session){openMenu();void saveAll();}last=performance.now();accumulator=0;});window.addEventListener('beforeunload',e=>{if(session){e.preventDefault();e.returnValue='';}});
requestAnimationFrame(frame);
try{artReady=await prepareStyleCMaterials();if(!artReady)throw Error('Hero artwork did not load. Reload to try again.');}catch(e){note(e.message);}
if(qa){
 const harness=await import('../../royale/local-coop/tests/browser-harness.mjs?v=20261108-coop-menus2');
 await harness.install({players,input,manager,renderPanel,focusMenu,updateHUD,getSession:()=>session,getRenderer:()=>renderer,button,el,renderChoices,profileStatus,refreshControllers:()=>{lastControllers=-Infinity;padSignature='';refreshControllers(performance.now());},setPads:p=>testPads=p,updateStart,start,openMenu,act,markReady,leave,saveAll,renderPanels,metrics,autosaveTimes,measure:value=>measurement=value});
}
updateStart();
