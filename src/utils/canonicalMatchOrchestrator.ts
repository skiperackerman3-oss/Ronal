/**
 * ORQUESTADOR OFICIAL DEL MOTOR CANÓNICO PARA PARTIDOS CPU VS CPU DE LIGA
 * 
 * FASE 2.7 — INTEGRACIÓN CONTROLADA DEL MOTOR CANÓNICO
 * 
 * REGLAS FUNDAMENTALES:
 * 1. ÁMBITO EXCLUSIVO: Únicamente partidos de liga regular CPU vs. CPU.
 * 2. EXCLUSIONES EXPLÍCITAS: Partidos del usuario, copas, torneos internacionales,
 *    playoffs y liguillas.
 * 3. MOTOR CANÓNICO CONGELADO: Utiliza directamente `resolveCanonicalLineup` y `simulateCanonicalMatch`.
 *    CERO fórmulas inventadas, duplicadas o modificadas.
 * 4. FUERZA ÚNICA: Starting XI OVR puro de los 11 titulares elegibles de cada equipo.
 * 5. DETERMINISMO Y REPRODUCIBILIDAD: Semilla derivada de gameSeed, seasonYear, roundNum, matchId
 *    y CANONICAL_ENGINE_VERSION. Cero uso de Date.now() o Math.random().
 * 6. ATRIBUCIÓN EXACTA DE GOLES: Los eventos de gol y goleadores coinciden estrictamente con
 *    el marcador final y se asignan exclusivamente a los 11 titulares reales elegibles.
 * 7. GESTIÓN SEGURA DE BLOQUEOS: Si algún club no cuenta con 11 titulares elegibles válidos o carece
 *    de portero, el partido queda en estado BLOCKED y se persiste en `blocked_matches` sin generar
 *    marcadores, goles, ganadores ni resultados administrativos ficticios.
 */

import {
  ScheduledMatch,
  ClubProfile,
  Player,
  MatchState,
  MatchEvent,
  LiveMatchPlayerState,
  GoalEventRecord,
  BlockedMatchRecord,
  BlockedMatchDetails,
  LineupResolutionStatus
} from '../types';
import {
  ENGINE_VERSION,
  hashStringDjb2,
  simulateCanonicalMatch,
  CanonicalMatchInput,
  CanonicalMatchResult
} from './canonicalMatchEngine';
import {
  resolveCanonicalLineup,
  LineupResolutionResult
} from './matchLineupAdapter';
import { getCompleteClubRoster } from './players';
import { saveBlockedMatch, getBlockedMatches } from './blockedMatchesManager';
import { ALL_TOURNAMENT_RULES } from '../data/clubs';

/**
 * Determina con certeza si un partido pertenece estrictamente a la fase regular de liga,
 * utilizando metadatos reales de la competición (tipo, reglas del torneo y fase competitiva),
 * y excluyendo explícitamente copas, torneos internacionales, liguillas y playoffs.
 */
export function isRegularSeasonLeagueMatch(match: ScheduledMatch): boolean {
  if (!match) return false;

  // 1. Debe ser estrictamente de competición LIGA (descarta COPA_NACIONAL e INTERNACIONAL)
  if (match.competitionType !== 'LIGA') return false;

  // 2. Comprobar contra las reglas oficiales del torneo de la liga
  const rules = ALL_TOURNAMENT_RULES[match.leagueId] || ALL_TOURNAMENT_RULES[match.leagueId?.replace('_', '')];
  const totalRegularRounds = rules?.totalRounds || 22;
  const matchRound = match.week ?? match.round;

  // Si la jornada del partido supera el total de jornadas regulares, pertenece a la postemporada (liguilla/playoffs)
  if (matchRound > totalRegularRounds) {
    return false;
  }

  // 3. Metadatos reales de la competición: los partidos de liguilla y playoffs definen
  // 'competitionName' (ej. 'Liguilla • Cuartos Ida') o 'roundName' (ej. 'Cuartos de Final (Ida)')
  if (match.competitionName) {
    const compNameLower = match.competitionName.toLowerCase();
    if (compNameLower.includes('liguilla') || compNameLower.includes('playoff')) {
      return false;
    }
  }

  if (match.roundName) {
    const roundNameLower = match.roundName.toLowerCase();
    if (
      roundNameLower.includes('cuartos') ||
      roundNameLower.includes('semifinal') ||
      roundNameLower.includes('final') ||
      roundNameLower.includes('playoff') ||
      roundNameLower.includes('repechaje') ||
      roundNameLower.includes('play-in')
    ) {
      return false;
    }
  }

  return true;
}

