const fs = require('fs');

let cupCode = fs.readFileSync('src/utils/cupTournamentEngine.ts', 'utf8');

const getCupTarget = `export function getCupTournamentData(cupId: string, gameSeed: number = 0): DynamicCupTournamentState {
  if (stateMemoryCache[cupId]) {
    return stateMemoryCache[cupId];
  }
  const serialized = getItemForCurrentSave(\`cup_state_\${cupId}\`);
  if (serialized) {
    try {
      const parsed = JSON.parse(serialized);
      stateMemoryCache[cupId] = parsed;
      return parsed;
    } catch {}
  }
  const newState = buildInitialCupTournamentState(cupId, gameSeed);
  stateMemoryCache[cupId] = newState;
  const stateCopy = { ...newState };
  delete (stateCopy as any).historicalChampions;
  setItemForCurrentSave(\`cup_state_\${cupId}\`, JSON.stringify(stateCopy));
  return newState;
}`;

const getCupReplacement = `export function getCupTournamentData(cupId: string, gameSeed: number = 0): DynamicCupTournamentState {
  let state: DynamicCupTournamentState | null = null;
  if (stateMemoryCache[cupId]) {
    state = stateMemoryCache[cupId];
  } else {
    const serialized = getItemForCurrentSave(\`cup_state_\${cupId}\`);
    if (serialized) {
      try {
        state = JSON.parse(serialized);
      } catch {}
    }
  }

  // Auto-Repair Corrupted CCC state in Clausura early rounds
  if (state && cupId === 'concacaf_champions_cup') {
    const isClausura = localStorage.getItem('cm_tournament_type') === 'Clausura';
    const gameRound = parseInt(getItemForCurrentSave('game_round') || '1', 10);
    // If we are in Clausura before round 4, and CCC has played matches, it's corrupted from Apertura
    const isCorrupted = state.fixtureMatches.some(m => m.status === 'FINISHED');
    if (isClausura && gameRound < 4 && isCorrupted) {
       state = null; // force rebuild
    }
  }

  if (!state) {
    state = buildInitialCupTournamentState(cupId, gameSeed);
    stateMemoryCache[cupId] = state;
    const stateCopy = { ...state };
    delete (stateCopy as any).historicalChampions;
    setItemForCurrentSave(\`cup_state_\${cupId}\`, JSON.stringify(stateCopy));
  } else {
    stateMemoryCache[cupId] = state;
  }
  return state;
}`;

if (cupCode.includes(getCupTarget)) {
    cupCode = cupCode.replace(getCupTarget, getCupReplacement);
    console.log("getCupTournamentData patched.");
} else {
    console.log("getCupTournamentData NOT FOUND.");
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
} else {
    console.log("simulateCupMatchesForRound NOT FOUND.");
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
} else {
    console.log("scheduleGenerator NOT FOUND.");
}
fs.writeFileSync('src/utils/scheduleGenerator.ts', schedCode);
