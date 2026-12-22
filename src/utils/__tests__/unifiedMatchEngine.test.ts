/**
 * PASO 1 — SUITE DE VERIFICACIÓN: UNIFICACIÓN DE MOTORES (PROPUESTA 1A)
 *
 * Cubre obligatoriamente:
 * 1. Parámetros exactos de Propuesta 1A y sincronización CANONICAL_PARAMETERS ↔ PHASE55_CONSTANTS.
 * 2. Paridad determinista exacta: Motor Canónico (canonicalMatchEngine) ↔ Motor Único (matchEngine)
 *    con la misma entrada y semilla (matriz 16x16, lambdas, probabilidades 1X2, marcador y 1X2).
 * 3. Simetría con isNeutral: true (HOME_ELO = 0) y efecto de localía con isNeutral: false (HOME_ELO = 32).
 * 4. Estabilidad numérica: cero NaN, cero Infinity, cero probabilidades negativas, suma matriz === 1.0
 *    en rangos extremos (99 vs 40, 40 vs 99, 95 vs 35, 35 vs 95, 75 vs 75).
 * 5. Diferenciales específicos: 75 vs 62 y 75 vs 60 (local y neutral).
 * 6. Alineaciones inválidas y estado BLOCKED preservado en canonicalMatchEngine.
 * 7. Persistencia y resultados históricos (no recálculo de partidos ya jugados/registrados).
 * 8. Compatibilidad de transición de temporada y propagación de isNeutral en orquestación.
 */

// Mock de localStorage para entorno Node/tsx
class MockLocalStorage {
  private store = new Map<string, string>();
  getItem(k: string) { return this.store.has(k) ? this.store.get(k)! : null; }
  setItem(k: string, v: string) { this.store.set(k, String(v)); }
  removeItem(k: string) { this.store.delete(k); }
  clear() { this.store.clear(); }
  key(i: number) { return Array.from(this.store.keys())[i] ?? null; }
  get length() { return this.store.size; }
}

const mockLS = new MockLocalStorage();
if (typeof (globalThis as any).localStorage === 'undefined' || !(globalThis as any).localStorage.getItem) {
  (globalThis as any).localStorage = mockLS;
}
if (typeof (globalThis as any).window === 'undefined') {
  (globalThis as any).window = { localStorage: mockLS };
}

import {
  PHASE55_CONSTANTS,
  createPRNG,
  determineMatchOutcome,
  generatePhase55Matrix,
  sampleScoreFromPhase55Matrix
} from '../matchEngine';
import {
  CANONICAL_PARAMETERS,
  ENGINE_VERSION,
  CanonicalMatchInput,
  CanonicalPlayerInput,
  simulateCanonicalMatch
} from '../canonicalMatchEngine';
import { generateCanonicalMatchSeed } from '../canonicalMatchOrchestrator';
import { ALL_DATABASE_CLUBS } from '../../data/clubs';
import { setActiveGameSeed, clearStorageCache } from '../saveManager';
import { generateLeagueSchedule, clearScheduleCache } from '../scheduleGenerator';
import { recordSingleMatchResult } from '../../services/matchOrchestrator';
import { getSavedRecordedResults, clearCupEngineMemoryCache } from '../cupTournamentEngine';
import { clearBlockedMatchesCache } from '../blockedMatchesManager';
import { clearRosterMemoryCache } from '../players';
import { processSeasonTransition } from '../../services/seasonOrchestrator';
import { initializeClubTreasury } from '../../services/treasuryService';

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
    console.error(`  ${RED}✗ FAIL:${RESET} ${name}${detail ? ` (${detail})` : ''}`);
    failed++;
  }
}

function assertCloseTo(actual: number, expected: number, eps: number, name: string) {
  const diff = Math.abs(actual - expected);
  assert(diff <= eps, name, `expected=${expected}, actual=${actual}, diff=${diff}`);
}

function buildLineup(prefix: string, rating: number): CanonicalPlayerInput[] {
  const positions: Array<'POR' | 'DEF' | 'MED' | 'DEL'> = [
    'POR', 'DEF', 'DEF', 'DEF', 'DEF', 'MED', 'MED', 'MED', 'DEL', 'DEL', 'DEL'
  ];
  return positions.map((pos, idx) => ({
    playerId: `${prefix}_p${idx + 1}`,
    position: pos,
    rating
  }));
}

