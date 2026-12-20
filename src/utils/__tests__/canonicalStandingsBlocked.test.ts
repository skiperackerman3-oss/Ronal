/**
 * SUITE DE PRUEBAS DE INTEGRACIÓN: CONTRATO TIPADO DE PARTIDOS BLOQUEADOS (FASE 2.1)
 * 
 * Verifica que:
 * 1. Partidos con status 'BLOCKED' en el calendario NO alteren las clasificaciones:
 *    - Cero partidos jugados para ambos equipos.
 *    - Cero victorias, empates o derrotas.
 *    - Cero goles a favor (GF), en contra (GA) o diferencia de goles (GD).
 *    - Cero puntos sumados.
 * 2. Mezcla de partidos 'FINISHED' y 'BLOCKED' procesa con precisión matemática exacta:
 *    - Solo los partidos 'FINISHED' aportan estadísticas.
 *    - Los equipos involucrados en partidos 'BLOCKED' conservan las estadísticas exactas
 *      de sus partidos 'FINISHED'.
 * 3. Partidos 'BLOCKED' que contengan marcadores accidentales en memoria son estrictamente ignorados.
 * 4. Deserialización y compatibilidad con fixtures históricos previos a la introducción de 'BLOCKED'
 *    (partidos con solo 'SCHEDULED', 'POSTPONED', 'FINISHED').
 * 5. Contrato tipado de ScheduledMatch acepta blockedReason y blockedDetails con tipos diagnósticos.
 */

import { calculateLeagueStandings } from '../standingsEngine';
import { ClubProfile, ScheduledMatch, StandingRow, CanonicalBlockedReason } from '../../types';


// Utilidad simple de aserciones para ejecución autónoma con tsx
function assert(condition: boolean, message: string): void {
  if (!condition) {
    console.error(`\x1b[31mFAIL: ${message}\x1b[0m`);
    throw new Error(`Assertion failed: ${message}`);
  }
}

function assertEqual<T>(actual: T, expected: T, message: string): void {
  if (actual !== expected) {
    console.error(`\x1b[31mFAIL: ${message} (Expected: ${expected}, Actual: ${actual})\x1b[0m`);
    throw new Error(`Assertion failed: ${message} (Expected: ${expected}, Actual: ${actual})`);
  }
}

// Clubes modelo de prueba
const clubA = {
  id: 'club_alajuelense',
  name: 'Liga Deportiva Alajuelense',
  shortName: 'LDA',
  country: 'Costa Rica',
  countryFlag: '🇨🇷',
  rating: 74,
  stadium: 'Estadio Alejandro Morera Soto',
  budgetUSD: 800000,
  wageBudgetUSD: 50000,
  leagueId: 'costa_rica'
} as unknown as ClubProfile;

const clubB = {
  id: 'club_saprissa',
  name: 'Deportivo Saprissa',
  shortName: 'SAP',
  country: 'Costa Rica',
  countryFlag: '🇨🇷',
  rating: 75,
  stadium: 'Estadio Ricardo Saprissa Aymá',
  budgetUSD: 850000,
  wageBudgetUSD: 52000,
  leagueId: 'costa_rica'
} as unknown as ClubProfile;

const clubC = {
  id: 'club_herediano',
  name: 'Club Sport Herediano',
  shortName: 'CSH',
  country: 'Costa Rica',
  countryFlag: '🇨🇷',
  rating: 72,
  stadium: 'Estadio Eladio Rosabal Cordero',
  budgetUSD: 600000,
  wageBudgetUSD: 40000,
  leagueId: 'costa_rica'
} as unknown as ClubProfile;


const testClubs: ClubProfile[] = [clubA, clubB, clubC];

console.log('\x1b[34m====================================================\x1b[0m');
console.log('\x1b[34m   FASE 2.1: CONTRATO TIPADO DE PARTIDOS BLOQUEADOS \x1b[0m');
console.log('\x1b[34m====================================================\x1b[0m');

let testsPassed = 0;

function runTest(name: string, fn: () => void) {
  try {
    fn();
    console.log(`  \x1b[32m✓\x1b[0m ${name}`);
    testsPassed++;
  } catch (err: any) {
    console.error(`  \x1b[31m✗\x1b[0m ${name}: ${err.message}`);
    process.exit(1);
  }
}

