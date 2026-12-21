import {
  ClubProfile,
  ScheduledMatch,
  RecordedMatchResult,
  MatchState,
  TournamentType,
  GoalEventRecord
} from '../types';
import { ALL_DATABASE_CLUBS, ALL_NATIONAL_CUPS, ALL_TOURNAMENT_RULES } from '../data/clubs';
import {
  generateLeagueSchedule,
  parseMatchDateTimeValue
} from '../utils/scheduleGenerator';

export function formatDateForRound(round: number, year: number = 2026, tType: string = 'Apertura'): string {
  let startMonth = 6; // Julio for Apertura / Anual
  let startDay = 10;
  let yearOffset = 0;
  if (tType === 'Clausura') {
    startMonth = 0; // Enero for Clausura
    startDay = 10;
    yearOffset = 1;
  }
  const baseDate = new Date(year + yearOffset, startMonth, startDay);
  baseDate.setDate(baseDate.getDate() + (round - 1) * 7);
  const months = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];
  const day = baseDate.getDate().toString().padStart(2, '0');
  const month = months[baseDate.getMonth()];
  const y = baseDate.getFullYear();
  return `${day} ${month} ${y}`;
}
import { getTotalSeasonRounds, computePlayoffBracket } from '../utils/playoffEngine';
import { calculateLeagueStandings } from '../utils/standingsEngine';
import {
  getCompleteClubRoster,
  simulateMatchdayProgression,
  ProgressionReport
} from '../utils/players';
import { simulateFullMatch } from '../utils/matchSimulator';
import {
  executeCanonicalCpuLeagueMatch,
  isRegularSeasonLeagueMatch
} from '../utils/canonicalMatchOrchestrator';
import { recordMatchStats, beginPlayerStatsBatch, endPlayerStatsBatch } from '../utils/playerStats';
import {
  calculateRoundFinances,
  RoundFinancialSummary,
  FinancialLogEntry
} from './financialEngine';
import {
  applyRoundFinances,
  getClubFinancialLogs,
  getClubTreasury
} from './treasuryService';
import { getItemForCurrentSave, setItemForCurrentSave } from '../utils/saveManager';
import {
  simulateCupMatchesForRound,
  simulateCupMatch,
  getSavedRecordedResults
} from '../utils/cupTournamentEngine';
import {
  isShadowModeEnabled,
  executeShadowMatchCpuLeague,
  ShadowMatchDiagnostic,
  getShadowDiagnostics,
  clearShadowDiagnostics,
  setShadowModeEnabled,
  MAX_SHADOW_DIAGNOSTICS
} from './shadowMatchService';

export {
  isShadowModeEnabled,
  executeShadowMatchCpuLeague,
  getShadowDiagnostics,
  clearShadowDiagnostics,
  setShadowModeEnabled,
  MAX_SHADOW_DIAGNOSTICS
};
export type { ShadowMatchDiagnostic };

export interface ProcessMatchRoundInput {
  selectedClub: ClubProfile;
  gameRound: number;
  seasonYear: number;
  tournamentType: TournamentType;
  gameSeed: number;
  gameDate: string;
  treasuryBalanceUSD: number;
  recordedResults: Record<string, RecordedMatchResult>;
  latestCompletedMatchState?: MatchState;
  maxRoundsLimit?: number;
  nextMatch?: ScheduledMatch;
  matchResult?: RecordedMatchResult;
  customTicketPriceUSD?: number;
}

export interface ProcessMatchRoundOutput {
  aborted: boolean;
  abortReason?: string;
  nextRound: number;
  nextGameDate: string;
  updatedTreasuryUSD: number;
  updatedRecordedResults: Record<string, RecordedMatchResult>;
  roundSummary?: RoundFinancialSummary;
  progressionReport?: ProgressionReport;
  financialLogs: FinancialLogEntry[];
}

export function serializeRecordedResults(results: Record<string, RecordedMatchResult>): string {
  const compact: Record<string, any> = {};
  Object.keys(results).forEach(key => {
    const r = results[key];
    if (r) {
      if (r.goalEvents && r.goalEvents.length > 0) {
        compact[key] = {
          homeScore: r.homeScore,
          awayScore: r.awayScore,
          goalEvents: r.goalEvents
        };
      } else {
        compact[key] = `${r.homeScore}-${r.awayScore}`;
      }
    }
  });
  return JSON.stringify(compact);
}

