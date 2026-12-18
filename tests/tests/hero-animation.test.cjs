'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const checkout=path.resolve(__dirname,'../..');
const root=fs.existsSync(path.join(checkout,'index.html'))?checkout:path.resolve(__dirname,'../dist');
const core=require(path.join(root,'assets/animation/motion-core.js')),profiles=require(path.join(root,'assets/animation/hero-atlases.js'));
const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),combo=fs.readFileSync(path.join(root,'assets/js/combat-combos.js'),'utf8');
function fn(src,name){const start=src.indexOf('function '+name+'(');assert.ok(start>=0,name);let open=src.indexOf('{',start),depth=1,i=open+1;for(;depth&&i<src.length;i++){if(src[i]==='{')depth++;if(src[i]==='}')depth--;}return src.slice(start,i);}
const heroes=vm.runInNewContext(html.match(/const heroes=(\[[^\n]+?\]);/)[1]),defs=JSON.parse(html.match(/const atlasDefinitions=(\[[^\n]+?\]);/)[1]);
function player(x=260){return {x,y:604,face:1,vx:0,vy:0,jumps:0,state:'idle',stateTime:0,idleTime:0,walkCycle:0,stride:144,stun:0,knockdown:0,guardStun:0,special:0,specialTick:0,anim:0,cd:0,dash:null,landing:0,hp:100,power:100};}
async function renderer({search='',fail=''}={}){
 const calls=[],c={HealthiaMotionCore:core,HealthiaHeroAtlases:profiles,heroes,selected:0,hero:player(),story:{active:false},ending:0,GROUND:604,W:1280,
 mode:'fight',paused:false,hitStop:0,simulationRemainder:1/240,FIXED_STEP:1/120,location:{search},URLSearchParams,performance:{now:()=>0},Promise,Map,WeakMap,
 heroArt:(...a)=>calls.push({original:true,args:a}),heroPose:()=>0,fighter:(...a)=>calls.push({fallback:true,args:a}),heroStageBounds:()=>({min:100,max:1180}),
 animationState:()=>c.hero.state,syncAnimation(){},specialSceneLocked:()=>false,coGuest:()=>c.guest,drawComboTrail(){},guest:false};
 c.ctx={globalAlpha:1,save(){},restore(){},translate(x,y){calls.push({position:[x,y]});},scale(){},drawImage(canvas){calls.push({art:canvas.asset});}};
 c.document={createElement(){const canvas={};canvas.getContext=()=>({beginPath(){},lineTo(){},moveTo(){},closePath(){},clip(){},drawImage(im){canvas.asset=im.src;}});return canvas;}};
 c.Image=class{set src(value){this._src=value;queueMicrotask(()=>{if(value.includes(fail)&&fail){this.onerror();return;}const data=fs.readFileSync(path.join(root,value));this.naturalWidth=data.readUInt32BE(16);this.naturalHeight=data.readUInt32BE(20);this.onload();});}get src(){return this._src;}};
 c.window=c;vm.createContext(c);vm.runInContext(fs.readFileSync(path.join(root,'assets/animation/summy-motion.js'),'utf8'),c);
 await c.HealthiaAnimation.whenLoaded;return {c,calls};
}
function combat(index=0){
 const c={selected:index,heroes,atlasDefinitions:defs,hero:player(),boss:{x:365,hp:1000,max:1000,vx:0,hitstun:0},opponent:5,GROUND:604,W:1280,
 mode:'fight',paused:false,ending:0,versusDifficulty:'easy',effects:[],hitStop:0,shake:0,heldKeys:{},audio(){},combatSound(){},burst(){},
 held:k=>!!c.heldKeys[k],heroStageBounds:()=>({min:100,max:1180}),stepDash(){},atomSlowFactor:()=>1,spreeInvisible:()=>false,
 clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),bossMaterial:()=>'',syncAnimation(){},heroScale:i=>heroes[i].height/defs[i].referenceHeight,
 rectHit:(x,y,w,h,bx,by,bw,bh)=>x<bx+bw&&x+w>bx&&y<by+bh&&y+h>by,
 hitBoss(damage){c.hits.push(damage);c.boss.hp-=damage;return true;},hits:[]};
 c.window={HealthiaAnimation:{active:()=>true}};vm.createContext(c);
 vm.runInContext('const COMBO_BONUS=.08,COMBO_TAP_WINDOW=.9;let comboSerial=0;const comboDefinitions='+combo.match(/const comboDefinitions = (\[[\s\S]*?\n\]);/)[1]+';',c);
 for(const name of ['resetHeroCombo','comboGrounded','comboMoveSpec','startComboAttack','readComboInput','stepHeroCombo','comboDamage','recordComboHit','comboHitbox','stepComboMotion'])vm.runInContext(fn(combo,name),c);
 for(const name of ['animationState','syncAnimation','attackSpec','attackHitbox','resolveHeroAttack','action','stepHero'])vm.runInContext(fn(html,name),c);
 return c;
}
function advance(c,seconds,hz=60){let remainder=0;for(let frame=0;frame<Math.round(seconds*hz);frame++){remainder+=1/hz;while(remainder+1e-9>=1/120){c.stepHero(1/120);remainder-=1/120;}core.pose({heroIndex:c.selected,state:c.animationState(),attack:c.hero.pendingAttack,idle:c.hero.idleTime,cycle:c.hero.walkCycle,age:c.hero.stateTime,fallback:0});}}

