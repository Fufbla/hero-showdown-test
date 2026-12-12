// Reference stats for each species at its signature level.
export const ECLIPSE_REGION={id:8,name:'Eclipse Citadel',levels:[100,120],boardLevels:[[100,106],[107,113],[114,120]],boss:'Eclipse Sovereign',theme:'eclipse',sky:['#100d2b','#594268'],ground:'#302b4c',edge:'#a7e9f0',accent:'#e9af6b',boards:['Rift Approach','Obsidian Ramparts','Eclipse Throne'],types:['riftHound','voidEye','eclipseWarden']};
export const ECLIPSE_TYPES={
 riftHound:{name:'Rift Hound',region:8,level:100,hp:9000,damage:270,speed:142,xp:3400,coins:1,w:66,h:66,color:'#ae80dc',behavior:'pounce',rank:'common'},
 voidEye:{name:'Void Watcher',region:8,level:110,hp:11500,damage:310,speed:105,xp:4000,coins:1,w:60,h:74,color:'#65d5e7',behavior:'volley',rank:'strong',flying:true},
 eclipseWarden:{name:'Obsidian Warden',region:8,level:120,hp:15000,damage:370,speed:69,xp:4800,coins:1,w:84,h:112,color:'#807695',behavior:'quake',rank:'elite'}
};
export const ECLIPSE_SURFACES=[
 ...[[0,1360],[1530,1260],[2960,1180],[4310,1850]].map(([x,w],i)=>({id:`citadel-ground-${i}`,x,y:600,w,h:320,kind:'eclipse'})),
 ...[1350,2780,4130].map((x,i)=>({id:`rift-bridge-${i}`,x,y:664,w:190,h:256,kind:'eclipse-bridge'})),
 ...[0,1940,4020].flatMap((base,board)=>[
  {id:`citadel-${board}-1`,x:base+420,y:470,w:300,h:28,kind:'eclipse',oneWay:true,tier:1,board},
  {id:`citadel-${board}-2`,x:base+740,y:330,w:320,h:28,kind:'eclipse',oneWay:true,tier:2,board},
  {id:`citadel-${board}-3`,x:base+1070,y:190,w:300,h:28,kind:'eclipse',oneWay:true,tier:3,board},
  {id:`citadel-${board}-4`,x:base+1380,y:50,w:310,h:28,kind:'eclipse',oneWay:true,tier:4,board},
  {id:`citadel-${board}-branch`,x:base+1500,y:330,w:310,h:28,kind:'eclipse',oneWay:true,tier:2,board},
  {id:`citadel-${board}-return`,x:base+1750,y:470,w:280,h:28,kind:'eclipse',oneWay:true,tier:1,board}
 ])
];
export const ECLIPSE_SPAWNS=[
 ['riftHound',630,'citadel-ground-0'],['eclipseWarden',1140,'citadel-ground-0'],['voidEye',1770,'citadel-ground-1'],['riftHound',2680,'citadel-ground-1'],['riftHound',3130,'citadel-ground-2'],['eclipseWarden',3830,'citadel-ground-2'],['riftHound',4730,'citadel-ground-3'],['voidEye',5120,'citadel-ground-3'],['eclipseWarden',5490,'citadel-ground-3'],
 ...[0,1940,4020].flatMap((base,board)=>[['riftHound',base+555,`citadel-${board}-1`],['voidEye',base+835,`citadel-${board}-2`],['riftHound',base+990,`citadel-${board}-2`],['eclipseWarden',base+1210,`citadel-${board}-3`],['voidEye',base+1460,`citadel-${board}-4`],['riftHound',base+1620,`citadel-${board}-4`],['eclipseWarden',base+1640,`citadel-${board}-branch`],['riftHound',base+1870,`citadel-${board}-return`]])
];
export const ECLIPSE_MOVEMENT={approach:200,retreat:90,style:'keep-distance'};
export const ECLIPSE_BOSS={region:8,name:'Eclipse Sovereign',level:120,hp:126000,damage:325,speed:98,helper:'riftHound',xp:42000,art:'eclipse',patterns:[['eclipseVolley','eclipseCleave'],['riftfall','eclipseVolley','novaWaves'],['novaWaves','riftfall','eclipseCleave','eclipseVolley']]};
export const ECLIPSE_ATTACKS={
 eclipseVolley:{label:'Eclipse volley · dodge',shape:'projectile',warning:1.05,duration:.35,recovery:1.05,damage:1,speed:325,count:5,color:'#a5f1ff'},
 eclipseCleave:{label:'Crescent cleave · jump',shape:'sweep',warning:1.1,duration:.4,recovery:1.2,damage:1.2,reach:310},
 riftfall:{label:'Riftfall · leave the markers',shape:'fall',warning:1.3,duration:.5,recovery:1.25,damage:1.3,spots:4,width:110},
 novaWaves:{label:'Twin nova waves · jump',shape:'wave',warning:1.2,duration:.6,recovery:1.3,damage:1.35,speed:390,double:true}
};

const citadelRanks={riftHound:0,voidEye:3,eclipseWarden:6};
// Scale from the spawn board, never from the pursuing hero or camera.
export function citadelStats(type,board){
 const base=ECLIPSE_TYPES[type];
 const level=ECLIPSE_REGION.boardLevels[board][0]+citadelRanks[type];
 const delta=level-base.level;
 return {level,hp:Math.round(base.hp*(1+.008*delta)),
   damage:Math.round(base.damage*(1+.009*delta)),
   speed:Math.round(base.speed*(1+.006*delta)),
   recovery:.86-.007*(level-100),xp:Math.round(base.xp*(1+.014*delta))};
}
