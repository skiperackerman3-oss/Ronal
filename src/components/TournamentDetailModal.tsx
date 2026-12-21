import React, { useState, useMemo , Suspense, lazy } from 'react';
import {
  Trophy,
  Award,
  Layers,
  FileText,
  DollarSign,
  Calendar,
  Sparkles,
  Star,
  CheckCircle2,
  X,
  Target,
  Flame,
  Clock,
  Play,
  RotateCcw,
  FastForward,
  ChevronRight,
  TrendingUp
} from 'lucide-react';
import { NationalCupInfo, InternationalCompetition, ScheduledMatch, MatchState } from '../types';
import { useNavigation } from '../context/NavigationContext';
import {
  getCupTournamentData,
  simulateCupMatch,
  simulateCurrentCupPhase,
  buildInitialCupTournamentState,
  saveAllCupTournamentStates,
  getAllCupTournamentStates,
  getCupPrizeMatrix,
  CupPrizeEvent
} from '../utils/cupTournamentEngine';
import { validateAndSyncAllCompetitionPrizes } from '../services/prizeValidationEngine';
const LiveMatchModal = lazy(() => import('./match/LiveMatchModal').then(m => ({ default: m.LiveMatchModal })));
import { ALL_DATABASE_CLUBS } from '../data/clubs';

interface TournamentDetailModalProps {
  cup?: NationalCupInfo | null;
  internationalComp?: InternationalCompetition | null;
  onClose: () => void;
}