/**
 * Generador PRNG determinista mulberry32 de 32 bits a partir de una semilla numérica.
 */
function createMulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deriva una semilla estable y reproducible para un partido canónico específico.
 */
export function generateCanonicalMatchSeed(
  gameSeed: number | string,
  seasonYear: number,
  roundNum: number,
  matchId: string
): number {
  return hashStringDjb2(`${gameSeed}_${seasonYear}_${roundNum}_${matchId}_${ENGINE_VERSION}`);
}

/**
 * Ponderación posicional para la probabilidad de anotación de un jugador.
 * Los delanteros concentran la mayor probabilidad, seguidos por mediocampistas y defensas.
 * El guardameta tiene ponderación 0 (no anota en simulación regular).
 */
function getScorerWeight(position: string): number {
  switch (position) {
    case 'DEL': return 6;
    case 'MED': return 3;
    case 'DEF': return 1;
    default: return 0;
  }
}

/**
 * Ponderación posicional para la probabilidad de asistencia de gol.
 */
function getAssistWeight(position: string): number {
  switch (position) {
    case 'MED': return 6;
    case 'DEL': return 3;
    case 'DEF': return 2;
    default: return 0;
  }
}

/**
 * Selecciona un jugador de una lista ponderada utilizando el PRNG determinista.
 */
function pickWeightedPlayer(
  players: readonly Player[],
  getWeight: (pos: string) => number,
  rng: () => number,
  excludePlayerId?: string
): Player {
  const eligible = excludePlayerId
    ? players.filter(p => p.id !== excludePlayerId)
    : players;

  const weights = eligible.map(p => {
    const baseW = getWeight(p.position);
    // Ponderar ligeramente por el rating del futbolista
    const ratingFactor = Math.max(0.5, p.rating / 70);
    return Math.max(0.1, baseW * ratingFactor);
  });

  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  if (totalWeight <= 0 || eligible.length === 0) {
    return eligible[0] || players[0];
  }

  const r = rng() * totalWeight;
  let running = 0;
  for (let i = 0; i < eligible.length; i++) {
    running += weights[i];
    if (r <= running) {
      return eligible[i];
    }
  }
  return eligible[eligible.length - 1];
}

/**
 * Sintetiza eventos de gol compatibles de forma estrictamente determinista
 * garantizando que:
 * 1. La cantidad de goles coincide exactamente con `homeScore` y `awayScore`.
 * 2. Todos los goleadores y asistentes pertenecen exclusivamente a los 11 titulares elegibles.
 */
export function synthesizeCanonicalGoalEvents(
  seed: number,
  homeStarters: readonly Player[],
  awayStarters: readonly Player[],
  homeScore: number,
  awayScore: number
): MatchEvent[] {
  const rng = createMulberry32(seed ^ 0xA5A5A5A5);
  const events: MatchEvent[] = [];

  // Sintetizar goles locales
  for (let i = 0; i < homeScore; i++) {
    const minute = Math.min(90, Math.max(1, Math.floor(rng() * 90) + 1));
    const scorer = pickWeightedPlayer(homeStarters, getScorerWeight, rng);
    
    // 65% de probabilidad de asistencia
    const hasAssist = rng() < 0.65;
    const assist = hasAssist
      ? pickWeightedPlayer(homeStarters, getAssistWeight, rng, scorer.id)
      : undefined;

    events.push({
      id: `canonical_goal_home_${seed}_${i}`,
      minute,
      type: 'goal',
      team: 'home',
      title: '¡GOL!',
      description: assist
        ? `¡Gol de ${scorer.name}! Asistencia de ${assist.name}.`
        : `¡Gol de ${scorer.name}! Gran jugada individual.`,
      scorer,
      assist
    });
  }

  // Sintetizar goles visitantes
  for (let i = 0; i < awayScore; i++) {
    const minute = Math.min(90, Math.max(1, Math.floor(rng() * 90) + 1));
    const scorer = pickWeightedPlayer(awayStarters, getScorerWeight, rng);
    
    // 65% de probabilidad de asistencia
    const hasAssist = rng() < 0.65;
    const assist = hasAssist
      ? pickWeightedPlayer(awayStarters, getAssistWeight, rng, scorer.id)
      : undefined;

    events.push({
      id: `canonical_goal_away_${seed}_${i}`,
      minute,
      type: 'goal',
      team: 'away',
      title: '¡GOL!',
      description: assist
        ? `¡Gol de ${scorer.name}! Asistencia de ${assist.name}.`
        : `¡Gol de ${scorer.name}! Gran jugada individual.`,
      scorer,
      assist
    });
  }

  // Ordenar cronológicamente los goles por minuto
  events.sort((a, b) => a.minute - b.minute);

  return events;
}

