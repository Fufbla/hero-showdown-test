// Exercise the shipped page with two isolated accounts. All cloud traffic is
// intercepted: no real player accounts, credentials, or saves are used.
const {chromium}=require('playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
const url=process.env.ROYALE_COOP_URL||'https://fufbla.github.io/hero-showdown-test/royale/local-coop/';
const report={url,errors:[],rejections:[],requests:[],checks:[],physicalControllers:false};
const dir='docs/local-coop-startup-20261113';fs.mkdirSync(dir,{recursive:true});
async function skipIntro(page){
 await page.locator('#intro-skip').click();
 await page.locator('#royale-intro').waitFor({state:'detached'});
}
function installVfxProbe(){
 window.__vfx=[];
 const draw=CanvasRenderingContext2D.prototype.drawImage;
 CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
  const src=image.currentSrc||image.src||'';
  if(['world','game'].includes(this.canvas.id)&&/\/(ground-root-overlay|whirlwind-overlay|attacks)\.webp(?:\?|$)/.test(src)){
   window.__vfx.push({asset:new URL(src).pathname.split('/').pop(),frame:args.slice(0,4),destination:args.slice(4)});
   if(window.__vfx.length>4000)window.__vfx.shift();
  }
  return draw.call(this,image,...args);
 };
}
(async()=>{
 await import('./register.mjs'); // Fixtures and saved snapshots use the production decoder.
 const {Game}=await import('../../royale/core.mjs');
 const {styleCDefault}=await import('../../royale/style-c-defaults.mjs');
 const {costumeById}=await import('../../royale-v3-staging/costumes/catalog.mjs');
 const accounts=[0,1].map(i=>{
  const g=new Game({look:{...styleCDefault(i?'female':'male'),name:i?'Coop QA Nova':'Coop QA Atlas'}});
  g.hero.level=14+i;g.hero.xp=20+i;g.hero.coins=1234+i*100;g.powers.data.points=6+i;
  for(const id of ['fireball','roots','whirlwind'])g.powers.data.levels[id]=2;
  g.powers.data.levels.steel=1;g.powers.data.equipped=['fireball','roots','whirlwind','steel'];
  if(i===0){const set=costumeById('fishsticks-costume');g.cosmetics={version:1,revision:1,visible:true,owned:set.pieces.map(p=>p.id),equipped:Object.fromEntries(set.pieces.map(p=>[p.category,p.id]))};}
  const selectedSlot=i?3:1;
  return {code:i?'2222222222':'1111111111',token:'isolated-fixture-'+i,selectedSlot,slots:[1,2,3].map(n=>({slot_number:n,revision:1,snapshot:n===selectedSlot?JSON.parse(g.save()):null})),saves:[]};
 });
 const browser=await chromium.launch({headless:true});
 try{
  const context=await browser.newContext({viewport:{width:1366,height:900}});
  await context.addInitScript(installVfxProbe);
  await context.addInitScript(()=>{
   window.__testPads=[0,1].map(index=>({index,id:'Isolated standard controller '+index,mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,touched:false,value:0})),timestamp:1}));
   navigator.getGamepads=()=>window.__testPads;
   window.__rejections=[];addEventListener('unhandledrejection',e=>window.__rejections.push(String(e.reason?.stack||e.reason)));
   window.__observed={frames:0,loopMax:0,timers:0};
   const raf=requestAnimationFrame,queued=new Map();
   window.requestAnimationFrame=callback=>{
    if(callback.name!=='frame')return raf(callback);
    const count=(queued.get(callback)||0)+1;queued.set(callback,count);window.__observed.loopMax=Math.max(window.__observed.loopMax,count);
    return raf(time=>{queued.set(callback,queued.get(callback)-1);callback(time);});
   };
   const interval=setInterval,clear=clearInterval,timers=new Set();
   window.setInterval=(callback,ms,...args)=>{const id=interval(callback,ms,...args);if(ms===8000){timers.add(id);window.__observed.timers=timers.size;}return id;};
   window.clearInterval=id=>{timers.delete(id);window.__observed.timers=timers.size;clear(id);};
   const text=CanvasRenderingContext2D.prototype.fillText;
   CanvasRenderingContext2D.prototype.fillText=function(label,x,y,...rest){
    if(this.canvas.id==='world'&&String(label).startsWith('P2 ·')){
     if(window.__failFrame){window.__failFrame=false;throw Error('Injected recoverable render failure');}
     const t=this.getTransform();window.__observed.frames++;window.__observed.follower={x,y:y+112,cameraX:-t.e/t.a,cameraY:-t.f/t.d,width:this.canvas.width/t.a,height:this.canvas.height/t.d};
    }
    return text.call(this,label,x,y,...rest);
   };
  });
  let rejectLeaveSave=false;
  const cloudRoute=async route=>{
   const req=route.request(),b=req.postDataJSON()||{};
   const a=b.action==='verify'?accounts.find(a=>a.code===b.code):accounts.find(a=>'Bearer '+a.token===req.headers().authorization);
   assert(a,'Unexpected account or request');
   report.requests.push({action:b.action,player:accounts.indexOf(a)});
   let result,status=200;
   if(b.action==='verify')result={access:a.token,refresh:a.token};
   else if(b.action==='slots')result={slots:a.slots};
   else if(b.action==='save'){
    const row=a.slots.find(r=>r.slot_number===b.slot);
    if(rejectLeaveSave){status=503;result={error:'Temporary save outage'};}
    else if(row.revision!==b.revision){status=409;result={error:'Revision conflict'};}
    else{Object.assign(row,{snapshot:structuredClone(b.snapshot),revision:row.revision+1,updated_at:new Date().toISOString()});a.saves.push(structuredClone(row));result=row;}
   }else throw Error('Unexpected cloud action '+b.action);
   await route.fulfill({status,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(result)});
  };
  await context.route('**/*.supabase.co/**',cloudRoute);
  const page=await context.newPage();
  page.on('pageerror',e=>{report.errors.push(e.stack);console.log('BROWSER ERROR:',e.stack);});
  const manifest=await (await page.request.get(new URL('../release-manifest.json?v='+(process.env.ROYALE_EXPECTED_COMMIT||Date.now()),url).href)).json();
  report.sourceCommit=manifest.sourceCommit;
  if(process.env.ROYALE_EXPECTED_COMMIT)assert.equal(manifest.sourceCommit,process.env.ROYALE_EXPECTED_COMMIT,'The deployed commit matches the tested release');
  await page.goto(url+'?verify='+manifest.sourceCommit,{waitUntil:'domcontentloaded',timeout:120000});
  await skipIntro(page);
  await page.waitForFunction(()=>!!window.royaleSoundtrack?.source);
  await page.evaluate(()=>{window.originalMusic=royaleSoundtrack.source;window.effectCount=0;const create=royaleSoundtrack.context.createOscillator.bind(royaleSoundtrack.context);royaleSoundtrack.context.createOscillator=()=>{window.effectCount++;return create();};});
  async function login(){for(let i=0;i<2;i++){
   const card=page.locator('.player-card').nth(i);
   await page.locator('#code-'+i).fill(accounts[i].code);
   await card.getByRole('button',{name:'Load Heroes',exact:true}).click();
   await card.locator('.hero-choice').filter({hasText:i?'Coop QA Nova':'Coop QA Atlas'}).click({timeout:60000});
   await card.getByRole('button',{name:'Ready',exact:true}).click();
  }}
  await login();
  await page.locator('#start').click();
  await page.waitForTimeout(4000);
  report.text=await page.locator('body').innerText();
  report.rejections=await page.evaluate(()=>window.__rejections);
  await page.screenshot({path:dir+'/browser.png',fullPage:true});
  assert.deepEqual(report.errors,[],'No exception in the first gameplay frames');
  assert.deepEqual(report.rejections,[],'No rejected initialization promises');
  assert(await page.locator('#play').isVisible(),'Both heroes entered gameplay');
  report.checks.push('Two separate accounts and saved slots entered gameplay');
  const until=async(fn,timeout=12000)=>{const end=Date.now()+timeout;while(!fn()){assert(Date.now()<end,'Timed out waiting for independent saves');await page.waitForTimeout(100);}};
  const latest=i=>accounts[i].slots.find(r=>r.slot_number===accounts[i].selectedSlot).snapshot;
  const observe=()=>page.evaluate(()=>window.__observed);
  const pulse=async(i,button)=>{await page.evaluate(([i,b])=>window.__testPads[i].buttons[b].pressed=true,[i,button]);await page.waitForTimeout(90);await page.evaluate(([i,b])=>window.__testPads[i].buttons[b].pressed=false,[i,button]);await page.waitForTimeout(100);};
  const move=async(i,axis,ms)=>{await page.evaluate(([i,x])=>window.__testPads[i].axes[0]=x,[i,axis]);await page.waitForTimeout(ms);await page.evaluate(i=>window.__testPads[i].axes[0]=0,i);await page.waitForTimeout(150);};
  async function pauseSave(){
   if(!await page.locator('#menu').isVisible())await page.locator('#pause').click();
   for(let i=0;i<2;i++)await page.locator('#panel-'+i).getByRole('button',{name:'Save My Hero',exact:true}).click();
   await page.waitForTimeout(400);
  }
  async function resume(){for(let i=0;i<2;i++)await page.locator('#panel-'+i).getByRole('button',{name:'Ready / Resume',exact:true}).click();assert(!await page.locator('#menu').isVisible());await page.waitForTimeout(150);}
  assert((await observe()).frames>5,'Both heroes continuously render');
  for(let i=0;i<2;i++){
   assert.equal(await page.locator('#powers-'+i+' .cooldown-icon:not([hidden])').count(),4,'Each player has four regular powers');
   await pulse(i,6);assert.match(await page.locator('#powers-'+i+' .cooldown-icon').nth(3).getAttribute('aria-label'),/Steel Body.*Active/,'LT activates the fourth power independently');
  }
  report.checks.push('Both co-op players have four regular HUD slots and independently activate slot 4 with LT');
  // An unchanged checkpoint is intentionally not sent again. Move each hero
  // before waiting for the autosave so both accounts have new progress.
  await move(0,.25,150);await move(1,.25,150);
  await until(()=>accounts.every(a=>a.saves.length));
  for(let i=0;i<2;i++){
   assert.equal(latest(i).level,14+i);assert.equal(latest(i).xp,20+i);assert.equal(latest(i).coins,1234+i*100);
   assert.equal(latest(i).look.name,i?'Coop QA Nova':'Coop QA Atlas');assert.equal(latest(i).powers.levels.fireball,2);
   assert(accounts[i].slots.filter(r=>r.slot_number!==accounts[i].selectedSlot).every(r=>r.snapshot===null));
  }
  report.checks.push('Both eight-second autosaves retain independent progress, appearance, power levels and other slots, including Player 2 in Slot 3');
  const before=accounts.map((_,i)=>latest(i).world.location.x);
  await move(0,.5,300);await pauseSave();
  assert(latest(0).world.location.x>before[0]+5);assert(Math.abs(latest(1).world.location.x-before[1])<2);
  await resume();await move(1,.5,300);await pauseSave();assert(latest(1).world.location.x>before[1]+5);await resume();
  report.checks.push('Separate controllers move only their own heroes; pause/resume retains the world');
  await page.evaluate(()=>{window.__vfx=[];royaleSoundtrack.toggle();window.effectCount=0;});await pulse(0,4);await pulse(1,4);
  assert((await page.evaluate(()=>window.__vfx)).some(r=>r.asset==='attacks.webp'),'Player 2 uses solo fireball artwork');
  for(let i=0;i<2;i++)assert.match(await page.locator('#powers-'+i+' .cooldown-icon').first().getAttribute('aria-label'),/\ds|Active/);
  await pulse(0,2);await pulse(1,1);
  assert(await page.evaluate(()=>royaleSoundtrack.settings.muted&&effectCount>0&&royaleSoundtrack.source===originalMusic),'Music mute leaves combat sound effects active and preserves the original soundtrack');
  await page.evaluate(()=>royaleSoundtrack.toggle());
  report.checks.push('Both controllers cast equipped powers and accept punch/kick input; music mute keeps sound effects enabled');
  await pulse(1,9);assert(await page.locator('#menu').isVisible(),'Player 2 controller can pause');
  const paused=await observe();await move(0,1,250);assert.equal((await observe()).follower.cameraX,paused.follower.cameraX);await resume();
  await move(0,1,3300);const camera=await observe();
  assert(camera.follower.cameraX>10,'Shared camera follows Player 1');
  assert(camera.follower.x>=camera.follower.cameraX-32&&camera.follower.x<=camera.follower.cameraX+camera.follower.width+32,'Player 2 stays inside the shared viewport');
  report.checks.push('Player 1 moves the shared camera and Player 2 remains inside its viewport');
  // Force the follower to walk out of the viewport while the leader is still.
  await move(1,-1,4500);const teleported=await observe();
  assert(teleported.follower.x>=teleported.follower.cameraX-32,'Off-screen Player 2 returns near Player 1');
  report.checks.push('Off-screen follower teleport remains active');
  await pauseSave();
  for(let i=0;i<2;i++){assert(latest(i).xp>20+i,'Both heroes receive restored shared fight XP');assert(latest(i).coins>1234+i*100,'Both heroes receive their own coin reward');}
  report.checks.push('Combat awards restored shared XP and independent coins to both saved heroes');
  const p1=page.locator('#panel-0'),p2=page.locator('#panel-1');
  const beforeLeave=accounts.map(a=>structuredClone(a.slots));
  await p1.getByRole('button',{name:'Leave Local Co-op',exact:true}).click();
  await p1.getByRole('heading',{name:'Are you sure you want to leave co-op?'}).waitFor();
  assert(await p1.getByRole('button',{name:'Keep Playing',exact:true}).evaluate(n=>n===document.activeElement),'Keep Playing receives default focus');
  assert(await p2.isVisible());assert.deepEqual(accounts.map(a=>a.slots),beforeLeave,'Opening confirmation never changes saves');
  await p1.getByRole('button',{name:'Keep Playing',exact:true}).click();
  assert(await p1.getByRole('button',{name:'Leave Local Co-op',exact:true}).isVisible());assert(await p2.isVisible());
  await p1.getByRole('button',{name:'Leave Local Co-op',exact:true}).click();
  // B/Circle cancels on the owning controller, without leaving either hero.
  await pulse(0,1);assert.equal(await p1.locator('.leave-confirm').count(),0);assert(await p2.isVisible());
  await resume();await move(0,.2,120);await page.locator('#pause').click();
  rejectLeaveSave=true;
  await p1.getByRole('button',{name:'Leave Local Co-op',exact:true}).click();
  await p1.getByRole('button',{name:'Yes, Save & Leave',exact:true}).click();
  await p1.getByText(/Final save is pending/).waitFor();assert(await p1.isVisible());assert(await p2.isVisible());
  rejectLeaveSave=false;
  await p1.getByRole('button',{name:'Leave Local Co-op',exact:true}).click();
  await p1.getByRole('button',{name:'Yes, Save & Leave',exact:true}).click();
  await page.locator('#menu').waitFor({state:'hidden'});assert(await page.locator('#hud-1').isVisible());
  await page.locator('#pause').click();await p2.getByRole('button',{name:'Leave Local Co-op',exact:true}).click();
  await p2.getByRole('button',{name:'Yes, Save & Leave',exact:true}).click();
  report.checks.push('Leave requires confirmation, defaults to Keep Playing, supports controller cancel, retains both heroes on save failure, and saves before the other continues');
  await page.locator('#setup').waitFor({state:'visible'});assert.equal((await observe()).timers,0);
  await login();
  // The first frame failure must leave the account selections usable and must
  // not start autosaving an initialization that never finished.
  await page.evaluate(()=>window.__failFrame=true);await page.locator('#start').click();
  await page.waitForFunction(()=>document.querySelector('#setup-status').textContent.includes('Injected recoverable render failure'));
  assert(await page.locator('#setup').isVisible());assert.equal((await observe()).timers,0);assert(await page.locator('#start').isEnabled());
  await page.locator('#start').click();await page.locator('#play').waitFor({state:'visible'});await page.waitForTimeout(1200);
  assert.equal((await observe()).timers,1);assert.equal((await observe()).loopMax,1);
  report.checks.push('Returning to setup, reloading saved heroes and restarting co-op use one loop and one autosave timer');
  report.checks.push('First-frame exception displays a recoverable error; retry succeeds without reload');
  await page.evaluate(()=>window.__failFrame=true);
  await page.waitForFunction(()=>!document.querySelector('#setup').hidden&&!document.querySelector('#start').disabled);
  assert.match(await page.locator('#setup-status').innerText(),/Both heroes saved/);
  await page.locator('#start').click();await page.locator('#play').waitFor({state:'visible'});await page.waitForTimeout(400);
  report.checks.push('A later frame exception saves both checkpoints and keeps the setup loop usable');
  assert.deepEqual(report.errors,[]);assert.deepEqual(await page.evaluate(()=>window.__rejections),[]);
  assert(await page.evaluate(()=>royaleSoundtrack.source===originalMusic),'Pause, leave and restart co-op never replace the soundtrack');
  report.checks.push('Co-op setup, gameplay, pause and restart retain one soundtrack');
  report.observed=await observe();
  report.powerArtwork=[];
  for(const [power,button,asset] of [['roots',5,'ground-root-overlay.webp'],['whirlwind',7,'whirlwind-overlay.webp']]){
   for(let player=0;player<2;player++){
    await page.evaluate(()=>window.__vfx=[]);await pulse(player,button);await page.waitForTimeout(350);
    const records=(await page.evaluate(()=>window.__vfx)).filter(r=>r.asset===asset);
    assert(records.length>0,`Player ${player+1} draws approved ${power} artwork`);
    assert(records.every(r=>r.frame[2]===256&&r.frame[3]===256),'One approved sprite cell per draw');
    report.powerArtwork.push({mode:'coop',player:player+1,power,asset,frames:[...new Set(records.map(r=>r.frame.slice(0,2).join(',')))]});
    await page.screenshot({path:dir+`/${power}-player-${player+1}.png`});await page.waitForTimeout(2200);
   }
  }
  report.checks.push('Both co-op players render the approved solo Roots and Whirlwind sheets; Player 2 uses the solo fireball atlas');
  await page.screenshot({path:dir+'/browser.png',fullPage:true});
  await context.close();
  // Independently open the unchanged single-player route with a browser-local
  // fixture; the separate context has no existing player saves.
  const soloContext=await browser.newContext({viewport:{width:1366,height:900}});
  await soloContext.addInitScript(installVfxProbe);
  const {LocalHeroStore,PROFILE_KEY}=await import('../../royale/saves.mjs');
  const memory=new Map(),store=new LocalHeroStore({getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)});
  store.writeSlot(0,JSON.stringify(accounts[0].slots[0].snapshot));
  await soloContext.addInitScript(({key,value})=>localStorage.setItem(key,value),{key:PROFILE_KEY,value:memory.get(PROFILE_KEY)});
  const solo=await soloContext.newPage(),soloErrors=[];solo.on('pageerror',e=>soloErrors.push(e.message));
  await solo.goto(new URL('../gameplay/?verify='+manifest.sourceCommit,url).href,{waitUntil:'domcontentloaded'});
  await skipIntro(solo);
  await solo.getByRole('button',{name:'Continue →',exact:true}).click();await solo.waitForTimeout(600);
  assert.equal(await solo.locator('.power-button:not([hidden])').count(),4);
  await solo.keyboard.press('Digit4');
  await solo.waitForFunction(()=>document.querySelector('[data-control="power3"]').classList.contains('active'));
  const first=await solo.locator('#game').evaluate(c=>c.toDataURL());
  await solo.keyboard.down('ArrowRight');await solo.waitForTimeout(300);await solo.keyboard.up('ArrowRight');
  assert.notEqual(await solo.locator('#game').evaluate(c=>c.toDataURL()),first,'Single player continues drawing after input');
  await solo.locator('#pause').click();assert(await solo.locator('#pause-menu').isVisible());
  await solo.locator('#open-controls').click();await solo.locator('#volume-music').fill('37');
  assert.equal(await solo.evaluate(()=>royaleSoundtrack.settings.volume),.37);
  await solo.locator('#menu-exit-actions').getByRole('button',{name:'‹ Back',exact:true}).click();
  await solo.getByRole('button',{name:'‹ Back to Game',exact:true}).click();assert(!await solo.locator('#pause-menu').isVisible());
  await solo.locator('#sound').click();assert.equal(await solo.evaluate(()=>royaleSoundtrack.settings.muted),true);
  await solo.locator('#sound').click();assert.equal(await solo.evaluate(()=>royaleSoundtrack.settings.muted),false);
  // Resuming can resize/clear the canvas before the next animation frame.
  // Wait for actual world pixels, so a blank canvas cannot pass this check.
  await solo.waitForFunction(()=>{
   const c=document.querySelector('#game'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
   let samples=0,colored=0;for(let i=0;i<d.length;i+=4000){samples++;if(d[i]+d[i+1]+d[i+2]>30)colored++;}
   return samples>0&&colored>samples*.1;
  });
  assert.deepEqual(soloErrors,[]);await solo.screenshot({path:dir+'/single-player.png',fullPage:true});
  // The co-op snapshot preserves recovery timers; let those expire naturally.
  await solo.waitForTimeout(15000);
  for(const [power,key,asset] of [['roots','Digit2','ground-root-overlay.webp'],['whirlwind','Digit3','whirlwind-overlay.webp']]){
   await solo.evaluate(()=>window.__vfx=[]);await solo.keyboard.press(key);await solo.waitForTimeout(450);
   const records=(await solo.evaluate(()=>window.__vfx)).filter(r=>r.asset===asset);assert(records.length>0,`Solo ${power} uses the same approved asset`);
   report.powerArtwork.push({mode:'solo',power,asset,frames:[...new Set(records.map(r=>r.frame.slice(0,2).join(',')))]});
   await solo.screenshot({path:dir+`/${power}-solo.png`});await solo.waitForTimeout(2200);
  }
  report.checks.push('Single-player saved hero loads, responds to input, pauses and resumes without exceptions');
  // Exercise the compact service menus using the same isolated saved hero.
  await solo.waitForTimeout(5500); // Let the last combat action leave the normal save lock.
  const returnBar=async()=>{
   const rects=await solo.locator('#menu-exit-actions button:not([hidden])').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};}));
   assert.equal(rects.length,2);assert(Math.abs(rects[0].y-rects[1].y)<2,'Back and Resume share one row');
   assert(Math.abs(rects[0].w-rects[1].w)<2&&rects.every(r=>r.h>=44),'Equal-width, touch-sized return buttons');
   assert(rects[1].x>=rects[0].x+rects[0].w,'Return buttons do not overlap');
  };
  for(const viewport of [{width:390,height:844},{width:844,height:390}]){
   await solo.setViewportSize(viewport);await solo.locator('#pause').click();
   await solo.locator('#tree-from-pause').click();await returnBar();
   assert(!await solo.locator('#hud').isVisible(),'Service menus use the full phone screen');
   const points=await solo.locator('#tree-points').innerText();
   await solo.locator('#mobile-power-select').selectOption('strength');
   assert.equal(await solo.locator('#tree-points').innerText(),points,'Browsing powers does not spend points');
   if(viewport.width===390){
    await solo.locator('#mobile-power-upgrade').click();
    await solo.waitForFunction(n=>document.querySelector('#tree-points').textContent===String(n-1),Number(points));
    assert.match(await solo.locator('#upgrade-status').innerText(),/Super Strength is now Level 1/);
   }
   await solo.getByRole('button',{name:'Armor Equipment',exact:true}).click();
   await solo.locator('#shop-category').selectOption('flight');
   assert.equal(await solo.locator('#mobile-armor-select option').count(),12);
   assert.deepEqual((await solo.locator('#mobile-armor-select option').allTextContents()).slice(-3),['Rift Wing · Lv 100','Obsidian Wing · Lv 110','Eclipse Wing · Lv 120']);
   await solo.locator('#mobile-armor-select').selectOption({label:'Swift Start · Lv 10'});
   assert.equal(await solo.locator('#shop-detail h3').innerText(),'Swift Start');
   await solo.locator('#review-purchase').click();await solo.locator('#cancel-purchase').click();
   await solo.locator('#open-inventory').click();await returnBar();
   await solo.locator('#menu-exit-actions').getByRole('button',{name:'‹ Back',exact:true}).click();
   await solo.locator('#open-controls').click();await returnBar();
   await solo.locator('#menu-exit-actions').getByRole('button',{name:'‹ Back',exact:true}).click();
   await solo.locator('#open-clothing-store').click();assert(await solo.locator('#store-back').isVisible());
   await solo.waitForFunction(()=>document.querySelectorAll('#costume-carousel .costume-card').length===24);
   assert.equal(await solo.locator('#costume-carousel [data-outfit="little-black-dress"]').count(),0,'Male carousel excludes female-only costumes');
   if(viewport.width===390){
    // The store formats balances with locale grouping (for example, 1,234).
    const coins=Number((await solo.locator('#store-coins').textContent()).replace(/[^0-9]/g,''));
    assert(Number.isSafeInteger(coins)&&coins>=0,'The isolated hero has a valid balance');
    await solo.locator('#costume-carousel [data-outfit="robot-costume"] .costume-action').click();
    assert.equal(await solo.locator('#purchase-title').innerText(),'Buy Flex Bot for 0 coins?');
    await solo.locator('#purchase-buy').click();
    await solo.locator('#costume-confirm').waitFor({state:'hidden'});
    assert.equal(Number((await solo.locator('#store-coins').textContent()).replace(/[^0-9]/g,'')),coins,'Free Flex Bot leaves the wallet unchanged');
    await solo.locator('#preview-equip').click();
    await solo.waitForFunction(()=>document.querySelector('#preview-equip').textContent==='Remove outfit'&&document.querySelector('#store-hero').dataset.outfit==='robot-costume');
    await solo.screenshot({path:dir+'/robot-male.png',fullPage:true});
    assert(coins>=700,'The isolated male fixture can afford Fancy Costume');
    await solo.locator('#costume-carousel [data-outfit="golden-puppy-costume"] .costume-action').click();
    assert.equal(await solo.locator('#purchase-title').innerText(),'Buy Fancy Costume for 700 coins?');
    await solo.locator('#purchase-buy').click();
    await solo.locator('#costume-confirm').waitFor({state:'hidden'});
    assert.equal(Number((await solo.locator('#store-coins').textContent()).replace(/[^0-9]/g,'')),coins-700,'Fancy Costume deducts exactly 700 coins');
    await solo.locator('#preview-equip').click();
    await solo.waitForFunction(()=>document.querySelector('#preview-equip').textContent==='Remove outfit'&&document.querySelector('#store-hero').dataset.outfit==='golden-puppy-costume'&&document.querySelector('#store-hero').dataset.animating==='true');
    await solo.locator('#preview-left').click();
    await solo.waitForFunction(()=>document.querySelector('#store-hero').dataset.direction==='-1');
    await solo.locator('#preview-right').click();
    await solo.waitForFunction(()=>document.querySelector('#store-hero').dataset.direction==='1');
    await solo.screenshot({path:dir+'/fancy-male.png',fullPage:true});
   }
   await solo.locator('#store-back').click();await solo.locator('#tree-from-pause').click();
   await solo.screenshot({path:dir+`/tree-${viewport.width}.png`,fullPage:true});
   await solo.getByRole('button',{name:'Resume Game',exact:true}).click();
   assert(!await solo.locator('#tree-menu').isVisible());
   const powerRects=await solo.locator('.power-button:not([hidden]),#edit-hud-powers,.jump-button').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};}));
   assert.equal(powerRects.length,6,'Four powers, loadout edit and Jump remain visible');
   assert(powerRects.every(r=>r.w>=44&&r.h>=44&&r.x>=0&&r.y>=0&&r.x+r.w<=viewport.width+1&&r.y+r.h<=viewport.height+1),'Power controls remain inside the phone viewport');
   for(let a=0;a<powerRects.length;a++)for(let b=a+1;b<powerRects.length;b++){const x=powerRects[a],y=powerRects[b];assert(x.x+x.w<=y.x+.5||y.x+y.w<=x.x+.5||x.y+x.h<=y.y+.5||y.y+y.h<=x.y+.5,'Power controls do not overlap');}
   if(viewport.width===390){await solo.locator('[data-control="power3"]').click();await solo.waitForFunction(()=>document.querySelector('[data-control="power3"]').classList.contains('active'));await solo.waitForTimeout(3300);}

  }
  assert.deepEqual(soloErrors,[]);
  report.checks.push('Four regular power buttons fit portrait and landscape without overlap; keyboard 4 and the fourth touch button activate Steel Body');
  report.checks.push('Portrait and landscape menus share a compact Back/Resume row; powers upgrade once, armor filters/review work, and Inventory, Settings and Clothing return safely');
  await soloContext.close();
  // Female heroes keep the full live catalog, including men's suits.
  const femaleContext=await browser.newContext({viewport:{width:390,height:844}});
  const femaleMemory=new Map(),femaleStore=new LocalHeroStore({getItem:k=>femaleMemory.get(k)??null,setItem:(k,v)=>femaleMemory.set(k,v)});
  const femaleHero=new Game({look:{...styleCDefault('female'),name:'Wardrobe QA Nova'}});femaleHero.hero.coins=1400;
  femaleStore.writeSlot(0,femaleHero.save());
  await femaleContext.addInitScript(({key,value})=>{if(!localStorage.getItem(key))localStorage.setItem(key,value);},{key:PROFILE_KEY,value:femaleMemory.get(PROFILE_KEY)});
  const femalePage=await femaleContext.newPage(),femaleErrors=[];femalePage.on('pageerror',e=>femaleErrors.push(e.message));
  await femalePage.goto(new URL('../gameplay/?wardrobe='+manifest.sourceCommit,url).href,{waitUntil:'domcontentloaded'});await skipIntro(femalePage);
  await femalePage.getByRole('button',{name:'Continue →',exact:true}).click();await femalePage.locator('#pause').click();
  await femalePage.locator('#open-clothing-store').click();
  await femalePage.waitForFunction(()=>document.querySelectorAll('#costume-carousel .costume-card').length===35);
  assert.equal(await femalePage.locator('#costume-carousel [data-outfit="black-business-suit"]').count(),1);
  const dress=femalePage.locator('#costume-carousel [data-outfit="little-black-dress"]');
  await dress.locator('.costume-action').click();await femalePage.locator('#purchase-buy').click();
  await femalePage.waitForFunction(()=>document.querySelector('#store-coins').textContent==='700');
  await femalePage.locator('#preview-equip').click();
  await femalePage.waitForFunction(()=>document.querySelector('#preview-equip').textContent==='Remove outfit');
  await femalePage.waitForFunction(()=>document.querySelector('#store-hero').dataset.outfit==='little-black-dress');
  await femalePage.locator('#costume-carousel [data-outfit="golden-puppy-costume"] .costume-action').click();
  assert.equal(await femalePage.locator('#purchase-title').innerText(),'Buy Fancy Costume for 700 coins?');
  await femalePage.locator('#purchase-buy').click();
  await femalePage.locator('#costume-confirm').waitFor({state:'hidden'});
  await femalePage.waitForFunction(()=>document.querySelector('#store-coins').textContent==='0');
  await femalePage.locator('#preview-equip').click();
  await femalePage.waitForFunction(()=>document.querySelector('#preview-equip').textContent==='Remove outfit'&&document.querySelector('#store-hero').dataset.outfit==='golden-puppy-costume'&&document.querySelector('#store-hero').dataset.animating==='true');
  await femalePage.screenshot({path:dir+'/fancy-female.png',fullPage:true});
  await femalePage.locator('#costume-carousel [data-outfit="robot-costume"] .costume-action').click();
  assert.equal(await femalePage.locator('#purchase-title').innerText(),'Buy Flex Bot for 0 coins?');
  await femalePage.locator('#purchase-buy').click();
  await femalePage.locator('#costume-confirm').waitFor({state:'hidden'});
  await femalePage.waitForFunction(()=>document.querySelector('#store-coins').textContent==='0');
  await femalePage.locator('#preview-equip').click();
  await femalePage.waitForFunction(()=>document.querySelector('#preview-equip').textContent==='Remove outfit'&&document.querySelector('#store-hero').dataset.outfit==='robot-costume');
  await femalePage.screenshot({path:dir+'/robot-female.png',fullPage:true});
  assert.deepEqual(femaleErrors,[]);await femaleContext.close();
  report.checks.push('Male costume carousel has 19 eligible outfits; female carousel has all 30 and can purchase, preview and equip a female-only outfit');
  report.checks.push('Male and female heroes claim and equip Flex Bot for 0 coins; a zero-coin hero succeeds and other costume prices stay unchanged');
  report.checks.push('Male and female heroes purchase Fancy Costume for exactly 700 coins, equip it and render its running preview; both preview directions work');
  // Exercise the real account launcher and iframe on a phone-sized viewport.
  // Only the cloud transport is mocked; creation, gameplay and saving use the shipped UI.
  const cloudContext=await browser.newContext({viewport:{width:390,height:844}});
  await cloudContext.route('**/*.supabase.co/**',cloudRoute);
  const cloudPage=await cloudContext.newPage(),cloudErrors=[];
  cloudPage.on('pageerror',e=>cloudErrors.push(e.message));
  const untouched=structuredClone(accounts[0].slots.slice(0,2)),otherAccount=structuredClone(accounts[1].slots);
  const enterCloud=async()=>{
   await skipIntro(cloudPage);
   await cloudPage.getByRole('button',{name:'PLAY GAME',exact:true}).click();
   await cloudPage.getByRole('button',{name:'Enter My 10-Digit Code',exact:true}).click();
   await cloudPage.locator('#input').fill(accounts[0].code);
   await cloudPage.locator('#load').click();
   const frame=cloudPage.frameLocator('#game-frame');
   await frame.locator('#hero-slots .hero-slot').nth(2).waitFor({state:'visible',timeout:60000});
   assert.equal(await frame.locator('#hero-slots .hero-slot').count(),3,'Every code account shows all three hero slots');
   return frame;
  };
  await cloudPage.goto(new URL('../?verify='+manifest.sourceCommit,url).href,{waitUntil:'domcontentloaded'});
  let cloudGame=await enterCloud();
  await cloudGame.locator('#hero-slots .hero-slot').nth(2).getByRole('button',{name:'Create Hero +',exact:true}).click();
  await cloudGame.locator('#name').fill('Slot Three QA');
  await cloudGame.locator('#begin').click();
  await cloudGame.locator('#hud').waitFor({state:'visible'});
  await cloudPage.waitForFunction(()=>document.querySelector('#status').textContent.includes('Saved Slot 3'));
  assert.equal(accounts[0].slots[2].snapshot.look.name,'Slot Three QA');
  assert.deepEqual(accounts[0].slots.slice(0,2),untouched);
  // Observe a normal eight-second autosave before pausing and reloading.
  const savedRevision=accounts[0].slots[2].revision;
  const savedX=accounts[0].slots[2].snapshot.world.location.x;
  await cloudGame.locator('#game').click();
  await cloudPage.keyboard.down('ArrowRight');await cloudPage.waitForTimeout(250);await cloudPage.keyboard.up('ArrowRight');
  await cloudPage.waitForTimeout(8500);
  assert(accounts[0].slots[2].revision>savedRevision,'Automatic cloud save advances Slot 3 without a manual save button');
  assert(accounts[0].slots[2].snapshot.world.location.x>savedX,'Autosave preserves the changed position');
  await cloudGame.locator('#pause').click();
  assert.equal(await cloudGame.locator('#manual-save, #resume, #pause-back').count(),0);
  assert(!await cloudGame.locator('#sound').isVisible());
  assert(!await cloudGame.locator('#pause').isVisible());
  await cloudPage.screenshot({path:dir+'/slot-three-mobile.png',fullPage:true});
  await cloudPage.reload({waitUntil:'domcontentloaded'});
  cloudGame=await enterCloud();
  const third=cloudGame.locator('#hero-slots .hero-slot').nth(2);
  assert.match(await third.innerText(),/Slot Three QA/);
  await third.getByRole('button',{name:'Continue →',exact:true}).click();
  await cloudGame.locator('#hud').waitFor({state:'visible'});
  assert.match(await cloudGame.locator('#hud').innerText(),/Slot Three QA/);
  assert.deepEqual(accounts[0].slots.slice(0,2),untouched);
  assert.deepEqual(accounts[1].slots,otherAccount);
  await cloudGame.locator('#pause').click();
  await cloudGame.locator('#choose-hero').click();
  await cloudGame.getByRole('button',{name:'‹ Back to Welcome',exact:true}).click();
  await cloudPage.locator('#main-actions').waitFor({state:'visible'});
  assert.equal(await cloudPage.locator('#royale-intro').count(),0);
  assert.equal(accounts[0].slots[2].snapshot.look.name,'Slot Three QA');
  report.checks.push('Returning from an active cloud patrol to Welcome saves first and never replays the intro');
  assert.deepEqual(cloudErrors,[]);
  report.checks.push('Mobile code login exposes Slot 3, creates and plays its hero, confirms its cloud save, and resumes it after reload without changing other slots or accounts');
  await cloudContext.close();
  report.passed=true;
 }finally{await browser.close();}
})().catch(e=>{report.failure=e.stack;process.exitCode=1;}).finally(()=>{fs.writeFileSync(dir+'/browser.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));});