// -----------------------------------------------------------------------------
// SECCIÓN 1: AISLAMIENTO ABSOLUTO DE PARTIDOS 'BLOCKED'
// -----------------------------------------------------------------------------
console.log('\x1b[33m1. Aislamiento Absoluto de Partidos con Estado BLOCKED\x1b[0m');

runTest('Calendario con únicamente un partido BLOCKED produce tabla en ceros absolutos', () => {
  const blockedMatch: ScheduledMatch = {
    id: 'match_blocked_1',
    leagueId: 'costa_rica',
    round: 1,
    roundName: 'Jornada 1',
    date: '2026-08-01',
    homeTeam: clubA,
    awayTeam: clubB,
    stadium: clubA.stadium,
    competitionType: 'LIGA',
    competitionName: 'Liga Promerica',
    status: 'BLOCKED',
    blockedReason: 'BLOCKED_INSUFFICIENT_ROSTER',
    blockedDetails: {
      timestamp: '2026-08-01T15:00:00Z',
      teamWithIssue: 'AWAY',
      away: {
        clubId: clubB.id,
        clubName: clubB.name,
        eligibleCount: 9,
        ineligibleCount: 4,
        rosterDeficit: 2
      }
    }
  };

  const standings = calculateLeagueStandings(testClubs, [blockedMatch]);

  assertEqual(standings.length, 3, 'La tabla debe tener exactamente 3 clubes');

  for (const row of standings) {
    assertEqual(row.played, 0, `${row.club.name} debe tener 0 partidos jugados`);
    assertEqual(row.won, 0, `${row.club.name} debe tener 0 victorias`);
    assertEqual(row.drawn, 0, `${row.club.name} debe tener 0 empates`);
    assertEqual(row.lost, 0, `${row.club.name} debe tener 0 derrotas`);
    assertEqual(row.gf, 0, `${row.club.name} debe tener 0 goles a favor`);
    assertEqual(row.ga, 0, `${row.club.name} debe tener 0 goles en contra`);
    assertEqual(row.gd, 0, `${row.club.name} debe tener 0 diferencia de goles`);
    assertEqual(row.points, 0, `${row.club.name} debe tener 0 puntos`);
  }
});

runTest('Partido BLOCKED que contenga accidentalmente marcadores no suma goles ni puntos', () => {
  // Simular escenario anómalo donde homeScore y awayScore están definidos pero el status es BLOCKED
  const contaminatedBlockedMatch: ScheduledMatch = {
    id: 'match_blocked_contaminated',
    leagueId: 'costa_rica',
    round: 1,
    roundName: 'Jornada 1',
    date: '2026-08-01',
    homeTeam: clubA,
    awayTeam: clubB,
    stadium: clubA.stadium,
    competitionType: 'LIGA',
    competitionName: 'Liga Promerica',
    status: 'BLOCKED',
    homeScore: 3, // Accidental o corrupto
    awayScore: 0, // Accidental o corrupto
    blockedReason: 'BLOCKED_INVALID_RATINGS',
    blockedDetails: {
      timestamp: '2026-08-01T15:00:00Z',
      teamWithIssue: 'HOME',
      home: {
        clubId: clubA.id,
        clubName: clubA.name,
        eligibleCount: 11,
        ineligibleCount: 0,
        invalidRatings: [
          {
            playerId: 'player_corrupt_1',
            playerName: 'Corrupt Player',
            invalidRating: 999,
            reason: 'OUT_OF_RANGE_ABOVE_95'
          }
        ]
      }
    }
  };

  const standings = calculateLeagueStandings(testClubs, [contaminatedBlockedMatch]);

  const rowA = standings.find(r => r.club.id === clubA.id)!;
  const rowB = standings.find(r => r.club.id === clubB.id)!;

  assertEqual(rowA.played, 0, 'Club A no debe computar partidos jugados');
  assertEqual(rowA.points, 0, 'Club A no debe sumar 3 puntos del marcador corrupto');
  assertEqual(rowA.gf, 0, 'Club A no debe computar 3 goles');
  assertEqual(rowB.played, 0, 'Club B no debe computar partidos jugados');
  assertEqual(rowB.points, 0, 'Club B no debe computar puntos');
});

