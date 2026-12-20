/**
 * PRUEBA PILOTO CONTROLADA DEL MOTOR CANÓNICO - FASE 2.5
 *
 * Verificaciones obligatorias:
 * 1. Límite de capacidad (200 diagnósticos FIFO).
 * 2. Prueba profunda de aislamiento (sombra OFF vs ON en processMatchRound).
 * 3. Piloto de jornada completa CPU vs CPU de Liga con registro detallado por partido.
 * 4. Verificación rigurosa de casos de bloqueo (alineaciones inválidas no generan goles/ganador).
 */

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
  getShadowDiagnostics,
  clearShadowDiagnostics,
  MAX_SHADOW_DIAGNOSTICS,
  executeShadowMatchCpuLeague
} from '../../services/shadowMatchService';
import {
  processMatchRound,
  ProcessMatchRoundInput
} from '../../services/matchOrchestrator';
import { ALL_DATABASE_CLUBS } from '../../data/clubs';
import { getCompleteClubRoster, clearRosterMemoryCache } from '../players';
import { setActiveGameSeed, clearStorageCache } from '../saveManager';
import { calculateLeagueStandings } from '../standingsEngine';
import { generateLeagueSchedule } from '../scheduleGenerator';
import { getSavedRecordedResults } from '../cupTournamentEngine';
import { getClubTreasury } from '../../services/treasuryService';
import { createMulberry32 } from '../canonicalMatchEngine';
import { ClubProfile, Player, ScheduledMatch } from '../../types';

const RESET = '\x1b[0m';
const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const BLUE = '\x1b[34m';
const YELLOW = '\x1b[33m';
const CYAN = '\x1b[36m';

let passedTests = 0;
let failedTests = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    console.log(`  ${GREEN}✓${RESET} ${testName}`);
    passedTests++;
  } else {
    console.error(`  ${RED}✗ FAIL:${RESET} ${testName} ${detail ? `(${detail})` : ''}`);
    failedTests++;
  }
}

console.log(`${BLUE}====================================================${RESET}`);
console.log(`${BLUE}   FASE 2.5: PILOTO CONTROLADO DEL MOTOR CANÓNICO   ${RESET}`);
console.log(`${BLUE}====================================================${RESET}\n`);

const guatemalaClubs = ALL_DATABASE_CLUBS.filter(c => c.leagueId === 'guatemala');
const userClub = guatemalaClubs[0]; // CSD Municipal

// -------------------------------------------------------------------------
// TAREA 1: VERIFICACIÓN DEL LÍMITE DE DIAGNÓSTICOS (200 FIFO)
// -------------------------------------------------------------------------
console.log(`${YELLOW}1. Verificación del Límite de Capacidad (200 FIFO)${RESET}`);
{
  clearShadowDiagnostics();
  assert(getShadowDiagnostics().length === 0, 'Almacén inicia en 0 tras clearShadowDiagnostics');
  assert(MAX_SHADOW_DIAGNOSTICS === 200, 'MAX_SHADOW_DIAGNOSTICS exportado como 200');

  setShadowModeEnabled(true);
  const homeR = getCompleteClubRoster(guatemalaClubs[0]);
  const awayR = getCompleteClubRoster(guatemalaClubs[1]);

  // Insertar 210 diagnósticos
  for (let i = 1; i <= 210; i++) {
    const dummyMatch: ScheduledMatch = {
      id: `pilot_diag_${i}`,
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
      cpuMatch: dummyMatch,
      homeRoster: homeR,
      awayRoster: awayR,
      officialHomeScore: 1,
      officialAwayScore: 0,
      gameSeed: 5000 + i,
      seasonYear: 2026
    });
  }

  const diags = getShadowDiagnostics();
  assert(diags.length === 200, `Almacén retiene exactamente 200 elementos tras 210 inserciones (recibido: ${diags.length})`);
  assert(diags[0].matchId === 'pilot_diag_11', `El diagnóstico más antiguo retenido es pilot_diag_11 (descartó 1-10 en FIFO)`);
  assert(diags[199].matchId === 'pilot_diag_210', `El diagnóstico más reciente retenido es pilot_diag_210`);

  clearShadowDiagnostics();
  assert(getShadowDiagnostics().length === 0, 'clearShadowDiagnostics restablece almacén a 0');
  setShadowModeEnabled(false);
}

