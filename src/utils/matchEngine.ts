import { ClubProfile, Player, ScheduledMatch, Mentality, Formation, MatchEvent, LiveMatchPlayerState, MatchState } from '../types';
import { getStoredPlayerStats, isPlayerSuspendedForCompetition } from './playerStats';
import { resolveStartingXI, calculateStartingXIOvr } from './players';
import { getActiveGameSeed } from './saveManager';

const INJURY_NAMES = [
  'Tirón en el isquiotibial',
  'Esguince de tobillo',
  'Sobrecarga muscular',
  'Contusión en la rodilla',
  'Golpe en el aductor'
];

export interface Probabilities1X2 {
  H: number;
  D: number;
  A: number;
}

// ----------------------------------------------------
// Deterministic Random Number Generator (Seeded PRNG)
// ----------------------------------------------------

export function hashString(str: string): number {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 33) ^ str.charCodeAt(i);
  }
  return hash >>> 0;
}

export function createPRNG(seed: number): () => number {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ----------------------------------------------------
// FASE 5.5 — MOTOR UNIFICADO DE MARCADORES (POISSON + DIXON-COLES)
// ----------------------------------------------------

export const PHASE55_CONSTANTS = {
  K: 10,
  HOME_ELO: 32,
  GD_MAX: 3.8,
  D_SCALE: 310,
  T0: 2.50,
  T_BUMP: 1.40,
  T_SCALE: 325,
  RHO: -0.10,
  MIN_LAMBDA: 0.05
} as const;

export interface Phase55Parameters {
  deltaOvr: number;
  dStrength: number;
  dMatch: number;
  gd: number;
  t: number;
  lambdaH: number;
  lambdaA: number;
  truncationLoss: number;
}

export interface MatchScoreCell {
  homeGoals: number;
  awayGoals: number;
  probRaw: number;
  probDC: number;
  probNormalized: number;
}

export interface MatchScoreMatrix {
  parameters: Phase55Parameters;
  cells: MatchScoreCell[][]; // 16x16
  probabilities1X2: Probabilities1X2;
  tau: { tau00: number; tau10: number; tau01: number; tau11: number };
}

export interface MatchSimulationOutcome {
  outcome: 'HOME' | 'DRAW' | 'AWAY';
  homeScore: number;
  awayScore: number;
  probabilities: Probabilities1X2;
  lambdaH?: number;
  lambdaA?: number;
  truncationLoss?: number;
}

export function factorial(n: number): number {
  if (n <= 1) return 1;
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

export function poisson(k: number, lambda: number): number {
  return Math.exp(-lambda) * Math.pow(lambda, k) / factorial(k);
}

/**
 * Generates the full 16x16 score matrix according to Phase 5.5 specifications:
 * Starting XI OVR -> ΔOVR -> D_strength -> D_match -> GD -> T -> λH / λA -> Poisson -> Dixon-Coles -> 16x16 matrix
 */
export function generatePhase55Matrix(
  ovrHome: number,
  ovrAway: number,
  isNeutral: boolean = false
): MatchScoreMatrix {
  const K = PHASE55_CONSTANTS.K;
  const HOME_ELO = isNeutral ? 0 : PHASE55_CONSTANTS.HOME_ELO;
  const GD_MAX = PHASE55_CONSTANTS.GD_MAX;
  const D_SCALE = PHASE55_CONSTANTS.D_SCALE;
  const T0 = PHASE55_CONSTANTS.T0;
  const T_BUMP = PHASE55_CONSTANTS.T_BUMP;
  const T_SCALE = PHASE55_CONSTANTS.T_SCALE;
  const rho = PHASE55_CONSTANTS.RHO;
  const MIN_LAMBDA = PHASE55_CONSTANTS.MIN_LAMBDA;

  // 1. ΔOVR
  const deltaOvr = ovrHome - ovrAway;

  // 2. D_strength = 10 * ΔOVR
  const dStrength = K * deltaOvr;

  // 3. D_match = D_strength + HOME_ELO
  const dMatch = dStrength + HOME_ELO;

  // 4. GD = 3.8 * tanh(D_match / 310)
  const gd = GD_MAX * Math.tanh(dMatch / D_SCALE);

  // 5. T = 2.50 + 1.40 * (1 - exp(-abs(D_strength) / 325))
  const t = T0 + T_BUMP * (1 - Math.exp(-Math.abs(dStrength) / T_SCALE));

  // 6. λH_raw / λA_raw
  const lambdaHRaw = (t + gd) / 2;
  const lambdaARaw = (t - gd) / 2;

  // 7. λH / λA clamped to MIN_LAMBDA (0.05)
  const lambdaH = Math.max(MIN_LAMBDA, lambdaHRaw);
  const lambdaA = Math.max(MIN_LAMBDA, lambdaARaw);

  // 8. Dixon-Coles tau
  const tau00 = 1 - lambdaH * lambdaA * rho;
  const tau10 = 1 + lambdaA * rho;
  const tau01 = 1 + lambdaH * rho;
  const tau11 = 1 - rho;

  // Check tau > 0 for all corrected cells
  if (tau00 <= 0 || tau10 <= 0 || tau01 <= 0 || tau11 <= 0) {
    throw new Error(
      `[Phase 5.5 Match Engine] Dixon-Coles tau non-positive: tau00=${tau00}, tau10=${tau10}, tau01=${tau01}, tau11=${tau11}`
    );
  }

  // 9. Matrix 16x16 (0..15 x 0..15 = 256 cells)
  const cells: MatchScoreCell[][] = [];
  let sumPoisson = 0;
  let sumDC = 0;

  for (let h = 0; h <= 15; h++) {
    cells[h] = [];
    const pH = poisson(h, lambdaH);
    for (let a = 0; a <= 15; a++) {
      const pA = poisson(a, lambdaA);
      const probRaw = pH * pA;
      sumPoisson += probRaw;

      let tau = 1;
      if (h === 0 && a === 0) tau = tau00;
      else if (h === 1 && a === 0) tau = tau10;
      else if (h === 0 && a === 1) tau = tau01;
      else if (h === 1 && a === 1) tau = tau11;

      const probDC = probRaw * tau;
      sumDC += probDC;

      cells[h][a] = {
        homeGoals: h,
        awayGoals: a,
        probRaw,
        probDC,
        probNormalized: 0
      };
    }
  }

  // 10. Truncation loss before normalization
  const truncationLoss = Math.max(0, 1 - sumPoisson);

  // 11. Normalization & 1X2 derivation
  let pH = 0;
  let pD = 0;
  let pA = 0;

  for (let h = 0; h <= 15; h++) {
    for (let a = 0; a <= 15; a++) {
      const pNorm = cells[h][a].probDC / sumDC;
      cells[h][a].probNormalized = pNorm;
      if (h > a) pH += pNorm;
      else if (h === a) pD += pNorm;
      else pA += pNorm;
    }
  }

  return {
    parameters: {
      deltaOvr,
      dStrength,
      dMatch,
      gd,
      t,
      lambdaH,
      lambdaA,
      truncationLoss
    },
    cells,
    probabilities1X2: {
      H: pH,
      D: pD,
      A: pA
    },
    tau: { tau00, tau10, tau01, tau11 }
  };
}

/**
 * Returns analytical 1X2 probabilities derived from the Phase 5.5 score matrix.
 */
export function calculateMatchProbabilities(
  ovrHome: number,
  ovrAway: number,
  isNeutral: boolean = false,
  _redCardsHome: number = 0,
  _redCardsAway: number = 0
): Probabilities1X2 {
  const matrix = generatePhase55Matrix(ovrHome, ovrAway, isNeutral);
  return matrix.probabilities1X2;
}

/**
 * CANONICAL CENTRAL SCORE GENERATOR — PHASE 5.5
 * Samples directly from the 256-cell (16x16) bivariate distribution.
 * Derives 1X2 outcome from the generated score.
 */
/**
 * Samples a (home, away) score directly from a 16x16 MatchScoreMatrix
 * using a uniform draw u in [0, 1). Shared by both matchEngine and canonicalMatchEngine
 * to guarantee bit-for-bit deterministic parity.
 */
export function sampleScoreFromPhase55Matrix(
  matrix: MatchScoreMatrix,
  u: number
): { home: number; away: number } {
  let cumulative = 0;
  for (let h = 0; h <= 15; h++) {
    for (let a = 0; a <= 15; a++) {
      cumulative += matrix.cells[h][a].probNormalized;
      if (u < cumulative) {
        return { home: h, away: a };
      }
    }
  }
  return { home: 15, away: 15 };
}

export function determineMatchOutcome(
  ovrHome: number,
  ovrAway: number,
  isNeutral: boolean = false,
  _redCardsHome: number = 0,
  _redCardsAway: number = 0,
  rand?: () => number
): MatchSimulationOutcome {
  const matrix = generatePhase55Matrix(ovrHome, ovrAway, isNeutral);
  const rng = rand || Math.random;

  const r = rng();
  const sampled = sampleScoreFromPhase55Matrix(matrix, r);
  const selectedHomeScore = sampled.home;
  const selectedAwayScore = sampled.away;

  let outcome: 'HOME' | 'DRAW' | 'AWAY';
  if (selectedHomeScore > selectedAwayScore) {
    outcome = 'HOME';
  } else if (selectedHomeScore === selectedAwayScore) {
    outcome = 'DRAW';
  } else {
    outcome = 'AWAY';
  }

  return {
    outcome,
    homeScore: selectedHomeScore,
    awayScore: selectedAwayScore,
    probabilities: matrix.probabilities1X2,
    lambdaH: matrix.parameters.lambdaH,
    lambdaA: matrix.parameters.lambdaA,
    truncationLoss: matrix.parameters.truncationLoss
  };
}

// ----------------------------------------------------
// CHRONOLOGICAL GOAL SCHEDULER
// ----------------------------------------------------

export function scheduleGoalMinutes(
  targetHomeScore: number,
  targetAwayScore: number,
  rand: () => number
): { homeGoalMinutes: number[]; awayGoalMinutes: number[] } {
  const homeGoalMinutes: number[] = [];
  const awayGoalMinutes: number[] = [];
  const occupied = new Set<number>();

  for (let i = 0; i < targetHomeScore; i++) {
    let min = 1 + Math.floor(rand() * 90);
    let attempts = 0;
    while (occupied.has(min) && attempts < 100) {
      min = 1 + Math.floor(rand() * 90);
      attempts++;
    }
    occupied.add(min);
    homeGoalMinutes.push(min);
  }

  for (let i = 0; i < targetAwayScore; i++) {
    let min = 1 + Math.floor(rand() * 90);
    let attempts = 0;
    while (occupied.has(min) && attempts < 100) {
      min = 1 + Math.floor(rand() * 90);
      attempts++;
    }
    occupied.add(min);
    awayGoalMinutes.push(min);
  }

  // Sort goal minutes chronologically
  homeGoalMinutes.sort((a, b) => a - b);
  awayGoalMinutes.sort((a, b) => a - b);

  return { homeGoalMinutes, awayGoalMinutes };
}

// ----------------------------------------------------
// MATCH INITIAL STATE CONSTRUCTOR
// ----------------------------------------------------

export function createInitialMatchState(
  match: ScheduledMatch,
  homeRoster: Player[],
  awayRoster: Player[],
  userClubId: string,
  customRng?: () => number
): MatchState {
  const statsMap = getStoredPlayerStats();
  const rawCompType = match.competitionType;
  const compType: 'LIGA' | 'COPA_NACIONAL' | 'INTERNACIONAL' =
    (rawCompType === 'COPA_NACIONAL' || rawCompType === 'INTERNACIONAL') ? rawCompType : 'LIGA';

  const homeStarters = resolveStartingXI(homeRoster, { compType, statsMap });
  const awayStarters = resolveStartingXI(awayRoster, { compType, statsMap });

  const homeStarterIds = new Set(homeStarters.map(p => p.id));
  const awayStarterIds = new Set(awayStarters.map(p => p.id));

  const homeSubstitutes = homeRoster
    .filter(p => !homeStarterIds.has(p.id) && !isPlayerSuspendedForCompetition(p.id, compType, statsMap) && !statsMap[p.id]?.isInjured)
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 7);

  const awaySubstitutes = awayRoster
    .filter(p => !awayStarterIds.has(p.id) && !isPlayerSuspendedForCompetition(p.id, compType, statsMap) && !statsMap[p.id]?.isInjured)
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 7);

  // Obtain Exact XI Ratings
  const ovrHome = calculateStartingXIOvr(homeStarters);
  const ovrAway = calculateStartingXIOvr(awayStarters);

  // Setup Reproducible RNG
  let gameSeedStr = 'seed';
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      gameSeedStr = getActiveGameSeed() || 'seed';
    }
  } catch (e) {
    // ignore
  }
  const startersHomeStr = homeStarters.map(p => p.id).join('_');
  const startersAwayStr = awayStarters.map(p => p.id).join('_');
  const isNeutralStr = match.isNeutral ? 'neutral' : 'not_neutral';

  const rngSeedMaterial = `${match.id}_${startersHomeStr}_${startersAwayStr}_${ovrHome}_${ovrAway}_${isNeutralStr}_${gameSeedStr}`;
  const seedNum = hashString(rngSeedMaterial);
  const prng = createPRNG(seedNum);
  const rand = customRng || prng;

  const mapToState = (p: Player): LiveMatchPlayerState => ({
    player: p,
    stamina: 100,
    ratingMatch: 6.0 + (rand() * 0.8),
    goals: 0,
    assists: 0,
    yellowCard: false,
    redCard: false,
    injured: false,
    isSubbedOut: false,
    isSubbedIn: false
  });

  const outcomeResult = determineMatchOutcome(ovrHome, ovrAway, !!match.isNeutral, 0, 0, rand);
  const { homeGoalMinutes, awayGoalMinutes } = scheduleGoalMinutes(
    outcomeResult.homeScore,
    outcomeResult.awayScore,
    rand
  );

  const isUserHome = match.homeTeam.id === userClubId;

  return {
    match,
    minute: 0,
    status: 'PRE_MATCH',
    speed: 1,
    homeScore: 0,
    awayScore: 0,
    homeShots: 0,
    awayShots: 0,
    homeShotsOnTarget: 0,
    awayShotsOnTarget: 0,
    homePossession: 50,
    awayPossession: 50,
    homeFouls: 0,
    awayFouls: 0,
    homeYellowCards: 0,
    awayYellowCards: 0,
    homeRedCards: 0,
    awayRedCards: 0,

    homeMentality: isUserHome ? 'balanced' : 'balanced',
    awayMentality: isUserHome ? 'balanced' : 'balanced',
    homeFormation: '4-4-2',
    awayFormation: '4-4-2',

    homeLineup: homeStarters.map(mapToState),
    awayLineup: awayStarters.map(mapToState),
    homeBench: homeSubstitutes.map(mapToState),
    awayBench: awaySubstitutes.map(mapToState),

    homeSubsUsed: 0,
    awaySubsUsed: 0,
    homeEfficiency: 1.0,
    awayEfficiency: 1.0,

    rngSeed: seedNum,
    targetHomeScore: outcomeResult.homeScore,
    targetAwayScore: outcomeResult.awayScore,
    homeGoalMinutes,
    awayGoalMinutes,

    events: [
      {
        id: 'start_0',
        minute: 0,
        type: 'whistle',
        team: 'home',
        title: '¡Silbatazo Inicial!',
        description: `Arranca el partido en el ${match.stadium} entre ${match.homeTeam.name} y ${match.awayTeam.name}.`
      }
    ]
  };
}

