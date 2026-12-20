/**
 * MOTOR DE TORNEO Y SIMULACIÓN - COPA CENTROAMERICANA DE CONCACAF
 * Ubicación: src/competitions/Internacionales/Concacaf/CopaCentroamericana/engine.ts
 */

import { DynamicCupTournamentState } from '../../../../types/cup';
import { isSameTeam, findClubByNameOrHint } from '../../../../utils/teamNameUtils';
import { CompetitionGroup, CupBracketRound, CompetitionFixtureMatch } from '../../../../types';
import { COPA_CENTROAMERICANA_CONFIG } from './config';
import { COPA_CENTROAMERICANA_GROUPS, HISTORICAL_CHAMPIONS_CENTROAMERICANA } from './teams';
import { getCentroamericanaDate, COPA_CENTROAMERICANA_SCHEDULE } from './schedule';

/**
 * Construye el estado inicial limpio y completo de la Copa Centroamericana
 */
export function buildCopaCentroamericanaInitialState(
  gameSeed: number = 0,
  seasonYear: number = 2026,
  tournamentType: string = 'Apertura'
): DynamicCupTournamentState {
  const initialGroups: CompetitionGroup[] = COPA_CENTROAMERICANA_GROUPS.map(g => ({
    name: g.name,
    teams: g.teams.map((t, idx) => {
      const club = findClubByNameOrHint(t.clubIdHint || t.teamName);
      return {
        pos: idx + 1,
        teamName: club ? club.name : t.teamName,
        teamFlag: club ? club.countryFlag : t.teamFlag,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        gf: 0,
        ga: 0,
        gd: 0,
        points: 0,
        status: 'PLAYIN' as const,
        form: []
      };
    })
  }));

  // Calendario oficial Round-Robin de 5 Jornadas (4 partidos por equipo, 10 partidos por grupo, 40 partidos en total)
  // Mapeo de jornadas en el semestre:
  // J1 = Ronda 3, J2 = Ronda 5, J3 = Ronda 7, J4 = Ronda 9, J5 = Ronda 10
  const roundMapping = [
    { roundNumber: 3, label: 'Jornada 1', pairs: [[0, 1], [2, 3]] }, // Descansa equipo 4
    { roundNumber: 5, label: 'Jornada 2', pairs: [[4, 0], [1, 3]] }, // Descansa equipo 2
    { roundNumber: 7, label: 'Jornada 3', pairs: [[3, 4], [2, 1]] }, // Descansa equipo 0
    { roundNumber: 9, label: 'Jornada 4', pairs: [[0, 2], [4, 1]] }, // Descansa equipo 3
    { roundNumber: 10, label: 'Jornada 5', pairs: [[3, 0], [4, 2]] }  // Descansa equipo 1
  ];

  const initialFixtures: CompetitionFixtureMatch[] = [];

  roundMapping.forEach(rm => {
    const roundDate = getCentroamericanaDate(rm.roundNumber, seasonYear, tournamentType);

    initialGroups.forEach((g, gIdx) => {
      const groupLetter = ['A', 'B', 'C', 'D'][gIdx];
      const teams = g.teams;
      rm.pairs.forEach((pair, pairIdx) => {
        const home = teams[pair[0]];
        const away = teams[pair[1]];
        const homeClub = findClubByNameOrHint(home.teamName);
        initialFixtures.push({
          id: `cca_fx_g${groupLetter}_r${rm.roundNumber}_m${pairIdx + 1}`,
          phase: `${g.name} • ${rm.label}`,
          date: roundDate,
          homeTeamName: home.teamName,
          homeTeamFlag: home.teamFlag,
          awayTeamName: away.teamName,
          awayTeamFlag: away.teamFlag,
          stadium: homeClub?.stadium || 'Estadio Principal',
          status: 'SCHEDULED'
        });
      });
    });
  });

  // Fechas alineadas de eliminatorias
  const qfDate = getCentroamericanaDate(12, seasonYear, tournamentType);
  const sfDate = getCentroamericanaDate(15, seasonYear, tournamentType);
  const finalDate = getCentroamericanaDate(17, seasonYear, tournamentType);
  const playInDate = getCentroamericanaDate(15, seasonYear, tournamentType);

  // Cuartos, Semifinales y Gran Final
  const initialBracket: CupBracketRound[] = [
    {
      name: 'Cuartos de Final',
      matches: [
        {
          id: 'cca_qf1',
          homeTeamName: '1º Grupo A',
          homeTeamFlag: '⚽',
          awayTeamName: '2º Grupo B',
          awayTeamFlag: '⚽',
          status: 'SCHEDULED',
          date: qfDate,
          legInfo: 'Ida y Vuelta (Global)'
        },
        {
          id: 'cca_qf2',
          homeTeamName: '1º Grupo B',
          homeTeamFlag: '⚽',
          awayTeamName: '2º Grupo A',
          awayTeamFlag: '⚽',
          status: 'SCHEDULED',
          date: qfDate,
          legInfo: 'Ida y Vuelta (Global)'
        },
        {
          id: 'cca_qf3',
          homeTeamName: '1º Grupo C',
          homeTeamFlag: '⚽',
          awayTeamName: '2º Grupo D',
          awayTeamFlag: '⚽',
          status: 'SCHEDULED',
          date: qfDate,
          legInfo: 'Ida y Vuelta (Global)'
        },
        {
          id: 'cca_qf4',
          homeTeamName: '1º Grupo D',
          homeTeamFlag: '⚽',
          awayTeamName: '2º Grupo C',
          awayTeamFlag: '⚽',
          status: 'SCHEDULED',
          date: qfDate,
          legInfo: 'Ida y Vuelta (Global)'
        }
      ]
    },
    {
      name: 'Semifinales',
      matches: [
        {
          id: 'cca_sf1',
          homeTeamName: 'Ganador Cuartos 1',
          homeTeamFlag: '⚽',
          awayTeamName: 'Ganador Cuartos 3',
          awayTeamFlag: '⚽',
          status: 'SCHEDULED',
          date: sfDate,
          legInfo: 'Ida y Vuelta (Global)'
        },
        {
          id: 'cca_sf2',
          homeTeamName: 'Ganador Cuartos 2',
          homeTeamFlag: '⚽',
          awayTeamName: 'Ganador Cuartos 4',
          awayTeamFlag: '⚽',
          status: 'SCHEDULED',
          date: sfDate,
          legInfo: 'Ida y Vuelta (Global)'
        }
      ]
    },
    {
      name: 'Gran Final',
      matches: [
        {
          id: 'cca_final',
          homeTeamName: 'Finalista 1',
          homeTeamFlag: '⚽',
          awayTeamName: 'Finalista 2',
          awayTeamFlag: '⚽',
          status: 'SCHEDULED',
          date: finalDate,
          legInfo: 'Ida y Vuelta (Global)'
        }
      ]
    }
  ];

  // Play-In Bracket (Repechaje de perdedores de cuartos por los 2 boletos restantes a Concacaf Champions Cup)
  const initialPlayInBracket: CupBracketRound[] = [
    {
      name: 'Repechaje Play-In Concacaf',
      matches: [
        {
          id: 'cca_pi1',
          homeTeamName: 'Perdedor Cuartos 1',
          homeTeamFlag: '⚽',
          awayTeamName: 'Perdedor Cuartos 3',
          awayTeamFlag: '⚽',
          status: 'SCHEDULED',
          date: playInDate,
          legInfo: 'Ida y Vuelta (Clasifica a Champions Cup)'
        },
        {
          id: 'cca_pi2',
          homeTeamName: 'Perdedor Cuartos 2',
          homeTeamFlag: '⚽',
          awayTeamName: 'Perdedor Cuartos 4',
          awayTeamFlag: '⚽',
          status: 'SCHEDULED',
          date: playInDate,
          legInfo: 'Ida y Vuelta (Clasifica a Champions Cup)'
        }
      ]
    }
  ];

  return {
    id: COPA_CENTROAMERICANA_CONFIG.id,
    name: COPA_CENTROAMERICANA_CONFIG.name,
    isNational: false,
    confederationId: COPA_CENTROAMERICANA_CONFIG.confederationId,
    currentPhaseIndex: 0,
    currentPhaseName: 'Fase de Grupos • Jornada 1',
    isCompleted: false,
    groups: initialGroups,
    bracket: initialBracket,
    playInBracket: initialPlayInBracket,
    fixtureMatches: initialFixtures,
    topScorers: [
      { pos: 1, name: 'A. Martínez', teamName: 'Liga Deportiva Manudos', teamFlag: '🇨🇷', position: 'DEL', goals: 0, matches: 0, assists: 0, penalties: 0 },
      { pos: 2, name: 'E. Hernández', teamName: 'S.D. Morados del Valle', teamFlag: '🇨🇷', position: 'DEL', goals: 0, matches: 0, assists: 0, penalties: 0 },
      { pos: 3, name: 'C. Mejía', teamName: 'C.D. Albos del Olimpo', teamFlag: '🇭🇳', position: 'DEL', goals: 0, matches: 0, assists: 0, penalties: 0 }
    ],
    historicalChampions: HISTORICAL_CHAMPIONS_CENTROAMERICANA,
    awardedUserPrizes: [],
    qualifiedToNextCup: []
  };
}