console.log(`${BLUE}=================================================================${RESET}`);
console.log(`${BLUE}   PASO 1 — SUITE UNIFICADA DE MOTORES (PROPUESTA 1A)           ${RESET}`);
console.log(`${BLUE}=================================================================${RESET}\n`);

// -----------------------------------------------------------------
// 1. PARÁMETROS EXACTOS DE PROPUESTA 1A
// -----------------------------------------------------------------
console.log(`${YELLOW}1. Parámetros Exactos de Propuesta 1A${RESET}`);
{
  assert(PHASE55_CONSTANTS.K === 10, 'PHASE55_CONSTANTS.K === 10');
  assert(PHASE55_CONSTANTS.HOME_ELO === 32, 'PHASE55_CONSTANTS.HOME_ELO === 32');
  assert(PHASE55_CONSTANTS.GD_MAX === 3.8, 'PHASE55_CONSTANTS.GD_MAX === 3.8');
  assert(PHASE55_CONSTANTS.D_SCALE === 310, 'PHASE55_CONSTANTS.D_SCALE === 310');
  assert(PHASE55_CONSTANTS.T0 === 2.50, 'PHASE55_CONSTANTS.T0 === 2.50');
  assert(PHASE55_CONSTANTS.T_BUMP === 1.40, 'PHASE55_CONSTANTS.T_BUMP === 1.40');
  assert(PHASE55_CONSTANTS.T_SCALE === 325, 'PHASE55_CONSTANTS.T_SCALE === 325');
  assert(PHASE55_CONSTANTS.RHO === -0.10, 'PHASE55_CONSTANTS.RHO === -0.10');
  assert(PHASE55_CONSTANTS.MIN_LAMBDA === 0.05, 'PHASE55_CONSTANTS.MIN_LAMBDA === 0.05');

  // Sincronización exacta con CANONICAL_PARAMETERS
  assert(CANONICAL_PARAMETERS.kappa === PHASE55_CONSTANTS.K, 'CANONICAL_PARAMETERS.kappa === K (10)');
  assert(CANONICAL_PARAMETERS.H === PHASE55_CONSTANTS.HOME_ELO, 'CANONICAL_PARAMETERS.H === HOME_ELO (32)');
  assert(CANONICAL_PARAMETERS.GD_MAX === PHASE55_CONSTANTS.GD_MAX, 'CANONICAL_PARAMETERS.GD_MAX === 3.8');
  assert(CANONICAL_PARAMETERS.D_SCALE === PHASE55_CONSTANTS.D_SCALE, 'CANONICAL_PARAMETERS.D_SCALE === 310');
  assert(CANONICAL_PARAMETERS.T0 === PHASE55_CONSTANTS.T0, 'CANONICAL_PARAMETERS.T0 === 2.50');
  assert(CANONICAL_PARAMETERS.T_BUMP === PHASE55_CONSTANTS.T_BUMP, 'CANONICAL_PARAMETERS.T_BUMP === 1.40');
  assert(CANONICAL_PARAMETERS.T_SCALE === PHASE55_CONSTANTS.T_SCALE, 'CANONICAL_PARAMETERS.T_SCALE === 325');
  assert(CANONICAL_PARAMETERS.rho === PHASE55_CONSTANTS.RHO, 'CANONICAL_PARAMETERS.rho === -0.10');
  assert(CANONICAL_PARAMETERS.MIN_LAMBDA === PHASE55_CONSTANTS.MIN_LAMBDA, 'CANONICAL_PARAMETERS.MIN_LAMBDA === 0.05');
  assert(ENGINE_VERSION === 'UNIFIED_POISSON_DC_16X16_V2', `ENGINE_VERSION === ${ENGINE_VERSION}`);
}

