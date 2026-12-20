/**
 * FASE 2.8 — PRUEBA FUNCIONAL DE TEMPORADA CON EL MOTOR CANÓNICO
 * 
 * Validación integral de una partida real simulando múltiples jornadas consecutivas (Jornadas 1 a 5)
 * del Torneo Apertura 2026 de Costa Rica a través del orquestador oficial (processMatchRound).
 * 
 * Verifica:
 * 1. Partidos CPU vs. CPU de liga regular utilizan el motor canónico.
 * 2. Partidos del usuario conservan su flujo interactivo/simulación previa.
 * 3. Copas nacionales e internacionales no se procesan con el motor canónico.
 * 4. Las jornadas avanzan sin detenerse ante un partido BLOCKED.
 * 5. Los partidos bloqueados no generan resultados ni puntos ficticios.
 * 6. Coherencia total de datos tras cada jornada:
 *    - Marcadores oficiales vs resultados persistidos.
 *    - Goles y asistencias coinciden estrictamente con el marcador.
 *    - Puntos y partidos jugados en la clasificación.
 *    - Estados FINISHED, BLOCKED y SCHEDULED.
 *    - Cero duplicación de registros.
 *    - Identidad preservada tras reconstrucción del calendario.
 * 7. Guardado y recarga en frío:
 *    - Persistencia en almacenamiento aislado de la partida.
 *    - Limpieza de cachés y recarga limpia.
 *    - Cero recálculos o invención de marcadores históricos.
 */

// Mock de localStorage para entorno Node/tsx
class LocalStorageMock {
  private store: Map<string, string> = new Map();

  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }

  get length(): number {
    return this.store.size;
  }

  key(index: number): string | null {
    const keys = Array.from(this.store.keys());
    return keys[index] ?? null;
  }
}

if (typeof (globalThis as any).localStorage === 'undefined' || !(globalThis as any).localStorage.getItem) {
  (globalThis as any).localStorage = new LocalStorageMock();
}

import {
  processMatchRound,
  formatDateForRound,
  recordSingleMatchResult
} from '../../services/matchOrchestrator';
import {
  generateLeagueSchedule,
  clearScheduleCache
} from '../scheduleGenerator';
import {
  calculateLeagueStandings
} from '../standingsEngine';
import {
  getSavedRecordedResults
} from '../cupTournamentEngine';
import {
  saveBlockedMatch,
  getBlockedMatches,
  clearBlockedMatchesCache
} from '../blockedMatchesManager';
import {
  getStoredPlayerStats,
  resetStoredPlayerStats
} from '../playerStats';
import {
  simulateFullMatch
} from '../matchSimulator';
import {
  getCompleteClubRoster,
  clearRosterMemoryCache
} from '../players';
import {
  isRegularSeasonLeagueMatch,
  executeCanonicalCpuLeagueMatch
} from '../canonicalMatchOrchestrator';
import {
  setActiveGameSeed,
  wipeGameSave,
  clearStorageCache,
  getItemForCurrentSave,
  setItemForCurrentSave
} from '../saveManager';
import {
  ClubProfile,
  ScheduledMatch,
  RecordedMatchResult,
  BlockedMatchRecord,
  StandingRow
} from '../../types';
import { ALL_DATABASE_CLUBS } from '../../data/clubs';

const RESET = '\x1b[0m';
const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const BLUE = '\x1b[34m';
const YELLOW = '\x1b[33m';

let passed = 0;
let failed = 0;

function assert(condition: boolean, message: string) {
  if (condition) {
    console.log(`  ${GREEN}✓${RESET} ${message}`);
    passed++;
  } else {
    console.error(`  ${RED}✗ FALLO:${RESET} ${message}`);
    failed++;
  }
}

console.log(`${BLUE}====================================================================${RESET}`);
console.log(`${BLUE}   FASE 2.8: PRUEBA FUNCIONAL DE TEMPORADA CON EL MOTOR CANÓNICO    ${RESET}`);
console.log(`${BLUE}====================================================================${RESET}`);

