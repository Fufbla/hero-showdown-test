export const LEVEL_CAP=120;
// Phase 4 tuning is deliberately data-driven. XP is the cost of reaching the next level.
export const PROGRESSION = Object.freeze({ cap:LEVEL_CAP, base:50, linear:28, quadratic:4, lateStart:69, lateSpan:29, lateWeight:3, defeatFraction:.02, combatGrace:5 });
export function xpForLevel(level, curve=PROGRESSION){
  const l=Math.max(1,Math.min(curve.cap,Math.floor(level)||1)),n=l-1;
  // Anchor to the original level 99 cost and stop compounding the late multiplier.
  if(l>99)return xpForLevel(99,curve)+(l-99)*2400;
  return Math.round((curve.base+curve.linear*n+curve.quadratic*n*n)*(1+curve.lateWeight*(Math.max(0,l-curve.lateStart)/curve.lateSpan)**2));
}
export const maximumHP=level=>100+15*(level-1);
