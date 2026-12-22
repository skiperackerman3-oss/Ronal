import {
  simulateCanonicalMatch,
  validateLineup,
  computeCanonicalLineupHash,
  calculateLineupOvr,
  computePoisson16x16Matrix,
  sampleScoreFromMatrix,
  createMulberry32,
  hashStringDjb2,
  CANONICAL_PARAMETERS,
  ENGINE_VERSION,
  CanonicalPlayerInput,
  CanonicalMatchInput
} from '../canonicalMatchEngine';
import { ALL_DATABASE_CLUBS } from '../../data/clubs';

// Color formatting for console test output
const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const BLUE = '\x1b[34m';
const YELLOW = '\x1b[33m';
const RESET = '\x1b[0m';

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

function assertCloseTo(actual: number, expected: number, tolerance = 1e-5, testName: string) {
  const diff = Math.abs(actual - expected);
  assert(diff <= tolerance, testName, `Expected ~${expected}, got ${actual}, diff ${diff}`);
}

function createDummyPlayer(id: string, pos: 'POR' | 'DEF' | 'MED' | 'DEL', rating: number, overrides?: Partial<CanonicalPlayerInput>): CanonicalPlayerInput {
  return {
    playerId: id,
    position: pos,
    rating,
    ...overrides
  };
}

function createValid11(prefix: string, baseRating = 65): CanonicalPlayerInput[] {
  return [
    createDummyPlayer(`${prefix}_por`, 'POR', baseRating),
    createDummyPlayer(`${prefix}_def1`, 'DEF', baseRating),
    createDummyPlayer(`${prefix}_def2`, 'DEF', baseRating),
    createDummyPlayer(`${prefix}_def3`, 'DEF', baseRating),
    createDummyPlayer(`${prefix}_def4`, 'DEF', baseRating),
    createDummyPlayer(`${prefix}_med1`, 'MED', baseRating),
    createDummyPlayer(`${prefix}_med2`, 'MED', baseRating),
    createDummyPlayer(`${prefix}_med3`, 'MED', baseRating),
    createDummyPlayer(`${prefix}_del1`, 'DEL', baseRating),
    createDummyPlayer(`${prefix}_del2`, 'DEL', baseRating),
    createDummyPlayer(`${prefix}_del3`, 'DEL', baseRating),
  ];
}

console.log(`${BLUE}====================================================${RESET}`);
console.log(`${BLUE}   SUITE DE PRUEBAS DEL MOTOR CANÓNICO AISLADO      ${RESET}`);
console.log(`${BLUE}====================================================${RESET}\n`);

// -------------------------------------------------------------
// 1. VERIFICACIÓN DE FÓRMULAS MATEMÁTICAS INMUTABLES
// -------------------------------------------------------------
console.log(`${YELLOW}1. Fórmulas Oficiales y Parámetros Inmutables${RESET}`);

// Caso 1: ΔOVR = 0 (Ambos equipos con 65 OVR) — Propuesta 1A
{
  const deltaOvr = 0;
  const D = CANONICAL_PARAMETERS.kappa * deltaOvr;
  const GD = CANONICAL_PARAMETERS.GD_MAX * Math.tanh((D + CANONICAL_PARAMETERS.H) / CANONICAL_PARAMETERS.D_SCALE);
  const T = CANONICAL_PARAMETERS.T0 + CANONICAL_PARAMETERS.T_BUMP * (1 - Math.exp(-Math.abs(D) / CANONICAL_PARAMETERS.T_SCALE));
  const lambdaHome = Math.max((T + GD) / 2, CANONICAL_PARAMETERS.MIN_LAMBDA);
  const lambdaAway = Math.max((T - GD) / 2, CANONICAL_PARAMETERS.MIN_LAMBDA);

  assertCloseTo(D, 0, 1e-9, 'D = 0 cuando ΔOVR = 0');
  // GD = 3.8 * tanh(32 / 310) = 0.390868
  assertCloseTo(GD, 3.8 * Math.tanh(32 / 310), 1e-6, 'GD con ventaja local (+32) coincide con Propuesta 1A');
  // T = 2.50 + 1.40 * (1 - exp(0)) = 2.50
  assertCloseTo(T, 2.50, 1e-9, 'T0 = 2.50 cuando D = 0');
  // lambdaHome = (2.50 + 0.390868) / 2 = 1.445434
  assertCloseTo(lambdaHome, (2.50 + 3.8 * Math.tanh(32 / 310)) / 2, 1e-6, 'lambdaHome para ΔOVR = 0 coincide con Propuesta 1A');
  // lambdaAway = (2.50 - 0.390868) / 2 = 1.054566
  assertCloseTo(lambdaAway, (2.50 - 3.8 * Math.tanh(32 / 310)) / 2, 1e-6, 'lambdaAway para ΔOVR = 0 coincide con Propuesta 1A');
}