/**
 * Recalcula la tabla de posiciones de los 4 grupos de Copa Centroamericana
 */
export function recalculateCopaCentroamericanaStandings(state: DynamicCupTournamentState) {
  if (state.id !== COPA_CENTROAMERICANA_CONFIG.id) return;

  // 1. Resetear estadísticas de grupo
  state.groups.forEach(group => {
    group.teams.forEach(t => {
      t.played = 0;
      t.won = 0;
      t.drawn = 0;
      t.lost = 0;
      t.gf = 0;
      t.ga = 0;
      t.gd = 0;
      t.points = 0;
      t.form = [];
    });
  });

  // 2. Acumular resultados de fixtureMatches
  state.fixtureMatches.forEach(fix => {
    if (fix.status === 'FINISHED' && fix.homeScore !== undefined && fix.awayScore !== undefined) {
      state.groups.forEach(group => {
        const homeStanding = group.teams.find(t => isSameTeam(t.teamName, fix.homeTeamName));
        const awayStanding = group.teams.find(t => isSameTeam(t.teamName, fix.awayTeamName));

        if (homeStanding && awayStanding) {
          homeStanding.played += 1;
          awayStanding.played += 1;
          homeStanding.gf += fix.homeScore!;
          homeStanding.ga += fix.awayScore!;
          homeStanding.gd += (fix.homeScore! - fix.awayScore!);
          awayStanding.gf += fix.awayScore!;
          awayStanding.ga += fix.homeScore!;
          awayStanding.gd += (fix.awayScore! - fix.homeScore!);

          if (fix.homeScore! > fix.awayScore!) {
            homeStanding.won += 1;
            homeStanding.points += 3;
            awayStanding.lost += 1;
            homeStanding.form.push('W');
            awayStanding.form.push('L');
          } else if (fix.awayScore! > fix.homeScore!) {
            awayStanding.won += 1;
            awayStanding.points += 3;
            homeStanding.lost += 1;
            homeStanding.form.push('L');
            awayStanding.form.push('W');
          } else {
            homeStanding.drawn += 1;
            homeStanding.points += 1;
            awayStanding.drawn += 1;
            awayStanding.points += 1;
            homeStanding.form.push('D');
            awayStanding.form.push('D');
          }
        }
      });
    }
  });

  // 3. Ordenar y marcar clasificados (1º y 2º a Cuartos)
  const allGroupFixFinished = state.fixtureMatches.every(m => m.status === 'FINISHED');
  state.groups.forEach(group => {
    group.teams.sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf);
    group.teams.forEach((t, idx) => {
      t.pos = idx + 1;
      if (allGroupFixFinished || t.played >= 4) {
        t.status = t.pos <= 2 ? 'QUALIFIED' : 'ELIMINATED';
      }
    });
  });
}

