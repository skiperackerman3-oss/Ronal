import { ClubProfile, Player, ScheduledMatch, Mentality, Formation, MatchEvent, LiveMatchPlayerState, MatchState } from '../types';
import { getStoredPlayerStats, isPlayerSuspendedForCompetition } from './playerStats';
import { resolveStartingXI, calculateStartingXIOvr } from './players';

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
// CANONICAL 1X2 MATCH PROBABILITIES ENGINE (Audit Verified)
// ----------------------------------------------------

export function calculateMatchProbabilities(
  ovrHome: number,
  ovrAway: number,
  isNeutral: boolean = false,
  redCardsHome: number = 0,
  redCardsAway: number = 0
): Probabilities1X2 {
  const d = ovrHome - ovrAway;

  // 1. OVR COMPONENT
  const P_ovr_D = 0.28 * Math.exp(-Math.pow(d / 15, 2));
  const f_d = 1 / (1 + Math.exp(-d / 8));
  const P_ovr_H = (1 - P_ovr_D) * f_d;
  const P_ovr_A = (1 - P_ovr_D) * (1 - f_d);

  // 2. LOCALITY COMPONENT
  let P_local_H = 0;
  let P_local_D = 0;
  let P_local_A = 0;

  if (isNeutral) {
    P_local_H = 0.37;
    P_local_D = 0.26;
    P_local_A = 0.37;
  } else {
    P_local_H = 1.0;
    P_local_D = 0.0;
    P_local_A = 0.0;
  }

  // 3. DAVID VS GOLIAT COMPONENT
  const s = Math.min(1, Math.max(0, (Math.abs(d) - 4) / 2));
  let P_dg_H = 0;
  let P_dg_D = 0;
  let P_dg_A = 0;

  if (d >= 0) {
    P_dg_H = (1 - s) * 0.37 + s * 0.15;
    P_dg_D = (1 - s) * 0.26 + s * 0.25;
    P_dg_A = (1 - s) * 0.37 + s * 0.60;
  } else {
    P_dg_H = (1 - s) * 0.37 + s * 0.60;
    P_dg_D = (1 - s) * 0.26 + s * 0.25;
    P_dg_A = (1 - s) * 0.37 + s * 0.15;
  }

  // 4. COMBINATION
  const hasExpulsions = redCardsHome > 0 || redCardsAway > 0;
  let P_final_H = 0;
  let P_final_D = 0;
  let P_final_A = 0;

  if (!hasExpulsions) {
    // 80% OVR | 10% Localía | 10% David/Goliat
    P_final_H = 0.80 * P_ovr_H + 0.10 * P_local_H + 0.10 * P_dg_H;
    P_final_D = 0.80 * P_ovr_D + 0.10 * P_local_D + 0.10 * P_dg_D;
    P_final_A = 0.80 * P_ovr_A + 0.10 * P_local_A + 0.10 * P_dg_A;
  } else {
    // 70% OVR | 10% Numerical Superiority | 10% Localía | 10% David/Goliat
    let P_num_H = 0;
    let P_num_D = 0;
    let P_num_A = 0;

    if (redCardsHome === 0 && redCardsAway === 1) {
      P_num_H = 0.90;
      P_num_D = 0.10;
      P_num_A = 0.00;
    } else if (redCardsHome === 1 && redCardsAway === 0) {
      P_num_H = 0.00;
      P_num_D = 0.10;
      P_num_A = 0.90;
    } else {
      P_num_H = 0.37;
      P_num_D = 0.26;
      P_num_A = 0.37;
    }

    P_final_H = 0.70 * P_ovr_H + 0.10 * P_num_H + 0.10 * P_local_H + 0.10 * P_dg_H;
    P_final_D = 0.70 * P_ovr_D + 0.10 * P_num_D + 0.10 * P_local_D + 0.10 * P_dg_D;
    P_final_A = 0.70 * P_ovr_A + 0.10 * P_num_A + 0.10 * P_local_A + 0.10 * P_dg_A;
  }

  // Force exact sum normalization to protect against 1e-12 precision drift
  const sum = P_final_H + P_final_D + P_final_A;
  return {
    H: P_final_H / sum,
    D: P_final_D / sum,
    A: P_final_A / sum
  };
}

// ----------------------------------------------------
// SELECTION OF THE DETERMINISTIC RESULT
// ----------------------------------------------------

export interface MatchSimulationOutcome {
  outcome: 'HOME' | 'DRAW' | 'AWAY';
  homeScore: number;
  awayScore: number;
  probabilities: Probabilities1X2;
}

export function determineMatchOutcome(
  ovrHome: number,
  ovrAway: number,
  isNeutral: boolean = false,
  redCardsHome: number = 0,
  redCardsAway: number = 0,
  rand: () => number
): MatchSimulationOutcome {
  const probs = calculateMatchProbabilities(ovrHome, ovrAway, isNeutral, redCardsHome, redCardsAway);
  
  const r = rand();
  let outcome: 'HOME' | 'DRAW' | 'AWAY';
  if (r < probs.H) {
    outcome = 'HOME';
  } else if (r < probs.H + probs.D) {
    outcome = 'DRAW';
  } else {
    outcome = 'AWAY';
  }

  let homeScore = 0;
  let awayScore = 0;

  if (outcome === 'DRAW') {
    const rDraw = rand();
    if (rDraw < 0.35) {
      homeScore = 0;
      awayScore = 0;
    } else if (rDraw < 0.80) {
      homeScore = 1;
      awayScore = 1;
    } else if (rDraw < 0.95) {
      homeScore = 2;
      awayScore = 2;
    } else {
      homeScore = 3;
      awayScore = 3;
    }
  } else {
    const rDiff = rand();
    let diff = 1;
    if (rDiff < 0.60) {
      diff = 1;
    } else if (rDiff < 0.85) {
      diff = 2;
    } else if (rDiff < 0.95) {
      diff = 3;
    } else {
      diff = 4;
    }

    const rLoser = rand();
    let loserGoals = 0;
    if (rLoser < 0.50) {
      loserGoals = 0;
    } else if (rLoser < 0.85) {
      loserGoals = 1;
    } else if (rLoser < 0.97) {
      loserGoals = 2;
    } else {
      loserGoals = 3;
    }

    if (outcome === 'HOME') {
      homeScore = loserGoals + diff;
      awayScore = loserGoals;
    } else {
      homeScore = loserGoals;
      awayScore = loserGoals + diff;
    }
  }

  return {
    outcome,
    homeScore,
    awayScore,
    probabilities: probs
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
      gameSeedStr = window.localStorage.getItem('cm_game_seed') || 'seed';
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
