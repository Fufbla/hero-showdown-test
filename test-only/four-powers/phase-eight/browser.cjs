const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve('_site'),out=path.resolve('docs/phase-eight');fs.mkdirSync(out,{recursive:true});
const types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.mp4':'video/mp4','.webm':'video/webm','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{let rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/hero-showdown-test\//,'/');let file=path.resolve(root,'.'+rel);if(!file.startsWith(root+path.sep)&&file!==root){res.writeHead(403);return res.end();}try{if(fs.statSync(file).isDirectory())file=path.join(file,'index.html');res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res);}catch{res.writeHead(404);res.end();}});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}/hero-showdown-test/four-powers-test/`;
 const browser=await chromium.launch({headless:true,args:process.env.PHASE8_SINGLE_PROCESS?['--no-sandbox','--no-zygote','--single-process']:[]});
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],failed=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)failed.push({url:r.url(),status:r.status()});});
 await page.addInitScript(()=>{if(!localStorage.getItem('healthia.royale.profiles.v2'))localStorage.setItem('healthia.royale.profiles.v2','phase8-production-canary');});
 const results={};
 try{
  await page.goto(base);await page.locator('#code').fill('0000000001');await page.locator('form button').click();assert.match(await page.locator('#status').innerText(),/0000000000/);await page.locator('#code').fill('0000000000');await page.locator('form button').click();
  await page.waitForFunction(()=>!!globalThis.fourPowerReview,{},{timeout:60000});await page.locator('[data-action="continue"]').first().click();await page.waitForFunction(()=>fourPowerReview.screen()==='play');
  results.start=await page.evaluate(()=>{const g=fourPowerReview.getGame();return {region:g.regionId,hp:g.hero.hp,maxHp:g.hero.maxHp,powers:g.powers.data.equipped};});assert.equal(results.start.region,8);assert.equal(results.start.hp,1570);assert.equal(results.start.powers.length,4);
  await page.screenshot({path:path.join(out,'desktop.png')});
  const x=await page.evaluate(()=>fourPowerReview.getGame().hero.x);await page.keyboard.down('ArrowRight');await page.waitForTimeout(350);await page.keyboard.up('ArrowRight');assert.ok(await page.evaluate(()=>fourPowerReview.getGame().hero.x)>x+20);
  await page.keyboard.press('Space');await page.waitForTimeout(120);assert.ok(await page.evaluate(()=>fourPowerReview.getGame().hero.y)<590);results.movement=true;
  await page.evaluate(()=>{const g=fourPowerReview.getGame();g.loadRegion(8,{checkpoint:true});g.hero.x=g.hero.prevX=650;g.hero.face=1;g.hero.invulnerable=20;const e=g.enemies.find(e=>e.type==='eclipseWarden');e.x=e.prevX=760;e.y=e.prevY=600;e.rooted=true;e.protection=0;e.fourPowerDummy=true;g.enemies=[e];fourPowerReview.updateHud();});
  await page.locator('[data-control="power1"]').click({force:true});await page.waitForTimeout(1200);results.fireball=await page.evaluate(()=>{const e=fourPowerReview.getGame().enemies[0];return {hp:e.hp,max:e.maxHp};});assert.ok(results.fireball.hp<results.fireball.max);
  await page.evaluate(()=>{const g=fourPowerReview.getGame();g.loadRegion(7,{checkpoint:true});g.hero.hp=g.hero.maxHp;fourPowerReview.updateHud();});await page.locator('#pause').click();await page.locator('#enter-phase-eight').click();await page.waitForFunction(()=>fourPowerReview.screen()==='play'&&fourPowerReview.getGame().regionId===8);await page.reload();await page.waitForFunction(()=>!!globalThis.fourPowerReview);await page.locator('[data-action="continue"]').first().click();await page.waitForFunction(()=>fourPowerReview.screen()==='play');assert.equal(await page.evaluate(()=>fourPowerReview.getGame().regionId),8);results.savedArrival=true;
  await page.evaluate(()=>{const g=fourPowerReview.getGame();g.loadRegion(8,{checkpoint:true});g.hero.hp=g.hero.maxHp;g.enterBoss();g.hero.invulnerable=100;fourPowerReview.updateHud();});await page.waitForTimeout(2400);
  results.boss=await page.evaluate(()=>{const b=fourPowerReview.getGame().bossEncounter?.boss;return b&&{region:b.region,maxHp:b.maxHp,pattern:b.pattern,state:b.state};});assert.equal(results.boss.region,8);assert.equal(results.boss.maxHp,126000);assert.ok(results.boss.pattern>0);await page.screenshot({path:path.join(out,'sovereign.png')});
  await page.evaluate(()=>{const g=fourPowerReview.getGame();g.leaveBoss();g.loadRegion(8,{checkpoint:true});g.hero.hp=g.hero.maxHp;fourPowerReview.updateHud();});
  for(const [name,width,height]of [['phone-landscape',844,390],['phone-portrait',390,844]]){await page.setViewportSize({width,height});await page.evaluate(()=>{document.body.classList.add('force-touch');fourPowerReview.getRenderer().resize();});await page.waitForTimeout(300);await page.screenshot({path:path.join(out,name+'.png')});const box=await page.locator('#game').boundingBox();assert.ok(box&&box.width<=width+2&&box.height<=height+2);assert.ok(await page.locator('#pause').isVisible());}
  results.productionUntouched=await page.evaluate(()=>localStorage.getItem('healthia.royale.profiles.v2')==='phase8-production-canary');assert.ok(results.productionUntouched);assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);results.errors=errors;results.failed=failed;results.ok=true;
 }catch(e){results.error=e.stack;results.errors=errors;results.failed=failed;await page.screenshot({path:path.join(out,'failure.png')}).catch(()=>{});throw e;}
 finally{fs.writeFileSync(path.join(out,'browser-results.json'),JSON.stringify(results,null,2));await browser.close();server.close();}
 console.log(JSON.stringify(results));
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
