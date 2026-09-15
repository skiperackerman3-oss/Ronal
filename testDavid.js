// Mock state
const state = {
  homeEfficiency: -1.0,
  awayEfficiency: -1.0,
  homeLineup: Array(11).fill({ player: { rating: 69 } }),
  awayLineup: Array(11).fill({ player: { rating: 75 } }),
};

let rawHomeEff = state.homeEfficiency ?? 1.0;
let rawAwayEff = state.awayEfficiency ?? 1.0;
const isDavidMatch = rawHomeEff < 0 && rawAwayEff < 0;
let homeEfficiency = Math.abs(rawHomeEff);
let awayEfficiency = Math.abs(rawAwayEff);

const homeXIOvr = Math.round(state.homeLineup.reduce((acc, p) => acc + p.player.rating, 0) / Math.max(1, state.homeLineup.length));
const awayXIOvr = Math.round(state.awayLineup.reduce((acc, p) => acc + p.player.rating, 0) / Math.max(1, state.awayLineup.length));

console.log("\nCaso 2 (gap 6): 69 vs 75");
console.log("homeXIOvr:", homeXIOvr);
console.log("awayXIOvr:", awayXIOvr);

if (isDavidMatch) {
  const ratingGap = homeXIOvr - awayXIOvr;
  if (ratingGap > 5) {
    console.log("Away is underdog (David)");
    awayEfficiency *= 1.35;
    homeEfficiency *= 0.75;
  } else if (ratingGap < -5) {
    console.log("Home is underdog (David)");
    homeEfficiency *= 1.35;
    awayEfficiency *= 0.75;
  }
}
console.log("Home Eff Multiplier:", homeEfficiency);
console.log("Away Eff Multiplier:", awayEfficiency);