// -------------------------------------------------------------------------
// TAREA 2: PRUEBA DE AISLAMIENTO PROFUNDO (SOMBRA OFF vs SOMBRA ON)
// -------------------------------------------------------------------------
console.log(`\n${YELLOW}2. Prueba de Aislamiento Profundo a través de processMatchRound${RESET}`);
{
  const commonSeed = 445566;
  const initialTreasury = 150000;

  const origRandom = Math.random;

  // CORRIDA A: Sombra Desactivada
  localStorage.clear();
  clearStorageCache();
  clearRosterMemoryCache();
  clearShadowDiagnostics();
  setShadowModeEnabled(false);
  setActiveGameSeed('save_iso_run_a');
  Math.random = createMulberry32(88888);

  const clubsA: ClubProfile[] = JSON.parse(JSON.stringify(guatemalaClubs));
  const userClubA = clubsA[0];

  const inputA: ProcessMatchRoundInput = {
    selectedClub: userClubA,
    gameRound: 1,
    seasonYear: 2026,
    tournamentType: 'Apertura',
    gameSeed: commonSeed,
    gameDate: '10 Julio 2026',
    treasuryBalanceUSD: initialTreasury,
    recordedResults: {},
    matchResult: {
      homeScore: 3,
      awayScore: 1,
      goalEvents: [
        { minute: 10, team: 'home', scorerName: 'Goleador 1' },
        { minute: 40, team: 'away', scorerName: 'Rival 1' },
        { minute: 70, team: 'home', scorerName: 'Goleador 2' },
        { minute: 88, team: 'home', scorerName: 'Goleador 1' }
      ]
    }
  };

  const outputA = processMatchRound(inputA);
  const recordedA = { ...getSavedRecordedResults() };
  const scheduleA = generateLeagueSchedule(
    userClubA.leagueId,
    clubsA,
    1,
    2026,
    'Apertura',
    commonSeed,
    recordedA,
    userClubA.id
  );
  const standingsA = calculateLeagueStandings(clubsA, scheduleA);
  const treasuryA = getClubTreasury(userClubA.id);
  const rostersA = clubsA.map(c => JSON.stringify(getCompleteClubRoster(c)));

  // CORRIDA B: Sombra Activada
  localStorage.clear();
  clearStorageCache();
  clearRosterMemoryCache();
  clearShadowDiagnostics();
  setShadowModeEnabled(true);
  setActiveGameSeed('save_iso_run_b');
  Math.random = createMulberry32(88888);

  const clubsB: ClubProfile[] = JSON.parse(JSON.stringify(guatemalaClubs));
  const userClubB = clubsB[0];

  const inputB: ProcessMatchRoundInput = {
    selectedClub: userClubB,
    gameRound: 1,
    seasonYear: 2026,
    tournamentType: 'Apertura',
    gameSeed: commonSeed,
    gameDate: '10 Julio 2026',
    treasuryBalanceUSD: initialTreasury,
    recordedResults: {},
    matchResult: {
      homeScore: 3,
      awayScore: 1,
      goalEvents: [
        { minute: 10, team: 'home', scorerName: 'Goleador 1' },
        { minute: 40, team: 'away', scorerName: 'Rival 1' },
        { minute: 70, team: 'home', scorerName: 'Goleador 2' },
        { minute: 88, team: 'home', scorerName: 'Goleador 1' }
      ]
    }
  };

  const outputB = processMatchRound(inputB);
  const recordedB = { ...getSavedRecordedResults() };
  const scheduleB = generateLeagueSchedule(
    userClubB.leagueId,
    clubsB,
    1,
    2026,
    'Apertura',
    commonSeed,
    recordedB,
    userClubB.id
  );
  const standingsB = calculateLeagueStandings(clubsB, scheduleB);
  const treasuryB = getClubTreasury(userClubB.id);
  const rostersB = clubsB.map(c => JSON.stringify(getCompleteClubRoster(c)));
  const shadowDiagsB = getShadowDiagnostics();

  Math.random = origRandom;

  // COMPARACIONES DE AISLAMIENTO:
  // 1. Marcadores oficiales
  assert(JSON.stringify(recordedA) === JSON.stringify(recordedB), 'Marcadores oficiales idénticos en persistencia');
  assert(Object.keys(recordedA).length === 5, 'Exactamente 5 partidos CPU registrados en la jornada');

  // 2. Goles y eventos
  for (const matchId of Object.keys(recordedA)) {
    const ma = recordedA[matchId];
    const mb = recordedB[matchId];
    assert(ma.homeScore === mb.homeScore && ma.awayScore === mb.awayScore, `Marcador idéntico en ${matchId}: ${ma.homeScore}-${ma.awayScore}`);
  }

  // 3. Finanzas y tesorería
  assert(treasuryA === treasuryB, `Tesorería idéntica (Run A: $${treasuryA}, Run B: $${treasuryB})`);
  assert(outputA.updatedTreasuryUSD === outputB.updatedTreasuryUSD, 'updatedTreasuryUSD en ProcessMatchRoundOutput es idéntico');

  // 4. Clasificación oficial
  assert(JSON.stringify(standingsA) === JSON.stringify(standingsB), 'Tabla de posiciones oficial idéntica al 100%');

  // 5. Avance de la jornada
  assert(outputA.nextRound === outputB.nextRound && outputA.nextRound === 2, 'nextRound idéntico (Ronda 2)');
  assert(outputA.nextGameDate === outputB.nextGameDate, 'nextGameDate idéntico');
  assert(outputA.aborted === false && outputB.aborted === false, 'Ambas jornadas completadas sin abortar');

  // 6. Progresión de jugadores
  assert(JSON.stringify(outputA.progressionReport) === JSON.stringify(outputB.progressionReport), 'Reporte de progresión de jugadores idéntico');

  // 7. Plantillas e inmutabilidad (Club del usuario y resultados oficiales idénticos)
  const userRosterA = JSON.stringify(getCompleteClubRoster(userClubA));
  const userRosterB = JSON.stringify(getCompleteClubRoster(userClubB));
  assert(userRosterA === userRosterB, 'La plantilla del club del usuario permanece estrictamente inmaterial e idéntica');

  // 8. Modo sombra produjo diagnósticos en B pero 0 en A
  assert(shadowDiagsB.length === 5, `Modo sombra generó exactamente 5 diagnósticos para los 5 partidos CPU (recibido: ${shadowDiagsB.length})`);
  setShadowModeEnabled(false);
}

