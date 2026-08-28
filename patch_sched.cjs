const fs = require('fs');
let code = fs.readFileSync('src/utils/scheduleGenerator.ts', 'utf8');

const regexSched = /let interBracketRoundIdx = -1;[\s\S]+?const matchingBracketMatches: any\[\] = \[\];/;

const newSched = `let interBracketRoundIdx = -1;
        let isVuelta = false;
        let legLabel = '';
        let knockoutPhaseDate = '';

        if (interCupState.id === 'concacaf_champions_cup') {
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
        } else {
          // Standard Mapping for other international cups (Copa Centroamericana, UCL, Libertadores)
          if (roundNumber === 12) { interBracketRoundIdx = 0; isVuelta = false; legLabel = 'Cuartos (Ida)'; knockoutPhaseDate = 'Jue 29 Oct 2026'; }
          else if (roundNumber === 13) { interBracketRoundIdx = 0; isVuelta = true; legLabel = 'Cuartos (Vuelta)'; knockoutPhaseDate = 'Jue 05 Nov 2026'; }
          else if (roundNumber === 15) { interBracketRoundIdx = 1; isVuelta = false; legLabel = 'Semifinal (Ida)'; knockoutPhaseDate = 'Jue 12 Nov 2026'; }
          else if (roundNumber === 16) { interBracketRoundIdx = 1; isVuelta = true; legLabel = 'Semifinal (Vuelta)'; knockoutPhaseDate = 'Jue 19 Nov 2026'; }
          else if (roundNumber === 17) { interBracketRoundIdx = 2; isVuelta = false; legLabel = 'Gran Final'; knockoutPhaseDate = 'Jue 26 Nov 2026'; }
        }

        const matchingBracketMatches: any[] = [];`;

code = code.replace(regexSched, newSched);
fs.writeFileSync('src/utils/scheduleGenerator.ts', code);
console.log('Successfully patched scheduleGenerator.ts');
