/**
 * FASE 2.6.7 — VERIFICACIÓN FINAL DE INTEGRIDAD DE CACHÉ, GENERACIÓN DE MARCADORES Y PERSISTENCIA
 *
 * Pruebas automatizadas requeridas:
 * 1. computeRecordedFingerprint: determinismo canónico, cambios de marcador (home/away), adición, eliminación.
 * 2. computeBlockedFingerprint: determinismo canónico, cambios de razón, equipo afectado, detalles de alineación
 *    (eligibleCount, deficit, goalkeeperCount, duplicateIds, invalidRatings, invalidPositions, timestamp),
 *    adición y eliminación de bloqueos.
 * 3. Integración en generateLeagueSchedule(): invalidación y coherencia absoluta de caché sin entradas obsoletas.
 * 4. Auditoría de generación de marcadores: partidos de liga históricos sin resultado nunca reciben marcadores ficticios.
 * 5. Gestión segura de partidos SCHEDULED de jornadas anteriores sin alterar clasificación ni duplicar estadísticas.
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
  computeBlockedFingerprint,
  computeRecordedFingerprint,
  canonicalSerializeBlockedRecord,
  generateLeagueSchedule,
  clearScheduleCache
} from '../scheduleGenerator';
import {
  getBlockedMatches,
  saveBlockedMatch,
  removeBlockedMatch,
  clearBlockedMatches,
  clearBlockedMatchesCache
} from '../blockedMatchesManager';
import { setActiveGameSeed } from '../saveManager';
import { calculateLeagueStandings } from '../standingsEngine';
import { ClubProfile, BlockedMatchRecord } from '../../types';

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
console.log(`${BLUE}   FASE 2.6.7: AUDITORÍA FINAL DE INTEGRIDAD DE CACHÉ Y PERSISTENCIA ${RESET}`);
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
    rating: 66,
    stadium: 'Ricardo Saprissa Aymá',
    stadiumCapacity: '23112',
    leagueId: 'costa_rica',
    primaryColor: '#831843'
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
    stadium: 'José Rafael Fello Meza',
    stadiumCapacity: '13500',
    leagueId: 'costa_rica',
    primaryColor: '#2563eb'
  } as unknown as ClubProfile
];

// ====================================================================
// 1. DETERMINISMO Y SENSIBILIDAD DE computeRecordedFingerprint
// ====================================================================
console.log(`${YELLOW}1. Determinismo y Sensibilidad de computeRecordedFingerprint${RESET}`);

const recBase = {
  'match_1': { homeScore: 2, awayScore: 1 },
  'match_2': { homeScore: 0, awayScore: 0 }
};

const fpRecBase = computeRecordedFingerprint(recBase);

// Orden inverso de claves -> resultado idéntico (canónico)
const recReordered = {
  'match_2': { homeScore: 0, awayScore: 0 },
  'match_1': { homeScore: 2, awayScore: 1 }
};
const fpRecReordered = computeRecordedFingerprint(recReordered);
assert(fpRecBase === fpRecReordered, 'computeRecordedFingerprint es insensible al orden de inserción de claves');

// Cambio de marcador local
const recHomeChanged = {
  'match_1': { homeScore: 3, awayScore: 1 },
  'match_2': { homeScore: 0, awayScore: 0 }
};
assert(computeRecordedFingerprint(recHomeChanged) !== fpRecBase, 'Detecta cambio en homeScore');

// Cambio de marcador visitante
const recAwayChanged = {
  'match_1': { homeScore: 2, awayScore: 2 },
  'match_2': { homeScore: 0, awayScore: 0 }
};
assert(computeRecordedFingerprint(recAwayChanged) !== fpRecBase, 'Detecta cambio en awayScore');

// Adición de nuevo partido registrado
const recAdded = {
  ...recBase,
  'match_3': { homeScore: 1, awayScore: 0 }
};
assert(computeRecordedFingerprint(recAdded) !== fpRecBase, 'Detecta adición de nuevo marcador');

// Eliminación de un partido registrado
const recRemoved = {
  'match_1': { homeScore: 2, awayScore: 1 }
};
assert(computeRecordedFingerprint(recRemoved) !== fpRecBase, 'Detecta eliminación de marcador');

// ====================================================================
// 2. DETERMINISMO Y SENSIBILIDAD DE computeBlockedFingerprint
// ====================================================================
console.log(`\n${YELLOW}2. Determinismo y Sensibilidad de computeBlockedFingerprint${RESET}`);

const blockBaseRecord: BlockedMatchRecord = {
  matchId: 'match_costa_rica_2026_Apertura_r1_club_alajuela_vs_club_saprissa',
  status: 'BLOCKED',
  blockedReason: 'BLOCKED_NO_GOALKEEPER',
  blockedDetails: {
    timestamp: '2026-10-16T12:00:00.000Z',
    teamWithIssue: 'HOME',
    home: {
      clubId: 'club_alajuela',
      clubName: 'LD Alajuelense',
      eligibleCount: 14,
      ineligibleCount: 2,
      rosterDeficit: 0,
      goalkeeperCount: 0,
      duplicateIds: [],
      invalidRatings: [],
      invalidPositions: []
    }
  }
};

const blockedMapBase: Record<string, BlockedMatchRecord> = {
  [blockBaseRecord.matchId]: blockBaseRecord
};

const fpBlockBase = computeBlockedFingerprint(blockedMapBase);

// Orden inverso de claves -> determinismo canónico
const blockedMapReordered: Record<string, BlockedMatchRecord> = {
  'match_other': {
    matchId: 'match_other',
    status: 'BLOCKED',
    blockedReason: 'BLOCKED_INSUFFICIENT_ROSTER'
  },
  [blockBaseRecord.matchId]: blockBaseRecord
};
const blockedMapReordered2: Record<string, BlockedMatchRecord> = {
  [blockBaseRecord.matchId]: blockBaseRecord,
  'match_other': {
    matchId: 'match_other',
    status: 'BLOCKED',
    blockedReason: 'BLOCKED_INSUFFICIENT_ROSTER'
  }
};
assert(
  computeBlockedFingerprint(blockedMapReordered) === computeBlockedFingerprint(blockedMapReordered2),
  'computeBlockedFingerprint es canónico ante orden diferente de inserción de claves'
);

// Cambio de razón de bloqueo
const blockedReasonChanged: Record<string, BlockedMatchRecord> = {
  [blockBaseRecord.matchId]: {
    ...blockBaseRecord,
    blockedReason: 'BLOCKED_INSUFFICIENT_ROSTER'
  }
};
assert(computeBlockedFingerprint(blockedReasonChanged) !== fpBlockBase, 'Detecta cambio de blockedReason');

// Cambio de teamWithIssue ('HOME' -> 'AWAY')
const blockedTeamChanged: Record<string, BlockedMatchRecord> = {
  [blockBaseRecord.matchId]: {
    ...blockBaseRecord,
    blockedDetails: {
      ...blockBaseRecord.blockedDetails!,
      teamWithIssue: 'AWAY'
    }
  }
};
assert(computeBlockedFingerprint(blockedTeamChanged) !== fpBlockBase, 'Detecta cambio de teamWithIssue');

// Cambio de detalles de alineación: eligibleCount
const blockedEligibleChanged: Record<string, BlockedMatchRecord> = {
  [blockBaseRecord.matchId]: {
    ...blockBaseRecord,
    blockedDetails: {
      ...blockBaseRecord.blockedDetails!,
      home: {
        ...blockBaseRecord.blockedDetails!.home!,
        eligibleCount: 10
      }
    }
  }
};
assert(computeBlockedFingerprint(blockedEligibleChanged) !== fpBlockBase, 'Detecta cambio en eligibleCount');

// Cambio de detalles de alineación: rosterDeficit
const blockedDeficitChanged: Record<string, BlockedMatchRecord> = {
  [blockBaseRecord.matchId]: {
    ...blockBaseRecord,
    blockedDetails: {
      ...blockBaseRecord.blockedDetails!,
      home: {
        ...blockBaseRecord.blockedDetails!.home!,
        rosterDeficit: 1
      }
    }
  }
};
assert(computeBlockedFingerprint(blockedDeficitChanged) !== fpBlockBase, 'Detecta cambio en rosterDeficit');

// Cambio de detalles de alineación: goalkeeperCount
const blockedGkChanged: Record<string, BlockedMatchRecord> = {
  [blockBaseRecord.matchId]: {
    ...blockBaseRecord,
    blockedDetails: {
      ...blockBaseRecord.blockedDetails!,
      home: {
        ...blockBaseRecord.blockedDetails!.home!,
        goalkeeperCount: 1
      }
    }
  }
};
assert(computeBlockedFingerprint(blockedGkChanged) !== fpBlockBase, 'Detecta cambio en goalkeeperCount');

// Cambio de detalles de alineación: duplicateIds
const blockedDupChanged: Record<string, BlockedMatchRecord> = {
  [blockBaseRecord.matchId]: {
    ...blockBaseRecord,
    blockedDetails: {
      ...blockBaseRecord.blockedDetails!,
      home: {
        ...blockBaseRecord.blockedDetails!.home!,
        duplicateIds: ['dup_player_1']
      }
    }
  }
};
assert(computeBlockedFingerprint(blockedDupChanged) !== fpBlockBase, 'Detecta adición de duplicateIds');

// Cambio de detalles de alineación: invalidRatings
const blockedRatingChanged: Record<string, BlockedMatchRecord> = {
  [blockBaseRecord.matchId]: {
    ...blockBaseRecord,
    blockedDetails: {
      ...blockBaseRecord.blockedDetails!,
      home: {
        ...blockBaseRecord.blockedDetails!.home!,
        invalidRatings: [
          { playerId: 'p1', playerName: 'P1', invalidRating: 'NaN', reason: 'NOT_A_FINITE_NUMBER' }
        ]
      }
    }
  }
};
assert(computeBlockedFingerprint(blockedRatingChanged) !== fpBlockBase, 'Detecta adición de invalidRatings');

// Cambio de detalles de alineación: invalidPositions
const blockedPosChanged: Record<string, BlockedMatchRecord> = {
  [blockBaseRecord.matchId]: {
    ...blockBaseRecord,
    blockedDetails: {
      ...blockBaseRecord.blockedDetails!,
      home: {
        ...blockBaseRecord.blockedDetails!.home!,
        invalidPositions: [
          { playerId: 'p2', playerName: 'P2', invalidPosition: 'WATERBOY', reason: 'NOT_A_VALID_POSITION' }
        ]
      }
    }
  }
};
assert(computeBlockedFingerprint(blockedPosChanged) !== fpBlockBase, 'Detecta adición de invalidPositions');

// Cambio de timestamp
const blockedTimestampChanged: Record<string, BlockedMatchRecord> = {
  [blockBaseRecord.matchId]: {
    ...blockBaseRecord,
    blockedDetails: {
      ...blockBaseRecord.blockedDetails!,
      timestamp: '2026-10-16T12:05:00.000Z'
    }
  }
};
assert(computeBlockedFingerprint(blockedTimestampChanged) !== fpBlockBase, 'Detecta cambio de timestamp');

// Eliminación de un bloqueo
assert(computeBlockedFingerprint({}) !== fpBlockBase, 'Detecta eliminación de registro de bloqueo');

// Swap de matchId manteniendo count idéntico (= 1)
const blockedSwapped: Record<string, BlockedMatchRecord> = {
  'match_different_id': {
    ...blockBaseRecord,
    matchId: 'match_different_id'
  }
};
assert(computeBlockedFingerprint(blockedSwapped) !== fpBlockBase, 'Detecta swap de partido con count idéntico');

// ====================================================================
// 3. INTEGRACIÓN Y COHERENCIA DE CACHÉ EN generateLeagueSchedule()
// ====================================================================
console.log(`\n${YELLOW}3. Integración y Coherencia de Caché en generateLeagueSchedule()${RESET}`);

setActiveGameSeed('777');
clearBlockedMatchesCache();
clearBlockedMatches();
clearScheduleCache();

const targetMatchId = 'match_costa_rica_2026_Apertura_r1_club_alajuela_vs_club_cartagines';

// Paso A: Schedule inicial sin bloqueos ni marcadores
const initialSchedule = generateLeagueSchedule(
  'costa_rica',
  testClubs,
  1,
  2026,
  'Apertura',
  777,
  {},
  undefined,
  {}
);
const initialTarget = initialSchedule.find(m => m.id === targetMatchId);
assert(initialTarget !== undefined, 'Partido inicial encontrado en calendario');
assert(initialTarget?.status === 'LIVE', 'Partido de ronda actual sin resultados tiene status LIVE');
assert(initialTarget?.homeScore === undefined, 'homeScore es undefined');

// Paso B: Registrar un resultado -> la caché debe entregar inmediatamente FINISHED con el marcador
const recordedMatch = { [targetMatchId]: { homeScore: 3, awayScore: 2 } };
const schedRecorded = generateLeagueSchedule(
  'costa_rica',
  testClubs,
  1,
  2026,
  'Apertura',
  777,
  recordedMatch,
  undefined,
  {}
);
const recordedTarget = schedRecorded.find(m => m.id === targetMatchId);
assert(recordedTarget?.status === 'FINISHED', 'Caché reconoce nuevo resultado: status es FINISHED');
assert(recordedTarget?.homeScore === 3, 'homeScore coincide exactamente con el registrado (3)');
assert(recordedTarget?.awayScore === 2, 'awayScore coincide exactamente con el registrado (2)');

// Paso C: Actualizar el marcador (3-2 a 4-0) -> la caché no debe devolver la entrada obsoleta
const updatedRecord = { [targetMatchId]: { homeScore: 4, awayScore: 0 } };
const schedUpdatedRec = generateLeagueSchedule(
  'costa_rica',
  testClubs,
  1,
  2026,
  'Apertura',
  777,
  updatedRecord,
  undefined,
  {}
);
const updatedTarget = schedUpdatedRec.find(m => m.id === targetMatchId);
assert(updatedTarget?.homeScore === 4, 'Caché no está obsoleta ante modificación de marcador (homeScore = 4)');
assert(updatedTarget?.awayScore === 0, 'awayScore = 0');

// Paso D: Bloquear el partido -> la caché debe entregar BLOCKED
const blockedObj: Record<string, BlockedMatchRecord> = {
  [targetMatchId]: {
    matchId: targetMatchId,
    status: 'BLOCKED',
    blockedReason: 'BLOCKED_INVALID_RATINGS',
    blockedDetails: {
      timestamp: '2026-10-16T12:00:00Z',
      teamWithIssue: 'AWAY'
    }
  }
};
const schedBlocked = generateLeagueSchedule(
  'costa_rica',
  testClubs,
  1,
  2026,
  'Apertura',
  777,
  updatedRecord, // Incluso si hay registro previo, BLOCKED tiene precedencia
  undefined,
  blockedObj
);
const blockedTarget = schedBlocked.find(m => m.id === targetMatchId);
assert(blockedTarget?.status === 'BLOCKED', 'Precedencia de BLOCKED sobre recordedResults');
assert(blockedTarget?.blockedReason === 'BLOCKED_INVALID_RATINGS', 'blockedReason es BLOCKED_INVALID_RATINGS');
assert(blockedTarget?.homeScore === undefined, 'BLOCKED no expone homeScore');

// Paso E: Cambiar detalles de alineación del bloqueo -> la caché se actualiza
const blockedWithDetails: Record<string, BlockedMatchRecord> = {
  [targetMatchId]: {
    matchId: targetMatchId,
    status: 'BLOCKED',
    blockedReason: 'BLOCKED_NO_GOALKEEPER',
    blockedDetails: {
      timestamp: '2026-10-16T13:00:00Z',
      teamWithIssue: 'HOME',
      home: {
        clubId: 'club_alajuela',
        clubName: 'LD Alajuelense',
        eligibleCount: 13,
        ineligibleCount: 1,
        goalkeeperCount: 0
      }
    }
  }
};
const schedBlockedDiag = generateLeagueSchedule(
  'costa_rica',
  testClubs,
  1,
  2026,
  'Apertura',
  777,
  {},
  undefined,
  blockedWithDetails
);
const blockedDiagTarget = schedBlockedDiag.find(m => m.id === targetMatchId);
assert(blockedDiagTarget?.blockedReason === 'BLOCKED_NO_GOALKEEPER', 'Caché reconoce cambio de razón a BLOCKED_NO_GOALKEEPER');
assert(blockedDiagTarget?.blockedDetails?.home?.eligibleCount === 13, 'Caché entrega detalles de alineación actualizados');

// Paso F: Desbloquear el partido (eliminar bloqueo) -> vuelve a LIVE/SCHEDULED sin datos obsoletos
const schedUnblocked = generateLeagueSchedule(
  'costa_rica',
  testClubs,
  1,
  2026,
  'Apertura',
  777,
  {},
  undefined,
  {}
);
const unblockedTarget = schedUnblocked.find(m => m.id === targetMatchId);
assert(unblockedTarget?.status === 'LIVE', 'Caché entrega status LIVE tras eliminación de bloqueo');
assert(unblockedTarget?.blockedReason === undefined, 'blockedReason es undefined tras desbloqueo');

// ====================================================================
// 4. PARTIDOS HISTÓRICOS INCOMPLETOS: ZERO GOLES FANTASMA
// ====================================================================
console.log(`\n${YELLOW}4. Partidos Históricos Incompletos: Cero Goles Fantasma${RESET}`);

// Simulemos que estamos en Ronda 4, pero en Ronda 1 sólo se jugó 1 de los 2 partidos.
const partialRecorded: Record<string, { homeScore: number; awayScore: number }> = {
  [targetMatchId]: { homeScore: 2, awayScore: 1 }
};

const schedRound4 = generateLeagueSchedule(
  'costa_rica',
  testClubs,
  4, // Estamos en Ronda 4
  2026,
  'Apertura',
  777,
  partialRecorded,
  undefined,
  {}
);

const r1Matches = schedRound4.filter(m => m.round === 1 && m.competitionType === 'LIGA');
assert(r1Matches.length === 2, 'Hay 2 partidos en la jornada 1');

const recordedR1 = r1Matches.find(m => m.id === targetMatchId);
const pendingR1 = r1Matches.find(m => m.id !== targetMatchId);

assert(recordedR1?.status === 'FINISHED', 'El partido jugado en R1 está FINISHED');
assert(recordedR1?.homeScore === 2 && recordedR1?.awayScore === 1, 'Marcador de R1 grabado coincide (2 - 1)');

assert(pendingR1?.status === 'SCHEDULED', 'El partido incompleto de R1 permanece SCHEDULED (NO FINISHED)');
assert(pendingR1?.homeScore === undefined, 'El partido incompleto de R1 no tiene homeScore generado');
assert(pendingR1?.awayScore === undefined, 'El partido incompleto de R1 no tiene awayScore generado');
assert(pendingR1?.attendance === undefined, 'El partido incompleto de R1 no tiene attendance');

// ====================================================================
// 5. EFECTO EN CLASIFICACIÓN (STANDINGS)
// ====================================================================
console.log(`\n${YELLOW}5. Efecto en Clasificación (Standings)${RESET}`);

const standings = calculateLeagueStandings(testClubs, schedRound4);
const pendingTeam1 = standings.find(s => s.club.id === pendingR1?.homeTeam.id);
const pendingTeam2 = standings.find(s => s.club.id === pendingR1?.awayTeam.id);

assert(pendingTeam1?.played === 0, `Equipo ${pendingTeam1?.club.name} tiene 0 partidos jugados`);
assert(pendingTeam1?.points === 0, `Equipo ${pendingTeam1?.club.name} tiene 0 puntos`);
assert(pendingTeam2?.played === 0, `Equipo ${pendingTeam2?.club.name} tiene 0 partidos jugados`);
assert(pendingTeam2?.points === 0, `Equipo ${pendingTeam2?.club.name} tiene 0 puntos`);

const winnerTeam = standings.find(s => s.club.id === recordedR1?.homeTeam.id);
assert(winnerTeam?.played === 1, `Ganador ${winnerTeam?.club.name} tiene 1 partido jugado`);
assert(winnerTeam?.points === 3, `Ganador ${winnerTeam?.club.name} tiene 3 puntos`);
assert(winnerTeam?.gf === 2, `Ganador ${winnerTeam?.club.name} tiene 2 goles a favor`);
assert(winnerTeam?.ga === 1, `Ganador ${winnerTeam?.club.name} tiene 1 gol en contra`);

// ====================================================================
// RESUMEN FINAL
// ====================================================================
console.log(`\n${BLUE}====================================================================${RESET}`);
console.log(`${BLUE}RESUMEN FASE 2.6.7: ${GREEN}${passed} superadas${RESET}, ${failed > 0 ? RED : GREEN}${failed} fallidas${RESET}`);
console.log(`${BLUE}====================================================================${RESET}`);

if (failed > 0) {
  process.exit(1);
}
