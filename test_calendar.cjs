
const fs = require('fs');

// Simplified Date logic simulation
function getRoundDate(roundNumber, tournamentType, seasonYear, fixtureType, matchIndex) {
  let startMonth = tournamentType === 'Clausura' ? 0 : 6;
  let yearOffset = tournamentType === 'Clausura' ? 1 : 0;
  
  const baseDate = new Date(seasonYear + yearOffset, startMonth, 10);
  const roundDate = new Date(baseDate);
  roundDate.setDate(baseDate.getDate() + (roundNumber - 1) * 7);

  if (fixtureType === 'COPA_NACIONAL') roundDate.setDate(roundDate.getDate() + 3);
  else if (fixtureType === 'INTERNACIONAL') roundDate.setDate(roundDate.getDate() + 4);
  else {
    const isSunday = matchIndex % 2 === 1;
    roundDate.setDate(roundDate.getDate() + (isSunday ? 1 : 0));
  }
  return roundDate;
}

// Test Apertura (July start)
console.log("--- Apertura Test ---");
for(let i=1; i<=20; i++) {
  console.log(`Jornada ${i}: ${getRoundDate(i, 'Apertura', 2026, 'LIGA', 0).toDateString()}`);
}

// Test Clausura (January start)
console.log("\n--- Clausura Test ---");
for(let i=1; i<=20; i++) {
  console.log(`Jornada ${i}: ${getRoundDate(i, 'Clausura', 2027, 'LIGA', 0).toDateString()}`);
}