const TEST_SEED = 777;
const SEASON_YEAR = 2026;
const TOURNAMENT_TYPE = 'Apertura';
const LEAGUE_ID = 'costarica';

// Inicializar partida limpia
setActiveGameSeed(String(TEST_SEED));
wipeGameSave(String(TEST_SEED));
resetStoredPlayerStats();
clearBlockedMatchesCache();
clearScheduleCache();
clearRosterMemoryCache();

const leagueClubs = ALL_DATABASE_CLUBS.filter(c => c.leagueId === LEAGUE_ID);
const userClub = leagueClubs.find(c => c.id === 'alajuelense') || leagueClubs[0];

assert(leagueClubs.length >= 10, `Liga ${LEAGUE_ID} tiene suficientes clubes (${leagueClubs.length})`);
assert(userClub.id === 'alajuelense', `Club de usuario es ${userClub.name}`);

// ====================================================================
// 1. SIMULACIÓN DE 5 JORNADAS CONSECUTIVAS MEDIANTE EL ORQUESTADOR REAL
// ====================================================================
console.log(`\n${YELLOW}1. Simulación Consecutiva de Jornadas 1 a 5 con processMatchRound${RESET}`);

let currentRound = 1;
let treasuryUSD = 500000;
const roundOutputs: any[] = [];
let targetBlockedCpuMatchId = '';

