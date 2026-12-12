// Run after build-royale-release. The menu and fixtures only exist in _preview.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),esbuild=require('esbuild');
(async()=>{
 await import('./register.mjs');
 const {adventurer}=await import('./citadel-trials.mjs');
 const {xpForLevel,decodeSave}=await import('../../royale/core.mjs');
 const {PROFILE_KEY,LocalHeroStore}=await import('../../royale/saves.mjs');
 const map=new Map(),store=new LocalHeroStore({getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)});
 const heroes=[
  ['Ash',99,'vanguard-ordinary',160,'Rift Approach'],
  ['Nova',110,'obsidian-ordinary',2310,'Obsidian Ramparts'],
  ['Sol',120,'eclipse-ordinary',5840,'Eclipse Throne']
 ];
 for(const [i,[name,level,set,x,region]]of heroes.entries()){
  const game=adventurer(level,{set,x});
  game.look.name=name;game.hero.coins=55000;
  game.world.bossVictories.push(7);
  game.bossProgress.records[7]={wins:1,chest:{state:'legacy',coins:0,roots:0,items:[]}};
  if(i===0)game.hero.xp=xpForLevel(99)-500;
  assert.equal(decodeSave(game.save()).level,level);
  assert(store.writeSlot(i,game.save(),{region}).ok);
 }
 const data=JSON.parse(map.get(PROFILE_KEY));data.activeSlot=0;
 const root='_preview/public',site=root+'/hero-showdown-test',app=site+'/royale';
 fs.mkdirSync('_preview/.openai',{recursive:true});
 fs.writeFileSync('_preview/.openai/hosting.json',JSON.stringify({static:{directory:'public'}}));
 for(const dir of ['royale','royale-v3-staging'])fs.cpSync('_site/'+dir,site+'/'+dir,{recursive:true,force:true});
 fs.mkdirSync(site+'/assets/animation',{recursive:true});
 fs.copyFileSync('_site/assets/animation/motion-core.js',site+'/assets/animation/motion-core.js');
 fs.copyFileSync(__dirname+'/citadel-preview.html',root+'/index.html');
 const isolated=s=>s.replaceAll('healthia.royale.','hr120-preview:healthia.royale.').replace(/https:\/\/[a-z0-9]+\.supabase\.co/g,'https://preview.invalid');
 const cfg=app+'/local-coop/config.json';
 fs.writeFileSync(cfg,isolated(fs.readFileSync(cfg,'utf8')));
 for(const file of fs.readdirSync(app+'/release')){
  const p=app+'/release/'+file;
  if(file.endsWith('.mjs'))fs.writeFileSync(p,isolated(fs.readFileSync(p,'utf8')));
 }
 const {outputFiles}=await esbuild.build({entryPoints:[__dirname+'/citadel-demo.mjs'],format:'iife',platform:'browser',bundle:true,write:false});
 fs.writeFileSync(app+'/demo.js','window.demoHeroes='+JSON.stringify(data)+';\n'+outputFiles[0].text);
 const policy='<meta http-equiv="Content-Security-Policy" content="connect-src \'self\' blob: data:; form-action \'none\'">';
 for(const mode of ['gameplay','local-coop']){
  const file=app+'/'+mode+'/index.html';
  const html=fs.readFileSync(file,'utf8').replace('<head>','<head>'+policy+'<script src="../demo.js"></script>')
   .replace('One computer. Two controllers. Your own saved heroes.','Two controllers. Demo codes are filled in for you.');
  fs.writeFileSync(file,html);
 }
 fs.writeFileSync(app+'/index.html','<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=../../"><a href="../../">Preview menu</a>');
 fs.writeFileSync(root+'/Start.py',`from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
import os, webbrowser
os.chdir(os.path.dirname(os.path.abspath(__file__)))
SimpleHTTPRequestHandler.extensions_map.update({".mjs":"text/javascript",".js":"text/javascript"})
with ThreadingHTTPServer(("127.0.0.1",8765), SimpleHTTPRequestHandler) as server:
    print("Open http://127.0.0.1:8765/ in your browser. Press Ctrl+C to quit.")
    webbrowser.open("http://127.0.0.1:8765/")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
`);
 console.log('Demo profiles',data.slots.map(s=>[s.snapshot.look.name,s.snapshot.level,s.snapshot.world.location.x]));
})().catch(e=>{console.error(e);process.exitCode=1});
