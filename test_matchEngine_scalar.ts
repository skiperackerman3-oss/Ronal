import { MatchState, MatchEvent, Player } from './src/types';

function simulateMatchMinute(state: any, hBase: number, aBase: number): any {
  if (state.minute >= 90) return state;
  const nextMinute = state.minute + 1;
  const events: any[] = [];
  const hMult = { attack: 1.0, defense: 1.0, fouls: 1.0 };
  const aMult = { attack: 1.0, defense: 1.0, fouls: 1.0 };
  const homeRedCardPenalty = 1;
  const awayRedCardPenalty = 1;
  const homeEfficiency = state.homeEfficiency ?? 1.0;
  const awayEfficiency = state.awayEfficiency ?? 1.0;
  const homeXIOvr = state.homeOvr;
  const awayXIOvr = state.awayOvr;
  const homeLocalAdvantage = 2.8;
  const effectiveXiDiff = (homeXIOvr + homeLocalAdvantage) - awayXIOvr;
  const homePossessionPower = (homeXIOvr + homeLocalAdvantage) * 1.0;
  const awayPossessionPower = awayXIOvr * 1.0;
  const ovrPosWeight = 0.78;
  const posDiff = (homePossessionPower - awayPossessionPower) * ovrPosWeight;
  const rawPos = 50 + posDiff + (Math.sin(nextMinute * 0.3) * 2.5);
  const homePossession = Math.min(84, Math.max(16, Math.round(rawPos)));
  const awayPossession = 100 - homePossession;
  
  let homeScore = state.homeScore;
  let awayScore = state.awayScore;
  let homeShots = state.homeShots;
  let awayShots = state.awayShots;
  
  const eventRoll = Math.random() * 100;
  const homeLocalAttackBonus = 1.10;
  const awayLocalDefenseBonus = 1.08;
  const homeVulnerability = 1;
  const awayVulnerability = 1;
  const homeOvrFactor = Math.max(0.35, 1 + effectiveXiDiff * 0.032);
  const awayOvrFactor = Math.max(0.35, 1 - effectiveXiDiff * 0.032);
  
  // HERE IS THE DYNAMIC BASE
  // What if we divide by the overFactor to flatten the curve?
  // e.g., Base / homeOvrFactor?
  const homeShotProb = hBase * (homePossession / 50) * homeEfficiency * homeLocalAttackBonus * homeOvrFactor;
  const awayShotProb = aBase * (awayPossession / 50) * awayEfficiency * awayOvrFactor;

  if (eventRoll < homeShotProb) {
    homeShots++;
    const targetRoll = Math.random();
    const homeTargetProb = Math.min(0.70, Math.max(0.25, 0.45 + effectiveXiDiff * 0.012));
    if (targetRoll < homeTargetProb) {
      const homeGoalProb = Math.min(0.65, Math.max(0.12, 0.28 + effectiveXiDiff * 0.012)) * awayVulnerability;
      if (Math.random() < homeGoalProb) homeScore++;
    }
  } else if (eventRoll < homeShotProb + awayShotProb) {
    awayShots++;
    const targetRoll = Math.random();
    const awayTargetProb = Math.min(0.70, Math.max(0.25, 0.45 - effectiveXiDiff * 0.012));
    if (targetRoll < awayTargetProb) {
      const awayGoalProb = Math.min(0.65, Math.max(0.12, 0.28 - effectiveXiDiff * 0.012)) / awayLocalDefenseBonus;
      if (Math.random() < awayGoalProb) awayScore++;
    }
  }
  
  return {
    ...state, minute: nextMinute, homeScore, awayScore, homeShots, awayShots
  };
}

function runSim(homeOvr: number, awayOvr: number, hBase: number, aBase: number) {
  let gh = 0, ga = 0, sh=0, sa=0;
  const iters = 10000;
  for (let i = 0; i < iters; i++) {
    let state: any = { minute: 0, homeScore: 0, awayScore: 0, homeShots: 0, awayShots: 0, homeOvr, awayOvr };
    
    let hEff = 1.0;
    let aEff = 1.0;
    const ratingGap = homeOvr - awayOvr;
    if (Math.random() < 0.10) {
      if (ratingGap > 5) { aEff *= 1.35; hEff *= 0.75; }
      else if (ratingGap < -5) { hEff *= 1.35; aEff *= 0.75; }
    }
    state.homeEfficiency = hEff;
    state.awayEfficiency = aEff;

    for (let m = 0; m < 90; m++) state = simulateMatchMinute(state, hBase, aBase);
    gh += state.homeScore;
    ga += state.awayScore;
    sh += state.homeShots;
    sa += state.awayShots;
  }
  return {
    h: homeOvr, a: awayOvr,
    sh: (sh/iters).toFixed(2), sa: (sa/iters).toFixed(2),
    gh: (gh/iters).toFixed(2), ga: (ga/iters).toFixed(2),
    totalG: ((gh+ga)/iters).toFixed(2)
  };
}

console.log("=== SCALAR MULTIPLIERS (11.0 / 9.2) ===");
const H = 11.0; const A = 9.2;
console.log(runSim(50, 50, H, A));
console.log(runSim(60, 50, H, A));
console.log(runSim(70, 60, H, A));
console.log(runSim(70, 50, H, A));
console.log(runSim(80, 60, H, A));

console.log("=== DAMPENED BASES ===");
// What if the base is 11.0 but divided by the OVR factor itself to flatten shots?
// In the prompt: "Modifica solamente los multiplicadores base de generación de tiro que actualmente son: homeShotProb -> 1.85, awayShotProb -> 1.55"