// ----------------------------------------------------
// MINUTO A MINUTO SIMULATION STEP (Deterministic & Event-compatible)
// ----------------------------------------------------

export function simulateMatchMinute(state: MatchState, customRng?: () => number): MatchState {
  if (state.status === 'FINISHED' || state.minute >= 90) {
    if (state.minute >= 90 && state.status !== 'FINISHED') {
      const allPlayers = [
        ...state.homeLineup,
        ...state.awayLineup
      ];
      const best = [...allPlayers].sort((a, b) => (b.goals * 3 + b.assists * 2 + b.ratingMatch) - (a.goals * 3 + a.assists * 2 + a.ratingMatch))[0];

      return {
        ...state,
        status: 'FINISHED',
        mvpPlayer: best?.player,
        events: [
          ...state.events,
          {
            id: `end_${state.minute}_${state.events.length}`,
            minute: 90,
            type: 'whistle',
            team: 'home',
            title: '¡Final del Partido!',
            description: `Termina el encuentro. Marcador final: ${state.match.homeTeam.name} ${state.homeScore} - ${state.awayScore} ${state.match.awayTeam.name}.`
          }
        ]
      };
    }
    return state;
  }

  const nextMinute = state.minute + 1;
  const events: MatchEvent[] = [...state.events];

  // Stateful random roll from state seed
  let s = state.rngSeed ?? 12345;
  const localRng = () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const rand = customRng || localRng;

  const mentalityMult = (m: Mentality) => {
    switch (m) {
      case 'defensive': return { attack: 0.6, defense: 1.4, fouls: 1.2 };
      case 'balanced': return { attack: 1.0, defense: 1.0, fouls: 1.0 };
      case 'attacking': return { attack: 1.35, defense: 0.8, fouls: 1.1 };
      case 'ultra_attacking': return { attack: 1.7, defense: 0.6, fouls: 1.3 };
    }
  };

  const hMult = mentalityMult(state.homeMentality);
  const aMult = mentalityMult(state.awayMentality);

  const homeRedCardPenalty = Math.max(0.1, 1 - (state.homeRedCards * 0.22));
  const awayRedCardPenalty = Math.max(0.1, 1 - (state.awayRedCards * 0.22));

  const homeXIOvr = calculateStartingXIOvr(state.homeLineup.map(p => p.player));
  const awayXIOvr = calculateStartingXIOvr(state.awayLineup.map(p => p.player));

  const homeLocalAdvantage = 2.8;
  const effectiveXiDiff = (homeXIOvr + homeLocalAdvantage) - awayXIOvr;

  const homePossessionPower = (homeXIOvr + homeLocalAdvantage) * hMult.attack * homeRedCardPenalty;
  const awayPossessionPower = awayXIOvr * aMult.attack * awayRedCardPenalty;

  const hasLiveRedCards = state.homeRedCards > 0 || state.awayRedCards > 0;
  const ovrPosWeight = hasLiveRedCards ? 0.65 : 0.78;

  const posDiff = (homePossessionPower - awayPossessionPower) * ovrPosWeight;
  const rawPos = 50 + posDiff + (Math.sin(nextMinute * 0.3) * 2.5);
  const homePossession = Math.min(84, Math.max(16, Math.round(rawPos)));
  const awayPossession = 100 - homePossession;

  let homeScore = state.homeScore;
  let awayScore = state.awayScore;
  let homeShots = state.homeShots;
  let awayShots = state.awayShots;
  let homeShotsOnTarget = state.homeShotsOnTarget;
  let awayShotsOnTarget = state.awayShotsOnTarget;
  let homeFouls = state.homeFouls;
  let awayFouls = state.awayFouls;
  let homeYellowCards = state.homeYellowCards;
  let awayYellowCards = state.awayYellowCards;
  let homeRedCards = state.homeRedCards;
  let awayRedCards = state.awayRedCards;

  const homeLineup = [...state.homeLineup];
  const awayLineup = [...state.awayLineup];

  const eventRoll = rand() * 100;

  const homeLocalAttackBonus = 1.10;
  const homeVulnerability = 1 + (state.homeRedCards * 0.22);
  const awayVulnerability = 1 + (state.awayRedCards * 0.22);

  const diffBoost = Math.atan(effectiveXiDiff / 18) * 0.13;

  const homeShotProb = 10.5 * (homePossession / 50) * hMult.attack * homeRedCardPenalty * homeLocalAttackBonus;
  const awayShotProb = 9.5 * (awayPossession / 50) * aMult.attack * awayRedCardPenalty;

  const pickActivePlayer = (lineup: LiveMatchPlayerState[], posTypes?: string[]) => {
    const active = lineup.filter(p => !p.isSubbedOut && !p.redCard);
    if (!active.length) return undefined;
    if (posTypes) {
      const posFiltered = active.filter(p => posTypes.includes(p.player.position));
      if (posFiltered.length) return posFiltered[Math.floor(rand() * posFiltered.length)];
    }
    return active[Math.floor(rand() * active.length)];
  };

  const isScheduledHomeGoal = state.homeGoalMinutes?.includes(nextMinute);
  const isScheduledAwayGoal = state.awayGoalMinutes?.includes(nextMinute);

  if (isScheduledHomeGoal) {
    homeShots++;
    homeShotsOnTarget++;
    homeScore++;
    const scorerState = pickActivePlayer(homeLineup, ['DEL', 'MED']) || homeLineup[0];
    const assistState = pickActivePlayer(homeLineup, ['MED', 'DEF', 'DEL']);

    if (scorerState) {
      scorerState.goals++;
      scorerState.ratingMatch = Math.min(10, scorerState.ratingMatch + 1.2);
    }
    if (assistState && assistState !== scorerState) {
      assistState.assists++;
      assistState.ratingMatch = Math.min(10, assistState.ratingMatch + 0.6);
    }

    const isUnderdogHeroic = effectiveXiDiff < -5;
    const goalDescriptions = [
      isUnderdogHeroic ? `¡¡HISTÓRICO!! ${scorerState?.player.name} marca un gol heroico contra todo pronóstico para ${state.match.homeTeam.name}!` : `¡${scorerState?.player.name} define con maestría para ${state.match.homeTeam.name}! ${assistState ? `Pase magistral de ${assistState.player.name}.` : ''}`,
      `¡GOLAAAAAZO! ${scorerState?.player.name} saca un latigazo imparable que infla las redes.`,
      `¡Cabezazo certero de ${scorerState?.player.name} tras un centro preciso de ${assistState?.player.name || 'la banda'}!`,
      `¡En un descuido de la defensa, ${scorerState?.player.name} no perdona y marca para los locales!`
    ];

    events.push({
      id: `goal_${nextMinute}_${events.length}`,
      minute: nextMinute,
      type: 'goal',
      team: 'home',
      title: isUnderdogHeroic ? '⚡ ¡¡¡CAMPANADA HISTÓRICA DEL LOCAL!!!' : '⚽ ¡¡¡GOOOOOOL DE LOCAL!!!',
      description: goalDescriptions[Math.floor(rand() * goalDescriptions.length)],
      scorer: scorerState?.player,
      assist: assistState?.player
    });
  } else if (isScheduledAwayGoal) {
    awayShots++;
    awayShotsOnTarget++;
    awayScore++;
    const scorerState = pickActivePlayer(awayLineup, ['DEL', 'MED']) || awayLineup[0];
    const assistState = pickActivePlayer(awayLineup, ['MED', 'DEF', 'DEL']);

    if (scorerState) {
      scorerState.goals++;
      scorerState.ratingMatch = Math.min(10, scorerState.ratingMatch + 1.2);
    }
    if (assistState && assistState !== scorerState) {
      assistState.assists++;
      assistState.ratingMatch = Math.min(10, assistState.ratingMatch + 0.6);
    }

    const isUnderdogHeroic = effectiveXiDiff > 5;
    const goalDescriptions = [
      isUnderdogHeroic ? `¡¡HAZAÑA DE DAVID CONTRA GOLIAT!! ${scorerState?.player.name} marca un gol legendario de visita para ${state.match.awayTeam.name}!` : `¡${scorerState?.player.name} silencia el estadio con una gran definición para ${state.match.awayTeam.name}!`,
      `¡Contragolpe letal! ${scorerState?.player.name} vacuna a la defensa contraria.`,
      `¡Zapatazo desde fuera del área! ${scorerState?.player.name} marca un gol de antología.`,
      `¡El visitante se pone en ventaja! ${scorerState?.player.name} aprovecha un rebote en el área.`
    ];

    events.push({
      id: `goal_${nextMinute}_${events.length}`,
      minute: nextMinute,
      type: 'goal',
      team: 'away',
      title: isUnderdogHeroic ? '⚡ ¡¡¡CAMPANADA VISITANTE!!!' : '⚽ ¡¡¡GOOOOOOL VISITANTE!!!',
      description: goalDescriptions[Math.floor(rand() * goalDescriptions.length)],
      scorer: scorerState?.player,
      assist: assistState?.player
    });
  } else {
    // Non-goal attack simulation to keep match stats realistic
    if (eventRoll < homeShotProb) {
      homeShots++;
      const targetRoll = rand();
      const homeTargetProb = Math.min(0.70, Math.max(0.10, 0.42 + diffBoost));
      const isTarget = targetRoll < homeTargetProb;
      
      if (isTarget) {
        homeShotsOnTarget++;
        events.push({
          id: `shot_${nextMinute}_${events.length}`,
          minute: nextMinute,
          type: 'shot',
          team: 'home',
          title: '🧤 ¡Atajada del Guardameta!',
          description: `¡Qué reflejos! El portero visitante vuela para desviar el disparo de ${pickActivePlayer(homeLineup)?.player.name || state.match.homeTeam.name}.`
        });
      } else {
        const missDescriptions = [
          `Disparo de larga distancia de ${state.match.homeTeam.name} que se va muy por encima del travesaño.`,
          `¡Cerca! ${pickActivePlayer(homeLineup)?.player.name || 'El atacante'} remata de cabeza pero el balón se va desviado.`,
          `Centro peligroso al área que nadie logra conectar. Se salva la visita.`
        ];
        events.push({
          id: `miss_${nextMinute}_${events.length}`,
          minute: nextMinute,
          type: 'text',
          team: 'home',
          title: '⚠️ Aviso del Local',
          description: missDescriptions[Math.floor(rand() * missDescriptions.length)]
        });
      }
    } else if (eventRoll < homeShotProb + awayShotProb) {
      awayShots++;
      const targetRoll = rand();
      const awayTargetProb = Math.min(0.70, Math.max(0.10, 0.42 - diffBoost));
      const isTarget = targetRoll < awayTargetProb;
      
      if (isTarget) {
        awayShotsOnTarget++;
        events.push({
          id: `shot_${nextMinute}_${events.length}`,
          minute: nextMinute,
          type: 'shot',
          team: 'away',
          title: '🧤 Parada del Portero',
          description: `¡Espectacular! El portero local evita el gol visitante con una estirada providencial.`
        });
      } else {
        events.push({
          id: `miss_${nextMinute}_${events.length}`,
          minute: nextMinute,
          type: 'text',
          team: 'away',
          title: '⚠️ Ocasión Visitante',
          description: `Remate de ${state.match.awayTeam.name} que se pierde por la línea de fondo sin mayor peligro.`
        });
      }
    }
  }

  // Foul & Yellow/Red Card Simulation (~12% chance of foul)
  if (rand() < 0.12) {
    const isHomeFoul = rand() < (0.5 * hMult.fouls);
    if (isHomeFoul) {
      homeFouls++;
      if (rand() < 0.18) {
        const cardTarget = pickActivePlayer(homeLineup, ['DEF', 'MED']);
        if (cardTarget) {
          if (cardTarget.yellowCard) {
            cardTarget.redCard = true;
            homeRedCards++;
            cardTarget.ratingMatch = Math.max(3.0, cardTarget.ratingMatch - 2.5);
            events.push({
              id: `red_${nextMinute}_${events.length}`,
              minute: nextMinute,
              type: 'red',
              team: 'home',
              title: '🟥 ¡TARJETA ROJA Y EXPULSIÓN!',
              description: `¡Segunda tarjeta amarilla para ${cardTarget.player.name}! ${state.match.homeTeam.name} se queda con 10 hombres.`,
              cardPlayer: cardTarget.player
            });
          } else {
            cardTarget.yellowCard = true;
            homeYellowCards++;
            events.push({
              id: `yellow_${nextMinute}_${events.length}`,
              minute: nextMinute,
              type: 'yellow',
              team: 'home',
              title: '🟨 Tarjeta Amarilla',
              description: `Amonestación para ${cardTarget.player.name} de ${state.match.homeTeam.name} por entrada a destiempo.`,
              cardPlayer: cardTarget.player
            });
          }
        }
      }
    } else {
      awayFouls++;
      if (rand() < 0.18) {
        const cardTarget = pickActivePlayer(awayLineup, ['DEF', 'MED']);
        if (cardTarget) {
          if (cardTarget.yellowCard) {
            cardTarget.redCard = true;
            awayRedCards++;
            cardTarget.ratingMatch = Math.max(3.0, cardTarget.ratingMatch - 2.5);
            events.push({
              id: `red_${nextMinute}_${events.length}`,
              minute: nextMinute,
              type: 'red',
              team: 'away',
              title: '🟥 ¡TARJETA ROJA Y EXPULSIÓN!',
              description: `¡Expulsado ${cardTarget.player.name} en ${state.match.awayTeam.name} por doble amonestación!`,
              cardPlayer: cardTarget.player
            });
          } else {
            cardTarget.yellowCard = true;
            awayYellowCards++;
            events.push({
              id: `yellow_${nextMinute}_${events.length}`,
              minute: nextMinute,
              type: 'yellow',
              team: 'away',
              title: '🟨 Tarjeta Amarilla',
              description: `Sanción disciplinaria para ${cardTarget.player.name} de ${state.match.awayTeam.name}.`,
              cardPlayer: cardTarget.player
            });
          }
        }
      }
    }
  }

  // Injury Simulation (~1.5% chance per match)
  if (rand() < 0.012) {
    const isHomeInjury = rand() < 0.5;
    const targetLineup = isHomeInjury ? homeLineup : awayLineup;
    const injuredTarget = pickActivePlayer(targetLineup);

    if (injuredTarget && !injuredTarget.injured) {
      injuredTarget.injured = true;
      const injuryName = INJURY_NAMES[Math.floor(rand() * INJURY_NAMES.length)];
      events.push({
        id: `inj_${nextMinute}_${events.length}`,
        minute: nextMinute,
        type: 'injury',
        team: isHomeInjury ? 'home' : 'away',
        title: '🚑 ¡Atención Médica en Terreno!',
        description: `¡${injuredTarget.player.name} cae lesionado! (${injuryName}). Requiere sustitución inmediata.`,
        injuredPlayer: injuredTarget.player
      });
    }
  }

  // Stamina reduction
  homeLineup.forEach(p => {
    if (!p.isSubbedOut) p.stamina = Math.max(30, p.stamina - 0.7);
  });
  awayLineup.forEach(p => {
    if (!p.isSubbedOut) p.stamina = Math.max(30, p.stamina - 0.7);
  });

  return {
    ...state,
    minute: nextMinute,
    homeScore,
    awayScore,
    homeShots,
    awayShots,
    homeShotsOnTarget,
    awayShotsOnTarget,
    homePossession,
    awayPossession,
    homeFouls,
    awayFouls,
    homeYellowCards,
    awayYellowCards,
    homeRedCards,
    awayRedCards,
    homeLineup,
    awayLineup,
    events,
    rngSeed: s
  };
}

