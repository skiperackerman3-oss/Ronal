function simulateMatchMinute(state: any): any {
  if (state.minute >= 90) return state;
  const nextMinute = state.minute + 1;
  const events: any[] = [];
  const hMult = { attack: 1.0, defense: 1.0, fouls: 1.0 };
  const aMult = { attack: 1.0, defense: 1.0, fouls: 1.0 };
  const homeRedCardPenalty = 1 - (state.homeRedCards * 0.22);
  const awayRedCardPenalty = 1 - (state.awayRedCards * 0.22);
  const homeEfficiency = state.homeEfficiency ?? 1.0;
  const awayEfficiency = state.awayEfficiency ?? 1.0;
  const homeXIOvr = state.homeOvr;
  const awayXIOvr = state.awayOvr;
  const homeLocalAdvantage = 2.8;
  const effectiveXiDiff = (homeXIOvr + homeLocalAdvantage) - awayXIOvr;
  const homePossessionPower = (homeXIOvr + homeLocalAdvantage) * hMult.attack * homeRedCardPenalty;
  const awayPossessionPower = awayXIOvr * aMult.attack * awayRedCardPenalty;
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
  const homeVulnerability = 1 + (state.homeRedCards * 0.22);
  const awayVulnerability = 1 + (state.awayRedCards * 0.22);
  
  const diffBoost = Math.atan(effectiveXiDiff / 18) * 0.13;
  
  const homeShotProb = 10.5 * (homePossession / 50) * hMult.attack * homeRedCardPenalty * homeEfficiency * homeLocalAttackBonus;
  const awayShotProb = 9.5 * (awayPossession / 50) * aMult.attack * awayRedCardPenalty * awayEfficiency;

  if (eventRoll < homeShotProb) {
    homeShots++;
    const targetRoll = Math.random();
    const homeTargetProb = Math.min(0.70, Math.max(0.10, 0.42 + diffBoost));
    if (targetRoll < homeTargetProb) {
      const homeGoalProb = Math.min(0.60, Math.max(0.10, 0.25 + diffBoost)) * awayVulnerability;
      if (Math.random() < homeGoalProb) homeScore++;
    }
  } else if (eventRoll < homeShotProb + awayShotProb) {
    awayShots++;
    const targetRoll = Math.random();
    const awayTargetProb = Math.min(0.70, Math.max(0.10, 0.42 - diffBoost));
    if (targetRoll < awayTargetProb) {
      const awayGoalProb = Math.min(0.60, Math.max(0.10, 0.25 - diffBoost)) * homeVulnerability / awayLocalDefenseBonus;
      if (Math.random() < awayGoalProb) awayScore++;
    }
  }
  
  return { ...state, minute: nextMinute, homeScore, awayScore, homeShots, awayShots };
}

function runEngineSim(homeOvr: number, awayOvr: number, iters: number, homeRedCards: number = 0, awayRedCards: number = 0) {
  let hw = 0, d = 0, aw = 0;
  let gh = 0, ga = 0, sh = 0, sa = 0;
  let s00=0, s10=0, s11=0, s20=0, s21=0, s30=0, s31=0, s4plus=0, s6plus=0, s7plus=0;

  for (let i = 0; i < iters; i++) {
    let state: any = { minute: 0, homeScore: 0, awayScore: 0, homeShots: 0, awayShots: 0, homeOvr, awayOvr, homeRedCards, awayRedCards };
    
    const ratingGap = homeOvr - awayOvr;
    let hEff = 0.92 + Math.random() * 0.16;
    let aEff = 0.92 + Math.random() * 0.16;
    if (Math.random() < 0.10) {
      if (ratingGap > 5) { aEff *= 1.35; hEff *= 0.75; }
      else if (ratingGap < -5) { hEff *= 1.35; aEff *= 0.75; }
    }
    state.homeEfficiency = hEff;
    state.awayEfficiency = aEff;

    for (let m = 0; m < 90; m++) state = simulateMatchMinute(state);

    const h = state.homeScore; const a = state.awayScore;
    gh += h; ga += a; sh += state.homeShots; sa += state.awayShots;

    if (h > a) hw++; else if (h < a) aw++; else d++;

    if (h===0 && a===0) s00++; else if (h===1 && a===0) s10++; else if (h===1 && a===1) s11++; else if (h===2 && a===0) s20++; else if (h===2 && a===1) s21++; else if (h===3 && a===0) s30++; else if (h===3 && a===1) s31++;
    if (h + a >= 4) s4plus++;
    if (h + a >= 6) s6plus++;
    if (h + a >= 7) s7plus++;
  }

  const p = (n: number) => (n / iters * 100).toFixed(2) + '%';
  return {
    homeOvr, awayOvr, homeRedCards, awayRedCards, 
    hw: p(hw), d: p(d), aw: p(aw),
    sh: (sh/iters).toFixed(2), sa: (sa/iters).toFixed(2), totalS: ((sh+sa)/iters).toFixed(2),
    gh: (gh/iters).toFixed(3), ga: (ga/iters).toFixed(3), totalG: ((gh+ga)/iters).toFixed(3),
    s00: p(s00), s10: p(s10), s11: p(s11), s20: p(s20), s21: p(s21), s30: p(s30), s31: p(s31), s4plus: p(s4plus), s6plus: p(s6plus), s7plus: p(s7plus)
  };
}

console.log("=== MAIN SCENARIOS ===");
console.log("50 vs 50:", runEngineSim(50, 50, 100000));
console.log("60 vs 50:", runEngineSim(60, 50, 100000));
console.log("70 vs 60:", runEngineSim(70, 60, 100000));
console.log("70 vs 50:", runEngineSim(70, 50, 100000));
console.log("80 vs 60:", runEngineSim(80, 60, 100000));
console.log("90 vs 40:", runEngineSim(90, 40, 100000));
console.log("95 vs 40:", runEngineSim(95, 40, 100000));

console.log("=== MONOTONY TEST ===");
console.log("70 vs 70:", runEngineSim(70, 70, 20000));
console.log("70 vs 65:", runEngineSim(70, 65, 20000));
console.log("70 vs 60:", runEngineSim(70, 60, 20000));
console.log("70 vs 55:", runEngineSim(70, 55, 20000));
console.log("70 vs 50:", runEngineSim(70, 50, 20000));
console.log("70 vs 45:", runEngineSim(70, 45, 20000));
console.log("70 vs 40:", runEngineSim(70, 40, 20000));

console.log("=== INVERSION TEST ===");
console.log("70 local vs 60 away:", runEngineSim(70, 60, 20000));
console.log("60 local vs 70 away:", runEngineSim(60, 70, 20000));

console.log("=== RED CARD TEST ===");
console.log("70 vs 60 no red:", runEngineSim(70, 60, 20000));
console.log("70 vs 60 red to 70:", runEngineSim(70, 60, 20000, 1, 0));
console.log("70 vs 60 red to 60:", runEngineSim(70, 60, 20000, 0, 1));

