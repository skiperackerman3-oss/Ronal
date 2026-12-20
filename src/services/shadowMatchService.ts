/**
 * SERVICIO DE MODO SOMBRA PARA EL MOTOR CANÓNICO (FASE 2.2)
 *
 * Alcance estricto: Evaluación en sombra ÚNICAMENTE para partidos CPU vs CPU de Liga.
 * - Desactivado por defecto.
 * - Cero alteración de resultados oficiales, clasificaciones, plantillas o persistencia.
 * - Errores capturados con aislamiento absoluto (cero interrupción de la jornada).
 * - Partidos bloqueados registrados como diagnósticos sin generar resultados ficticios.
 * - Fuerza basada exclusivamente en el OVR del once titular (media aritmética simple de 11 jugadores reales).
 * - CERO comparación de OVR de once titular con club.rating.
 */

import {
  ScheduledMatch,
  Player,
  BlockedMatchDetails,
  LineupResolutionStatus
} from '../types';
import {
  resolveCanonicalLineup,
  LineupResolutionResult
} from '../utils/matchLineupAdapter';
import {
  simulateCanonicalMatch,
  hashStringDjb2,
  CanonicalMatchInput,
  CanonicalMatchResult
} from '../utils/canonicalMatchEngine';

export interface ShadowMatchDiagnostic {
  matchId: string;
  competitionType: string;
  round: number;
  homeTeamId: string;
  awayTeamId: string;
  homeTeamName: string;
  awayTeamName: string;
  timestamp: string;
  executionTimeMs: number;
  status: 'SIMULATED' | 'BLOCKED' | 'ERROR';
  blockedReason?: LineupResolutionStatus;
  blockedDetails?: BlockedMatchDetails;
  homeStartingXIOvr?: number; // Float puro del XI titular real
  awayStartingXIOvr?: number; // Float puro del XI titular real
  deltaOvr?: number; // homeStartingXIOvr - awayStartingXIOvr
  shadowHomeScore?: number;
  shadowAwayScore?: number;
  shadowOutcome1X2?: 'HOME' | 'DRAW' | 'AWAY';
  officialHomeScore: number;
  officialAwayScore: number;
  officialOutcome1X2: 'HOME' | 'DRAW' | 'AWAY';
  errorMessage?: string;
}

export const MAX_SHADOW_DIAGNOSTICS = 200;

let shadowModeEnabled = false;
const shadowDiagnosticsStore: ShadowMatchDiagnostic[] = [];

function recordDiagnostic(diag: ShadowMatchDiagnostic): void {
  shadowDiagnosticsStore.push(diag);
  if (shadowDiagnosticsStore.length > MAX_SHADOW_DIAGNOSTICS) {
    shadowDiagnosticsStore.shift();
  }
}

// Gancho opcional para pruebas que permite forzar un error en el motor canónico o verificar llamadas
let canonicalEngineHook: ((input: CanonicalMatchInput) => CanonicalMatchResult) | null = null;
let shadowInvocationCount = 0;

export function isShadowModeEnabled(): boolean {
  return shadowModeEnabled;
}

export function setShadowModeEnabled(enabled: boolean): void {
  shadowModeEnabled = enabled;
}

export function getShadowInvocationCount(): number {
  return shadowInvocationCount;
}

export function resetShadowInvocationCount(): void {
  shadowInvocationCount = 0;
}

export function getShadowDiagnostics(): ShadowMatchDiagnostic[] {
  return [...shadowDiagnosticsStore];
}

export function clearShadowDiagnostics(): void {
  shadowDiagnosticsStore.length = 0;
}

export function setCanonicalEngineTestHook(
  hook: ((input: CanonicalMatchInput) => CanonicalMatchResult) | null
): void {
  canonicalEngineHook = hook;
}

export interface ExecuteShadowMatchCpuLeagueInput {
  cpuMatch: ScheduledMatch;
  homeRoster: readonly Player[];
  awayRoster: readonly Player[];
  officialHomeScore: number;
  officialAwayScore: number;
  gameSeed: number;
  seasonYear: number;
}

/**
 * Ejecuta la evaluación en sombra para un partido CPU vs CPU de Liga.
 * Garantiza aislamiento absoluto y captura cualquier excepción.
 */