// ----------------------------------------------------
// TACTICAL SUBSTITUTION
// ----------------------------------------------------

export function substitutePlayer(
  state: MatchState,
  team: 'home' | 'away',
  playerOutId: string,
  playerInId: string
): MatchState {
  const isHome = team === 'home';
  const lineup = isHome ? state.homeLineup.map(p => ({ ...p })) : state.awayLineup.map(p => ({ ...p }));
  const bench = isHome ? state.homeBench.map(p => ({ ...p })) : state.awayBench.map(p => ({ ...p }));
  const subsUsed = isHome ? state.homeSubsUsed : state.awaySubsUsed;

  if (subsUsed >= 5) return state;

  const outIndex = lineup.findIndex(p => p.player.id === playerOutId);
  const inIndex = bench.findIndex(p => p.player.id === playerInId);

  if (outIndex === -1 || inIndex === -1) return state;

  const outPlayer = lineup[outIndex];
  const inPlayer = bench[inIndex];

  outPlayer.isSubbedOut = true;
  inPlayer.isSubbedIn = true;
  inPlayer.stamina = 100;

  lineup[outIndex] = inPlayer;
  bench[inIndex] = outPlayer;

  const event: MatchEvent = {
    id: `sub_${state.minute}_${Date.now()}`,
    minute: state.minute,
    type: 'sub',
    team,
    title: '🔄 Sustitución Táctica',
    description: `Cambio en ${isHome ? state.match.homeTeam.name : state.match.awayTeam.name}: Sale ${outPlayer.player.name} e ingresa ${inPlayer.player.name}.`,
    subIn: inPlayer.player,
    subOut: outPlayer.player
  };

  return {
    ...state,
    ...(isHome ? {
      homeLineup: lineup,
      homeBench: bench,
      homeSubsUsed: subsUsed + 1
    } : {
      awayLineup: lineup,
      awayBench: bench,
      awaySubsUsed: subsUsed + 1
    }),
    events: [...state.events, event]
  };
}