// -----------------------------------------------------------------------------
// SECCIÓN 2: MEZCLA CONTROLADA DE PARTIDOS FINISHED Y BLOCKED
// -----------------------------------------------------------------------------
console.log('\x1b[33m2. Mezcla de Partidos FINISHED y BLOCKED en Clasificaciones\x1b[0m');

runTest('Procesamiento exacto de jornada con 1 victoria regular, 1 empate regular y 1 partido bloqueado', () => {
  // Partido 1: Club A 2 - 1 Club B (FINISHED)
  const match1: ScheduledMatch = {
    id: 'm1_finished',
    leagueId: 'costa_rica',
    round: 1,
    roundName: 'Jornada 1',
    date: '2026-08-01',
    homeTeam: clubA,
    awayTeam: clubB,
    stadium: clubA.stadium,
    competitionType: 'LIGA',
    competitionName: 'Liga Promerica',
    status: 'FINISHED',
    homeScore: 2,
    awayScore: 1
  };

  // Partido 2: Club B 1 - 1 Club C (FINISHED)
  const match2: ScheduledMatch = {
    id: 'm2_finished',
    leagueId: 'costa_rica',
    round: 2,
    roundName: 'Jornada 2',
    date: '2026-08-08',
    homeTeam: clubB,
    awayTeam: clubC,
    stadium: clubB.stadium,
    competitionType: 'LIGA',
    competitionName: 'Liga Promerica',
    status: 'FINISHED',
    homeScore: 1,
    awayScore: 1
  };

  // Partido 3: Club C vs Club A (BLOCKED por falta de portero)
  const match3Blocked: ScheduledMatch = {
    id: 'm3_blocked',
    leagueId: 'costa_rica',
    round: 3,
    roundName: 'Jornada 3',
    date: '2026-08-15',
    homeTeam: clubC,
    awayTeam: clubA,
    stadium: clubC.stadium,
    competitionType: 'LIGA',
    competitionName: 'Liga Promerica',
    status: 'BLOCKED',
    blockedReason: 'BLOCKED_NO_GOALKEEPER',
    blockedDetails: {
      timestamp: '2026-08-15T18:00:00Z',
      teamWithIssue: 'HOME',
      home: {
        clubId: clubC.id,
        clubName: clubC.name,
        eligibleCount: 15,
        ineligibleCount: 0,
        goalkeeperCount: 0
      }
    }
  };

  const schedule = [match1, match2, match3Blocked];
  const standings = calculateLeagueStandings(testClubs, schedule);

  // Verificaciones exactas para Club A:
  // Jugó match1 (victoria 2-1) y match3 fue BLOCKED.
  // Totales esperados: Played: 1, W: 1, D: 0, L: 0, GF: 2, GA: 1, GD: +1, Points: 3
  const rowA = standings.find(r => r.club.id === clubA.id)!;
  assertEqual(rowA.played, 1, 'Club A: exactamente 1 partido jugado');
  assertEqual(rowA.won, 1, 'Club A: 1 victoria');
  assertEqual(rowA.drawn, 0, 'Club A: 0 empates');
  assertEqual(rowA.lost, 0, 'Club A: 0 derrotas');
  assertEqual(rowA.gf, 2, 'Club A: 2 goles a favor');
  assertEqual(rowA.ga, 1, 'Club A: 1 gol en contra');
  assertEqual(rowA.gd, 1, 'Club A: +1 diferencia de goles');
  assertEqual(rowA.points, 3, 'Club A: 3 puntos');

  // Verificaciones exactas para Club B:
  // Jugó match1 (derrota 1-2) y match2 (empate 1-1).
  // Totales esperados: Played: 2, W: 0, D: 1, L: 1, GF: 2, GA: 3, GD: -1, Points: 1
  const rowB = standings.find(r => r.club.id === clubB.id)!;
  assertEqual(rowB.played, 2, 'Club B: exactamente 2 partidos jugados');
  assertEqual(rowB.won, 0, 'Club B: 0 victorias');
  assertEqual(rowB.drawn, 1, 'Club B: 1 empate');
  assertEqual(rowB.lost, 1, 'Club B: 1 derrota');
  assertEqual(rowB.gf, 2, 'Club B: 2 goles a favor');
  assertEqual(rowB.ga, 3, 'Club B: 3 goles en contra');
  assertEqual(rowB.gd, -1, 'Club B: -1 diferencia de goles');
  assertEqual(rowB.points, 1, 'Club B: 1 punto');

  // Verificaciones exactas para Club C:
  // Jugó match2 (empate 1-1) y match3 fue BLOCKED.
  // Totales esperados: Played: 1, W: 0, D: 1, L: 0, GF: 1, GA: 1, GD: 0, Points: 1
  const rowC = standings.find(r => r.club.id === clubC.id)!;
  assertEqual(rowC.played, 1, 'Club C: exactamente 1 partido jugado');
  assertEqual(rowC.won, 0, 'Club C: 0 victorias');
  assertEqual(rowC.drawn, 1, 'Club C: 1 empate');
  assertEqual(rowC.lost, 0, 'Club C: 0 derrotas');
  assertEqual(rowC.gf, 1, 'Club C: 1 gol a favor');
  assertEqual(rowC.ga, 1, 'Club C: 1 gol en contra');
  assertEqual(rowC.gd, 0, 'Club C: 0 diferencia de goles');
  assertEqual(rowC.points, 1, 'Club C: 1 punto');

  // Posiciones canónicas:
  // 1º Club A (3 pts)
  // 2º Club C (1 pto, GD: 0)
  // 3º Club B (1 pto, GD: -1)
  assertEqual(standings[0].club.id, clubA.id, 'Posición 1 debe ser Club A');
  assertEqual(standings[0].position, 1, 'Posición 1 asignada');
  assertEqual(standings[1].club.id, clubC.id, 'Posición 2 debe ser Club C por mejor GD que B');
  assertEqual(standings[1].position, 2, 'Posición 2 asignada');
  assertEqual(standings[2].club.id, clubB.id, 'Posición 3 debe ser Club B');
  assertEqual(standings[2].position, 3, 'Posición 3 asignada');
});

