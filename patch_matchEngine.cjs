const fs = require('fs');
const file = 'src/utils/matchEngine.ts';
let content = fs.readFileSync(file, 'utf8');

const target1 = `  // 70% OVR Dominance
  const homeOvrFactor = Math.max(0.35, 1 + effectiveXiDiff * 0.032);
  const awayOvrFactor = Math.max(0.35, 1 - effectiveXiDiff * 0.032);

  const homeShotProb = 1.85 * (homePossession / 50) * hMult.attack * homeRedCardPenalty * homeEfficiency * homeLocalAttackBonus * homeOvrFactor;
  const awayShotProb = 1.55 * (awayPossession / 50) * aMult.attack * awayRedCardPenalty * awayEfficiency * awayOvrFactor;`;

const replace1 = `  // New non-linear OVR curve
  const diffBoost = Math.atan(effectiveXiDiff / 18) * 0.13;

  const homeShotProb = 10.5 * (homePossession / 50) * hMult.attack * homeRedCardPenalty * homeEfficiency * homeLocalAttackBonus;
  const awayShotProb = 9.5 * (awayPossession / 50) * aMult.attack * awayRedCardPenalty * awayEfficiency;`;

const target2 = `    // Home target accuracy: base 0.45, modified by ratings
    const homeTargetProb = Math.min(0.70, Math.max(0.25, 0.45 + effectiveXiDiff * 0.012));
    const isTarget = targetRoll < homeTargetProb;
    
    if (isTarget) {
      homeShotsOnTarget++;
      // Score prob affected by away vulnerability and starting XI OVR difference
      const homeGoalProb = Math.min(0.65, Math.max(0.12, 0.28 + effectiveXiDiff * 0.012)) * awayVulnerability;`;

const replace2 = `    // Home target accuracy: base 0.42, modified by non-linear ratings curve
    const homeTargetProb = Math.min(0.70, Math.max(0.10, 0.42 + diffBoost));
    const isTarget = targetRoll < homeTargetProb;
    
    if (isTarget) {
      homeShotsOnTarget++;
      // Score prob affected by away vulnerability and ratings curve
      const homeGoalProb = Math.min(0.60, Math.max(0.10, 0.25 + diffBoost)) * awayVulnerability;`;

const target3 = `    // Away target accuracy: base 0.45, modified by ratings
    const awayTargetProb = Math.min(0.70, Math.max(0.25, 0.45 - effectiveXiDiff * 0.012));
    const isTarget = targetRoll < awayTargetProb;
    
    if (isTarget) {
      awayShotsOnTarget++;
      // Score prob affected by home vulnerability, ratings and home defense bonus
      const awayGoalProb = Math.min(0.65, Math.max(0.12, 0.28 - effectiveXiDiff * 0.012)) * homeVulnerability / awayLocalDefenseBonus;`;

const replace3 = `    // Away target accuracy: base 0.42, modified by non-linear ratings curve
    const awayTargetProb = Math.min(0.70, Math.max(0.10, 0.42 - diffBoost));
    const isTarget = targetRoll < awayTargetProb;
    
    if (isTarget) {
      awayShotsOnTarget++;
      // Score prob affected by home vulnerability, ratings curve and home defense bonus
      const awayGoalProb = Math.min(0.60, Math.max(0.10, 0.25 - diffBoost)) * homeVulnerability / awayLocalDefenseBonus;`;

if (content.includes(target1)) {
  content = content.replace(target1, replace1);
  console.log("Chunk 1 replaced.");
} else {
  console.log("Chunk 1 not found!");
}

if (content.includes(target2)) {
  content = content.replace(target2, replace2);
  console.log("Chunk 2 replaced.");
} else {
  console.log("Chunk 2 not found!");
}

if (content.includes(target3)) {
  content = content.replace(target3, replace3);
  console.log("Chunk 3 replaced.");
} else {
  console.log("Chunk 3 not found!");
}

fs.writeFileSync(file, content, 'utf8');