/**
 * Crea una estructura de MatchState completa, compatible y coherente para el motor canónico.
 * Asegura que los 11 titulares reales tengan sus contadores de goles y asistencias reflejados.
 */
export function createCanonicalMatchState(
  match: ScheduledMatch,
  homeStarters: readonly Player[],
  awayStarters: readonly Player[],
  homeScore: number,
  awayScore: number,
  seed: number
): MatchState {
  const goalEvents = synthesizeCanonicalGoalEvents(seed, homeStarters, awayStarters, homeScore, awayScore);

  // Mapear conteo de goles y asistencias por jugador
  const homeGoalsCount: Record<string, number> = {};
  const homeAssistsCount: Record<string, number> = {};
  const awayGoalsCount: Record<string, number> = {};
  const awayAssistsCount: Record<string, number> = {};

  goalEvents.forEach(e => {
    if (e.team === 'home') {
      if (e.scorer) homeGoalsCount[e.scorer.id] = (homeGoalsCount[e.scorer.id] || 0) + 1;
      if (e.assist) homeAssistsCount[e.assist.id] = (homeAssistsCount[e.assist.id] || 0) + 1;
    } else {
      if (e.scorer) awayGoalsCount[e.scorer.id] = (awayGoalsCount[e.scorer.id] || 0) + 1;
      if (e.assist) awayAssistsCount[e.assist.id] = (awayAssistsCount[e.assist.id] || 0) + 1;
    }
  });

  const createLineupState = (starters: readonly Player[], goalsMap: Record<string, number>, assistsMap: Record<string, number>): LiveMatchPlayerState[] => {
    return starters.map(p => {
      const g = goalsMap[p.id] || 0;
      const a = assistsMap[p.id] || 0;
      // Rating de partido proporcional al impacto
      const baseRating = 6.4 + (p.rating - 60) * 0.02;
      const matchRating = Math.min(9.8, Math.max(5.5, Number((baseRating + g * 0.8 + a * 0.4).toFixed(1))));

      return {
        player: p,
        stamina: 78,
        ratingMatch: matchRating,
        goals: g,
        assists: a,
        yellowCard: false,
        redCard: false,
        injured: false,
        isSubbedOut: false,
        isSubbedIn: false
      };
    });
  };

  const homeLineup = createLineupState(homeStarters, homeGoalsCount, homeAssistsCount);
  const awayLineup = createLineupState(awayStarters, awayGoalsCount, awayAssistsCount);

  // Evento inicial y silbatazo final
  const allEvents: MatchEvent[] = [
    {
      id: `whistle_start_${seed}`,
      minute: 0,
      type: 'whistle',
      team: 'home',
      title: 'Inicio del Partido',
      description: `Comienza el encuentro entre ${match.homeTeam.name} y ${match.awayTeam.name}.`
    },
    ...goalEvents,
    {
      id: `whistle_end_${seed}`,
      minute: 90,
      type: 'whistle',
      team: 'home',
      title: 'Fin del Partido',
      description: `Finaliza el partido con marcador ${homeScore} - ${awayScore}.`
    }
  ];

  return {
    match,
    minute: 90,
    status: 'FINISHED',
    speed: 1,
    homeScore,
    awayScore,
    homeLineup,
    awayLineup,
    homeBench: [],
    awayBench: [],
    homeSubsUsed: 0,
    awaySubsUsed: 0,
    homeShots: Math.max(homeScore, homeScore + 5),
    awayShots: Math.max(awayScore, awayScore + 4),
    homeShotsOnTarget: homeScore + 1,
    awayShotsOnTarget: awayScore + 1,
    homePossession: 50,
    awayPossession: 50,
    homeFouls: 8,
    awayFouls: 9,
    homeYellowCards: 0,
    awayYellowCards: 0,
    homeRedCards: 0,
    awayRedCards: 0,
    homeMentality: 'balanced',
    awayMentality: 'balanced',
    homeFormation: '4-4-2',
    awayFormation: '4-4-2',
    events: allEvents,
    rngSeed: seed
  };
}

export interface CanonicalCpuLeagueMatchExecutionResult {
  status: 'SIMULATED' | 'BLOCKED';
  matchId: string;
  homeScore?: number;
  awayScore?: number;
  matchState?: MatchState;
  goalEvents?: GoalEventRecord[];
  blockedRecord?: BlockedMatchRecord;
  homeStarters?: Player[];
  awayStarters?: Player[];
  seed: number;
}

