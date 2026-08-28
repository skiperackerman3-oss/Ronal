const fs = require('fs');
let code = fs.readFileSync('src/utils/cupTournamentEngine.ts', 'utf8');

const regexAdvance = /export function advanceKnockoutBracket[\s\S]+?(?=\/\/ -----------------------------------------------------------------------------|\Z)/;

const newAdvanceKnockoutBracket = `export function advanceKnockoutBracket(state: DynamicCupTournamentState) {
  // 1. If groups finished (all teams played >= max or all fixtures finished), populate Cuartos de Final
  if (state.groups.length > 0) {
    const totalGroupFixtures = state.fixtureMatches.length;
    const finishedGroupFixtures = state.fixtureMatches.filter(m => m.status === 'FINISHED').length;

    const allGroupsFinished =
      (totalGroupFixtures > 0 && finishedGroupFixtures === totalGroupFixtures) ||
      (totalGroupFixtures === 0 && state.groups.every(g => g.teams.length > 0 && g.teams.every(t => t.played >= Math.max(1, g.teams.length - 1))));

    if (allGroupsFinished && state.bracket.length > 0) {
      const gA = state.groups.find(g => g.name.includes('A'))?.teams;
      const gB = state.groups.find(g => g.name.includes('B'))?.teams;
      const gC = state.groups.find(g => g.name.includes('C'))?.teams;
      const gD = state.groups.find(g => g.name.includes('D'))?.teams;

      if (gA && gB && gC && gD && state.bracket[0].matches.length >= 4) {
        const qf0 = state.bracket[0].matches[0];
        const qf1 = state.bracket[0].matches[1];
        const qf2 = state.bracket[0].matches[2];
        const qf3 = state.bracket[0].matches[3];

        if (qf0.homeTeamName.includes('Grupo') || qf0.homeTeamName.includes('1º') || qf0.homeTeamName.includes('Llave')) {
          qf0.homeTeamName = gA[0].teamName;
          qf0.homeTeamFlag = gA[0].teamFlag;
          qf0.awayTeamName = gB[1].teamName;
          qf0.awayTeamFlag = gB[1].teamFlag;

          qf1.homeTeamName = gB[0].teamName;
          qf1.homeTeamFlag = gB[0].teamFlag;
          qf1.awayTeamName = gA[1].teamName;
          qf1.awayTeamFlag = gA[1].teamFlag;

          qf2.homeTeamName = gC[0].teamName;
          qf2.homeTeamFlag = gC[0].teamFlag;
          qf2.awayTeamName = gD[1].teamName;
          qf2.awayTeamFlag = gD[1].teamFlag;

          qf3.homeTeamName = gD[0].teamName;
          qf3.homeTeamFlag = gD[0].teamFlag;
          qf3.awayTeamName = gC[1].teamName;
          qf3.awayTeamFlag = gC[1].teamFlag;

          state.currentPhaseName = state.bracket[0].name;
        }
      } else if (gA && gB && state.bracket[0].matches.length >= 2) {
        const qf0 = state.bracket[0].matches[0];
        const qf1 = state.bracket[0].matches[1];

        if (qf0.homeTeamName.includes('Grupo') || qf0.homeTeamName.includes('1º') || qf0.homeTeamName.includes('Llave')) {
          qf0.homeTeamName = gA[0].teamName;
          qf0.homeTeamFlag = gA[0].teamFlag;
          qf0.awayTeamName = gB[1].teamName;
          qf0.awayTeamFlag = gB[1].teamFlag;

          qf1.homeTeamName = gB[0].teamName;
          qf1.homeTeamFlag = gB[0].teamFlag;
          qf1.awayTeamName = gA[1].teamName;
          qf1.awayTeamFlag = gA[1].teamFlag;

          state.currentPhaseName = state.bracket[0].name;
        }
      }
    }
  }

  // 2. Advance subsequent bracket rounds (Octavos -> Cuartos -> Semis & Play-in -> Final)
  for (let r = 0; r < state.bracket.length - 1; r++) {
    const currentRound = state.bracket[r];
    const nextRound = state.bracket[r + 1];

    const currentFinished = currentRound.matches.every(m => m.status === 'FINISHED' && m.winnerTeamName);
    if (currentFinished) {
      // Determine winners and losers
      const winners = currentRound.matches.map(m => ({
        name: m.winnerTeamName!,
        flag: isSameTeam(m.winnerTeamName!, m.homeTeamName) ? m.homeTeamFlag : m.awayTeamFlag
      }));

      const losers = currentRound.matches.map(m => {
        const isHomeWinner = isSameTeam(m.winnerTeamName!, m.homeTeamName);
        const loserName = isHomeWinner ? m.awayTeamName : m.homeTeamName;
        const loserFlag = isHomeWinner ? m.awayTeamFlag : m.homeTeamFlag;
        return { name: loserName, flag: loserFlag };
      });

      // SPECIAL CASE: Concacaf Champions Cup Primera Ronda -> Octavos (27-team format)
      if (state.id === 'concacaf_champions_cup' && r === 0 && nextRound.matches.length === 8 && winners.length === 11) {
        const nm = nextRound.matches;
        // Match 1: Bye 1 vs W0
        if (nm[0].awayTeamName.includes('Ganador')) { nm[0].awayTeamName = winners[0].name; nm[0].awayTeamFlag = winners[0].flag; }
        // Match 2: Bye 2 vs W1
        if (nm[1].awayTeamName.includes('Ganador')) { nm[1].awayTeamName = winners[1].name; nm[1].awayTeamFlag = winners[1].flag; }
        // Match 3: Bye 3 vs W2
        if (nm[2].awayTeamName.includes('Ganador')) { nm[2].awayTeamName = winners[2].name; nm[2].awayTeamFlag = winners[2].flag; }
        // Match 4: Bye 4 vs W3
        if (nm[3].awayTeamName.includes('Ganador')) { nm[3].awayTeamName = winners[3].name; nm[3].awayTeamFlag = winners[3].flag; }
        // Match 5: Bye 5 vs W4
        if (nm[4].awayTeamName.includes('Ganador')) { nm[4].awayTeamName = winners[4].name; nm[4].awayTeamFlag = winners[4].flag; }
        // Match 6: W5 vs W6
        if (nm[5].homeTeamName.includes('Ganador')) { nm[5].homeTeamName = winners[5].name; nm[5].homeTeamFlag = winners[5].flag; }
        if (nm[5].awayTeamName.includes('Ganador')) { nm[5].awayTeamName = winners[6].name; nm[5].awayTeamFlag = winners[6].flag; }
        // Match 7: W7 vs W8
        if (nm[6].homeTeamName.includes('Ganador')) { nm[6].homeTeamName = winners[7].name; nm[6].homeTeamFlag = winners[7].flag; }
        if (nm[6].awayTeamName.includes('Ganador')) { nm[6].awayTeamName = winners[8].name; nm[6].awayTeamFlag = winners[8].flag; }
        // Match 8: W9 vs W10
        if (nm[7].homeTeamName.includes('Ganador')) { nm[7].homeTeamName = winners[9].name; nm[7].homeTeamFlag = winners[9].flag; }
        if (nm[7].awayTeamName.includes('Ganador')) { nm[7].awayTeamName = winners[10].name; nm[7].awayTeamFlag = winners[10].flag; }
      } else {
        // Advance winners to next bracket round (e.g. Cuartos, Semifinals or Final)
        for (let i = 0; i < nextRound.matches.length; i++) {
          const w1 = winners[i * 2];
          const w2 = winners[i * 2 + 1];
          if (w1 && (nextRound.matches[i].homeTeamName.includes('Ganador') || nextRound.matches[i].homeTeamName.includes('Finalista') || nextRound.matches[i].homeTeamName.includes('Llave'))) {
            nextRound.matches[i].homeTeamName = w1.name;
            nextRound.matches[i].homeTeamFlag = w1.flag;
          }
          if (w2 && (nextRound.matches[i].awayTeamName.includes('Ganador') || nextRound.matches[i].awayTeamName.includes('Finalista') || nextRound.matches[i].awayTeamName.includes('Llave'))) {
            nextRound.matches[i].awayTeamName = w2.name;
            nextRound.matches[i].awayTeamFlag = w2.flag;
          }
        }
      }

      // If Cuartos de Final just finished in Copa Centroamericana:
      // A) The 4 winners qualify directly to Concacaf Champions Cup
      // B) The 4 losers are placed in the Play-In Repechaje bracket for the remaining 2 tickets!
      if (r === 0 && state.id === 'copa_centroamericana') {
        const directQualifiers = winners.map(w => w.name);
        state.qualifiedToNextCup = Array.from(new Set([...(state.qualifiedToNextCup || []), ...directQualifiers]));

        if (state.playInBracket && state.playInBracket.length > 0 && state.playInBracket[0].matches.length >= 2) {
          const piMatches = state.playInBracket[0].matches;
          if (piMatches[0].homeTeamName.includes('Perdedor') || piMatches[0].homeTeamName.includes('Llave')) {
            piMatches[0].homeTeamName = losers[0]?.name || 'Perdedor Cuartos 1';
            piMatches[0].homeTeamFlag = losers[0]?.flag || '⚽';
            piMatches[0].awayTeamName = losers[2]?.name || 'Perdedor Cuartos 3';
            piMatches[0].awayTeamFlag = losers[2]?.flag || '⚽';

            piMatches[1].homeTeamName = losers[1]?.name || 'Perdedor Cuartos 2';
            piMatches[1].homeTeamFlag = losers[1]?.flag || '⚽';
            piMatches[1].awayTeamName = losers[3]?.name || 'Perdedor Cuartos 4';
            piMatches[1].awayTeamFlag = losers[3]?.flag || '⚽';
          }
        }
      }

      state.currentPhaseName = nextRound.name;
    }
  }

  // Handle Play-In bracket advancement independently
  if (state.playInBracket && state.playInBracket.length > 0) {
    const playInFinished = state.playInBracket[0].matches.every(m => m.status === 'FINISHED' && m.winnerTeamName);
    if (playInFinished) {
      const playInWinners = state.playInBracket[0].matches.map(m => m.winnerTeamName!);
      const currentQualified = state.qualifiedToNextCup || [];
      state.qualifiedToNextCup = Array.from(new Set([...currentQualified, ...playInWinners]));
    }
  }

  // Check Final Winner
  const finalRound = state.bracket[state.bracket.length - 1];
  if (finalRound && finalRound.matches.length === 1 && finalRound.matches[0].status === 'FINISHED') {
    const finalMatch = finalRound.matches[0];
    if (finalMatch.winnerTeamName) {
      state.isCompleted = true;
      state.championTeamName = finalMatch.winnerTeamName;
      state.runnerUpTeamName = isSameTeam(finalMatch.winnerTeamName, finalMatch.homeTeamName) ? finalMatch.awayTeamName : finalMatch.homeTeamName;
      state.currentPhaseName = \`¡Campeón Oficial: \${state.championTeamName}!\`;
    }
  }

  // Update sorted qualifiers list
  if (state.id === 'copa_centroamericana') {
    updateCcaQualifiedTeamsList(state);
  }
}
`;

code = code.replace(regexAdvance, newAdvanceKnockoutBracket + '\n');
fs.writeFileSync('src/utils/cupTournamentEngine.ts', code);
console.log('Successfully patched advanceKnockoutBracket');