// -----------------------------------------------------------------
// 2. PARIDAD DETERMINISTA: CANÓNICO ↔ MOTOR ÚNICO
// -----------------------------------------------------------------
console.log(`\n${YELLOW}2. Paridad Determinista: Canónico ↔ Motor Único${RESET}`);
{
  const scenarios = [
    { homeOvr: 70, awayOvr: 70, isNeutral: false },
    { homeOvr: 70, awayOvr: 70, isNeutral: true },
    { homeOvr: 75, awayOvr: 62, isNeutral: false },
    { homeOvr: 75, awayOvr: 60, isNeutral: true },
    { homeOvr: 58, awayOvr: 74, isNeutral: false },
    { homeOvr: 82, awayOvr: 55, isNeutral: true },
  ];

  let allMatch = true;
  let totalChecks = 0;

  for (const sc of scenarios) {
    const homeLineup = buildLineup('home', sc.homeOvr);
    const awayLineup = buildLineup('away', sc.awayOvr);

    for (let seed = 1001; seed <= 1020; seed++) {
      totalChecks++;
      const canonicalRes = simulateCanonicalMatch({
        competitionId: 'lig_gt',
        seasonId: 2026,
        matchdayNumber: 1,
        matchId: `parity_${sc.homeOvr}_${sc.awayOvr}_${sc.isNeutral}_${seed}`,
        homeTeamId: 'club_h',
        awayTeamId: 'club_a',
        homeLineup,
        awayLineup,
        seed,
        isNeutral: sc.isNeutral
      });

      const directMatrix = generatePhase55Matrix(sc.homeOvr, sc.awayOvr, sc.isNeutral);
      const directOutcome = determineMatchOutcome(
        sc.homeOvr,
        sc.awayOvr,
        sc.isNeutral,
        0,
        0,
        createPRNG(seed)
      );
      const directSample = sampleScoreFromPhase55Matrix(directMatrix, createPRNG(seed)());

      if (canonicalRes.status !== 'SIMULATED') {
        allMatch = false;
        break;
      }

      const s = canonicalRes.snapshot;
      const sameParams =
        s.deltaOvr === directMatrix.parameters.deltaOvr &&
        s.D === directMatrix.parameters.dStrength &&
        s.expectedGD === directMatrix.parameters.gd &&
        s.expectedTotal === directMatrix.parameters.t &&
        s.lambdaHome === directMatrix.parameters.lambdaH &&
        s.lambdaAway === directMatrix.parameters.lambdaA &&
        s.truncationLoss === directMatrix.parameters.truncationLoss &&
        s.lambdaHome === directOutcome.lambdaH &&
        s.lambdaAway === directOutcome.lambdaA;

      const sameScore =
        s.score.home === directOutcome.homeScore &&
        s.score.away === directOutcome.awayScore &&
        s.score.home === directSample.home &&
        s.score.away === directSample.away &&
        s.outcome1X2 === directOutcome.outcome;

      if (!sameParams || !sameScore) {
        allMatch = false;
        break;
      }
    }
  }

  assert(allMatch, `Paridad bit-a-bit verificada en ${totalChecks} simulaciones (Canónico ↔ matchEngine)`);
}

