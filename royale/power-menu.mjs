import { POWERS, POWER_CAP, POWER_IDS, powerStats, ACTIVE_SLOTS } from './powers.mjs';
import { CONTROL_NAMES, CONTROL_KEY, normalizeControls } from './controls.mjs';
import {hudEquipError} from './power-upgrades.mjs';
import {skillResetPreview} from './skill-reset.mjs';
const $=id=>document.getElementById(id);
const node=(tag,text,className)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n;};
const labels={targets:'Maximum targets',damage:'Damage per hit',bossEffectiveness:'Boss damage effectiveness',reach:'Combat reach',kicks:'Kicks per combination',projectiles:'Fireballs per cast',pierce:'Enemies per Fireball',duration:'Duration',reduction:'All-damage reduction',dodge:'Regular enemy dodge chance',legendaryDodge:'Legendary Boss dodge chance',runBonus:'Running speed bonus',attackBonus:'Attack speed bonus',bossHitChance:'Boss hit chance during Flight',cooldown:'Cooldown'};
const percent=new Set(['bossEffectiveness','reduction','dodge','legendaryDodge','runBonus','attackBonus','bossHitChance']);
function format(key,value){return `${Number((value*(percent.has(key)?100:1)).toFixed(4))}${percent.has(key)?'%':['duration','cooldown'].includes(key)?' s':key==='reach'?' units':''}`;}
export class PowerMenu {
  constructor(getGame,persist,say,upgrades){Object.assign(this,{getGame,persist,say,upgrades});this.selected='strength';this.busy=false;this.message='';this.padPrevious=new Set();}
  showHudSlot(slot, finish) {
    const game = this.getGame(), dialog = $('slot-picker');
    const tabs = $('picker-slots'), list = $('picker-powers'), note = $('picker-note');
    tabs.replaceChildren(); list.replaceChildren();
    for (const [i, power] of game.powers.data.equipped.entries()) {
      const tab = node('button', `Slot ${i + 1}`);
      tab.title = POWERS[power]?.name || 'Empty';
      tab.setAttribute('aria-pressed', String(i === slot));
      tab.onclick = () => this.showHudSlot(i, finish);
      tabs.append(tab);
    }
    const owned = POWER_IDS.filter(id => game.powers.data.levels[id] && !POWERS[id].passive);
    const current = game.powers.data.equipped[slot];
    $('picker-title').textContent = `Choose a power for slot ${slot + 1}`;
    note.textContent = owned.length ? `Currently ${POWERS[current]?.name || 'empty'}. Choose a power to equip and save it.` : 'Earn a Power Point and use ↑ in Superpowers to learn your first active power.';
    const choose = async id => {
      if (this.upgrades.busy) return;
      for (const button of dialog.querySelectorAll('button')) button.disabled = true;
      note.textContent = 'Saving your loadout…';
      const result = await this.upgrades.equip(slot, id);
      if (result.ok) {
        finish(slot);
        this.say(id ? `${POWERS[id].name} equipped in slot ${slot + 1}.` : `Slot ${slot + 1} cleared.`);
      } else {
        this.showHudSlot(slot, finish);
        note.textContent = result.error;
      }
    };
    for (const id of owned) {
      const def = POWERS[id], button = node('button', undefined, 'picker-power');
      const reason = hudEquipError(game, slot, id);
      if(id==='niixxii')button.dataset.spirit='yes';
      button.append(node('b', def.icon), node('strong', def.name), node('small', reason || `Level ${game.powers.data.levels[id]}`));
      button.disabled = !!reason;
      button.onclick = () => choose(id);
      list.append(button);
    }
    if (current) {
      const clear = node('button', 'Clear this slot', 'picker-clear');
      clear.disabled = !!hudEquipError(game, slot, null);
      clear.onclick = () => choose(null);
      list.append(clear);
    }
    $('picker-close').disabled = false;
    if (!dialog.open) dialog.showModal();
    (list.querySelector('button:not(:disabled)') || $('picker-close')).focus({preventScroll:true});
  }
  loadout(){
    const g=this.getGame(),safe=!g.inCombat()&&!g.hero.dead&&!this.busy;
    $('loadout-note').textContent=safe?'Choose four learned powers. Selecting an equipped power swaps its slot.':'Loadout locked until safe.';
    $('loadout-slots').replaceChildren();
    for(let i=0;i<ACTIVE_SLOTS;i++){
      const label=node('label',`Slot ${i+1}`,'field'),select=node('select');select.id=`slot-${i}`;select.setAttribute('aria-label',`Power slot ${i+1}`);
      const empty=node('option','Empty');empty.value='';select.append(empty);
      for(const id of POWER_IDS.filter(id=>!POWERS[id].passive&&g.powers.data.levels[id])){const option=node('option',`${POWERS[id].name} · ${g.powers.data.levels[id]}`);option.value=id;select.append(option);}
      for(const [id,move] of Object.entries(POWERS)){
        if(!move.boss||!g.ownsActivePower(id))continue;
        const option=node('option','★ '+move.name+' · Legendary');
        option.value=id;option.title=move.summary;select.append(option);
      }
      select.value=g.powers.data.equipped[i]||'';select.disabled=!safe;
      select.onchange=async()=>{if(this.busy)return;if((await this.upgrades.equip(i,select.value||null)).ok){this.persist();this.loadout();}else this.say('Leave combat to change your loadout.');};label.append(select);$('loadout-slots').append(label);
    }
    $('power-points').textContent=g.powers.data.points;
    $('tree-from-pause').disabled=!safe;
    $('tree-location').textContent='Power Point upgrades save immediately. Loadout changes use your normal Save Game.';
  }
  open(){this.loadout();this.renderList();this.detail();this.renderReset();}
  renderReset(){
    const quote=skillResetPreview(this.getGame());
    if($('eris-coins'))$('eris-coins').textContent=this.getGame().hero.coins.toLocaleString();
    let area=$('skill-reset-area');
    if(!area){area=node('section',undefined,'skill-reset-area');area.id='skill-reset-area';$('power-list').parentElement.after(area);}
    area.replaceChildren();
    const button=node('button','Reset skills · 1,000 coins');button.type='button';button.disabled=this.busy||!quote.ok;
    button.onclick=()=>this.confirmReset();
    area.append(button,node('span',quote.ok?`Refund ${quote.refunded} spent points and choose your powers again.`:quote.error));
  }
  confirmReset(){
    const quote=skillResetPreview(this.getGame());if(this.busy||!quote.ok)return;
    const dialog=node('dialog',undefined,'power-reset-dialog'),title=node('h3','Reset all skills?'),message=node('p',`Spend 1,000 coins to refund ${quote.refunded} spent skill points? You will have ${quote.points} points to assign. Your learned powers and four equipped slots will be cleared. Your hero level, items, and Villain Merge stay unchanged.`),status=node('p');
    const confirm=node('button','Confirm reset · 1,000 coins'),cancel=node('button','Keep my skills');
    title.id='power-reset-title';dialog.setAttribute('aria-labelledby',title.id);status.setAttribute('role','status');
    confirm.type=cancel.type='button';cancel.id='cancel-skill-reset';cancel.onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();dialog.oncancel=e=>{if(this.busy)e.preventDefault();};
    confirm.onclick=async()=>{
      if(this.busy)return;this.busy=true;confirm.disabled=cancel.disabled=true;status.textContent='Saving your skill reset…';
      try{const result=await this.upgrades.reset({confirmed:true});
        if(result.ok){this.message=`Skills reset. ${result.points} Power Points available. 1,000 coins spent.`;this.say(this.message);dialog.close();}
        else status.textContent=result.error;
      }finally{this.busy=false;confirm.disabled=cancel.disabled=false;this.open();}
    };
    dialog.append(title,message,status,cancel,confirm);document.body.append(dialog);dialog.showModal();cancel.focus();
  }
  renderList(){
    const g=this.getGame(),list=$('power-list'),left=list.scrollLeft,top=list.scrollTop,focus=document.activeElement?.dataset;
    $('tree-points').textContent=g.powers.data.points;list.replaceChildren();list.setAttribute('aria-busy',String(this.busy));
    let chooser=$('mobile-power-chooser');
    if(!chooser){
      chooser=node('div',undefined,'mobile-power-chooser');chooser.id='mobile-power-chooser';
      const label=node('label','Choose a power','field'),select=node('select'),upgrade=node('button','Upgrade +1','primary');
      select.id='mobile-power-select';select.setAttribute('aria-label','Choose a power');
      select.onchange=()=>{this.selected=select.value;this.message='';this.renderList();this.detail();};
      upgrade.id='mobile-power-upgrade';upgrade.type='button';upgrade.onclick=()=>void this.upgrade(this.selected);
      label.append(select);chooser.append(label,upgrade);list.before(chooser);
    }
    const select=$('mobile-power-select');select.replaceChildren();
    for(const id of POWER_IDS){const option=node('option',`${POWERS[id].name} · Lv ${g.powers.data.levels[id]}/${POWER_CAP}`);if(g.hero.level<POWERS[id].requiredLevel)option.textContent='Niixxii · Locked until level 99';option.value=id;select.append(option);}
    select.value=this.selected;select.disabled=this.busy;
    const upgrade=$('mobile-power-upgrade'),level=g.powers.data.levels[this.selected];
    upgrade.textContent=g.hero.level<POWERS[this.selected].requiredLevel?'Locked · Lv 99':level===POWER_CAP?'Max level':'Upgrade +1';
    upgrade.setAttribute('aria-label',`Upgrade ${POWERS[this.selected].name} by one level`);
    upgrade.disabled=this.busy||!g.upgradePreview(this.selected,1).ok;

    for(const id of POWER_IDS){
      const def=POWERS[id],row=node('div',undefined,'power-row'),choice=node('button',undefined,'power-choice'),arrow=node('button','↑','power-upgrade');
      choice.type=arrow.type='button';choice.dataset.power=id;choice.setAttribute('aria-pressed',String(this.selected===id));
      choice.append(node('b',def.icon),node('span',def.name),node('small',g.hero.level<def.requiredLevel?'Locked · Hero level 99':`Level ${g.powers.data.levels[id]} / ${POWER_CAP}${g.powers.data.levels[id]===POWER_CAP?" ★":""}${def.passive?' · PASSIVE':''}`));
      choice.onclick=()=>{this.selected=id;this.renderList();this.detail();};
      arrow.dataset.upgrade=id;arrow.setAttribute('aria-label',`Upgrade ${def.name} by one level`);arrow.title='1 Power Point · reset available for 1,000 coins';
      arrow.disabled=this.busy||!g.upgradePreview(id,1).ok;
      arrow.onclick=()=>void this.upgrade(id);
      arrow.onkeydown=e=>{if(e.repeat&&(e.key==='Enter'||e.key===' '))e.preventDefault();};
      row.append(choice,arrow);list.append(row);
    }
    list.scrollLeft=left;list.scrollTop=top;
    const focused=focus?.upgrade?list.querySelector(`[data-upgrade="${focus.upgrade}"]`):focus?.power?list.querySelector(`[data-power="${focus.power}"]`):null;
    if(focused)(focused.disabled?list.querySelector(`[data-power="${focus.upgrade}"]`):focused)?.focus({preventScroll:true});
    list.onkeydown=e=>{
      if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
      const current=document.activeElement,id=current?.dataset?.upgrade||current?.dataset?.power,index=POWER_IDS.indexOf(id);if(index<0)return;
      e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?POWER_IDS.length-1:e.key==='ArrowDown'?(index+1)%POWER_IDS.length:e.key==='ArrowUp'?(index+POWER_IDS.length-1)%POWER_IDS.length:index;
      const kind=e.key==='ArrowLeft'?'power':e.key==='ArrowRight'?'upgrade':current.dataset.upgrade?'upgrade':'power';
      const target=list.querySelector(`[data-${kind}="${POWER_IDS[next]}"]`);
      (target.disabled?list.querySelector(`[data-power="${POWER_IDS[next]}"]`):target).focus();
    };
  }
  async upgrade(id){
    if(this.busy)return;
    this.busy=true;this.selected=id;this.message='Saving upgrade…';this.renderList();this.detail();this.loadout();
    try{
      const result=await this.upgrades.spend(id);
      this.message=result.ok?`${POWERS[id].name} is now Level ${result.level}. ${result.points} Power Points available.${result.storage==='local'?' Saved on this browser.':''}`:result.error;
      if(result.ok)this.say(this.message);return result;
    }finally{this.busy=false;this.renderList();this.detail();this.loadout();this.renderReset();const arrow=$('power-list').querySelector(`[data-upgrade="${id}"]`);if(this.selected===id&&!arrow.disabled)arrow.focus({preventScroll:true});}
  }
  detail(){
    const g=this.getGame(),id=this.selected,def=POWERS[id],level=g.powers.data.levels[id],panel=$('power-detail');panel.replaceChildren();
    if(level&&!def.passive){const actions=node('div',undefined,'slot-actions');for(let slot=0;slot<ACTIVE_SLOTS;slot++){const b=node('button',`Assign to Slot ${slot+1}`,'secondary');b.disabled=!g.canSave()||this.busy;b.onclick=async()=>{if(this.busy)return;this.busy=true;const r=await this.upgrades.equip(slot,id);this.busy=false;this.message=r.ok?`${def.name} assigned to Slot ${slot+1}.`:r.error;if(r.ok)this.persist();this.open();};actions.append(b);}panel.append(actions);}
    panel.append(node('div',id==='niixxii'?'ACTIVE · MONSTER POSSESSION':def.passive?'PASSIVE SUPERPOWER':'ACTIVE SUPERPOWER','eyebrow'),node('h3',def.name),node('p',def.summary));
    if(id==='niixxii'){
      const current=level?(level+4)+' s':'Unlearned';
      const next=level===POWER_CAP?'Maximum rank':'Next rank '+(level+5)+' s';
      panel.append(node('p',(g.hero.level<99?'Locked until hero level 99. ':'')+
        'Possession '+current+' · '+next+' · 30 s cooldown. Press the same slot again to exit.','spirit-info'));
    }
    const preview=node('div');preview.id='upgrade-preview';panel.append(preview);
    const table=node('table'),head=node('tr');for(const label of ['Ability',`Level ${level}`])head.append(node('th',label));const thead=node('thead');thead.append(head);table.append(thead);
    const body=node('tbody'),stats=powerStats(id,Math.max(1,level),{heroLevel:g.hero.level,equipment:g.equipment});
    for(const [key,label] of Object.entries(labels)){if(!(key in stats))continue;const row=node('tr');row.append(node('th',label),node('td',level?format(key,stats[key]):'Not learned'));body.append(row);}table.append(body);preview.append(table);
    const status=node('p',this.message|| (level===POWER_CAP?'★ Mastered · Maximum level reached.':g.powers.data.points?'↑ spends one Power Point immediately. Skill resets cost 1,000 coins.':'Earn one Power Point with each hero level.'),'upgrade-status');status.id='upgrade-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');panel.append(status);
    if(level && stats.level>level)panel.append(node('p',`Learned level ${level} · Armor +${stats.level-level} · Effective level ${stats.level}`));
    if(id==='fireball'&&level&&stats.pierce>=2)panel.append(node('p',stats.pierce===4?'First enemy takes full damage. Hits 2–4 deal 75% each.':stats.pierce>=3?'Piercing: first enemy 100% damage; second and third enemies 75% each.':'Piercing: first enemy 100% damage; second enemy 50%.'));
    if(id==='speed')panel.append(node('p',`Attack speed with equipment is capped at +${50+Math.max(0,level-20)}%. No damage increase.`));
    if(def.after)panel.append(node('p','Cooldown begins when the ability finishes.'));
  }
  pollGamepad(enabled,pad){
    if(pad===undefined){try{pad=[...(navigator.getGamepads?.()||[])].find(p=>p?.connected&&p.mapping==='standard');}catch{}}
    const held=new Set();if(pad){for(const i of[0,1,12,13,14,15])if(pad.buttons[i]?.pressed)held.add(i);if(pad.axes[1]<-.6)held.add(12);if(pad.axes[1]>.6)held.add(13);if(pad.axes[0]<-.6)held.add(14);if(pad.axes[0]>.6)held.add(15);}
    const edges=[...held].filter(i=>!this.padPrevious.has(i));this.padPrevious=held;
    if ($('slot-picker')?.open && edges.length && !this.upgrades.busy) {
      const buttons = [...$('slot-picker').querySelectorAll('button:not(:disabled)')];
      const current = buttons.indexOf(document.activeElement);
      const step = edges.some(i => i === 12 || i === 14) ? -1 : edges.some(i => i === 13 || i === 15) ? 1 : 0;
      if (edges.includes(1)) $('picker-close').click();
      else if (step) buttons[(current + buttons.length + step) % buttons.length]?.focus();
      else if (edges.includes(0)) buttons[current]?.click();
      return;
    }
    if(!enabled||this.busy)return;
    const compact=$('mobile-power-select');
    if(compact?.getClientRects().length){
      if(edges.includes(12)||edges.includes(13)){
        const step=edges.includes(12)?-1:1,index=POWER_IDS.indexOf(this.selected);
        this.selected=POWER_IDS[(index+POWER_IDS.length+step)%POWER_IDS.length];this.message='';this.renderList();this.detail();compact.focus();
      }
      const upgrade=$('mobile-power-upgrade');
      if(edges.includes(14))compact.focus();
      if(edges.includes(15)&&!upgrade.disabled)upgrade.focus();
      if(edges.includes(0)&&document.activeElement===upgrade&&!upgrade.disabled)upgrade.click();
      return;
    }
    const list=$('power-list'),active=document.activeElement,id=active?.dataset?.upgrade||active?.dataset?.power||this.selected;let index=POWER_IDS.indexOf(id),kind=active?.dataset?.power?'power':'upgrade';
    if(edges.includes(12))index=(index+POWER_IDS.length-1)%POWER_IDS.length;if(edges.includes(13))index=(index+1)%POWER_IDS.length;if(edges.includes(14))kind='power';if(edges.includes(15))kind='upgrade';
    const target=list.querySelector(`[data-${kind}="${POWER_IDS[index]}"]`);if(!target)return;
    if(edges.some(i=>i!==0))(target.disabled?list.querySelector(`[data-power="${POWER_IDS[index]}"]`):target).focus();
    if(edges.includes(0)&&!target.disabled){target.focus();target.click();}
  }
}
export class ControlMenu {
  constructor(input,storage,say){this.input=input;this.storage=storage;this.say=say;this.capture=null;this.apply();
    document.addEventListener('keydown',e=>{
      if(!this.capture)return;e.preventDefault();e.stopImmediatePropagation();
      if(e.code==='Escape'){this.capture=null;this.render();return;}
      const action=this.capture,test=normalizeControls({keys:{[action]:[e.code]}}).keys[action];
      if(test.length!==1||test[0]!==e.code){$('mapping-note').textContent='Use a letter, digit, arrow, Space, Shift, Control or Alt.';return;}
      const duplicate=Object.entries(this.input.controls.keys).find(([id,codes])=>id!==action&&codes.includes(e.code));
      if(duplicate){$('mapping-note').textContent=`That key is used by ${CONTROL_NAMES[duplicate[0]]}. Choose another.`;return;}
      this.input.controls.keys[action]=[e.code];this.capture=null;this.save();this.render();
    },true);
  }
  apply(){const t=this.input.controls.touch;for(const [name,value] of Object.entries(t))document.documentElement.style.setProperty(`--touch-${name}`,`${value}px`);}
  save(){this.apply();try{this.storage.setItem(CONTROL_KEY,JSON.stringify(this.input.controls));}catch{this.say('Controls changed for this session. Browser storage is unavailable.',5);}}
  render(){
    this.capture=null;$('mapping-note').textContent='Choose a key to rebind it. Esc always closes a menu. Push the left stick fully to run; it also steers Flight. Default powers: LB, RB, RT, LT. View/Select activates Villain Merge.';$('mapping-list').replaceChildren();
    for(const [id,name] of Object.entries(CONTROL_NAMES)){
      const row=node('div',undefined,'mapping-row');row.append(node('span',name));
      const key=node('button',this.input.controls.keys[id].map(x=>x.replace('Key','').replace('Digit','')).join(' / '),'secondary');key.dataset.map=id;key.setAttribute('aria-label',`Rebind ${name}`);
      key.onclick=()=>{this.capture=id;$('mapping-note').textContent=`Press a new key for ${name}. Esc cancels.`;key.textContent='Press a key…';};row.append(key);
      const pad=node('select');pad.setAttribute('aria-label',`${name} controller button`);for(let i=-1;i<=16;i++){const o=node('option',i<0?'Unassigned':`Button ${i}`);o.value=i;pad.append(o);}pad.value=this.input.controls.pad[id];
      pad.onchange=()=>{const n=Number(pad.value),old=this.input.controls.pad[id],other=Object.keys(this.input.controls.pad).find(a=>n>=0&&a!==id&&this.input.controls.pad[a]===n);if(other)this.input.controls.pad[other]=old;this.input.controls.pad[id]=n;this.save();this.render();};row.append(pad);$('mapping-list').append(row);
    }
    $('touch-settings').replaceChildren();
    for(const [id,title,min,max] of [['stickSize','Joystick size',76,106],['size','Button size',44,64],['left','Move stick inward',0,24],['right','Move actions inward',0,24],['rise','Raise touch controls',0,20]]){
      const label=node('label',undefined,'field'),caption=node('span'),slider=node('input');slider.type='range';slider.min=min;slider.max=max;slider.value=this.input.controls.touch[id];slider.id=`touch-${id}`;slider.setAttribute('aria-label',title);
      const update=()=>{caption.textContent=`${title} · ${slider.value}px`;this.input.controls.touch[id]=Number(slider.value);this.save();};slider.oninput=update;caption.textContent=`${title} · ${slider.value}px`;label.append(caption,slider);$('touch-settings').append(label);
    }
    $('reset-controls').onclick=()=>{this.input.controls=normalizeControls();this.save();this.render();};
  }
}