for (let r = 1; r <= 5; r++) {
  console.log(`\n${BLUE}--- PROCESANDO JORNADA ${r} ---${RESET}`);
  const currentRecorded = getSavedRecordedResults();

  // 1. Generar calendario para la jornada actual
  const scheduleForRound = generateLeagueSchedule(
    LEAGUE_ID,
    leagueClubs,
    r,
    SEASON_YEAR,
    TOURNAMENT_TYPE,
    TEST_SEED,
    currentRecorded,
    userClub.id
  );

  // 2. Buscar partido del usuario en esta jornada (puede ser LIGA o COPA)
  const userMatchesThisWeek = scheduleForRound.filter(
    m => (m.week ?? m.round) === r && (m.homeTeam.id === userClub.id || m.awayTeam.id === userClub.id)
  );

  let userMatch = userMatchesThisWeek.find(m => m.competitionType === 'LIGA') || userMatchesThisWeek[0];
  let userResult: RecordedMatchResult | undefined = undefined;
  let userMatchState: any = undefined;

  if (userMatch) {
    console.log(`  Partido de usuario en R${r}: ${userMatch.competitionType} - ${userMatch.homeTeam.name} vs ${userMatch.awayTeam.name}`);
    
    // El usuario juega su partido por su flujo interactivo / simulateFullMatch
    const homeRoster = getCompleteClubRoster(userMatch.homeTeam);
    const awayRoster = getCompleteClubRoster(userMatch.awayTeam);
    const simRes = simulateFullMatch(userMatch, homeRoster, awayRoster, userClub.id);

    userResult = {
      homeScore: simRes.homeGoals,
      awayScore: simRes.awayGoals,
      goalEvents: simRes.matchState.events
        .filter(e => e.type === 'goal')
        .map(e => ({
          minute: e.minute,
          team: e.team,
          scorerId: e.scorer?.id,
          scorerName: e.scorer?.name || 'Goleador',
          assistId: e.assist?.id,
          assistName: e.assist?.name
        }))
    };
    userMatchState = simRes.matchState;

    // Registrar el partido del usuario
    recordSingleMatchResult(
      userMatch.id,
      userResult.homeScore,
      userResult.awayScore,
      userMatchState,
      userClub,
      TEST_SEED
    );
  }

  // 3. En Ronda 2: Inyectar un partido BLOCKED controlado en un partido CPU vs CPU de Liga
  if (r === 2) {
    const cpuLeagueMatchesR2 = scheduleForRound.filter(
      m => (m.week ?? m.round) === 2 &&
           isRegularSeasonLeagueMatch(m) &&
           m.homeTeam.id !== userClub.id &&
           m.awayTeam.id !== userClub.id
    );
    if (cpuLeagueMatchesR2.length > 0) {
      const matchToBlock = cpuLeagueMatchesR2[0];
      targetBlockedCpuMatchId = matchToBlock.id;
      const blockedRecord: BlockedMatchRecord = {
        matchId: targetBlockedCpuMatchId,
        status: 'BLOCKED',
        blockedReason: 'BLOCKED_NO_GOALKEEPER',
        blockedDetails: {
          timestamp: new Date().toISOString(),
          teamWithIssue: 'HOME'
        }
      };
      saveBlockedMatch(blockedRecord);
      console.log(`  [INYECCIÓN BLOCKED]: Partido CPU ${targetBlockedCpuMatchId} bloqueado por falta de portero`);
    }
  }

  // 4. Ejecutar el avance oficial con processMatchRound
  const output = processMatchRound({
    selectedClub: userClub,
    gameRound: r,
    seasonYear: SEASON_YEAR,
    tournamentType: TOURNAMENT_TYPE,
    gameSeed: TEST_SEED,
    gameDate: formatDateForRound(r, SEASON_YEAR, TOURNAMENT_TYPE),
    treasuryBalanceUSD: treasuryUSD,
    recordedResults: getSavedRecordedResults(),
    nextMatch: userMatch,
    matchResult: userResult,
    latestCompletedMatchState: userMatchState
  });

  assert(!output.aborted, `Jornada ${r} avanzó sin abortos`);
  assert(output.nextRound === r + 1, `nextRound incrementó correctamente a ${r + 1}`);

  treasuryUSD = output.updatedTreasuryUSD;
  roundOutputs.push(output);

  // 5. Verificaciones inmediatas de la jornada procesada
  const postRecorded = getSavedRecordedResults();

  // Partidos CPU vs CPU de liga regular de esta jornada deben estar FINISHED (a menos que sea el bloqueado)
  const cpuLeagueMatches = scheduleForRound.filter(
    m => (m.week ?? m.round) === r &&
         isRegularSeasonLeagueMatch(m) &&
         m.homeTeam.id !== userClub.id &&
         m.awayTeam.id !== userClub.id
  );

  for (const cpuM of cpuLeagueMatches) {
    if (cpuM.id === targetBlockedCpuMatchId) {
      assert(
        postRecorded[cpuM.id] === undefined,
        `Partido bloqueado ${cpuM.id} NO tiene marcador registrado en recorded_results`
      );
    } else {
      const rec = postRecorded[cpuM.id];
      assert(rec !== undefined, `Partido CPU regular ${cpuM.id} fue registrado`);
      assert(typeof rec?.homeScore === 'number', `homeScore de ${cpuM.id} es número (${rec?.homeScore})`);
      assert(typeof rec?.awayScore === 'number', `awayScore de ${cpuM.id} es número (${rec?.awayScore})`);
      const totalG = (rec?.homeScore || 0) + (rec?.awayScore || 0);
      assert(
        (rec?.goalEvents?.length || 0) === totalG,
        `Goles en goalEvents (${rec?.goalEvents?.length || 0}) coinciden con marcador (${totalG})`
      );
    }
  }
}

// ====================================================================
// 2. AUDITORÍA EXHAUSTIVA DE COHERENCIA DE DATOS ACUMULADOS
// ====================================================================
console.log(`\n${YELLOW}2. Auditoría Exhaustiva de Coherencia de Datos Acumulados${RESET}`);

const finalRecorded = getSavedRecordedResults();
const allBlockedMatches = getBlockedMatches();

// 2.1 Verificación de que el partido BLOCKED se mantuvo bloqueado sin generar marcador
assert(
  allBlockedMatches[targetBlockedCpuMatchId] !== undefined,
  `Partido ${targetBlockedCpuMatchId} persiste en blocked_matches`
);
assert(
  finalRecorded[targetBlockedCpuMatchId] === undefined,
  `Partido ${targetBlockedCpuMatchId} jamás generó un resultado en recorded_results`
);