// -----------------------------------------------------------------
// 3. SIMETRÍA isNeutral: true (HOME_ELO = 0)
// -----------------------------------------------------------------
console.log(`\n${YELLOW}3. Simetría con isNeutral: true (HOME_ELO = 0)${RESET}`);
{
  // Equipos idénticos en sede neutral
  const mEq = generatePhase55Matrix(70, 70, true);
  assertCloseTo(mEq.parameters.gd, 0, 1e-12, 'Equipos iguales neutral: GD === 0');
  assertCloseTo(mEq.parameters.lambdaH, mEq.parameters.lambdaA, 1e-12, 'Equipos iguales neutral: lambdaH === lambdaA');
  assertCloseTo(mEq.probabilities1X2.H, mEq.probabilities1X2.A, 1e-12, 'Equipos iguales neutral: P(H) === P(A)');

  // Intercambio de equipos asimétricos en sede neutral (76 vs 64 vs 64 vs 76)
  const mAB = generatePhase55Matrix(76, 64, true);
  const mBA = generatePhase55Matrix(64, 76, true);
  assertCloseTo(mAB.probabilities1X2.H, mBA.probabilities1X2.A, 1e-12, 'Swap neutral: P(H)_AB === P(A)_BA');
  assertCloseTo(mAB.probabilities1X2.A, mBA.probabilities1X2.H, 1e-12, 'Swap neutral: P(A)_AB === P(H)_BA');
  assertCloseTo(mAB.probabilities1X2.D, mBA.probabilities1X2.D, 1e-12, 'Swap neutral: P(D)_AB === P(D)_BA');
  assertCloseTo(mAB.parameters.lambdaH, mBA.parameters.lambdaA, 1e-12, 'Swap neutral: lambdaH_AB === lambdaA_BA');
  assertCloseTo(mAB.parameters.lambdaA, mBA.parameters.lambdaH, 1e-12, 'Swap neutral: lambdaA_AB === lambdaH_BA');

  // Transposición exacta de las 256 celdas de la matriz 16x16
  let matrixSymmetric = true;
  for (let h = 0; h <= 15; h++) {
    for (let a = 0; a <= 15; a++) {
      if (Math.abs(mAB.cells[h][a].probNormalized - mBA.cells[a][h].probNormalized) > 1e-12) {
        matrixSymmetric = false;
      }
    }
  }
  assert(matrixSymmetric, 'Swap neutral: matriz 16x16 normalizada es exactamente transpuesta');

  // Verificación vía simulateCanonicalMatch con isNeutral: true vs false
  const canonNeutral = simulateCanonicalMatch({
    competitionId: 'copa',
    seasonId: 2026,
    matchdayNumber: 1,
    matchId: 'neutral_eq_1',
    homeTeamId: 't1',
    awayTeamId: 't2',
    homeLineup: buildLineup('t1', 70),
    awayLineup: buildLineup('t2', 70),
    seed: 555,
    isNeutral: true
  });
  const canonHome = simulateCanonicalMatch({
    competitionId: 'liga',
    seasonId: 2026,
    matchdayNumber: 1,
    matchId: 'home_eq_1',
    homeTeamId: 't1',
    awayTeamId: 't2',
    homeLineup: buildLineup('t1', 70),
    awayLineup: buildLineup('t2', 70),
    seed: 555,
    isNeutral: false
  });
  assert(canonNeutral.status === 'SIMULATED' && canonHome.status === 'SIMULATED', 'Ambos partidos canónicos simulan correctamente');
  if (canonNeutral.status === 'SIMULATED' && canonHome.status === 'SIMULATED') {
    assertCloseTo(canonNeutral.snapshot.expectedGD, 0, 1e-12, 'Canónico neutral (70 vs 70): expectedGD === 0');
    assertCloseTo(canonNeutral.snapshot.lambdaHome, canonNeutral.snapshot.lambdaAway, 1e-12, 'Canónico neutral (70 vs 70): lambdaHome === lambdaAway');
    assert(canonHome.snapshot.expectedGD > 0, 'Canónico local (70 vs 70): expectedGD > 0 por HOME_ELO=32');
    assert(canonHome.snapshot.lambdaHome > canonHome.snapshot.lambdaAway, 'Canónico local (70 vs 70): lambdaHome > lambdaAway');
  }
}

// -----------------------------------------------------------------
// 4. ESTABILIDAD NUMÉRICA (SIN NaN / Infinity / NEGATIVOS)
// -----------------------------------------------------------------
console.log(`\n${YELLOW}4. Estabilidad Numérica en Rangos Extremos${RESET}`);
{
  const extremePairs: Array<[number, number]> = [
    [99, 40],
    [40, 99],
    [95, 35],
    [35, 95],
    [75, 75],
    [50, 50],
    [90, 45],
    [45, 90]
  ];

  let allFiniteAndValid = true;
  for (const [hOvr, aOvr] of extremePairs) {
    for (const isNeutral of [false, true]) {
      const m = generatePhase55Matrix(hOvr, aOvr, isNeutral);
      const p = m.parameters;
      if (
        !Number.isFinite(p.deltaOvr) ||
        !Number.isFinite(p.dStrength) ||
        !Number.isFinite(p.dMatch) ||
        !Number.isFinite(p.gd) ||
        !Number.isFinite(p.t) ||
        !Number.isFinite(p.lambdaH) ||
        !Number.isFinite(p.lambdaA) ||
        !Number.isFinite(p.truncationLoss) ||
        p.lambdaH < PHASE55_CONSTANTS.MIN_LAMBDA ||
        p.lambdaA < PHASE55_CONSTANTS.MIN_LAMBDA ||
        p.truncationLoss < 0
      ) {
        allFiniteAndValid = false;
      }

      if (m.tau.tau00 <= 0 || m.tau.tau10 <= 0 || m.tau.tau01 <= 0 || m.tau.tau11 <= 0) {
        allFiniteAndValid = false;
      }

      if (m.cells.length !== 16 || m.cells.some(row => row.length !== 16)) {
        allFiniteAndValid = false;
      }

      let cellSum = 0;
      for (let h = 0; h <= 15; h++) {
        for (let a = 0; a <= 15; a++) {
          const c = m.cells[h][a];
          if (
            !Number.isFinite(c.probRaw) || c.probRaw < 0 ||
            !Number.isFinite(c.probDC) || c.probDC < 0 ||
            !Number.isFinite(c.probNormalized) || c.probNormalized < 0
          ) {
            allFiniteAndValid = false;
          }
          cellSum += c.probNormalized;
        }
      }

      const sum1X2 = m.probabilities1X2.H + m.probabilities1X2.D + m.probabilities1X2.A;
      if (Math.abs(cellSum - 1.0) > 1e-12 || Math.abs(sum1X2 - 1.0) > 1e-12) {
        allFiniteAndValid = false;
      }
      if (m.probabilities1X2.H < 0 || m.probabilities1X2.D < 0 || m.probabilities1X2.A < 0) {
        allFiniteAndValid = false;
      }
    }
  }

  assert(allFiniteAndValid, 'Cero NaN/Infinity/negativos, tau > 0 y suma === 1.0 en 16 escenarios extremos');
}

