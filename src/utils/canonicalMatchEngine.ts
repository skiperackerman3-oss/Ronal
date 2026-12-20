/**
 * MOTOR CANÓNICO AISLADO - FASE 0.3
 * 
 * Implementa estrictamente las fórmulas y parámetros oficiales aprobados.
 * No modifica archivos existentes de producción.
 * No introduce Dixon-Coles (rho = 0).
 * Genera matriz Poisson bivariada independiente 16x16 (goles 0 a 15).
 * Muestrea el marcador directamente de la matriz acumulativa normalizada.
 * Deriva 1X2 a partir del marcador muestreado.
 */

export const CANONICAL_PARAMETERS = {
  H: 55,
  GD_MAX: 3.7,
  D_SCALE: 700,
  T0: 2.70,
  T_BUMP: 1.70,
  T_SCALE: 800,
  MIN_LAMBDA: 0.05,
  rho: 0,
  kappa: 5,
  kappaStatus: 'DESIGN_ANCHORED'
} as const;

export const ENGINE_VERSION = 'CANONICAL_POISSON_16X16_V1';
export const RNG_VERSION = 'MULBERRY32_V1';
export const HASH_VERSION = 'DJB2_32_V1';

export type PlayerPosition = 'POR' | 'DEF' | 'MED' | 'DEL';

export interface CanonicalPlayerInput {
  playerId: string;
  position: PlayerPosition;
  rating: number; // 35 - 95
  isInjured?: boolean;
  injuryWeeksRemaining?: number;
  isSuspended?: boolean;
}

export interface CanonicalMatchInput {
  competitionId: string;
  seasonId: string | number;
  matchdayNumber: number;
  matchId: string;
  homeTeamId: string;
  awayTeamId: string;
  homeLineup: CanonicalPlayerInput[];
  awayLineup: CanonicalPlayerInput[];
  seed: number;
}

export interface CanonicalLineupSnapshot {
  clubId: string;
  players: Array<{
    playerId: string;
    position: PlayerPosition;
    rating: number;
  }>;
  lineupHash: string;
  xiOvr: number; // Float puro no redondeado
}

export interface CanonicalMatchSnapshot {
  competitionId: string;
  seasonId: string | number;
  matchdayNumber: number;
  matchId: string;
  engineVersion: typeof ENGINE_VERSION;
  rngVersion: typeof RNG_VERSION;
  hashVersion: typeof HASH_VERSION;
  seed: number;
  createdAt: string;
  parameters: typeof CANONICAL_PARAMETERS;
  homeLineup: CanonicalLineupSnapshot;
  awayLineup: CanonicalLineupSnapshot;
  deltaOvr: number;
  D: number;
  expectedGD: number;
  expectedTotal: number;
  lambdaHome: number;
  lambdaAway: number;
  truncationLoss: number; // Suma de probabilidades truncadas fuera de 16x16
  score: {
    home: number; // 0..15
    away: number; // 0..15
  };
  outcome1X2: 'HOME' | 'DRAW' | 'AWAY';
}

export interface CanonicalMatchSuccess {
  status: 'SIMULATED';
  snapshot: CanonicalMatchSnapshot;
}

export interface CanonicalMatchBlocked {
  status: 'BLOCKED';
  blockedReason: 'BLOCKED_INSUFFICIENT_ROSTER';
  details: {
    teamWithIssue: 'HOME' | 'AWAY' | 'BOTH';
    message: string;
    homeEligibleCount: number;
    awayEligibleCount: number;
  };
}

export type CanonicalMatchResult = CanonicalMatchSuccess | CanonicalMatchBlocked;

/**
 * Función Hash DJB2 (32-bit unsigned)
 */
export function hashStringDjb2(str: string): number {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 33) ^ str.charCodeAt(i);
  }
  return hash >>> 0;
}

/**
 * Generador Mulberry32 (32-bit PRNG determinista)
 * Coincide con la implementación de createPRNG en matchEngine.ts y scheduleGenerator.ts
 */