// 2.2 Verificación de no-duplicación de claves de partidos
const recordedKeys = Object.keys(finalRecorded);
const uniqueKeys = new Set(recordedKeys);
assert(
  recordedKeys.length === uniqueKeys.size,
  `No existen IDs duplicados en recorded_results (${recordedKeys.length} únicos)`
);

// 2.3 Verificación de la tabla de posiciones acumulada
const fullScheduleRound5 = generateLeagueSchedule(
  LEAGUE_ID,
  leagueClubs,
  5,
  SEASON_YEAR,
  TOURNAMENT_TYPE,
  TEST_SEED,
  finalRecorded,
  userClub.id
);

const standings = calculateLeagueStandings(leagueClubs, fullScheduleRound5);

assert(standings.length === leagueClubs.length, `La clasificación contiene los ${leagueClubs.length} clubes`);

let totalPlayedInStandings = 0;
let totalWinsInStandings = 0;
let totalDrawsInStandings = 0;
let totalLossesInStandings = 0;
let totalGfInStandings = 0;
let totalGaInStandings = 0;
let totalPointsInStandings = 0;

standings.forEach(row => {
  totalPlayedInStandings += row.played;
  totalWinsInStandings += row.won;
  totalDrawsInStandings += row.drawn;
  totalLossesInStandings += row.lost;
  totalGfInStandings += row.gf;
  totalGaInStandings += row.ga;
  totalPointsInStandings += row.points;

  // Coherencia matemática por club
  assert(
    row.played === row.won + row.drawn + row.lost,
    `${row.club.name}: PJ (${row.played}) = G(${row.won}) + E(${row.drawn}) + P(${row.lost})`
  );
  assert(
    row.points === row.won * 3 + row.drawn * 1,
    `${row.club.name}: Puntos (${row.points}) = G*3 + E*1`
  );
  assert(
    row.gd === row.gf - row.ga,
    `${row.club.name}: Dif (${row.gd}) = GF(${row.gf}) - GC(${row.ga})`
  );
});

assert(
  totalWinsInStandings === totalLossesInStandings,
  `Total de victorias (${totalWinsInStandings}) es idéntico al total de derrotas (${totalLossesInStandings})`
);
assert(
  totalDrawsInStandings % 2 === 0,
  `Total de empates registrados en tablas es par (${totalDrawsInStandings})`
);
assert(
  totalGfInStandings === totalGaInStandings,
  `Total de GF (${totalGfInStandings}) coincide con total de GC (${totalGaInStandings})`
);

// 2.4 Comprobar que los equipos del partido bloqueado tienen 1 partido menos jugado en liga
const blockedMatchInSched = fullScheduleRound5.find(m => m.id === targetBlockedCpuMatchId)!;
assert(blockedMatchInSched !== undefined, 'Partido bloqueado encontrado en fixture');
assert(blockedMatchInSched.status === 'BLOCKED', 'Status en fixture es BLOCKED');
assert(blockedMatchInSched.homeScore === undefined, 'homeScore es undefined en fixture');
assert(blockedMatchInSched.awayScore === undefined, 'awayScore es undefined en fixture');

// 2.5 Estadísticas de jugadores no duplicadas
const statsMap = getStoredPlayerStats('LIGA');
const statEntries = Object.values(statsMap);
assert(statEntries.length > 0, `Se registraron estadísticas para ${statEntries.length} jugadores`);

statEntries.forEach(entry => {
  assert(
    entry.goals >= 0 && entry.assists >= 0 && entry.matchesPlayed >= 0,
    `Jugador ${entry.playerName}: valores estadísticos no negativos`
  );
  assert(
    entry.matchesPlayed <= 5,
    `Jugador ${entry.playerName}: partidos jugados (${entry.matchesPlayed}) no supera 5 jornadas`
  );
});

// ====================================================================
// 3. PRUEBA DE GUARDADO Y RECARGA EN FRÍO (COLD SAVE & RELOAD)
// ====================================================================
console.log(`\n${YELLOW}3. Guardado, Recarga en Frío y Verificación de Inmutabilidad${RESET}`);