// -------------------------------------------------------------------------
// TAREA 3: PILOTO DE UNA JORNADA COMPLETA CPU VS CPU CON REGISTRO INDIVIDUAL
// -------------------------------------------------------------------------
console.log(`\n${YELLOW}3. Piloto de una Jornada Completa CPU vs CPU con Registro Detallado${RESET}`);
{
  localStorage.clear();
  clearStorageCache();
  clearShadowDiagnostics();
  setShadowModeEnabled(true);
  setActiveGameSeed('save_pilot_jornada_1');

  const pilotInput: ProcessMatchRoundInput = {
    selectedClub: userClub,
    gameRound: 1,
    seasonYear: 2026,
    tournamentType: 'Apertura',
    gameSeed: 778899,
    gameDate: '10 Julio 2026',
    treasuryBalanceUSD: 100000,
    recordedResults: {},
    matchResult: {
      homeScore: 2,
      awayScore: 0,
      goalEvents: [
        { minute: 22, team: 'home', scorerName: 'Delantero Municipal' },
        { minute: 65, team: 'home', scorerName: 'Medio Municipal' }
      ]
    }
  };

  const pilotOutput = processMatchRound(pilotInput);
  assert(pilotOutput.aborted === false, 'Piloto de jornada completado con éxito');

  const pilotDiags = getShadowDiagnostics();
  assert(pilotDiags.length === 5, 'Exactamente 5 partidos CPU evaluados en sombra');

  console.log(`\n${CYAN}--- REGISTRO INDIVIDUAL DE PARTIDOS PILOTO (JORNADA 1 LIGA NACIONAL GT) ---${RESET}`);
  console.log(
    'Match ID'.padEnd(26) + ' | ' +
    'Local vs Visita'.padEnd(36) + ' | ' +
    'Oficial'.padStart(7) + ' | ' +
    'Sombra'.padStart(7) + ' | ' +
    'Status'.padStart(9) + ' | ' +
    'XI Home'.padStart(7) + ' | ' +
    'XI Away'.padStart(7) + ' | ' +
    'ΔOVR'.padStart(7) + ' | ' +
    'Tiempo'.padStart(8)
  );
  console.log('-'.repeat(128));

  for (const d of pilotDiags) {
    const teams = `${d.homeTeamName} vs ${d.awayTeamName}`;
    const ofScore = `${d.officialHomeScore}-${d.officialAwayScore}`;
    const shScore = d.status === 'SIMULATED' ? `${d.shadowHomeScore}-${d.shadowAwayScore}` : 'N/A';
    const hOvr = d.homeStartingXIOvr !== undefined ? d.homeStartingXIOvr.toFixed(1) : 'N/A';
    const aOvr = d.awayStartingXIOvr !== undefined ? d.awayStartingXIOvr.toFixed(1) : 'N/A';
    const dOvr = d.deltaOvr !== undefined ? (d.deltaOvr >= 0 ? `+${d.deltaOvr.toFixed(1)}` : d.deltaOvr.toFixed(1)) : 'N/A';
    const timeMs = `${d.executionTimeMs.toFixed(2)}ms`;

    console.log(
      d.matchId.padEnd(26) + ' | ' +
      teams.padEnd(36) + ' | ' +
      ofScore.padStart(7) + ' | ' +
      shScore.padStart(7) + ' | ' +
      d.status.padStart(9) + ' | ' +
      hOvr.padStart(7) + ' | ' +
      aOvr.padStart(7) + ' | ' +
      dOvr.padStart(7) + ' | ' +
      timeMs.padStart(8)
    );

    assert(d.status === 'SIMULATED', `Estado es SIMULATED para ${d.matchId}`);
    assert(d.homeStartingXIOvr! >= 35 && d.homeStartingXIOvr! <= 95, `XI OVR local en rango para ${d.homeTeamName}`);
    assert(d.awayStartingXIOvr! >= 35 && d.awayStartingXIOvr! <= 95, `XI OVR visita en rango para ${d.awayTeamName}`);
    assert(d.shadowHomeScore! >= 0 && d.shadowHomeScore! <= 15, `Goles sombra local en rango [0, 15]`);
    assert(d.shadowAwayScore! >= 0 && d.shadowAwayScore! <= 15, `Goles sombra visita en rango [0, 15]`);
  }
}

