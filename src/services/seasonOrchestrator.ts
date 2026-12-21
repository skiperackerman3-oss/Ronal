import { ClubProfile, SeasonHistoryEntry, TournamentType } from '../types';
import { ALL_TOURNAMENT_RULES } from '../data/clubs';
import { generateLeagueSchedule, clearScheduleCache } from '../utils/scheduleGenerator';
import { formatDateForRound } from './matchOrchestrator';
import { calculateLeagueStandings } from '../utils/standingsEngine';
import { LEAGUE_ECONOMIES } from '../utils/finance';
import { creditClubTreasury, getClubTreasury, initializeClubTreasury } from './treasuryService';
import { setItemForCurrentSave, setGlobalStorageItem } from '../utils/saveManager';
import { flushStorageNow } from '../platform/storageFactory';
import { resetStoredPlayerStats } from '../utils/playerStats';
import { archiveCurrentSeasonPlayerStats } from '../utils/playerCareerEngine';
import { resetAllCupTournaments, clearCupEngineMemoryCache } from '../utils/cupTournamentEngine';
import { advanceSponsorshipsForNewSeason } from '../utils/sponsorships';
import { advancePlayerContractsForNewSeason, clearRosterMemoryCache } from '../utils/players';
import { FinancialLogEntry } from './financialEngine';

export interface ProcessSeasonTransitionInput {
  selectedClub: ClubProfile;
  allClubsState: ClubProfile[];
  seasonYear: number;
  tournamentType: TournamentType;
  gameSeed: number;
  gameDate: string;
  gameRound: number;
  recordedResults: Record<string, any>;
  seasonHistory: SeasonHistoryEntry[];
  champion?: ClubProfile;
  runnerUp?: ClubProfile | null;
  leagueId?: string;
  leagueName?: string;
  countryFlag?: string;
}

export interface ProcessSeasonTransitionOutput {
  nextYear: number;
  nextType: TournamentType;
  nextRound: number;
  nextGameDate: string;
  updatedSeasonHistory: SeasonHistoryEntry[];
  updatedAllClubsState: ClubProfile[];
  updatedSelectedClub: ClubProfile;
  updatedTreasuryUSD: number;
  updatedRecordedResults: Record<string, any>;
  updatedFinancialLogs: FinancialLogEntry[];
}

function getTournamentTitleHelper(targetLeagueId: string, tournamentType: TournamentType, seasonYear: number): string {
  const rules = ALL_TOURNAMENT_RULES[targetLeagueId];
  if (rules?.format === 'apertura_clausura') {
    if (tournamentType === 'Apertura') {
      return `Torneo Apertura ${seasonYear}`;
    } else if (tournamentType === 'Clausura') {
      return `Torneo Clausura ${seasonYear + 1}`;
    }
    return `Torneo Apertura ${seasonYear}`;
  }
  return `Temporada ${seasonYear}`;
}

