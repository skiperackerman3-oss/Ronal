import { MatchState, MatchEvent, Player } from './src/types';
import { simulateMatchMinute } from './src/utils/matchEngine.ts';

function createDummyPlayer(id: string, rating: number): Player {
  return { id, name: 'Dummy', position: 'MED', rating, age: 25, nationality: 'mx', marketValue: 1000, wage: 1000, clubId: 'c1' };
}

function runEngineSim(homeOvr: number, awayOvr: number, iters: number) {
  let hw = 0, d = 0, aw = 0;
  let gh = 0, ga = 0, sh = 0, sa = 0;
  let s00=0, s10=0, s11=0, s20=0, s21=0, s30=0, s31=0, s4plus=0;

  for (let i = 0; i < iters; i++) {
    const homeLineup = Array(11).fill(0).map((_, i) => ({ player: createDummyPlayer(`h${i}`, homeOvr), stamina: 100, ratingMatch: 6, goals: 0, assists: 0, yellowCard: false, redCard: false, injured: false, isSubbedOut: false, isSubbedIn: false }));
    const awayLineup = Array(11).fill(0).map((_, i) => ({ player: createDummyPlayer(`a${i}`, awayOvr), stamina: 100, ratingMatch: 6, goals: 0, assists: 0, yellowCard: false, redCard: false, injured: false, isSubbedOut: false, isSubbedIn: false }));

    let state: any = { status: 'PLAYING', minute: 0, homeScore: 0, awayScore: 0, homeShots: 0, awayShots: 0, homeShotsOnTarget: 0, awayShotsOnTarget: 0, homePossession: 50, awayPossession: 50, homeFouls: 0, awayFouls: 0, homeYellowCards: 0, awayYellowCards: 0, homeRedCards: 0, awayRedCards: 0, homeLineup, awayLineup, events: [], homeMentality: 'balanced', awayMentality: 'balanced', match: { homeTeam: { name: 'Home' }, awayTeam: { name: 'Away' } } };
    
    const ratingGap = homeOvr - awayOvr;
    let hEff = 0.92 + Math.random() * 0.16;
    let aEff = 0.92 + Math.random() * 0.16;
    if (Math.random() < 0.10) {
      if (ratingGap > 5) { aEff *= 1.35; hEff *= 0.75; }
      else if (ratingGap < -5) { hEff *= 1.35; aEff *= 0.75; }
    }
    state.homeEfficiency = hEff;
    state.awayEfficiency = aEff;

    for (let m = 0; m < 90; m++) state = simulateMatchMinute(state as any);

    const h = state.homeScore; const a = state.awayScore;
    gh += h; ga += a; sh += state.homeShots; sa += state.awayShots;

    if (h > a) hw++; else if (h < a) aw++; else d++;

    if (h===0 && a===0) s00++; else if (h===1 && a===0) s10++; else if (h===1 && a===1) s11++; else if (h===2 && a===0) s20++; else if (h===2 && a===1) s21++; else if (h===3 && a===0) s30++; else if (h===3 && a===1) s31++;
    if (h + a >= 4) s4plus++;
  }

  const p = (n: number) => (n / iters * 100).toFixed(2) + '%';
  return {
    homeOvr, awayOvr, hw: p(hw), d: p(d), aw: p(aw),
    sh: (sh/iters).toFixed(2), sa: (sa/iters).toFixed(2), totalS: ((sh+sa)/iters).toFixed(2),
    gh: (gh/iters).toFixed(3), ga: (ga/iters).toFixed(3), totalG: ((gh+ga)/iters).toFixed(3),
    s00: p(s00), s10: p(s10), s11: p(s11), s20: p(s20), s21: p(s21), s30: p(s30), s4plus: p(s4plus)
  };
}

console.log("50 vs 50:", runEngineSim(50, 50, 100000));
console.log("60 vs 50:", runEngineSim(60, 50, 100000));
console.log("70 vs 60:", runEngineSim(70, 60, 100000));
console.log("70 vs 50:", runEngineSim(70, 50, 100000));
console.log("80 vs 60:", runEngineSim(80, 60, 100000));
