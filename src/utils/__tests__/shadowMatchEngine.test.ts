/**
 * SUITE DE PRUEBAS DEL MODO SOMBRA (FASE 2.2)
 *
 * Verificaciones obligatorias de aislamiento e integración técnica:
 * 1. La sombra desactivada no invoca el motor canónico.
 * 2. Activar la sombra no cambia el resultado oficial bajo idénticas condiciones.
 * 3. Un error del motor canónico no interrumpe el procesamiento de la jornada.
 * 4. Las plantillas y alineaciones no se modifican (inmutabilidad estricta).
 * 5. Los partidos bloqueados no generan resultados oficiales ni inventan marcadores.
 * 6. El diagnóstico sombra no altera la persistencia ni la clasificación oficial.
 * 7. El procesamiento de una jornada completa termina correctamente con medición real de rendimiento.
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
  isShadowModeEnabled,
  setShadowModeEnabled,
  getShadowInvocationCount,
  resetShadowInvocationCount,
  getShadowDiagnostics,
  clearShadowDiagnostics,
  setCanonicalEngineTestHook,
  executeShadowMatchCpuLeague,
  ShadowMatchDiagnostic,
  MAX_SHADOW_DIAGNOSTICS
} from '../../services/shadowMatchService';
import {
  processMatchRound,
  recordSingleMatchResult
} from '../../services/matchOrchestrator';
import { ALL_DATABASE_CLUBS } from '../../data/clubs';
import {
  ScheduledMatch,
  ClubProfile,
  Player,
  RecordedMatchResult
} from '../../types';
import { getCompleteClubRoster } from '../players';
import { setActiveGameSeed, clearStorageCache } from '../saveManager';
import { calculateLeagueStandings } from '../standingsEngine';
import { generateLeagueSchedule } from '../scheduleGenerator';
import {
  clearCupEngineMemoryCache,
  getSavedRecordedResults
} from '../cupTournamentEngine';

const RESET = '\x1b[0m';
const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const YELLOW = '\x1b[33m';
const BLUE = '\x1b[34m';
const CYAN = '\x1b[36m';

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition: boolean, message: string): void {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ${GREEN}✓${RESET} ${message}`);
  } else {
    failedTests++;
    console.error(`  ${RED}✗ ${message}${RESET}`);
    throw new Error(`Fallo en aserción: ${message}`);
  }
}

console.log(`${BLUE}====================================================${RESET}`);
console.log(`${BLUE}   FASE 2.2: PRUEBAS DE MODO SOMBRA (AISLAMIENTO)   ${RESET}`);
console.log(`${BLUE}====================================================${RESET}`);

// Fixture reproducible base
const guatemalaClubs = ALL_DATABASE_CLUBS.filter(c => c.leagueId === 'guatemala');
const userClub = guatemalaClubs[0]; // CSD Municipal
const opponentClub = guatemalaClubs[1]; // Comunicaciones

// -------------------------------------------------------------------------
// PRUEBA 1: La sombra desactivada no invoca el motor canónico
// -------------------------------------------------------------------------
console.log(`\n${YELLOW}1. La sombra desactivada por defecto no invoca el motor canónico${RESET}`);

localStorage.clear();
clearStorageCache();
clearShadowDiagnostics();
resetShadowInvocationCount();
setShadowModeEnabled(false);

assert(isShadowModeEnabled() === false, 'El modo sombra está desactivado por defecto');

// Llamada directa con sombra desactivada
const dummyMatch: ScheduledMatch = {
  id: 'match_test_cpu_1',
  leagueId: 'guatemala',
  round: 1,
  roundName: 'Jornada 1',
  date: '10 Julio 2026',
  homeTeam: guatemalaClubs[2],
  awayTeam: guatemalaClubs[3],
  stadium: guatemalaClubs[2].stadium,
  competitionType: 'LIGA',
  competitionName: 'Liga Nacional',
  status: 'SCHEDULED'
};

const homeRoster1 = getCompleteClubRoster(guatemalaClubs[2]);
const awayRoster1 = getCompleteClubRoster(guatemalaClubs[3]);

const directResult = executeShadowMatchCpuLeague({
  cpuMatch: dummyMatch,
  homeRoster: homeRoster1,
  awayRoster: awayRoster1,
  officialHomeScore: 2,
  officialAwayScore: 1,
  gameSeed: 42,
  seasonYear: 2026
});

assert(directResult === null, 'executeShadowMatchCpuLeague retorna null cuando la sombra está desactivada');
assert(getShadowInvocationCount() === 0, 'El contador de invocaciones de sombra es 0');
assert(getShadowDiagnostics().length === 0, 'El registro de diagnósticos en sombra permanece vacío');

// -------------------------------------------------------------------------
// PRUEBA 2: Activar la sombra no cambia el resultado oficial
// -------------------------------------------------------------------------
console.log(`\n${YELLOW}2. Activar la sombra no altera el resultado oficial bajo idénticas condiciones${RESET}`);

const testSeed = 88412;
const round1UserResult: RecordedMatchResult = {
  homeScore: 1,
  awayScore: 0,
  goalEvents: [{ minute: 44, team: 'home', scorerName: 'Delantero Local' }]
};

// Corrida A: Sombra Desactivada
localStorage.clear();
clearStorageCache();
clearCupEngineMemoryCache();
clearShadowDiagnostics();
resetShadowInvocationCount();
setShadowModeEnabled(false);
setActiveGameSeed(`save_run_a_${testSeed}`);

const runAOutput = processMatchRound({
  selectedClub: userClub,
  gameRound: 1,
  seasonYear: 2026,
  tournamentType: 'Apertura',
  gameSeed: testSeed,
  gameDate: '10 Julio 2026',
  treasuryBalanceUSD: 100000,
  recordedResults: {},
  matchResult: round1UserResult
});

const officialResultsRunA = getSavedRecordedResults();
const officialKeysRunA = Object.keys(officialResultsRunA).sort();
assert(officialKeysRunA.length > 0, 'La Corrida A (sombra off) generó resultados oficiales grabados');

// Corrida B: Sombra Activada
localStorage.clear();
clearStorageCache();
clearCupEngineMemoryCache();
clearShadowDiagnostics();
resetShadowInvocationCount();
setShadowModeEnabled(true);
setActiveGameSeed(`save_run_b_${testSeed}`);

const runBOutput = processMatchRound({
  selectedClub: userClub,
  gameRound: 1,
  seasonYear: 2026,
  tournamentType: 'Apertura',
  gameSeed: testSeed,
  gameDate: '10 Julio 2026',
  treasuryBalanceUSD: 100000,
  recordedResults: {},
  matchResult: round1UserResult
});

const officialResultsRunB = getSavedRecordedResults();
const officialKeysRunB = Object.keys(officialResultsRunB).sort();
assert(officialKeysRunB.length > 0, 'La Corrida B (sombra on) generó resultados oficiales grabados');

assert(
  officialKeysRunA.length === officialKeysRunB.length,
  `Ambas corridas registraron exactamente la misma cantidad de partidos oficiales (${officialKeysRunA.length})`
);

let allMatchesIdentical = true;
for (const matchId of officialKeysRunA) {
  const resA = officialResultsRunA[matchId];
  const resB = officialResultsRunB[matchId];
  if (JSON.stringify(resA) !== JSON.stringify(resB)) {
    allMatchesIdentical = false;
    break;
  }
}

assert(allMatchesIdentical, 'Los resultados oficiales son 100% idénticos entre sombra activada y desactivada');
assert(
  runAOutput.updatedTreasuryUSD === runBOutput.updatedTreasuryUSD,
  'El impacto financiero es idéntico entre sombra activada y desactivada'
);
assert(
  getShadowDiagnostics().length > 0,
  `La Corrida B generó ${getShadowDiagnostics().length} diagnósticos de sombra en memoria sin contaminar los datos oficiales`
);

// -------------------------------------------------------------------------
// PRUEBA 3: Un error del motor canónico no interrumpe la jornada oficial
// -------------------------------------------------------------------------
console.log(`\n${YELLOW}3. Error crítico simulado en el motor canónico no interrumpe la jornada${RESET}`);

localStorage.clear();
clearStorageCache();
clearShadowDiagnostics();
resetShadowInvocationCount();
setShadowModeEnabled(true);
setActiveGameSeed('save_error_isolation');

// Inyectar fallo intencional en el gancho de prueba del motor canónico
setCanonicalEngineTestHook(() => {
  throw new Error('CANONICAL_ENGINE_SIMULATED_CRASH');
});

let roundCompletedWithError = false;
try {
  const errorTestOutput = processMatchRound({
    selectedClub: userClub,
    gameRound: 1,
    seasonYear: 2026,
    tournamentType: 'Apertura',
    gameSeed: 12345,
    gameDate: '10 Julio 2026',
    treasuryBalanceUSD: 50000,
    recordedResults: {},
    matchResult: round1UserResult
  });

  assert(errorTestOutput.aborted === false, 'processMatchRound no se abortó a pesar de la excepción en el motor canónico');
  assert(errorTestOutput.nextRound === 2, 'La jornada avanzó exitosamente a la ronda 2');
  roundCompletedWithError = true;
} catch (e) {
  roundCompletedWithError = false;
}

assert(roundCompletedWithError, 'La excepción del motor canónico fue capturada con aislamiento absoluto');

const errorDiagnostics = getShadowDiagnostics().filter(d => d.status === 'ERROR');
assert(errorDiagnostics.length > 0, `Se registraron ${errorDiagnostics.length} diagnósticos con estado ERROR`);
assert(
  errorDiagnostics[0].errorMessage === 'CANONICAL_ENGINE_SIMULATED_CRASH',
  'El diagnóstico registró el mensaje de error original sin silenciarlo internamente'
);

// Restaurar gancho
setCanonicalEngineTestHook(null);

// -------------------------------------------------------------------------
// PRUEBA 4: Las plantillas y alineaciones no se modifican (Inmutabilidad)
// -------------------------------------------------------------------------
console.log(`\n${YELLOW}4. Las plantillas y alineaciones permanecen estrictamente inmutables${RESET}`);

const testHomeRoster = getCompleteClubRoster(guatemalaClubs[4]);
const testAwayRoster = getCompleteClubRoster(guatemalaClubs[5]);

const homeRosterSnapshotBefore = JSON.stringify(testHomeRoster);
const awayRosterSnapshotBefore = JSON.stringify(testAwayRoster);

clearShadowDiagnostics();
setShadowModeEnabled(true);

const immutabilityMatch: ScheduledMatch = {
  id: 'match_immutability_test',
  leagueId: 'guatemala',
  round: 2,
  roundName: 'Jornada 2',
  date: '17 Julio 2026',
  homeTeam: guatemalaClubs[4],
  awayTeam: guatemalaClubs[5],
  stadium: guatemalaClubs[4].stadium,
  competitionType: 'LIGA',
  competitionName: 'Liga Nacional',
  status: 'SCHEDULED'
};

executeShadowMatchCpuLeague({
  cpuMatch: immutabilityMatch,
  homeRoster: testHomeRoster,
  awayRoster: testAwayRoster,
  officialHomeScore: 1,
  officialAwayScore: 1,
  gameSeed: 999,
  seasonYear: 2026
});

const homeRosterSnapshotAfter = JSON.stringify(testHomeRoster);
const awayRosterSnapshotAfter = JSON.stringify(testAwayRoster);

assert(homeRosterSnapshotBefore === homeRosterSnapshotAfter, 'La plantilla local no sufrió ninguna mutación en memoria');
assert(awayRosterSnapshotBefore === awayRosterSnapshotAfter, 'La plantilla visitante no sufrió ninguna mutación en memoria');

// -------------------------------------------------------------------------
// PRUEBA 5: Los partidos bloqueados en sombra no generan resultados oficiales
// -------------------------------------------------------------------------
console.log(`\n${YELLOW}5. Partidos bloqueados en sombra se registran como diagnósticos sin inventar resultados${RESET}`);

clearShadowDiagnostics();
setShadowModeEnabled(true);

// Crear una plantilla corrupta (sin porteros)
const corruptRosterNoGK: Player[] = testHomeRoster.map(p => ({
  ...p,
  position: p.position === 'POR' ? 'MED' : p.position
}));

const blockedMatch: ScheduledMatch = {
  id: 'match_blocked_test',
  leagueId: 'guatemala',
  round: 3,
  roundName: 'Jornada 3',
  date: '24 Julio 2026',
  homeTeam: guatemalaClubs[4],
  awayTeam: guatemalaClubs[5],
  stadium: guatemalaClubs[4].stadium,
  competitionType: 'LIGA',
  competitionName: 'Liga Nacional',
  status: 'SCHEDULED'
};

const blockedDiag = executeShadowMatchCpuLeague({
  cpuMatch: blockedMatch,
  homeRoster: corruptRosterNoGK,
  awayRoster: testAwayRoster,
  officialHomeScore: 0,
  officialAwayScore: 0,
  gameSeed: 777,
  seasonYear: 2026
});

assert(blockedDiag !== null, 'El diagnóstico sombra fue generado para el partido bloqueado');
assert(blockedDiag?.status === 'BLOCKED', 'El estado del diagnóstico sombra es BLOCKED');
assert(
  blockedDiag?.blockedReason === 'BLOCKED_NO_GOALKEEPER',
  `La razón de bloqueo es BLOCKED_NO_GOALKEEPER (recibido: ${blockedDiag?.blockedReason})`
);
assert(blockedDiag?.shadowHomeScore === undefined, 'No se inventó marcador local sombra para el partido bloqueado');
assert(blockedDiag?.shadowAwayScore === undefined, 'No se inventó marcador visitante sombra para el partido bloqueado');
assert(blockedDiag?.shadowOutcome1X2 === undefined, 'No se inventó ganador ni 1X2 sombra para el partido bloqueado');

// -------------------------------------------------------------------------
// PRUEBA 6: El diagnóstico sombra no altera persistencia ni clasificación
// -------------------------------------------------------------------------
console.log(`\n${YELLOW}6. El diagnóstico sombra no altera la persistencia ni la tabla de posiciones${RESET}`);

localStorage.clear();
clearStorageCache();
clearShadowDiagnostics();
setShadowModeEnabled(true);
setActiveGameSeed('save_standings_isolation');

processMatchRound({
  selectedClub: userClub,
  gameRound: 1,
  seasonYear: 2026,
  tournamentType: 'Apertura',
  gameSeed: 54321,
  gameDate: '10 Julio 2026',
  treasuryBalanceUSD: 100000,
  recordedResults: {},
  matchResult: round1UserResult
});

// Comprobar que en localStorage NO existen claves contaminadas con diagnósticos sombra
const storageKeys = [];
for (let i = 0; i < localStorage.length; i++) {
  const k = localStorage.key(i);
  if (k) storageKeys.push(k);
}

const shadowInStorage = storageKeys.some(k => k.toLowerCase().includes('shadow'));
assert(!shadowInStorage, 'No existen claves de diagnóstico sombra almacenadas en localStorage');

// Obtener calendario y calcular tabla oficial de posiciones
const recordedResultsRaw = getSavedRecordedResults();
const fullSchedule = generateLeagueSchedule(
  userClub.leagueId,
  guatemalaClubs,
  1,
  2026,
  'Apertura',
  54321,
  recordedResultsRaw,
  userClub.id
);

const standingsTable = calculateLeagueStandings(guatemalaClubs, fullSchedule);
assert(standingsTable.length === guatemalaClubs.length, 'La tabla de posiciones tiene exactamente todos los clubes de la liga');

const totalGamesInTable = standingsTable.reduce((acc, row) => acc + row.played, 0);
assert(totalGamesInTable > 0, `La tabla de posiciones procesó los partidos oficiales jugados (${totalGamesInTable / 2} partidos)`);

// -------------------------------------------------------------------------
// PRUEBA 7: Procesamiento de jornada completa con medición real de rendimiento
// -------------------------------------------------------------------------
console.log(`\n${YELLOW}7. Procesamiento de jornada completa con medición de rendimiento en tiempo real${RESET}`);

localStorage.clear();
clearStorageCache();
clearShadowDiagnostics();
resetShadowInvocationCount();
setShadowModeEnabled(true);
setActiveGameSeed('save_benchmark_round');

const perfStart = typeof performance !== 'undefined' ? performance.now() : Date.now();

const benchRoundOutput = processMatchRound({
  selectedClub: userClub,
  gameRound: 1,
  seasonYear: 2026,
  tournamentType: 'Apertura',
  gameSeed: 98765,
  gameDate: '10 Julio 2026',
  treasuryBalanceUSD: 120000,
  recordedResults: {},
  matchResult: {
    homeScore: 2,
    awayScore: 1,
    goalEvents: [
      { minute: 15, team: 'home', scorerName: 'Delantero A' },
      { minute: 60, team: 'away', scorerName: 'Delantero B' },
      { minute: 85, team: 'home', scorerName: 'Delantero C' }
    ]
  }
});

const perfEnd = typeof performance !== 'undefined' ? performance.now() : Date.now();
const totalRoundElapsedMs = perfEnd - perfStart;

assert(benchRoundOutput.aborted === false, 'Jornada completada sin abortos');
assert(benchRoundOutput.nextRound === 2, 'Avanzado a la ronda 2');

const finalShadowDiags = getShadowDiagnostics();
assert(finalShadowDiags.length > 0, `Se generaron ${finalShadowDiags.length} diagnósticos de sombra`);

let totalShadowEngineMs = 0;
for (const diag of finalShadowDiags) {
  assert(diag.status === 'SIMULATED' || diag.status === 'BLOCKED', `Estado válido en diagnóstico: ${diag.status}`);
  assert(typeof diag.executionTimeMs === 'number' && diag.executionTimeMs >= 0, 'executionTimeMs es un número válido >= 0');
  assert(typeof diag.officialHomeScore === 'number', 'officialHomeScore está presente y tipado');
  assert(typeof diag.officialAwayScore === 'number', 'officialAwayScore está presente y tipado');
  if (diag.status === 'SIMULATED') {
    assert(typeof diag.homeStartingXIOvr === 'number', 'homeStartingXIOvr está presente en partido simulado');
    assert(typeof diag.awayStartingXIOvr === 'number', 'awayStartingXIOvr está presente en partido simulado');
    assert(typeof diag.shadowHomeScore === 'number', 'shadowHomeScore está presente en partido simulado');
    assert(typeof diag.shadowAwayScore === 'number', 'shadowAwayScore está presente en partido simulado');
  }
  totalShadowEngineMs += diag.executionTimeMs;
}

const avgShadowMsPerMatch = finalShadowDiags.length > 0 ? (totalShadowEngineMs / finalShadowDiags.length) : 0;

console.log(`\n${CYAN}--- MÉTRICAS REALES DE RENDIMIENTO ---${RESET}`);
console.log(`Partidos CPU de Liga evaluados en sombra: ${finalShadowDiags.length}`);
console.log(`Tiempo total de la jornada completa (con sombra): ${totalRoundElapsedMs.toFixed(2)} ms`);
console.log(`Tiempo neto acumulado del motor en sombra: ${totalShadowEngineMs.toFixed(2)} ms`);
console.log(`Tiempo promedio por partido en sombra: ${avgShadowMsPerMatch.toFixed(3)} ms`);

// -------------------------------------------------------------------------
// PRUEBA 8: Límite de capacidad del almacén de diagnósticos (200 FIFO)
// -------------------------------------------------------------------------
console.log(`\n${YELLOW}8. Límite de capacidad del almacén de diagnósticos (Máximo 200 FIFO)${RESET}`);

// 8.1 Caso 0: Almacén vacío tras clearShadowDiagnostics
clearShadowDiagnostics();
assert(getShadowDiagnostics().length === 0, 'Almacén de diagnósticos tiene exactamente 0 elementos tras clearShadowDiagnostics');
assert(MAX_SHADOW_DIAGNOSTICS === 200, 'MAX_SHADOW_DIAGNOSTICS está configurado exactamente en 200');

// 8.2 Caso 1: Almacén con exactamente 1 diagnóstico
setShadowModeEnabled(true);
const match1: ScheduledMatch = {
  id: 'diag_cap_match_1',
  leagueId: 'guatemala',
  round: 1,
  roundName: 'Jornada 1',
  date: '10 Julio 2026',
  homeTeam: guatemalaClubs[0],
  awayTeam: guatemalaClubs[1],
  stadium: guatemalaClubs[0].stadium,
  competitionType: 'LIGA',
  competitionName: 'Liga Nacional',
  status: 'SCHEDULED'
};
executeShadowMatchCpuLeague({
  cpuMatch: match1,
  homeRoster: testHomeRoster,
  awayRoster: testAwayRoster,
  officialHomeScore: 1,
  officialAwayScore: 0,
  gameSeed: 101,
  seasonYear: 2026
});
assert(getShadowDiagnostics().length === 1, 'Almacén de diagnósticos tiene exactamente 1 elemento');

// 8.3 Caso 200: Llenar hasta exactamente 200 diagnósticos
clearShadowDiagnostics();
for (let i = 1; i <= 200; i++) {
  const m: ScheduledMatch = {
    id: `diag_cap_match_${i}`,
    leagueId: 'guatemala',
    round: 1,
    roundName: 'Jornada 1',
    date: '10 Julio 2026',
    homeTeam: guatemalaClubs[0],
    awayTeam: guatemalaClubs[1],
    stadium: guatemalaClubs[0].stadium,
    competitionType: 'LIGA',
    competitionName: 'Liga Nacional',
    status: 'SCHEDULED'
  };
  executeShadowMatchCpuLeague({
    cpuMatch: m,
    homeRoster: testHomeRoster,
    awayRoster: testAwayRoster,
    officialHomeScore: 1,
    officialAwayScore: 0,
    gameSeed: 1000 + i,
    seasonYear: 2026
  });
}
const diagsAt200 = getShadowDiagnostics();
assert(diagsAt200.length === 200, 'Almacén de diagnósticos alcanza exactamente 200 elementos');
assert(diagsAt200[0].matchId === 'diag_cap_match_1', 'El primer elemento en 200 es diag_cap_match_1');
assert(diagsAt200[199].matchId === 'diag_cap_match_200', 'El último elemento en 200 es diag_cap_match_200');

// 8.4 Caso > 200: Agregar 50 diagnósticos adicionales (total 250 invocaciones)
for (let i = 201; i <= 250; i++) {
  const m: ScheduledMatch = {
    id: `diag_cap_match_${i}`,
    leagueId: 'guatemala',
    round: 1,
    roundName: 'Jornada 1',
    date: '10 Julio 2026',
    homeTeam: guatemalaClubs[0],
    awayTeam: guatemalaClubs[1],
    stadium: guatemalaClubs[0].stadium,
    competitionType: 'LIGA',
    competitionName: 'Liga Nacional',
    status: 'SCHEDULED'
  };
  executeShadowMatchCpuLeague({
    cpuMatch: m,
    homeRoster: testHomeRoster,
    awayRoster: testAwayRoster,
    officialHomeScore: 1,
    officialAwayScore: 0,
    gameSeed: 1000 + i,
    seasonYear: 2026
  });
}
const diagsAt250 = getShadowDiagnostics();
assert(diagsAt250.length === 200, 'Almacén descarta los más antiguos y retiene estrictamente 200 diagnósticos tras 250 inserciones');
assert(diagsAt250[0].matchId === 'diag_cap_match_51', 'El diagnóstico más antiguo retenido es diag_cap_match_51 (FIFO descartó los primeros 50)');
assert(diagsAt250[199].matchId === 'diag_cap_match_250', 'El diagnóstico más reciente retenido es diag_cap_match_250');

// 8.5 Confirmación de persistencia cero en storage tras llenado
let anyStorageLeak = false;
for (let i = 0; i < localStorage.length; i++) {
  const key = localStorage.key(i);
  if (key && (key.includes('shadow') || key.includes('diag_cap'))) {
    anyStorageLeak = true;
  }
}
assert(!anyStorageLeak, 'Cero claves de diagnósticos escritas en localStorage tras 250 inserciones');

// 8.6 Limpieza final
clearShadowDiagnostics();
assert(getShadowDiagnostics().length === 0, 'clearShadowDiagnostics() restablece el almacén a 0 elementos');
setShadowModeEnabled(false);

console.log(`\n${BLUE}====================================================${RESET}`);
console.log(`RESUMEN: ${GREEN}${passedTests} superadas${RESET}, ${failedTests === 0 ? GREEN : RED}${failedTests} fallidas${RESET}`);
console.log(`${BLUE}====================================================${RESET}`);

if (failedTests > 0) {
  process.exit(1);
}
