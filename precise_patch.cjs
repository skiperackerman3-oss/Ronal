const fs = require('fs');
let code = fs.readFileSync('src/utils/cupTournamentEngine.ts', 'utf8');

const target = `    if (raw) {
      const state = JSON.parse(raw);
      if (state && !state.historicalChampions) {`;

const replacement = `    if (raw) {
      const state = JSON.parse(raw);
      
      // Auto-Repair Corrupted CCC state in Clausura early rounds
      if (cupId === 'concacaf_champions_cup') {
        const isClausura = localStorage.getItem('cm_tournament_type') === 'Clausura';
        const gameRound = parseInt(getItemForCurrentSave('game_round') || '1', 10);
        const isCorrupted = state.fixtureMatches && state.fixtureMatches.some(m => m.status === 'FINISHED');
        if (isClausura && gameRound < 4 && isCorrupted) {
          throw new Error("CCC state corrupted from Apertura. Forcing rebuild.");
        }
      }
      
      if (state && !state.historicalChampions) {`;

code = code.replace(target, replacement);
fs.writeFileSync('src/utils/cupTournamentEngine.ts', code);
console.log('Patched!');