/**
 * Avanza llaves de eliminación directa y repechajes de Copa Centroamericana
 */
export function advanceCopaCentroamericanaKnockout(state: DynamicCupTournamentState) {
  if (state.id !== COPA_CENTROAMERICANA_CONFIG.id) return;

  // 1. Clasificación desde Fase de Grupos a Cuartos de Final
  const allGroupFixFinished = state.fixtureMatches.every(m => m.status === 'FINISHED');
  const gA = state.groups.find(g => g.name.includes('A'))?.teams;
  const gB = state.groups.find(g => g.name.includes('B'))?.teams;
  const gC = state.groups.find(g => g.name.includes('C'))?.teams;
  const gD = state.groups.find(g => g.name.includes('D'))?.teams;

  if (gA && gB && gC && gD && (allGroupFixFinished || state.fixtureMatches.filter(m => m.status === 'FINISHED').length >= 36)) {
    if (state.bracket[0] && state.bracket[0].matches.length >= 4) {
      const qf0 = state.bracket[0].matches[0];
      const qf1 = state.bracket[0].matches[1];
      const qf2 = state.bracket[0].matches[2];
      const qf3 = state.bracket[0].matches[3];

      if (qf0.homeTeamName.includes('Grupo') || qf0.homeTeamName.includes('1º')) {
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

        state.currentPhaseName = 'Cuartos de Final';
      }
    }
  }

  // 2. Cuartos de Final terminados -> Semifinales + Boleto directo Concacaf Champions Cup + Repechaje Play-In
  const qfRound = state.bracket[0];
  if (qfRound && qfRound.matches.every(m => m.status === 'FINISHED' && m.winnerTeamName)) {
    const qfWinners = qfRound.matches.map(m => ({
      name: m.winnerTeamName!,
      flag: isSameTeam(m.winnerTeamName!, m.homeTeamName) ? m.homeTeamFlag : m.awayTeamFlag
    }));

    const qfLosers = qfRound.matches.map(m => {
      const isHomeWinner = isSameTeam(m.winnerTeamName!, m.homeTeamName);
      const loserName = isHomeWinner ? m.awayTeamName : m.homeTeamName;
      const loserFlag = isHomeWinner ? m.awayTeamFlag : m.homeTeamFlag;
      return { name: loserName, flag: loserFlag };
    });

    // 4 Ganadores clasifican directo a Concacaf Champions Cup
    const directQualifiers = qfWinners.map(w => w.name);
    state.qualifiedToNextCup = Array.from(new Set([...(state.qualifiedToNextCup || []), ...directQualifiers]));

    // Semifinales seeding
    const sfRound = state.bracket[1];
    if (sfRound && sfRound.matches.length >= 2) {
      if (sfRound.matches[0].homeTeamName.includes('Ganador')) {
        sfRound.matches[0].homeTeamName = qfWinners[0].name;
        sfRound.matches[0].homeTeamFlag = qfWinners[0].flag;
        sfRound.matches[0].awayTeamName = qfWinners[2].name;
        sfRound.matches[0].awayTeamFlag = qfWinners[2].flag;

        sfRound.matches[1].homeTeamName = qfWinners[1].name;
        sfRound.matches[1].homeTeamFlag = qfWinners[1].flag;
        sfRound.matches[1].awayTeamName = qfWinners[3].name;
        sfRound.matches[1].awayTeamFlag = qfWinners[3].flag;
      }
    }

    // Play-In seeding (Repechaje)
    if (state.playInBracket && state.playInBracket[0] && state.playInBracket[0].matches.length >= 2) {
      const piMatches = state.playInBracket[0].matches;
      if (piMatches[0].homeTeamName.includes('Perdedor')) {
        piMatches[0].homeTeamName = qfLosers[0]?.name || 'Perdedor Cuartos 1';
        piMatches[0].homeTeamFlag = qfLosers[0]?.flag || '⚽';
        piMatches[0].awayTeamName = qfLosers[2]?.name || 'Perdedor Cuartos 3';
        piMatches[0].awayTeamFlag = qfLosers[2]?.flag || '⚽';

        piMatches[1].homeTeamName = qfLosers[1]?.name || 'Perdedor Cuartos 2';
        piMatches[1].homeTeamFlag = qfLosers[1]?.flag || '⚽';
        piMatches[1].awayTeamName = qfLosers[3]?.name || 'Perdedor Cuartos 4';
        piMatches[1].awayTeamFlag = qfLosers[3]?.flag || '⚽';
      }
    }

    state.currentPhaseName = 'Semifinales y Repechaje Play-In';
  }

  // 3. Semifinales terminadas -> Gran Final
  const sfRound = state.bracket[1];
  if (sfRound && sfRound.matches.every(m => m.status === 'FINISHED' && m.winnerTeamName)) {
    const finalRound = state.bracket[2];
    if (finalRound && finalRound.matches[0]) {
      const w1 = sfRound.matches[0].winnerTeamName!;
      const w1Flag = isSameTeam(w1, sfRound.matches[0].homeTeamName) ? sfRound.matches[0].homeTeamFlag : sfRound.matches[0].awayTeamFlag;
      const w2 = sfRound.matches[1].winnerTeamName!;
      const w2Flag = isSameTeam(w2, sfRound.matches[1].homeTeamName) ? sfRound.matches[1].homeTeamFlag : sfRound.matches[1].awayTeamFlag;

      if (finalRound.matches[0].homeTeamName.includes('Finalista')) {
        finalRound.matches[0].homeTeamName = w1;
        finalRound.matches[0].homeTeamFlag = w1Flag;
        finalRound.matches[0].awayTeamName = w2;
        finalRound.matches[0].awayTeamFlag = w2Flag;
      }
    }
  }

  // 4. Play-In terminado -> Sumar los 2 ganadores a la lista de clasificados a Concacaf Champions Cup
  if (state.playInBracket && state.playInBracket[0]) {
    const piFinished = state.playInBracket[0].matches.every(m => m.status === 'FINISHED' && m.winnerTeamName);
    if (piFinished) {
      const piWinners = state.playInBracket[0].matches.map(m => m.winnerTeamName!);
      state.qualifiedToNextCup = Array.from(new Set([...(state.qualifiedToNextCup || []), ...piWinners]));
    }
  }

  // 5. Gran Final terminada -> Campeón y Subcampeón oficial
  const finalRound = state.bracket[state.bracket.length - 1];
  if (finalRound && finalRound.matches[0] && finalRound.matches[0].status === 'FINISHED' && finalRound.matches[0].winnerTeamName) {
    const finalMatch = finalRound.matches[0];
    state.isCompleted = true;
    state.championTeamName = finalMatch.winnerTeamName;
    state.runnerUpTeamName = isSameTeam(finalMatch.winnerTeamName, finalMatch.homeTeamName) ? finalMatch.awayTeamName : finalMatch.homeTeamName;
    state.currentPhaseName = `¡Campeón Oficial: ${state.championTeamName}!`;
  }

  // 6. Actualizar ranking de clasificados a Concacaf Champions Cup (Puestos 1 al 6)
  updateCopaCentroamericanaQualifiersRank(state);
}