export function createMulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return function (): number {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Calcula el factorial exacto para enteros k >= 0 (hasta 15!)
 */
const FACTORIAL_TABLE: number[] = [
  1, 1, 2, 6, 24, 120, 720, 5040, 40320, 362880, 3628800, 39916800,
  479001600, 6227020800, 87178291200, 1307674368000
];

export function poissonProbability(k: number, lambda: number): number {
  if (k < 0) return 0;
  if (k > 15) {
    // Si k > 15, calcular recursivamente
    let fact = FACTORIAL_TABLE[15];
    for (let i = 16; i <= k; i++) fact *= i;
    return (Math.pow(lambda, k) * Math.exp(-lambda)) / fact;
  }
  return (Math.pow(lambda, k) * Math.exp(-lambda)) / FACTORIAL_TABLE[k];
}

/**
 * Orden canónico y hash de una alineación:
 * 1. Ordena por jerarquía táctica: POR (0), DEF (1), MED (2), DEL (3).
 * 2. Si la posición es idéntica, ordena alfabéticamente por playerId.
 */
const POSITION_RANK: Record<PlayerPosition, number> = {
  POR: 0,
  DEF: 1,
  MED: 2,
  DEL: 3
};

export function computeCanonicalLineupHash(players: CanonicalPlayerInput[]): string {
  const sorted = [...players].sort((a, b) => {
    const rankDiff = (POSITION_RANK[a.position] ?? 9) - (POSITION_RANK[b.position] ?? 9);
    if (rankDiff !== 0) return rankDiff;
    return a.playerId.localeCompare(b.playerId);
  });

  const payload = sorted.map(p => `${p.position}:${p.playerId}:${p.rating}`).join('|');
  const h = hashStringDjb2(payload);
  return `LINEUP_${h.toString(16).padStart(8, '0')}`;
}

/**
 * Validador estricto de elegibilidad de alineación:
 * - Exactamente 11 jugadores.
 * - Sin IDs duplicados.
 * - Sin jugadores lesionados (injuryWeeksRemaining > 0 o isInjured == true).
 * - Sin jugadores suspendidos (isSuspended == true).
 * - Ratings válidos en rango [35, 95].
 */
export function validateLineup(lineup: CanonicalPlayerInput[]): {
  valid: boolean;
  reason?: string;
  eligibleCount: number;
} {
  if (!Array.isArray(lineup)) {
    return { valid: false, reason: 'Lineup is not an array', eligibleCount: 0 };
  }

  // Filtrar elegibles
  const seenIds = new Set<string>();
  const eligiblePlayers: CanonicalPlayerInput[] = [];

  for (const p of lineup) {
    if (!p || !p.playerId) continue;

    // Duplicados
    if (seenIds.has(p.playerId)) {
      return { valid: false, reason: `Duplicate player ID detected: ${p.playerId}`, eligibleCount: eligiblePlayers.length };
    }
    seenIds.add(p.playerId);

    // Lesiones
    if (p.isInjured || (p.injuryWeeksRemaining !== undefined && p.injuryWeeksRemaining > 0)) {
      continue;
    }

    // Suspensiones
    if (p.isSuspended) {
      continue;
    }

    // Rating en rango
    if (typeof p.rating !== 'number' || isNaN(p.rating) || p.rating < 35 || p.rating > 95) {
      continue;
    }

    eligiblePlayers.push(p);
  }

  if (eligiblePlayers.length !== 11) {
    return {
      valid: false,
      reason: `Lineup has ${eligiblePlayers.length} eligible players, exactly 11 required`,
      eligibleCount: eligiblePlayers.length
    };
  }

  return { valid: true, eligibleCount: 11 };
}

/**
 * Calcula el promedio aritmético puro no redondeado de 11 jugadores
 */
export function calculateLineupOvr(players: CanonicalPlayerInput[]): number {
  if (players.length !== 11) {
    throw new Error(`calculateLineupOvr requires exactly 11 players, received ${players.length}`);
  }
  const sum = players.reduce((acc, p) => acc + p.rating, 0);
  return sum / 11;
}

/**
 * Genera la matriz de Poisson 16x16 (0..15 para home y away)
 * Retorna matriz normalizada, pérdida de truncamiento y probabilidades 1X2 teóricas.
 */
export function computePoisson16x16Matrix(lambdaHome: number, lambdaAway: number): {
  rawMatrix: number[][];       // 16x16 probabilidades antes de normalizar
  normalizedMatrix: number[][];// 16x16 probabilidades normalizadas (suma = 1.0)
  truncationLoss: number;     // 1.0 - rawSum
  rawSum: number;
} {
  const rawMatrix: number[][] = [];
  let rawSum = 0;

  for (let h = 0; h <= 15; h++) {
    rawMatrix[h] = [];
    const pH = poissonProbability(h, lambdaHome);
    for (let a = 0; a <= 15; a++) {
      const pA = poissonProbability(a, lambdaAway);
      const cellProb = pH * pA; // rho = 0, independientes
      rawMatrix[h][a] = cellProb;
      rawSum += cellProb;
    }
  }

  const truncationLoss = Math.max(0, 1.0 - rawSum);
  const normalizedMatrix: number[][] = [];

  for (let h = 0; h <= 15; h++) {
    normalizedMatrix[h] = [];
    for (let a = 0; a <= 15; a++) {
      normalizedMatrix[h][a] = rawSum > 0 ? rawMatrix[h][a] / rawSum : (h === 0 && a === 0 ? 1 : 0);
    }
  }

  return {
    rawMatrix,
    normalizedMatrix,
    truncationLoss,
    rawSum
  };
}

/**
 * Muestrea un marcador (home, away) directamente de la matriz 16x16 acumulada
 * usando un valor uniforme u en [0, 1).
 */
export function sampleScoreFromMatrix(normalizedMatrix: number[][], u: number): { home: number; away: number } {
  let cumulative = 0;
  for (let h = 0; h <= 15; h++) {
    for (let a = 0; a <= 15; a++) {
      cumulative += normalizedMatrix[h][a];
      if (u < cumulative) {
        return { home: h, away: a };
      }
    }
  }
  // En caso de redondeo de punto flotante al límite superior (u ~ 0.999999999)
  return { home: 15, away: 15 };
}

/**
 * EJECUTOR CANÓNICO DEL PARTIDO
 */
export function simulateCanonicalMatch(input: CanonicalMatchInput): CanonicalMatchResult {
  // 1. Validar elegibilidad estricta de 11 jugadores
  const homeVal = validateLineup(input.homeLineup);
  const awayVal = validateLineup(input.awayLineup);

  if (!homeVal.valid || !awayVal.valid) {
    let teamWithIssue: 'HOME' | 'AWAY' | 'BOTH' = 'BOTH';
    if (!homeVal.valid && awayVal.valid) teamWithIssue = 'HOME';
    if (homeVal.valid && !awayVal.valid) teamWithIssue = 'AWAY';

    const msg = [
      !homeVal.valid ? `Local: ${homeVal.reason}` : null,
      !awayVal.valid ? `Visitante: ${awayVal.reason}` : null
    ].filter(Boolean).join('; ');

    return {
      status: 'BLOCKED',
      blockedReason: 'BLOCKED_INSUFFICIENT_ROSTER',
      details: {
        teamWithIssue,
        message: msg,
        homeEligibleCount: homeVal.eligibleCount,
        awayEligibleCount: awayVal.eligibleCount
      }
    };
  }

  // 2. Extraer titulares ordenados canónicamente
  const homeSorted = [...input.homeLineup].sort((a, b) => {
    const diff = (POSITION_RANK[a.position] ?? 9) - (POSITION_RANK[b.position] ?? 9);
    if (diff !== 0) return diff;
    return a.playerId.localeCompare(b.playerId);
  });

  const awaySorted = [...input.awayLineup].sort((a, b) => {
    const diff = (POSITION_RANK[a.position] ?? 9) - (POSITION_RANK[b.position] ?? 9);
    if (diff !== 0) return diff;
    return a.playerId.localeCompare(b.playerId);
  });

  // 3. Calcular OVRs flotantes no redondeados
  const homeOvr = calculateLineupOvr(homeSorted);
  const awayOvr = calculateLineupOvr(awaySorted);

  // 4. Fórmulas Oficiales Inmutables
  // ΔOVR = OVR_H - OVR_A
  const deltaOvr = homeOvr - awayOvr;

  // D = 5 * ΔOVR
  const D = 5 * deltaOvr;

  // GD = 3.7 * tanh((D + 55) / 700)
  const expectedGD = CANONICAL_PARAMETERS.GD_MAX * Math.tanh((D + CANONICAL_PARAMETERS.H) / CANONICAL_PARAMETERS.D_SCALE);

  // T = 2.70 + 1.70 * (1 - exp(-abs(D) / 800))
  const expectedTotal = CANONICAL_PARAMETERS.T0 + CANONICAL_PARAMETERS.T_BUMP * (1 - Math.exp(-Math.abs(D) / CANONICAL_PARAMETERS.T_SCALE));

  // lambdaHome = max((T + GD) / 2, 0.05)
  const lambdaHome = Math.max((expectedTotal + expectedGD) / 2, CANONICAL_PARAMETERS.MIN_LAMBDA);

  // lambdaAway = max((T - GD) / 2, 0.05)
  const lambdaAway = Math.max((expectedTotal - expectedGD) / 2, CANONICAL_PARAMETERS.MIN_LAMBDA);

  // 5. Matriz Poisson 16x16
  const { normalizedMatrix, truncationLoss } = computePoisson16x16Matrix(lambdaHome, lambdaAway);

  // 6. PRNG determinista Mulberry32
  const rng = createMulberry32(input.seed);
  const u = rng(); // Tirada uniforme en [0, 1)

  // 7. Muestreo del marcador atómico
  const score = sampleScoreFromMatrix(normalizedMatrix, u);

  // 8. Derivar 1X2 del marcador muestreado
  let outcome1X2: 'HOME' | 'DRAW' | 'AWAY' = 'DRAW';
  if (score.home > score.away) outcome1X2 = 'HOME';
  else if (score.home < score.away) outcome1X2 = 'AWAY';

  // 9. Construir snapshot canónico exhaustivo
  const snapshot: CanonicalMatchSnapshot = {
    competitionId: input.competitionId,
    seasonId: input.seasonId,
    matchdayNumber: input.matchdayNumber,
    matchId: input.matchId,
    engineVersion: ENGINE_VERSION,
    rngVersion: RNG_VERSION,
    hashVersion: HASH_VERSION,
    seed: input.seed,
    createdAt: new Date().toISOString(),
    parameters: CANONICAL_PARAMETERS,
    homeLineup: {
      clubId: input.homeTeamId,
      players: homeSorted.map(p => ({ playerId: p.playerId, position: p.position, rating: p.rating })),
      lineupHash: computeCanonicalLineupHash(homeSorted),
      xiOvr: homeOvr
    },
    awayLineup: {
      clubId: input.awayTeamId,
      players: awaySorted.map(p => ({ playerId: p.playerId, position: p.position, rating: p.rating })),
      lineupHash: computeCanonicalLineupHash(awaySorted),
      xiOvr: awayOvr
    },
    deltaOvr,
    D,
    expectedGD,
    expectedTotal,
    lambdaHome,
    lambdaAway,
    truncationLoss,
    score,
    outcome1X2
  };

  return {
    status: 'SIMULATED',
    snapshot
  };
}
