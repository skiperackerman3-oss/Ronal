import React, { useState, useMemo , Suspense, lazy } from 'react';
import { useNavigation } from '../context/NavigationContext';
import { IconHelper } from '../components/common/IconHelper';
import { ChevronLeft, FastForward, Shield, Bell, DollarSign, Calendar, X, Sparkles, MapPin, Play, Clock, Trophy, FileText, AlertTriangle, Zap, CheckCircle2, RefreshCw } from 'lucide-react';
import { ScreenId, ScheduledMatch, ClubProfile, MatchState } from '../types';
import { ALL_DATABASE_CLUBS } from '../data/clubs';
import { generateLeagueSchedule, parseMatchDateTimeValue } from '../utils/scheduleGenerator';
import { computePlayoffBracket } from '../utils/playoffEngine';
import { calculateLeagueStandings } from '../utils/standingsEngine';
const LiveMatchModal = lazy(() => import('../components/match/LiveMatchModal').then(m => ({ default: m.LiveMatchModal })));
import { PostMatchSummaryModal } from '../components/match/PostMatchSummaryModal';
import { simulateFullMatch } from '../utils/matchSimulator';
import { getCompleteClubRoster, calculateStartingXIOvr, resolveStartingXI } from '../utils/players';
import { translateBlockedReason } from '../utils/matchLineupAdapter';
import { attemptUnblockMatch } from '../utils/blockedMatchesManager';