export const TournamentDetailModal: React.FC<TournamentDetailModalProps> = ({
  cup,
  internationalComp,
  onClose
}) => {
  const { gameSeed, selectedClub, addToTreasury, recordMatchResult, openModule, inspectClub } = useNavigation();

  if (!cup && !internationalComp) return null;

  const isNational = !!cup;
  const compId = isNational ? cup.id : internationalComp!.id;
  const name = isNational ? cup.name : internationalComp!.name;
  const alias = isNational ? cup.alias : internationalComp!.alias;
  const trophyIcon = isNational ? cup.trophyIcon : internationalComp!.trophyIcon;
  const flag = isNational ? cup.countryFlag : '🌎';
  const organizer = isNational ? cup.organizer : `Confederación ${internationalComp!.confederationId.toUpperCase()}`;
  const teamsCount = isNational ? cup.teamsCount : internationalComp!.teamsCount;
  const formatText = isNational ? cup.format : internationalComp!.format;
  const formatDesc = isNational ? cup.formatDescription : internationalComp!.formatDescription;
  const prizePool = isNational ? cup.cashPrizeFormatted : internationalComp!.prizePool || '$500,000 USD';
  const internationalSpot = isNational ? cup.internationalSpotPrize : internationalComp!.qualificationRule || 'Clasificación continental';

  // Dynamic tournament state (Start from 0!)
  const [tournamentState, setTournamentState] = useState(() => getCupTournamentData(compId, gameSeed));
  const [recentPrizeAlerts, setRecentPrizeAlerts] = useState<CupPrizeEvent[]>([]);
  const [simulationToast, setSimulationToast] = useState<string | null>(null);

  // Live Match State
  const [showLiveMatch, setShowLiveMatch] = useState<boolean>(false);
  const [liveMatchToPlay, setLiveMatchToPlay] = useState<ScheduledMatch | null>(null);
  const [activeSimMatchId, setActiveSimMatchId] = useState<string | null>(null);

  // Active Tab state
  const hasGroups = tournamentState.groups.length > 0;
  const [activeTab, setActiveTab] = useState<'bracket' | 'groups' | 'scorers' | 'fixture' | 'rules' | 'palmares'>(
    hasGroups ? 'groups' : 'bracket'
  );

  // Active Group tab
  const [selectedGroupIndex, setSelectedGroupIndex] = useState<number>(0);

  // Prize matrix
  const prizeMatrix = useMemo(() => {
    return getCupPrizeMatrix(compId, selectedClub.leagueId);
  }, [compId, selectedClub.leagueId]);

  // Check if managed club is participant in this tournament
  const isUserClubParticipant = useMemo(() => {
    const clubName = selectedClub.name.toLowerCase();
    const clubShort = selectedClub.shortName.toLowerCase();
    const inGroups = tournamentState.groups.some(g =>
      g.teams.some(t => t.teamName.toLowerCase().includes(clubName) || t.teamName.toLowerCase().includes(clubShort))
    );
    const inBracket = tournamentState.bracket.some(r =>
      r.matches.some(m =>
        m.homeTeamName.toLowerCase().includes(clubName) ||
        m.awayTeamName.toLowerCase().includes(clubName) ||
        m.homeTeamName.toLowerCase().includes(clubShort) ||
        m.awayTeamName.toLowerCase().includes(clubShort)
      )
    );
    return inGroups || inBracket;
  }, [tournamentState, selectedClub]);

  // Find next playable match for user's club
  const userNextPlayableMatch = useMemo(() => {
    const clubName = selectedClub.name.toLowerCase();
    const clubShort = selectedClub.shortName.toLowerCase();

    // Check in fixtures
    const fix = tournamentState.fixtureMatches.find(m =>
      m.status === 'SCHEDULED' &&
      (m.homeTeamName.toLowerCase().includes(clubName) ||
       m.awayTeamName.toLowerCase().includes(clubName) ||
       m.homeTeamName.toLowerCase().includes(clubShort) ||
       m.awayTeamName.toLowerCase().includes(clubShort))
    );
    if (fix) return fix;

    // Check in active bracket
    for (const round of tournamentState.bracket) {
      const match = round.matches.find(m =>
        m.status === 'SCHEDULED' &&
        (m.homeTeamName.toLowerCase().includes(clubName) ||
         m.awayTeamName.toLowerCase().includes(clubName) ||
         m.homeTeamName.toLowerCase().includes(clubShort) ||
         m.awayTeamName.toLowerCase().includes(clubShort)) &&
        !m.homeTeamName.includes('Ganador') &&
        !m.awayTeamName.includes('Ganador')
      );
      if (match) return match;
    }
    return null;
  }, [tournamentState, selectedClub]);

  // Handler: Process Prize Events
  const handleAwardPrizes = (prizes: CupPrizeEvent[]) => {
    if (prizes.length > 0) {
      setRecentPrizeAlerts(prev => [...prizes, ...prev]);
    }
  };

  // Handler: Simulate Single Match
  const handleSimulateSingleMatch = (matchId: string) => {
    const res = simulateCupMatch(compId, matchId, gameSeed, selectedClub.id);
    validateAndSyncAllCompetitionPrizes();
    const freshState = getCupTournamentData(compId, gameSeed);
    setTournamentState({ ...freshState });
    handleAwardPrizes(res.awardedPrizes);
    setSimulationToast(`Partido finalizado: ${res.homeScore} - ${res.awayScore}`);
    setTimeout(() => setSimulationToast(null), 3500);
  };

  // Handler: Simulate Full Current Phase
  const handleSimulateCurrentPhase = () => {
    const res = simulateCurrentCupPhase(compId, gameSeed, selectedClub.id);
    validateAndSyncAllCompetitionPrizes();
    const freshState = getCupTournamentData(compId, gameSeed);
    setTournamentState({ ...freshState });
    handleAwardPrizes(res.prizesAwarded);
    setSimulationToast(`¡Fase convalidada! Se simularon ${res.simulatedMatchesCount} partidos.`);
    setTimeout(() => setSimulationToast(null), 4000);
  };

  // Handler: Reset Tournament from 0
  const handleResetTournament = () => {
    const fresh = buildInitialCupTournamentState(compId, gameSeed);
    const allStates = getAllCupTournamentStates(gameSeed);
    allStates[compId] = fresh;
    saveAllCupTournamentStates(allStates, gameSeed);
    setTournamentState(fresh);
    setRecentPrizeAlerts([]);
    setSimulationToast('Torneo reiniciado exitosamente desde 0.');
    setTimeout(() => setSimulationToast(null), 3000);
  };

  // Handler: Play Match with Live Simulator
  const handleStartLiveMatch = (match: any) => {
    const homeClub = ALL_DATABASE_CLUBS.find(c => c.name.toLowerCase().includes(match.homeTeamName.toLowerCase())) || selectedClub;
    const awayClub = ALL_DATABASE_CLUBS.find(c => c.name.toLowerCase().includes(match.awayTeamName.toLowerCase())) || ALL_DATABASE_CLUBS[1];

    const compName = cup ? cup.name : (internationalComp?.name || 'Copa');
    const scheduledMatchObj: ScheduledMatch = {
      id: match.id || `cup_live_${Date.now()}`,
      leagueId: homeClub.leagueId || selectedClub.leagueId,
      round: 1,
      roundName: match.legInfo || 'Copa Oficial',
      date: match.date || 'Hoy',
      homeTeam: homeClub,
      awayTeam: awayClub,
      stadium: match.stadium || homeClub.stadium,
      status: 'SCHEDULED',
      competitionType: cup ? 'COPA_NACIONAL' : 'INTERNACIONAL',
      competitionName: compName
    };

    setActiveSimMatchId(match.id);
    setLiveMatchToPlay(scheduledMatchObj);
    setShowLiveMatch(true);
  };

  const handleLiveMatchComplete = (homeScore: number, awayScore: number, matchState: MatchState) => {
    if (activeSimMatchId) {
      recordMatchResult(activeSimMatchId, homeScore, awayScore, matchState);
      const freshState = getCupTournamentData(compId, gameSeed);
      setTournamentState({ ...freshState });
    }
    setShowLiveMatch(false);
    setLiveMatchToPlay(null);
    setActiveSimMatchId(null);
    setSimulationToast(`¡Resultado registrado con éxito! (${homeScore} - ${awayScore})`);
    setTimeout(() => setSimulationToast(null), 3500);
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md overflow-y-auto animate-in fade-in duration-200">
        <div
          className="relative w-full max-w-5xl rounded-3xl border border-stone-800 bg-[#12121a] shadow-2xl shadow-black/90 overflow-hidden my-auto max-h-[92dvh] flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Glow ambient background */}
          <div className="absolute -top-20 -right-20 h-72 w-72 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-20 -left-20 h-72 w-72 rounded-full bg-emerald-600/10 blur-3xl pointer-events-none" />

          {/* ========================================================================= */}
          {/* HEADER */}
          {/* ========================================================================= */}
          <div className="p-5 sm:p-6 border-b border-stone-800/80 bg-gradient-to-r from-[#171723] via-[#14141e] to-[#171723] relative shrink-0">
            <button
              onClick={onClose}
              className="absolute top-5 right-5 rounded-full bg-stone-900/90 border border-stone-800 p-2 text-stone-400 hover:text-white hover:bg-stone-800 transition-all shadow-md z-10"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pr-10">
              <div className="flex items-start gap-4">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-stone-900 to-[#222233] border border-amber-500/30 text-3xl shadow-xl shrink-0">
                  {trophyIcon}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xl">{flag}</span>
                    <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">{name}</h2>
                    <span className="rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2.5 py-0.5 text-[11px] font-black uppercase">
                      {isNational ? 'Copa Nacional' : 'Competición Internacional'}
                    </span>
                  </div>
                  <p className="text-xs text-stone-400 mt-1 font-medium flex items-center gap-1.5 flex-wrap">
                    <span>{alias}</span>
                    <span>•</span>
                    <span className="text-stone-300">Org: {organizer}</span>
                    <span>•</span>
                    <span className="text-stone-300 font-bold">{teamsCount} Clubes</span>
                  </p>
                </div>
              </div>

              {/* Status and Action Buttons */}
              <div className="flex items-center gap-3 flex-wrap sm:flex-nowrap">
                <div className="rounded-xl bg-stone-900/90 border border-stone-800 p-2.5 text-right">
                  <span className="text-[10px] text-stone-400 block uppercase font-bold">Fase en Curso</span>
                  <span className="text-xs font-black text-emerald-400 flex items-center gap-1 justify-end">
                    <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
                    {tournamentState.currentPhaseName}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      onClose();
                      openModule('calendario');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 px-3.5 py-2 text-xs font-black text-white transition-all shadow-lg shadow-red-950/40 cursor-pointer"
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    <span>Ver en Calendario Oficial</span>
                  </button>

                  <button
                    onClick={handleResetTournament}
                    title="Reiniciar torneo desde 0"
                    className="rounded-xl bg-stone-900 border border-stone-800 p-2 text-stone-400 hover:text-rose-400 hover:bg-stone-800 transition-all cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Calendar Integration Info Banner */}
            <div className="mt-3 py-2 px-3.5 rounded-xl bg-blue-950/40 border border-blue-800/50 text-xs text-blue-200 font-medium flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-blue-400 shrink-0" />
                <span>
                  <strong>Calendario Intercalado:</strong> Los partidos de esta copa están programados entre las fechas de Liga y se juegan directamente desde el <strong>Calendario Oficial</strong>.
                </span>
              </div>
              <button
                onClick={() => {
                  onClose();
                  openModule('calendario');
                }}
                className="text-[11px] font-bold text-amber-400 hover:text-amber-300 underline shrink-0 cursor-pointer"
              >
                Ir a Calendario &rarr;
              </button>
            </div>

            {/* Notification Banner */}
            {simulationToast && (
              <div className="mt-3 py-1.5 px-3 rounded-lg bg-emerald-950/90 border border-emerald-800/80 text-xs text-emerald-300 font-bold flex items-center gap-2 animate-in fade-in">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <span>{simulationToast}</span>
              </div>
            )}

            {/* Prize Alert Banner */}
            {recentPrizeAlerts.length > 0 && (
              <div className="mt-3 p-3 rounded-xl bg-amber-950/80 border border-amber-600/60 text-xs text-amber-200 font-bold flex items-center justify-between gap-3 animate-in slide-in-from-top-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-amber-400" />
                  <span>
                    🎉 <strong>{recentPrizeAlerts[0].stageName}</strong>: ¡Se han depositado{' '}
                    <strong className="text-white">${recentPrizeAlerts[0].prizeUSD.toLocaleString()} USD</strong> en las arcas de {selectedClub.name}!
                  </span>
                </div>
                <button
                  onClick={() => setRecentPrizeAlerts([])}
                  className="text-stone-400 hover:text-white text-xs underline"
                >
                  Ocultar
                </button>
              </div>
            )}

            {/* ========================================================================= */}
            {/* NAVIGATION TABS */}
            {/* ========================================================================= */}
            <div className="flex items-center gap-2 overflow-x-auto pt-4 mt-2 border-t border-stone-800/60 scrollbar-none">
              {hasGroups && (
                <button
                  onClick={() => setActiveTab('groups')}
                  className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-black transition-all shrink-0 ${
                    activeTab === 'groups'
                      ? 'bg-amber-500 text-stone-950 shadow-md shadow-amber-950/40'
                      : 'border border-stone-800 bg-[#101017] text-stone-400 hover:bg-stone-800 hover:text-stone-200'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>Fase de Grupos ({tournamentState.groups.length})</span>
                </button>
              )}

              <button
                onClick={() => setActiveTab('bracket')}
                className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-black transition-all shrink-0 ${
                  activeTab === 'bracket'
                    ? 'bg-amber-500 text-stone-950 shadow-md shadow-amber-950/40'
                    : 'border border-stone-800 bg-[#101017] text-stone-400 hover:bg-stone-800 hover:text-stone-200'
                }`}
              >
                <Trophy className="h-3.5 w-3.5" />
                <span>Llaves de Eliminatorias ({tournamentState.bracket.length} Rondas)</span>
              </button>

              <button
                onClick={() => setActiveTab('scorers')}
                className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-black transition-all shrink-0 ${
                  activeTab === 'scorers'
                    ? 'bg-amber-500 text-stone-950 shadow-md shadow-amber-950/40'
                    : 'border border-stone-800 bg-[#101017] text-stone-400 hover:bg-stone-800 hover:text-stone-200'
                }`}
              >
                <Target className="h-3.5 w-3.5" />
                <span>Goleadores & Asistencias ({tournamentState.topScorers.length})</span>
              </button>

              <button
                onClick={() => setActiveTab('fixture')}
                className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-black transition-all shrink-0 ${
                  activeTab === 'fixture'
                    ? 'bg-amber-500 text-stone-950 shadow-md shadow-amber-950/40'
                    : 'border border-stone-800 bg-[#101017] text-stone-400 hover:bg-stone-800 hover:text-stone-200'
                }`}
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>Calendario & Partidos ({tournamentState.fixtureMatches.length})</span>
              </button>

              <button
                onClick={() => setActiveTab('rules')}
                className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-black transition-all shrink-0 ${
                  activeTab === 'rules'
                    ? 'bg-amber-500 text-stone-950 shadow-md shadow-amber-950/40'
                    : 'border border-stone-800 bg-[#101017] text-stone-400 hover:bg-stone-800 hover:text-stone-200'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Premios & Bolsa Económica</span>
              </button>

              <button
                onClick={() => setActiveTab('palmares')}
                className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-black transition-all shrink-0 ${
                  activeTab === 'palmares'
                    ? 'bg-amber-500 text-stone-950 shadow-md shadow-amber-950/40'
                    : 'border border-stone-800 bg-[#101017] text-stone-400 hover:bg-stone-800 hover:text-stone-200'
                }`}
              >
                <Star className="h-3.5 w-3.5" />
                <span>Palmarés Histórico</span>
              </button>
            </div>
          </div>

          {/* ========================================================================= */}
          {/* MODAL BODY (SCROLLABLE CONTENT) */}
          {/* ========================================================================= */}
          <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-6">

            {/* ===================================================================== */}
            {/* TAB: FASE DE GRUPOS */}
            {/* ===================================================================== */}
            {activeTab === 'groups' && (
              <div className="space-y-5">
                {/* Group Selector Bar */}
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {tournamentState.groups.map((group, idx) => (
                      <button
                        key={idx}
                        onClick={() => setSelectedGroupIndex(idx)}
                        className={`rounded-xl px-4 py-2 text-xs font-black transition-all border ${
                          selectedGroupIndex === idx
                            ? 'border-amber-500 bg-amber-500/15 text-amber-300 shadow-md'
                            : 'border-stone-800 bg-[#151522] text-stone-400 hover:bg-stone-800 hover:text-stone-200'
                        }`}
                      >
                        {group.name}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-3 text-[11px] text-stone-400">
                    <span className="flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Clasifica a Eliminatorias
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> En Disputa
                    </span>
                  </div>
                </div>

                {/* Group Standings Table */}
                {tournamentState.groups[selectedGroupIndex] && (
                  <div className="rounded-2xl border border-stone-800 bg-[#151522] overflow-hidden shadow-xl">
                    <div className="p-4 border-b border-stone-800/80 bg-stone-900/60 flex justify-between items-center">
                      <h3 className="text-sm font-black text-white flex items-center gap-2">
                        <Layers className="h-4 w-4 text-amber-400" />
                        <span>Tabla de Posiciones Oficial • {tournamentState.groups[selectedGroupIndex].name}</span>
                      </h3>
                      <span className="text-xs font-bold text-stone-400">
                        {tournamentState.groups[selectedGroupIndex].teams.length} Equipos Participantes
                      </span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-stone-800/80 bg-stone-950/40 text-stone-400">
                            <th className="p-3 font-black text-center w-10">#</th>
                            <th className="p-3 font-black">Club</th>
                            <th className="p-3 font-black text-center">PJ</th>
                            <th className="p-3 font-black text-center">G</th>
                            <th className="p-3 font-black text-center">E</th>
                            <th className="p-3 font-black text-center">P</th>
                            <th className="p-3 font-black text-center">GF</th>
                            <th className="p-3 font-black text-center">GC</th>
                            <th className="p-3 font-black text-center">DG</th>
                            <th className="p-3 font-black text-center">Pts</th>
                            <th className="p-3 font-black text-center">Estado</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-800/60 text-stone-300">
                          {tournamentState.groups[selectedGroupIndex].teams.map((t) => {
                            const isUser = t.teamName.toLowerCase().includes(selectedClub.name.toLowerCase()) ||
                                           t.teamName.toLowerCase().includes(selectedClub.shortName.toLowerCase());
                            const isTop = t.pos <= 2 && t.played > 0;
                            const isPlayin = t.status === 'PLAYIN';

                            return (
                              <tr
                                key={t.teamName}
                                className={`transition-colors ${
                                  isUser
                                    ? 'bg-amber-500/10 font-bold border-l-2 border-amber-500'
                                    : isTop
                                    ? 'bg-emerald-950/15 font-medium'
                                    : isPlayin
                                    ? 'bg-amber-950/15'
                                    : 'hover:bg-stone-900/40'
                                }`}
                              >
                                <td className="p-3 text-center">
                                  <span
                                    className={`inline-flex h-6 w-6 items-center justify-center rounded-lg text-xs font-black ${
                                      isTop
                                        ? 'bg-emerald-500 text-stone-950 shadow-sm'
                                        : isPlayin
                                        ? 'bg-amber-500/80 text-stone-950'
                                        : 'bg-stone-800 text-stone-400'
                                    }`}
                                  >
                                    {t.pos}
                                  </span>
                                </td>
                                <td 
                                  onClick={(e) => { e.stopPropagation(); inspectClub(t.teamName); }}
                                  className="p-3 font-bold text-white flex items-center gap-2 cursor-pointer hover:underline hover:text-amber-300 transition-colors"
                                  title={`Ver menú de ${t.teamName}`}
                                >
                                  <span className="text-base">{t.teamFlag}</span>
                                  <span>{t.teamName}</span>
                                  {isUser && (
                                    <span className="rounded bg-amber-500 text-stone-950 px-1.5 py-0.5 text-[9px] font-black uppercase">
                                      Mi Club
                                    </span>
                                  )}
                                </td>
                                <td className="p-3 text-center font-mono">{t.played}</td>
                                <td className="p-3 text-center font-mono text-emerald-400 font-bold">{t.won}</td>
                                <td className="p-3 text-center font-mono text-stone-400">{t.drawn}</td>
                                <td className="p-3 text-center font-mono text-red-400">{t.lost}</td>
                                <td className="p-3 text-center font-mono">{t.gf}</td>
                                <td className="p-3 text-center font-mono">{t.ga}</td>
                                <td className={`p-3 text-center font-mono font-bold ${t.gd > 0 ? 'text-emerald-400' : t.gd < 0 ? 'text-red-400' : 'text-stone-400'}`}>
                                  {t.gd > 0 ? `+${t.gd}` : t.gd}
                                </td>
                                <td className="p-3 text-center font-mono font-black text-amber-300 text-sm">
                                  {t.points}
                                </td>
                                <td className="p-3 text-center">
                                  {t.status === 'QUALIFIED' && (
                                    <span className="rounded-md bg-emerald-950/80 border border-emerald-800 px-2 py-0.5 text-[10px] font-black text-emerald-400">
                                      Clasificado
                                    </span>
                                  )}
                                  {t.status === 'PLAYIN' && (
                                    <span className="rounded-md bg-amber-950/80 border border-amber-800 px-2 py-0.5 text-[10px] font-black text-amber-400">
                                      En Disputa
                                    </span>
                                  )}
                                  {t.status === 'ELIMINATED' && (
                                    <span className="rounded-md bg-stone-900 border border-stone-800 px-2 py-0.5 text-[10px] font-bold text-stone-500">
                                      Eliminado
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ===================================================================== */}
            {/* TAB: LLAVES DE ELIMINATORIAS (BRACKET) */}
            {/* ===================================================================== */}
            {activeTab === 'bracket' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-black text-white flex items-center gap-2">
                      <Trophy className="h-5 w-5 text-amber-400" />
                      <span>Cuadro Oficial de Eliminatorias y Cruces</span>
                    </h3>
                    <p className="text-xs text-stone-400 mt-0.5">
                      Fases eliminatorias directas con progresión de ganadores en tiempo real
                    </p>
                  </div>
                  <span className="rounded-full bg-stone-900 border border-stone-800 px-3 py-1 text-xs font-bold text-amber-300">
                    {tournamentState.bracket.length} Rondas Eliminatorias
                  </span>
                </div>

                {tournamentState.bracket.length === 0 ? (
                  <div className="rounded-2xl border border-stone-800 bg-[#151522] p-8 text-center text-stone-400 text-xs">
                    Aún no se han sorteado las llaves eliminatorias para este torneo.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {tournamentState.bracket.map((round, rIdx) => (
                      <div
                        key={rIdx}
                        className="rounded-2xl border border-stone-800 bg-[#151522] p-4 flex flex-col justify-between shadow-lg relative overflow-hidden"
                      >
                        <div className="flex items-center justify-between pb-3 mb-3 border-b border-stone-800/80">
                          <span className="text-xs font-black text-amber-400 uppercase tracking-wide">
                            {round.name}
                          </span>
                          <span className="rounded-md bg-stone-900 border border-stone-800 px-2 py-0.5 text-[10px] font-bold text-stone-400">
                            {round.matches.length} {round.matches.length === 1 ? 'Final' : 'Llaves'}
                          </span>
                        </div>

                        <div className="space-y-3">
                          {round.matches.map((match) => {
                            const isFinished = match.status === 'FINISHED';
                            const isHomeWinner = match.winnerTeamName === match.homeTeamName;
                            const isAwayWinner = match.winnerTeamName === match.awayTeamName;
                            const isUserClub =
                              match.homeTeamName.toLowerCase().includes(selectedClub.name.toLowerCase()) ||
                              match.awayTeamName.toLowerCase().includes(selectedClub.name.toLowerCase());

                            return (
                              <div
                                key={`modal_bracket_${round.name}_${match.id}`}
                                className={`rounded-xl border p-3 text-xs transition-all ${
                                  isUserClub
                                    ? 'border-amber-500/80 bg-amber-500/10 shadow-lg'
                                    : isFinished
                                    ? 'border-stone-800 bg-stone-900/80 shadow-md'
                                    : 'border-stone-800/60 bg-stone-950/60'
                                }`}
                              >
                                <div className="flex justify-between items-center text-[10px] text-stone-400 mb-2">
                                  <span className="font-bold">{match.legInfo || 'Eliminatoria Oficial'}</span>
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className={`rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${
                                        isFinished
                                          ? 'bg-stone-800 text-stone-300'
                                          : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                                      }`}
                                    >
                                      {isFinished ? 'Finalizado' : 'Por Jugar'}
                                    </span>
                                    {!isFinished && (
                                      <button
                                        onClick={() => handleSimulateSingleMatch(match.id)}
                                        className="rounded bg-amber-500 hover:bg-amber-400 text-stone-950 px-1.5 py-0.5 text-[9px] font-black"
                                      >
                                        Simular
                                      </button>
                                    )}
                                  </div>
                                </div>

                                {/* Home Team */}
                                <div className="flex justify-between items-center py-1">
                                  <div 
                                    onClick={(e) => { e.stopPropagation(); inspectClub(match.homeTeamName); }}
                                    className="flex items-center gap-2 truncate max-w-[75%] cursor-pointer hover:underline hover:text-amber-300 transition-colors"
                                    title={`Ver menú de ${match.homeTeamName}`}
                                  >
                                    <span>{match.homeTeamFlag || flag}</span>
                                    <span className={`truncate ${isHomeWinner ? 'font-black text-white' : 'text-stone-300'}`}>
                                      {match.homeTeamName}
                                    </span>
                                  </div>
                                  <span className="font-mono font-black text-stone-100 text-sm">
                                    {match.homeScore !== undefined ? match.homeScore : '-'}
                                  </span>
                                </div>

                                {/* Away Team */}
                                <div className="flex justify-between items-center py-1">
                                  <div 
                                    onClick={(e) => { e.stopPropagation(); inspectClub(match.awayTeamName); }}
                                    className="flex items-center gap-2 truncate max-w-[75%] cursor-pointer hover:underline hover:text-amber-300 transition-colors"
                                    title={`Ver menú de ${match.awayTeamName}`}
                                  >
                                    <span>{match.awayTeamFlag || flag}</span>
                                    <span className={`truncate ${isAwayWinner ? 'font-black text-white' : 'text-stone-300'}`}>
                                      {match.awayTeamName}
                                    </span>
                                  </div>
                                  <span className="font-mono font-black text-stone-100 text-sm">
                                    {match.awayScore !== undefined ? match.awayScore : '-'}
                                  </span>
                                </div>

                                {/* Penalties or Aggregate score */}
                                {(match.penaltyScore || match.aggregateScore) && (
                                  <div className="mt-2 pt-1.5 border-t border-stone-800 flex justify-between items-center text-[10px]">
                                    {match.aggregateScore && (
                                      <span className="text-stone-400 font-mono font-bold">
                                        Global: <strong className="text-amber-400">{match.aggregateScore}</strong>
                                      </span>
                                    )}
                                    {match.penaltyScore && (
                                      <span className="text-amber-400 font-mono font-black ml-auto">
                                        {match.penaltyScore}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Play-In / Repechaje Bracket if exists */}
                {tournamentState.playInBracket && tournamentState.playInBracket.length > 0 && (
                  <div className="mt-6 pt-6 border-t border-stone-800 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-black text-amber-400 uppercase tracking-wide flex items-center gap-2">
                          <Sparkles className="h-4 w-4 text-amber-400" />
                          <span>Repechaje / Play-In de Clasificación a Concacaf Champions Cup</span>
                        </h4>
                        <p className="text-xs text-stone-400 mt-0.5">
                          Disputado por los 4 clubes perdedores de Cuartos de Final por los 2 últimos cupos
                        </p>
                      </div>
                      <span className="rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 px-3 py-0.5 text-xs font-bold">
                        2 Cupos Directos
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {tournamentState.playInBracket[0].matches.map((match) => {
                        const isFinished = match.status === 'FINISHED';
                        const isHomeWinner = match.winnerTeamName === match.homeTeamName;
                        const isAwayWinner = match.winnerTeamName === match.awayTeamName;
                        const isUserClub =
                          match.homeTeamName.toLowerCase().includes(selectedClub.name.toLowerCase()) ||
                          match.awayTeamName.toLowerCase().includes(selectedClub.name.toLowerCase());

                        return (
                          <div
                            key={`modal_playin_${match.id}`}
                            className={`rounded-2xl border p-4 text-xs transition-all ${
                              isUserClub
                                ? 'border-amber-500/80 bg-amber-500/10 shadow-lg'
                                : isFinished
                                ? 'border-stone-800 bg-stone-900/80 shadow-md'
                                : 'border-stone-800/60 bg-stone-950/60'
                            }`}
                          >
                            <div className="flex justify-between items-center text-[10px] text-stone-400 mb-2">
                              <span className="font-bold">{match.legInfo || 'Play-In Ida y Vuelta'}</span>
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${
                                    isFinished
                                      ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-800/60'
                                      : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                                  }`}
                                >
                                  {isFinished ? `Clasifica: ${match.winnerTeamName}` : 'Por Jugar'}
                                </span>
                                {!isFinished && (
                                  <button
                                    onClick={() => handleSimulateSingleMatch(match.id)}
                                    className="rounded bg-amber-500 hover:bg-amber-400 text-stone-950 px-1.5 py-0.5 text-[9px] font-black"
                                  >
                                    Simular
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Home */}
                            <div className="flex justify-between items-center py-1">
                              <div className="flex items-center gap-2 truncate max-w-[75%]">
                                <span>{match.homeTeamFlag || flag}</span>
                                <span className={`truncate ${isHomeWinner ? 'font-black text-white' : 'text-stone-300'}`}>
                                  {match.homeTeamName}
                                </span>
                              </div>
                              <span className="font-mono font-black text-stone-100 text-sm">
                                {match.homeScore !== undefined ? match.homeScore : '-'}
                              </span>
                            </div>

                            {/* Away */}
                            <div className="flex justify-between items-center py-1">
                              <div className="flex items-center gap-2 truncate max-w-[75%]">
                                <span>{match.awayTeamFlag || flag}</span>
                                <span className={`truncate ${isAwayWinner ? 'font-black text-white' : 'text-stone-300'}`}>
                                  {match.awayTeamName}
                                </span>
                              </div>
                              <span className="font-mono font-black text-stone-100 text-sm">
                                {match.awayScore !== undefined ? match.awayScore : '-'}
                              </span>
                            </div>

                            {(match.penaltyScore || match.aggregateScore) && (
                              <div className="mt-2 pt-1.5 border-t border-stone-800 flex justify-between items-center text-[10px]">
                                {match.aggregateScore && (
                                  <span className="text-stone-400 font-mono font-bold">
                                    Global: <strong className="text-amber-400">{match.aggregateScore}</strong>
                                  </span>
                                )}
                                {match.penaltyScore && (
                                  <span className="text-amber-400 font-mono font-black ml-auto">
                                    {match.penaltyScore}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Officially Qualified List */}
                {tournamentState.qualifiedToNextCup && tournamentState.qualifiedToNextCup.length > 0 && (
                  <div className="mt-6 rounded-2xl border border-emerald-800/60 bg-emerald-950/20 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-black uppercase text-emerald-400 flex items-center gap-1.5">
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Cupos Oficiales a Concacaf Champions Cup ({tournamentState.qualifiedToNextCup.length})</span>
                      </h4>
                      <span className="text-[10px] font-bold text-emerald-300 uppercase tracking-wider">
                        Sembramiento Oficial
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {tournamentState.qualifiedToNextCup.slice(0, 6).map((team, idx) => {
                        const seeds = [
                          { label: 'Centroamérica 1 (Campeón)', stage: 'Fase de Octavos (Sede Principal)' },
                          { label: 'Centroamérica 2 (Subcampeón)', stage: 'Primera Ronda de Concacaf' },
                          { label: 'Centroamérica 3 (Semifinalista Top)', stage: 'Primera Ronda de Concacaf' },
                          { label: 'Centroamérica 4 (Semifinalista)', stage: 'Primera Ronda de Concacaf' },
                          { label: 'Centroamérica 5 (Repechaje A)', stage: 'Primera Ronda de Concacaf' },
                          { label: 'Centroamérica 6 (Repechaje B)', stage: 'Primera Ronda de Concacaf' }
                        ];
                        const seed = seeds[idx] || { label: `Centroamérica ${idx + 1}`, stage: 'Primera Ronda de Concacaf' };
                        const isChampion = idx === 0;

                        return (
                          <div
                            key={idx}
                            className={`flex flex-col justify-between rounded-xl p-3 border transition-all ${
                              isChampion
                                ? 'bg-amber-950/30 border-amber-500/50 shadow-[0_0_12px_-3px_rgba(245,158,11,0.2)]'
                                : 'bg-emerald-900/10 border-emerald-800/40 hover:border-emerald-700/60'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <div className={`flex h-6 w-6 items-center justify-center rounded-lg text-xs font-black ${
                                  isChampion ? 'bg-amber-500 text-amber-950' : 'bg-emerald-800 text-emerald-200'
                                }`}>
                                  {idx + 1}
                                </div>
                                <span className="font-extrabold text-white text-sm">{team}</span>
                              </div>
                              {isChampion && <Trophy className="h-4 w-4 text-amber-400 shrink-0" />}
                            </div>
                            <div className="mt-2.5 flex flex-col gap-0.5 border-t border-dashed border-stone-850 pt-2">
                              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wide">{seed.label}</span>
                              <span className={`text-[10px] font-black ${isChampion ? 'text-amber-400' : 'text-emerald-400'}`}>
                                {seed.stage}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ===================================================================== */}
            {/* TAB: GOLEADORES Y ASISTENCIAS */}
            {/* ===================================================================== */}
            {activeTab === 'scorers' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-black text-white flex items-center gap-2">
                      <Flame className="h-5 w-5 text-amber-500" />
                      <span>Tabla Oficial de Goleadores y Asistencias</span>
                    </h3>
                    <p className="text-xs text-stone-400 mt-0.5">
                      Goles anotados en los partidos disputados de esta copa (inicia en 0 y se actualiza en vivo)
                    </p>
                  </div>
                  <span className="rounded-full bg-amber-500/10 border border-amber-500/30 px-3 py-1 text-xs font-bold text-amber-300">
                    Botín de Oro en Disputa
                  </span>
                </div>

                {tournamentState.topScorers.length === 0 ? (
                  <div className="rounded-2xl border border-stone-800 bg-[#151522] p-8 text-center text-stone-400 text-xs space-y-2">
                    <Target className="h-8 w-8 text-stone-600 mx-auto" />
                    <p className="font-bold text-stone-300">Aún no se han registrado goles en esta edición.</p>
                    <p className="text-[11px] text-stone-500">
                      Juega o simula partidos para que los goleadores y sus asistencias aparezcan en esta tabla.
                    </p>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-stone-800 bg-[#151522] overflow-hidden shadow-xl">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-stone-800/80 bg-stone-900/60 text-stone-400">
                            <th className="p-3.5 font-black text-center w-12">#</th>
                            <th className="p-3.5 font-black">Futbolista</th>
                            <th className="p-3.5 font-black">Club</th>
                            <th className="p-3.5 font-black text-center">Pos</th>
                            <th className="p-3.5 font-black text-center">PJ</th>
                            <th className="p-3.5 font-black text-center">Goles</th>
                            <th className="p-3.5 font-black text-center">Asistencias</th>
                            <th className="p-3.5 font-black text-center">Penales</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-800/60 text-stone-300">
                          {tournamentState.topScorers.map((scorer) => {
                            const isLeader = scorer.pos === 1;
                            const isUserClub = scorer.teamName.toLowerCase().includes(selectedClub.name.toLowerCase());

                            return (
                              <tr
                                key={`${scorer.name}_${scorer.teamName}`}
                                className={`transition-colors ${
                                  isUserClub
                                    ? 'bg-amber-500/10 font-bold'
                                    : isLeader
                                    ? 'bg-amber-950/20 font-medium'
                                    : 'hover:bg-stone-900/40'
                                }`}
                              >
                                <td className="p-3.5 text-center">
                                  <span
                                    className={`inline-flex h-6 w-6 items-center justify-center rounded-lg text-xs font-black ${
                                      isLeader
                                        ? 'bg-amber-500 text-stone-950 shadow-md shadow-amber-950/50'
                                        : 'bg-stone-800 text-stone-400'
                                    }`}
                                  >
                                    {scorer.pos}
                                  </span>
                                </td>
                                <td className="p-3.5 font-bold text-white flex items-center gap-2">
                                  <span className="text-base">{scorer.teamFlag}</span>
                                  <span>{scorer.name}</span>
                                  {isLeader && (
                                    <span className="rounded bg-amber-500/20 text-amber-400 border border-amber-500/40 px-1.5 py-0.5 text-[9px] font-black uppercase">
                                      Líder
                                    </span>
                                  )}
                                  {isUserClub && (
                                    <span className="rounded bg-amber-500 text-stone-950 px-1 py-0.5 text-[9px] font-black uppercase">
                                      Mi Jugador
                                    </span>
                                  )}
                                </td>
                                <td className="p-3.5 text-stone-300 font-medium">
                                  {scorer.teamName}
                                </td>
                                <td className="p-3.5 text-center">
                                  <span className="rounded bg-stone-800 px-1.5 py-0.5 text-[10px] font-bold text-stone-400">
                                    {scorer.position}
                                  </span>
                                </td>
                                <td className="p-3.5 text-center font-mono">{scorer.matches}</td>
                                <td className="p-3.5 text-center font-mono font-black text-emerald-400 text-base">
                                  {scorer.goals}
                                </td>
                                <td className="p-3.5 text-center font-mono text-stone-300 font-bold">
                                  {scorer.assists ?? 0}
                                </td>
                                <td className="p-3.5 text-center font-mono text-stone-400">
                                  {scorer.penalties ?? 0}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ===================================================================== */}
            {/* TAB: CALENDARIO Y PARTIDOS (FIXTURE) */}
            {/* ===================================================================== */}
            {activeTab === 'fixture' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-black text-white flex items-center gap-2">
                      <Calendar className="h-5 w-5 text-indigo-400" />
                      <span>Calendario Oficial de Partidos (Fixture)</span>
                    </h3>
                    <p className="text-xs text-stone-400 mt-0.5">
                      Cronograma de cotejos, sedes, fechas oficiales y resultados registrados
                    </p>
                  </div>
                  <span className="rounded-full bg-stone-900 border border-stone-800 px-3 py-1 text-xs font-bold text-stone-300">
                    {tournamentState.fixtureMatches.length} Partidos Registrados
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {tournamentState.fixtureMatches.map((match) => {
                    const isFinished = match.status === 'FINISHED';
                    const isUserMatch =
                      match.homeTeamName.toLowerCase().includes(selectedClub.name.toLowerCase()) ||
                      match.awayTeamName.toLowerCase().includes(selectedClub.name.toLowerCase());

                    return (
                      <div
                        key={`modal_fixture_${match.id}`}
                        className={`rounded-2xl border p-4 flex flex-col justify-between shadow-lg transition-all ${
                          isUserMatch
                            ? 'border-amber-500/80 bg-amber-500/10 shadow-amber-950/20'
                            : 'border-stone-800 bg-[#151522]'
                        }`}
                      >
                        <div className="flex justify-between items-center pb-2.5 mb-2.5 border-b border-stone-800/80 text-[11px]">
                          <span className="font-bold text-amber-400">{match.phase}</span>
                          <div className="flex items-center gap-2">
                            <span className="text-stone-400 flex items-center gap-1 font-mono">
                              <Clock className="h-3 w-3" /> {match.date}
                            </span>
                            {!isFinished && isUserMatch && (
                              <button
                                onClick={() => handleStartLiveMatch(match)}
                                className="rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white px-2 py-0.5 text-[10px] font-black flex items-center gap-1 shadow-sm"
                              >
                                <Play className="h-2.5 w-2.5 fill-white" /> Jugar
                              </button>
                            )}
                            {!isFinished && (
                              <button
                                onClick={() => handleSimulateSingleMatch(match.id)}
                                className="rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 px-2 py-0.5 text-[10px] font-black shadow-sm"
                              >
                                Simular
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between py-2">
                          {/* Home Team */}
                          <div className="flex items-center gap-2 max-w-[42%] truncate">
                            <span className="text-lg">{match.homeTeamFlag}</span>
                            <span className="font-bold text-white text-xs truncate">{match.homeTeamName}</span>
                          </div>

                          {/* Score Badge */}
                          <div className="px-3 py-1 rounded-xl bg-stone-900 border border-stone-800 text-center shrink-0">
                            <span className="font-mono font-black text-sm text-stone-100">
                              {isFinished ? `${match.homeScore} - ${match.awayScore}` : 'vs'}
                            </span>
                          </div>

                          {/* Away Team */}
                          <div className="flex items-center gap-2 max-w-[42%] justify-end truncate">
                            <span className="font-bold text-white text-xs truncate text-right">{match.awayTeamName}</span>
                            <span className="text-lg">{match.awayTeamFlag}</span>
                          </div>
                        </div>

                        {match.stadium && (
                          <div className="mt-2.5 pt-2 border-t border-stone-800/60 flex justify-between items-center text-[10px] text-stone-400">
                            <span>🏟️ {match.stadium}</span>
                            {match.legInfo && <span className="font-bold text-stone-300">{match.legInfo}</span>}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ===================================================================== */}
            {/* TAB: PREMIOS Y BOLSA ECONÓMICA */}
            {/* ===================================================================== */}
            {activeTab === 'rules' && (
              <div className="space-y-6">
                {/* Prize & Spot Banner */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-emerald-900/50 bg-emerald-950/20 p-5 shadow-lg flex items-start gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-900/40 text-emerald-400 border border-emerald-800 text-xl shrink-0">
                      <Trophy className="h-6 w-6" />
                    </div>
                    <div>
                      <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-wide">Clasificación & Cupo Internacional</span>
                      <h4 className="text-sm font-black text-white mt-1">{internationalSpot}</h4>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-amber-900/50 bg-amber-950/20 p-5 shadow-lg flex items-start gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-900/40 text-amber-400 border border-amber-800 text-xl shrink-0">
                      <DollarSign className="h-6 w-6" />
                    </div>
                    <div>
                      <span className="text-[11px] font-bold text-amber-400 uppercase tracking-wide">Bolsa Económica & Premios</span>
                      <h4 className="text-sm font-black text-amber-300 mt-1">{prizePool}</h4>
                    </div>
                  </div>
                </div>

                {/* Economic Prizes Earned Breakdown */}
                <div className="rounded-2xl bg-stone-900/70 border border-stone-800 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-black uppercase text-amber-400 flex items-center gap-1.5">
                      <TrendingUp className="h-4 w-4" />
                      <span>Estructura de Premios Económicos en Dólares (USD)</span>
                    </h4>
                    <span className="text-[11px] font-bold text-stone-400">
                      Se acreditan automáticamente en la tesorería de {selectedClub.name}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    <div className={`rounded-xl border p-3.5 flex flex-col justify-between ${
                      tournamentState.awardedUserPrizes.includes(`${compId}_group_stage_qualify`)
                        ? 'border-emerald-500 bg-emerald-950/30'
                        : 'border-stone-800 bg-[#151522]'
                    }`}>
                      <span className="text-[10px] font-bold uppercase text-stone-400">Fase de Grupos</span>
                      <span className="text-sm font-black text-emerald-400 my-1 font-mono">
                        +${prizeMatrix.groupStageQualifyUSD.toLocaleString()} USD
                      </span>
                      <span className={`text-[10px] font-bold ${
                        tournamentState.awardedUserPrizes.includes(`${compId}_group_stage_qualify`)
                          ? 'text-emerald-400'
                          : 'text-stone-500'
                      }`}>
                        {tournamentState.awardedUserPrizes.includes(`${compId}_group_stage_qualify`) ? '✅ Cobrado' : 'Pendiente'}
                      </span>
                    </div>

                    <div className={`rounded-xl border p-3.5 flex flex-col justify-between ${
                      tournamentState.awardedUserPrizes.includes(`${compId}_quarter_finals_win`)
                        ? 'border-emerald-500 bg-emerald-950/30'
                        : 'border-stone-800 bg-[#151522]'
                    }`}>
                      <span className="text-[10px] font-bold uppercase text-stone-400">Victoria en Cuartos</span>
                      <span className="text-sm font-black text-emerald-400 my-1 font-mono">
                        +${prizeMatrix.quarterFinalsWinUSD.toLocaleString()} USD
                      </span>
                      <span className={`text-[10px] font-bold ${
                        tournamentState.awardedUserPrizes.includes(`${compId}_quarter_finals_win`)
                          ? 'text-emerald-400'
                          : 'text-stone-500'
                      }`}>
                        {tournamentState.awardedUserPrizes.includes(`${compId}_quarter_finals_win`) ? '✅ Cobrado' : 'Pendiente'}
                      </span>
                    </div>

                    <div className={`rounded-xl border p-3.5 flex flex-col justify-between ${
                      tournamentState.awardedUserPrizes.includes(`${compId}_semi_finals_win`)
                        ? 'border-emerald-500 bg-emerald-950/30'
                        : 'border-stone-800 bg-[#151522]'
                    }`}>
                      <span className="text-[10px] font-bold uppercase text-stone-400">Pase a la Gran Final</span>
                      <span className="text-sm font-black text-emerald-400 my-1 font-mono">
                        +${prizeMatrix.semiFinalsWinUSD.toLocaleString()} USD
                      </span>
                      <span className={`text-[10px] font-bold ${
                        tournamentState.awardedUserPrizes.includes(`${compId}_semi_finals_win`)
                          ? 'text-emerald-400'
                          : 'text-stone-500'
                      }`}>
                        {tournamentState.awardedUserPrizes.includes(`${compId}_semi_finals_win`) ? '✅ Cobrado' : 'Pendiente'}
                      </span>
                    </div>

                    <div className={`rounded-xl border p-3.5 flex flex-col justify-between ${
                      tournamentState.awardedUserPrizes.includes(`${compId}_runner_up`)
                        ? 'border-emerald-500 bg-emerald-950/30'
                        : 'border-stone-800 bg-[#151522]'
                    }`}>
                      <span className="text-[10px] font-bold uppercase text-stone-400">Subcampeón</span>
                      <span className="text-sm font-black text-amber-400 my-1 font-mono">
                        +${prizeMatrix.runnerUpUSD.toLocaleString()} USD
                      </span>
                      <span className={`text-[10px] font-bold ${
                        tournamentState.awardedUserPrizes.includes(`${compId}_runner_up`)
                          ? 'text-emerald-400'
                          : 'text-stone-500'
                      }`}>
                        {tournamentState.awardedUserPrizes.includes(`${compId}_runner_up`) ? '✅ Cobrado' : 'Pendiente'}
                      </span>
                    </div>

                    <div className={`rounded-xl border p-3.5 flex flex-col justify-between ${
                      tournamentState.awardedUserPrizes.includes(`${compId}_champion`)
                        ? 'border-amber-400 bg-amber-500/20 shadow-lg shadow-amber-950/40'
                        : 'border-stone-800 bg-[#151522]'
                    }`}>
                      <span className="text-[10px] font-black uppercase text-amber-300">👑 CAMPEÓN OFICIAL</span>
                      <span className="text-sm font-black text-amber-300 my-1 font-mono">
                        +${prizeMatrix.championUSD.toLocaleString()} USD
                      </span>
                      <span className={`text-[10px] font-bold ${
                        tournamentState.awardedUserPrizes.includes(`${compId}_champion`)
                          ? 'text-amber-300'
                          : 'text-stone-500'
                      }`}>
                        {tournamentState.awardedUserPrizes.includes(`${compId}_champion`) ? '🏆 ¡CAMPEÓN!' : 'Pendiente'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Format Description */}
                <div className="rounded-2xl bg-stone-900/70 border border-stone-800 p-5 space-y-2">
                  <h4 className="text-xs font-black uppercase text-amber-400 flex items-center gap-1.5">
                    <Layers className="h-4 w-4" />
                    <span>Estructura y Formato de Competición</span>
                  </h4>
                  <p className="text-xs text-stone-200 leading-relaxed font-medium">{formatText}</p>
                  {formatDesc && <p className="text-[11px] text-stone-400 mt-1">{formatDesc}</p>}
                </div>
              </div>
            )}

            {/* ===================================================================== */}
            {/* TAB: PALMARÉS HISTÓRICO */}
            {/* ===================================================================== */}
            {activeTab === 'palmares' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-black text-white flex items-center gap-2">
                      <Award className="h-5 w-5 text-amber-400" />
                      <span>Palmarés y Cuadro de Honor Histórico</span>
                    </h3>
                    <p className="text-xs text-stone-400 mt-0.5">
                      Historial de campeones, subcampeones y resultados de las finales disputadas
                    </p>
                  </div>
                  <span className="rounded-full bg-stone-900 border border-stone-800 px-3 py-1 text-xs font-bold text-amber-300">
                    {tournamentState.historicalChampions.length} Ediciones Registradas
                  </span>
                </div>

                <div className="rounded-2xl border border-stone-800 bg-[#151522] overflow-hidden shadow-xl">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-stone-800/80 bg-stone-900/60 text-stone-400">
                        <th className="p-3.5 font-black text-center w-16">Año</th>
                        <th className="p-3.5 font-black">Campeón</th>
                        <th className="p-3.5 font-black text-center">Resultado</th>
                        <th className="p-3.5 font-black">Subcampeón</th>
                        <th className="p-3.5 font-black">Detalle / Sede</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-800/60 text-stone-300">
                      {tournamentState.historicalChampions.map((item) => (
                        <tr key={item.year} className="hover:bg-stone-900/40 transition-colors">
                          <td className="p-3.5 text-center font-mono font-black text-amber-400 text-sm">
                            {item.year}
                          </td>
                          <td className="p-3.5 font-black text-white flex items-center gap-2">
                            <span className="text-base">{item.championFlag}</span>
                            <span>{item.champion}</span>
                          </td>
                          <td className="p-3.5 text-center font-mono font-black text-stone-100">
                            {item.score}
                          </td>
                          <td className="p-3.5 font-bold text-stone-300">
                            <div className="flex items-center gap-2">
                              <span className="text-base">{item.runnerUpFlag}</span>
                              <span>{item.runnerUp}</span>
                            </div>
                          </td>
                          <td className="p-3.5 text-stone-400 text-[11px]">
                            {item.notes || 'Edición Oficial'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

          </div>

          {/* ========================================================================= */}
          {/* FOOTER */}
          {/* ========================================================================= */}
          <div className="p-4 border-t border-stone-800/80 bg-[#14141e] flex justify-between items-center shrink-0">
            <span className="text-xs text-stone-400 font-medium">
              Reglamento y Calendario Oficial Convalidado • Temporada 2026
            </span>
            <button
              onClick={onClose}
              className="rounded-xl bg-stone-800 hover:bg-stone-700 px-5 py-2 text-xs font-black text-white transition-all shadow-md"
            >
              Cerrar Detalle
            </button>
          </div>

        </div>
      </div>

      {/* Live Match Simulation Modal */}
      {showLiveMatch && liveMatchToPlay && (
        <Suspense fallback={null}><LiveMatchModal
          match={liveMatchToPlay}
          userClub={selectedClub}
          onClose={() => setShowLiveMatch(false)}
          onMatchComplete={handleLiveMatchComplete}
        /></Suspense>
      )}
    </>
  );
};
