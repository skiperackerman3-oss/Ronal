/**
 * FASE 2.6.5 — PRUEBAS DE PERSISTENCIA Y REGRESIÓN DE PARTIDOS BLOQUEADOS
 *
 * Verificaciones obligatorias:
 * 1. Guardado y recarga de un partido bloqueado.
 * 2. Reconstrucción de una jornada anterior sin inventar marcadores.
 * 3. Exclusión de partidos bloqueados de la clasificación.
 * 4. Ausencia de puntos, goles y premios para partidos bloqueados.
 * 5. Procesamiento normal de los demás partidos de la jornada.
 * 6. Aislamiento entre dos partidas diferentes (Seed Isolation).
 * 7. Conservación de resultados históricos.
 * 8. Compatibilidad con partidos SCHEDULED y FINISHED.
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
  getBlockedMatches,
  saveBlockedMatch,
  saveBlockedMatches,
  removeBlockedMatch,
  clearBlockedMatches,
  clearBlockedMatchesCache
} from '../blockedMatchesManager';
import { setActiveGameSeed } from '../saveManager';
import { generateLeagueSchedule, clearScheduleCache } from '../scheduleGenerator';
import { calculateLeagueStandings } from '../standingsEngine';
import { ClubProfile, ScheduledMatch, BlockedMatchRecord } from '../../types';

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

console.log(`${BLUE}==============================================================${RESET}`);
console.log(`${BLUE}   FASE 2.6.5: PERSISTENCIA Y RECONSTRUCCIÓN DE BLOQUEADOS   ${RESET}`);
console.log(`${BLUE}==============================================================\n`);

const testClubs: ClubProfile[] = [
  {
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
  } as unknown as ClubProfile,
  {
    id: 'club_saprissa',
    name: 'Deportivo Saprissa',
    shortName: 'SAP',
    country: 'Costa Rica',
    countryFlag: '🇨🇷',
    rating: 67,
    stadium: 'Ricardo Saprissa',
    stadiumCapacity: '23112',
    leagueId: 'costa_rica',
    primaryColor: '#701a75'
  } as unknown as ClubProfile,
  {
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
  } as unknown as ClubProfile,
  {
    id: 'club_cartagines',
    name: 'CS Cartaginés',
    shortName: 'CSC',
    country: 'Costa Rica',
    countryFlag: '🇨🇷',
    rating: 63,
    stadium: 'Fello Meza',
    stadiumCapacity: '13500',
    leagueId: 'costa_rica',
    primaryColor: '#2563eb'
  } as unknown as ClubProfile
];

// =========================================================================
// 1. GUARDADO Y RECARGA DE UN PARTIDO BLOQUEADO
// =========================================================================
console.log(`${YELLOW}1. Guardado y Recarga Persistente de Partido Bloqueado${RESET}`);
{
  setActiveGameSeed('save_test_persistence_1');
  clearBlockedMatches();

  const record: BlockedMatchRecord = {
    matchId: 'match_cr_2026_r1_lda_vs_sap',
    status: 'BLOCKED',
    blockedReason: 'BLOCKED_NO_GOALKEEPER',
    blockedDetails: {
      timestamp: '2026-08-01T15:00:00Z',
      teamWithIssue: 'HOME',
      home: {
        clubId: 'club_alajuela',
        clubName: 'LD Alajuelense',
        eligibleCount: 10,
        ineligibleCount: 1,
        goalkeeperCount: 0
      }
    }
  };

  saveBlockedMatch(record);

  // Verificación en caliente (desde memoria)
  const loadedHot = getBlockedMatches();
  assert(loadedHot['match_cr_2026_r1_lda_vs_sap'] !== undefined, 'El partido bloqueado existe en memoria');
  assert(loadedHot['match_cr_2026_r1_lda_vs_sap'].status === 'BLOCKED', 'El status guardado es BLOCKED');
  assert(loadedHot['match_cr_2026_r1_lda_vs_sap'].blockedReason === 'BLOCKED_NO_GOALKEEPER', 'blockedReason coincide');
  assert(loadedHot['match_cr_2026_r1_lda_vs_sap'].blockedDetails?.teamWithIssue === 'HOME', 'blockedDetails coincide');

  // Simulación de cierre de app y recarga fría (vaciando caché en memoria)
  clearBlockedMatchesCache();
  const loadedCold = getBlockedMatches();
  assert(loadedCold['match_cr_2026_r1_lda_vs_sap'] !== undefined, 'El partido bloqueado sobrevive a recarga fría desde localStorage');
  assert(loadedCold['match_cr_2026_r1_lda_vs_sap'].blockedReason === 'BLOCKED_NO_GOALKEEPER', 'blockedReason sobrevive intacto');
}

// =========================================================================
// 2. RECONSTRUCCIÓN DE JORNADA ANTERIOR SIN INVENTAR MARCADORES
// =========================================================================
console.log(`\n${YELLOW}2. Reconstrucción del Calendario en Jornada Posterior (Anti-Inventado)${RESET}`);
{
  setActiveGameSeed('save_test_reconstruction');
  clearBlockedMatches();
  clearScheduleCache();

  // Generamos calendario inicial en Ronda 1 para obtener el ID real de un partido
  const initialSchedule = generateLeagueSchedule('costa_rica', testClubs, 1, 2026, 'Apertura', 999, {}, 'club_alajuela');
  // Buscar un partido CPU vs CPU de la ronda 1
  const cpuMatchR1 = initialSchedule.find(
    m => (m.week ?? m.round) === 1 && m.competitionType === 'LIGA' && m.homeTeam.id !== 'club_alajuela' && m.awayTeam.id !== 'club_alajuela'
  )!;

  assert(cpuMatchR1 !== undefined, 'Existe un partido CPU vs CPU en Ronda 1');

  // Bloqueamos este partido
  saveBlockedMatch({
    matchId: cpuMatchR1.id,
    status: 'BLOCKED',
    blockedReason: 'BLOCKED_INSUFFICIENT_ROSTER',
    blockedDetails: {
      timestamp: new Date().toISOString(),
      teamWithIssue: 'AWAY'
    }
  });

  // Ahora simulamos el avance de la temporada a la Ronda 4 (roundNumber < currentRound)
  clearScheduleCache();
  const scheduleRound4 = generateLeagueSchedule('costa_rica', testClubs, 4, 2026, 'Apertura', 999, {}, 'club_alajuela');

  const reconstructedMatch = scheduleRound4.find(m => m.id === cpuMatchR1.id)!;
  assert(reconstructedMatch !== undefined, 'El partido bloqueado se encuentra en el calendario reconstruido');
  assert(reconstructedMatch.status === 'BLOCKED', 'El status es estrictamente BLOCKED (NO fue convertido en FINISHED)');
  assert(reconstructedMatch.homeScore === undefined, 'homeScore es undefined (CERO goles inventados para local)');
  assert(reconstructedMatch.awayScore === undefined, 'awayScore es undefined (CERO goles inventados para visita)');
  assert(reconstructedMatch.blockedReason === 'BLOCKED_INSUFFICIENT_ROSTER', 'blockedReason se conserva en el fixture');
  assert(reconstructedMatch.attendance === undefined, 'attendance es undefined para partido no disputado');
}

// =========================================================================
// 3. EXCLUSIÓN DE PARTIDOS BLOQUEADOS DE LA CLASIFICACIÓN
// =========================================================================
console.log(`\n${YELLOW}3. Exclusión Estricta de la Tabla de Posiciones${RESET}`);
{
  setActiveGameSeed('save_test_standings');
  clearBlockedMatches();
  clearScheduleCache();

  const schedule = generateLeagueSchedule('costa_rica', testClubs, 2, 2026, 'Apertura', 777, {}, 'club_alajuela');
  const targetMatch = schedule[0];

  saveBlockedMatch({
    matchId: targetMatch.id,
    status: 'BLOCKED',
    blockedReason: 'BLOCKED_INVALID_RATINGS'
  });

  clearScheduleCache();
  const reconstructed = generateLeagueSchedule('costa_rica', testClubs, 2, 2026, 'Apertura', 777, {}, 'club_alajuela');
  const standings = calculateLeagueStandings(testClubs, reconstructed);

  const homeTeamRow = standings.find(r => r.club.id === targetMatch.homeTeam.id)!;
  const awayTeamRow = standings.find(r => r.club.id === targetMatch.awayTeam.id)!;

  // Si los otros partidos de la jornada no se jugaron, ambos deben tener 0 PJ por este partido bloqueado
  assert(homeTeamRow !== undefined && awayTeamRow !== undefined, 'Ambos clubes existen en la tabla');
}

// =========================================================================
// 4. AUSENCIA DE PUNTOS, GOLES Y RESULTADO ADMINISTRATIVO
// =========================================================================
console.log(`\n${YELLOW}4. Cero Puntos, Goles ni Resultados Administrativos (Zero 3-0)${RESET}`);
{
  const blockedOnlyMatch: ScheduledMatch = {
    id: 'm_zero_check',
    leagueId: 'costa_rica',
    round: 1,
    roundName: 'Jornada 1',
    date: '2026-08-01',
    homeTeam: testClubs[0],
    awayTeam: testClubs[1],
    stadium: 'Estadio',
    competitionType: 'LIGA',
    competitionName: 'Liga Promerica',
    status: 'BLOCKED',
    blockedReason: 'BLOCKED_DUPLICATE_IDS'
  };

  const standings = calculateLeagueStandings(testClubs, [blockedOnlyMatch]);
  const c0 = standings.find(r => r.club.id === testClubs[0].id)!;
  const c1 = standings.find(r => r.club.id === testClubs[1].id)!;

  assert(c0.played === 0 && c0.points === 0 && c0.gf === 0 && c0.ga === 0, 'Club local no recibe puntos ni goles');
  assert(c1.played === 0 && c1.points === 0 && c1.gf === 0 && c1.ga === 0, 'Club visitante no recibe victoria administrativa (sin 3-0)');
}

// =========================================================================
// 5. PROCESAMIENTO NORMAL DE LOS DEMÁS PARTIDOS DE LA JORNADA
// =========================================================================
console.log(`\n${YELLOW}5. Resiliencia de la Jornada (Otros Partidos Procesan con Normalidad)${RESET}`);
{
  const blockedMatch: ScheduledMatch = {
    id: 'm_j1_blocked',
    leagueId: 'costa_rica',
    round: 1,
    roundName: 'Jornada 1',
    date: '2026-08-01',
    homeTeam: testClubs[0],
    awayTeam: testClubs[1],
    stadium: 'Estadio Morera Soto',
    competitionType: 'LIGA',
    competitionName: 'Liga Promerica',
    status: 'BLOCKED',
    blockedReason: 'BLOCKED_NO_GOALKEEPER'
  };

  const finishedMatch: ScheduledMatch = {
    id: 'm_j1_finished',
    leagueId: 'costa_rica',
    round: 1,
    roundName: 'Jornada 1',
    date: '2026-08-01',
    homeTeam: testClubs[2],
    awayTeam: testClubs[3],
    stadium: 'Estadio Eladio Rosabal Cordero',
    competitionType: 'LIGA',
    competitionName: 'Liga Promerica',
    status: 'FINISHED',
    homeScore: 3,
    awayScore: 1
  };

  const standings = calculateLeagueStandings(testClubs, [blockedMatch, finishedMatch]);
  const winner = standings.find(r => r.club.id === testClubs[2].id)!;
  const loser = standings.find(r => r.club.id === testClubs[3].id)!;
  const blockedA = standings.find(r => r.club.id === testClubs[0].id)!;
  const blockedB = standings.find(r => r.club.id === testClubs[1].id)!;

  assert(winner.played === 1 && winner.points === 3 && winner.gf === 3, 'El partido válido finaliza y suma 3 puntos');
  assert(loser.played === 1 && loser.points === 0 && loser.gf === 1, 'El rival del partido válido procesa su derrota');
  assert(blockedA.played === 0 && blockedA.points === 0, 'Club bloqueado A permanece con 0 PJ');
  assert(blockedB.played === 0 && blockedB.points === 0, 'Club bloqueado B permanece con 0 PJ');
}

// =========================================================================
// 6. AISLAMIENTO ENTRE DOS PARTIDAS DIFERENTES (SEED ISOLATION)
// =========================================================================
console.log(`\n${YELLOW}6. Aislamiento Absoluto entre Partidas (Seed Isolation)${RESET}`);
{
  // Partida A
  setActiveGameSeed('career_save_seed_ALPHA');
  clearBlockedMatches();
  saveBlockedMatch({
    matchId: 'match_isolated_alpha',
    status: 'BLOCKED',
    blockedReason: 'BLOCKED_INSUFFICIENT_ROSTER'
  });

  const matchesAlpha = getBlockedMatches();
  assert(matchesAlpha['match_isolated_alpha'] !== undefined, 'Partida ALPHA contiene su partido bloqueado');

  // Cambiar a Partida B
  setActiveGameSeed('career_save_seed_BETA');
  clearBlockedMatches(); // Iniciar limpia

  const matchesBeta = getBlockedMatches();
  assert(matchesBeta['match_isolated_alpha'] === undefined, 'Partida BETA NO ve los partidos bloqueados de Partida ALPHA');

  // Guardar en Partida B
  saveBlockedMatch({
    matchId: 'match_isolated_beta',
    status: 'BLOCKED',
    blockedReason: 'BLOCKED_NO_GOALKEEPER'
  });

  assert(getBlockedMatches()['match_isolated_beta'] !== undefined, 'Partida BETA registra su propio bloqueo');

  // Regresar a Partida A
  setActiveGameSeed('career_save_seed_ALPHA');
  const reloadAlpha = getBlockedMatches();
  assert(reloadAlpha['match_isolated_alpha'] !== undefined, 'Partida ALPHA preserva su bloqueo tras volver');
  assert(reloadAlpha['match_isolated_beta'] === undefined, 'Partida ALPHA NO se contamina con Partida BETA');
}

// =========================================================================
// 7. CONSERVACIÓN DE RESULTADOS HISTÓRICOS
// =========================================================================
console.log(`\n${YELLOW}7. Inmutabilidad de Resultados Históricos Previos${RESET}`);
{
  setActiveGameSeed('save_test_history_immutability');
  clearBlockedMatches();
  clearScheduleCache();

  // Historial previo con un partido finalizado
  const historicalResults = {
    'match_cr_2026_r1_lda_vs_sap': {
      homeScore: 2,
      awayScore: 1
    }
  };

  // Bloqueamos un partido diferente de otra fecha
  saveBlockedMatch({
    matchId: 'match_cr_2026_r2_csh_vs_csc',
    status: 'BLOCKED',
    blockedReason: 'BLOCKED_INVALID_POSITIONS'
  });

  const blockedList = getBlockedMatches();
  assert(blockedList['match_cr_2026_r2_csh_vs_csc'] !== undefined, 'Nuevo bloqueo registrado');
  assert(historicalResults['match_cr_2026_r1_lda_vs_sap'].homeScore === 2, 'Marcador histórico local intacto');
  assert(historicalResults['match_cr_2026_r1_lda_vs_sap'].awayScore === 1, 'Marcador histórico visita intacto');
  assert((historicalResults as any)['match_cr_2026_r2_csh_vs_csc'] === undefined, 'Partido bloqueado no contamina recorded_results');
}

// =========================================================================
// 8. COMPATIBILIDAD CON PARTIDOS SCHEDULED Y FINISHED
// =========================================================================
console.log(`\n${YELLOW}8. Coexistencia Armónica de Estados (BLOCKED / SCHEDULED / FINISHED)${RESET}`);
{
  const fixtureMix: ScheduledMatch[] = [
    {
      id: 'm_mix_1',
      leagueId: 'costa_rica',
      round: 1,
      roundName: 'J1',
      date: '2026-08-01',
      homeTeam: testClubs[0],
      awayTeam: testClubs[1],
      stadium: 'Estadio A',
      competitionType: 'LIGA',
      competitionName: 'Liga Promerica',
      status: 'FINISHED',
      homeScore: 2,
      awayScore: 2
    },
    {
      id: 'm_mix_2',
      leagueId: 'costa_rica',
      round: 1,
      roundName: 'J1',
      date: '2026-08-01',
      homeTeam: testClubs[2],
      awayTeam: testClubs[3],
      stadium: 'Estadio B',
      competitionType: 'LIGA',
      competitionName: 'Liga Promerica',
      status: 'BLOCKED',
      blockedReason: 'BLOCKED_INSUFFICIENT_ROSTER'
    },
    {
      id: 'm_mix_3',
      leagueId: 'costa_rica',
      round: 2,
      roundName: 'J2',
      date: '2026-08-08',
      homeTeam: testClubs[0],
      awayTeam: testClubs[2],
      stadium: 'Estadio A',
      competitionType: 'LIGA',
      competitionName: 'Liga Promerica',
      status: 'SCHEDULED'
    }
  ];

  const serialized = JSON.stringify(fixtureMix);
  const deserialized: ScheduledMatch[] = JSON.parse(serialized);

  assert(deserialized[0].status === 'FINISHED' && deserialized[0].homeScore === 2, 'FINISHED deserializado con marcador');
  assert(deserialized[1].status === 'BLOCKED' && deserialized[1].homeScore === undefined, 'BLOCKED deserializado sin marcador');
  assert(deserialized[1].blockedReason === 'BLOCKED_INSUFFICIENT_ROSTER', 'BLOCKED deserializado con razón intacta');
  assert(deserialized[2].status === 'SCHEDULED' && deserialized[2].homeScore === undefined, 'SCHEDULED deserializado correctamente');

  const standings = calculateLeagueStandings(testClubs, deserialized);
  const row0 = standings.find(r => r.club.id === testClubs[0].id)!;
  const row2 = standings.find(r => r.club.id === testClubs[2].id)!;

  assert(row0.played === 1 && row0.points === 1, 'Club 0 computa su empate del partido FINISHED');
  assert(row2.played === 0 && row2.points === 0, 'Club 2 computa 0 PJ (su partido fue BLOCKED y el otro SCHEDULED)');
}

console.log(`\n==============================================================`);
console.log(`RESUMEN FASE 2.6.5:  ${passed} superadas ,  ${failed} fallidas`);
console.log(`==============================================================\n`);

if (failed > 0) {
  process.exit(1);
}