// -----------------------------------------------------------------------------
// SECCIÓN 3: COMPATIBILIDAD CON FIXTURES HISTÓRICOS Y DESERIALIZACIÓN
// -----------------------------------------------------------------------------
console.log('\x1b[33m3. Deserialización y Compatibilidad de Fixtures Históricos\x1b[0m');

runTest('Fixture histórico serializado en JSON (con status previas) se deserializa y procesa fielmente', () => {
  // Representación exacta de datos guardados en localStorage antes de añadir 'BLOCKED'
  const serializedLegacyFixtureJson = JSON.stringify([
    {
      id: 'legacy_m1',
      leagueId: 'costa_rica',
      round: 1,
      roundName: 'Jornada 1',
      date: '2026-07-20',
      homeTeam: clubA,
      awayTeam: clubB,
      stadium: clubA.stadium,
      competitionType: 'LIGA',
      competitionName: 'Liga Promerica',
      status: 'FINISHED',
      homeScore: 3,
      awayScore: 0
    },
    {
      id: 'legacy_m2',
      leagueId: 'costa_rica',
      round: 2,
      roundName: 'Jornada 2',
      date: '2026-07-27',
      homeTeam: clubB,
      awayTeam: clubC,
      stadium: clubB.stadium,
      competitionType: 'LIGA',
      competitionName: 'Liga Promerica',
      status: 'POSTPONED',
      wasPostponed: true,
      postponedReason: 'Lluvia torrencial'
    },
    {
      id: 'legacy_m3',
      leagueId: 'costa_rica',
      round: 3,
      roundName: 'Jornada 3',
      date: '2026-08-03',
      homeTeam: clubC,
      awayTeam: clubA,
      stadium: clubC.stadium,
      competitionType: 'LIGA',
      competitionName: 'Liga Promerica',
      status: 'SCHEDULED'
    }
  ]);

  // Deserialización pura (como ocurre en carga de partida guardada)
  const parsedMatches: ScheduledMatch[] = JSON.parse(serializedLegacyFixtureJson);

  assertEqual(parsedMatches.length, 3, 'Deben haberse deserializado 3 partidos');
  assertEqual(parsedMatches[0].status, 'FINISHED', 'El primer partido debe ser FINISHED');
  assertEqual(parsedMatches[1].status, 'POSTPONED', 'El segundo partido debe ser POSTPONED');
  assertEqual(parsedMatches[2].status, 'SCHEDULED', 'El tercer partido debe ser SCHEDULED');

  const standings = calculateLeagueStandings(testClubs, parsedMatches);

  const rowA = standings.find(r => r.club.id === clubA.id)!;
  const rowB = standings.find(r => r.club.id === clubB.id)!;
  const rowC = standings.find(r => r.club.id === clubC.id)!;

  assertEqual(rowA.played, 1, 'Club A jugó 1 partido');
  assertEqual(rowA.points, 3, 'Club A tiene 3 puntos');
  assertEqual(rowB.played, 1, 'Club B jugó 1 partido (derrota)');
  assertEqual(rowB.points, 0, 'Club B tiene 0 puntos');
  assertEqual(rowC.played, 0, 'Club C tiene 0 partidos jugados');
  assertEqual(rowC.points, 0, 'Club C tiene 0 puntos');
});

