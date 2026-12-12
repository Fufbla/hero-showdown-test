// Post-process only the isolated preview. No part of this helper enters _site.
const fs=require('node:fs'),assert=require('node:assert/strict');
const root='_preview/public/hero-showdown-test/royale/';
const files=['demo.js',...fs.readdirSync(root+'release').filter(s=>s.endsWith('.mjs')).map(s=>'release/'+s)];
let checks=0;
for(const file of files){
 let s=fs.readFileSync(root+file,'utf8').replaceAll('hr120-preview:','hr25-preview:');
 assert(!s.includes('.supabase.co'));
 if(file==='demo.js'){
  const line=s.slice(0,s.indexOf('\n')),data=JSON.parse(line.slice('window.demoHeroes='.length,-1));
  const sol=data.slots[2].snapshot;
  assert.equal(sol.level,120);assert.equal(sol.look.name,'Sol');
  for(const id in sol.powers.levels)sol.powers.levels[id]=25;
  sol.powers.points=0;data.activeSlot=2;
  s='window.demoHeroes='+JSON.stringify(data)+';'+s.slice(line.length);
 }
 // Permit only a level-120 all-mastery fixture in this disconnected demo.
 s=s.replace(/!allowOverBudget && (values\.reduce|spent > earned)/g,(_,tail)=>{
  checks++;
  return '!allowOverBudget && !(heroLevel === 120 && Object.keys(raw.levels).length === 10 && Object.values(raw.levels).every(rank=>rank === 25)) && '+tail;
 });
 fs.writeFileSync(root+file,s);
}
assert.equal(checks,3);