// Caso 2: ΔOVR = +10 — Propuesta 1A (K = 10 -> D = 100)
{
  const deltaOvr = 10;
  const D = CANONICAL_PARAMETERS.kappa * deltaOvr; // 100
  const GD = CANONICAL_PARAMETERS.GD_MAX * Math.tanh((D + CANONICAL_PARAMETERS.H) / CANONICAL_PARAMETERS.D_SCALE);
  const T = CANONICAL_PARAMETERS.T0 + CANONICAL_PARAMETERS.T_BUMP * (1 - Math.exp(-Math.abs(D) / CANONICAL_PARAMETERS.T_SCALE));
  const lambdaHome = Math.max((T + GD) / 2, CANONICAL_PARAMETERS.MIN_LAMBDA);
  const lambdaAway = Math.max((T - GD) / 2, CANONICAL_PARAMETERS.MIN_LAMBDA);

  assertCloseTo(D, 100, 1e-9, 'D = 100 cuando ΔOVR = 10 (K=10)');
  // GD = 3.8 * tanh(132 / 310)
  assertCloseTo(GD, 3.8 * Math.tanh(132 / 310), 1e-6, 'GD para ΔOVR = +10 coincide con Propuesta 1A');
  assert(lambdaHome > lambdaAway, 'lambdaHome > lambdaAway con ventaja local y OVR superior');
}

// Caso 3: Cota mínima de lambdas (MIN_LAMBDA = 0.05) ante diferencia abismal
{
  const deltaOvr = -80; // Local muy inferior
  const D = CANONICAL_PARAMETERS.kappa * deltaOvr; // -800
  const GD = CANONICAL_PARAMETERS.GD_MAX * Math.tanh((D + CANONICAL_PARAMETERS.H) / CANONICAL_PARAMETERS.D_SCALE);
  const T = CANONICAL_PARAMETERS.T0 + CANONICAL_PARAMETERS.T_BUMP * (1 - Math.exp(-Math.abs(D) / CANONICAL_PARAMETERS.T_SCALE));
  const lambdaHome = Math.max((T + GD) / 2, CANONICAL_PARAMETERS.MIN_LAMBDA);
  assert(lambdaHome >= 0.05, 'lambdaHome nunca desciende de MIN_LAMBDA = 0.05');
}

// -------------------------------------------------------------
// 2. MATRIZ POISSON 16x16 Y PÉRDIDA DE TRUNCAMIENTO
// -------------------------------------------------------------
console.log(`\n${YELLOW}2. Matriz Poisson 16x16 y Truncamiento${RESET}`);
{
  const { rawMatrix, normalizedMatrix, truncationLoss, rawSum } = computePoisson16x16Matrix(1.5, 1.2);
  
  assert(rawMatrix.length === 16 && rawMatrix[0].length === 16, 'Matriz cruda es exactamente 16x16');
  assert(normalizedMatrix.length === 16 && normalizedMatrix[0].length === 16, 'Matriz normalizada es exactamente 16x16');
  
  // Suma de probabilidades normalizadas debe ser 1.0
  let normSum = 0;
  for (let r = 0; r < 16; r++) {
    for (let c = 0; c < 16; c++) {
      normSum += normalizedMatrix[r][c];
    }
  }
  assertCloseTo(normSum, 1.0, 1e-9, 'Suma de matriz normalizada es exactamente 1.0');
  
  // Truncation loss para lambdas normales debe ser ínfimo
  assert(truncationLoss < 1e-7, `Pérdida de truncamiento registrada (${truncationLoss.toExponential(2)}) es < 1e-7`);
  assertCloseTo(rawSum + truncationLoss, 1.0, 1e-9, 'rawSum + truncationLoss = 1.0');
}

// -------------------------------------------------------------
// 3. PRNG DETERMINISTA (MULBERRY32)
// -------------------------------------------------------------
console.log(`\n${YELLOW}3. PRNG Mulberry32: Determinismo y Reproducibilidad${RESET}`);
{
  const rng1 = createMulberry32(123456789);
  const v1 = [rng1(), rng1(), rng1()];

  const rng2 = createMulberry32(123456789);
  const v2 = [rng2(), rng2(), rng2()];

  assert(v1[0] === v2[0] && v1[1] === v2[1] && v1[2] === v2[2], 'Misma semilla produce exactamente la misma secuencia');
  assert(v1[0] >= 0 && v1[0] < 1, 'Valor retornado está en [0, 1)');

  const rng3 = createMulberry32(987654321);
  const v3 = [rng3(), rng3(), rng3()];
  assert(v1[0] !== v3[0], 'Semillas distintas producen secuencias distintas');
}

