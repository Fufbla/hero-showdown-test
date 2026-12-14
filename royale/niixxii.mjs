// Transient possession. The monster stays in the world roster so its identity,
// damage ledger, respawn slot and wave membership never change.
export const NIIXXII = Object.freeze({
  name: "Niixxii", icon: "◈", cooldown: 30, after: true, requiredLevel: 99,
  summary: "Enter the body of any non-boss monster and take complete control. Attack your enemies from within their own ranks while remaining immune to enemy attacks. Upgrade Niixxii to extend possession duration."
});
export function possessionStats(rank) {
  const level = Math.max(1, Math.min(25, Math.floor(rank) || 1));
  return { level, duration: level + 4, cooldown: NIIXXII.cooldown };
}
export function possessionTime(game) {
  const s = game.powers.active.niixxii;
  return s ? Math.max(0, s.duration - s.age) : 0;
}
export function findHost(game, boardIndex) {
  const h = game.hero;
  let best = null, distance = Infinity;
  for (const e of game.enemies) {
    if (e.boss || e.legendary || e === game.arenaScene?.boss || e === game.bossEncounter?.boss ||
        /^boss[-_]/i.test(e.type) || !(e.hp > 0) || e.state === "dead" || e.possessed ||
        (!game.arenaScene && boardIndex(h.x) !== boardIndex(e.x))) continue;
    const dx = Math.abs(e.x - h.x), dy = Math.abs(e.y - e.h/2 - (h.y - h.h/2));
    const separation = Math.hypot(Math.max(0,dx-(e.w+h.w)/2), Math.max(0,dy-(e.h+h.h)/2));
    const d = Math.hypot(dx,dy);
    if (separation <= 125 && d < distance) { best = e; distance = d; }
  }
  return best;
}
export function possess(game, boardIndex) {
  const p = game.powers, h = game.hero, id = "niixxii";
  if (game.paused || h.dead) return false;
  if (p.active[id]) { p.end(id); return true; }
  if (h.level < NIIXXII.requiredLevel || !p.data.equipped.includes(id) || !p.ready(id) ||
      h.stun > 0 || game.treeVisit) return false;
  const e = findHost(game, boardIndex);
  if (!e) {
    game.emit("possession-missed", {message: "Move closer to a regular monster. Bosses resist Niixxii."});
    return false;
  }
  // Claim synchronously before the next local player samples the same world.
  const s = p.active[id] = {
    ...possessionStats(p.data.levels[id]), age: 0, targets: [], hostId: e.id,
    origin: {x:h.x, y:h.y, w:h.w, h:h.h}, hp:e.hp, protection:e.protection
  };
  detachControlEffects(game,e);
  Object.assign(e, {possessed:true, protection:120, flash:0, stagger:0, state:"idle",
    age:0, hit:false, lifted:false, rooted:false, pouncing:false, mergeLifted:false, mergeRooted:false});
  Object.assign(h, {w:e.w, h:e.h, x:e.x, y:e.y, prevX:e.x, prevY:e.y,
    grounded: !p.flying && Math.abs(e.y-e.surface.y)<0.1, vy:0, jumps:0, coyote:0.1, dropThrough:null});
  game.spiritExit = null;
  game.emit("power", {id, hostId:s.hostId});
  return true;
}
export function detachControlEffects(g,e) {
  // A previous trap or whirlwind must never resume on a released body.
  for(const effect of [g.powers.active.roots,g.powers.active.whirlwind,...g.mergeEffects]){
    if(effect?.targets?.includes(e.id)) effect.targets=effect.targets.filter(id=>id!==e.id);
  }
  if(g.powers.active.superKick?.target===e.id) g.powers.active.superKick.target=null;
}
export function saveExitPoint(g,boardIndex){
  const s=g.powers.active.niixxii;
  if(!s) return null;
  const e=g.enemies.find(m=>m.id===s.hostId && m.possessed);
  const spot=landing(g,s.origin,g.hero,e,boardIndex) || s.origin;
  return {x:spot.x,y:spot.y,face:g.hero.face,hp:g.hero.hp,vx:0,vy:0,jumps:0};
}
export function syncHost(g) {
  const s = g.powers.active.niixxii;
  if (!s) return;
  const h = g.hero, e = g.enemies.find(m=>m.id===s.hostId && m.possessed);
  if (!e) { g.powers.end("niixxii"); return; }
  Object.assign(e, {prevX:h.prevX, prevY:h.prevY, x:h.x, y:h.y, face:h.face, hp:s.hp});
}
const clamp = (n,a,b)=>Math.max(a,Math.min(b,n));
function clear(g,x,y,w,h) {
  return x-w/2 >= (g.arenaScene ? 240 : 0) && x+w/2 <= (g.arenaScene ? 1820 : 6160) &&
    !g.surfaces.some(r=>!r.oneWay && x+w/2>r.x && x-w/2<r.x+r.w && y>r.y+0.01 && y-h<r.y+r.h);
}
// Search the walkable surfaces in both directions, including raised platforms.
// Prefer a free spot on the destination board to a closer spot across its edge.
function landing(g, shape, anchor, avoid, boardIndex) {
  const {w,h} = shape, bounds = g.arenaScene ? [240,1820] : [0,6160];
  const target = boardIndex(g.hero.x);
  let best, score = Infinity;
  for (const r of g.surfaces) {
    const lo = Math.max(r.x,bounds[0])+w/2+1, hi = Math.min(r.x+r.w,bounds[1])-w/2-1;
    if (hi<lo || r.y>890 || r.y< -480) continue;
    const gap = avoid ? (avoid.w+w)/2 + 14 : 0;
    for (const sign of [-g.hero.face,g.hero.face]) {
      for (let offset=gap;offset<=gap+280;offset+=12) {
        const x = clamp(anchor.x+sign*offset,lo,hi), y=r.y;
        if (!clear(g,x,y,w,h) || (avoid && Math.abs(x-avoid.x)<gap-1 && Math.abs(y-avoid.y)<Math.max(h,avoid.h))) continue;
        const overlap = avoid && g.enemies.some(m=>!m.possessed && m.hp>0 && Math.abs(x-m.x)<(w+m.w)/2+4 && y>m.y-m.h && y-h<m.y);
        const d = Math.hypot(x-anchor.x,y-anchor.y) + (overlap ? 160 : 0) +
          (!g.arenaScene && boardIndex(x)!==target ? 10000 : 0);
        if (d<score) { score=d; best={x,y,surface:r}; }
        if (!overlap && (g.arenaScene || boardIndex(x)===target)) break;
      }
    }
  }
  return best;
}
export function releaseHost(g,s,boardIndex) {
  const h = g.hero, e = g.enemies.find(m=>m.id===s.hostId && m.possessed);
  const at = e && landing(g,e,h,null,boardIndex);
  if (e) {
    const surface = at?.surface || e.spawnSurface, x = at?.x ?? e.spawnX;
    const y = surface.y - (e.flying && clear(g,x,surface.y-50,e.w,e.h) ? 50 : 0);
    Object.assign(e,{surface, x, prevX:x, y, prevY:y, hp:s.hp, protection:Math.max(0,s.protection-s.age),
      state:"patrol", age:0, face:h.face, airborne:false, pouncing:false, vy:0, airVx:0,
      stagger:0, hit:false, flash:0, lifted:false, rooted:false, mergeLifted:false, mergeRooted:false,
      patrolOrigin:x});
    delete e.possessed;
    delete e.liftOrigin;
  }
  const place = landing(g,s.origin,at || h,e,boardIndex) || landing(g,s.origin,h,null,boardIndex) || s.origin;
  g.spiritExit = {x:e?.x ?? h.x, y:(e?.y ?? h.y)-h.h/2, time:g.time};
  Object.assign(h, {w:s.origin.w, h:s.origin.h, x:place.x, prevX:place.x, y:place.y, prevY:place.y,
    grounded:true, jumps:0, jumpBuffer:0, coyote:0.1, dropThrough:null, vx:0, vy:0,
    invulnerable:Math.max(h.invulnerable,2)});
  g.emit("possession-ended");
}
