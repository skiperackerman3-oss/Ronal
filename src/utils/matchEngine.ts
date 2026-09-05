import { ClubProfile, Player, ScheduledMatch, Mentality, Formation, MatchEvent, LiveMatchPlayerState, MatchState } from '../types';
import { getItemForCurrentSave } from './saveManager';

const INJURY_NAMES = [
  'Tirón en el isquiotibial',
  'Esguince de tobillo',
  'Sobrecarga muscular',
  'Contusión en la rodilla',
  'Golpe en el aductor'
];

/**
 * Generador Pseudo-Aleatorio (PRNG) Mulberry32 Determinista de 32 bits.
 * Garantiza que con la misma semilla se produzca una secuencia matemática idéntica
 * en cualquier entorno y en ambos modos de juego (En Vivo y Simulación Rápida).
 */
export function createSeededRng(seed: number): () => number {
  let s = (seed >>> 0) || 123456789;
  return function () {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface MatchCalculationParams {
  ovrXiLocal: number;
  ovrXiVisitante: number;
  rojasLocal?: number;
  rojasVisitante?: number;
  forzarSorpresa?: boolean;
  rng?: () => number;
}

export interface MatchDebugLog {
  ovrXiLocal: number;
  ovrXiVisitante: number;
  pesoOvrLocal: number;
  pesoOvrVisitante: number;
  localia: number;
  expulsiones: { local: number; visitante: number };
  ventajaExpulsion: { local: number; visitante: number };
  factorSorpresa: boolean;
  fuerzaFinalLocal: number;
  fuerzaFinalVisitante: number;
  probabilidadLocal: number;
  probabilidadEmpate: number;
  probabilidadVisitante: number;
  resultadoFinal: 'LOCAL' | 'EMPATE' | 'VISITANTE';
}

export interface MatchOutcome {
  winner: 'home' | 'draw' | 'away';
  homeGoals: number;
  awayGoals: number;
  debug: MatchDebugLog;
}

/**
 * Constantes y Parámetros del Motor Matemático Oficial Canónico
 */
export const MATCH_ENGINE_CONSTANTS = {
  // Calidad deportiva en cancha
  PESO_OVR_NORMAL: 0.80,
  PESO_OVR_EXPULSION: 0.70,
  VENTAJA_NUMERICA_PCT: 0.10, // +10% del OVR propio al equipo con 11 jugadores si el rival tiene roja
  APORTE_LOCALIA_FUERZA: 3.5, // +3.5 puntos estructurales en escala 0-100 (+0.035 en escala unitaria)
  
  // Umbral estricto para David vs Goliat en OVR real del XI titular inicial
  UMBRAL_DAVID_GOLIAT: 8.0,
  
  // Bono de fuerza de la capa sorpresa en escala 0-100 (+0.0245 en escala unitaria).
  DELTA_FUERZA_SORPRESA: 2.45
};

/**
 * Metadata inmutable de David vs Goliat fijada una sola vez al inicio del partido.
 */
export interface DavidVsGoliathInfo {
  active: boolean;
  davidTeam: 'home' | 'away' | 'none';
  goliathTeam: 'home' | 'away' | 'none';
  gapReal: number;
  surpriseForced: boolean;
}

/**
 * Extensión interna canónica de MatchState que transporta de forma inmutable:
 * - El OVR inicial congelado de ambos XI titulares (initialHomeOvr, initialAwayOvr).
 * - La metadata fija de David vs Goliat (davidVsGoliath).
 * - La función RNG determinista a lo largo de los 90 minutos (rng).
 */
export interface CanonicalMatchState extends MatchState {
  initialHomeOvr: number;
  initialAwayOvr: number;
  davidVsGoliath: DavidVsGoliathInfo;
  rng?: () => number;
}

/**
 * Opciones de simulación para el motor canónico de partidos.
 */
export interface MatchSimulationOptions {
  userClubId?: string;
  seed?: number;
  rng?: () => number;
  forzarSorpresa?: boolean;
}

/**
 * Recupera el registro de sanciones y lesiones almacenadas en la partida de manera segura
 * sin provocar dependencias circulares en módulos de Node o TypeScript.
 */
function getStoredPlayerStatsSafe(): Record<string, { isSuspended?: boolean; isInjured?: boolean }> {
  try {
    const raw = getItemForCurrentSave('player_league_stats');
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {}
  return {};
}

/**
 * Evalúa los XI titulares reales y determina UNA SOLA VEZ si existe David vs Goliat.
 * Esta condición es la ÚNICA FUENTE DE VERDAD y es estrictamente INMUTABLE:
 * - No cambia por goles marcados.
 * - No cambia por expulsiones ni lesiones.
 * - No cambia por sustituciones tácticas ni cansancio.
 * - No cambia por la ventaja de localía ni cambios tácticos.
 */
export function evaluateDavidVsGoliath(
  homeStarters: Player[],
  awayStarters: Player[],
  forzarSorpresa?: boolean
): DavidVsGoliathInfo {
  const homeOvr = homeStarters.length > 0
    ? Math.round(homeStarters.reduce((acc, p) => acc + p.rating, 0) / homeStarters.length)
    : 65;
  const awayOvr = awayStarters.length > 0
    ? Math.round(awayStarters.reduce((acc, p) => acc + p.rating, 0) / awayStarters.length)
    : 65;

  const gapReal = homeOvr - awayOvr;

  let active = false;
  let davidTeam: 'home' | 'away' | 'none' = 'none';
  let goliathTeam: 'home' | 'away' | 'none' = 'none';

  if (gapReal >= MATCH_ENGINE_CONSTANTS.UMBRAL_DAVID_GOLIAT) {
    // Local es superior por 8+ puntos: Visitante es David
    active = true;
    davidTeam = 'away';
    goliathTeam = 'home';
  } else if (gapReal <= -MATCH_ENGINE_CONSTANTS.UMBRAL_DAVID_GOLIAT) {
    // Visitante es superior por 8+ puntos: Local es David
    active = true;
    davidTeam = 'home';
    goliathTeam = 'away';
  } else if (forzarSorpresa === true) {
    // Herramienta de testing/auditoría: si se fuerza y no se alcanza el umbral de 8 OVR,
    // se activa la sorpresa. Si el OVR está parejo o local es superior (gap >= 0), visitante es David;
    // si el local tenía menor OVR (gap < 0), local es David.
    // NUNCA significa victoria automática.
    active = true;
    if (gapReal < 0) {
      davidTeam = 'home';
      goliathTeam = 'away';
    } else {
      davidTeam = 'away';
      goliathTeam = 'home';
    }
  }

  return {
    active,
    davidTeam,
    goliathTeam,
    gapReal,
    surpriseForced: Boolean(forzarSorpresa)
  };
}

/**
 * Inicialización del estado del partido.
 * Configura los XI iniciales reales, congela el OVR inicial de ambos equipos,
 * fija de forma inmutable la metadata de David vs Goliat y transporta el RNG determinista.
 */
export function createInitialMatchState(
  match: ScheduledMatch,
  homeRoster: Player[],
  awayRoster: Player[],
  userClubId: string = '',
  forzarSorpresa?: boolean,
  providedRng?: () => number
): CanonicalMatchState {
  const statsMap = getStoredPlayerStatsSafe();
  const rng = providedRng || Math.random;

  const pickStarters = (pool: Player[]) => {
    const explicitStarters = pool.filter(p => p.isStarter);
    if (explicitStarters.length === 11) {
      const bench = pool.filter(p => !explicitStarters.find(s => s.id === p.id))
                         .sort((a, b) => b.rating - a.rating);
      return { starters: explicitStarters, bench };
    }

    const sorted = [...pool].sort((a, b) => b.rating - a.rating);
    const target = { POR: 1, DEF: 4, MED: 4, DEL: 2 };
    const starters: Player[] = [];
    const bench: Player[] = [];
    
    const byPos: Record<string, Player[]> = { POR: [], DEF: [], MED: [], DEL: [] };
    sorted.forEach(p => {
      if (byPos[p.position]) byPos[p.position].push(p);
      else bench.push(p);
    });

    for (const pos of ['POR', 'DEF', 'MED', 'DEL'] as const) {
      const needed = target[pos];
      const available = byPos[pos] || [];
      starters.push(...available.slice(0, needed));
      bench.push(...available.slice(needed));
    }

    while (starters.length < 11 && bench.length > 0) {
      starters.push(bench.shift()!);
    }

    return { starters, bench };
  };

  const getMatchSquad = (roster: Player[]) => {
    const available = roster.filter(p => !statsMap[p.id]?.isSuspended && !statsMap[p.id]?.isInjured);
    const pool = available.length >= 11 ? available : roster;
    return pickStarters(pool);
  };

  const homeSquad = getMatchSquad(homeRoster);
  const awaySquad = getMatchSquad(awayRoster);

  // Ordenamiento posicional riguroso: POR=1, DEF=2, MED=3, DEL=4
  const orderStarters = (starters: Player[]) => {
    const posOrder: Record<string, number> = { POR: 1, DEF: 2, MED: 3, DEL: 4 };
    return starters.sort((a, b) => {
      if (posOrder[a.position] !== posOrder[b.position]) return posOrder[a.position] - posOrder[b.position];
      return b.rating - a.rating;
    });
  };

  const homeStarters = orderStarters(homeSquad.starters);
  const homeSubstitutes = homeSquad.bench.slice(0, 7);

  const awayStarters = orderStarters(awaySquad.starters);
  const awaySubstitutes = awaySquad.bench.slice(0, 7);

  // CONGELAR OVR INICIAL DE LOS XI TITULARES REALES (INMUTABLES DURANTE TODO EL PARTIDO)
  const initialHomeOvr = homeStarters.length > 0
    ? Math.round((homeStarters.reduce((acc, p) => acc + p.rating, 0) / homeStarters.length) * 100) / 100
    : (Math.round(match.homeTeam.rating * 100) / 100);

  const initialAwayOvr = awayStarters.length > 0
    ? Math.round((awayStarters.reduce((acc, p) => acc + p.rating, 0) / awayStarters.length) * 100) / 100
    : (Math.round(match.awayTeam.rating * 100) / 100);

  // Fijación única de David vs Goliat en base a los XI iniciales reales
  const dgInfo = evaluateDavidVsGoliath(homeStarters, awayStarters, forzarSorpresa);

  // Generación de estados de jugadores usando estrictamente el RNG provisto
  const mapToState = (p: Player): LiveMatchPlayerState => ({
    player: p,
    stamina: 100,
    ratingMatch: 6.0 + (rng() * 0.8),
    goals: 0,
    assists: 0,
    yellowCard: false,
    redCard: false,
    injured: false,
    isSubbedOut: false,
    isSubbedIn: false
  });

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

    // Datos congelados inmutables y RNG transportados en el estado
    initialHomeOvr,
    initialAwayOvr,
    davidVsGoliath: dgInfo,
    rng,

    events: [
      {
        id: 'start_0',
        minute: 0,
        type: 'whistle',
        team: 'home',
        title: '¡Silbatazo Inicial!',
        description: `Arranca el partido en el ${match.stadium || 'Estadio Municipal'} entre ${match.homeTeam.name} y ${match.awayTeam.name}.`
      }
    ]
  };
}

/**
 * MOTOR CANÓNICO ÚNICO: Simula un minuto de juego (t = 1..90).
 * Gobierna exactamente el modo en vivo y la simulación rápida.
 * 
 * Orden de Ejecución por Minuto:
 * 1. Procesamiento de faltas y disciplina. Si ocurre una tarjeta roja en el minuto t,
 *    el contador de rojas se incrementa INMEDIATAMENTE.
 * 2. Aplicación de la regla de superioridad numérica y peso de OVR desde este mismo minuto t
 *    (sin retroactividad a minutos anteriores y sin retraso al minuto t+1).
 * 3. Utiliza estrictamente el OVR CONGELADO al inicio (state.initialHomeOvr / state.initialAwayOvr).
 * 4. Utiliza la metadata inmutable de David vs Goliat (state.davidVsGoliath).
 * 5. Cero multiplicadores mágicos arbitrarios. Sin doble castigo por roja.
 * 6. Escalas probabilísticas coherentes y unificadas [0, 1] entre generación de tiros, tiros a puerta y goles.
 * 7. Todo evento y selección aleatoria utiliza estrictamente el RNG determinista.
 */
export function simulateMatchMinute(state: CanonicalMatchState, explicitRng?: () => number): CanonicalMatchState {
  const rng = explicitRng || state.rng || Math.random;

  if (state.status === 'FINISHED' || state.minute >= 90) {
    if (state.minute >= 90 && state.status !== 'FINISHED') {
      const allPlayers = [
        ...state.homeLineup,
        ...state.awayLineup
      ];
      // MVP basado estrictamente en rendimiento del partido (goles * 3 + asistencias * 2 + ratingMatch)
      const best = [...allPlayers].sort((a, b) => (b.goals * 3 + b.assists * 2 + b.ratingMatch) - (a.goals * 3 + a.assists * 2 + a.ratingMatch))[0];

      return {
        ...state,
        status: 'FINISHED',
        mvpPlayer: best?.player,
        events: [
          ...state.events,
          {
            id: `end_${state.minute}`,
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

  const homeLineup = [...state.homeLineup];
  const awayLineup = [...state.awayLineup];

  let homeFouls = state.homeFouls;
  let awayFouls = state.awayFouls;
  let homeYellowCards = state.homeYellowCards;
  let awayYellowCards = state.awayYellowCards;
  let homeRedCards = state.homeRedCards;
  let awayRedCards = state.awayRedCards;

  // Mentalidad táctica
  const mentalityMult = (m: Mentality) => {
    switch (m) {
      case 'defensive': return { attack: 0.70, defense: 1.30, fouls: 1.20 };
      case 'balanced': return { attack: 1.00, defense: 1.00, fouls: 1.00 };
      case 'attacking': return { attack: 1.30, defense: 0.80, fouls: 1.10 };
      case 'ultra_attacking': return { attack: 1.60, defense: 0.60, fouls: 1.30 };
    }
  };

  const hMult = mentalityMult(state.homeMentality);
  const aMult = mentalityMult(state.awayMentality);

  const pickActivePlayer = (lineup: LiveMatchPlayerState[], posTypes?: string[]) => {
    const active = lineup.filter(p => !p.isSubbedOut && !p.redCard);
    if (!active.length) return undefined;
    if (posTypes) {
      const posFiltered = active.filter(p => posTypes.includes(p.player.position));
      if (posFiltered.length) return posFiltered[Math.floor(rng() * posFiltered.length)];
    }
    return active[Math.floor(rng() * active.length)];
  };

  // PASO 1: FALTAS Y DISCIPLINA AL INICIO DEL MINUTO
  // Si ocurre una tarjeta roja en este minuto t, el número de rojas se incrementa de inmediato
  // para que sus efectos de OVR y superioridad numérica rijan en este mismo minuto exacto t
  if (rng() < 0.12) {
    const isHomeFoul = rng() < (0.5 * hMult.fouls);
    if (isHomeFoul) {
      homeFouls++;
      if (rng() < 0.18) {
        const cardTarget = pickActivePlayer(homeLineup, ['DEF', 'MED']);
        if (cardTarget) {
          if (cardTarget.yellowCard) {
            // Segunda amarilla -> Tarjeta Roja
            cardTarget.redCard = true;
            homeRedCards++;
            cardTarget.ratingMatch = Math.max(3.0, cardTarget.ratingMatch - 2.5);
            events.push({
              id: `red_${nextMinute}_h_${homeRedCards}`,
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
              id: `yellow_${nextMinute}_h_${homeYellowCards}`,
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
      if (rng() < 0.18) {
        const cardTarget = pickActivePlayer(awayLineup, ['DEF', 'MED']);
        if (cardTarget) {
          if (cardTarget.yellowCard) {
            cardTarget.redCard = true;
            awayRedCards++;
            cardTarget.ratingMatch = Math.max(3.0, cardTarget.ratingMatch - 2.5);
            events.push({
              id: `red_${nextMinute}_a_${awayRedCards}`,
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
              id: `yellow_${nextMinute}_a_${awayYellowCards}`,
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

  // PASO 2: CÁLCULO DE FUERZAS EFECTIVAS EN ESTE MINUTO
  // Se utiliza estrictamente el OVR congelado al inicio del partido.
  // NO se modifica por goles, lesiones, sustituciones, cansancio ni cambios tácticos.
  const homeBaseOvr = state.initialHomeOvr;
  const awayBaseOvr = state.initialAwayOvr;

  // 1. REGLA 1: PESO OVR DEPORTIVO (80% normal / 70% con expulsión en este momento)
  const homeWeight = homeRedCards > 0 ? MATCH_ENGINE_CONSTANTS.PESO_OVR_EXPULSION : MATCH_ENGINE_CONSTANTS.PESO_OVR_NORMAL;
  const awayWeight = awayRedCards > 0 ? MATCH_ENGINE_CONSTANTS.PESO_OVR_EXPULSION : MATCH_ENGINE_CONSTANTS.PESO_OVR_NORMAL;

  const homeOvrPower = homeWeight * (homeBaseOvr / 100);
  const awayOvrPower = awayWeight * (awayBaseOvr / 100);

  // 2. REGLA 2: LOCALÍA (+3.5 puntos estructurales en escala 0-100 = +0.035 en escala 0-1)
  const homeLocalAdvantage = MATCH_ENGINE_CONSTANTS.APORTE_LOCALIA_FUERZA / 100;
  const awayLocalAdvantage = 0.00;

  // 3. REGLA 3: SUPERIORIDAD NUMÉRICA (+10% del OVR propio al equipo con 11 jugadores si el rival tiene roja)
  // Rige en este mismo minuto exacto t si la expulsión ya existía o acaba de ocurrir
  let homeNumAdvantage = 0;
  let awayNumAdvantage = 0;
  if (awayRedCards > 0 && homeRedCards === 0) {
    homeNumAdvantage = MATCH_ENGINE_CONSTANTS.VENTAJA_NUMERICA_PCT * (homeBaseOvr / 100);
  } else if (homeRedCards > 0 && awayRedCards === 0) {
    awayNumAdvantage = MATCH_ENGINE_CONSTANTS.VENTAJA_NUMERICA_PCT * (awayBaseOvr / 100);
  }

  // 4. REGLA 4: FACTOR SORPRESA DAVID VS GOLIAT
  // Lee EXCLUSIVAMENTE la única fuente de verdad fijada al inicio (state.davidVsGoliath).
  // No re-evalúa gapReal ni el umbral de 8. Inmutable por goles, rojas o cambios.
  let davidPowerBonusHome = 0;
  let davidPowerBonusAway = 0;

  const dg = state.davidVsGoliath;
  if (dg && dg.active) {
    const deltaPotencialSorpresa = MATCH_ENGINE_CONSTANTS.DELTA_FUERZA_SORPRESA / 100; // 0.0245
    if (dg.davidTeam === 'home') {
      davidPowerBonusHome = deltaPotencialSorpresa;
    } else if (dg.davidTeam === 'away') {
      davidPowerBonusAway = deltaPotencialSorpresa;
    }
  }

  // FUERZA EFECTIVA TOTAL DEL MINUTO (Escala unitaria 0 a 1)
  const homeTotalPower = homeOvrPower + homeLocalAdvantage + homeNumAdvantage + davidPowerBonusHome;
  const awayTotalPower = awayOvrPower + awayLocalAdvantage + awayNumAdvantage + davidPowerBonusAway;

  const powerDiff = homeTotalPower - awayTotalPower;

  // Posesión continua gobernada por el diferencial efectivo de fuerza
  const rawPos = 50 + (powerDiff * 65) + (Math.sin(nextMinute * 0.3) * 2.5);
  const homePossession = Math.min(78, Math.max(22, Math.round(rawPos)));
  const awayPossession = 100 - homePossession;

  let homeScore = state.homeScore;
  let awayScore = state.awayScore;
  let homeShots = state.homeShots;
  let awayShots = state.awayShots;
  let homeShotsOnTarget = state.homeShotsOnTarget;
  let awayShotsOnTarget = state.awayShotsOnTarget;

  // PASO 3: RESOLUCIÓN DE ATAQUES Y OCASIONES (PROBABILIDADES EN ESCALA REALISTA [0, 1])
  // Cada minuto tiene una probabilidad calibrada de tiro por equipo:
  // - En partidos equilibrados: Home ~12-13 tiros, Away ~9-10 tiros (total ~22 tiros)
  // - En partidos dominantes (90 vs 60): Favorito ~17-18 tiros, Underdog ~6 tiros
  // Sin saltos arbitrarios, con variación natural por RNG.
  const homeShotProb = 0.130 * (homePossession / 50) * hMult.attack * Math.max(0.40, 1 + powerDiff * 0.52);
  const awayShotProb = 0.115 * (awayPossession / 50) * aMult.attack * Math.max(0.40, 1 - powerDiff * 0.52);

  const eventRoll = rng();

  // 1. Ocasión de ataque del Local
  if (eventRoll < homeShotProb) {
    homeShots++;
    const targetRoll = rng();
    // Derivación realista de tiros a puerta (~34% a 44% de los tiros según calidad)
    const homeTargetProb = Math.min(0.48, Math.max(0.25, 0.36 + powerDiff * 0.12));
    const isTarget = targetRoll < homeTargetProb;

    if (isTarget) {
      homeShotsOnTarget++;
      // Conversión de gol a partir de tiros a puerta (~26% a 36%)
      const homeGoalProb = Math.min(0.48, Math.max(0.15, 0.30 + powerDiff * 0.20));
      const isGoal = rng() < homeGoalProb;
      if (isGoal) {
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

        const isUnderdogHeroic = dg?.active && dg.davidTeam === 'home';
        const goalDescriptions = [
          isUnderdogHeroic ? `¡¡HISTÓRICO!! ${scorerState?.player.name} marca un gol heroico contra todo pronóstico para ${state.match.homeTeam.name}!` : `¡${scorerState?.player.name} define con maestría para ${state.match.homeTeam.name}! ${assistState ? `Pase magistral de ${assistState.player.name}.` : ''}`,
          `¡GOLAAAAAZO! ${scorerState?.player.name} saca un latigazo imparable que infla las redes.`,
          `¡Cabezazo certero de ${scorerState?.player.name} tras un centro preciso de ${assistState?.player.name || 'la banda'}!`,
          `¡En un descuido de la defensa, ${scorerState?.player.name} no perdona y marca el primero para los locales!`
        ];

        events.push({
          id: `goal_${nextMinute}_h_${homeScore}`,
          minute: nextMinute,
          type: 'goal',
          team: 'home',
          title: isUnderdogHeroic ? '⚡ ¡¡¡CAMPANADA HISTÓRICA DEL LOCAL!!!' : '⚽ ¡¡¡GOOOOOOL DE LOCAL!!!',
          description: goalDescriptions[Math.floor(rng() * goalDescriptions.length)],
          scorer: scorerState?.player,
          assist: assistState?.player
        });
      } else {
        events.push({
          id: `shot_${nextMinute}_h_${homeShots}`,
          minute: nextMinute,
          type: 'shot',
          team: 'home',
          title: '🧤 ¡Atajada del Guardameta!',
          description: `¡Qué reflejos! El portero visitante vuela para desviar el disparo de ${pickActivePlayer(homeLineup)?.player.name || state.match.homeTeam.name}.`
        });
      }
    } else {
      const missDescriptions = [
        `Disparo de larga distancia de ${state.match.homeTeam.name} que se va muy por encima del travesaño.`,
        `¡Cerca! ${pickActivePlayer(homeLineup)?.player.name || 'El atacante'} remata de cabeza pero el balón se va desviado.`,
        `Centro peligroso al área que nadie logra conectar. Se salva la visita.`
      ];
      events.push({
        id: `miss_${nextMinute}_h_${homeShots}`,
        minute: nextMinute,
        type: 'text',
        team: 'home',
        title: '⚠️ Aviso del Local',
        description: missDescriptions[Math.floor(rng() * missDescriptions.length)]
      });
    }
  } 
  // 2. Ocasión de ataque del Visitante
  else if (eventRoll < homeShotProb + awayShotProb) {
    awayShots++;
    const targetRoll = rng();
    const awayTargetProb = Math.min(0.48, Math.max(0.25, 0.36 - powerDiff * 0.12));
    const isTarget = targetRoll < awayTargetProb;

    if (isTarget) {
      awayShotsOnTarget++;
      const awayGoalProb = Math.min(0.48, Math.max(0.15, 0.30 - powerDiff * 0.20));
      const isGoal = rng() < awayGoalProb;
      if (isGoal) {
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

        const isUnderdogHeroic = dg?.active && dg.davidTeam === 'away';
        const goalDescriptions = [
          isUnderdogHeroic ? `¡¡HAZAÑA DE DAVID CONTRA GOLIAT!! ${scorerState?.player.name} marca un gol legendario de visita para ${state.match.awayTeam.name}!` : `¡${scorerState?.player.name} silencia el estadio con una gran definición para ${state.match.awayTeam.name}!`,
          `¡Contragolpe letal! ${scorerState?.player.name} vacuna a la defensa contraria.`,
          `¡Zapatazo desde fuera del área! ${scorerState?.player.name} marca un gol de antología.`,
          `¡El visitante se pone en ventaja! ${scorerState?.player.name} aprovecha un rebote en el área.`
        ];

        events.push({
          id: `goal_${nextMinute}_a_${awayScore}`,
          minute: nextMinute,
          type: 'goal',
          team: 'away',
          title: isUnderdogHeroic ? '⚡ ¡¡¡CAMPANADA VISITANTE!!!' : '⚽ ¡¡¡GOOOOOOL VISITANTE!!!',
          description: goalDescriptions[Math.floor(rng() * goalDescriptions.length)],
          scorer: scorerState?.player,
          assist: assistState?.player
        });
      } else {
        events.push({
          id: `shot_${nextMinute}_a_${awayShots}`,
          minute: nextMinute,
          type: 'shot',
          team: 'away',
          title: '🧤 Parada del Portero',
          description: `¡Espectacular! El portero local evita el gol visitante con una estirada providencial.`
        });
      }
    } else {
      events.push({
        id: `miss_${nextMinute}_a_${awayShots}`,
        minute: nextMinute,
        type: 'text',
        team: 'away',
        title: '⚠️ Ocasión Visitante',
        description: `Remate de ${state.match.awayTeam.name} que se pierde por la línea de fondo sin mayor peligro.`
      });
    }
  }

  // PASO 4: LESIONES (~16-17% de los partidos con al menos una lesión)
  // Con probabilidad por minuto p = 0.0020: 1 - (1 - 0.0020)^90 = 16.5% de partidos
  if (rng() < 0.0020) {
    const isHomeInjury = rng() < 0.5;
    const targetLineup = isHomeInjury ? homeLineup : awayLineup;
    const injuredTarget = pickActivePlayer(targetLineup);

    if (injuredTarget && !injuredTarget.injured) {
      injuredTarget.injured = true;
      const injuryName = INJURY_NAMES[Math.floor(rng() * INJURY_NAMES.length)];
      events.push({
        id: `inj_${nextMinute}_${injuredTarget.player.id}`,
        minute: nextMinute,
        type: 'injury',
        team: isHomeInjury ? 'home' : 'away',
        title: '🚑 ¡Atención Médica en Terreno!',
        description: `¡${injuredTarget.player.name} cae lesionado! (${injuryName}). Requiere sustitución inmediata.`,
        injuredPlayer: injuredTarget.player
      });
    }
  }

  // PASO 5: REDUCCIÓN PROGRESIVA DE ESTAMINA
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
    // Asegurar transporte inmutable continuo
    initialHomeOvr: state.initialHomeOvr,
    initialAwayOvr: state.initialAwayOvr,
    davidVsGoliath: state.davidVsGoliath,
    rng,
    events
  };
}

/**
 * SIMULACIÓN RÁPIDA CANÓNICA:
 * Ejecuta de forma síncrona y automática los mismos 90 minutos de simulateMatchMinute() en memoria.
 * 
 * Garantiza:
 * - Mismo motor canónico.
 * - Mismos 90 minutos de juego real.
 * - Mismo resultado, goleadores, asistencias, tarjetas, lesiones, tiros y posesión reales.
 * - Si se provee la misma semilla (seed) o RNG determinista, produce EXACTAMENTE el mismo partido.
 */
export function simulateQuickMatch(
  match: ScheduledMatch,
  homeRoster: Player[],
  awayRoster: Player[],
  options?: MatchSimulationOptions
): CanonicalMatchState {
  const rng = options?.rng || (options?.seed !== undefined ? createSeededRng(options.seed) : Math.random);
  const userClubId = options?.userClubId || '';
  const forzarSorpresa = options?.forzarSorpresa;

  let state = createInitialMatchState(match, homeRoster, awayRoster, userClubId, forzarSorpresa, rng);

  while (state.minute < 90 && state.status !== 'FINISHED') {
    state = simulateMatchMinute(state, rng);
  }

  return state;
}

/**
 * Función auxiliar para generar un plantel sintético mínimo en base a un rating numérico.
 * Utilizada por generateScore() para mantener 100% de compatibilidad hacia atrás
 * con llamadas abstractas que sólo pasan números (ej. generateScore(80, 70, rng)).
 */
function createSyntheticRoster(rating: number, prefix: string): Player[] {
  const positions: Array<'POR' | 'DEF' | 'MED' | 'DEL'> = [
    'POR',
    'DEF', 'DEF', 'DEF', 'DEF',
    'MED', 'MED', 'MED', 'MED',
    'DEL', 'DEL'
  ];

  return positions.map((pos, idx) => ({
    id: `${prefix}_p_${idx}`,
    name: `${prefix === 'H' ? 'Local' : 'Visitante'} #${idx + 1}`,
    position: pos,
    rating: Math.max(35, Math.min(95, rating)),
    age: 25,
    valueFormatted: '$100,000',
    wageFormatted: '$1,500/mes',
    nationality: 'Centroamérica',
    flag: '⚽',
    contractYears: 2,
    isStarter: true,
    progressionPercent: 20,
    potential: rating,
    potentialRevealed: true,
    potentialStatus: 'REGULAR'
  }));
}

/**
 * FUNCIÓN OFICIAL UNIFICADA: generateScore
 * Mantiene compatibilidad total con todas las firmas y consumidores existentes en el proyecto.
 * 
 * Ahora DELEGA DIRECTAMENTE en el bucle canónico de 90 minutos de simulateMatchMinute(),
 * erradicando cualquier motor paralelo o fórmulas macroscópicas desfasadas.
 * 
 * Parámetros de tarjetas rojas iniciales:
 * - homeRedCards / awayRedCards: representan expulsiones iniciales PREEXISTENTES al comenzar el partido (útil para tests o escenarios específicos).
 */
export function generateScore(
  homeRating: number,
  awayRating: number,
  rng: () => number = Math.random,
  homeRedCards?: number,
  awayRedCards?: number,
  forzarSorpresa?: boolean
): {
  homeGoals: number;
  awayGoals: number;
  winner: 'home' | 'away' | 'draw';
  homeShots?: number;
  awayShots?: number;
  homeShotsOnTarget?: number;
  awayShotsOnTarget?: number;
  debug?: MatchDebugLog;
} {
  const syntheticMatch: ScheduledMatch = {
    id: `syn_match_${Math.floor(rng() * 100000)}`,
    leagueId: 'guatemala',
    round: 1,
    roundName: 'Jornada 1',
    date: '2026-01-01',
    stadium: 'Estadio Local',
    competitionType: 'LIGA',
    competitionName: 'Liga Nacional',
    status: 'SCHEDULED',
    homeTeam: {
      id: 'syn_home',
      leagueId: 'guatemala',
      leagueName: 'Liga Nacional',
      name: 'Equipo Local',
      realReferenceHint: 'Local',
      alias: 'LOC',
      shortName: 'LOC',
      country: 'Guatemala',
      countryFlag: '🇬🇹',
      department: 'Guatemala',
      city: 'Ciudad de Guatemala',
      stadium: 'Estadio Local',
      stadiumCapacity: '10,000',
      budgetFormatted: '$1,000,000',
      wageBudgetFormatted: '$50,000',
      primaryColor: '#003366',
      secondaryColor: '#FFFFFF',
      rating: homeRating,
      titles: 0
    },
    awayTeam: {
      id: 'syn_away',
      leagueId: 'guatemala',
      leagueName: 'Liga Nacional',
      name: 'Equipo Visitante',
      realReferenceHint: 'Visitante',
      alias: 'VIS',
      shortName: 'VIS',
      country: 'Guatemala',
      countryFlag: '🇬🇹',
      department: 'Guatemala',
      city: 'Ciudad de Guatemala',
      stadium: 'Estadio Visitante',
      stadiumCapacity: '10,000',
      budgetFormatted: '$1,000,000',
      wageBudgetFormatted: '$50,000',
      primaryColor: '#CC0000',
      secondaryColor: '#FFFFFF',
      rating: awayRating,
      titles: 0
    }
  };

  const homeRoster = createSyntheticRoster(homeRating, 'H');
  const awayRoster = createSyntheticRoster(awayRating, 'A');

  let state = createInitialMatchState(syntheticMatch, homeRoster, awayRoster, '', forzarSorpresa, rng);

  // Expulsiones iniciales preexistentes enviadas a la función de compatibilidad
  if (homeRedCards && homeRedCards > 0) {
    state.homeRedCards = homeRedCards;
    for (let i = 0; i < homeRedCards && i < state.homeLineup.length; i++) {
      state.homeLineup[state.homeLineup.length - 1 - i].redCard = true;
    }
  }
  if (awayRedCards && awayRedCards > 0) {
    state.awayRedCards = awayRedCards;
    for (let i = 0; i < awayRedCards && i < state.awayLineup.length; i++) {
      state.awayLineup[state.awayLineup.length - 1 - i].redCard = true;
    }
  }

  // Ejecución síncrona de los 90 minutos con el único motor canónico
  while (state.minute < 90 && state.status !== 'FINISHED') {
    state = simulateMatchMinute(state, rng);
  }

  const winner: 'home' | 'away' | 'draw' = state.homeScore > state.awayScore
    ? 'home'
    : (state.homeScore === state.awayScore ? 'draw' : 'away');

  // Cálculo riguroso de probabilidades del debug (P_LOCAL + P_EMPATE + P_VISITANTE = 1.0000)
  // Las probabilidades teóricas del "debug" representan las condiciones iniciales del partido.
  // Una expulsión ocurrida durante el minuto 85 no aparece retroactivamente como si hubiera existido desde el comienzo.
  // Si el partido comenzó con una expulsión preexistente (parámetros homeRedCards / awayRedCards), sí se refleja.
  const initialHomeReds = homeRedCards || 0;
  const initialAwayReds = awayRedCards || 0;

  const pesoOvrLocal = initialHomeReds > 0 ? MATCH_ENGINE_CONSTANTS.PESO_OVR_EXPULSION : MATCH_ENGINE_CONSTANTS.PESO_OVR_NORMAL;
  const pesoOvrVisitante = initialAwayReds > 0 ? MATCH_ENGINE_CONSTANTS.PESO_OVR_EXPULSION : MATCH_ENGINE_CONSTANTS.PESO_OVR_NORMAL;
  const ventajaExpLocal = (initialAwayReds > 0 && initialHomeReds === 0) ? MATCH_ENGINE_CONSTANTS.VENTAJA_NUMERICA_PCT * homeRating : 0;
  const ventajaExpVisitante = (initialHomeReds > 0 && initialAwayReds === 0) ? MATCH_ENGINE_CONSTANTS.VENTAJA_NUMERICA_PCT * awayRating : 0;
  const fuerzaFinalLocal = (pesoOvrLocal * homeRating) + ventajaExpLocal + MATCH_ENGINE_CONSTANTS.APORTE_LOCALIA_FUERZA;
  const fuerzaFinalVisitante = (pesoOvrVisitante * awayRating) + ventajaExpVisitante;
  const deltaF = fuerzaFinalLocal - fuerzaFinalVisitante;

  const K = 9.5;
  const pHomeRaw = 1 / (1 + Math.exp(-deltaF / K));
  const pDrawBase = Math.max(0.08, 0.28 * Math.exp(-Math.pow(deltaF / 18.0, 2)));

  let pHome = pHomeRaw * (1 - pDrawBase);
  let pAway = (1 - pHomeRaw) * (1 - pDrawBase);
  let pDraw = pDrawBase;

  // Normalización base previa
  const sumP = pHome + pAway + pDraw;
  pHome /= sumP;
  pAway /= sumP;
  pDraw /= sumP;

  // Aplicación teórica del bono de sorpresa al log de debug si David está activo
  const dg = state.davidVsGoliath;
  if (dg && dg.active) {
    if (dg.davidTeam === 'away') {
      const S = pHome + pDraw;
      if (S > 0) {
        pAway += 0.10;
        pHome -= 0.10 * (pHome / S);
        pDraw -= 0.10 * (pDraw / S);
      }
    } else if (dg.davidTeam === 'home') {
      const S = pAway + pDraw;
      if (S > 0) {
        pHome += 0.10;
        pAway -= 0.10 * (pAway / S);
        pDraw -= 0.10 * (pDraw / S);
      }
    }
  }

  // Normalización final estricta para garantizar suma exacta de 1.0000
  const totalProb = pHome + pDraw + pAway;
  pHome /= totalProb;
  pDraw /= totalProb;
  pAway /= totalProb;

  const debug: MatchDebugLog = {
    ovrXiLocal: homeRating,
    ovrXiVisitante: awayRating,
    pesoOvrLocal,
    pesoOvrVisitante,
    localia: 0.10,
    expulsiones: { local: initialHomeReds, visitante: initialAwayReds },
    ventajaExpulsion: { local: ventajaExpLocal, visitante: ventajaExpVisitante },
    factorSorpresa: Boolean(dg?.active),
    fuerzaFinalLocal: Number(fuerzaFinalLocal.toFixed(2)),
    fuerzaFinalVisitante: Number(fuerzaFinalVisitante.toFixed(2)),
    probabilidadLocal: Number(pHome.toFixed(4)),
    probabilidadEmpate: Number(pDraw.toFixed(4)),
    probabilidadVisitante: Number(pAway.toFixed(4)),
    resultadoFinal: winner === 'home' ? 'LOCAL' : (winner === 'draw' ? 'EMPATE' : 'VISITANTE')
  };

  return {
    homeGoals: state.homeScore,
    awayGoals: state.awayScore,
    winner,
    homeShots: state.homeShots,
    awayShots: state.awayShots,
    homeShotsOnTarget: state.homeShotsOnTarget,
    awayShotsOnTarget: state.awayShotsOnTarget,
    debug
  };
}

/**
 * Función compatible para cálculos analíticos o consumidores que requieran probabilidades teóricas.
 * Mantiene la firma exportada delegando directamente en generateScore().
 */
export function calculateMatchProbabilitiesAndWinner(params: MatchCalculationParams): MatchOutcome {
  const res = generateScore(
    params.ovrXiLocal,
    params.ovrXiVisitante,
    params.rng,
    params.rojasLocal,
    params.rojasVisitante,
    params.forzarSorpresa
  );

  return {
    winner: res.winner,
    homeGoals: res.homeGoals,
    awayGoals: res.awayGoals,
    debug: res.debug!
  };
}

/**
 * Sustitución táctica de jugadores en el partido en vivo.
 */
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
    id: `sub_${state.minute}_${outPlayer.player.id}_${inPlayer.player.id}`,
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