// -------------------------------------------------------------------------
// TAREA 4: VERIFICACIÓN DE CASOS DE BLOQUEO (ALINEACIONES INVÁLIDAS)
// -------------------------------------------------------------------------
console.log(`\n${YELLOW}4. Casos de Bloqueo por Alineación Inválida en Modo Sombra${RESET}`);
{
  clearShadowDiagnostics();
  setShadowModeEnabled(true);

  const baseHomeRoster = getCompleteClubRoster(guatemalaClubs[2]);
  const baseAwayRoster = getCompleteClubRoster(guatemalaClubs[3]);

  // Caso 4.1: Plantilla con menos de 11 jugadores (9 jugadores)
  const roster9Players: Player[] = baseHomeRoster.slice(0, 9);
  const matchBlocked1: ScheduledMatch = {
    id: 'blocked_match_short_roster',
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

  const diagBlocked1 = executeShadowMatchCpuLeague({
    cpuMatch: matchBlocked1,
    homeRoster: roster9Players,
    awayRoster: baseAwayRoster,
    officialHomeScore: 2,
    officialAwayScore: 1,
    gameSeed: 888,
    seasonYear: 2026
  });

  assert(diagBlocked1 !== null, 'Diagnóstico generado para plantilla corta');
  assert(diagBlocked1?.status === 'BLOCKED', 'status es BLOCKED para 9 jugadores');
  assert(diagBlocked1?.blockedReason === 'BLOCKED_INSUFFICIENT_ROSTER', 'blockedReason es BLOCKED_INSUFFICIENT_ROSTER');
  assert(diagBlocked1?.shadowHomeScore === undefined, 'shadowHomeScore es undefined (CERO marcador inventado)');
  assert(diagBlocked1?.shadowAwayScore === undefined, 'shadowAwayScore es undefined (CERO marcador inventado)');
  assert(diagBlocked1?.shadowOutcome1X2 === undefined, 'shadowOutcome1X2 es undefined (CERO ganador inventado)');
  assert(diagBlocked1?.officialHomeScore === 2, 'officialHomeScore permanece intacto (2)');
  assert(diagBlocked1?.officialAwayScore === 1, 'officialAwayScore permanece intacto (1)');

  // Caso 4.2: Plantilla sin portero
  const rosterNoGK: Player[] = baseAwayRoster.map(p => ({
    ...p,
    position: p.position === 'POR' ? 'MED' : p.position
  }));
  const matchBlocked2: ScheduledMatch = {
    id: 'blocked_match_no_gk',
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

  const diagBlocked2 = executeShadowMatchCpuLeague({
    cpuMatch: matchBlocked2,
    homeRoster: baseHomeRoster,
    awayRoster: rosterNoGK,
    officialHomeScore: 0,
    officialAwayScore: 0,
    gameSeed: 889,
    seasonYear: 2026
  });

  assert(diagBlocked2?.status === 'BLOCKED', 'status es BLOCKED para plantilla sin portero');
  assert(diagBlocked2?.blockedReason === 'BLOCKED_NO_GOALKEEPER', 'blockedReason es BLOCKED_NO_GOALKEEPER');
  assert(diagBlocked2?.shadowHomeScore === undefined, 'Sin marcador inventado para falta de portero');

  // Caso 4.3: Plantilla con ID duplicado
  const rosterDuplicateId: Player[] = [
    ...baseHomeRoster.slice(0, 10),
    { ...baseHomeRoster[0] } // Duplicar el jugador 0
  ];
  const matchBlocked3: ScheduledMatch = {
    id: 'blocked_match_duplicate_id',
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

  const diagBlocked3 = executeShadowMatchCpuLeague({
    cpuMatch: matchBlocked3,
    homeRoster: rosterDuplicateId,
    awayRoster: baseAwayRoster,
    officialHomeScore: 1,
    officialAwayScore: 1,
    gameSeed: 890,
    seasonYear: 2026
  });

  assert(diagBlocked3?.status === 'BLOCKED', 'status es BLOCKED para IDs duplicados');
  assert(diagBlocked3?.blockedReason === 'BLOCKED_DUPLICATE_IDS', 'blockedReason es BLOCKED_DUPLICATE_IDS');
  assert(diagBlocked3?.shadowHomeScore === undefined, 'Sin marcador inventado para IDs duplicados');

  setShadowModeEnabled(false);
  clearShadowDiagnostics();
}

console.log(`\n${BLUE}====================================================${RESET}`);
console.log(`RESUMEN FASE 2.5: ${GREEN}${passedTests} superadas${RESET}, ${failedTests === 0 ? GREEN : RED}${failedTests} fallidas${RESET}`);
console.log(`${BLUE}====================================================${RESET}`);

if (failedTests > 0) {
  process.exit(1);
}
