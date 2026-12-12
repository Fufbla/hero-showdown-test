const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const base='http://127.0.0.1:8175/';
(async()=>{
 const browser=await chromium.launch({headless:true});
 const dir='docs/phase-eight';fs.mkdirSync(dir,{recursive:true});
 const errors=[],outside=[];
 try{
  const context=await browser.newContext({viewport:{width:1280,height:720}});
  const page=await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base))outside.push(r.url())});
  const file=pathToFileURL(path.resolve('_preview/Hero-Royale-120.html')).href;
  const mastery=process.env.MASTERY_DEMO==='1';
  await context.setOffline(!mastery);
  await page.goto(mastery?base+'hero-showdown-test/royale/gameplay/':file);
  if(mastery){
   // The hosted demo starts with the same intro dialog as the live game.
   await page.locator('#intro-skip').click();
   await page.locator('#royale-intro').waitFor({state:'detached'});
   const ranks=await page.evaluate(()=>Object.values(JSON.parse(localStorage.getItem('hr25-preview:healthia.royale.profiles.v2')).slots[2].snapshot.powers.levels));
   assert.deepEqual(ranks,Array(10).fill(25));
  }
  await page.locator('#hero-art-status').waitFor({state:'hidden',timeout:14000});
  const cards=page.locator('#hero-slots .hero-slot');
  await cards.nth(2).waitFor({state:'visible'});
  for(const [i,name] of ['Level 99','Level 110','Level 120'].entries())assert((await cards.nth(i).textContent()).includes(name));
  await cards.nth(2).getByRole('button',{name:'Continue →'}).click();
  await page.locator('#xp-text').filter({hasText:'MAX LEVEL'}).waitFor({state:'attached'});
  await page.waitForTimeout(1200);
  await page.locator('#world-portal').click({delay:110});
  await page.locator('#boss-hud').waitFor({state:'visible',timeout:6000});
  assert.equal(await page.locator('#boss-name').textContent(),'Eclipse Sovereign · Lv 120');
  await page.waitForTimeout(1800);
  await page.screenshot({path:dir+'/solo-120.png'});
  console.log('Loaded three slots and entered the Sovereign encounter.');
  console.log('Extra art requests',Array.from(new Set(outside)).slice(0,12));
  await context.setOffline(false);
  assert(!outside.some(s=>s.includes('supabase')||s.includes('preview.invalid')));
  outside.length=0;
  await context.addInitScript(()=>{
    navigator.getGamepads=()=>[0,1].map(index=>({index,id:'Demo controller '+index,mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}));
  });
  await page.goto(base);
  await page.getByRole('link',{name:'Local co-op'}).click();
  await page.locator('#intro-skip').click();await page.locator('#royale-intro').waitFor({state:'detached'});
  for(let i=0;i<2;i++){
   const card=page.locator('.player-card').nth(i);
   await card.getByRole('button',{name:'Load Heroes',exact:true}).click();
   await card.locator('.hero-choice').filter({hasText:i?'Sol':'Ash'}).click();
   await card.getByRole('button',{name:'Ready',exact:true}).click();
  }
  await page.locator('#start').click();await page.locator('#play').waitFor({state:'visible'});
  await page.waitForTimeout(2100);await page.screenshot({path:dir+'/coop-99-120.png'});
  assert.match(await page.locator('#hud-0').innerText(),/99/);
  assert.match(await page.locator('#hud-1').innerText(),/120/);
  assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
  console.log('Mixed-level demo uses isolated profiles and both HUDs with no external connections.');
 }catch(e){console.error(errors.slice(0,6),[...new Set(outside)].slice(0,25));const p=browser.contexts()[0].pages()[0];console.error((await p.locator('body').innerText()).slice(0,1300));await p.screenshot({path:dir+'/demo-error.png'});throw e;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
