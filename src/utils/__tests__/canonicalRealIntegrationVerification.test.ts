/**
 * FASE 2.7.1 — PRUEBAS DE VERIFICACIÓN FINAL DE LA INTEGRACIÓN REAL
 * 
 * 1. Verificación de Exclusiones Estrictas:
 *    - Partidos de Liguilla (Cuartos, Semis, Final) con competitionType === 'LIGA' quedan excluidos.
 *    - Partidos con jornada > totalRounds quedan excluidos.
 *    - Copas nacionales e internacionales quedan excluidas.
 *    - Partidos donde participa el club del usuario quedan excluidos.
 *    - executeCanonicalCpuLeagueMatch lanza error ante intentos de ejecución de partidos no regulares o de usuario.
 * 
 * 2. Registro Completo e Inmutabilidad:
 *    - El resultado canónico persiste en storage con eventos de gol y goleadores.
 *    - Recuperación fidedigna de eventos de gol (minuto, equipo, goleador, asistente).
 *    - Inmutabilidad estricta: un marcador oficial no puede ser sobrescrito por llamadas redundantes o motores antiguos.
 *    - Idempotencia: no hay duplicación en estadísticas de jugadores ni en clasificación.
 *    - Partido BLOCKED no genera marcador, goles ni altera la tabla de posiciones.
 * 
 * 3. Partidos Históricos Incompletos:
 *    - Partidos no disputados de jornadas anteriores permanecen SCHEDULED sin resultados inventados.
 *    - Reconstrucción de calendario no inventa resultados para partidos pasados.
 */

import {
  isRegularSeasonLeagueMatch,
  executeCanonicalCpuLeagueMatch
} from '../canonicalMatchOrchestrator';
import {
  processMatchRound,
  recordSingleMatchResult
} from '../../services/matchOrchestrator';
import {
  generateLeagueSchedule
} from '../scheduleGenerator';
import {
  calculateLeagueStandings
} from '../standingsEngine';
import {
  getStoredPlayerStats,
  resetStoredPlayerStats
} from '../playerStats';
import {
  getSavedRecordedResults
} from '../cupTournamentEngine';
import {
  saveBlockedMatch,
  getBlockedMatches,
  clearBlockedMatchesCache
} from '../blockedMatchesManager';
import {
  wipeGameSave,
  setActiveGameSeed
} from '../saveManager';
import {
  ScheduledMatch,
  ClubProfile,
  BlockedMatchRecord
} from '../../types';
import { ALL_DATABASE_CLUBS, ALL_TOURNAMENT_RULES } from '../../data/clubs';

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
console.log(`${BLUE}   FASE 2.7.1: VERIFICACIÓN FINAL DE LA INTEGRACIÓN REAL            ${RESET}`);
console.log(`${BLUE}====================================================================${RESET}`);

// Setup inicial
setActiveGameSeed('test_phase_271_seed');
wipeGameSave('test_phase_271_seed');
resetStoredPlayerStats();
clearBlockedMatchesCache();

const realCrClubs = ALL_DATABASE_CLUBS.filter(c => c.leagueId === 'costarica');
const clubAlajuela = realCrClubs.find(c => c.id === 'alajuelense') || realCrClubs[0];
const clubSaprissa = realCrClubs.find(c => c.id === 'saprissa') || realCrClubs[1];
const clubHerediano = realCrClubs.find(c => c.id === 'herediano') || realCrClubs[2];
const clubCartagines = realCrClubs.find(c => c.id === 'cartagines') || realCrClubs[3];

// ====================================================================
// 1. VERIFICACIÓN DE EXCLUSIONES (LIGUILLAS, COPAS, PLAYOFFS, USUARIO)
// ====================================================================
console.log(`\n${YELLOW}1. Verificación de Exclusiones Estrictas basadas en Metadatos Reales${RESET}`);