export function executeShadowMatchCpuLeague(
  input: ExecuteShadowMatchCpuLeagueInput
): ShadowMatchDiagnostic | null {
  if (!shadowModeEnabled) {
    return null;
  }

  shadowInvocationCount++;
  const {
    cpuMatch,
    homeRoster,
    awayRoster,
    officialHomeScore,
    officialAwayScore,
    gameSeed,
    seasonYear
  } = input;

  const officialOutcome1X2: 'HOME' | 'DRAW' | 'AWAY' =
    officialHomeScore > officialAwayScore
      ? 'HOME'
      : officialHomeScore < officialAwayScore
      ? 'AWAY'
      : 'DRAW';

  const roundNum = cpuMatch.week ?? cpuMatch.round;
  const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();

  try {
    // 1. Resolver alineación de 11 titulares reales con el adaptador canónico para ambos clubes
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

    // 2. Verificar si algún club está bloqueado
    if (homeLineupRes.status !== 'RESOLVED' || awayLineupRes.status !== 'RESOLVED') {
      const endTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const primaryBlockedReason =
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
          invalidRatings: homeLineupRes.invalidRatings,
          invalidPositions: homeLineupRes.invalidPositions,
          ineligibleDetails: homeLineupRes.ineligibleDetails,
          duplicateIds: homeLineupRes.duplicateIds
        },
        away: {
          clubId: cpuMatch.awayTeam.id,
          clubName: cpuMatch.awayTeam.name,
          eligibleCount: awayLineupRes.eligibleCount,
          ineligibleCount: awayLineupRes.ineligibleCount,
          invalidRatings: awayLineupRes.invalidRatings,
          invalidPositions: awayLineupRes.invalidPositions,
          ineligibleDetails: awayLineupRes.ineligibleDetails,
          duplicateIds: awayLineupRes.duplicateIds
        }
      };

      const blockedDiag: ShadowMatchDiagnostic = {
        matchId: cpuMatch.id,
        competitionType: cpuMatch.competitionType,
        round: roundNum,
        homeTeamId: cpuMatch.homeTeam.id,
        awayTeamId: cpuMatch.awayTeam.id,
        homeTeamName: cpuMatch.homeTeam.name,
        awayTeamName: cpuMatch.awayTeam.name,
        timestamp: new Date().toISOString(),
        executionTimeMs: Math.max(0, endTime - startTime),
        status: 'BLOCKED',
        blockedReason: primaryBlockedReason,
        blockedDetails,
        homeStartingXIOvr: homeLineupRes.status === 'RESOLVED' ? homeLineupRes.startingXIOvr : undefined,
        awayStartingXIOvr: awayLineupRes.status === 'RESOLVED' ? awayLineupRes.startingXIOvr : undefined,
        officialHomeScore,
        officialAwayScore,
        officialOutcome1X2
      };

      recordDiagnostic(blockedDiag);
      return blockedDiag;
    }

    // 3. Ambos clubes tienen 11 titulares elegibles validados: Simular con Motor Canónico
    const matchSeed = hashStringDjb2(`${cpuMatch.id}_${gameSeed}_${roundNum}_canonical`);

    const canonicalInput: CanonicalMatchInput = {
      competitionId: cpuMatch.leagueId || 'LIGA',
      seasonId: seasonYear,
      matchdayNumber: roundNum,
      matchId: cpuMatch.id,
      homeTeamId: cpuMatch.homeTeam.id,
      awayTeamId: cpuMatch.awayTeam.id,
      homeLineup: homeLineupRes.canonicalInputs,
      awayLineup: awayLineupRes.canonicalInputs,
      seed: matchSeed
    };

    // Invocar motor canónico (o hook de prueba si está registrado)
    const canonicalResult = canonicalEngineHook
      ? canonicalEngineHook(canonicalInput)
      : simulateCanonicalMatch(canonicalInput);

    const endTime = typeof performance !== 'undefined' ? performance.now() : Date.now();

    let diag: ShadowMatchDiagnostic;
    if (canonicalResult.status === 'SIMULATED') {
      diag = {
        matchId: cpuMatch.id,
        competitionType: cpuMatch.competitionType,
        round: roundNum,
        homeTeamId: cpuMatch.homeTeam.id,
        awayTeamId: cpuMatch.awayTeam.id,
        homeTeamName: cpuMatch.homeTeam.name,
        awayTeamName: cpuMatch.awayTeam.name,
        timestamp: new Date().toISOString(),
        executionTimeMs: Math.max(0, endTime - startTime),
        status: 'SIMULATED',
        homeStartingXIOvr: homeLineupRes.startingXIOvr,
        awayStartingXIOvr: awayLineupRes.startingXIOvr,
        deltaOvr: homeLineupRes.startingXIOvr - awayLineupRes.startingXIOvr,
        shadowHomeScore: canonicalResult.snapshot.score.home,
        shadowAwayScore: canonicalResult.snapshot.score.away,
        shadowOutcome1X2: canonicalResult.snapshot.outcome1X2,
        officialHomeScore,
        officialAwayScore,
        officialOutcome1X2
      };
    } else {
      diag = {
        matchId: cpuMatch.id,
        competitionType: cpuMatch.competitionType,
        round: roundNum,
        homeTeamId: cpuMatch.homeTeam.id,
        awayTeamId: cpuMatch.awayTeam.id,
        homeTeamName: cpuMatch.homeTeam.name,
        awayTeamName: cpuMatch.awayTeam.name,
        timestamp: new Date().toISOString(),
        executionTimeMs: Math.max(0, endTime - startTime),
        status: 'BLOCKED',
        blockedReason: canonicalResult.blockedReason,
        homeStartingXIOvr: homeLineupRes.startingXIOvr,
        awayStartingXIOvr: awayLineupRes.startingXIOvr,
        deltaOvr: homeLineupRes.startingXIOvr - awayLineupRes.startingXIOvr,
        officialHomeScore,
        officialAwayScore,
        officialOutcome1X2
      };
    }

    recordDiagnostic(diag);
    return diag;
  } catch (error: unknown) {
    const endTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const errorDiag: ShadowMatchDiagnostic = {
      matchId: cpuMatch.id,
      competitionType: cpuMatch.competitionType,
      round: roundNum,
      homeTeamId: cpuMatch.homeTeam.id,
      awayTeamId: cpuMatch.awayTeam.id,
      homeTeamName: cpuMatch.homeTeam.name,
      awayTeamName: cpuMatch.awayTeam.name,
      timestamp: new Date().toISOString(),
      executionTimeMs: Math.max(0, endTime - startTime),
      status: 'ERROR',
      errorMessage: error instanceof Error ? error.message : String(error),
      officialHomeScore,
      officialAwayScore,
      officialOutcome1X2
    };

    recordDiagnostic(errorDiag);
    return errorDiag;
  }
}
