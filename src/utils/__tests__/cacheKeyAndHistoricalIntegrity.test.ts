/**
 * FASE 2.6.6 — PRUEBAS DE CACHÉ DETERMINISTA, INTEGRIDAD HISTÓRICA Y REPROGRAMACIÓN
 *
 * Verificaciones obligatorias:
 * 1. Caché determinista ante cambio de partido bloqueado con misma cantidad total.
 * 2. Caché determinista ante cambio de blockedReason en un bloqueo existente.
 * 3. Caché determinista ante eliminación de un bloqueo.
 * 4. Eliminación de generación silenciosa de resultados (roundNumber < currentRound sin recorded = SCHEDULED sin goles).
 * 5. Reprogramación: partido BLOCKED no altera ni resuelve registros en postponedMap.
 * 6. Convivencia y comportamiento esperado de POSTPONED, SCHEDULED y FINISHED.
 * 7. Flujo completo de persistencia: guardar -> avanzar -> reconstruir -> recargar -> consultar.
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
  removeBlockedMatch,
  clearBlockedMatches,
  clearBlockedMatchesCache
} from '../blockedMatchesManager';
import { setActiveGameSeed } from '../saveManager';
import { generateLeagueSchedule, clearScheduleCache } from '../scheduleGenerator';
import { detectAndReschedulePostponedMatches, applyPostponedMatchesToSchedule } from '../matchRescheduler';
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

console.log(`${BLUE}====================================================================${RESET}`);
console.log(`${BLUE}   FASE 2.6.6: AUDITORÍA DE CACHÉ, INTEGRIDAD HISTÓRICA Y REPROGRAMACIÓN ${RESET}`);
console.log(`${BLUE}====================================================================\n`);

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
// 1. CORRECCIÓN DE LA CLAVE DE CACHÉ Y HASH DE ESTADO
// =========================================================================
console.log(`${YELLOW}1. Clave de Caché Determinista ante Variaciones de Bloqueo${RESET}`);
{
  setActiveGameSeed('save_test_cache_integrity');
  clearBlockedMatches();
  clearScheduleCache();

  // Obtenemos los IDs de los partidos de la Jornada 1
  const baseSchedule = generateLeagueSchedule('costa_rica', testClubs, 1, 2026, 'Apertura', 111, {}, 'club_alajuela');
  const match1 = baseSchedule[0];
  const match2 = baseSchedule[1];

  // Caso 1.1: Guardar bloqueo para match1 (total = 1)
  const blockA: BlockedMatchRecord = {
    matchId: match1.id,
    status: 'BLOCKED',
    blockedReason: 'BLOCKED_NO_GOALKEEPER'
  };
  saveBlockedMatch(blockA);

  const schedA = generateLeagueSchedule('costa_rica', testClubs, 1, 2026, 'Apertura', 111, {}, 'club_alajuela');
  const foundA1 = schedA.find(m => m.id === match1.id)!;
  const foundA2 = schedA.find(m => m.id === match2.id)!;
  assert(foundA1.status === 'BLOCKED', 'match1 está BLOCKED con razón NO_GOALKEEPER');
  assert(foundA2.status !== 'BLOCKED', 'match2 NO está BLOCKED');

  // Caso 1.2: Cambiar bloqueo de match1 a match2 (total sigue siendo 1)
  // Sin limpiar manualmente el scheduleCache para probar la robustez de cacheKey!
  removeBlockedMatch(match1.id);
  const blockB: BlockedMatchRecord = {
    matchId: match2.id,
    status: 'BLOCKED',
    blockedReason: 'BLOCKED_NO_GOALKEEPER'
  };
  saveBlockedMatch(blockB);

  const schedB = generateLeagueSchedule('costa_rica', testClubs, 1, 2026, 'Apertura', 111, {}, 'club_alajuela');
  const foundB1 = schedB.find(m => m.id === match1.id)!;
  const foundB2 = schedB.find(m => m.id === match2.id)!;
  assert(foundB1.status !== 'BLOCKED', 'match1 ya NO está bloqueado tras swap');
  assert(foundB2.status === 'BLOCKED', 'match2 ahora está BLOCKED (la caché distinguió el swap con count idéntico)');

  // Caso 1.3: Modificar la razón del bloqueo en match2 (count sigue siendo 1)
  const blockBModified: BlockedMatchRecord = {
    matchId: match2.id,
    status: 'BLOCKED',
    blockedReason: 'BLOCKED_INVALID_RATINGS'
  };
  saveBlockedMatch(blockBModified);

  const schedC = generateLeagueSchedule('costa_rica', testClubs, 1, 2026, 'Apertura', 111, {}, 'club_alajuela');
  const foundC2 = schedC.find(m => m.id === match2.id)!;
  assert(foundC2.blockedReason === 'BLOCKED_INVALID_RATINGS', 'Caché reconoce cambio de razón (INVALID_RATINGS) con count idéntico');

  // Caso 1.4: Eliminar el bloqueo de match2 (count = 0)
  removeBlockedMatch(match2.id);
  const schedD = generateLeagueSchedule('costa_rica', testClubs, 1, 2026, 'Apertura', 111, {}, 'club_alajuela');
  const foundD2 = schedD.find(m => m.id === match2.id)!;
  assert(foundD2.status !== 'BLOCKED', 'match2 ya no está bloqueado tras eliminación');
  assert(foundD2.blockedReason === undefined, 'blockedReason es undefined tras desbloqueo');
}

// =========================================================================
// 2. ELIMINACIÓN DE GENERACIÓN SILENCIOSA DE RESULTADOS HISTÓRICOS
// =========================================================================
console.log(`\n${YELLOW}2. Eliminación de Generación Silenciosa de Resultados (Zero Fake Scores)${RESET}`);
{
  setActiveGameSeed('save_test_no_fake_scores');
  clearBlockedMatches();
  clearScheduleCache();

  // Supongamos que estamos en la Ronda 5 (currentRound = 5), y NO hay resultados grabados para la ronda 1
  const scheduleJ5 = generateLeagueSchedule('costa_rica', testClubs, 5, 2026, 'Apertura', 555, {}, 'club_alajuela');

  // Filtrar todos los partidos de la Ronda 1
  const r1Matches = scheduleJ5.filter(m => (m.week ?? m.round) === 1 && m.competitionType === 'LIGA');
  assert(r1Matches.length > 0, 'Partidos de Ronda 1 generados en fixture de Ronda 5');

  r1Matches.forEach((m, idx) => {
    assert(m.status === 'SCHEDULED', `Partido R1 #${idx + 1} sin resultado permanece SCHEDULED (NO convertido en FINISHED)`);
    assert(m.homeScore === undefined, `Partido R1 #${idx + 1} tiene homeScore undefined (CERO goles inventados)`);
    assert(m.awayScore === undefined, `Partido R1 #${idx + 1} tiene awayScore undefined (CERO goles inventados)`);
    assert(m.attendance === undefined, `Partido R1 #${idx + 1} tiene attendance undefined`);
  });

  // La tabla de posiciones con partidos sin jugar debe permanecer en ceros absolutos
  const standings = calculateLeagueStandings(testClubs, scheduleJ5);
  const totalPlayed = standings.reduce((acc, row) => acc + row.played, 0);
  const totalPoints = standings.reduce((acc, row) => acc + row.points, 0);
  const totalGf = standings.reduce((acc, row) => acc + row.gf, 0);
  assert(totalPlayed === 0, 'Tabla de posiciones: 0 partidos jugados cuando no hay resultados grabados');
  assert(totalPoints === 0, 'Tabla de posiciones: 0 puntos otorgados cuando no hay resultados grabados');
  assert(totalGf === 0, 'Tabla de posiciones: 0 goles a favor cuando no hay resultados grabados');
}

// =========================================================================
// 3. AUDITORÍA DE REPROGRAMACIÓN (matchRescheduler.ts)
// =========================================================================
console.log(`\n${YELLOW}3. Inmunidad e Integridad de Reprogramación en matchRescheduler${RESET}`);
{
  setActiveGameSeed('save_test_rescheduler_immunity');
  clearBlockedMatches();
  clearScheduleCache();

  const userClub = testClubs[0];
  const rivalClub = testClubs[1];

  const blockedUserMatch: ScheduledMatch = {
    id: 'm_resched_blk_user',
    leagueId: 'costa_rica',
    round: 1,
    roundName: 'Jornada 1',
    date: '2026-08-01',
    homeTeam: userClub,
    awayTeam: rivalClub,
    stadium: 'Estadio Morera Soto',
    competitionType: 'LIGA',
    competitionName: 'Liga Promerica',
    status: 'BLOCKED',
    blockedReason: 'BLOCKED_INSUFFICIENT_ROSTER'
  };

  const normalScheduledMatch: ScheduledMatch = {
    id: 'm_resched_sch',
    leagueId: 'costa_rica',
    round: 2,
    roundName: 'Jornada 2',
    date: '2026-08-08',
    homeTeam: testClubs[2],
    awayTeam: testClubs[3],
    stadium: 'Estadio CSH',
    competitionType: 'LIGA',
    competitionName: 'Liga Promerica',
    status: 'SCHEDULED'
  };

  const mockSchedule = [blockedUserMatch, normalScheduledMatch];

  // detectAndReschedulePostponedMatches en Ronda 3
  const postponedMap = detectAndReschedulePostponedMatches(
    mockSchedule,
    3,
    2026,
    'Apertura',
    {},
    userClub.id,
    22
  );

  assert(postponedMap['m_resched_blk_user'] === undefined, 'Partido BLOCKED NUNCA es registrado como POSTPONED');

  // applyPostponedMatchesToSchedule no debe alterar el status BLOCKED
  const applied = applyPostponedMatchesToSchedule(
    mockSchedule,
    postponedMap,
    3,
    {}
  );

  const appliedBlocked = applied.find(m => m.id === 'm_resched_blk_user')!;
  assert(appliedBlocked.status === 'BLOCKED', 'applyPostponedMatchesToSchedule mantiene intacto status BLOCKED');
  assert(appliedBlocked.blockedReason === 'BLOCKED_INSUFFICIENT_ROSTER', 'blockedReason conservado sin alteración');
  assert(appliedBlocked.homeScore === undefined, 'homeScore permanece undefined');
}

// =========================================================================
// 4. VERIFICACIÓN DEL FLUJO COMPLETO DE PERSISTENCIA
// =========================================================================
console.log(`\n${YELLOW}4. Flujo Completo: Guardar -> Avanzar -> Reconstruir -> Recargar -> Consultar${RESET}`);
{
  // Paso 1: Configurar partida y guardar bloqueo
  setActiveGameSeed('save_test_full_lifecycle');
  clearBlockedMatches();
  clearScheduleCache();

  const scheduleR1 = generateLeagueSchedule('costa_rica', testClubs, 1, 2026, 'Apertura', 444, {}, 'club_alajuela');
  const targetMatch = scheduleR1.find(m => m.homeTeam.id !== 'club_alajuela' && m.awayTeam.id !== 'club_alajuela')!;

  saveBlockedMatch({
    matchId: targetMatch.id,
    status: 'BLOCKED',
    blockedReason: 'BLOCKED_DUPLICATE_IDS',
    blockedDetails: {
      timestamp: '2026-08-01T12:00:00Z',
      teamWithIssue: 'HOME'
    }
  });

  // Paso 2: Avanzar jornada simulada a la Ronda 3
  clearScheduleCache();
  const scheduleR3 = generateLeagueSchedule('costa_rica', testClubs, 3, 2026, 'Apertura', 444, {}, 'club_alajuela');
  const matchInR3 = scheduleR3.find(m => m.id === targetMatch.id)!;
  assert(matchInR3.status === 'BLOCKED', 'Paso 2: Tras avanzar a Ronda 3, el partido permanece BLOCKED');
  assert(matchInR3.homeScore === undefined, 'Paso 2: Sin marcador inventado tras avance');

  // Paso 3: Simular recarga de la aplicación (cierre y reapertura con nuevo contexto)
  clearBlockedMatchesCache();
  clearScheduleCache();

  // Paso 4: Reconsultar calendario tras recarga
  const scheduleReloaded = generateLeagueSchedule('costa_rica', testClubs, 3, 2026, 'Apertura', 444, {}, 'club_alajuela');
  const matchReloaded = scheduleReloaded.find(m => m.id === targetMatch.id)!;
  assert(matchReloaded.status === 'BLOCKED', 'Paso 4: Tras recarga fría de la app, el partido sigue BLOCKED');
  assert(matchReloaded.blockedReason === 'BLOCKED_DUPLICATE_IDS', 'Paso 4: blockedReason persiste tras recarga');
  assert(matchReloaded.blockedDetails?.teamWithIssue === 'HOME', 'Paso 4: blockedDetails persiste tras recarga');
  assert(matchReloaded.homeScore === undefined, 'Paso 4: homeScore sigue siendo estrictamente undefined');
}

console.log(`\n====================================================================`);
console.log(`RESUMEN FASE 2.6.6:  ${passed} superadas ,  ${failed} fallidas`);
console.log(`====================================================================\n`);

if (failed > 0) {
  process.exit(1);
}