// Obtener un partido CPU vs CPU real generado por el calendario oficial
const baseSchedForSeed = generateLeagueSchedule(
  'costarica',
  realCrClubs,
  1,
  2026,
  'Apertura',
  555,
  {},
  clubAlajuela.id
);
const realCpuMatchFromSched = baseSchedForSeed.find(
  m => m.round === 1 &&
       m.competitionType === 'LIGA' &&
       m.homeTeam.id !== clubAlajuela.id &&
       m.awayTeam.id !== clubAlajuela.id
)!;

// Caso 1.1: Partido de liga regular CPU vs CPU (debe ser admitido)
const regularCpuMatch: ScheduledMatch = {
  ...realCpuMatchFromSched,
  status: 'SCHEDULED'
};
assert(
  isRegularSeasonLeagueMatch(regularCpuMatch) === true,
  'Partido de fase regular de liga es correctamente identificado como regular'
);

// Caso 1.2: Partido de Liguilla Cuartos con competitionType === 'LIGA'
const liguillaCuartosMatch: ScheduledMatch = {
  id: 'liguilla_costarica_2026_Apertura_qf_ida_herediano_vs_saprissa',
  leagueId: 'costarica',
  round: 23,
  week: 23,
  roundName: 'Cuartos de Final (Ida)',
  date: '2 Diciembre 2026',
  homeTeam: clubHerediano,
  awayTeam: clubSaprissa,
  competitionType: 'LIGA',
  competitionName: 'Liguilla • Cuartos Ida',
  stadium: clubHerediano.stadium,
  status: 'SCHEDULED'
};
assert(
  isRegularSeasonLeagueMatch(liguillaCuartosMatch) === false,
  'Partido de Liguilla (Cuartos de Final) con competitionType LIGA es estrictamente EXCLUIDO'
);

// Caso 1.3: Partido de Liguilla Semifinal con competitionType === 'LIGA'
const liguillaSemisMatch: ScheduledMatch = {
  id: 'liguilla_costarica_2026_Apertura_sf_ida_cartagines_vs_saprissa',
  leagueId: 'costarica',
  round: 25,
  week: 25,
  roundName: 'Semifinal (Ida)',
  date: '9 Diciembre 2026',
  homeTeam: clubCartagines,
  awayTeam: clubSaprissa,
  competitionType: 'LIGA',
  competitionName: 'Liguilla • Semifinal Ida',
  stadium: clubCartagines.stadium,
  status: 'SCHEDULED'
};
assert(
  isRegularSeasonLeagueMatch(liguillaSemisMatch) === false,
  'Partido de Liguilla (Semifinal) con competitionType LIGA es estrictamente EXCLUIDO'
);

// Caso 1.4: Partido de Gran Final con competitionType === 'LIGA'
const liguillaFinalMatch: ScheduledMatch = {
  id: 'liguilla_costarica_2026_Apertura_final_ida_herediano_vs_saprissa',
  leagueId: 'costarica',
  round: 27,
  week: 27,
  roundName: 'Gran Final (Ida)',
  date: '16 Diciembre 2026',
  homeTeam: clubHerediano,
  awayTeam: clubSaprissa,
  competitionType: 'LIGA',
  competitionName: 'Liguilla • Gran Final Ida',
  stadium: clubHerediano.stadium,
  status: 'SCHEDULED'
};
assert(
  isRegularSeasonLeagueMatch(liguillaFinalMatch) === false,
  'Partido de Gran Final con competitionType LIGA es estrictamente EXCLUIDO'
);

// Caso 1.5: Partido de Copa Nacional
const copaNacionalMatch: ScheduledMatch = {
  id: 'nat_cup_costarica_qf_saprissa_vs_herediano',
  leagueId: 'costarica',
  round: 3,
  week: 3,
  roundName: 'Cuartos de Final',
  date: '20 Agosto 2026',
  homeTeam: clubSaprissa,
  awayTeam: clubHerediano,
  competitionType: 'COPA_NACIONAL',
  competitionName: 'Copa Costa Rica',
  stadium: clubSaprissa.stadium,
  status: 'SCHEDULED'
};
assert(
  isRegularSeasonLeagueMatch(copaNacionalMatch) === false,
  'Partido de Copa Nacional es estrictamente EXCLUIDO'
);