export function recordSingleMatchResult(
  matchId: string,
  homeScore: number,
  awayScore: number,
  matchState: MatchState | undefined,
  selectedClub: ClubProfile,
  gameSeed: number
): Record<string, RecordedMatchResult> {
  const currentInStorage = getSavedRecordedResults();

  // Inmutabilidad estricta: Si el partido ya cuenta con un resultado registrado en almacenamiento,
  // se preserva intacto para evitar sobrescrituras por motores alternativos o llamadas redundantes.
  if (
    currentInStorage[matchId] &&
    typeof currentInStorage[matchId].homeScore === 'number' &&
    typeof currentInStorage[matchId].awayScore === 'number'
  ) {
    return currentInStorage;
  }
  
  const extractedGoalEvents: GoalEventRecord[] | undefined = matchState
    ? matchState.events
        .filter(e => e.type === 'goal')
        .map(e => ({
          minute: e.minute,
          team: e.team,
          scorerId: e.scorer?.id,
          scorerName: e.scorer?.name || 'Jugador',
          assistId: e.assist?.id,
          assistName: e.assist?.name
        }))
    : currentInStorage[matchId]?.goalEvents;

  const matchEntry: RecordedMatchResult = {
    homeScore,
    awayScore,
    ...(extractedGoalEvents && extractedGoalEvents.length > 0 ? { goalEvents: extractedGoalEvents } : {})
  };

  const updated = { ...currentInStorage, [matchId]: matchEntry };
  
  try {
    setItemForCurrentSave('recorded_results', serializeRecordedResults(updated));
  } catch {}

  // If this is a cup match, synchronize with cup tournament engine immediately
  let targetCupId: string | null = null;
  if (matchId.includes('cca_') || matchId.includes('copa_centroamericana')) targetCupId = 'copa_centroamericana';
  else if (matchId.includes('ccc_') || matchId.includes('concacaf_champions')) targetCupId = 'concacaf_champions_cup';
  else if (matchId.includes('lc_') || matchId.includes('leagues_cup')) targetCupId = 'leagues_cup';
  else if (matchId.includes('lib_') || matchId.includes('copa_libertadores')) targetCupId = 'copa_libertadores';
  else if (matchId.includes('ucl_') || matchId.includes('uefa_champions')) targetCupId = 'uefa_champions_league';
  else if (matchId.includes('nat_cup_') || matchId.includes('cup_match_') || matchId.includes('copa_')) {
    const natCup = ALL_NATIONAL_CUPS.find(c => c.leagueId === selectedClub.leagueId);
    targetCupId = natCup ? natCup.id : `copa_${selectedClub.leagueId}`;
  }

  if (targetCupId) {
    simulateCupMatch(targetCupId, matchId, gameSeed, selectedClub.id, homeScore, awayScore, matchState);
  }

  if (matchState) {
    recordMatchStats(matchState, ALL_DATABASE_CLUBS);
  }

  return getSavedRecordedResults();
}

export function processMatchRound(input: ProcessMatchRoundInput): ProcessMatchRoundOutput {
  beginPlayerStatsBatch();
  try {
    return processMatchRoundInternal(input);
  } finally {
    endPlayerStatsBatch();
  }
}

