import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { AppView, ScreenId, ClubProfile, GridMenuItem, SeasonHistoryEntry, TournamentType, MatchState, ScheduledMatch } from '../types';
import { CENTRAL_CLUBS, GRID_MENU_ITEMS, ALL_TOURNAMENT_RULES, ALL_DATABASE_CLUBS } from '../data/clubs';

import { getTotalSeasonRounds } from '../utils/playoffEngine';
import { generateLeagueSchedule, generateScore, clearScheduleCache } from '../utils/scheduleGenerator';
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
import { getItemForCurrentSave, setItemForCurrentSave, wipeGameSave, wipeAllGameSaves } from '../utils/saveManager';
import {
  FinancialLogEntry,
  RoundFinancialSummary,
  calculateRoundFinances
} from '../services/financialEngine';
import { validateAndSyncAllCompetitionPrizes, PrizeValidationReport } from '../services/prizeValidationEngine';
import { RoundFinancialSummaryModal } from '../components/common/RoundFinancialSummaryModal';

function parseRecordedResults(rawStr: string): Record<string, { homeScore: number; awayScore: number }> {
  try {
    const parsed = JSON.parse(rawStr);
    if (parsed && typeof parsed === 'object') {
      const res: Record<string, { homeScore: number; awayScore: number }> = {};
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
            awayScore: typeof val.awayScore === 'number' ? val.awayScore : 0
          };
        }
      });
      return res;
    }
  } catch {}
  return {};
}