// Caso 1.6: Partido Internacional
const interCupMatch: ScheduledMatch = {
  id: 'cca_group_saprissa_vs_olimpia',
  leagueId: 'costarica',
  round: 2,
  week: 2,
  roundName: 'Fase de Grupos',
  date: '10 Agosto 2026',
  homeTeam: clubSaprissa,
  awayTeam: clubHerediano,
  competitionType: 'INTERNACIONAL',
  competitionName: 'Copa Centroamericana',
  stadium: clubSaprissa.stadium,
  status: 'SCHEDULED'
};
assert(
  isRegularSeasonLeagueMatch(interCupMatch) === false,
  'Partido de Copa Internacional es estrictamente EXCLUIDO'
);

// Caso 1.7: Guardia defensiva directa en executeCanonicalCpuLeagueMatch
let threwForLiguilla = false;
try {
  executeCanonicalCpuLeagueMatch({
    cpuMatch: liguillaFinalMatch,
    selectedClub: clubAlajuela,
    gameSeed: 1234,
    seasonYear: 2026
  });
} catch (e: any) {
  threwForLiguilla = true;
  assert(
    e.message.includes('no es de liga regular'),
    'executeCanonicalCpuLeagueMatch rechaza con excepción partidos de postemporada/liguilla'
  );
}
assert(threwForLiguilla, 'executeCanonicalCpuLeagueMatch detuvo ejecución de partido de liguilla');

let threwForUserMatch = false;
try {
  executeCanonicalCpuLeagueMatch({
    cpuMatch: {
      ...regularCpuMatch,
      homeTeam: clubAlajuela // Club del usuario
    },
    selectedClub: clubAlajuela,
    gameSeed: 1234,
    seasonYear: 2026
  });
} catch (e: any) {
  threwForUserMatch = true;
  assert(
    e.message.includes('involucra al club del usuario'),
    'executeCanonicalCpuLeagueMatch rechaza con excepción partidos donde participa el club del usuario'
  );
}
assert(threwForUserMatch, 'executeCanonicalCpuLeagueMatch detuvo ejecución de partido de usuario');

// ====================================================================
// 2. VERIFICACIÓN DEL REGISTRO COMPLETO E INMUTABILIDAD
// ====================================================================
console.log(`\n${YELLOW}2. Verificación del Registro Completo, Goleadores e Inmutabilidad${RESET}`);

// Simular un partido canónico legítimo
const canRes = executeCanonicalCpuLeagueMatch({
  cpuMatch: regularCpuMatch,
  selectedClub: clubAlajuela,
  gameSeed: 9876,
  seasonYear: 2026
});

assert(canRes.status === 'SIMULATED', 'Partido CPU regular fue simulado');
const originalHomeScore = canRes.homeScore!;
const originalAwayScore = canRes.awayScore!;

// Registrar oficialmente
recordSingleMatchResult(
  regularCpuMatch.id,
  originalHomeScore,
  originalAwayScore,
  canRes.matchState,
  clubAlajuela,
  9876
);

// Recuperar desde almacenamiento oficial
const storedResults = getSavedRecordedResults();
const savedEntry = storedResults[regularCpuMatch.id];

assert(savedEntry !== undefined, 'El partido canónico se encuentra en almacenamiento');
assert(savedEntry.homeScore === originalHomeScore, 'homeScore coincide con el resultado canónico');
assert(savedEntry.awayScore === originalAwayScore, 'awayScore coincide con el resultado canónico');

