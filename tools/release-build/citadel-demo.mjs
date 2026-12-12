// Offline QA only. This module never enters the production build graph.
import {guardPowerSave} from '../../royale-v3-staging/power-policy.mjs';
import {preparePowerReset} from '../../royale-v3-staging/power-reset.mjs';
import {guardEconomySave} from '../../royale-v3-staging/gameplay/economy-save-guard.mjs';
const prefix='hr120-preview:',key=prefix+'healthia.royale.profiles.v2';
const read=k=>JSON.parse(localStorage.getItem(k));
const write=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
if(!read(key))write(key,window.demoHeroes);
const respond=(obj,status=200)=>Response.json(obj,{status});
const fetchAsset=window.fetch.bind(window);
window.fetch=async(input,init={})=>{
 const url=new URL(input.url||input,document.baseURI);
 if(url.hostname!=='preview.invalid'){
   if(!['data:','blob:'].includes(url.protocol)&&url.origin!==location.origin)throw Error('External services disabled in preview');
   return fetchAsset(input,init);
 }
 const body=JSON.parse(init.body),codes=['1111111111','2222222222'];
 const ix=body.action==='verify'?codes.indexOf(body.code):['Bearer demo-0','Bearer demo-1'].indexOf(new Headers(init.headers).get('authorization'));
 if(ix<0)return respond({error:'Use 1111111111 or 2222222222 in this offline preview.'},401);
 const id=prefix+'pair-'+ix,token='demo-'+ix;
 if(body.action==='verify')return respond({access:token,refresh:token});
 const slots=read(id)||window.demoHeroes.slots.map((s,i)=>({slot_number:i+1,revision:1,snapshot:structuredClone(s.snapshot)}));
 if(body.action==='slots')return respond({slots});
 const row=slots[body.slot-1];
 if(!row||body.revision!==row.revision)return respond({error:'Reload your demo hero.'},409);
 try{
   if(body.action==='save'||body.action==='reset-powers'){
    const s=guardEconomySave(row.snapshot,guardPowerSave(row.snapshot,body.snapshot));
    row.snapshot=body.action==='reset-powers'&&body.confirmed?preparePowerReset(s).snapshot:s;
   }else if(body.action==='delete-hero'&&body.confirmed&&row.snapshot?.look.name===body.name)row.snapshot=null;
   else if(body.action==='create'&&!row.snapshot)row.snapshot=body.snapshot;
   else throw Error('Choose one of the demo heroes.');
   row.revision++;row.updated_at=new Date().toISOString();write(id,slots);
   return respond({...row,slots});
 }catch(e){return respond({error:e.message},409);}
};
if(location.pathname.includes('/local-coop/'))addEventListener('DOMContentLoaded',()=>{
 const fill=()=>[0,1].forEach(i=>{
  const el=document.querySelector('#code-'+i);
  if(el&&!el.dataset.demo){el.dataset.demo='true';el.value=String(i+1).repeat(10);el.readOnly=true;el.placeholder='Demo '+(i+1);}
 });
 new MutationObserver(fill).observe(document.getElementById('players'),{childList:true,subtree:true});fill();
});