export function processSeasonTransition(input: ProcessSeasonTransitionInput): ProcessSeasonTransitionOutput {
  const {
    selectedClub,
    allClubsState,
    seasonYear,
    tournamentType,
    gameSeed,
    gameDate,
    gameRound,
    recordedResults,
    seasonHistory,
    champion,
    runnerUp,
    leagueId,
    leagueName,
    countryFlag
  } = input;

  const targetLeagueId = leagueId || selectedClub.leagueId;
  const rules = ALL_TOURNAMENT_RULES[targetLeagueId];
  const isAperturaClausura = rules?.format === 'apertura_clausura';

  const currentTournTitle = getTournamentTitleHelper(targetLeagueId, tournamentType, seasonYear);

  let updatedSeasonHistory = [...seasonHistory];
  let updatedAllClubs = [...allClubsState];
  let updatedSelectedClub = { ...selectedClub };

  // 1. Record season champion into history if provided
  if (champion) {
    const entry: SeasonHistoryEntry = {
      id: `season_${seasonYear}_${tournamentType}_${targetLeagueId}`,
      seasonYear,
      tournamentType,
      tournamentName: currentTournTitle,
      leagueId: targetLeagueId,
      leagueName: leagueName || selectedClub.leagueName,
      countryFlag: countryFlag || selectedClub.countryFlag,
      championId: champion.id,
      championName: champion.name,
      championShortName: champion.shortName,
      championPrimaryColor: champion.primaryColor,
      runnerUpId: runnerUp?.id || '',
      runnerUpName: runnerUp?.name || '',
      userClubId: selectedClub.id,
      userIsChampion: champion.id === selectedClub.id,
      dateCompleted: gameDate
    };

    const existsIndex = updatedSeasonHistory.findIndex(h => h.id === entry.id);
    if (existsIndex >= 0) {
      updatedSeasonHistory[existsIndex] = entry;
    } else {
      updatedSeasonHistory.push(entry);
    }

    try {
      setItemForCurrentSave('season_history', JSON.stringify(updatedSeasonHistory));
    } catch {}

    // 2. Increment champion's title count
    updatedAllClubs = updatedAllClubs.map(c => {
      if (c.id === champion.id) {
        return { ...c, titles: c.titles + 1 };
      }
      return c;
    });

    try {
      const titlesMap: Record<string, number> = {};
      updatedAllClubs.forEach(c => { titlesMap[c.id] = c.titles; });
      setItemForCurrentSave('club_titles', JSON.stringify(titlesMap));
    } catch {}

    if (selectedClub.id === champion.id) {
      updatedSelectedClub.titles += 1;
    }

    // Compute final league standings to determine user club's exact position
    let userPos = 1;
    let totalTeams = 12;
    try {
      const leagueClubs = updatedAllClubs.filter(c => c.leagueId === targetLeagueId);
      totalTeams = leagueClubs.length || 12;
      const schedule = generateLeagueSchedule(
        targetLeagueId,
        leagueClubs,
        gameRound,
        seasonYear,
        tournamentType,
        gameSeed,
        recordedResults,
        selectedClub.id
      );
      const finalStandings = calculateLeagueStandings(leagueClubs, schedule);
      const foundStanding = finalStandings.find(row => row.club.id === selectedClub.id);
      if (foundStanding) {
        userPos = foundStanding.position;
      }
    } catch (e) {
      console.error('Error calculating league standing prize:', e);
      if (champion && selectedClub.id === champion.id) userPos = 1;
      else if (runnerUp && selectedClub.id === runnerUp.id) userPos = 2;
      else userPos = 6;
    }

    // Award prize money based on final league position
    const leagueConfig = LEAGUE_ECONOMIES[targetLeagueId] || LEAGUE_ECONOMIES.guatemala;
    const maxPrizeMap: Record<string, number> = {
      elite: 15000000,
      high: 1500000,
      mid_international: 120000,
      central_america_top: 40000,
      central_america_mid: 20000,
      semipro: 5000
    };

    const minPrizeMap: Record<string, number> = {
      elite: 1000000,
      high: 100000,
      mid_international: 10000,
      central_america_top: 3500,
      central_america_mid: 2000,
      semipro: 500
    };

    const maxPrize = maxPrizeMap[leagueConfig.tierLevel] || 20000;
    const minPrize = minPrizeMap[leagueConfig.tierLevel] || 2000;

    let prizeUSD = minPrize;
    if (userPos <= 1) {
      prizeUSD = maxPrize;
    } else if (userPos >= totalTeams) {
      prizeUSD = minPrize;
    } else {
      const steps = totalTeams - 1;
      const currentStep = userPos - 1;
      const factor = Math.pow((steps - currentStep) / steps, 1.3);
      prizeUSD = Math.round(minPrize + (maxPrize - minPrize) * factor);
    }

    const positionSuffix = userPos === 1 ? '1º (Campeón)' : `${userPos}º puesto`;
    creditClubTreasury({
      clubId: selectedClub.id,
      amountUSD: prizeUSD,
      description: `📊 Bono por posición de liga: ${positionSuffix} en ${currentTournTitle}`,
      leagueId: targetLeagueId
    });
  }

  // 3. Compute next tournament state
  let nextYear = seasonYear;
  let nextType: TournamentType = 'Apertura';

  if (isAperturaClausura) {
    if (tournamentType === 'Apertura') {
      nextType = 'Clausura';
      nextYear = seasonYear;
    } else {
      nextType = 'Apertura';
      nextYear = seasonYear + 1;
    }
  } else {
    nextType = 'Anual';
    nextYear = seasonYear + 1;
  }

  const newDate = formatDateForRound(1, nextYear, nextType);

  // 4. Perform clean seasonal reset
  clearScheduleCache();
  clearRosterMemoryCache();
  clearCupEngineMemoryCache();
  archiveCurrentSeasonPlayerStats({
    seasonYear,
    tournamentType,
    allClubsState: updatedAllClubs,
  });
  resetStoredPlayerStats();
  resetAllCupTournaments(gameSeed);
  advanceSponsorshipsForNewSeason(updatedSelectedClub);
  advancePlayerContractsForNewSeason(updatedSelectedClub);

  let currentTreasury = getClubTreasury(updatedSelectedClub.id);

  try {
    setGlobalStorageItem('cm_season_year', nextYear.toString());
    setGlobalStorageItem('cm_tournament_type', nextType);

    initializeClubTreasury(updatedSelectedClub.id, currentTreasury, true);
    currentTreasury = getClubTreasury(updatedSelectedClub.id);

    setItemForCurrentSave('game_round', '1');
    setItemForCurrentSave('recorded_results', JSON.stringify({}));
    setItemForCurrentSave(`payroll_logs_${updatedSelectedClub.id}`, JSON.stringify([]));
    void flushStorageNow().catch(err => {
      console.error('[seasonOrchestrator] Flush tras cambio de temporada falló:', err);
    });
  } catch {}

  return {
    nextYear,
    nextType,
    nextRound: 1,
    nextGameDate: newDate,
    updatedSeasonHistory,
    updatedAllClubsState: updatedAllClubs,
    updatedSelectedClub,
    updatedTreasuryUSD: currentTreasury,
    updatedRecordedResults: {},
    updatedFinancialLogs: []
  };
}
