import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { AppView, ScreenId, ClubProfile, GridMenuItem, SeasonHistoryEntry, TournamentType, MatchState, ScheduledMatch, GoalEventRecord, RecordedMatchResult } from '../types';
import { CENTRAL_CLUBS, GRID_MENU_ITEMS, ALL_TOURNAMENT_RULES, ALL_DATABASE_CLUBS } from '../data/clubs';

import { getTotalSeasonRounds } from '../utils/playoffEngine';
import { generateLeagueSchedule, generateScore, clearScheduleCache, parseMatchDateTimeValue } from '../utils/scheduleGenerator';
import { calculateLeagueStandings } from '../utils/standingsEngine';
import { simulateFullMatch } from '../utils/matchSimulator';

// Hash string to 32-bit integer for deterministic seeded randomness
function localHashString(str: string): number {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 33) ^ str.charCodeAt(i);
  }
  return hash >>> 0;
}

// Seeded Pseudo-Random Number Generator (0 <= float < 1)
function localCreatePRNG(seed: number): () => number {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
import { recordMatchStats, resetStoredPlayerStats } from '../utils/playerStats';
import { advanceSponsorshipsForNewSeason } from '../utils/sponsorships';
import { advancePlayerContractsForNewSeason, simulateMatchdayProgression, ProgressionReport, clearRosterMemoryCache, getCompleteClubRoster, calculateStartingXIOvr } from '../utils/players';
import { resetAllCupTournaments, simulateCupMatchesForRound, simulateCupMatch, getSavedRecordedResults, clearCupEngineMemoryCache, syncAndAwardCupPrizesForUser } from '../utils/cupTournamentEngine';
import { ALL_NATIONAL_CUPS } from '../data/clubs';
import { parseFormattedCurrency, LEAGUE_ECONOMIES, getTierBudgetLimits, applyProgressiveAntiInflationTax } from '../utils/finance';
import { formatMoneyAmount, findClubByQuery } from '../utils/clubService';
import { getItemForCurrentSave, setItemForCurrentSave, wipeGameSave, wipeAllGameSaves, setActiveGameSeed, clearStorageCache, getGlobalStorageItem, setGlobalStorageItem } from '../utils/saveManager';
import { flushStorageNow } from '../platform/storageFactory';
import { clearBlockedMatchesCache } from '../utils/blockedMatchesManager';
import {
  FinancialLogEntry,
  RoundFinancialSummary,
  calculateRoundFinances
} from '../services/financialEngine';
import {
  getClubTreasury,
  getClubFinancialLogs,
  creditClubTreasury,
  debitClubTreasury,
  applyRoundFinances,
  initializeClubTreasury
} from '../services/treasuryService';
import { validateAndSyncAllCompetitionPrizes, PrizeValidationReport } from '../services/prizeValidationEngine';
import { RoundFinancialSummaryModal } from '../components/common/RoundFinancialSummaryModal';
import { processMatchRound, recordSingleMatchResult, serializeRecordedResults } from '../services/matchOrchestrator';
import { processSeasonTransition } from '../services/seasonOrchestrator';

function parseRecordedResults(rawStr: string): Record<string, RecordedMatchResult> {
  try {
    const parsed = JSON.parse(rawStr);
    if (parsed && typeof parsed === 'object') {
      const res: Record<string, RecordedMatchResult> = {};
      Object.keys(parsed).forEach(key => {
        const val = parsed[key];
        if (typeof val === 'string') {
          const parts = val.split('-');
          res[key] = {
            homeScore: parseInt(parts[0], 10) || 0,
            awayScore: parseInt(parts[1], 10) || 0
          };
        } else if (val && typeof val === 'object') {
          res[key] = {
            homeScore: typeof val.homeScore === 'number' ? val.homeScore : 0,
            awayScore: typeof val.awayScore === 'number' ? val.awayScore : 0,
            goalEvents: Array.isArray(val.goalEvents) ? val.goalEvents : undefined
          };
        }
      });
      return res;
    }
  } catch {}
  return {};
}

interface NavigationContextType {
  viewingLeagueId: string | null;
  setViewingLeagueId: (id: string | null) => void;
  viewingClubId: string | null;
  setViewingClubId: (id: string | null) => void;
  viewingClub: ClubProfile;
  currentView: AppView;
  setCurrentView: (view: AppView) => void;
  activeScreen: ScreenId;
  setActiveScreen: (screen: ScreenId) => void;
  selectedClub: ClubProfile;
  setSelectedClub: React.Dispatch<React.SetStateAction<ClubProfile>>;
  allClubs: ClubProfile[];
  allClubsState: ClubProfile[];
  gridMenuItems: GridMenuItem[];
  openModule: (screenId: ScreenId) => void;
  backToHub: () => void;
  startNewGame: (club?: ClubProfile) => void;
  continueGame: () => void;
  hasSavedGame: boolean;
  gameDate: string;
  gameRound: number;
  seasonYear: number;
  tournamentType: TournamentType;
  seasonHistory: SeasonHistoryEntry[];
  gameSeed: number;
  recordedResults: Record<string, RecordedMatchResult>;
  recordMatchResult: (matchId: string, homeScore: number, awayScore: number, matchState?: MatchState) => void;
  getTournamentTitle: (leagueId?: string) => string;
  getNextTournamentTitle: (leagueId?: string) => string;

  // Financial Engine
  treasuryBalanceUSD: number;
  financialLogs: FinancialLogEntry[];
  latestRoundSummary: RoundFinancialSummary | null;
  latestProgressionReport: ProgressionReport | null;
  showFinancialSummaryModal: boolean;
  closeFinancialSummaryModal: () => void;
  deductFromTreasury: (amountUSD: number, description: string) => boolean;
  addToTreasury: (amountUSD: number, description: string) => void;
  runPrizeValidationRoutine: () => PrizeValidationReport;
  refreshClubState: () => void;

  // Club Detail Modal Inspection
  inspectedClub: ClubProfile | null;
  inspectedClubInitialTab: 'plantilla' | 'finanzas' | 'informacion' | 'calendario';
  inspectClub: (clubInput: string | ClubProfile | null | undefined, initialTab?: 'plantilla' | 'finanzas' | 'informacion' | 'calendario') => void;
  closeInspectedClub: () => void;

  advanceRound: (
    maxRoundsLimit?: number,
    nextMatch?: ScheduledMatch,
    matchResult?: RecordedMatchResult,
    customTicketPriceUSD?: number
  ) => void;
  advanceToNextSeason: (
    champion?: ClubProfile,
    runnerUp?: ClubProfile | null,
    leagueId?: string,
    leagueName?: string,
    countryFlag?: string
  ) => void;
  resetAllToCleanGame: () => void;
}

const NavigationContext = createContext<NavigationContextType | undefined>(undefined);

export const NavigationProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currentView, setCurrentView] = useState<AppView>('start-menu');
  const [activeScreen, setActiveScreen] = useState<ScreenId>('plantilla');
  const [selectedClub, setSelectedClub] = useState<ClubProfile>(() => {
    try {
      const savedClubId = getGlobalStorageItem('cm_saved_club');
      let base = CENTRAL_CLUBS[0];
      if (savedClubId) {
        const found = ALL_DATABASE_CLUBS.find(c => c.id === savedClubId);
        if (found) base = found;
      }
      const cloned = JSON.parse(JSON.stringify(base));
      const currentTreasury = getClubTreasury(cloned.id, cloned.budgetFormatted);
      cloned.budgetFormatted = formatMoneyAmount(currentTreasury, cloned.leagueId);
      return cloned;
    } catch {
      return CENTRAL_CLUBS[0];
    }
  });
  const [viewingLeagueId, setViewingLeagueId] = useState<string | null>(null);
  const [viewingClubId, setViewingClubId] = useState<string | null>(null);
  const [inspectedClub, setInspectedClub] = useState<ClubProfile | null>(null);
  const [inspectedClubInitialTab, setInspectedClubInitialTab] = useState<'plantilla' | 'finanzas' | 'informacion' | 'calendario'>('plantilla');

  const inspectClub = React.useCallback((
    clubInput: string | ClubProfile | null | undefined,
    initialTab: 'plantilla' | 'finanzas' | 'informacion' | 'calendario' = 'plantilla'
  ) => {
    if (!clubInput) return;
    const found = findClubByQuery(clubInput);
    if (found) {
      setInspectedClub(found);
      setInspectedClubInitialTab(initialTab);
    }
  }, []);

  const closeInspectedClub = React.useCallback(() => {
    setInspectedClub(null);
  }, []);
  const [allClubsState, setAllClubsState] = useState<ClubProfile[]>(() => {
    try {
      return JSON.parse(JSON.stringify(ALL_DATABASE_CLUBS));
    } catch {
      return ALL_DATABASE_CLUBS;
    }
  });
  const viewingClub = React.useMemo(() => allClubsState.find(c => c.id === viewingClubId) || selectedClub, [viewingClubId, selectedClub, allClubsState]);
  const [hasSavedGame, setHasSavedGame] = useState<boolean>(() => {
    try {
      return Boolean(getGlobalStorageItem('cm_saved_club') && getGlobalStorageItem('cm_game_seed'));
    } catch {
      return false;
    }
  });
  const [gameRound, setGameRound] = useState<number>(1);
  const [seasonYear, setSeasonYear] = useState<number>(2026);
  const [tournamentType, setTournamentType] = useState<TournamentType>('Apertura');
  const [seasonHistory, setSeasonHistory] = useState<SeasonHistoryEntry[]>([]);
  const [gameSeed, setGameSeed] = useState<number>(() => {
    const saved = getGlobalStorageItem('cm_game_seed');
    return saved ? parseInt(saved, 10) : Date.now();
  });
  const [recordedResults, setRecordedResults] = useState<Record<string, RecordedMatchResult>>(() => {
    const saved = getItemForCurrentSave('recorded_results');
    return saved ? parseRecordedResults(saved) : {};
  });

  // Dynamic Financial Engine State
  const [treasuryBalanceUSD, setTreasuryBalanceUSD] = useState<number>(() => {
    return getClubTreasury(selectedClub.id, selectedClub.budgetFormatted);
  });

  const [financialLogs, setFinancialLogs] = useState<FinancialLogEntry[]>(() => {
    return getClubFinancialLogs(selectedClub.id);
  });

  const [latestRoundSummary, setLatestRoundSummary] = useState<RoundFinancialSummary | null>(null);
  const [latestProgressionReport, setLatestProgressionReport] = useState<ProgressionReport | null>(null);
  const [latestCompletedMatchState, setLatestCompletedMatchState] = useState<MatchState | undefined>(undefined);
  const [showFinancialSummaryModal, setShowFinancialSummaryModal] = useState<boolean>(false);
  const gameDateRef = React.useRef<string>('');

  const updateClubBudgetState = React.useCallback((newTreasuryUSD: number) => {
    setTreasuryBalanceUSD(newTreasuryUSD);
    const newFormatted = formatMoneyAmount(newTreasuryUSD, selectedClub.leagueId);
    setSelectedClub(prev => ({
      ...prev,
      budgetFormatted: newFormatted
    }));
    setAllClubsState(prev => prev.map(c => c.id === selectedClub.id ? { ...c, budgetFormatted: newFormatted } : c));
  }, [selectedClub.id, selectedClub.leagueId]);

  const addToTreasury = React.useCallback((amountUSD: number, description: string) => {
    const result = creditClubTreasury({
      clubId: selectedClub.id,
      amountUSD,
      description,
      round: gameRound,
      date: gameDateRef.current,
      applyAntiInflationTax: true,
      leagueId: selectedClub.leagueId
    });

    if (result.success) {
      updateClubBudgetState(result.newBalanceUSD);
      setFinancialLogs(getClubFinancialLogs(selectedClub.id));
      return true;
    }
    return false;
  }, [selectedClub.id, selectedClub.leagueId, gameRound, updateClubBudgetState]);

  // Sync treasury balance and logs when active club changes
  useEffect(() => {
    const activeTreasury = getClubTreasury(selectedClub.id, selectedClub.budgetFormatted);
    setTreasuryBalanceUSD(activeTreasury);
    const newFormatted = formatMoneyAmount(activeTreasury, selectedClub.leagueId);
    if (selectedClub.budgetFormatted !== newFormatted) {
      setSelectedClub(prev => ({
        ...prev,
        budgetFormatted: newFormatted
      }));
    }

    setFinancialLogs(getClubFinancialLogs(selectedClub.id));

    // Automatically check and credit any uncredited cup prizes (e.g. participation bonus, match bonuses)
    const cupsToCheck = ['copa_centroamericana', 'concacaf_champions_cup', `copa_${selectedClub.leagueId}`];
    let hasAwardedAnyPrize = false;
    cupsToCheck.forEach(cupId => {
      try {
        const prizes = syncAndAwardCupPrizesForUser(cupId, gameSeed, selectedClub.id);
        if (prizes && prizes.length > 0) {
          hasAwardedAnyPrize = true;
        }
      } catch (err) {
        console.error(`[NavigationContext] Error syncing cup prizes for ${cupId}:`, err);
      }
    });

    if (hasAwardedAnyPrize) {
      const freshTreasury = getClubTreasury(selectedClub.id);
      setTreasuryBalanceUSD(freshTreasury);
      setFinancialLogs(getClubFinancialLogs(selectedClub.id));
    }
  }, [selectedClub.id, gameSeed]);

  const runPrizeValidationRoutine = React.useCallback((): PrizeValidationReport => {
    const report = validateAndSyncAllCompetitionPrizes();
    setTreasuryBalanceUSD(getClubTreasury(selectedClub.id));
    setFinancialLogs(getClubFinancialLogs(selectedClub.id));
    return report;
  }, [selectedClub.id]);

  const deductFromTreasury = React.useCallback((amountUSD: number, description: string): boolean => {
    if (amountUSD < 0) {
      const result = creditClubTreasury({
        clubId: selectedClub.id,
        amountUSD: Math.abs(amountUSD),
        description,
        round: gameRound,
        date: gameDateRef.current,
        applyAntiInflationTax: true,
        leagueId: selectedClub.leagueId
      });
      if (result.success) {
        updateClubBudgetState(result.newBalanceUSD);
        setFinancialLogs(getClubFinancialLogs(selectedClub.id));
        return true;
      }
      return false;
    }

    const result = debitClubTreasury({
      clubId: selectedClub.id,
      amountUSD,
      description,
      round: gameRound,
      date: gameDateRef.current
    });

    if (result.success) {
      updateClubBudgetState(result.newBalanceUSD);
      setFinancialLogs(getClubFinancialLogs(selectedClub.id));
      return true;
    }
    return false;
  }, [selectedClub.id, selectedClub.leagueId, gameRound, updateClubBudgetState]);

  const refreshClubState = React.useCallback(() => {
    setSelectedClub(prev => ({ ...prev }));
  }, []);

  const closeFinancialSummaryModal = React.useCallback(() => {
    setShowFinancialSummaryModal(false);
  }, []);

  const recordMatchResult = React.useCallback((matchId: string, homeScore: number, awayScore: number, matchState?: MatchState) => {
    const freshRecorded = recordSingleMatchResult(matchId, homeScore, awayScore, matchState, selectedClub, gameSeed);
    setRecordedResults(freshRecorded);
    setTreasuryBalanceUSD(getClubTreasury(selectedClub.id));
    setFinancialLogs(getClubFinancialLogs(selectedClub.id));
    if (matchState) {
      setLatestCompletedMatchState(matchState);
    }
  }, [selectedClub, gameSeed]);

  const getTournamentTitle = React.useCallback((leagueId?: string): string => {
    const targetLeagueId = leagueId || selectedClub.leagueId;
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
  }, [selectedClub.leagueId, tournamentType, seasonYear]);

  const getNextTournamentTitle = React.useCallback((leagueId?: string): string => {
    const targetLeagueId = leagueId || selectedClub.leagueId;
    const rules = ALL_TOURNAMENT_RULES[targetLeagueId];
    if (rules?.format === 'apertura_clausura') {
      if (tournamentType === 'Apertura') {
        return `Torneo Clausura ${seasonYear + 1}`;
      } else {
        return `Torneo Apertura ${seasonYear + 1}`;
      }
    }
    return `Temporada ${seasonYear + 1}`;
  }, [selectedClub.leagueId, tournamentType, seasonYear]);

  const formatDateForRound = React.useCallback((round: number, year: number = seasonYear, tType: TournamentType = tournamentType): string => {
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
  }, [seasonYear, tournamentType]);

  const [gameDate, setGameDate] = useState<string>(formatDateForRound(1, 2026, 'Apertura'));
  gameDateRef.current = gameDate;

  // Load saved preference & history
  useEffect(() => {
    try {
      const savedClubId = getGlobalStorageItem('cm_saved_club');
      if (savedClubId) {
        const found = ALL_DATABASE_CLUBS.find(c => c.id === savedClubId);
        if (found) {
          const clubToSet = JSON.parse(JSON.stringify(found));
          const persistedTreasury = getClubTreasury(clubToSet.id, clubToSet.budgetFormatted);
          clubToSet.budgetFormatted = formatMoneyAmount(persistedTreasury, clubToSet.leagueId);
          setSelectedClub(clubToSet);
          setTreasuryBalanceUSD(persistedTreasury);
          setFinancialLogs(getClubFinancialLogs(clubToSet.id));
          setHasSavedGame(true);
        }
      }

      const savedRound = getItemForCurrentSave('game_round');
      if (savedRound) {
        const r = parseInt(savedRound, 10);
        if (!isNaN(r) && r >= 1) {
          setGameRound(r);
        }
      }

      const savedType = getGlobalStorageItem('cm_tournament_type') as TournamentType;
      if (savedType === 'Apertura' || savedType === 'Clausura' || savedType === 'Anual') {
        setTournamentType(savedType);
      }

      const savedYear = getGlobalStorageItem('cm_season_year');
      if (savedYear) {
        const yr = parseInt(savedYear, 10);
        if (!isNaN(yr)) {
          setSeasonYear(yr);
          const rToUse = savedRound ? (parseInt(savedRound, 10) || 1) : 1;
          setGameDate(formatDateForRound(rToUse, yr, savedType || 'Apertura'));
        }
      }

      const savedHistory = getItemForCurrentSave('season_history');
      if (savedHistory) {
        const parsed = JSON.parse(savedHistory);
        if (Array.isArray(parsed)) {
          setSeasonHistory(parsed);
        }
      }

      const savedTitles = getItemForCurrentSave('club_titles');
      if (savedTitles) {
        const titlesMap: Record<string, number> = JSON.parse(savedTitles);
        setAllClubsState(prev => prev.map(c => {
          if (titlesMap[c.id] !== undefined) {
            return { ...c, titles: titlesMap[c.id] };
          }
          return c;
        }));
      }
    } catch {
      // ignore
    }
  }, []);

  const openModule = React.useCallback((screenId: ScreenId) => {
    setActiveScreen(screenId);
    setCurrentView('module-view');
  }, []);

  const backToHub = React.useCallback(() => {
    setCurrentView('game-hub');
  }, []);

  const startNewGame = React.useCallback((club?: ClubProfile) => {
    const targetClubId = (club && club.id) || selectedClub.id;
    // Always clone directly from the pristine ALL_DATABASE_CLUBS
    const cleanSourceClub = ALL_DATABASE_CLUBS.find(c => c.id === targetClubId) || ALL_DATABASE_CLUBS[0];
    const clubToUse: ClubProfile = JSON.parse(JSON.stringify(cleanSourceClub));
    const newSeed = Date.now();

    // Set the new game seed FIRST so all saveManager calls use the new unique seed
    const newSeedStr = newSeed.toString();
    setGlobalStorageItem('cm_game_seed', newSeedStr);
    setActiveGameSeed(newSeedStr);
    setGameSeed(newSeed);

    // Deep clean any prior entries for this seed
    wipeGameSave(newSeedStr);
    clearStorageCache();
    clearScheduleCache();
    clearRosterMemoryCache();
    clearCupEngineMemoryCache();
    clearBlockedMatchesCache();

    setSelectedClub(clubToUse);
    setGameRound(1);
    setSeasonYear(2026);
    
    const rules = ALL_TOURNAMENT_RULES[clubToUse.leagueId];
    const initialType: TournamentType = rules?.format === 'apertura_clausura' ? 'Apertura' : 'Anual';
    setTournamentType(initialType);
    setGameDate(formatDateForRound(1, 2026, initialType));

    // Completely reset season history, treasury, player stats, cup states, and club structures
    clearScheduleCache();
    clearRosterMemoryCache();
    clearCupEngineMemoryCache();
    setSeasonHistory([]);
    setRecordedResults({});
    setAllClubsState(JSON.parse(JSON.stringify(ALL_DATABASE_CLUBS)));

    resetStoredPlayerStats();
    resetAllCupTournaments(newSeed);

    const baseTreasury = parseFormattedCurrency(clubToUse.budgetFormatted);
    const formattedBudget = formatMoneyAmount(baseTreasury, clubToUse.leagueId);
    setSelectedClub({
      ...clubToUse,
      budgetFormatted: formattedBudget
    });
    setTreasuryBalanceUSD(baseTreasury);
    setFinancialLogs([]);
    setLatestRoundSummary(null);
    setLatestProgressionReport(null);
    setLatestCompletedMatchState(undefined);

    try {
      setGlobalStorageItem('cm_saved_club', clubToUse.id);
      setGlobalStorageItem('cm_season_year', '2026');
      setGlobalStorageItem('cm_tournament_type', initialType);

      initializeClubTreasury(clubToUse.id, baseTreasury, true);
      setItemForCurrentSave('game_round', '1');
      setItemForCurrentSave('season_history', JSON.stringify([]));
      setItemForCurrentSave('recorded_results', JSON.stringify({}));
      setItemForCurrentSave(`payroll_logs_${clubToUse.id}`, JSON.stringify([]));
    } catch {
      // ignore
    }
    setHasSavedGame(true);
    setCurrentView('game-hub');
    void flushStorageNow().catch(err => {
      console.error('[NavigationContext] Flush tras startNewGame falló:', err);
    });
  }, [selectedClub.id, formatDateForRound]);

  const resetAllToCleanGame = React.useCallback(() => {
    wipeAllGameSaves();
    clearStorageCache();
    clearScheduleCache();
    clearRosterMemoryCache();
    clearCupEngineMemoryCache();
    clearBlockedMatchesCache();
    setHasSavedGame(false);
    const defaultClub = JSON.parse(JSON.stringify(CENTRAL_CLUBS[0]));
    const newSeed = Date.now();
    const newSeedStr = newSeed.toString();
    // Update active game seed BEFORE writing any clean state (treasury, stats, cups)
    setGlobalStorageItem('cm_game_seed', newSeedStr);
    setActiveGameSeed(newSeedStr);
    setGameSeed(newSeed);

    setSelectedClub(defaultClub);
    setViewingClubId(null);
    setViewingLeagueId(null);
    setGameRound(1);
    setSeasonYear(2026);
    setTournamentType('Apertura');
    setGameDate(formatDateForRound(1, 2026, 'Apertura'));
    setSeasonHistory([]);
    setRecordedResults({});
    setAllClubsState(JSON.parse(JSON.stringify(ALL_DATABASE_CLUBS)));
    resetStoredPlayerStats();
    resetAllCupTournaments(newSeed);
    const defaultTreasury = parseFormattedCurrency(defaultClub.budgetFormatted);
    setTreasuryBalanceUSD(defaultTreasury);
    initializeClubTreasury(defaultClub.id, defaultTreasury, true);
    setFinancialLogs([]);
    setLatestRoundSummary(null);
    setLatestProgressionReport(null);
    setLatestCompletedMatchState(undefined);
    setCurrentView('start-menu');
    void flushStorageNow().catch(err => {
      console.error('[NavigationContext] Flush tras resetAllToCleanGame falló:', err);
    });
  }, [formatDateForRound]);

  const continueGame = React.useCallback(() => {
    setCurrentView('game-hub');
  }, []);

  const advanceRound = React.useCallback((
    maxRoundsLimit?: number,
    nextMatch?: ScheduledMatch,
    matchResult?: RecordedMatchResult,
    customTicketPriceUSD?: number
  ) => {
    const result = processMatchRound({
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
    });

    if (result.aborted) {
      return;
    }

    setTreasuryBalanceUSD(result.updatedTreasuryUSD);
    if (result.roundSummary) {
      setLatestRoundSummary(result.roundSummary);
      setShowFinancialSummaryModal(true);
    }
    setFinancialLogs(result.financialLogs);
    setRecordedResults(result.updatedRecordedResults);
    if (result.progressionReport) {
      setLatestProgressionReport(result.progressionReport);
    }
    setLatestCompletedMatchState(undefined);
    refreshClubState();

    setGameRound(result.nextRound);
    setGameDate(result.nextGameDate);
    void flushStorageNow().catch(err => {
      console.error('[NavigationContext] Flush tras advanceRound falló:', err);
    });
  }, [selectedClub, gameRound, seasonYear, tournamentType, gameSeed, gameDate, treasuryBalanceUSD, recordedResults, latestCompletedMatchState, refreshClubState]);

  const advanceToNextSeason = React.useCallback((
    champion?: ClubProfile,
    runnerUp?: ClubProfile | null,
    leagueId?: string,
    leagueName?: string,
    countryFlag?: string
  ) => {
    const result = processSeasonTransition({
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
    });

    setSeasonHistory(result.updatedSeasonHistory);
    setAllClubsState(result.updatedAllClubsState);
    setSelectedClub(result.updatedSelectedClub);
    setSeasonYear(result.nextYear);
    setTournamentType(result.nextType);
    setGameRound(result.nextRound);
    setGameDate(result.nextGameDate);
    setRecordedResults(result.updatedRecordedResults);
    setFinancialLogs(result.updatedFinancialLogs);
    setTreasuryBalanceUSD(result.updatedTreasuryUSD);
    void flushStorageNow().catch(err => {
      console.error('[NavigationContext] Flush tras advanceToNextSeason falló:', err);
    });
  }, [selectedClub, allClubsState, seasonYear, tournamentType, gameSeed, gameDate, gameRound, recordedResults, seasonHistory]);

  const dynamicGridMenuItems = React.useMemo(() => {
    const leagueId = selectedClub.leagueId;
    let activeIntCompsCount = 0;
    if (['costarica', 'guatemala', 'honduras', 'panama', 'elsalvador', 'nicaragua', 'belize'].includes(leagueId)) {
      activeIntCompsCount = 1; // Copa Centroamericana
    } else if (['mexico', 'usa'].includes(leagueId)) {
      activeIntCompsCount = 1; // Leagues Cup
    } else if (['canada'].includes(leagueId)) {
      activeIntCompsCount = 1; // Concacaf Champions Cup
    } else if (['argentina'].includes(leagueId)) {
      activeIntCompsCount = 1; // Copa Libertadores
    } else if (['spain'].includes(leagueId)) {
      activeIntCompsCount = 1; // UEFA Champions League
    }

    const activeCupsCount = 1 + activeIntCompsCount;

    return GRID_MENU_ITEMS.map(item => {
      if (item.id === 'copas') {
        return {
          ...item,
          badge: `${activeCupsCount}`
        };
      }
      if (item.id === 'calendario') {
        return {
          ...item,
          badge: `Sem. ${gameRound}`
        };
      }
      return item;
    });
  }, [selectedClub.leagueId, gameRound]);

  const contextValue = React.useMemo(() => ({
    currentView,
    setCurrentView,
    activeScreen,
    setActiveScreen,
    selectedClub,
    setSelectedClub,
    allClubs: allClubsState,
    allClubsState,
    gridMenuItems: dynamicGridMenuItems,
    viewingLeagueId,
    setViewingLeagueId,
    viewingClubId,
    setViewingClubId,
    viewingClub,
    openModule,
    backToHub,
    startNewGame,
    continueGame,
    hasSavedGame,
    gameDate,
    gameRound,
    seasonYear,
    tournamentType,
    seasonHistory,
    gameSeed,
    recordedResults,
    recordMatchResult,
    getTournamentTitle,
    getNextTournamentTitle,
    treasuryBalanceUSD,
    financialLogs,
    latestRoundSummary,
    latestProgressionReport,
    showFinancialSummaryModal,
    closeFinancialSummaryModal,
    deductFromTreasury,
    addToTreasury,
    runPrizeValidationRoutine,
    refreshClubState,
    advanceRound,
    advanceToNextSeason,
    resetAllToCleanGame,
    inspectedClub,
    inspectedClubInitialTab,
    inspectClub,
    closeInspectedClub
  }), [
    currentView,
    activeScreen,
    selectedClub,
    allClubsState,
    dynamicGridMenuItems,
    viewingLeagueId,
    viewingClubId,
    viewingClub,
    openModule,
    backToHub,
    startNewGame,
    continueGame,
    hasSavedGame,
    gameDate,
    gameRound,
    seasonYear,
    tournamentType,
    seasonHistory,
    gameSeed,
    recordedResults,
    recordMatchResult,
    getTournamentTitle,
    getNextTournamentTitle,
    treasuryBalanceUSD,
    financialLogs,
    latestRoundSummary,
    latestProgressionReport,
    showFinancialSummaryModal,
    closeFinancialSummaryModal,
    deductFromTreasury,
    addToTreasury,
    runPrizeValidationRoutine,
    refreshClubState,
    advanceRound,
    advanceToNextSeason,
    resetAllToCleanGame,
    inspectedClub,
    inspectedClubInitialTab,
    inspectClub,
    closeInspectedClub
  ]);

  return (
    <NavigationContext.Provider value={contextValue}>
      {children}
      {showFinancialSummaryModal && latestRoundSummary && (
        <RoundFinancialSummaryModal
          summary={latestRoundSummary}
          club={selectedClub}
          progressionReport={latestProgressionReport}
          onClose={closeFinancialSummaryModal}
        />
      )}
    </NavigationContext.Provider>
  );
};

export const useNavigation = (): NavigationContextType => {
  const context = useContext(NavigationContext);
  if (!context) {
    throw new Error('useNavigation debe ser utilizado dentro de un NavigationProvider');
  }
  return context;
};
