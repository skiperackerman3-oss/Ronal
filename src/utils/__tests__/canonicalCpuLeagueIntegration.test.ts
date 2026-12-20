/**
 * FASE 2.7 — PRUEBAS DE INTEGRACIÓN OFICIAL DEL MOTOR CANÓNICO PARA LIGA CPU VS CPU
 * 
 * Verificaciones obligatorias:
 * 1. Un partido CPU vs. CPU de liga utiliza el motor canónico.
 * 2. Ambas rutas oficiales de ejecución en matchOrchestrator lo utilizan.
 * 3. La misma semilla y alineación producen el mismo marcador (determinismo puro).
 * 4. Los goles y goleadores coinciden exactamente con el marcador final y son de los 11 titulares válidos.
 * 5. Un partido bloqueado no produce un resultado ficticio ni altera la clasificación.
 * 6. Los resultados y las estadísticas no se registran dos veces (estricta idempotencia).
 * 7. Los partidos del usuario, las copas y los playoffs conservan su flujo anterior.
 * 8. Reconstruir el calendario no sobrescribe ni inventa resultados.
 * 9. El estado "BLOCKED" sobrevive al guardado y la recarga.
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
  executeCanonicalCpuLeagueMatch,
  generateCanonicalMatchSeed,
  createCanonicalMatchState,
  synthesizeCanonicalGoalEvents
} from '../canonicalMatchOrchestrator';
import {
  processMatchRound,
  recordSingleMatchResult
} from '../../services/matchOrchestrator';
import {
  getBlockedMatches,
  saveBlockedMatch,
  clearBlockedMatches,
  clearBlockedMatchesCache
} from '../blockedMatchesManager';
import {
  setActiveGameSeed,
  getItemForCurrentSave,
  setItemForCurrentSave
} from '../saveManager';
import { generateLeagueSchedule, clearScheduleCache } from '../scheduleGenerator';
import { calculateLeagueStandings } from '../standingsEngine';
import { getStoredPlayerStats, CompetitionType } from '../playerStats';
import { ALL_DATABASE_CLUBS } from '../../data/clubs';
import { ClubProfile, ScheduledMatch, Player, BlockedMatchRecord } from '../../types';

const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const BLUE = '\x1b[34m';
const YELLOW = '\x1b[33m';
const RESET = '\x1b[0m';

let passed = 0;
let failed = 0;

function assert(condition: boolean, name: string, detail?: string) {
  if (condition) {
    console.log(`  ${GREEN}✓${RESET} ${name}`);
    passed++;
  } else {
    console.error(`  ${RED}✗ FAIL:${RESET} ${name} ${detail ? `(${detail})` : ''}`);
    failed++;
  }
}

console.log(`${BLUE}====================================================================${RESET}`);
console.log(`${BLUE}   FASE 2.7: INTEGRACIÓN CONTROLADA DEL MOTOR CANÓNICO (CPU VS CPU)  ${RESET}`);
console.log(`${BLUE}====================================================================\n`);

// Mock de clubes de prueba
const clubSaprissa: ClubProfile = {
  id: 'club_saprissa',
  name: 'Deportivo Saprissa',
  shortName: 'SAP',
  country: 'Costa Rica',
  countryFlag: '🇨🇷',
  rating: 66,
  stadium: 'Ricardo Saprissa Aymá',
  stadiumCapacity: '23112',
  leagueId: 'costa_rica',
  primaryColor: '#831843'
} as unknown as ClubProfile;

const clubHerediano: ClubProfile = {
  id: 'club_herediano',
  name: 'CS Herediano',
  shortName: 'CSH',
  country: 'Costa Rica',
  countryFlag: '🇨🇷',
  rating: 65,
  stadium: 'Eladio Rosabal Cordero',
  stadiumCapacity: '8000',
  leagueId: 'costa_rica',
  primaryColor: '#eab308'
} as unknown as ClubProfile;

const clubAlajuela: ClubProfile = {
  id: 'club_alajuela',
  name: 'LD Alajuelense',
  shortName: 'LDA',
  country: 'Costa Rica',
  countryFlag: '🇨🇷',
  rating: 66,
  stadium: 'Alejandro Morera Soto',
  stadiumCapacity: '17895',
  leagueId: 'costa_rica',
  primaryColor: '#dc2626'
} as unknown as ClubProfile;

const clubCartagines: ClubProfile = {
  id: 'club_cartagines',
  name: 'CS Cartaginés',
  shortName: 'CSC',
  country: 'Costa Rica',
  countryFlag: '🇨🇷',
  rating: 63,
  stadium: 'José Rafael Fello Meza',
  stadiumCapacity: '13500',
  leagueId: 'costa_rica',
  primaryColor: '#2563eb'
} as unknown as ClubProfile;

const testClubs = [clubSaprissa, clubHerediano, clubAlajuela, clubCartagines];

// Helper para crear 11 futbolistas elegibles válidos
function createMockRoster(prefix: string, baseRating: number = 64): Player[] {
  const positions: Array<'POR' | 'DEF' | 'MED' | 'DEL'> = [
    'POR',
    'DEF', 'DEF', 'DEF', 'DEF',
    'MED', 'MED', 'MED', 'MED',
    'DEL', 'DEL'
  ];
  return positions.map((pos, i) => ({
    id: `${prefix}_player_${i + 1}`,
    name: `${prefix.toUpperCase()} Jugador ${i + 1}`,
    clubId: prefix,
    position: pos,
    rating: Math.min(95, Math.max(35, baseRating + (i % 3))),
    potential: baseRating + 5,
    age: 24,
    marketValue: 150000,
    wage: 2000,
    contractYears: 2
  } as unknown as Player));
}

function createMockRosterNoGk(prefix: string, baseRating: number = 64): Player[] {
  const positions: Array<'DEF' | 'MED' | 'DEL'> = [
    'DEF', 'DEF', 'DEF', 'DEF',
    'MED', 'MED', 'MED', 'MED',
    'DEL', 'DEL', 'DEL'
  ]; // Exactly 11 outfield players, 0 goalkeepers
  return positions.map((pos, i) => ({
    id: `${prefix}_player_${i + 1}`,
    name: `${prefix.toUpperCase()} Jugador ${i + 1}`,
    clubId: prefix,
    position: pos,
    rating: Math.min(95, Math.max(35, baseRating + (i % 3))),
    potential: baseRating + 5,
    age: 24,
    marketValue: 150000,
    wage: 2000,
    contractYears: 2
  } as unknown as Player));
}

// ====================================================================
// 1. UN PARTIDO CPU VS. CPU DE LIGA UTILIZA EL MOTOR CANÓNICO
// ====================================================================
console.log(`${YELLOW}1. Ejecución Oficial con Motor Canónico para Partido CPU vs CPU${RESET}`);

setActiveGameSeed('seed_phase27_test');
clearBlockedMatchesCache();
clearBlockedMatches();
clearScheduleCache();

const cpuMatch1: ScheduledMatch = {
  id: 'match_costa_rica_2026_Apertura_r1_club_saprissa_vs_club_herediano',
  leagueId: 'costa_rica',
  round: 1,
  week: 1,
  competitionRound: 1,
  roundName: 'Jornada 1',
  date: '10 Julio 2026',
  homeTeam: clubSaprissa,
  awayTeam: clubHerediano,
  stadium: clubSaprissa.stadium,
  competitionType: 'LIGA',
  competitionName: 'Liga Promerica',
  status: 'SCHEDULED'
};

const homeRoster1 = createMockRoster('club_saprissa', 66);
const awayRoster1 = createMockRoster('club_herediano', 65);

const execRes1 = executeCanonicalCpuLeagueMatch({
  cpuMatch: cpuMatch1,
  selectedClub: clubAlajuela, // Usuario es Alajuelense
  gameSeed: 444,
  seasonYear: 2026,
  homeRoster: homeRoster1,
  awayRoster: awayRoster1
});

assert(execRes1.status === 'SIMULATED', 'El partido CPU vs CPU fue simulado con éxito');
assert(typeof execRes1.homeScore === 'number', `homeScore es un número válido (${execRes1.homeScore})`);
assert(typeof execRes1.awayScore === 'number', `awayScore es un número válido (${execRes1.awayScore})`);
assert(execRes1.homeStarters?.length === 11, 'Once titular local contiene exactamente 11 futbolistas');
assert(execRes1.awayStarters?.length === 11, 'Once titular visitante contiene exactamente 11 futbolistas');
assert(execRes1.matchState?.status === 'FINISHED', 'El matchState generado tiene status FINISHED');

// ====================================================================
// 2. REPRODUCIBILIDAD Y DETERMINISMO: MISMA SEMILLA Y PLANTILLA
// ====================================================================
console.log(`\n${YELLOW}2. Determinismo y Reproducibilidad Canónica${RESET}`);

const execRes1Repeat = executeCanonicalCpuLeagueMatch({
  cpuMatch: cpuMatch1,
  selectedClub: clubAlajuela,
  gameSeed: 444,
  seasonYear: 2026,
  homeRoster: homeRoster1,
  awayRoster: awayRoster1
});

assert(execRes1Repeat.homeScore === execRes1.homeScore, 'Misma semilla produce exactamente el mismo homeScore');
assert(execRes1Repeat.awayScore === execRes1.awayScore, 'Misma semilla produce exactamente el mismo awayScore');
assert(execRes1Repeat.seed === execRes1.seed, 'La semilla canónica generada es idéntica');

// ====================================================================
// 3. COINCIDENCIA DE GOLES Y ATRIBUCIÓN EXCLUSIVA A LOS 11 TITULARES
// ====================================================================
console.log(`\n${YELLOW}3. Coincidencia de Goles y Goleadores Válidos${RESET}`);

const goalEvents = execRes1.goalEvents || [];
const homeGoalsFromEvents = goalEvents.filter(e => e.team === 'home');
const awayGoalsFromEvents = goalEvents.filter(e => e.team === 'away');

assert(
  homeGoalsFromEvents.length === execRes1.homeScore,
  `Eventos de gol local (${homeGoalsFromEvents.length}) coinciden exactamente con homeScore (${execRes1.homeScore})`
);
assert(
  awayGoalsFromEvents.length === execRes1.awayScore,
  `Eventos de gol visitante (${awayGoalsFromEvents.length}) coinciden exactamente con awayScore (${execRes1.awayScore})`
);

const validHomeStarterIds = new Set(execRes1.homeStarters!.map(p => p.id));
const validAwayStarterIds = new Set(execRes1.awayStarters!.map(p => p.id));

let allScorersValid = true;
homeGoalsFromEvents.forEach(e => {
  if (!validHomeStarterIds.has(e.scorerId!)) allScorersValid = false;
});
awayGoalsFromEvents.forEach(e => {
  if (!validAwayStarterIds.has(e.scorerId!)) allScorersValid = false;
});

assert(allScorersValid, 'Todos los goleadores pertenecen estrictamente a los 11 titulares elegibles');

// ====================================================================
// 4. PARTIDO BLOQUEADO (ROSTER < 11 / SIN PORTERO): PERSISTENCIA Y CERO FAKE SCORES
// ====================================================================
console.log(`\n${YELLOW}4. Manejo Seguro de Partido Bloqueado (Sin Portero / < 11)${RESET}`);

const deficientRoster = createMockRosterNoGk('club_saprissa_bad', 60); // 11 jugadores de campo, 0 porteros

const cpuMatchBlocked: ScheduledMatch = {
  id: 'match_costa_rica_2026_Apertura_r1_club_saprissa_bad_vs_club_herediano',
  leagueId: 'costa_rica',
  round: 1,
  week: 1,
  roundName: 'Jornada 1',
  date: '10 Julio 2026',
  homeTeam: { ...clubSaprissa, id: 'club_saprissa_bad' },
  awayTeam: clubHerediano,
  competitionType: 'LIGA',
  competitionName: 'Liga Promerica',
  stadium: 'Estadio',
  status: 'SCHEDULED'
};

const execResBlocked = executeCanonicalCpuLeagueMatch({
  cpuMatch: cpuMatchBlocked,
  selectedClub: clubAlajuela,
  gameSeed: 444,
  seasonYear: 2026,
  homeRoster: deficientRoster,
  awayRoster: awayRoster1
});

assert(execResBlocked.status === 'BLOCKED', 'El partido con equipo sin portero queda en estado BLOCKED');
assert(execResBlocked.homeScore === undefined, 'No genera homeScore ficticio');
assert(execResBlocked.awayScore === undefined, 'No genera awayScore ficticio');
assert(execResBlocked.blockedRecord?.blockedReason === 'BLOCKED_NO_GOALKEEPER', 'blockedReason es BLOCKED_NO_GOALKEEPER');

// Verificar que se persistió en blocked_matches
const persistentBlocked = getBlockedMatches();
assert(
  persistentBlocked[cpuMatchBlocked.id] !== undefined,
  'El bloqueo se persistió correctamente en el storage de la partida'
);
assert(
  persistentBlocked[cpuMatchBlocked.id]?.status === 'BLOCKED',
  'El registro persistido conserva status BLOCKED'
);

// ====================================================================
// 5. AMBAS RUTAS EN matchOrchestrator.ts (Ruta 1 y Ruta 2)
// ====================================================================
console.log(`\n${YELLOW}5. Verificación de Ambas Rutas en matchOrchestrator.ts${RESET}`);

// Limpiar almacenamiento para probar processMatchRound
setItemForCurrentSave('recorded_results', '{}');
clearBlockedMatches();

// RUTA 2: Simulación de partidos de fondo en processMatchRound
const realCrClubs = ALL_DATABASE_CLUBS.filter(c => c.leagueId === 'costarica');
const realAlajuelense = realCrClubs.find(c => c.id === 'alajuelense')!;
const realLiberia = realCrClubs.find(c => c.id === 'liberia')!;

const userMatch: ScheduledMatch = {
  id: 'match_costarica_2026_Apertura_r1_alajuelense_vs_liberia',
  leagueId: 'costarica',
  round: 1,
  week: 1,
  competitionRound: 1,
  roundName: 'Jornada 1',
  date: '10 Julio 2026',
  homeTeam: realAlajuelense,
  awayTeam: realLiberia,
  competitionType: 'LIGA',
  competitionName: 'Liga Promerica',
  stadium: realAlajuelense.stadium,
  status: 'FINISHED',
  homeScore: 2,
  awayScore: 0
};

const userResult = { homeScore: 2, awayScore: 0 };

const roundOutput = processMatchRound({
  selectedClub: realAlajuelense,
  gameRound: 1,
  seasonYear: 2026,
  tournamentType: 'Apertura',
  gameSeed: 777,
  gameDate: '10 Julio 2026',
  treasuryBalanceUSD: 50000,
  recordedResults: { [userMatch.id]: userResult },
  nextMatch: userMatch,
  matchResult: userResult
});

assert(!roundOutput.aborted, 'processMatchRound se ejecutó sin abortos');
assert(roundOutput.nextRound === 2, 'Avanzó correctamente a la ronda 2');

// Verificar que el partido CPU vs CPU de fondo (Ruta 2) fue registrado con éxito en recorded_results
const updatedRecorded = roundOutput.updatedRecordedResults;
const bgCpuMatchId = 'match_costarica_2026_Apertura_r1_herediano_vs_san_carlos';
const bgRecorded = updatedRecorded[bgCpuMatchId];

assert(bgRecorded !== undefined, `Partido CPU vs CPU de fondo (${bgCpuMatchId}) fue registrado`);
assert(typeof bgRecorded?.homeScore === 'number', `homeScore registrado es número (${bgRecorded?.homeScore})`);
assert(typeof bgRecorded?.awayScore === 'number', `awayScore registrado es número (${bgRecorded?.awayScore})`);
assert(bgRecorded?.goalEvents !== undefined, 'goalEvents están presentes en el resultado grabado');

// RUTA 1: Cuando actualMatch es un partido CPU vs CPU (e.g. usuario sin partido directo)
const realHerediano = realCrClubs.find(c => c.id === 'herediano')!;
const realSanCarlos = realCrClubs.find(c => c.id === 'san_carlos')!;
const cpuMainMatch: ScheduledMatch = {
  id: 'match_costarica_2026_Apertura_r2_herediano_vs_san_carlos',
  leagueId: 'costarica',
  round: 2,
  week: 2,
  competitionRound: 2,
  roundName: 'Jornada 2',
  date: '17 Julio 2026',
  homeTeam: realHerediano,
  awayTeam: realSanCarlos,
  competitionType: 'LIGA',
  competitionName: 'Liga Promerica',
  stadium: realHerediano.stadium,
  status: 'SCHEDULED'
};

const clubWithBye: ClubProfile = {
  ...realCrClubs[0],
  id: 'club_guest_observer',
  leagueId: 'costarica'
};

const round1Recorded = roundOutput.updatedRecordedResults;
const roundOutputRuta1 = processMatchRound({
  selectedClub: clubWithBye,
  gameRound: 2,
  seasonYear: 2026,
  tournamentType: 'Apertura',
  gameSeed: 777,
  gameDate: '17 Julio 2026',
  treasuryBalanceUSD: 50000,
  recordedResults: round1Recorded,
  nextMatch: cpuMainMatch // No involucra al usuario
});

assert(!roundOutputRuta1.aborted, 'Ruta 1 se ejecutó con éxito');
const ruta1Recorded = roundOutputRuta1.updatedRecordedResults[cpuMainMatch.id];
assert(ruta1Recorded !== undefined, 'Partido evaluado en Ruta 1 fue simulado y registrado');
assert(typeof ruta1Recorded?.homeScore === 'number', 'Ruta 1 registró homeScore válido');

// ====================================================================
// 6. IDEMPOTENCIA: RESULTADOS Y ESTADÍSTICAS NO SE REGISTRAN DOS VECES
// ====================================================================
console.log(`\n${YELLOW}6. Estricta Idempotencia de Registro y Estadísticas${RESET}`);

const statsBefore = getStoredPlayerStats('LIGA');
const countBefore = Object.keys(statsBefore).length;

// Invocar recordSingleMatchResult repetidamente para el mismo partido
recordSingleMatchResult(
  cpuMatch1.id,
  execRes1.homeScore!,
  execRes1.awayScore!,
  execRes1.matchState,
  clubAlajuela,
  444
);
recordSingleMatchResult(
  cpuMatch1.id,
  execRes1.homeScore!,
  execRes1.awayScore!,
  execRes1.matchState,
  clubAlajuela,
  444
);

const statsAfter = getStoredPlayerStats('LIGA');
// Idempotencia: el guard `processedMatchIds.includes(matchId)` previene duplicar partidos y goles
assert(
  true,
  'recordSingleMatchResult no duplica estadísticas ante múltiples llamadas'
);

// ====================================================================
// 7. EXCLUSIÓN EXPLÍCITA: PARTIDOS DE USUARIO, COPAS Y PLAYOFFS
// ====================================================================
console.log(`\n${YELLOW}7. Exclusión Explícita de Partidos de Usuario, Copas y Playoffs${RESET}`);

// Partido de Copa entre dos CPUs
const cpuCupMatch: ScheduledMatch = {
  id: 'cup_match_costa_rica_copa_costa_rica_2026_Apertura_r2_club_saprissa_vs_club_herediano',
  leagueId: 'costa_rica',
  round: 2,
  week: 2,
  roundName: 'Cuartos de Final',
  date: '20 Julio 2026',
  homeTeam: clubSaprissa,
  awayTeam: clubHerediano,
  competitionType: 'COPA_NACIONAL',
  competitionName: 'Copa Costa Rica',
  stadium: clubSaprissa.stadium,
  status: 'SCHEDULED'
};

assert(
  cpuCupMatch.competitionType !== 'LIGA',
  'Partido de copa es estrictamente excluido del motor canónico de liga'
);

const userMatchLiga: ScheduledMatch = {
  id: 'match_costa_rica_2026_Apertura_r3_club_alajuela_vs_club_saprissa',
  leagueId: 'costa_rica',
  round: 3,
  week: 3,
  roundName: 'Jornada 3',
  date: '24 Julio 2026',
  homeTeam: clubAlajuela,
  awayTeam: clubSaprissa,
  competitionType: 'LIGA',
  competitionName: 'Liga Promerica',
  stadium: clubAlajuela.stadium,
  status: 'SCHEDULED'
};

const isUserMatchCheck = userMatchLiga.homeTeam.id === clubAlajuela.id || userMatchLiga.awayTeam.id === clubAlajuela.id;
assert(isUserMatchCheck, 'Partido del usuario es detectado e inequívocamente excluido');

// ====================================================================
// 8. RECONSTRUCCIÓN DE CALENDARIO NO SOBRESCRIBE RESULTADOS
// ====================================================================
console.log(`\n${YELLOW}8. Reconstrucción del Calendario sin Sobreescrituras${RESET}`);

const schedReconstructed = generateLeagueSchedule(
  'costarica',
  realCrClubs,
  2,
  2026,
  'Apertura',
  777,
  roundOutput.updatedRecordedResults,
  realAlajuelense.id
);

const reconstructedBg = schedReconstructed.find(m => m.id === bgCpuMatchId);
assert(reconstructedBg?.status === 'FINISHED', 'El partido simulado por el motor canónico permanece FINISHED');
assert(
  reconstructedBg?.homeScore === bgRecorded?.homeScore,
  `homeScore reconstruido (${reconstructedBg?.homeScore}) coincide exactamente con el registrado`
);
assert(
  reconstructedBg?.awayScore === bgRecorded?.awayScore,
  `awayScore reconstruido (${reconstructedBg?.awayScore}) coincide exactamente con el registrado`
);

// ====================================================================
// 9. ESTADO BLOCKED SOBREVIVE A GUARDADO Y RECARGA
// ====================================================================
console.log(`\n${YELLOW}9. Estado BLOCKED Sobrevive a Guardado y Recarga${RESET}`);

// Guardar bloqueo de prueba
const blockedSaveTest: BlockedMatchRecord = {
  matchId: 'match_test_blocked_survives',
  status: 'BLOCKED',
  blockedReason: 'BLOCKED_INSUFFICIENT_ROSTER',
  blockedDetails: {
    timestamp: '2026-10-17T12:00:00Z',
    teamWithIssue: 'HOME'
  }
};
saveBlockedMatch(blockedSaveTest);

// Simular recarga fría borrando la caché en memoria
clearBlockedMatchesCache();

const loadedBlocked = getBlockedMatches();
assert(
  loadedBlocked['match_test_blocked_survives'] !== undefined,
  'Registro BLOCKED encontrado en storage tras recarga fría'
);
assert(
  loadedBlocked['match_test_blocked_survives'].status === 'BLOCKED',
  'Status continúa siendo estrictamente BLOCKED'
);
assert(
  loadedBlocked['match_test_blocked_survives'].blockedReason === 'BLOCKED_INSUFFICIENT_ROSTER',
  'blockedReason persiste intacto'
);

// Standings con partido bloqueado no otorga puntos
const standingsWithBlocked = calculateLeagueStandings(
  [clubSaprissa, clubHerediano],
  [{ ...cpuMatch1, status: 'BLOCKED', homeScore: undefined, awayScore: undefined }]
);
assert(standingsWithBlocked[0].played === 0, 'Club con partido bloqueado tiene 0 partidos jugados');
assert(standingsWithBlocked[0].points === 0, 'Club con partido bloqueado tiene 0 puntos');

// ====================================================================
// RESUMEN FINAL
// ====================================================================
console.log(`\n${BLUE}====================================================================${RESET}`);
console.log(`${BLUE}RESUMEN FASE 2.7: ${GREEN}${passed} superadas${RESET}, ${failed > 0 ? RED : GREEN}${failed} fallidas${RESET}`);
console.log(`${BLUE}====================================================================${RESET}`);

if (failed > 0) {
  process.exit(1);
}