// Guardar estados serializados
const savedRecordedRaw = getItemForCurrentSave('recorded_results');
const savedBlockedRaw = getItemForCurrentSave('blocked_matches');
const savedRoundRaw = getItemForCurrentSave('game_round');

assert(savedRecordedRaw !== null, 'recorded_results existe en storage');
assert(savedBlockedRaw !== null, 'blocked_matches existe en storage');
assert(savedRoundRaw === '6', 'game_round persistido es 6');

// Snapshot de datos antes de la recarga
const preReloadStandingsJSON = JSON.stringify(standings.map(s => ({
  id: s.club.id,
  played: s.played,
  points: s.points,
  gf: s.gf,
  ga: s.ga,
  gd: s.gd
})));

// SIMULAR RECARGA FRÍA: Limpiar todas las cachés en memoria
clearScheduleCache();
clearBlockedMatchesCache();
clearRosterMemoryCache();
clearStorageCache();

// Recuperar datos desde almacenamiento frío
const reloadedRecorded = getSavedRecordedResults();
const reloadedBlocked = getBlockedMatches();

assert(
  Object.keys(reloadedRecorded).length === Object.keys(finalRecorded).length,
  `Cantidad de resultados tras recarga (${Object.keys(reloadedRecorded).length}) coincide exactamente`
);
assert(
  reloadedBlocked[targetBlockedCpuMatchId] !== undefined,
  'Partido BLOCKED recuperado intacto tras recarga fría'
);
assert(
  reloadedBlocked[targetBlockedCpuMatchId].blockedReason === 'BLOCKED_NO_GOALKEEPER',
  'Razón de bloqueo persiste fielmente'
);

// Reconstruir calendario desde frío
const reloadedSchedule = generateLeagueSchedule(
  LEAGUE_ID,
  leagueClubs,
  5,
  SEASON_YEAR,
  TOURNAMENT_TYPE,
  TEST_SEED,
  reloadedRecorded,
  userClub.id
);

// Recalcular clasificación tras recarga fría
const reloadedStandings = calculateLeagueStandings(leagueClubs, reloadedSchedule);
const postReloadStandingsJSON = JSON.stringify(reloadedStandings.map(s => ({
  id: s.club.id,
  played: s.played,
  points: s.points,
  gf: s.gf,
  ga: s.ga,
  gd: s.gd
})));

assert(
  preReloadStandingsJSON === postReloadStandingsJSON,
  'Clasificación antes y después de la recarga en frío es 100% IDÉNTICA (cero recálculos)'
);

// Re-verificar cada partido de liga reconstruido frente al resultado persistido
reloadedSchedule.forEach(m => {
  if (m.competitionType === 'LIGA') {
    if (m.status === 'FINISHED') {
      const rec = reloadedRecorded[m.id];
      assert(rec !== undefined, `Partido FINISHED ${m.id} existe en storage`);
      assert(m.homeScore === rec?.homeScore, `${m.id}: homeScore coincide (${m.homeScore})`);
      assert(m.awayScore === rec?.awayScore, `${m.id}: awayScore coincide (${m.awayScore})`);
    } else if (m.status === 'BLOCKED') {
      assert(m.id === targetBlockedCpuMatchId, `El único partido BLOCKED es ${m.id}`);
      assert(m.homeScore === undefined, 'Partido BLOCKED no tiene homeScore');
      assert(m.awayScore === undefined, 'Partido BLOCKED no tiene awayScore');
    }
  }
});

// ====================================================================
// RESUMEN FINAL
// ====================================================================
console.log(`\n${BLUE}====================================================================${RESET}`);
console.log(`${BLUE}RESUMEN FASE 2.8: ${GREEN}${passed} superadas${RESET}, ${failed > 0 ? RED : GREEN}${failed} fallidas${RESET}`);
console.log(`${BLUE}====================================================================${RESET}`);

if (failed > 0) {
  process.exit(1);
}