function processMatchRoundInternal(input: ProcessMatchRoundInput): ProcessMatchRoundOutput {
  const {
    selectedClub,
    gameRound,
    seasonYear,
    tournamentType,
    gameSeed,
    gameDate,
    treasuryBalanceUSD,
    recordedResults,
    latestCompletedMatchState,
    maxRoundsLimit,
    nextMatch,
    matchResult,
    customTicketPriceUSD
  } = input;

  const maxR = maxRoundsLimit || getTotalSeasonRounds(selectedClub.leagueId);

  // Resolve exact match for this club and round if nextMatch was not provided or is invalid
  let actualMatch = nextMatch;
  if (
    !actualMatch ||
    (actualMatch.week ?? actualMatch.round) !== gameRound ||
    (actualMatch.homeTeam.id !== selectedClub.id && actualMatch.awayTeam.id !== selectedClub.id)
  ) {
    const leagueClubs = ALL_DATABASE_CLUBS.filter(c => c.leagueId === selectedClub.leagueId);
    const schedule = generateLeagueSchedule(
      selectedClub.leagueId,
      leagueClubs,
      gameRound,
      seasonYear,
      tournamentType,
      gameSeed,
      recordedResults,
      selectedClub.id
    );
    const totalRegularRounds = ALL_TOURNAMENT_RULES[selectedClub.leagueId]?.totalRounds || 22;
    let combinedMatches = schedule;
    if (gameRound > totalRegularRounds) {
      const standings = calculateLeagueStandings(leagueClubs, schedule);
      const playoffData = computePlayoffBracket(
        selectedClub.leagueId,
        standings,
        gameRound,
        seasonYear,
        tournamentType,
        gameSeed,
        recordedResults
      );
      combinedMatches = [...schedule, ...playoffData.liguillaMatches];
    }
    const userMatches = combinedMatches.filter(
      m => (m.homeTeam.id === selectedClub.id || m.awayTeam.id === selectedClub.id) && (m.week ?? m.round) === gameRound
    );
    if (userMatches.length > 0) {
      const sorted = [...userMatches].sort((a, b) => {
        const timeA = parseMatchDateTimeValue(a);
        const timeB = parseMatchDateTimeValue(b);
        if (timeA !== timeB) return timeA - timeB;
        if ((a.competitionRound ?? 0) !== (b.competitionRound ?? 0)) {
          return (a.competitionRound ?? 0) - (b.competitionRound ?? 0);
        }
        return a.id.localeCompare(b.id);
      });
      actualMatch = sorted[sorted.length - 1];
    }
  }

  // Abort advance if the user has an unplayed Liga match for this week
  if (
    actualMatch &&
    (actualMatch.homeTeam.id === selectedClub.id || actualMatch.awayTeam.id === selectedClub.id) &&
    actualMatch.status !== 'POSTPONED' &&
    !matchResult &&
    !recordedResults[actualMatch.id] &&
    actualMatch.status !== 'FINISHED'
  ) {
    console.warn('advanceRound aborted: user match is pending.');
    return {
      aborted: true,
      abortReason: 'user match is pending',
      nextRound: gameRound,
      nextGameDate: gameDate,
      updatedTreasuryUSD: treasuryBalanceUSD,
      updatedRecordedResults: recordedResults,
      financialLogs: getClubFinancialLogs(selectedClub.id)
    };
  }

  // Resolve match result if available
  let actualResult: RecordedMatchResult | undefined = matchResult;
  let activeMatchState: MatchState | undefined = latestCompletedMatchState;
  if (!actualResult && actualMatch && actualMatch.status !== 'POSTPONED' && actualMatch.status !== 'BLOCKED') {
    const recorded = recordedResults[actualMatch.id];
    if (recorded) {
      actualResult = recorded;
    } else if (actualMatch.status === 'FINISHED' && actualMatch.homeScore !== undefined && actualMatch.awayScore !== undefined) {
      actualResult = { homeScore: actualMatch.homeScore, awayScore: actualMatch.awayScore };
    } else {
      const isUserMatch = actualMatch.homeTeam.id === selectedClub.id || actualMatch.awayTeam.id === selectedClub.id;

      if (!isUserMatch) {
        if (isRegularSeasonLeagueMatch(actualMatch)) {
          // FASE 2.7 / 2.7.1: RUTA 1 OFICIAL — Motor Canónico exclusivamente para partido de Liga Regular CPU vs CPU
          const canonicalRes = executeCanonicalCpuLeagueMatch({
            cpuMatch: actualMatch,
            selectedClub,
            gameSeed,
            seasonYear
          });

          if (canonicalRes.status === 'SIMULATED') {
            actualResult = {
              homeScore: canonicalRes.homeScore!,
              awayScore: canonicalRes.awayScore!,
              goalEvents: canonicalRes.goalEvents
            };
            activeMatchState = canonicalRes.matchState;
            recordSingleMatchResult(
              actualMatch.id,
              canonicalRes.homeScore!,
              canonicalRes.awayScore!,
              canonicalRes.matchState,
              selectedClub,
              gameSeed
            );
          }
          // Si el partido queda BLOCKED, executeCanonicalCpuLeagueMatch persiste el estado en blocked_matches
          // y no genera ningún marcador ficticio ni resultado en recordedResults.
        } else {
          // Partidos que NO son de liga regular (copas, torneos internacionales o playoffs entre CPUs)
          // conservan estrictamente su simulación existente.
          const homeRoster = getCompleteClubRoster(actualMatch.homeTeam);
          const awayRoster = getCompleteClubRoster(actualMatch.awayTeam);
          const simRes = simulateFullMatch(actualMatch, homeRoster, awayRoster, selectedClub.id);

          const goalEvents: GoalEventRecord[] = simRes.matchState.events
            .filter(e => e.type === 'goal')
            .map(e => ({
              minute: e.minute,
              team: e.team,
              scorerId: e.scorer?.id,
              scorerName: e.scorer?.name || 'Jugador',
              assistId: e.assist?.id,
              assistName: e.assist?.name
            }));

          actualResult = { homeScore: simRes.homeGoals, awayScore: simRes.awayGoals, goalEvents };
          activeMatchState = simRes.matchState;

          recordSingleMatchResult(actualMatch.id, simRes.homeGoals, simRes.awayGoals, simRes.matchState, selectedClub, gameSeed);
        }
      }
    }
  }

  if (actualResult && (!actualResult.goalEvents || actualResult.goalEvents.length === 0)) {
    if (activeMatchState) {
      actualResult.goalEvents = activeMatchState.events
        .filter(e => e.type === 'goal')
        .map(e => ({
          minute: e.minute,
          team: e.team,
          scorerId: e.scorer?.id,
          scorerName: e.scorer?.name || 'Jugador',
          assistId: e.assist?.id,
          assistName: e.assist?.name
        }));
    } else if (actualMatch && recordedResults[actualMatch.id]?.goalEvents) {
      actualResult.goalEvents = recordedResults[actualMatch.id].goalEvents;
    }
  }

  // Process financial impact of the matchday round
  const summary = calculateRoundFinances(
    selectedClub,
    gameRound,
    gameDate,
    treasuryBalanceUSD,
    actualMatch,
    actualResult,
    customTicketPriceUSD
  );

  applyRoundFinances({
    clubId: selectedClub.id,
    roundSummary: summary
  });

  let updatedTreasuryUSD = getClubTreasury(selectedClub.id);

  if (summary.payrollDetails && summary.payrollDetails.length > 0) {
    try {
      const payrollLog = {
        date: gameDate,
        round: gameRound,
        details: summary.payrollDetails,
        totalPaid: summary.squadWagesUSD
      };
      const existingStr = getItemForCurrentSave(`payroll_logs_${selectedClub.id}`);
      const existing = existingStr ? JSON.parse(existingStr) : [];
      const updated = [payrollLog, ...existing].slice(0, 10);
      setItemForCurrentSave(`payroll_logs_${selectedClub.id}`, JSON.stringify(updated));
    } catch {}
  }

  // Simulate background CPU vs CPU league matches for the current round
  try {
    const leagueClubs = ALL_DATABASE_CLUBS.filter(c => c.leagueId === selectedClub.leagueId);
    const schedule = generateLeagueSchedule(
      selectedClub.leagueId,
      leagueClubs,
      gameRound,
      seasonYear,
      tournamentType,
      gameSeed,
      recordedResults,
      selectedClub.id
    );

    const cpuMatches = schedule.filter(
      m => (m.week ?? m.round) === gameRound &&
           isRegularSeasonLeagueMatch(m) &&
           m.status !== 'POSTPONED' &&
           m.status !== 'BLOCKED' &&
           m.homeTeam.id !== selectedClub.id &&
           m.awayTeam.id !== selectedClub.id
    );

    cpuMatches.forEach(cpuMatch => {
      const currentStorage = getSavedRecordedResults();
      if (!currentStorage[cpuMatch.id]) {
        // FASE 2.7: RUTA 2 OFICIAL — Motor Canónico para partidos de Liga CPU vs CPU en segundo plano
        const canonicalRes = executeCanonicalCpuLeagueMatch({
          cpuMatch,
          selectedClub,
          gameSeed,
          seasonYear
        });

        if (canonicalRes.status === 'SIMULATED') {
          recordSingleMatchResult(
            cpuMatch.id,
            canonicalRes.homeScore!,
            canonicalRes.awayScore!,
            canonicalRes.matchState,
            selectedClub,
            gameSeed
          );

          // Si el modo sombra está activado (para telemetría y pruebas de aislamiento), registrar diagnóstico
          if (isShadowModeEnabled()) {
            executeShadowMatchCpuLeague({
              cpuMatch,
              homeRoster: getCompleteClubRoster(cpuMatch.homeTeam),
              awayRoster: getCompleteClubRoster(cpuMatch.awayTeam),
              officialHomeScore: canonicalRes.homeScore!,
              officialAwayScore: canonicalRes.awayScore!,
              gameSeed,
              seasonYear
            });
          }
        }
        // Si el partido queda BLOCKED, executeCanonicalCpuLeagueMatch persiste el bloqueo
        // en blocked_matches y no se genera ningún resultado ficticio ni marcador en recordedResults.
      }
    });

    // Simulate background CPU vs CPU liguilla matches (playoffs & final) for the current round
    const totalRegularRounds = ALL_TOURNAMENT_RULES[selectedClub.leagueId]?.totalRounds || 22;
    if (gameRound > totalRegularRounds) {
      const currentStorage = getSavedRecordedResults();
      const standings = calculateLeagueStandings(leagueClubs, schedule);
      const playoffData = computePlayoffBracket(
        selectedClub.leagueId,
        standings,
        gameRound,
        seasonYear,
        tournamentType,
        gameSeed,
        currentStorage
      );
      const cpuLiguillaMatches = playoffData.liguillaMatches.filter(
        m =>
          (m.week ?? m.round) === gameRound &&
          m.status !== 'POSTPONED' &&
          m.status !== 'BLOCKED' &&
          m.homeTeam.id !== selectedClub.id &&
          m.awayTeam.id !== selectedClub.id
      );

      cpuLiguillaMatches.forEach(ligMatch => {
        const latestStorage = getSavedRecordedResults();
        if (!latestStorage[ligMatch.id]) {
          const homeRoster = getCompleteClubRoster(ligMatch.homeTeam);
          const awayRoster = getCompleteClubRoster(ligMatch.awayTeam);
          const simRes = simulateFullMatch(ligMatch, homeRoster, awayRoster, selectedClub.id);
          recordSingleMatchResult(
            ligMatch.id,
            simRes.homeGoals,
            simRes.awayGoals,
            simRes.matchState,
            selectedClub,
            gameSeed
          );
        }
      });
    }
  } catch (e) {
    console.error('Error simulating background league matches:', e);
  }

  // Process cup matches simulation and awards for this round across all active cups
  try {
    const cupSimResult = simulateCupMatchesForRound(
      gameRound,
      gameSeed,
      selectedClub.id,
      tournamentType,
      seasonYear,
      recordedResults
    );
    if (cupSimResult.prizesAwarded && cupSimResult.prizesAwarded.length > 0) {
      updatedTreasuryUSD = getClubTreasury(selectedClub.id);
    }
  } catch {}

  // Process progression and revaluation of players for all clubs in the league
  const leagueClubs = ALL_DATABASE_CLUBS.filter(c => c.leagueId === selectedClub.leagueId);
  let myProgReport: ProgressionReport = { upgrades: [], downgrades: [] };
  const isHome = actualMatch ? actualMatch.homeTeam.id === selectedClub.id : true;

  leagueClubs.forEach(club => {
    if (club.id === selectedClub.id) {
      myProgReport = simulateMatchdayProgression(
        club.id,
        club.leagueId,
        actualResult,
        isHome,
        actualMatch,
        activeMatchState
      );
    } else {
      simulateMatchdayProgression(club.id, club.leagueId, undefined, false);
    }
  });

  // Calculate next round and date
  let nextRound = gameRound;
  if (gameRound > maxR) {
    nextRound = maxR + 1;
  } else {
    nextRound = gameRound + 1;
    setItemForCurrentSave('game_round', nextRound.toString());
  }

  const nextGameDate = formatDateForRound(nextRound, seasonYear, tournamentType);
  const finalRecordedResults = getSavedRecordedResults();
  const financialLogs = getClubFinancialLogs(selectedClub.id);

  return {
    aborted: false,
    nextRound,
    nextGameDate,
    updatedTreasuryUSD,
    updatedRecordedResults: finalRecordedResults,
    roundSummary: summary,
    progressionReport: myProgReport,
    financialLogs
  };
}