test('all three heroes load 32 separate registered drawings with true PNG bounds',async()=>{const {c}=await renderer();for(let i=0;i<3;i++)assert.equal(c.HealthiaAnimation.ready(i),true);assert.equal(c.HealthiaAnimation.metrics().errors.length,0);assert.equal(c.HealthiaAnimation.metrics().allReady,true);});
test('same numeric pose resolves to each selected hero own sheet during co-op draws',async()=>{const {c,calls}=await renderer();for(let i=0;i<3;i++){c.selected=i;c.hero=player(260+i*200);c.hero.state='idle';c.fighter(c.hero.x,604);assert.ok(calls.at(-1).art.endsWith(profiles[i].name.toLowerCase()+'-presence.png'));}});
test('hero switches never inherit another hero previous position',async()=>{const {c,calls}=await renderer();const p=c.hero;c.syncAnimation(1/120);p.x+=4;c.syncAnimation(1/120);c.HealthiaAnimation.beginFrame(100);c.fighter(p.x,604);assert.deepEqual(calls.at(-2).position,[262,604]);c.selected=1;c.hero=player(700);c.fighter(700,604);assert.deepEqual(calls.at(-2).position,[700,604]);c.selected=0;c.hero=p;c.fighter(p.x,604);assert.deepEqual(calls.at(-2).position,[262,604]);});
test('guest interpolation, pause, hitstop and attacks render authoritative current position',async()=>{const {c,calls}=await renderer();c.syncAnimation(1/120);c.hero.x+=6;c.syncAnimation(1/120);c.HealthiaAnimation.beginFrame(100);for(const [field,value] of [['guest',true],['paused',true],['hitStop',.1]]){c[field]=value;c.fighter(c.hero.x,604);assert.equal(calls.at(-2).position[0],266);c[field]=false;}c.hero.anim=.1;c.fighter(266,604);assert.equal(calls.at(-2).position[0],266);});
test('failed Vee sheet falls back without disabling Summy or Sadie',async()=>{const {c,calls}=await renderer({fail:'vee-presence'});assert.equal(c.HealthiaAnimation.ready(0),true);assert.equal(c.HealthiaAnimation.ready(1),true);assert.equal(c.HealthiaAnimation.ready(2),false);c.selected=2;c.fighter(260,604);assert.ok(calls.at(-1).fallback);assert.equal(c.HealthiaAnimation.metrics().errors.length,1);});
test('original comparison mode makes no new texture requests and uses original renderer',async()=>{const {c,calls}=await renderer({search:'?animation=original'});assert.equal(c.HealthiaAnimation.metrics().extraTextureBytes,0);for(let i=0;i<3;i++){c.selected=i;c.fighter(260,604);assert.ok(calls.at(-1).fallback);}});
test('tag run animation uses the incoming hero sheet and automatic defeat keeps original handoff',async()=>{const {c,calls}=await renderer();c.story={active:true,tag:{phase:'in'}};c.selected=2;c.fighter(600,604);assert.equal(c.HealthiaAnimation.inspect().state,'run');assert.ok(calls.at(-1).art.endsWith('vee-presence.png'));c.story.tag.phase='down';c.fighter(600,604);assert.ok(calls.at(-1).fallback);});
test('extended sprite bounds remain inside both arena edges for both facings',async()=>{const {c}=await renderer();for(let i=0;i<3;i++){c.selected=i;for(const face of [-1,1]){const b=c.heroStageBounds(face);for(const sheet of profiles[i].sheets)for(const [x,y,w,h,ax] of sheet.frames){const s=heroes[i].height/sheet.referenceHeight,left=(ax-x)*s,right=(x+w-ax)*s;assert.ok(b.min-(face>0?left:right)>=16-1e-9);assert.ok(b.max+(face>0?right:left)<=1280-16+1e-9);}}}});
test('Sadie heavy special and Vee five-pass blitz have distinct recovery timing',()=>{assert.equal(core.pose({heroIndex:1,state:'special',special:.9}),108);for(let pass=0;pass<5;pass++){assert.equal(core.pose({heroIndex:2,state:'special',special:pass*.17+.02}),128);assert.equal(core.pose({heroIndex:2,state:'special',special:pass*.17+.10}),130);}assert.equal(core.pose({heroIndex:2,state:'special',special:.97}),108);});
test('regular attacks retain original impact drawings through their whole active windows',()=>{for(let index=0;index<3;index++){const c=combat(index);for(const key of ['punch','kick']){const a=c.attackSpec(key);for(let t=a.startup+1e-6;t<a.startup+a.active;t+=.001)assert.equal(core.attackPose({...a,elapsed:t}),key==='kick'?12:9);}}});
for(let index=0;index<3;index++){
 test(profiles[index].name+' original attack timings and one-hit damage survive 30/60/120/144 Hz drawing',()=>{for(const hz of [30,60,120,144])for(const key of ['punch','kick']){const c=combat(index);c.action(key);const spec=c.attackSpec(key);assert.equal(spec.duration,index===2?(key==='kick'?.41:.27):(key==='kick'?.50:.36));advance(c,1,hz);assert.equal(c.hits.length,1);assert.equal(1000-c.boss.hp,heroes[index].damage*(key==='kick'?1.5:1));assert.equal(c.hero.pendingAttack,null);}});
 test(profiles[index].name+' KKPP yields four contacts and existing 8% bonus at all draw rates',()=>{for(const hz of [30,60,120,144]){const c=combat(index);for(const key of ['kick','kick','punch','punch'])c.action(key);advance(c,3,hz);assert.equal(c.hits.length,4);assert.ok(Math.abs((1000-c.boss.hp)-heroes[index].damage*5*1.08)<1e-6);assert.equal(c.hero.pendingAttack,null);}});
 test(profiles[index].name+' buffers late stun input once, respects held block, then resumes',()=>{const c=combat(index);c.hero.stun=.05;c.action('punch');assert.equal(c.hero.pendingAttack,undefined);assert.equal(c.hero.buffer.key,'punch');c.heldKeys.block=true;advance(c,.05,120);assert.equal(c.hits.length,0);c.heldKeys.block=false;advance(c,1,120);assert.equal(c.hits.length,1);assert.equal(c.hero.buffer,null);});
}
test('knockdown and active specials cannot queue late-stun attacks',()=>{for(const key of ['knockdown','special']){const c=combat(2);c.hero[key]=.05;c.action('kick');assert.equal(c.hero.buffer,undefined);assert.equal(c.hero.pendingAttack,undefined);}});
test('a fast punch tap during startup survives recovery and fires once',()=>{
 const c=combat();c.action('punch');advance(c,.033,120);c.action('punch');
 assert.equal(c.hero.buffer.key,'punch');
 advance(c,1,120);
 assert.deepEqual(c.hits,[heroes[0].damage,heroes[0].damage]);
 assert.equal(c.hero.buffer,null);
});
test('the walk cycle stops when the opponent blocks all forward travel',()=>{
 const c=combat();c.boss.x=1120;c.hero.x=1015;c.heldKeys.right=true;
 advance(c,.15,120);
 assert.equal(c.hero.x,1015);
 assert.equal(c.hero.walkCycle,0);
 assert.equal(c.animationState(),'idle');
});
test('movement and shorter landing poses are rendered before the next stride',async()=>{
 const {c,calls}=await renderer();const p=c.hero;
 p.state='walk';p.landing=.075;c.fighter(p.x,p.y);
 assert.equal(c.HealthiaAnimation.inspect().pose,107);
 p.landing=.03;c.fighter(p.x,p.y);
 assert.equal(c.HealthiaAnimation.inspect().state,'walk');
 p.state='punch';p.anim=.2;p.pendingAttack={key:'punch',elapsed:.01,startup:.12,active:.075,duration:.36};
 c.syncAnimation(1/120);p.x+=4;c.syncAnimation(1/120);c.HealthiaAnimation.beginFrame(100);
 c.fighter(p.x,p.y);assert.deepEqual(calls.at(-2).position,[262,p.y]);
});
test('all three game links load the shared motion code and current assets',()=>{
 const routes=root===checkout?['index.html','hero-showdown.html','game.html']:['index.html','hero-showdown.html'];
 for(const file of routes){
  const source=fs.readFileSync(path.join(root,file),'utf8');
  for(const name of ['animationState','action','stepHero'])assert.equal(fn(source,name),fn(html,name),file);
  for(const match of source.matchAll(/(?:src|href)="(assets\/[^"?]+)(?:\?[^"]*)?"/g))assert.ok(fs.existsSync(path.join(root,match[1])),match[1]);
 }
 for(const p of profiles)for(const s of p.sheets)assert.ok(fs.existsSync(path.join(root,'assets/animation',s.file)));
});