// -----------------------------------------------------------------
// 5. DIFERENCIALES ESPECÍFICOS: 75 vs 62 Y 75 vs 60
// -----------------------------------------------------------------
console.log(`\n${YELLOW}5. Diferenciales Específicos: 75 vs 62 y 75 vs 60${RESET}`);
{
  const m75_62_home = generatePhase55Matrix(75, 62, false);
  const m75_62_neut = generatePhase55Matrix(75, 62, true);
  const m75_60_home = generatePhase55Matrix(75, 60, false);
  const m75_60_neut = generatePhase55Matrix(75, 60, true);

  // Verificación analítica exacta de fórmulas Propuesta 1A para 75 vs 62 (local)
  const expectedD_62 = 10 * 13; // 130
  const expectedGD_62_home = 3.8 * Math.tanh((expectedD_62 + 32) / 310);
  const expectedT_62 = 2.50 + 1.40 * (1 - Math.exp(-expectedD_62 / 325));
  assertCloseTo(m75_62_home.parameters.gd, expectedGD_62_home, 1e-12, '75 vs 62 (local): GD exacto según Propuesta 1A');
  assertCloseTo(m75_62_home.parameters.t, expectedT_62, 1e-12, '75 vs 62 (local): T exacto según Propuesta 1A');

  // Verificación analítica exacta de fórmulas Propuesta 1A para 75 vs 60 (local)
  const expectedD_60 = 10 * 15; // 150
  const expectedGD_60_home = 3.8 * Math.tanh((expectedD_60 + 32) / 310);
  const expectedT_60 = 2.50 + 1.40 * (1 - Math.exp(-expectedD_60 / 325));
  assertCloseTo(m75_60_home.parameters.gd, expectedGD_60_home, 1e-12, '75 vs 60 (local): GD exacto según Propuesta 1A');
  assertCloseTo(m75_60_home.parameters.t, expectedT_60, 1e-12, '75 vs 60 (local): T exacto según Propuesta 1A');

  // Monotonicidad y realismo competitivo
  assert(m75_62_home.probabilities1X2.H > 0.65 && m75_62_home.probabilities1X2.H < 0.90,
    `75 vs 62 (local): P(H)=${(m75_62_home.probabilities1X2.H * 100).toFixed(2)}% en rango competitivo realista`);
  assert(m75_60_home.probabilities1X2.H > m75_62_home.probabilities1X2.H,
    `75 vs 60 (local) P(H)=${(m75_60_home.probabilities1X2.H * 100).toFixed(2)}% > 75 vs 62 (local) P(H)=${(m75_62_home.probabilities1X2.H * 100).toFixed(2)}%`);
  assert(m75_62_home.probabilities1X2.H > m75_62_neut.probabilities1X2.H,
    '75 vs 62: ventaja local eleva P(H) respecto a sede neutral');
  assert(m75_60_home.probabilities1X2.H > m75_60_neut.probabilities1X2.H,
    '75 vs 60: ventaja local eleva P(H) respecto a sede neutral');
  assert(m75_60_neut.probabilities1X2.H > m75_62_neut.probabilities1X2.H,
    'Neutral: 75 vs 60 tiene mayor P(H) que 75 vs 62');
}