// -----------------------------------------------------------------------------
// SECCIÓN 4: CONTRATO TIPADO DE DIAGNÓSTICO EN ScheduledMatch
// -----------------------------------------------------------------------------
console.log('\x1b[33m4. Validación de Estructura Tipada para Bloqueos\x1b[0m');

runTest('ScheduledMatch almacena todas las razones canónicas de bloqueo válidas', () => {
  const reasons: CanonicalBlockedReason[] = [
    'BLOCKED_INSUFFICIENT_ROSTER',
    'BLOCKED_INVALID_RATINGS',
    'BLOCKED_INVALID_POSITIONS',
    'BLOCKED_DUPLICATE_IDS',
    'BLOCKED_NO_GOALKEEPER'
  ];

  for (const reason of reasons) {
    const match: ScheduledMatch = {
      id: `match_${reason}`,
      leagueId: 'costa_rica',
      round: 1,
      roundName: 'Jornada 1',
      date: '2026-08-01',
      homeTeam: clubA,
      awayTeam: clubB,
      stadium: clubA.stadium,
      competitionType: 'LIGA',
      competitionName: 'Liga Promerica',
      status: 'BLOCKED',
      blockedReason: reason,
      blockedDetails: {
        timestamp: new Date().toISOString(),
        teamWithIssue: 'HOME',
        home: {
          clubId: clubA.id,
          clubName: clubA.name,
          eligibleCount: 8,
          ineligibleCount: 3,
          duplicateIds: reason === 'BLOCKED_DUPLICATE_IDS' ? ['dup_1', 'dup_2'] : undefined,
          invalidRatings: reason === 'BLOCKED_INVALID_RATINGS' ? [
            { playerId: 'p1', playerName: 'Player 1', invalidRating: 25, reason: 'OUT_OF_RANGE_BELOW_35' }
          ] : undefined,
          invalidPositions: reason === 'BLOCKED_INVALID_POSITIONS' ? [
            { playerId: 'p2', playerName: 'Player 2', invalidPosition: 'STRIKER', reason: 'NOT_A_VALID_POSITION' }
          ] : undefined
        }
      }
    };

    assertEqual(match.status, 'BLOCKED', `Status debe ser BLOCKED para ${reason}`);
    assertEqual(match.blockedReason, reason, `blockedReason coincide con ${reason}`);
    assert(match.blockedDetails !== undefined, 'blockedDetails existe');
    assertEqual(match.homeScore, undefined, 'homeScore debe ser undefined');
    assertEqual(match.awayScore, undefined, 'awayScore debe ser undefined');
  }
});

console.log('\x1b[34m====================================================\x1b[0m');
console.log(`\x1b[32mRESUMEN: ${testsPassed} pruebas superadas, 0 fallidas\x1b[0m`);
console.log('\x1b[34m====================================================\x1b[0m');