export const GameHub: React.FC = () => {
  const {
    selectedClub,
    gridMenuItems,
    openModule,
    setCurrentView,
    gameRound,
    gameDate,
    advanceRound,
    seasonYear,
    tournamentType,
    getTournamentTitle,
    getNextTournamentTitle,
    advanceToNextSeason,
    seasonHistory,
    gameSeed,
    recordedResults,
    recordMatchResult,
    refreshClubState
  } = useNavigation();

  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [showLiveMatch, setShowLiveMatch] = useState<boolean>(false);
  const [currentLiveMatch, setCurrentLiveMatch] = useState<ScheduledMatch | null>(null);
  const [selectedMatchDetails, setSelectedMatchDetails] = useState<ScheduledMatch | null>(null);

  // Post-match summary & pending match blocker states
  const [showPostMatchModal, setShowPostMatchModal] = useState<boolean>(false);
  const [postMatchState, setPostMatchState] = useState<MatchState | undefined>(undefined);
  const [showPendingBlockerModal, setShowPendingBlockerModal] = useState<boolean>(false);
  const [scheduleRevision, setScheduleRevision] = useState<number>(0);
  const [unblockFeedback, setUnblockFeedback] = useState<{ matchId: string; success: boolean; message: string } | null>(null);

  const activeTournamentName = getTournamentTitle();
  const nextTournamentName = getNextTournamentTitle(selectedClub.leagueId);

  const handleRetryUnblockMatch = (match: ScheduledMatch) => {
    const homeRoster = getCompleteClubRoster(match.homeTeam);
    const awayRoster = getCompleteClubRoster(match.awayTeam);
    const result = attemptUnblockMatch(match, homeRoster, awayRoster);
    setUnblockFeedback({ matchId: match.id, success: result.unblocked, message: result.message });
    if (result.unblocked) {
      setScheduleRevision(prev => prev + 1);
      refreshClubState();
    }
  };

  // Clubs in active league
  const leagueClubs = useMemo(() => {
    return ALL_DATABASE_CLUBS.filter(c => c.leagueId === selectedClub.leagueId);
  }, [selectedClub.leagueId]);

  // Generate schedule for this league
  const regSchedule = useMemo(() => {
    return generateLeagueSchedule(selectedClub.leagueId, leagueClubs, gameRound, seasonYear, tournamentType, gameSeed, recordedResults, selectedClub.id);
  }, [selectedClub.leagueId, leagueClubs, gameRound, seasonYear, tournamentType, gameSeed, recordedResults, selectedClub.id, scheduleRevision]);

  // Regular season standings for playoff seeding
  const standings = useMemo(() => {
    return calculateLeagueStandings(leagueClubs, regSchedule);
  }, [leagueClubs, regSchedule]);

  // Compute Liguilla Bracket and Playoffs Data
  const playoffData = useMemo(() => {
    return computePlayoffBracket(selectedClub.leagueId, standings, gameRound, seasonYear, tournamentType, gameSeed, recordedResults);
  }, [selectedClub.leagueId, standings, gameRound, seasonYear, tournamentType, gameSeed, recordedResults]);

  // Full generated schedule combining regular season & liguilla
  const fullSchedule = useMemo(() => {
    return [...regSchedule, ...playoffData.liguillaMatches];
  }, [regSchedule, playoffData.liguillaMatches]);

  // Strict pending user Liga matches blocker condition:
  // Must depend ONLY on status !== 'FINISHED' and status !== 'POSTPONED'
  const pendingUserLigaMatches = useMemo(() => {
    return fullSchedule.filter(m => 
      m.competitionType === 'LIGA' &&
      (m.homeTeam.id === selectedClub.id || m.awayTeam.id === selectedClub.id) &&
      (m.week ?? m.round) <= gameRound &&
      m.status !== 'FINISHED' &&
      m.status !== 'POSTPONED'
    ).sort((a, b) => (a.week ?? a.round) - (b.week ?? b.round));
  }, [fullSchedule, selectedClub.id, gameRound]);

  // Next match for managed club
  const myNextMatch = useMemo(() => {
    // 1. If there's a pending user match in current or past rounds, prioritize it
    if (pendingUserLigaMatches.length > 0) {
      return pendingUserLigaMatches[0];
    }

    // 2. First, find any unplayed match involving the user's club for the current week (gameRound)
    const unplayedCurrent = fullSchedule.find(m => 
      (m.homeTeam.id === selectedClub.id || m.awayTeam.id === selectedClub.id) && 
      (m.week ?? m.round) === gameRound &&
      m.status !== 'FINISHED' &&
      !recordedResults[m.id]
    );
    if (unplayedCurrent) return unplayedCurrent;

    // 3. If all matches of the current week are finished, select the latest played match
    // ordered chronologically by real match date/time so that the spotlight card and advance transition
    // show the last match actually played by the user before advancing the week
    const currentWeekMatches = fullSchedule.filter(m =>
      (m.homeTeam.id === selectedClub.id || m.awayTeam.id === selectedClub.id) &&
      (m.week ?? m.round) === gameRound
    );
    if (currentWeekMatches.length > 0) {
      const sortedByChronology = [...currentWeekMatches].sort((a, b) => {
        const timeA = parseMatchDateTimeValue(a);
        const timeB = parseMatchDateTimeValue(b);
        if (timeA !== timeB) return timeA - timeB;
        if ((a.competitionRound ?? 0) !== (b.competitionRound ?? 0)) {
          return (a.competitionRound ?? 0) - (b.competitionRound ?? 0);
        }
        return a.id.localeCompare(b.id);
      });
      return sortedByChronology[sortedByChronology.length - 1];
    }

    // 4. Fallback to first future match
    return fullSchedule.find(m => 
      (m.homeTeam.id === selectedClub.id || m.awayTeam.id === selectedClub.id) && 
      (m.week ?? m.round) >= gameRound
    ) || fullSchedule[fullSchedule.length - 1];
  }, [pendingUserLigaMatches, fullSchedule, selectedClub.id, gameRound, recordedResults]);

  const myPostponedMatches = useMemo(() => {
    return fullSchedule.filter(m => 
      (m.homeTeam.id === selectedClub.id || m.awayTeam.id === selectedClub.id) &&
      (m.status === 'POSTPONED' || (m.wasPostponed && m.status !== 'FINISHED' && !recordedResults[m.id]))
    );
  }, [fullSchedule, selectedClub.id, recordedResults]);

  const homeStartersOvr = useMemo(() => {
    if (!myNextMatch) return 60;
    const roster = getCompleteClubRoster(myNextMatch.homeTeam);
    return Math.round(calculateStartingXIOvr(resolveStartingXI(roster)));
  }, [myNextMatch]);

  const awayStartersOvr = useMemo(() => {
    if (!myNextMatch) return 60;
    const roster = getCompleteClubRoster(myNextMatch.awayTeam);
    return Math.round(calculateStartingXIOvr(resolveStartingXI(roster)));
  }, [myNextMatch]);

  const detailHomeStartersOvr = useMemo(() => {
    if (!selectedMatchDetails) return 60;
    const roster = getCompleteClubRoster(selectedMatchDetails.homeTeam);
    return Math.round(calculateStartingXIOvr(resolveStartingXI(roster)));
  }, [selectedMatchDetails]);

  const detailAwayStartersOvr = useMemo(() => {
    if (!selectedMatchDetails) return 60;
    const roster = getCompleteClubRoster(selectedMatchDetails.awayTeam);
    return Math.round(calculateStartingXIOvr(resolveStartingXI(roster)));
  }, [selectedMatchDetails]);

  const isSeasonCompleted = playoffData.isSeasonCompleted;
  const maxRounds = playoffData.totalSeasonRounds;

  const handleStartNextSeason = () => {
    advanceToNextSeason(
      playoffData.champion || undefined,
      playoffData.runnerUp || undefined,
      selectedClub.leagueId,
      selectedClub.leagueName,
      selectedClub.countryFlag
    );
  };

  const handlePlayMatch = (matchToPlay?: ScheduledMatch) => {
    const target = matchToPlay || myNextMatch;
    if (target && target.status !== 'FINISHED' && target.status !== 'BLOCKED') {
      setCurrentLiveMatch(target);
      setShowLiveMatch(true);
    }
  };

  const handleSimulateMatchDirect = (matchToSim: ScheduledMatch) => {
    if (!matchToSim || matchToSim.status === 'FINISHED' || matchToSim.status === 'BLOCKED') return;
    const homeRoster = getCompleteClubRoster(matchToSim.homeTeam);
    const awayRoster = getCompleteClubRoster(matchToSim.awayTeam);
    const simResult = simulateFullMatch(matchToSim, homeRoster, awayRoster, selectedClub.id);
    
    // Canonical persistence flow
    recordMatchResult(matchToSim.id, simResult.homeGoals, simResult.awayGoals, simResult.matchState);
    setPostMatchState(simResult.matchState);
    setShowPostMatchModal(true);
  };

  const handleSimulateRound = () => {
    // Strict blocker: if user has any pending Liga match, force explicit user decision!
    if (pendingUserLigaMatches.length > 0) {
      setShowPendingBlockerModal(true);
      return;
    }
    advanceRound(maxRounds, myNextMatch, recordedResults[myNextMatch?.id || '']);
  };

  const handleMatchComplete = (homeScore: number, awayScore: number, matchState: MatchState) => {
    if (currentLiveMatch) {
      recordMatchResult(currentLiveMatch.id, homeScore, awayScore, matchState);
    }
    setShowLiveMatch(false);
    setCurrentLiveMatch(null);
    setPostMatchState(matchState);
    setShowPostMatchModal(true);
  };

  const handleTileClick = (id: ScreenId) => {
    const item = gridMenuItems.find(i => i.id === id);
    if (item?.isCore) {
      openModule(id);
    } else {
      setActiveModal(id);
    }
  };

  return (
    <div
      id="game-hub-container"
      className="min-h-screen w-full bg-[#0d0d13] px-3.5 py-4 sm:px-6 sm:py-6 text-white select-none"
    >
      <div className="mx-auto max-w-xl">
        
        {/* Top Game Bar */}
        <div className="mb-4 flex items-center justify-between border-b border-stone-800/80 pb-3">
          <button
            id="btn-back-to-start"
            onClick={() => setCurrentView('start-menu')}
            className="inline-flex items-center gap-1 rounded-lg border border-stone-800 bg-[#161620] px-3 py-1.5 text-xs font-bold text-stone-300 hover:bg-stone-800 hover:text-white transition-colors cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Inicio</span>
          </button>

          <div className="flex items-center gap-2.5">
            <div
              className="flex h-7 w-7 items-center justify-center rounded-lg font-black text-xs border border-white/10"
              style={{ backgroundColor: selectedClub.primaryColor, color: selectedClub.secondaryColor || '#ffffff' }}
            >
              {selectedClub.shortName}
            </div>
            <div className="text-right leading-none">
              <div className="flex items-center justify-end gap-1.5">
                <span className="block text-xs font-black uppercase text-white tracking-wide">
                  {selectedClub.name}
                </span>
                <span className="text-xs">{selectedClub.countryFlag}</span>
              </div>
              <span className="block text-[10px] text-amber-400 font-mono mt-0.5 font-bold">
                {selectedClub.alias} • Sem. {gameRound}
              </span>
            </div>
          </div>
        </div>

        {/* Season Finished Banner or Next Match Spotlight Card */}
        {isSeasonCompleted ? (
          <div className="mb-5 rounded-2xl border border-amber-500/80 bg-gradient-to-r from-amber-950/80 via-[#1f1728] to-amber-950/80 p-5 shadow-2xl text-center space-y-3">
            <Trophy className="mx-auto h-10 w-10 text-amber-400 animate-bounce" />
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500 text-stone-950 text-[10px] font-black uppercase tracking-widest">
              <span>¡CAMPEÓN CORONADO Y TORNEO CONCLUIDO!</span>
            </div>
            <h3 className="text-xl font-black text-white">
              {playoffData.champion ? `¡${playoffData.champion.name} es Campeón de ${activeTournamentName}!` : `¡${activeTournamentName} Concluido!`}
            </h3>
            <p className="text-xs text-stone-300 max-w-md mx-auto">
              Se han disputado todas las jornadas reglamentarias y la Fase de Liguilla. Puedes iniciar formalmente la siguiente temporada.
            </p>
            <button
              onClick={handleStartNextSeason}
              className="mt-2 inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-black text-stone-950 hover:bg-amber-400 transition-all shadow-lg cursor-pointer"
            >
              <FastForward className="h-4 w-4 fill-stone-950" />
              Siguiente Torneo ({nextTournamentName})
            </button>
          </div>
        ) : myNextMatch ? (
          <>
            {/* Postponed Matches Banner */}
            {myPostponedMatches.length > 0 && (
              <div className="mb-4 p-3.5 rounded-2xl bg-amber-950/70 border border-amber-600/80 shadow-lg flex flex-col gap-2">
                <div className="flex items-center gap-2 text-xs font-black text-amber-300 uppercase tracking-wider">
                  <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
                  <span>PARTIDOS APLAZADOS / REPROGRAMADOS</span>
                </div>
                {myPostponedMatches.map(pm => {
                  const isHome = pm.homeTeam.id === selectedClub.id;
                  const rival = isHome ? pm.awayTeam : pm.homeTeam;
                  const venue = isHome ? '(Local)' : '(Visitante)';
                  return (
                    <div key={`pm-hub-${pm.id}`} className="text-xs text-stone-200 flex flex-wrap items-center justify-between gap-2 bg-stone-900/80 p-2.5 rounded-xl border border-amber-900/60">
                      <div>
                        <span className="font-black text-amber-200">{pm.competitionName}</span>
                        <span className="text-stone-300 font-medium"> • vs {rival.name} {venue}</span>
                      </div>
                      <div className="text-[11px] text-amber-300 font-mono font-bold bg-amber-950/80 px-2 py-0.5 rounded border border-amber-700/50">
                        {pm.rescheduledDate ? (
                          <span>Reprogramado: {pm.rescheduledDate} (J{pm.rescheduledRound})</span>
                        ) : (
                          <span>Fecha orig: {pm.originalDate || pm.date} (Pendiente)</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mb-5 rounded-2xl border border-stone-800 bg-gradient-to-r from-[#171424] via-[#14141d] to-[#1a131b] p-4 sm:p-5 shadow-xl relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
              <Trophy className="h-40 w-40 text-red-500" />
            </div>

            <div className="flex flex-col gap-4 relative z-10">
              {/* Header Info & Tag */}
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-red-950/80 border border-red-700/60 text-[10px] font-black uppercase tracking-wider text-red-400">
                    <Clock className="h-3 w-3" />
                    <span>Próximo Compromiso • {myNextMatch.roundName || `Semana ${gameRound}`}</span>
                    {myNextMatch.wasPostponed && (
                      <span className="ml-1 px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 text-[9px] border border-amber-500/40">
                        Reprogramado
                      </span>
                    )}
                  </div>
                  <h3 className="text-base sm:text-lg font-black text-white">
                    {myNextMatch.competitionName || activeTournamentName}
                  </h3>
                  <p className="text-xs text-stone-400 flex items-center gap-2">
                    <span>📅 {myNextMatch.date || gameDate}</span>
                    <span>•</span>
                    <span>🏟️ {myNextMatch.stadium}</span>
                  </p>
                </div>

                <button
                  id="btn-ficha-partido-hub"
                  onClick={() => setSelectedMatchDetails(myNextMatch)}
                  className="rounded-xl border border-stone-700 bg-stone-800/90 hover:bg-stone-700 px-3 py-1.5 text-xs font-bold text-stone-200 transition-colors cursor-pointer shrink-0"
                >
                  Ficha del Partido
                </button>
              </div>

              {/* Matchup Teams Display */}
              <div className="flex items-center justify-between sm:justify-around py-2.5 px-3 sm:px-6 rounded-2xl bg-[#0f0f17]/90 border border-stone-800">
                {/* Home Team */}
                <div className="text-center w-24 sm:w-28">
                  <div className="text-[10px] font-bold text-[#38bdf8] mb-1 uppercase tracking-tighter">
                    {homeStartersOvr} OVR (XI)
                  </div>
                  <div 
                    className="h-10 w-10 mx-auto rounded-xl flex items-center justify-center font-black text-xs sm:text-sm text-white shadow-md border border-white/20 mb-1"
                    style={{ backgroundColor: myNextMatch.homeTeam.primaryColor || '#1e3a8a' }}
                  >
                    {myNextMatch.homeTeam.shortName || myNextMatch.homeTeam.name.substring(0, 3)}
                  </div>
                  <div className="text-xs font-black text-white truncate">{myNextMatch.homeTeam.name}</div>
                  <div className="text-[10px] text-stone-400">Local</div>
                </div>

                {/* VS / Score */}
                <div className="text-center">
                  {myNextMatch.status === 'FINISHED' || recordedResults[myNextMatch.id] ? (
                    <div className="text-lg sm:text-xl font-black text-amber-400 font-mono px-3 py-1 rounded-lg bg-stone-900 border border-stone-700">
                      {recordedResults[myNextMatch.id]?.homeScore ?? myNextMatch.homeScore} - {recordedResults[myNextMatch.id]?.awayScore ?? myNextMatch.awayScore}
                    </div>
                  ) : myNextMatch.status === 'BLOCKED' ? (
                    <div className="flex flex-col items-center">
                      <span className="text-xs font-black px-2.5 py-1 rounded-lg bg-red-950 border border-red-600 text-red-300 uppercase">
                        🔒 BLOQUEADO
                      </span>
                      {myNextMatch.blockedReason && (
                        <span className="text-[10px] text-stone-400 mt-1 max-w-[140px] truncate" title={translateBlockedReason(myNextMatch.blockedReason)}>
                          {translateBlockedReason(myNextMatch.blockedReason)}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="text-sm font-black text-red-500 uppercase tracking-widest px-3 py-1 rounded-lg bg-stone-900/90 border border-stone-800">
                      VS
                    </div>
                  )}
                  <div className="text-[10px] text-stone-400 mt-1">
                    {myNextMatch.status === 'FINISHED' || recordedResults[myNextMatch.id] ? 'Finalizado' : myNextMatch.status === 'BLOCKED' ? 'Bloqueado' : 'Por Jugar'}
                  </div>
                </div>

                {/* Away Team */}
                <div className="text-center w-24 sm:w-28">
                  <div className="text-[10px] font-bold text-[#38bdf8] mb-1 uppercase tracking-tighter">
                    {awayStartersOvr} OVR (XI)
                  </div>
                  <div 
                    className="h-10 w-10 mx-auto rounded-xl flex items-center justify-center font-black text-xs sm:text-sm text-white shadow-md border border-white/20 mb-1"
                    style={{ backgroundColor: myNextMatch.awayTeam.primaryColor || '#dc2626' }}
                  >
                    {myNextMatch.awayTeam.shortName || myNextMatch.awayTeam.name.substring(0, 3)}
                  </div>
                  <div className="text-xs font-black text-white truncate">{myNextMatch.awayTeam.name}</div>
                  <div className="text-[10px] text-stone-400">Visitante</div>
                </div>
              </div>

              {/* Action Buttons for Match Play / Sim */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {myNextMatch && myNextMatch.status === 'BLOCKED' ? (
                  <div className="w-full space-y-2">
                    <div className="w-full p-2.5 rounded-xl bg-red-950/50 border border-red-700/60 text-center text-xs text-red-300 font-bold">
                      ⚠️ Partido bloqueado: {myNextMatch.blockedReason ? translateBlockedReason(myNextMatch.blockedReason) : 'Alineación inválida. Verifique su plantilla.'}
                    </div>
                    {unblockFeedback && unblockFeedback.matchId === myNextMatch.id && (
                      <div className={`p-2 rounded-xl text-xs font-bold text-center ${
                        unblockFeedback.success ? 'bg-emerald-950/70 border border-emerald-600 text-emerald-300' : 'bg-red-950/70 border border-red-600 text-red-300'
                      }`}>
                        {unblockFeedback.message}
                      </div>
                    )}
                    <button
                      id="btn-retry-unblock-next-match"
                      onClick={() => handleRetryUnblockMatch(myNextMatch)}
                      className="w-full flex items-center justify-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-500 py-2.5 text-xs font-black uppercase tracking-wider text-white shadow-md transition-all cursor-pointer"
                    >
                      <RefreshCw className="h-4 w-4" />
                      <span>Reintentar Validación de Alineación</span>
                    </button>
                  </div>
                ) : myNextMatch &&
                    (myNextMatch.homeTeam.id === selectedClub.id || myNextMatch.awayTeam.id === selectedClub.id) &&
                    myNextMatch.status !== 'FINISHED' &&
                    !recordedResults[myNextMatch.id] ? (
                  <>
                    <button
                      id="btn-play-match-hub-main"
                      onClick={() => handlePlayMatch(myNextMatch)}
                      className="flex-1 min-w-[120px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-xs font-black uppercase tracking-wider text-white shadow-md shadow-emerald-950/40 hover:bg-emerald-500 active:scale-98 transition-all cursor-pointer"
                    >
                      <Play className="h-4 w-4 fill-white" />
                      <span>Jugar</span>
                    </button>
                    <button
                      id="btn-simulate-match-hub-direct"
                      onClick={() => handleSimulateMatchDirect(myNextMatch)}
                      className="flex-1 min-w-[120px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2.5 text-xs font-black uppercase tracking-wider text-white shadow-md shadow-indigo-950/40 hover:bg-indigo-500 active:scale-98 transition-all cursor-pointer"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>Simular</span>
                    </button>
                  </>
                ) : (
                  <button
                    id="btn-simulate-round-hub"
                    onClick={handleSimulateRound}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2.5 text-xs font-black uppercase tracking-wider text-white shadow-md shadow-red-950/40 hover:bg-red-500 active:scale-98 transition-all cursor-pointer"
                  >
                    <FastForward className="h-4 w-4" />
                    <span>Avanzar Semana {gameRound}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </>
        ) : null}

        {/* The 3-Column Manager Grid */}
        <div
          id="hub-tiles-grid"
          className="grid grid-cols-3 gap-2.5 sm:gap-3.5"
        >
          {gridMenuItems.map((item) => {
            return (
              <button
                key={item.id}
                id={`hub-tile-${item.id}`}
                onClick={() => handleTileClick(item.id)}
                className="group relative flex flex-col items-center justify-center rounded-2xl border border-stone-800/80 bg-[#14141d] p-3.5 text-center transition-all duration-150 hover:border-red-500/60 hover:bg-[#1a1a26] hover:shadow-lg hover:shadow-red-950/20 active:scale-[0.96]"
              >
                {/* Red/Coral Circular Icon Container */}
                <div className="relative mb-2.5 flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-red-950/60 text-red-400 border border-red-800/40 group-hover:bg-red-600 group-hover:text-white group-hover:border-red-500 transition-colors">
                  <IconHelper name={item.iconName} className="h-5 w-5 sm:h-6 sm:w-6" />
                  
                  {item.badge && (
                    <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[9px] font-black text-white shadow-xs border border-[#14141d]">
                      {item.badge}
                    </span>
                  )}
                </div>

                {/* Module Title */}
                <div className="w-full text-center">
                  <span className="block text-xs sm:text-sm font-black text-white tracking-tight group-hover:text-red-300">
                    {item.title}
                  </span>
                  <span className="block text-[10px] text-stone-400 font-medium line-clamp-1 mt-0.5">
                    {item.subtitle}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

      </div>

      {/* Pending Match Blocker Modal */}
      {showPendingBlockerModal && pendingUserLigaMatches.length > 0 && (() => {
        const targetMatch = pendingUserLigaMatches[0];
        const targetHomeRoster = getCompleteClubRoster(targetMatch.homeTeam);
        const targetAwayRoster = getCompleteClubRoster(targetMatch.awayTeam);
        const targetHomeOvr = Math.round(calculateStartingXIOvr(resolveStartingXI(targetHomeRoster)));
        const targetAwayOvr = Math.round(calculateStartingXIOvr(resolveStartingXI(targetAwayRoster)));

        return (
          <div
            id="pending-match-blocker-modal-overlay"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 px-3 sm:px-4 modal-backdrop-safe animate-fade-in"
          >
            <div
              id="pending-match-blocker-card"
              className="w-full max-w-md rounded-2xl border border-amber-500/50 bg-[#14141f] shadow-2xl p-5 modal-panel-safe"
            >
              {/* Blocker Header */}
              <div className="flex items-center gap-3 border-b border-stone-800 pb-3.5 shrink-0">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-400 shrink-0">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-white">
                    Partido de Liga Pendiente
                  </h3>
                  <p className="text-xs text-amber-300 font-medium">
                    Jornada {targetMatch.week ?? targetMatch.round} • {targetMatch.competitionName}
                  </p>
                </div>
              </div>

              <div className="modal-body-scroll space-y-4 pt-4">
              {/* Message */}
              <p className="text-xs text-stone-300 leading-relaxed">
                Tienes un partido oficial de Liga pendiente de disputa que debes resolver antes de avanzar la semana en el calendario.
                {pendingUserLigaMatches.length > 1 && (
                  <span className="block mt-1 font-bold text-amber-400">
                    ({pendingUserLigaMatches.length} partidos pendientes en total. Resolviendo en orden cronológico).
                  </span>
                )}
              </p>

              {/* Matchup Summary */}
              <div className="rounded-xl border border-stone-800 bg-[#181826] p-3.5">
                <div className="flex items-center justify-between">
                  <div className="text-center w-28">
                    <div 
                      className="h-10 w-10 mx-auto rounded-xl flex items-center justify-center font-black text-xs text-white mb-1 shadow-sm"
                      style={{ backgroundColor: targetMatch.homeTeam.primaryColor || '#1e3a8a' }}
                    >
                      {targetMatch.homeTeam.shortName}
                    </div>
                    <span className="text-xs font-bold text-white block truncate">{targetMatch.homeTeam.name}</span>
                    <span className="text-[10px] text-stone-400 font-mono">XI: {targetHomeOvr}</span>
                  </div>

                  <div className="text-center">
                    <span className="text-xs font-black uppercase text-amber-400 bg-stone-900 border border-stone-800 px-2.5 py-1 rounded-lg">
                      VS
                    </span>
                    <span className="text-[10px] text-stone-400 block mt-1">📅 {targetMatch.date}</span>
                  </div>

                  <div className="text-center w-28">
                    <div 
                      className="h-10 w-10 mx-auto rounded-xl flex items-center justify-center font-black text-xs text-white mb-1 shadow-sm"
                      style={{ backgroundColor: targetMatch.awayTeam.primaryColor || '#dc2626' }}
                    >
                      {targetMatch.awayTeam.shortName}
                    </div>
                    <span className="text-xs font-bold text-white block truncate">{targetMatch.awayTeam.name}</span>
                    <span className="text-[10px] text-stone-400 font-mono">XI: {targetAwayOvr}</span>
                  </div>
                </div>
              </div>
              </div>

              {/* Resolution Options */}
              <div className="modal-footer-safe space-y-2 pt-3">
                {targetMatch.status === 'BLOCKED' ? (
                  <div className="space-y-2">
                    <div className="w-full p-2.5 rounded-xl bg-red-950/70 border border-red-700/80 text-center text-xs text-red-300 font-bold">
                      🔒 Partido bloqueado: {translateBlockedReason(targetMatch.blockedReason)}
                    </div>
                    {unblockFeedback && unblockFeedback.matchId === targetMatch.id && (
                      <div className={`p-2 rounded-xl text-xs font-bold text-center ${
                        unblockFeedback.success ? 'bg-emerald-950/70 border border-emerald-600 text-emerald-300' : 'bg-red-950/70 border border-red-600 text-red-300'
                      }`}>
                        {unblockFeedback.message}
                      </div>
                    )}
                    <button
                      id="btn-blocker-retry-validation"
                      onClick={() => handleRetryUnblockMatch(targetMatch)}
                      className="w-full flex items-center justify-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-500 py-2.5 text-xs font-black uppercase tracking-wider text-white shadow-md transition-all cursor-pointer"
                    >
                      <RefreshCw className="h-4 w-4" />
                      <span>Reintentar Validación de Plantilla</span>
                    </button>
                    <button
                      id="btn-blocker-cancel"
                      onClick={() => {
                        setShowPendingBlockerModal(false);
                        setUnblockFeedback(null);
                      }}
                      className="w-full rounded-xl bg-stone-800 hover:bg-stone-700 py-2.5 text-xs font-bold text-stone-300 transition-colors cursor-pointer"
                    >
                      Volver al Hub
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      id="btn-blocker-play-minute-by-minute"
                      onClick={() => {
                        setShowPendingBlockerModal(false);
                        handlePlayMatch(targetMatch);
                      }}
                      className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 py-3 text-xs font-black uppercase tracking-wider text-white shadow-lg transition-all cursor-pointer"
                    >
                      <Play className="h-4 w-4 fill-white" />
                      <span>Jugar Minuto a Minuto</span>
                    </button>

                    <button
                      id="btn-blocker-simulate-full"
                      onClick={() => {
                        setShowPendingBlockerModal(false);
                        handleSimulateMatchDirect(targetMatch);
                      }}
                      className="w-full flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 py-3 text-xs font-black uppercase tracking-wider text-white shadow-lg transition-all cursor-pointer"
                    >
                      <Zap className="h-4 w-4" />
                      <span>Simular Partido Completo</span>
                    </button>

                    <button
                      id="btn-blocker-cancel"
                      onClick={() => setShowPendingBlockerModal(false)}
                      className="w-full rounded-xl bg-stone-800 hover:bg-stone-700 py-2.5 text-xs font-bold text-stone-300 transition-colors cursor-pointer"
                    >
                      Volver al Hub
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* SECONDARY MODULE MODAL */}
      {activeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 ">
          <div className="relative w-full max-w-md rounded-2xl border border-stone-800 bg-[#121218] p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-red-950 text-red-400 border border-red-800">
                  <IconHelper
                    name={
                      gridMenuItems.find((m) => m.id === activeModal)?.iconName || 'CircleDot'
                    }
                    className="h-4 w-4"
                  />
                </div>
                <h3 className="text-base font-black text-white uppercase tracking-wide">
                  {gridMenuItems.find((m) => m.id === activeModal)?.title}
                </h3>
              </div>
              <button
                onClick={() => setActiveModal(null)}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {activeModal === 'copas' && (
                <div className="space-y-2 text-xs">
                  <div className="rounded-xl bg-stone-900 p-3 border border-stone-800">
                    <div className="font-bold text-amber-400">Torneo de Copa de Guatemala</div>
                    <div className="text-stone-300 mt-1">Cuartos de Final vs {selectedClub.id === 'cremas-fc' ? 'Atlético Rojos del Centro' : 'C.F. Cremas Capitalinos'}</div>
                    <div className="text-[11px] text-emerald-400 mt-0.5">Clásico Nacional de Copa</div>
                  </div>
                  <div className="rounded-xl bg-stone-900 p-3 border border-stone-800">
                    <div className="font-bold text-white">Copa Centroamericana CONCACAF</div>
                    <div className="text-stone-300 mt-1">Fase de Grupos: Clasificado a Cuartos</div>
                  </div>
                </div>
              )}

              {activeModal === 'entrenamiento' && (
                <div className="space-y-2 text-xs">
                  <p className="text-stone-400">Plan de entrenamiento semanal para el Torneo Apertura:</p>
                  <div className="rounded-xl bg-stone-900 p-3 border border-stone-800 flex justify-between items-center">
                    <div>
                      <div className="font-bold text-white">Plan: Presión Alta y Contragolpe Veloz</div>
                      <div className="text-stone-400 text-[11px]">Enfoque: Resistencia física y definición</div>
                    </div>
                    <span className="rounded bg-emerald-950 px-2 py-1 text-emerald-400 font-bold border border-emerald-800">
                      +2.4% Ritmo
                    </span>
                  </div>
                </div>
              )}

              {activeModal === 'estadio' && (
                <div className="space-y-2 text-xs">
                  <div className="rounded-xl bg-stone-900 p-3 border border-stone-800">
                    <div className="font-bold text-white">{selectedClub.stadium}</div>
                    <div className="text-stone-400 mt-1">Ubicación: {selectedClub.city}, {selectedClub.department}</div>
                    <div className="text-stone-400">Capacidad: {selectedClub.stadiumCapacity}</div>
                    <div className="text-emerald-400 mt-1 font-semibold">Taquilla promedio por jornada: $85,000 / Q660,000</div>
                  </div>
                </div>
              )}

              {activeModal === 'cantera' && (
                <div className="space-y-2 text-xs">
                  <p className="text-stone-400">Jóvenes promesas guatemaltecas (Sub-20):</p>
                  <div className="rounded-xl bg-stone-900 p-3 border border-stone-800">
                    <div className="font-bold text-white">Carlos 'El Tanque' Morales (18 años - Mediapunta)</div>
                    <div className="text-amber-400 font-semibold text-[11px]">Potencial: ★★★★☆ (Media 70 ➔ 85)</div>
                    <div className="text-[10px] text-stone-400 mt-0.5">Nacido en {selectedClub.department}</div>
                  </div>
                </div>
              )}

              {activeModal === 'estadisticas' && (
                <div className="space-y-2 text-xs">
                  <div className="rounded-xl bg-stone-900 p-3 border border-stone-800 flex justify-between">
                    <span>Máximo Goleador</span>
                    <span className="font-bold text-red-400">Óscar 'El Rápido' Santis (10 goles)</span>
                  </div>
                  <div className="rounded-xl bg-stone-900 p-3 border border-stone-800 flex justify-between">
                    <span>Máximo Asistente</span>
                    <span className="font-bold text-emerald-400">José 'El Zurdo' Contreras (7 asis)</span>
                  </div>
                  <div className="rounded-xl bg-stone-900 p-3 border border-stone-800 flex justify-between">
                    <span>Vallas Invictas</span>
                    <span className="font-bold text-white">7 partidos</span>
                  </div>
                </div>
              )}

              {activeModal === 'historia' && (
                <div className="space-y-3 text-xs">
                  <div className="rounded-xl bg-stone-900 p-3.5 border border-stone-800 space-y-1">
                    <div className="font-bold text-white text-sm">{selectedClub.name} ({selectedClub.alias})</div>
                    <div className="text-amber-400 font-bold flex items-center gap-1.5 mt-1">
                      <span>🏆 {selectedClub.titles} Títulos Oficiales de {selectedClub.leagueName || 'Liga'}</span>
                    </div>
                    <div className="text-stone-400">🏛️ Baluarte histórico del fútbol de {selectedClub.department || selectedClub.city || selectedClub.country}</div>
                    <div className="text-stone-500 text-[11px] pt-1 border-t border-stone-800/60 mt-2">
                      Torneo en curso: <span className="text-amber-400 font-bold">{activeTournamentName}</span>
                    </div>
                  </div>

                  {/* Registered Seasons Log */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-stone-400 uppercase tracking-wider px-1">Historial de Torneos Registrados</div>
                    {seasonHistory.length === 0 ? (
                      <div className="rounded-xl bg-stone-900/60 p-3 border border-stone-800/80 text-stone-500 text-center italic">
                        Aún no se ha completado ningún torneo en el registro continuo. Los títulos ganados al finalizar la liguilla/playoffs se sumarán aquí automáticamente.
                      </div>
                    ) : (
                      <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                        {seasonHistory.map(item => (
                          <div key={item.id} className="rounded-xl bg-stone-900 p-2.5 border border-stone-800 flex items-center justify-between">
                            <div>
                              <div className="font-bold text-stone-200">
                                {item.tournamentName || `Temporada ${item.seasonYear}`} {item.countryFlag}
                              </div>
                              <div className="text-[11px] text-stone-400">
                                Campeón: <span className="text-amber-400 font-bold">{item.championName}</span>
                                {item.runnerUpName && <span className="text-stone-500"> • Subcampeón: {item.runnerUpName}</span>}
                              </div>
                            </div>
                            {item.userIsChampion && (
                              <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-400 border border-amber-500/40 text-[10px] font-black uppercase">
                                ¡Tu Título!
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeModal === 'premios' && (
                <div className="space-y-2 text-xs">
                  <div className="rounded-xl bg-stone-900 p-3 border border-stone-800">
                    <div className="font-bold text-amber-400">Palmarés del Club ({selectedClub.titles} Títulos)</div>
                    <div className="text-stone-300 mt-1">Trofeos oficiales acumulados en la vitrina de {selectedClub.name}</div>
                  </div>
                </div>
              )}

              {activeModal === 'noticias' && (
                <div className="space-y-2 text-xs">
                  <div className="rounded-xl bg-stone-900 p-3 border border-stone-800">
                    <div className="font-bold text-white">¡Gran Clásico a la vista!</div>
                    <div className="text-stone-400 mt-1">La afición de {selectedClub.name} prepara el recibimiento en {selectedClub.stadium}.</div>
                  </div>
                  <div className="rounded-xl bg-stone-900 p-3 border border-stone-800">
                    <div className="font-bold text-emerald-400">Ampliación del presupuesto</div>
                    <div className="text-stone-400 mt-1">Nuevos patrocinadores locales aportan fondos para fichajes.</div>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-5 text-right">
              <button
                onClick={() => setActiveModal(null)}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-black uppercase text-white hover:bg-red-500 cursor-pointer"
              >
                Volver al Menú
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Match Detail Modal (Ficha del Partido) */}
      {selectedMatchDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 px-3 sm:px-4 modal-backdrop-safe">
          <div className="w-full max-w-md rounded-2xl border border-stone-800 bg-[#12121a] p-5 modal-panel-safe shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3 shrink-0">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-red-500" />
                <span className="text-xs font-bold uppercase text-white">Ficha del Partido</span>
              </div>
              <button
                onClick={() => setSelectedMatchDetails(null)}
                className="text-stone-400 hover:text-white p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="modal-body-scroll space-y-4 pt-4">
            {/* Match Header */}
            <div className="text-center space-y-1">
              <span className="inline-block px-2.5 py-0.5 rounded-md bg-red-950 text-red-400 text-[10px] font-black uppercase">
                {selectedMatchDetails.roundName}
              </span>
              <h3 className="text-base font-black text-white">{selectedMatchDetails.competitionName}</h3>
              <p className="text-xs text-stone-400">📅 {selectedMatchDetails.date || gameDate}</p>
            </div>

            {/* Score Card */}
            <div className="p-4 rounded-2xl bg-[#181824] border border-stone-800 flex items-center justify-around">
              <div className="text-center w-28">
                <div className="text-[10px] font-bold text-[#38bdf8] mb-1 uppercase tracking-tighter">
                  {detailHomeStartersOvr} OVR (XI)
                </div>
                <div 
                  className="h-12 w-12 mx-auto rounded-2xl flex items-center justify-center font-black text-base text-white shadow-md border border-white/20 mb-1"
                  style={{ backgroundColor: selectedMatchDetails.homeTeam.primaryColor || '#1e3a8a' }}
                >
                  {selectedMatchDetails.homeTeam.shortName || selectedMatchDetails.homeTeam.name.substring(0, 3)}
                </div>
                <div className="text-xs font-black text-white truncate">{selectedMatchDetails.homeTeam.name}</div>
                <div className="text-[10px] text-stone-400">Rating: {detailHomeStartersOvr} OVR</div>
              </div>

              <div className="text-center">
                {selectedMatchDetails.status === 'FINISHED' || recordedResults[selectedMatchDetails.id] ? (
                  <div className="text-2xl font-black font-mono text-amber-400">
                    {recordedResults[selectedMatchDetails.id]?.homeScore ?? selectedMatchDetails.homeScore} - {recordedResults[selectedMatchDetails.id]?.awayScore ?? selectedMatchDetails.awayScore}
                  </div>
                ) : (
                  <div className="text-lg font-black text-red-500 uppercase">VS</div>
                )}
                <div className="text-[10px] text-stone-400 mt-1">
                  {selectedMatchDetails.status === 'FINISHED' || recordedResults[selectedMatchDetails.id] ? 'Finalizado' : 'Programado'}
                </div>
              </div>

              <div className="text-center w-28">
                <div className="text-[10px] font-bold text-[#38bdf8] mb-1 uppercase tracking-tighter">
                  {detailAwayStartersOvr} OVR (XI)
                </div>
                <div 
                  className="h-12 w-12 mx-auto rounded-2xl flex items-center justify-center font-black text-base text-white shadow-md border border-white/20 mb-1"
                  style={{ backgroundColor: selectedMatchDetails.awayTeam.primaryColor || '#dc2626' }}
                >
                  {selectedMatchDetails.awayTeam.shortName || selectedMatchDetails.awayTeam.name.substring(0, 3)}
                </div>
                <div className="text-xs font-black text-white truncate">{selectedMatchDetails.awayTeam.name}</div>
                <div className="text-[10px] text-stone-400">Rating: {detailAwayStartersOvr} OVR</div>
              </div>
            </div>

            {/* Goal Scorers Section */}
            {(selectedMatchDetails.status === 'FINISHED' || recordedResults[selectedMatchDetails.id]) && (
              <div className="p-3 rounded-xl bg-[#171722] border border-stone-800 space-y-2">
                <div className="text-[10px] font-black text-amber-400 uppercase tracking-wider text-center border-b border-stone-800/80 pb-1 flex items-center justify-center gap-1">
                  <span>⚽ GOLEADORES</span>
                </div>
                {(() => {
                  const matchRec = recordedResults[selectedMatchDetails.id];
                  const goalEvents = matchRec?.goalEvents || [];
                  const homeGoalEvents = goalEvents.filter(ev => ev.team === 'home');
                  const awayGoalEvents = goalEvents.filter(ev => ev.team === 'away');

                  return (
                    <div className="grid grid-cols-2 gap-4 text-xs">
                      {/* Local Goals */}
                      <div className="text-left space-y-1">
                        <div className="text-[10px] font-bold text-stone-400 uppercase border-b border-stone-800 pb-0.5">
                          {selectedMatchDetails.homeTeam.shortName || selectedMatchDetails.homeTeam.name}
                        </div>
                        {homeGoalEvents.length > 0 ? (
                          homeGoalEvents.map((ev, idx) => (
                            <div key={`gh-h-${idx}`} className="text-stone-200 font-medium flex items-center gap-1 text-[11px]">
                              <span className="text-amber-400">⚽</span>
                              <span>{ev.scorerName} {ev.minute}'</span>
                              {ev.assistName && <span className="text-[9px] text-stone-500">({ev.assistName})</span>}
                            </div>
                          ))
                        ) : (
                          <div className="text-stone-500 italic text-[11px]">Sin goles</div>
                        )}
                      </div>

                      {/* Visitante Goals */}
                      <div className="text-right space-y-1">
                        <div className="text-[10px] font-bold text-stone-400 uppercase border-b border-stone-800 pb-0.5">
                          {selectedMatchDetails.awayTeam.shortName || selectedMatchDetails.awayTeam.name}
                        </div>
                        {awayGoalEvents.length > 0 ? (
                          awayGoalEvents.map((ev, idx) => (
                            <div key={`gh-a-${idx}`} className="text-stone-200 font-medium flex items-center justify-end gap-1 text-[11px]">
                              {ev.assistName && <span className="text-[9px] text-stone-500">({ev.assistName})</span>}
                              <span>{ev.scorerName} {ev.minute}'</span>
                              <span className="text-amber-400">⚽</span>
                            </div>
                          ))
                        ) : (
                          <div className="text-stone-500 italic text-[11px]">Sin goles</div>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* Details */}
            <div className="space-y-2 text-xs">
              <div className="p-3 rounded-xl bg-[#171722] border border-stone-800 flex justify-between items-center">
                <span className="text-stone-400">Estadio del encuentro:</span>
                <span className="font-bold text-white">{selectedMatchDetails.stadium}</span>
              </div>

              <div className="p-3 rounded-xl bg-[#171722] border border-stone-800 flex justify-between items-center">
                <span className="text-stone-400">Aforo / Asistencia:</span>
                <span className="font-bold text-white">
                  {selectedMatchDetails.attendance ? `${selectedMatchDetails.attendance.toLocaleString()} espectadores` : selectedMatchDetails.homeTeam.stadiumCapacity}
                </span>
              </div>
            </div>
            </div>

            <div className="modal-footer-safe pt-2 border-t border-stone-800 flex flex-col gap-2">
              {(selectedMatchDetails.week ?? selectedMatchDetails.round) === gameRound && selectedMatchDetails.status !== 'FINISHED' && !recordedResults[selectedMatchDetails.id] && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      const matchToPlay = selectedMatchDetails;
                      setSelectedMatchDetails(null);
                      setCurrentLiveMatch(matchToPlay);
                      setShowLiveMatch(true);
                    }}
                    className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 py-2.5 text-xs font-black uppercase tracking-wider text-white shadow-md shadow-emerald-950 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-white" />
                    Jugar
                  </button>
                  <button
                    onClick={() => {
                      const matchToSim = selectedMatchDetails;
                      setSelectedMatchDetails(null);
                      handleSimulateMatchDirect(matchToSim);
                    }}
                    className="flex-1 rounded-xl bg-indigo-600 hover:bg-indigo-500 py-2.5 text-xs font-black uppercase tracking-wider text-white shadow-md shadow-indigo-950 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Zap className="h-3.5 w-3.5" />
                    Simular
                  </button>
                </div>
              )}
              <button
                onClick={() => setSelectedMatchDetails(null)}
                className="w-full rounded-xl bg-stone-800 py-2.5 text-xs font-bold text-stone-300 hover:bg-stone-700 transition-colors cursor-pointer"
              >
                Cerrar Detalle
              </button>
            </div>
          </div>
        </div>
      )}

      {showLiveMatch && currentLiveMatch && (
        <Suspense fallback={null}>
          <LiveMatchModal
            match={currentLiveMatch}
            userClub={selectedClub}
            onClose={() => setShowLiveMatch(false)}
            onMatchComplete={handleMatchComplete}
          />
        </Suspense>
      )}

      {/* Canonical Post Match Summary Modal */}
      {showPostMatchModal && postMatchState && (
        <PostMatchSummaryModal
          isOpen={showPostMatchModal}
          onClose={() => {
            setShowPostMatchModal(false);
            setPostMatchState(undefined);
          }}
          matchState={postMatchState}
          userClubId={selectedClub.id}
        />
      )}
    </div>
  );
};