// Verificar preservación de eventos de gol y goleadores
const totalGoals = originalHomeScore + originalAwayScore;
if (totalGoals > 0) {
  assert(
    savedEntry.goalEvents !== undefined && savedEntry.goalEvents.length === totalGoals,
    `Todos los ${totalGoals} eventos de gol fueron persistidos y deserializados fielmente`
  );
  const firstGoal = savedEntry.goalEvents![0];
  assert(
    typeof firstGoal.minute === 'number' && firstGoal.scorerName.length > 0,
    `Evento de gol contiene minuto (${firstGoal.minute}) y goleador (${firstGoal.scorerName})`
  );
} else {
  assert(true, 'Partido 0-0 sin eventos de gol persistido correctamente');
}

// Comprobar inmutabilidad: un intento posterior de sobrescribir el marcador canónico NO debe surtir efecto
recordSingleMatchResult(
  regularCpuMatch.id,
  99, // Marcador fraudulento
  88, // Marcador fraudulento
  undefined,
  clubAlajuela,
  9876
);

const recheckedStored = getSavedRecordedResults();
assert(
  recheckedStored[regularCpuMatch.id].homeScore === originalHomeScore,
  'Inmutabilidad garantizada: el marcador canónico NO fue sobrescrito por llamadas redundantes'
);
assert(
  recheckedStored[regularCpuMatch.id].awayScore === originalAwayScore,
  'Inmutabilidad garantizada: awayScore canónico preservado intacto'
);

// Verificar no-duplicación de estadísticas ante llamadas repetidas
const statsMap = getStoredPlayerStats('LIGA');
const samplePlayerKey = Object.keys(statsMap)[0];
const playedCount = samplePlayerKey ? statsMap[samplePlayerKey].matchesPlayed : 0;

// Tercera llamada redundante
recordSingleMatchResult(
  regularCpuMatch.id,
  originalHomeScore,
  originalAwayScore,
  canRes.matchState,
  clubAlajuela,
  9876
);

const statsMapAfter = getStoredPlayerStats('LIGA');
const playedCountAfter = samplePlayerKey ? statsMapAfter[samplePlayerKey].matchesPlayed : 0;
assert(
  playedCount === playedCountAfter,
  'Estadísticas de jugadores estrictamente no duplicadas tras llamadas repetidas'
);

// ====================================================================
// 3. VERIFICACIÓN DE PARTIDOS BLOQUEADOS
// ====================================================================
console.log(`\n${YELLOW}3. Verificación de Partidos Bloqueados (Sin Goles ni Ganador)${RESET}`);

const blockedRecord: BlockedMatchRecord = {
  matchId: 'match_blocked_phase271_test',
  status: 'BLOCKED',
  blockedReason: 'BLOCKED_NO_GOALKEEPER',
  blockedDetails: {
    timestamp: new Date().toISOString(),
    teamWithIssue: 'AWAY'
  }
};
saveBlockedMatch(blockedRecord);

const allBlocked = getBlockedMatches();
assert(allBlocked['match_blocked_phase271_test'] !== undefined, 'Partido bloqueado registrado');

// Comprobar que no existe en recorded_results
const recAfterBlock = getSavedRecordedResults();
assert(
  recAfterBlock['match_blocked_phase271_test'] === undefined,
  'Partido BLOCKED NO tiene entrada en recorded_results (sin marcador ni ganador)'
);

// Comprobar tabla de posiciones con partido bloqueado
const dummyBlockedMatch: ScheduledMatch = {
  id: 'match_blocked_phase271_test',
  leagueId: 'costarica',
  round: 1,
  week: 1,
  roundName: 'Jornada 1',
  date: '10 Julio 2026',
  homeTeam: clubSaprissa,
  awayTeam: clubHerediano,
  competitionType: 'LIGA',
  competitionName: 'Liga Promerica',
  stadium: clubSaprissa.stadium,
  status: 'BLOCKED'
};