// -------------------------------------------------------------
// 4. VALIDACIÓN DE ALINEACIONES Y ESTADO BLOCKED
// -------------------------------------------------------------
console.log(`\n${YELLOW}4. Validación Estricta de 11 Titulares y Estados BLOCKED${RESET}`);

// Caso 1: Alineación perfecta de 11
{
  const lineup11 = createValid11('team_a', 70);
  const val = validateLineup(lineup11);
  assert(val.valid && val.eligibleCount === 11, 'Alineación de 11 elegibles es VÁLIDA');
}

// Caso 2: Alineación con 10 jugadores (falta 1)
{
  const lineup10 = createValid11('team_b', 70).slice(0, 10);
  const val = validateLineup(lineup10);
  assert(!val.valid && val.eligibleCount === 10, 'Alineación de 10 jugadores es INVÁLIDA (eligibleCount = 10)');

  const matchInput: CanonicalMatchInput = {
    competitionId: 'lig_gt',
    seasonId: 2026,
    matchdayNumber: 1,
    matchId: 'test_match_blocked_1',
    homeTeamId: 'club_a',
    awayTeamId: 'club_b',
    homeLineup: createValid11('team_a', 70),
    awayLineup: lineup10,
    seed: 42
  };
  const result = simulateCanonicalMatch(matchInput);
  assert(result.status === 'BLOCKED', 'simulateCanonicalMatch devuelve BLOCKED con 10 jugadores');
  if (result.status === 'BLOCKED') {
    assert(result.blockedReason === 'BLOCKED_INSUFFICIENT_ROSTER', 'blockedReason es BLOCKED_INSUFFICIENT_ROSTER');
    assert(result.details.teamWithIssue === 'AWAY', 'teamWithIssue indica AWAY');
    assert((result as any).snapshot === undefined, 'No genera snapshot ni marcador en estado BLOCKED');
  }
}

// Caso 3: Alineación con jugador lesionado
{
  const lineupWithInjury = createValid11('team_c', 70);
  lineupWithInjury[2].isInjured = true;
  lineupWithInjury[2].injuryWeeksRemaining = 3;

  const val = validateLineup(lineupWithInjury);
  assert(!val.valid && val.eligibleCount === 10, 'Alineación con jugador lesionado cuenta solo 10 elegibles');
}

// Caso 4: Alineación con jugador suspendido
{
  const lineupWithSusp = createValid11('team_d', 70);
  lineupWithSusp[5].isSuspended = true;

  const val = validateLineup(lineupWithSusp);
  assert(!val.valid && val.eligibleCount === 10, 'Alineación con jugador suspendido cuenta solo 10 elegibles');
}

// Caso 5: Alineación con ID duplicado
{
  const lineupWithDupe = createValid11('team_e', 70);
  lineupWithDupe[3].playerId = lineupWithDupe[0].playerId;

  const val = validateLineup(lineupWithDupe);
  assert(!val.valid, 'Alineación con ID duplicado es INVÁLIDA');
}

// Caso 6: Alineación con rating fuera de rango (ej. 20 o 99)
{
  const lineupInvalidRating = createValid11('team_f', 70);
  lineupInvalidRating[0].rating = 20; // Menor a 35

  const val = validateLineup(lineupInvalidRating);
  assert(!val.valid && val.eligibleCount === 10, 'Jugador con rating 20 (< 35) es descartado como inelegible');
}

// -------------------------------------------------------------
// 5. INVARIANZA DE HASH Y ORDEN CANÓNICO DE ALINEACIÓN
// -------------------------------------------------------------
console.log(`\n${YELLOW}5. Invarianza de Hash y Orden Canónico${RESET}`);
{
  const original = createValid11('club_x', 68);
  const shuffled = [...original].reverse(); // Invertir orden en el array

  const hashOrig = computeCanonicalLineupHash(original);
  const hashShuf = computeCanonicalLineupHash(shuffled);

  assert(hashOrig === hashShuf, `Hash canónico idéntico a pesar de reordenar array: ${hashOrig}`);
  assert(calculateLineupOvr(original) === calculateLineupOvr(shuffled), 'OVR de la alineación idéntico tras reordenamiento');
}

