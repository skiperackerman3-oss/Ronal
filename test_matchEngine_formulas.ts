import { MatchState, MatchEvent, Player } from './src/types';

function runSim2(hBase: number, aBase: number) {
  let results = [];
  for (const diff of [0, 10, 20]) {
    const effectiveXiDiff = diff + 2.8;
    const homeOvrFactor = Math.max(0.35, 1 + effectiveXiDiff * 0.032);
    const awayOvrFactor = Math.max(0.35, 1 - effectiveXiDiff * 0.032);
    
    // Poss calculation
    const homePossessionPower = (50 + diff + 2.8) * 1.0;
    const awayPossessionPower = 50 * 1.0;
    const posDiff = (homePossessionPower - awayPossessionPower) * 0.78;
    const rawPos = 50 + posDiff;
    const homePossession = Math.min(84, Math.max(16, Math.round(rawPos)));
    const awayPossession = 100 - homePossession;

    const homeShotProb = hBase * (homePossession / 50) * 1.10 * homeOvrFactor;
    const awayShotProb = aBase * (awayPossession / 50) * awayOvrFactor;

    const homeTargetProb = Math.min(0.70, Math.max(0.25, 0.45 + effectiveXiDiff * 0.012));
    const homeGoalProb = Math.min(0.65, Math.max(0.12, 0.28 + effectiveXiDiff * 0.012));

    const awayTargetProb = Math.min(0.70, Math.max(0.25, 0.45 - effectiveXiDiff * 0.012));
    const awayGoalProb = Math.min(0.65, Math.max(0.12, 0.28 - effectiveXiDiff * 0.012)) / 1.08;

    const hShots = 90 * (homeShotProb/100);
    const aShots = 90 * (awayShotProb/100);
    
    const hGoals = hShots * homeTargetProb * homeGoalProb;
    const aGoals = aShots * awayTargetProb * awayGoalProb;

    results.push({
      diff, hShots: hShots.toFixed(1), aShots: aShots.toFixed(1),
      hGoals: hGoals.toFixed(2), aGoals: aGoals.toFixed(2),
      totGoals: (hGoals + aGoals).toFixed(2)
    });
  }
  return results;
}

console.log("Original 1.85 / 1.55:");
console.log(runSim2(1.85, 1.55));
console.log("\nMultiplied by 5.5:");
console.log(runSim2(10.17, 8.52));
console.log("\nWhat if I use Math.sqrt for base?");