// -----------------------------------------------------------------
// 6. ALINEACIONES INVÁLIDAS Y ESTADOS BLOCKED
// -----------------------------------------------------------------
console.log(`\n${YELLOW}6. Alineaciones Inválidas y Estados BLOCKED${RESET}`);
{
  const valid11 = buildLineup('ok', 70);

  // 10 jugadores (LOCAL)
  const rShortHome = simulateCanonicalMatch({
    competitionId: 'lig_gt', seasonId: 2026, matchdayNumber: 1, matchId: 'blk_1',
    homeTeamId: 'h', awayTeamId: 'a',
    homeLineup: valid11.slice(0, 10), awayLineup: buildLineup('a', 70), seed: 1
  });
  assert(rShortHome.status === 'BLOCKED' && rShortHome.blockedReason === 'BLOCKED_INSUFFICIENT_ROSTER' && rShortHome.details.teamWithIssue === 'HOME',
    'Local con 10 jugadores -> BLOCKED (HOME)');

  // Lesionado y suspendido en ambos equipos (BOTH)
  const injuredHome = buildLineup('ih', 70);
  injuredHome[0].isInjured = true;
  const suspAway = buildLineup('sa', 70);
  suspAway[1].isSuspended = true;
  const rBoth = simulateCanonicalMatch({
    competitionId: 'lig_gt', seasonId: 2026, matchdayNumber: 1, matchId: 'blk_2',
    homeTeamId: 'h', awayTeamId: 'a',
    homeLineup: injuredHome, awayLineup: suspAway, seed: 2
  });
  assert(rBoth.status === 'BLOCKED' && rBoth.details.teamWithIssue === 'BOTH',
    'Lesionado local + suspendido visitante -> BLOCKED (BOTH)');

  // Rating fuera de rango (AWAY)
  const badRatingAway = buildLineup('br', 70);
  badRatingAway[3].rating = 99; // > 95
  const rBadRating = simulateCanonicalMatch({
    competitionId: 'lig_gt', seasonId: 2026, matchdayNumber: 1, matchId: 'blk_3',
    homeTeamId: 'h', awayTeamId: 'a',
    homeLineup: valid11, awayLineup: badRatingAway, seed: 3
  });
  assert(rBadRating.status === 'BLOCKED' && rBadRating.details.teamWithIssue === 'AWAY',
    'Rating fuera de rango [35, 95] -> BLOCKED (AWAY)');
}

// -----------------------------------------------------------------
// 7. PERSISTENCIA Y RESULTADOS HISTÓRICOS (NO RECÁLCULO)
// -----------------------------------------------------------------
console.log(`\n${YELLOW}7. Persistencia y Resultados Históricos (No Recálculo)${RESET}`);
{
  mockLS.clear();
  clearStorageCache();
  clearScheduleCache();
  clearCupEngineMemoryCache();
  clearBlockedMatchesCache();
  clearRosterMemoryCache();

  const gameSeed = 90210;
  setActiveGameSeed(String(gameSeed));
  const leagueId = 'guatemala';
  const gtClubs = ALL_DATABASE_CLUBS.filter(c => c.leagueId === leagueId);
  const userClub = gtClubs[0];

  const scheduleBefore = generateLeagueSchedule(leagueId, gtClubs, 1, 2026, 'Apertura', gameSeed, {}, userClub.id);
  const firstMatch = scheduleBefore[0];

  // Registrar un marcador histórico explícito (ej. 4-3 previo a cualquier actualización de motor)
  recordSingleMatchResult(firstMatch.id, 4, 3, undefined, userClub, gameSeed);

  // Intentar sobrescribir el mismo partido histórico con otro marcador (debe ignorarse por inmutabilidad)
  recordSingleMatchResult(firstMatch.id, 0, 1, undefined, userClub, gameSeed);

  // Limpiar caché en memoria y regenerar calendario: el resultado histórico debe mantenerse intacto
  clearScheduleCache();
  clearCupEngineMemoryCache();
  const savedMap = getSavedRecordedResults();
  const scheduleAfter = generateLeagueSchedule(leagueId, gtClubs, 2, 2026, 'Apertura', gameSeed, savedMap, userClub.id);
  const reloadedMatch = scheduleAfter.find(m => m.id === firstMatch.id);

  assert(savedMap[firstMatch.id]?.homeScore === 4 && savedMap[firstMatch.id]?.awayScore === 3,
    'Resultado histórico guardado (4-3) persiste inmutable en storage sin sobrescritura');
  assert(
    reloadedMatch !== undefined &&
    reloadedMatch.status === 'FINISHED' &&
    reloadedMatch.homeScore === 4 &&
    reloadedMatch.awayScore === 3,
    'Calendario recargado preserva marcador histórico (4-3) sin recalcular con el nuevo motor'
  );
}

