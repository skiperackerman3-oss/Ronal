const fs = require('fs');

let cupCode = fs.readFileSync('src/utils/cupTournamentEngine.ts', 'utf8');

const storageTarget = `  try {
    let raw = getItemForCurrentSave(\`cup_state_\${cupId}\`);
    if (!raw) {
      raw = getItemForCurrentSave(\`\${STORAGE_KEY_PREFIX}\${gameSeed}_\${cupId}\`) ||
            getItemForCurrentSave(\`\${STORAGE_KEY_PREFIX}\${cupId}\`);
    }
    if (raw) {
      const state = JSON.parse(raw);`;

const storageReplacement = `  try {
    let raw = getItemForCurrentSave(\`cup_state_\${cupId}\`);
    if (!raw) {
      raw = getItemForCurrentSave(\`\${STORAGE_KEY_PREFIX}\${gameSeed}_\${cupId}\`) ||
            getItemForCurrentSave(\`\${STORAGE_KEY_PREFIX}\${cupId}\`);
    }
    if (raw) {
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
      `;

if (cupCode.includes(storageTarget)) {
    cupCode = cupCode.replace(storageTarget, storageReplacement);
    console.log("getSingleCupStateFromStorage patched.");
}

const simTarget = `      // 2. Check active bracket matches for this round aligned with calendar
      let bracketRoundIdx = -1;
      let isCorrectRoundToSimulate = false;

      if (state.isNational) {`;

const simReplacement = `      // 2. Check active bracket matches for this round aligned with calendar
      let bracketRoundIdx = -1;
      let isCorrectRoundToSimulate = false;

      if (state.id === 'concacaf_champions_cup') {
        if (roundNumber === 3 || roundNumber === 5) { bracketRoundIdx = 0; isCorrectRoundToSimulate = true; } // Primera Ronda
        else if (roundNumber === 7 || roundNumber === 9) { bracketRoundIdx = 1; isCorrectRoundToSimulate = true; } // Octavos
        else if (roundNumber === 12 || roundNumber === 13) { bracketRoundIdx = 2; isCorrectRoundToSimulate = true; } // Cuartos
        else if (roundNumber === 15 || roundNumber === 16) { bracketRoundIdx = 3; isCorrectRoundToSimulate = true; } // Semis
        else if (roundNumber === 17) { bracketRoundIdx = 4; isCorrectRoundToSimulate = true; } // Final
      } else if (state.isNational) {`;

if (cupCode.includes(simTarget)) {
    cupCode = cupCode.replace(simTarget, simReplacement);
    console.log("simulateCupMatchesForRound patched.");
}

fs.writeFileSync('src/utils/cupTournamentEngine.ts', cupCode);

let schedCode = fs.readFileSync('src/utils/scheduleGenerator.ts', 'utf8');

const schedTarget = `        if (interCupState.id === 'concacaf_champions_cup') {
          // Primera Ronda
          if (roundNumber === 3) { interBracketRoundIdx = 0; isVuelta = false; legLabel = 'Primera Ronda (Ida)'; knockoutPhaseDate = 'Jue 27 Ago 2026'; }
          else if (roundNumber === 5) { interBracketRoundIdx = 0; isVuelta = true; legLabel = 'Primera Ronda (Vuelta)'; knockoutPhaseDate = 'Jue 10 Sep 2026'; }
          // Octavos
          else if (roundNumber === 7) { interBracketRoundIdx = 1; isVuelta = false; legLabel = 'Octavos de Final (Ida)'; knockoutPhaseDate = 'Jue 24 Sep 2026'; }
          else if (roundNumber === 9) { interBracketRoundIdx = 1; isVuelta = true; legLabel = 'Octavos de Final (Vuelta)'; knockoutPhaseDate = 'Jue 08 Oct 2026'; }
          // Cuartos
          else if (roundNumber === 12) { interBracketRoundIdx = 2; isVuelta = false; legLabel = 'Cuartos (Ida)'; knockoutPhaseDate = 'Jue 29 Oct 2026'; }
          else if (roundNumber === 13) { interBracketRoundIdx = 2; isVuelta = true; legLabel = 'Cuartos (Vuelta)'; knockoutPhaseDate = 'Jue 05 Nov 2026'; }
          // Semis
          else if (roundNumber === 15) { interBracketRoundIdx = 3; isVuelta = false; legLabel = 'Semifinal (Ida)'; knockoutPhaseDate = 'Jue 12 Nov 2026'; }
          else if (roundNumber === 16) { interBracketRoundIdx = 3; isVuelta = true; legLabel = 'Semifinal (Vuelta)'; knockoutPhaseDate = 'Jue 19 Nov 2026'; }
          // Final
          else if (roundNumber === 17) { interBracketRoundIdx = 4; isVuelta = false; legLabel = 'Gran Final'; knockoutPhaseDate = 'Jue 26 Nov 2026'; }
        }`;

const schedReplacement = `        if (interCupState.id === 'concacaf_champions_cup') {
          const year = seasonYear; 
          // Primera Ronda
          if (roundNumber === 3) { interBracketRoundIdx = 0; isVuelta = false; legLabel = 'Primera Ronda (Ida)'; knockoutPhaseDate = \`Jue 04 Feb \${year}\`; }
          else if (roundNumber === 5) { interBracketRoundIdx = 0; isVuelta = true; legLabel = 'Primera Ronda (Vuelta)'; knockoutPhaseDate = \`Jue 18 Feb \${year}\`; }
          // Octavos
          else if (roundNumber === 7) { interBracketRoundIdx = 1; isVuelta = false; legLabel = 'Octavos de Final (Ida)'; knockoutPhaseDate = \`Jue 04 Mar \${year}\`; }
          else if (roundNumber === 9) { interBracketRoundIdx = 1; isVuelta = true; legLabel = 'Octavos de Final (Vuelta)'; knockoutPhaseDate = \`Jue 18 Mar \${year}\`; }
          // Cuartos
          else if (roundNumber === 12) { interBracketRoundIdx = 2; isVuelta = false; legLabel = 'Cuartos (Ida)'; knockoutPhaseDate = \`Jue 08 Abr \${year}\`; }
          else if (roundNumber === 13) { interBracketRoundIdx = 2; isVuelta = true; legLabel = 'Cuartos (Vuelta)'; knockoutPhaseDate = \`Jue 15 Abr \${year}\`; }
          // Semis
          else if (roundNumber === 15) { interBracketRoundIdx = 3; isVuelta = false; legLabel = 'Semifinal (Ida)'; knockoutPhaseDate = \`Jue 29 Abr \${year}\`; }
          else if (roundNumber === 16) { interBracketRoundIdx = 3; isVuelta = true; legLabel = 'Semifinal (Vuelta)'; knockoutPhaseDate = \`Jue 06 May \${year}\`; }
          // Final
          else if (roundNumber === 17) { interBracketRoundIdx = 4; isVuelta = false; legLabel = 'Gran Final'; knockoutPhaseDate = \`Dom 23 May \${year}\`; }
        }`;

if (schedCode.includes(schedTarget)) {
    schedCode = schedCode.replace(schedTarget, schedReplacement);
    console.log("scheduleGenerator patched.");
}
fs.writeFileSync('src/utils/scheduleGenerator.ts', schedCode);