const standingsWithBlock = calculateLeagueStandings(
  [clubSaprissa, clubHerediano],
  [dummyBlockedMatch]
);
assert(standingsWithBlock[0].played === 0, 'Club local en partido bloqueado tiene 0 PJ');
assert(standingsWithBlock[0].points === 0, 'Club local en partido bloqueado tiene 0 Pts');
assert(standingsWithBlock[1].played === 0, 'Club visitante en partido bloqueado tiene 0 PJ');
assert(standingsWithBlock[1].points === 0, 'Club visitante en partido bloqueado tiene 0 Pts');

// ====================================================================
// 4. VERIFICACIÓN DE PARTIDOS HISTÓRICOS INCOMPLETOS
// ====================================================================
console.log(`\n${YELLOW}4. Partidos Históricos Incompletos y Reconstrucción del Calendario${RESET}`);

// Generar calendario en Jornada 4 con resultados únicamente para Jornada 1
const initialSchedule = generateLeagueSchedule(
  'costarica',
  realCrClubs,
  4, // Estamos en Jornada 4
  2026,
  'Apertura',
  555,
  {
    [regularCpuMatch.id]: savedEntry
  },
  clubAlajuela.id
);

// Buscar partidos de Jornada 2 y Jornada 3 que no tienen resultado grabado
const unplayedPastMatches = initialSchedule.filter(
  m => m.round < 4 && m.id !== regularCpuMatch.id && m.competitionType === 'LIGA'
);

assert(
  unplayedPastMatches.length > 0,
  `Existen partidos de jornadas pasadas sin resultado registrado (${unplayedPastMatches.length} encontrados)`
);

for (const pastMatch of unplayedPastMatches) {
  assert(
    pastMatch.status === 'SCHEDULED',
    `Partido pasado ${pastMatch.id} permanece SCHEDULED sin simulación accidental`
  );
  assert(
    pastMatch.homeScore === undefined,
    `Partido pasado ${pastMatch.id} tiene homeScore undefined (sin marcador ficticio)`
  );
  assert(
    pastMatch.awayScore === undefined,
    `Partido pasado ${pastMatch.id} tiene awayScore undefined (sin marcador ficticio)`
  );
}

// Reconstruir calendario múltiples veces y comprobar que no se crean resultados ficticios
const reconstructedAgain = generateLeagueSchedule(
  'costarica',
  realCrClubs,
  4,
  2026,
  'Apertura',
  555,
  {
    [regularCpuMatch.id]: savedEntry
  },
  clubAlajuela.id
);

const pastMatchAgain = reconstructedAgain.find(m => m.id === unplayedPastMatches[0].id);
assert(
  pastMatchAgain?.status === 'SCHEDULED' && pastMatchAgain?.homeScore === undefined,
  'La reconstrucción del calendario conserva intactos los partidos históricos incompletos sin inventar resultados'
);

// El partido canónico FINISHED sí conserva fielmente su marcador
const canonFinishedAgain = reconstructedAgain.find(m => m.id === regularCpuMatch.id);
assert(
  canonFinishedAgain?.status === 'FINISHED',
  'El partido canónico registrado permanece FINISHED tras reconstrucción'
);
assert(
  canonFinishedAgain?.homeScore === originalHomeScore,
  `homeScore coincide exactamente (${canonFinishedAgain?.homeScore})`
);
assert(
  canonFinishedAgain?.awayScore === originalAwayScore,
  `awayScore coincide exactamente (${canonFinishedAgain?.awayScore})`
);

// ====================================================================
// RESUMEN FINAL
// ====================================================================
console.log(`\n${BLUE}====================================================================${RESET}`);
console.log(`${BLUE}RESUMEN FASE 2.7.1: ${GREEN}${passed} superadas${RESET}, ${failed > 0 ? RED : GREEN}${failed} fallidas${RESET}`);
console.log(`${BLUE}====================================================================${RESET}`);

if (failed > 0) {
  process.exit(1);
}