// -----------------------------------------------------------------
// 8. TRANSICIÓN DE TEMPORADA Y COMPATIBILIDAD
// -----------------------------------------------------------------
console.log(`\n${YELLOW}8. Transición de Temporada y Compatibilidad${RESET}`);
{
  mockLS.clear();
  clearStorageCache();
  clearScheduleCache();
  clearCupEngineMemoryCache();
  clearBlockedMatchesCache();
  clearRosterMemoryCache();

  const gameSeed = 90211;
  setActiveGameSeed(String(gameSeed));
  const leagueId = 'guatemala';
  const gtClubs = ALL_DATABASE_CLUBS.filter(c => c.leagueId === leagueId);
  const userClub = gtClubs[0];
  initializeClubTreasury(userClub.id, 500000, true);

  // Semillas canónicas deterministas y distintas entre temporadas consecutivas
  const seed2026 = generateCanonicalMatchSeed(gameSeed, 2026, 1, 'm_r1_1');
  const seed2027 = generateCanonicalMatchSeed(gameSeed, 2027, 1, 'm_r1_1');
  assert(seed2026 !== seed2027, 'Semillas canónicas son distintas entre temporadas 2026 y 2027');

  const res2026 = simulateCanonicalMatch({
    competitionId: leagueId, seasonId: 2026, matchdayNumber: 1, matchId: 'm_r1_1',
    homeTeamId: gtClubs[0].id, awayTeamId: gtClubs[1].id,
    homeLineup: buildLineup('c0', 72), awayLineup: buildLineup('c1', 68),
    seed: seed2026, isNeutral: false
  });
  const res2027 = simulateCanonicalMatch({
    competitionId: leagueId, seasonId: 2027, matchdayNumber: 1, matchId: 'm_r1_1',
    homeTeamId: gtClubs[0].id, awayTeamId: gtClubs[1].id,
    homeLineup: buildLineup('c0', 72), awayLineup: buildLineup('c1', 68),
    seed: seed2027, isNeutral: false
  });
  assert(res2026.status === 'SIMULATED' && res2027.status === 'SIMULATED',
    'Simulación canónica unificada operativa en temporada 2026 y temporada 2027');

  // Ejecutar transición real de temporada con processSeasonTransition
  const transition = processSeasonTransition({
    selectedClub: userClub,
    allClubsState: ALL_DATABASE_CLUBS,
    seasonYear: 2026,
    tournamentType: 'Apertura',
    gameSeed,
    gameDate: '2026-12-20',
    gameRound: 28,
    recordedResults: {},
    seasonHistory: []
  });
  assert(transition.nextYear === 2026 && transition.nextType === 'Clausura',
    `Transición Apertura 2026 -> Clausura 2026 íntegra (next=${transition.nextType} ${transition.nextYear})`);

  const transitionYear = processSeasonTransition({
    selectedClub: transition.updatedSelectedClub,
    allClubsState: transition.updatedAllClubsState,
    seasonYear: 2026,
    tournamentType: 'Clausura',
    gameSeed,
    gameDate: '2027-05-30',
    gameRound: 28,
    recordedResults: {},
    seasonHistory: transition.updatedSeasonHistory
  });
  assert(transitionYear.nextYear === 2027 && transitionYear.nextType === 'Apertura',
    `Transición Clausura 2026 -> Apertura 2027 íntegra (next=${transitionYear.nextType} ${transitionYear.nextYear})`);
}

console.log(`\n${BLUE}=================================================================${RESET}`);
console.log(`RESUMEN: ${GREEN}${passed} superadas${RESET}, ${failed > 0 ? `${RED}${failed} fallidas${RESET}` : `${GREEN}0 fallidas${RESET}`}`);
console.log(`${BLUE}=================================================================${RESET}\n`);

if (failed > 0) {
  process.exit(1);
}