/**
 * Ordena y lista los 6 clasificados a la Concacaf Champions Cup
 */
export function updateCopaCentroamericanaQualifiersRank(state: DynamicCupTournamentState) {
  if (state.id !== COPA_CENTROAMERICANA_CONFIG.id) return;

  const getGroupPoints = (teamName: string): number => {
    if (state.groups) {
      for (const g of state.groups) {
        const row = g.teams.find(r => isSameTeam(r.teamName, teamName));
        if (row) return row.points;
      }
    }
    return 0;
  };

  let rank1 = '';
  let rank2 = '';

  const finalRound = state.bracket[state.bracket.length - 1];
  if (finalRound && finalRound.matches[0] && finalRound.matches[0].status === 'FINISHED') {
    const finalMatch = finalRound.matches[0];
    if (finalMatch.winnerTeamName) {
      rank1 = finalMatch.winnerTeamName;
      rank2 = isSameTeam(finalMatch.winnerTeamName, finalMatch.homeTeamName) ? finalMatch.awayTeamName : finalMatch.homeTeamName;
    }
  }

  let semiLosers: string[] = [];
  if (state.bracket[1] && state.bracket[1].matches.length === 2) {
    state.bracket[1].matches.forEach(m => {
      if (m.winnerTeamName) {
        const isHomeWinner = isSameTeam(m.winnerTeamName, m.homeTeamName);
        const loser = isHomeWinner ? m.awayTeamName : m.homeTeamName;
        if (loser && !loser.includes('Ganador')) {
          semiLosers.push(loser);
        }
      }
    });
  }
  semiLosers.sort((a, b) => getGroupPoints(b) - getGroupPoints(a));
  const rank3 = semiLosers[0] || '';
  const rank4 = semiLosers[1] || '';

  let playInWinners: string[] = [];
  if (state.playInBracket && state.playInBracket[0]) {
    state.playInBracket[0].matches.forEach(m => {
      if (m.winnerTeamName) {
        playInWinners.push(m.winnerTeamName);
      }
    });
  }
  playInWinners.sort((a, b) => getGroupPoints(b) - getGroupPoints(a));
  const rank5 = playInWinners[0] || '';
  const rank6 = playInWinners[1] || '';

  const ordered: string[] = [];
  if (rank1) ordered.push(rank1);
  if (rank2) ordered.push(rank2);
  if (rank3) ordered.push(rank3);
  if (rank4) ordered.push(rank4);
  if (rank5) ordered.push(rank5);
  if (rank6) ordered.push(rank6);

  if (ordered.length > 0) {
    state.qualifiedToNextCup = ordered;
  }
}