function serializeRecordedResults(results: Record<string, { homeScore: number; awayScore: number }>): string {
  const compact: Record<string, string> = {};
  Object.keys(results).forEach(key => {
    const r = results[key];
    if (r) {
      compact[key] = `${r.homeScore}-${r.awayScore}`;
    }
  });
  return JSON.stringify(compact);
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
  setSelectedClub: (club: ClubProfile) => void;
  allClubs: ClubProfile[];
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
  recordedResults: Record<string, { homeScore: number; awayScore: number }>;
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
    matchResult?: { homeScore: number; awayScore: number },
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
      return JSON.parse(JSON.stringify(CENTRAL_CLUBS[0]));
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
      return Boolean(localStorage.getItem('cm_saved_club') && localStorage.getItem('cm_game_seed'));
    } catch {
      return false;
    }
  });
  const [gameRound, setGameRound] = useState<number>(1);
  const [seasonYear, setSeasonYear] = useState<number>(2026);
  const [tournamentType, setTournamentType] = useState<TournamentType>('Apertura');
  const [seasonHistory, setSeasonHistory] = useState<SeasonHistoryEntry[]>([]);
  const [gameSeed, setGameSeed] = useState<number>(() => {
    const saved = localStorage.getItem('cm_game_seed');
    return saved ? parseInt(saved, 10) : Date.now();
  });
  const [recordedResults, setRecordedResults] = useState<Record<string, { homeScore: number; awayScore: number }>>(() => {
    const saved = getItemForCurrentSave('recorded_results');
    return saved ? parseRecordedResults(saved) : {};
  });

  // Dynamic Financial Engine State
  const [treasuryBalanceUSD, setTreasuryBalanceUSD] = useState<number>(() => {
    const saved = getItemForCurrentSave(`treasury_${selectedClub.id}`);
    if (saved) {
      const parsed = parseInt(saved, 10);
      if (!isNaN(parsed)) return parsed;
    }
    return parseFormattedCurrency(selectedClub.budgetFormatted);
  });

  const [financialLogs, setFinancialLogs] = useState<FinancialLogEntry[]>(() => {
    const saved = getItemForCurrentSave(`financial_logs_${selectedClub.id}`);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const cleaned = parsed.filter((l: any) => !l.description || !l.description.toLowerCase().includes('audit. correccion'));
          if (cleaned.length !== parsed.length) {
            setItemForCurrentSave(`financial_logs_${selectedClub.id}`, JSON.stringify(cleaned));
          }
          return cleaned;
        }
      } catch {}
    }
    return [];
  });

  const [latestRoundSummary, setLatestRoundSummary] = useState<RoundFinancialSummary | null>(null);
  const [latestProgressionReport, setLatestProgressionReport] = useState<ProgressionReport | null>(null);
  const [latestCompletedMatchState, setLatestCompletedMatchState] = useState<MatchState | undefined>(undefined);
  const [showFinancialSummaryModal, setShowFinancialSummaryModal] = useState<boolean>(false);

  const updateClubBudgetState = (newTreasuryUSD: number) => {
    setTreasuryBalanceUSD(newTreasuryUSD);
    const newFormatted = formatMoneyAmount(newTreasuryUSD, selectedClub.leagueId);
    setSelectedClub(prev => ({
      ...prev,
      budgetFormatted: newFormatted
    }));
    try {
      setItemForCurrentSave(`treasury_${selectedClub.id}`, newTreasuryUSD.toString());
    } catch {}
  };

  const addToTreasury = (amountUSD: number, description: string) => {
    // Read the absolute latest value from localStorage if available, to avoid stale state in synchronous loops
    const savedTreasury = getItemForCurrentSave(`treasury_${selectedClub.id}`);
    const currentBalance = savedTreasury ? parseInt(savedTreasury, 10) : treasuryBalanceUSD;
    const activeBalance = isNaN(currentBalance) ? treasuryBalanceUSD : currentBalance;

    const rawBalance = activeBalance + amountUSD;
    const tierLimits = getTierBudgetLimits(selectedClub.leagueId);
    const stabilization = applyProgressiveAntiInflationTax(rawBalance, tierLimits);
    const newBalance = stabilization.finalTreasuryUSD;
    
    updateClubBudgetState(newBalance);

    const descLower = description.toLowerCase();
    const category = descLower.includes('patrocinio') || descLower.includes('sponsor') || descLower.includes('marca')
      ? 'TV y Sponsors'
      : descLower.includes('premio') || descLower.includes('copa') || descLower.includes('torneo') || descLower.includes('clasific') || descLower.includes('campeón') || descLower.includes('subcampeón') || descLower.includes('fase') || descLower.includes('bonus') || descLower.includes('🏆') || descLower.includes('🥈')
      ? 'Premios de competición'
      : descLower.includes('taquilla') || descLower.includes('entradas') || descLower.includes('partido')
      ? 'Taquilla'
      : 'Traspaso';

    const logEntry: FinancialLogEntry = {
      id: `fin_log_${Date.now()}_${Math.random()}`,
      round: gameRound,
      date: gameDate,
      type: 'income',
      category,
      description,
      amountUSD,
      balanceAfterUSD: newBalance
    };

    setFinancialLogs(prev => {
      const logsToAdd = [logEntry];
      if (stabilization.taxDeductedUSD > 0) {
        logsToAdd.push({
          id: `fin_log_${Date.now() + 1}_${Math.random()}`,
          round: gameRound,
          date: gameDate,
          type: 'expense',
          category: 'Traspaso',
          description: `⚖️ Impuesto Antinflación / Sostenibilidad Financiera (${stabilization.taxDeductedUSD > 0 ? 'Aplicado' : ''})`,
          amountUSD: stabilization.taxDeductedUSD,
          balanceAfterUSD: newBalance
        });
      }
      const updated = [...logsToAdd, ...prev].slice(0, 100);
      try {
        setItemForCurrentSave(`financial_logs_${selectedClub.id}`, JSON.stringify(updated));
      } catch {}
      return updated;
    });

    return true;
  };

  // Sync treasury balance and logs when active club changes
  useEffect(() => {
    const savedTreasury = getItemForCurrentSave(`treasury_${selectedClub.id}`);
    let activeTreasury = parseFormattedCurrency(selectedClub.budgetFormatted);
    if (savedTreasury) {
      const parsed = parseInt(savedTreasury, 10);
      if (!isNaN(parsed)) {
        activeTreasury = parsed;
      }
    }
    setTreasuryBalanceUSD(activeTreasury);
    const newFormatted = formatMoneyAmount(activeTreasury, selectedClub.leagueId);
    if (selectedClub.budgetFormatted !== newFormatted) {
      setSelectedClub(prev => ({
        ...prev,
        budgetFormatted: newFormatted
      }));
    }

    const savedLogs = getItemForCurrentSave(`financial_logs_${selectedClub.id}`);
    if (savedLogs) {
      try {
        setFinancialLogs(JSON.parse(savedLogs));
      } catch {
        setFinancialLogs([]);
      }
    } else {
      setFinancialLogs([]);
    }

    // Automatically check and credit any uncredited cup prizes (e.g. participation bonus, match bonuses)
    const gameSeed = localHashString(selectedClub.id);
    const cupsToCheck = ['copa_centroamericana', 'concacaf_champions_cup', `copa_${selectedClub.leagueId}`];
    let hasAwardedAnyPrize = false;
    cupsToCheck.forEach(cupId => {
      try {
        const prizes = syncAndAwardCupPrizesForUser(cupId, gameSeed, selectedClub.id);
        if (prizes && prizes.length > 0) {
          hasAwardedAnyPrize = true;
        }
      } catch {}
    });

    if (hasAwardedAnyPrize) {
      const freshTreasury = getItemForCurrentSave(`treasury_${selectedClub.id}`);
      if (freshTreasury) {
        const p = parseInt(freshTreasury, 10);
        if (!isNaN(p)) setTreasuryBalanceUSD(p);
      }
      const freshLogs = getItemForCurrentSave(`financial_logs_${selectedClub.id}`);
      if (freshLogs) {
        try { setFinancialLogs(JSON.parse(freshLogs)); } catch {}
      }
    }
  }, [selectedClub.id]);

  const runPrizeValidationRoutine = (): PrizeValidationReport => {
    const report = validateAndSyncAllCompetitionPrizes();
    const savedTreasuryPost = getItemForCurrentSave(`treasury_${selectedClub.id}`);
    if (savedTreasuryPost) {
      const val = parseInt(savedTreasuryPost, 10);
      if (!isNaN(val)) setTreasuryBalanceUSD(val);
    }
    const savedLogsPost = getItemForCurrentSave(`financial_logs_${selectedClub.id}`);
    if (savedLogsPost) {
      try { setFinancialLogs(JSON.parse(savedLogsPost)); } catch {}
    }
    return report;
  };

  const deductFromTreasury = (amountUSD: number, description: string): boolean => {
    // Read the absolute latest value from localStorage if available, to avoid stale state in synchronous loops
    const savedTreasury = getItemForCurrentSave(`treasury_${selectedClub.id}`);
    const currentBalance = savedTreasury ? parseInt(savedTreasury, 10) : treasuryBalanceUSD;
    const activeBalance = isNaN(currentBalance) ? treasuryBalanceUSD : currentBalance;

    const isSale = amountUSD < 0;
    if (!isSale && activeBalance < amountUSD) {
      return false; // insufficient funds
    }
    const newBalance = activeBalance - amountUSD;
    updateClubBudgetState(newBalance);

    const logEntry: FinancialLogEntry = {
      id: `fin_log_${Date.now()}_${Math.random()}`,
      round: gameRound,
      date: gameDate,
      type: isSale ? 'income' : 'expense',
      category: 'Traspaso',
      description,
      amountUSD: Math.abs(amountUSD),
      balanceAfterUSD: newBalance
    };

    setFinancialLogs(prev => {
      const updated = [logEntry, ...prev].slice(0, 100);
      try {
        setItemForCurrentSave(`financial_logs_${selectedClub.id}`, JSON.stringify(updated));
      } catch {}
      return updated;
    });

    return true;
  };

  const refreshClubState = () => {
    setSelectedClub(prev => ({ ...prev }));
  };

  const closeFinancialSummaryModal = () => {
    setShowFinancialSummaryModal(false);
  };

  const recordMatchResult = (matchId: string, homeScore: number, awayScore: number, matchState?: MatchState) => {
    const currentInStorage = getSavedRecordedResults();
    const updated = { ...currentInStorage, ...recordedResults, [matchId]: { homeScore, awayScore } };
    setRecordedResults(updated);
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
      const res = simulateCupMatch(targetCupId, matchId, gameSeed, selectedClub.id, homeScore, awayScore, matchState);
      
      // Update recordedResults state with all results created by simulateCupMatch
      const freshStorage = getSavedRecordedResults();
      setRecordedResults(freshStorage);

      if (res.awardedPrizes && res.awardedPrizes.length > 0) {
        const freshTreasury = getItemForCurrentSave(`treasury_${selectedClub.id}`);
        if (freshTreasury) {
          const parsed = parseInt(freshTreasury, 10);
          if (!isNaN(parsed)) setTreasuryBalanceUSD(parsed);
        }
        const freshLogs = getItemForCurrentSave(`financial_logs_${selectedClub.id}`);
        if (freshLogs) {
          try { setFinancialLogs(JSON.parse(freshLogs)); } catch {}
        }
      }
    }

    if (matchState) {
      recordMatchStats(matchState, allClubsState);
      setLatestCompletedMatchState(matchState);
    }
  };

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

  const formatDateForRound = (round: number, year: number = seasonYear, tType: TournamentType = tournamentType): string => {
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
  };

  const [gameDate, setGameDate] = useState<string>(formatDateForRound(1, 2026, 'Apertura'));

  // Load saved preference & history
  useEffect(() => {
    try {
      const savedClubId = localStorage.getItem('cm_saved_club');
      if (savedClubId) {
        const found = ALL_DATABASE_CLUBS.find(c => c.id === savedClubId);
        if (found) {
          setSelectedClub(found);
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

      const savedType = localStorage.getItem('cm_tournament_type') as TournamentType;
      if (savedType === 'Apertura' || savedType === 'Clausura' || savedType === 'Anual') {
        setTournamentType(savedType);
      }

      const savedYear = localStorage.getItem('cm_season_year');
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

  const startNewGame = (club?: ClubProfile) => {
    const rawClub = club || selectedClub;
    // Deep clone the club profile to prevent any memory reference mutations
    const clubToUse: ClubProfile = JSON.parse(JSON.stringify(rawClub));
    const newSeed = Date.now();

    // Set the new game seed FIRST so all saveManager calls use the new unique seed
    const newSeedStr = newSeed.toString();
    localStorage.setItem('cm_game_seed', newSeedStr);
    setGameSeed(newSeed);

    // Deep clean any prior entries for this seed
    wipeGameSave(newSeedStr);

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
    setTreasuryBalanceUSD(baseTreasury);
    setFinancialLogs([]);
    setLatestRoundSummary(null);
    setLatestProgressionReport(null);
    setLatestCompletedMatchState(undefined);

    try {
      localStorage.setItem('cm_saved_club', clubToUse.id);
      localStorage.setItem('cm_season_year', '2026');
      localStorage.setItem('cm_tournament_type', initialType);

      setItemForCurrentSave('game_round', '1');
      setItemForCurrentSave(`treasury_${clubToUse.id}`, baseTreasury.toString());
      setItemForCurrentSave('season_history', JSON.stringify([]));
      setItemForCurrentSave('recorded_results', JSON.stringify({}));
      setItemForCurrentSave(`financial_logs_${clubToUse.id}`, JSON.stringify([]));
      setItemForCurrentSave(`payroll_logs_${clubToUse.id}`, JSON.stringify([]));
    } catch {
      // ignore
    }
    setHasSavedGame(true);
    setCurrentView('game-hub');
  };

  const resetAllToCleanGame = () => {
    wipeAllGameSaves();
    clearScheduleCache();
    clearRosterMemoryCache();
    clearCupEngineMemoryCache();
    setHasSavedGame(false);
    const defaultClub = JSON.parse(JSON.stringify(CENTRAL_CLUBS[0]));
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
    const newSeed = Date.now();
    const newSeedStr = newSeed.toString();
    localStorage.setItem('cm_game_seed', newSeedStr);
    setGameSeed(newSeed);
    resetAllCupTournaments(newSeed);
    setTreasuryBalanceUSD(parseFormattedCurrency(defaultClub.budgetFormatted));
    setFinancialLogs([]);
    setLatestRoundSummary(null);
    setLatestProgressionReport(null);
    setLatestCompletedMatchState(undefined);
    setCurrentView('start-menu');
  };

  const continueGame = () => {
    setCurrentView('game-hub');
  };

  const advanceRound = (
    maxRoundsLimit?: number,
    nextMatch?: ScheduledMatch,
    matchResult?: { homeScore: number; awayScore: number },
    customTicketPriceUSD?: number
  ) => {
    const maxR = maxRoundsLimit || getTotalSeasonRounds(selectedClub.leagueId);

    // Resolve exact match for this club and round if nextMatch was not provided or is invalid
    let actualMatch = nextMatch;
    if (!actualMatch || actualMatch.round !== gameRound || (actualMatch.homeTeam.id !== selectedClub.id && actualMatch.awayTeam.id !== selectedClub.id)) {
      const leagueClubs = ALL_DATABASE_CLUBS.filter(c => c.leagueId === selectedClub.leagueId);
      const schedule = generateLeagueSchedule(selectedClub.leagueId, leagueClubs, gameRound, seasonYear, tournamentType, gameSeed, recordedResults);
      actualMatch = schedule.find(m => (m.homeTeam.id === selectedClub.id || m.awayTeam.id === selectedClub.id) && m.round === gameRound);
    }

    // Resolve match result if available
    let actualResult = matchResult;
    let activeMatchState: MatchState | undefined = latestCompletedMatchState;
    if (!actualResult && actualMatch) {
      const recorded = recordedResults[actualMatch.id];
      if (recorded) {
        actualResult = recorded;
      } else if (actualMatch.status === 'FINISHED' && actualMatch.homeScore !== undefined && actualMatch.awayScore !== undefined) {
        actualResult = { homeScore: actualMatch.homeScore, awayScore: actualMatch.awayScore };
      } else {
        // Since it's unplayed, generate realistic simulation through CANONICAL Match Engine!
        const homeRoster = getCompleteClubRoster(actualMatch.homeTeam);
        const awayRoster = getCompleteClubRoster(actualMatch.awayTeam);
        const simRes = simulateFullMatch(actualMatch, homeRoster, awayRoster, selectedClub.id);
        
        actualResult = { homeScore: simRes.homeGoals, awayScore: simRes.awayGoals };
        activeMatchState = simRes.matchState;
        
        // Record it so it is saved in local storage, stats recorded, and side effects processed!
        recordMatchResult(actualMatch.id, simRes.homeGoals, simRes.awayGoals, simRes.matchState);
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

    updateClubBudgetState(summary.newTreasuryUSD);
    setLatestRoundSummary(summary);
    setShowFinancialSummaryModal(true);

    // Record log items
    const newLogEntries: FinancialLogEntry[] = summary.logItems.map((item, idx) => ({
      id: `fin_log_${Date.now()}_${idx}`,
      round: gameRound,
      date: gameDate,
      type: item.isIncome ? 'income' : 'expense',
      category: item.description.includes('Taquilla') ? 'Taquilla' :
                item.description.includes('Alimentos') ? 'Concesiones' :
                item.description.includes('TV') ? 'TV y Sponsors' :
                item.description.includes('Bono') ? 'Bono Partido' :
                item.description.includes('Plantilla') ? 'Salarios Plantilla' :
                item.description.includes('Staff') ? 'Salarios Staff' :
                item.description.includes('Estadio') ? 'Operación Estadio' : 'Logística Viaje',
      description: item.description,
      amountUSD: item.amountUSD,
      balanceAfterUSD: summary.newTreasuryUSD
    }));

    setFinancialLogs(prev => {
      const updated = [...newLogEntries, ...prev].slice(0, 100);
      try {
        setItemForCurrentSave(`financial_logs_${selectedClub.id}`, JSON.stringify(updated));
      } catch {}
      return updated;
    });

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
        const freshTreasury = getItemForCurrentSave(`treasury_${selectedClub.id}`);
        if (freshTreasury) {
          const parsed = parseInt(freshTreasury, 10);
          if (!isNaN(parsed)) setTreasuryBalanceUSD(parsed);
        }
        const freshLogs = getItemForCurrentSave(`financial_logs_${selectedClub.id}`);
        if (freshLogs) {
          try { setFinancialLogs(JSON.parse(freshLogs)); } catch {}
        }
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
    setLatestProgressionReport(myProgReport);
    setLatestCompletedMatchState(undefined); // Clear for the next round
    refreshClubState();

    // Advance round
    setGameRound(prev => {
      if (prev >= maxR) {
        return maxR; // Stop at championship round
      }
      const nextRound = prev + 1;
      setItemForCurrentSave('game_round', nextRound.toString());
      setGameDate(formatDateForRound(nextRound, seasonYear, tournamentType));
      return nextRound;
    });
  };

  const advanceToNextSeason = (
    champion?: ClubProfile,
    runnerUp?: ClubProfile | null,
    leagueId?: string,
    leagueName?: string,
    countryFlag?: string
  ) => {
    const targetLeagueId = leagueId || selectedClub.leagueId;
    const rules = ALL_TOURNAMENT_RULES[targetLeagueId];
    const isAperturaClausura = rules?.format === 'apertura_clausura';

    const currentTournTitle = getTournamentTitle(targetLeagueId);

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

      setSeasonHistory(prev => {
        const existsIndex = prev.findIndex(h => h.id === entry.id);
        let updated: SeasonHistoryEntry[];
        if (existsIndex >= 0) {
          updated = [...prev];
          updated[existsIndex] = entry;
        } else {
          updated = [...prev, entry];
        }
        try {
          setItemForCurrentSave('season_history', JSON.stringify(updated));
        } catch {}
        return updated;
      });

      // 2. Increment champion's title count
      setAllClubsState(prevClubs => {
        const updatedClubs = prevClubs.map(c => {
          if (c.id === champion.id) {
            return { ...c, titles: c.titles + 1 };
          }
          return c;
        });

        try {
          const titlesMap: Record<string, number> = {};
          updatedClubs.forEach(c => { titlesMap[c.id] = c.titles; });
          setItemForCurrentSave('club_titles', JSON.stringify(titlesMap));
        } catch {}

        return updatedClubs;
      });

      if (selectedClub.id === champion.id) {
        setSelectedClub(prev => ({ ...prev, titles: prev.titles + 1 }));
      }

      // Compute final league standings to determine user club's exact position
      let userPos = 1;
      let totalTeams = 12;
      try {
        const leagueClubs = allClubsState.filter(c => c.leagueId === targetLeagueId);
        totalTeams = leagueClubs.length || 12;
        const schedule = generateLeagueSchedule(targetLeagueId, leagueClubs, gameRound, seasonYear, tournamentType, gameSeed, recordedResults);
        
        interface TempStandingRow {
          clubId: string;
          played: number;
          gf: number;
          ga: number;
          gd: number;
          points: number;
        }

        const tableMap = new Map<string, TempStandingRow>();
        leagueClubs.forEach(c => {
          tableMap.set(c.id, {
            clubId: c.id,
            played: 0,
            gf: 0,
            ga: 0,
            gd: 0,
            points: 0
          });
        });

        schedule.forEach(m => {
          if (m.competitionType === 'LIGA' && m.status === 'FINISHED' && m.homeScore !== undefined && m.awayScore !== undefined) {
            const homeRow = tableMap.get(m.homeTeam.id);
            const awayRow = tableMap.get(m.awayTeam.id);

            if (homeRow && awayRow) {
              homeRow.played += 1;
              awayRow.played += 1;
              homeRow.gf += m.homeScore;
              homeRow.ga += m.awayScore;
              homeRow.gd = homeRow.gf - homeRow.ga;
              awayRow.gf += m.awayScore;
              awayRow.ga += m.homeScore;
              awayRow.gd = awayRow.gf - awayRow.ga;

              if (m.homeScore > m.awayScore) {
                homeRow.points += 3;
              } else if (m.homeScore < m.awayScore) {
                awayRow.points += 3;
              } else {
                homeRow.points += 1;
                awayRow.points += 1;
              }
            }
          }
        });

        const finalStandings = Array.from(tableMap.values()).sort((a, b) => {
          if (b.points !== a.points) return b.points - a.points;
          if (b.gd !== a.gd) return b.gd - a.gd;
          return b.gf - a.gf;
        });

        const foundIdx = finalStandings.findIndex(row => row.clubId === selectedClub.id);
        if (foundIdx >= 0) {
          userPos = foundIdx + 1;
        }
      } catch (e) {
        console.error('Error calculating league standing prize:', e);
        // Fallback based on champion/runnerUp input
        if (champion && selectedClub.id === champion.id) userPos = 1;
        else if (runnerUp && selectedClub.id === runnerUp.id) userPos = 2;
        else userPos = 6;
      }

      // Award realistic prize money based on final league position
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
      addToTreasury(prizeUSD, `📊 Bono por posición de liga: ${positionSuffix} en ${currentTournTitle}`);
    }

    // 3. Compute next tournament state
    let nextYear = seasonYear;
    let nextType: TournamentType = 'Apertura';

    if (isAperturaClausura) {
      if (tournamentType === 'Apertura') {
        nextType = 'Clausura';
        nextYear = seasonYear; // Torneo Clausura 2027 (since yearOffset +1 is handled in Clausura display)
      } else {
        nextType = 'Apertura';
        nextYear = seasonYear + 1; // Torneo Apertura 2027
      }
    } else {
      nextType = 'Anual';
      nextYear = seasonYear + 1;
    }

    setSeasonYear(nextYear);
    setTournamentType(nextType);
    setGameRound(1);
    const newDate = formatDateForRound(1, nextYear, nextType);
    setGameDate(newDate);

    // 4. Perform clean seasonal reset of match results, player stats, financial logs, and advance sponsorships & player contracts
    clearScheduleCache();
    clearRosterMemoryCache();
    clearCupEngineMemoryCache();
    setRecordedResults({});
    resetStoredPlayerStats();
    resetAllCupTournaments(gameSeed);
    setFinancialLogs([]);
    advanceSponsorshipsForNewSeason(selectedClub);
    advancePlayerContractsForNewSeason(selectedClub);

    try {
      localStorage.setItem('cm_season_year', nextYear.toString());
      localStorage.setItem('cm_tournament_type', nextType);

      setItemForCurrentSave('game_round', '1');
      setItemForCurrentSave('recorded_results', JSON.stringify({}));
      setItemForCurrentSave(`financial_logs_${selectedClub.id}`, JSON.stringify([]));
      setItemForCurrentSave(`payroll_logs_${selectedClub.id}`, JSON.stringify([]));
    } catch {}
  };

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
          badge: `J${gameRound}`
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