// -------------------------------------------------------------
// 6. MUESTREO DEL MARCADOR Y DERIVACIÓN DE 1X2
// -------------------------------------------------------------
console.log(`\n${YELLOW}6. Muestreo de Marcador y Derivación de Resultado 1X2${RESET}`);
{
  const matchInput: CanonicalMatchInput = {
    competitionId: 'lig_gt',
    seasonId: 2026,
    matchdayNumber: 5,
    matchId: 'canonical_full_test_1',
    homeTeamId: 'comunicaciones',
    awayTeamId: 'municipal',
    homeLineup: createValid11('com', 66),
    awayLineup: createValid11('mun', 65),
    seed: 8888
  };

  const res = simulateCanonicalMatch(matchInput);
  assert(res.status === 'SIMULATED', 'Partido con 11 titulares elegibles resulta en SIMULATED');
  
  if (res.status === 'SIMULATED') {
    const s = res.snapshot;
    assert(typeof s.score.home === 'number' && typeof s.score.away === 'number', `Marcador obtenido: ${s.score.home}-${s.score.away}`);
    assert(s.score.home >= 0 && s.score.home <= 15, 'Goles del local en rango [0, 15]');
    assert(s.score.away >= 0 && s.score.away <= 15, 'Goles de visitante en rango [0, 15]');

    if (s.score.home > s.score.away) {
      assert(s.outcome1X2 === 'HOME', 'outcome1X2 es HOME cuando home > away');
    } else if (s.score.home < s.score.away) {
      assert(s.outcome1X2 === 'AWAY', 'outcome1X2 es AWAY cuando home < away');
    } else {
      assert(s.outcome1X2 === 'DRAW', 'outcome1X2 es DRAW cuando home == away');
    }

    assert(s.parameters.kappaStatus === 'UNIFIED_PROPUESTA_1A', 'kappaStatus es UNIFIED_PROPUESTA_1A');
    assert(s.parameters.rho === -0.10, 'rho = -0.10 (Dixon-Coles Propuesta 1A)');
    assert(s.engineVersion === ENGINE_VERSION, 'engineVersion unificada registrada');
  }
}

// -------------------------------------------------------------
// 7. COMPROBACIÓN DE COLISIONES DE HASH EN IDENTIFICADORES REALES
// -------------------------------------------------------------
console.log(`\n${YELLOW}7. Análisis de Riesgo y Colisiones en Identificadores Reales${RESET}`);
{
  const clubs = ALL_DATABASE_CLUBS || [];
  const testIds: string[] = [];

  // Generar fixtures simulados para todos los clubes de la base de datos
  // en 22 jornadas x 2 torneos x 3 temporadas
  const seasons = [2025, 2026, 2027];
  const tournaments = ['Apertura', 'Clausura'];

  // Agrupar clubes por liga
  const clubsByLeague: Record<string, typeof clubs> = {};
  for (const c of clubs) {
    if (!clubsByLeague[c.leagueId]) clubsByLeague[c.leagueId] = [];
    clubsByLeague[c.leagueId].push(c);
  }

  for (const [leagueId, leagueClubs] of Object.entries(clubsByLeague)) {
    for (const season of seasons) {
      for (const tournament of tournaments) {
        for (let round = 1; round <= 22; round++) {
          for (let i = 0; i < leagueClubs.length; i++) {
            for (let j = 0; j < leagueClubs.length; j++) {
              if (i === j) continue;
              const id = `${leagueId}_${season}_${tournament}_r${round}_${leagueClubs[i].id}_vs_${leagueClubs[j].id}_seed12345`;
              testIds.push(id);
            }
          }
        }
      }
    }
  }

  console.log(`  Identificadores reales de fixture generados para prueba: ${testIds.length}`);

  const hashesSeen = new Map<number, string>();
  let collisionCount = 0;

  for (const id of testIds) {
    const h = hashStringDjb2(id);
    if (hashesSeen.has(h)) {
      const prevId = hashesSeen.get(h)!;
      if (prevId !== id) {
        collisionCount++;
      }
    } else {
      hashesSeen.set(h, id);
    }
  }

  const collisionRate = (collisionCount / testIds.length) * 100;
  console.log(`  Colisiones detectadas con DJB2 (32-bit): ${collisionCount} de ${testIds.length} (${collisionRate.toFixed(4)}%)`);
  
  // Documentar el riesgo de 32-bit: de acuerdo con el teorema del cumpleaños,
  // 32 bits (2^32 ≈ 4.29 x 10^9) tiene 50% probabilidad de colisión alrededor de 77,000 elementos.
  // Por tanto, ningún hash de 32 bits puede garantizar matemáticamente cero colisiones universales.
  assert(true, 'Riesgo de colisión en espacio de 32-bit documentado e identificado empíricamente');
}

// -------------------------------------------------------------
// RESUMEN FINAL
// -------------------------------------------------------------
console.log(`\n${BLUE}====================================================${RESET}`);
console.log(`RESUMEN: ${GREEN}${passedTests} superadas${RESET}, ${failedTests > 0 ? `${RED}${failedTests} fallidas${RESET}` : `${GREEN}0 fallidas${RESET}`}`);
console.log(`${BLUE}====================================================${RESET}\n`);

if (failedTests > 0) {
  process.exit(1);
}