export interface ExecuteCanonicalCpuLeagueMatchInput {
  cpuMatch: ScheduledMatch;
  selectedClub: ClubProfile;
  gameSeed: number;
  seasonYear: number;
  homeRoster?: readonly Player[];
  awayRoster?: readonly Player[];
}

/**
 * Ejecuta el ciclo oficial del Motor Canónico para un partido CPU vs CPU de Liga.
 * 
 * - Obtiene plantillas reales si no se especifican explícitamente.
 * - Resuelve alineaciones canónicas de 11 titulares elegibles con `resolveCanonicalLineup`.
 * - Si algún equipo tiene un bloqueo (roster < 11, sin portero, duplicados, etc.),
 *   guarda de inmediato el registro en `blocked_matches` y devuelve status 'BLOCKED'.
 * - Si ambos equipos son válidos, simula el partido con `simulateCanonicalMatch` utilizando
 *   la semilla determinista y sintetiza el estado y eventos de gol compatibles.
 */
export function executeCanonicalCpuLeagueMatch(
  input: ExecuteCanonicalCpuLeagueMatchInput
): CanonicalCpuLeagueMatchExecutionResult {
  const {
    cpuMatch,
    selectedClub,
    gameSeed,
    seasonYear,
    homeRoster: homeRosterParam,
    awayRoster: awayRosterParam
  } = input;

  // 0. Validaciones estrictas de exclusión: El motor canónico sólo opera en partidos regulares CPU vs CPU
  if (!isRegularSeasonLeagueMatch(cpuMatch)) {
    throw new Error(
      `executeCanonicalCpuLeagueMatch: El partido ${cpuMatch.id} no es de liga regular (${cpuMatch.competitionType}, ${cpuMatch.roundName}). El motor canónico sólo opera en liga regular CPU vs CPU.`
    );
  }
  if (
    selectedClub &&
    (cpuMatch.homeTeam.id === selectedClub.id || cpuMatch.awayTeam.id === selectedClub.id)
  ) {
    throw new Error(
      `executeCanonicalCpuLeagueMatch: El partido ${cpuMatch.id} involucra al club del usuario (${selectedClub.id}). Los partidos del usuario deben procesarse por su flujo interactivo correspondiente.`
    );
  }

  const roundNum = cpuMatch.week ?? cpuMatch.round;
  const matchSeed = generateCanonicalMatchSeed(gameSeed, seasonYear, roundNum, cpuMatch.id);

  // Si el partido ya se encuentra registrado como BLOCKED, preservar su estado sin re-simularlo
  const existingBlocked = getBlockedMatches()[cpuMatch.id];
  if (cpuMatch.status === 'BLOCKED' || existingBlocked) {
    return {
      status: 'BLOCKED',
      matchId: cpuMatch.id,
      blockedRecord: existingBlocked || {
        matchId: cpuMatch.id,
        status: 'BLOCKED',
        blockedReason: cpuMatch.blockedReason || 'BLOCKED_INSUFFICIENT_ROSTER',
        blockedDetails: cpuMatch.blockedDetails
      },
      seed: matchSeed
    };
  }

  // 1. Obtener plantillas reales de ambos clubes
  const homeRoster = (homeRosterParam && homeRosterParam.length > 0)
    ? homeRosterParam
    : getCompleteClubRoster(cpuMatch.homeTeam);

  const awayRoster = (awayRosterParam && awayRosterParam.length > 0)
    ? awayRosterParam
    : getCompleteClubRoster(cpuMatch.awayTeam);

  // 2. Resolver los once titulares canónicos de ambos clubes
  const homeLineupRes: LineupResolutionResult = resolveCanonicalLineup(
    cpuMatch.homeTeam,
    homeRoster,
    { compType: 'LIGA', clubId: cpuMatch.homeTeam.id }
  );

  const awayLineupRes: LineupResolutionResult = resolveCanonicalLineup(
    cpuMatch.awayTeam,
    awayRoster,
    { compType: 'LIGA', clubId: cpuMatch.awayTeam.id }
  );

  // 3. Manejo estricto de Bloqueos (Insuficiente, Sin Portero, Ratings inválidos, etc.)
  if (homeLineupRes.status !== 'RESOLVED' || awayLineupRes.status !== 'RESOLVED') {
    const primaryBlockedReason: LineupResolutionStatus =
      homeLineupRes.status !== 'RESOLVED' ? homeLineupRes.status : awayLineupRes.status;

    const blockedDetails: BlockedMatchDetails = {
      timestamp: new Date().toISOString(),
      teamWithIssue:
        homeLineupRes.status !== 'RESOLVED' && awayLineupRes.status !== 'RESOLVED'
          ? 'BOTH'
          : homeLineupRes.status !== 'RESOLVED'
          ? 'HOME'
          : 'AWAY',
      home: {
        clubId: cpuMatch.homeTeam.id,
        clubName: cpuMatch.homeTeam.name,
        eligibleCount: homeLineupRes.eligibleCount,
        ineligibleCount: homeLineupRes.ineligibleCount,
        rosterDeficit: homeLineupRes.rosterDeficit,
        goalkeeperCount: homeLineupRes.goalkeeperCount,
        duplicateIds: homeLineupRes.duplicateIds,
        invalidRatings: homeLineupRes.invalidRatings,
        invalidPositions: homeLineupRes.invalidPositions,
        ineligibleDetails: homeLineupRes.ineligibleDetails
      },
      away: {
        clubId: cpuMatch.awayTeam.id,
        clubName: cpuMatch.awayTeam.name,
        eligibleCount: awayLineupRes.eligibleCount,
        ineligibleCount: awayLineupRes.ineligibleCount,
        rosterDeficit: awayLineupRes.rosterDeficit,
        goalkeeperCount: awayLineupRes.goalkeeperCount,
        duplicateIds: awayLineupRes.duplicateIds,
        invalidRatings: awayLineupRes.invalidRatings,
        invalidPositions: awayLineupRes.invalidPositions,
        ineligibleDetails: awayLineupRes.ineligibleDetails
      }
    };

    const blockedRecord: BlockedMatchRecord = {
      matchId: cpuMatch.id,
      status: 'BLOCKED',
      blockedReason: primaryBlockedReason,
      blockedDetails
    };

    // Persistir de inmediato en el almacenamiento aislado de la partida
    saveBlockedMatch(blockedRecord);

    return {
      status: 'BLOCKED',
      matchId: cpuMatch.id,
      blockedRecord,
      seed: matchSeed
    };
  }

  // 4. Ambos clubes cuentan con 11 titulares elegibles validados: Simular con Motor Canónico
  const canonicalInput: CanonicalMatchInput = {
    competitionId: cpuMatch.leagueId || 'LIGA',
    seasonId: seasonYear,
    matchdayNumber: roundNum,
    matchId: cpuMatch.id,
    homeTeamId: cpuMatch.homeTeam.id,
    awayTeamId: cpuMatch.awayTeam.id,
    homeLineup: homeLineupRes.canonicalInputs,
    awayLineup: awayLineupRes.canonicalInputs,
    seed: matchSeed,
    isNeutral: !!cpuMatch.isNeutral
  };

  const canonicalResult: CanonicalMatchResult = simulateCanonicalMatch(canonicalInput);

  if (canonicalResult.status === 'BLOCKED') {
    const blockedRecord: BlockedMatchRecord = {
      matchId: cpuMatch.id,
      status: 'BLOCKED',
      blockedReason: canonicalResult.blockedReason || 'BLOCKED_INSUFFICIENT_ROSTER',
      blockedDetails: {
        timestamp: new Date().toISOString(),
        teamWithIssue: canonicalResult.details.teamWithIssue
      }
    };
    saveBlockedMatch(blockedRecord);
    return {
      status: 'BLOCKED',
      matchId: cpuMatch.id,
      blockedRecord,
      seed: matchSeed
    };
  }

  const homeScore = canonicalResult.snapshot.score.home;
  const awayScore = canonicalResult.snapshot.score.away;

  // 5. Sintetizar MatchState y eventos de gol con goleadores restringidos a los titulares válidos
  const matchState = createCanonicalMatchState(
    cpuMatch,
    homeLineupRes.starters,
    awayLineupRes.starters,
    homeScore,
    awayScore,
    matchSeed
  );

  const goalEvents: GoalEventRecord[] = matchState.events
    .filter(e => e.type === 'goal')
    .map(e => ({
      minute: e.minute,
      team: e.team,
      scorerId: e.scorer?.id,
      scorerName: e.scorer?.name || 'Jugador',
      assistId: e.assist?.id,
      assistName: e.assist?.name
    }));

  return {
    status: 'SIMULATED',
    matchId: cpuMatch.id,
    homeScore,
    awayScore,
    matchState,
    goalEvents,
    homeStarters: homeLineupRes.starters,
    awayStarters: awayLineupRes.starters,
    seed: matchSeed
  };
}
