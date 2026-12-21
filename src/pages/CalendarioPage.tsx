import React, { useState, useMemo } from 'react';
import { PageHeader } from '../components/common/PageHeader';
import { 
  Calendar, 
  Clock, 
  Trophy, 
  Play, 
  Shield, 
  Globe, 
  FileText, 
  X,
  Tv,
  Sparkles,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  FastForward,
  RefreshCw
} from 'lucide-react';
import { useNavigation } from '../context/NavigationContext';
import { ALL_LEAGUES, ALL_TOURNAMENT_RULES, ALL_DATABASE_CLUBS, NATIONAL_FEDERATIONS } from '../data/clubs';
import { generateLeagueSchedule } from '../utils/scheduleGenerator';
import { computePlayoffBracket } from '../utils/playoffEngine';
import { calculateLeagueStandings } from '../utils/standingsEngine';
import { PlayoffBracketView } from '../components/common/PlayoffBracketView';
import { ScheduledMatch, TournamentRules, ClubProfile } from '../types';
import { translateBlockedReason } from '../utils/matchLineupAdapter';
import { attemptUnblockMatch } from '../utils/blockedMatchesManager';
import { getCompleteClubRoster } from '../utils/players';

export const CalendarioPage: React.FC = () => {
  const {
    selectedClub,
    viewingClub,
    gameRound,
    gameDate,
    advanceRound,
    seasonYear,
    tournamentType,
    advanceToNextSeason,
    getTournamentTitle,
    getNextTournamentTitle,
    gameSeed,
    recordedResults,
    inspectClub,
    refreshClubState
  } = useNavigation();

  // Active viewing league (defaults to managed club's league)
  const [activeLeagueId, setActiveLeagueId] = useState<string>(viewingClub.leagueId || 'guatemala');

  // Filter state
  const [filterType, setFilterType] = useState<'ALL' | 'MY_CLUB' | 'LIGA' | 'COPA_NACIONAL' | 'INTERNACIONAL'>('ALL');
  const [selectedRound, setSelectedRound] = useState<number>(gameRound);
  const [selectedMatch, setSelectedMatch] = useState<ScheduledMatch | null>(null);
  const [showRulesModal, setShowRulesModal] = useState<boolean>(false);

  // Sync active league when selected club changes
  React.useEffect(() => {
    setActiveLeagueId(viewingClub.leagueId || 'guatemala');
  }, [viewingClub.leagueId]);

  // Sync selected round with gameRound
  React.useEffect(() => {
    setSelectedRound(gameRound);
  }, [gameRound]);

  // Get active league info & rules
  const activeLeagueInfo = useMemo(() => {
    return ALL_LEAGUES.find(l => l.id === activeLeagueId) || ALL_LEAGUES[0];
  }, [activeLeagueId]);

  const activeLeagueRules: TournamentRules = useMemo(() => {
    return ALL_TOURNAMENT_RULES[activeLeagueId] || {
      leagueId: activeLeagueId,
      format: 'apertura_clausura',
      formatName: 'Torneo Regular',
      formatDescription: 'Fase regular de liga',
      totalRounds: 22,
      playoffSpots: 8,
      playoffFormat: 'Liguilla de Eliminación',
      relegationSpots: 2,
      relegationSystem: 'Tabla Acumulada',
      internationalSpots: 3,
      internationalQualification: 'Copa Centroamericana',
      foreignPlayerLimit: 4,
      foreignPlayerDetails: 'Máximo 4 extranjeros',
      youthRule: 'Regla Sub-20',
      varEnabled: false,
      tiebreakers: ['Diferencia de Goles', 'Goles Anotados']
    };
  }, [activeLeagueId]);

  const [scheduleRevision, setScheduleRevision] = useState<number>(0);
  const [unblockFeedback, setUnblockFeedback] = useState<{ matchId: string; success: boolean; message: string } | null>(null);

  const handleRetryUnblockMatch = (match: ScheduledMatch) => {
    const homeRoster = getCompleteClubRoster(match.homeTeam);
    const awayRoster = getCompleteClubRoster(match.awayTeam);
    const result = attemptUnblockMatch(match, homeRoster, awayRoster);
    setUnblockFeedback({ matchId: match.id, success: result.unblocked, message: result.message });
    if (result.unblocked) {
      setScheduleRevision(prev => prev + 1);
      refreshClubState();
      setSelectedMatch(prev => prev && prev.id === match.id ? { ...prev, status: 'SCHEDULED', blockedReason: undefined, blockedDetails: undefined } : prev);
    }
  };

  // Clubs belonging to active viewing league
  const leagueClubs = useMemo(() => {
    return ALL_DATABASE_CLUBS.filter(c => c.leagueId === activeLeagueId);
  }, [activeLeagueId]);

  // Regular season schedule
  const regSchedule = useMemo(() => {
    return generateLeagueSchedule(activeLeagueId, leagueClubs, gameRound, seasonYear, tournamentType, gameSeed, recordedResults, selectedClub?.id);
  }, [activeLeagueId, leagueClubs, gameRound, seasonYear, tournamentType, gameSeed, recordedResults, selectedClub?.id, scheduleRevision]);

  // Regular season standings for playoff seeding
  const standings = useMemo(() => {
    return calculateLeagueStandings(leagueClubs, regSchedule);
  }, [leagueClubs, regSchedule]);

  // Compute Liguilla Bracket and Playoffs Data
  const playoffData = useMemo(() => {
    return computePlayoffBracket(activeLeagueId, standings, gameRound, seasonYear, tournamentType, gameSeed, recordedResults);
  }, [activeLeagueId, standings, gameRound, seasonYear, tournamentType, gameSeed, recordedResults]);

  const maxRounds = playoffData.totalSeasonRounds;

  // Full generated schedule combining regular season & liguilla
  const fullSchedule = useMemo(() => {
    return [...regSchedule, ...playoffData.liguillaMatches];
  }, [regSchedule, playoffData.liguillaMatches]);

  // Filtered schedule
  const filteredMatches = useMemo(() => {
    return fullSchedule.filter(m => {
      if (filterType === 'MY_CLUB') {
        return m.homeTeam.id === viewingClub.id || m.awayTeam.id === viewingClub.id;
      }
      if (filterType === 'LIGA') {
        return m.competitionType === 'LIGA' && (m.week ?? m.round) === selectedRound;
      }
      if (filterType === 'COPA_NACIONAL') {
        return m.competitionType === 'COPA_NACIONAL';
      }
      if (filterType === 'INTERNACIONAL') {
        return m.competitionType === 'INTERNACIONAL';
      }
      // ALL: All matches for the selected round (intertwined league + national cup + international fixtures)
      return (m.week ?? m.round) === selectedRound;
    });
  }, [fullSchedule, filterType, selectedRound, viewingClub.id]);

  // Grouped structure for International & Cups Fixture
  const groupedInternationalMatches = useMemo(() => {
    if (filterType !== 'INTERNACIONAL') return null;

    // Group by Stage / Group name
    const groupsMap = new Map<string, { title: string; category: string; subtitle?: string; matches: ScheduledMatch[] }>();

    filteredMatches.forEach(match => {
      // Analyze roundName: e.g. "Copa Centroamericana • Grupo A • Jornada 1"
      // or "Copa Centroamericana • Cuartos (Ida)"
      const parts = match.roundName.split('•').map(p => p.trim());
      let groupKey = match.roundName;
      let title = match.roundName;
      let category = match.competitionName;
      let subtitle = match.date;

      if (parts.length >= 3) {
        // e.g. "Copa Centroamericana", "Grupo A", "Jornada 1"
        const groupPart = parts[1]; // "Grupo A"
        const fechaPart = parts[2]; // "Jornada 1"
        groupKey = `${groupPart} - ${fechaPart}`;
        title = `${groupPart} • ${fechaPart}`;
      } else if (parts.length === 2) {
        const phasePart = parts[1];
        groupKey = phasePart;
        title = phasePart;
      }

      if (!groupsMap.has(groupKey)) {
        groupsMap.set(groupKey, {
          title,
          category,
          subtitle,
          matches: []
        });
      }
      groupsMap.get(groupKey)!.matches.push(match);
    });

    return Array.from(groupsMap.values());
  }, [filteredMatches, filterType]);

  // Next match for managed club
  const myNextMatch = useMemo(() => {
    // 1. First, find any unplayed match involving the user's club for the current week (gameRound)
    const unplayedCurrent = fullSchedule.find(m => 
      (m.homeTeam.id === viewingClub.id || m.awayTeam.id === viewingClub.id) && 
      (m.week ?? m.round) === gameRound &&
      m.status !== 'FINISHED' &&
      !recordedResults[m.id]
    );
    if (unplayedCurrent) return unplayedCurrent;

    // 2. If all matches of the current week are finished, find the first match of the current week (even if finished)
    // so that the spotlight card shows the latest played match of the week before they click Avanzar
    const currentRoundMatches = fullSchedule.filter(m =>
      (m.homeTeam.id === viewingClub.id || m.awayTeam.id === viewingClub.id) &&
      (m.week ?? m.round) === gameRound
    );
    if (currentRoundMatches.length > 0) {
      // Return the last one in the current week so the user sees the league match or the most recent match
      return currentRoundMatches[currentRoundMatches.length - 1];
    }

    // 3. Fallback to first future match
    return fullSchedule.find(m => 
      (m.homeTeam.id === viewingClub.id || m.awayTeam.id === viewingClub.id) && 
      (m.week ?? m.round) >= gameRound
    ) || fullSchedule[fullSchedule.length - 1];
  }, [fullSchedule, viewingClub.id, gameRound, recordedResults]);

  const isSeasonCompleted = playoffData.isSeasonCompleted;

  const handleStartNextSeason = () => {
    advanceToNextSeason(
      playoffData.champion || undefined,
      playoffData.runnerUp || undefined,
      activeLeagueId,
      activeLeagueInfo.name,
      activeLeagueInfo.countryFlag
    );
  };

  const activeTournamentName = getTournamentTitle(activeLeagueId);
  const nextTournamentName = getNextTournamentTitle(activeLeagueId);

  return (
    <div id="screen-calendario" className="space-y-5 pb-8">
      {/* Header */}
      <PageHeader
        id="calendario-header"
        title="Calendario y Reglamento de Competición"
        subtitle={`Fixture oficial, programación de jornadas y reglamento de ${activeLeagueInfo.name} • ${activeTournamentName}`}
        iconName="Calendar"
        badgeText={isSeasonCompleted ? `¡Campeón Coronado!` : `${activeTournamentName} • ${playoffData.currentStageName}`}
        actions={
          <div className="flex items-center gap-2">
            <button
              id="btn-ver-reglamento"
              onClick={() => setShowRulesModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-700 bg-[#171722] px-3.5 py-2 text-xs font-bold text-stone-200 hover:bg-stone-800 transition-colors cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5 text-amber-400" />
              Reglamento Oficial
            </button>
            {isSeasonCompleted && (
              <button
                id="btn-siguiente-temporada"
                onClick={handleStartNextSeason}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-black uppercase text-stone-950 hover:bg-amber-400 shadow-md shadow-amber-950 transition-all cursor-pointer"
              >
                <FastForward className="h-3.5 w-3.5 fill-stone-950" />
                Siguiente Torneo ({nextTournamentName})
              </button>
            )}
          </div>
        }
      />

      {/* Season Finished Banner */}
      {isSeasonCompleted && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-amber-500/80 bg-gradient-to-r from-amber-950/80 via-[#1f1728] to-amber-950/80 p-6 shadow-2xl text-center space-y-3">
            <Trophy className="mx-auto h-12 w-12 text-amber-400 animate-bounce" />
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500 text-stone-950 text-xs font-black uppercase tracking-widest">
              <span>¡CAMPEÓN CORONADO Y TORNEO CONCLUIDO!</span>
            </div>
            <h3 className="text-2xl font-black text-white">
              {playoffData.champion ? `¡${playoffData.champion.name} es Campeón de ${activeTournamentName}!` : `¡${activeTournamentName} Concluido!`}
            </h3>
            <p className="text-xs text-stone-300 max-w-xl mx-auto">
              Se han disputado todas las jornadas reglamentarias y la Fase de Liguilla por el Título en {activeLeagueInfo.name} ({activeTournamentName}). El título ha sido registrado formalmente en la historia del club.
            </p>
            <button
              onClick={handleStartNextSeason}
              className="mt-2 inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-black text-stone-950 hover:bg-amber-400 transition-all shadow-lg cursor-pointer"
            >
              <FastForward className="h-4 w-4 fill-stone-950" />
              Siguiente Torneo ({nextTournamentName})
            </button>
          </div>

          <PlayoffBracketView playoffData={playoffData} userClubId={viewingClub.id} />
        </div>
      )}

      {/* Control Bar: League Selector & Filters */}
      <div className="rounded-2xl border border-stone-800 bg-[#14141d] p-4 space-y-3">
        <div className="flex flex-col lg:flex-row items-center justify-between gap-3">
          {/* League Selector & Federation Action */}
          <div className="flex items-center gap-2 w-full lg:w-auto">
            <Globe className="h-4 w-4 text-red-500" />
            <span className="text-xs font-bold text-stone-300 whitespace-nowrap">Liga:</span>
            <select
              value={activeLeagueId}
              onChange={e => {
                setActiveLeagueId(e.target.value);
                setSelectedRound(1);
              }}
              className="w-full lg:w-60 rounded-xl border border-stone-700 bg-[#171722] px-3 py-2 text-xs font-bold text-white focus:outline-none focus:border-red-500 cursor-pointer"
            >
              {ALL_LEAGUES.map(league => (
                <option key={league.id} value={league.id}>
                  {league.countryFlag} {league.name}
                </option>
              ))}
            </select>
            <button
              onClick={() => setShowRulesModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-xs font-bold text-amber-400 transition-all cursor-pointer whitespace-nowrap shrink-0"
              title="Ver reglamento de competición y federación oficial"
            >
              <Shield className="h-3.5 w-3.5 text-amber-400" />
              <span>Reglamento & Federación</span>
            </button>
          </div>

          {/* Filter Type Tabs */}
          <div className="flex items-center bg-[#181824] p-1 rounded-xl border border-stone-800 w-full lg:w-auto justify-center overflow-x-auto scrollbar-none">
            <button
              onClick={() => setFilterType('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                filterType === 'ALL'
                  ? 'bg-red-600 text-white shadow-md font-black'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Todo el Calendario (Intercalado)
            </button>
            <button
              onClick={() => setFilterType('MY_CLUB')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                filterType === 'MY_CLUB'
                  ? 'bg-red-600 text-white shadow-md font-black'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Mi Club ({viewingClub.shortName})
            </button>
            <button
              onClick={() => setFilterType('LIGA')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                filterType === 'LIGA'
                  ? 'bg-red-600 text-white shadow-md font-black'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Liga Regular (Sem. {selectedRound})
            </button>
            <button
              onClick={() => setFilterType('COPA_NACIONAL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                filterType === 'COPA_NACIONAL'
                  ? 'bg-amber-500 text-stone-950 shadow-md font-black'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              🏆 Copa Nacional
            </button>
            <button
              onClick={() => setFilterType('INTERNACIONAL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                filterType === 'INTERNACIONAL'
                  ? 'bg-emerald-600 text-white shadow-md font-black'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              🌐 Internacionales
            </button>
          </div>
        </div>

        {/* Round Selector Bar */}
        {(filterType === 'LIGA' || filterType === 'ALL') && (
          <div className="pt-2 border-t border-stone-800/80 flex flex-col gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
              <span className="text-[11px] font-bold text-stone-400 mr-1 whitespace-nowrap">Navegar Semana:</span>
              {Array.from({ length: maxRounds }, (_, i) => i + 1).map(r => {
                const isLiguillaRound = r > playoffData.totalRegularRounds;
                const roundCup = fullSchedule.find(m => (m.week ?? m.round) === r && m.competitionType !== 'LIGA');
                let label = `S${r}`;
                if (isLiguillaRound) {
                  const step = r - playoffData.totalRegularRounds;
                  if (playoffData.totalLiguillaRounds === 6) {
                    if (step === 1) label = 'Cuartos-1';
                    else if (step === 2) label = 'Cuartos-2';
                    else if (step === 3) label = 'Semis-1';
                    else if (step === 4) label = 'Semis-2';
                    else if (step === 5) label = 'Final-1';
                    else if (step === 6) label = 'Final-2 🏆';
                  } else if (playoffData.totalLiguillaRounds === 4) {
                    if (step === 1) label = 'Semis-1';
                    else if (step === 2) label = 'Semis-2';
                    else if (step === 3) label = 'Final-1';
                    else if (step === 4) label = 'Final-2 🏆';
                  }
                }

                return (
                  <button
                    key={r}
                    onClick={() => setSelectedRound(r)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1 ${
                      r === selectedRound
                        ? 'bg-amber-500 text-stone-950 shadow-md font-black'
                        : (r === gameRound
                            ? 'bg-red-950/80 border border-red-600 text-red-400'
                            : (isLiguillaRound
                                ? 'bg-amber-950/40 border border-amber-700/50 text-amber-300 hover:bg-amber-900/60'
                                : 'bg-[#181824] text-stone-400 hover:bg-stone-800 hover:text-white'))
                    }`}
                  >
                    <span>{label}</span>
                    {roundCup && (
                      <span className="text-[9px] opacity-80">
                        {roundCup.competitionType === 'COPA_NACIONAL' ? '🏆' : '🌐'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Round Activity Cadence Indicator */}
            <div className="flex items-center gap-2 text-[11px] font-medium text-stone-400 bg-[#12121b] py-1.5 px-3 rounded-lg border border-stone-800/60">
              <Clock className="h-3.5 w-3.5 text-stone-400 shrink-0" />
              {(() => {
                const cupInSelectedRound = fullSchedule.find(m => (m.week ?? m.round) === selectedRound && m.competitionType !== 'LIGA');
                if (!cupInSelectedRound) {
                  return (
                    <span>
                      <strong>Semana Exclusiva de Liga:</strong> Partidos el fin de semana (Sáb/Dom). Sin partidos de copa entre semana (descanso y recuperación de plantel).
                    </span>
                  );
                }
                if (cupInSelectedRound.competitionType === 'COPA_NACIONAL') {
                  return (
                    <span className="text-amber-300">
                      <strong>Semana con Copa Nacional:</strong> Liga el fin de semana + 🏆 <strong>{cupInSelectedRound.roundName}</strong> el Miércoles entre semana.
                    </span>
                  );
                }
                return (
                  <span className="text-emerald-300">
                    <strong>Semana con Copa Continental:</strong> Liga el fin de semana + 🌐 <strong>{cupInSelectedRound.roundName}</strong> el Jueves entre semana.
                  </span>
                );
              })()}
            </div>
          </div>
        )}
      </div>

      {/* Fixture Matches Table / Grid */}
      <div className="rounded-2xl border border-stone-800 bg-[#14141d] overflow-hidden shadow-xl">
        <div className="p-4 border-b border-stone-800 flex items-center justify-between bg-[#171722]">
          <h3 className="text-xs font-black uppercase tracking-wider text-stone-300 flex items-center gap-2">
            <Calendar className="h-4 w-4 text-red-500" />
            <span>
              {filterType === 'ALL'
                ? `Calendario Unificado • Semana ${selectedRound} (${filteredMatches.length} partidos intercalados)`
                : filterType === 'MY_CLUB'
                ? `Todos los Partidos de ${viewingClub.name} (${filteredMatches.length} encuentros)`
                : filterType === 'COPA_NACIONAL'
                ? `Fixture Oficial de Copa Nacional (${filteredMatches.length} partidos)`
                : filterType === 'INTERNACIONAL'
                ? `Fixture Oficial de Copas Internacionales (${filteredMatches.length} partidos)`
                : `Partidos de la Semana ${selectedRound} (${filteredMatches.length} encuentros)`}
            </span>
          </h3>
          <span className="text-xs text-stone-400">
            {filterType === 'MY_CLUB' ? `Todas las Competiciones` : `Semana ${selectedRound}`}
          </span>
        </div>

        <div className="divide-y divide-stone-800/60">
          {filteredMatches.length === 0 ? (
            <div className="py-12 text-center text-stone-400">
              <Calendar className="mx-auto h-8 w-8 text-stone-600 mb-2" />
              <p className="font-bold text-stone-300">No hay partidos programados en este filtro.</p>
              <p className="text-[11px] text-stone-500 mt-1">Selecciona otra fecha en la barra superior o simula la jornada actual.</p>
            </div>
          ) : filterType === 'INTERNACIONAL' && groupedInternationalMatches ? (
            /* Structured Group / Round by Round view for International Cups */
            groupedInternationalMatches.map((group, gIdx) => (
              <div key={`group_${gIdx}`} className="bg-[#14141f]">
                {/* Group / Matchday Header */}
                <div className="bg-[#191928] px-4 py-2.5 border-y border-stone-800/80 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-emerald-500"></span>
                    <h4 className="text-xs font-black uppercase tracking-wider text-emerald-400">
                      🌐 {group.title}
                    </h4>
                    <span className="text-[10px] text-stone-400 font-mono hidden sm:inline">
                      ({group.category})
                    </span>
                  </div>
                  {group.subtitle && (
                    <span className="text-[11px] font-bold text-stone-300 bg-stone-900/90 border border-stone-700/60 px-2 py-0.5 rounded flex items-center gap-1">
                      📅 {group.subtitle}
                    </span>
                  )}
                </div>

                {/* Matches in this specific group / round */}
                <div className="divide-y divide-stone-800/40">
                  {group.matches.map((match, mIdx) => {
                    const isMyClub = match.homeTeam.id === viewingClub.id || match.awayTeam.id === viewingClub.id;
                    const matchOrderLabel = mIdx === 0 ? 'Primer partido' : mIdx === 1 ? 'Segundo partido' : mIdx === 2 ? 'Tercer partido' : mIdx === 3 ? 'Cuarto partido' : `Partido ${mIdx + 1}`;

                    return (
                      <div
                        key={match.id}
                        onClick={() => setSelectedMatch(match)}
                        className={`p-4 hover:bg-[#1b1b28] transition-colors cursor-pointer flex flex-col md:flex-row items-center justify-between gap-3 ${
                          isMyClub ? 'bg-red-950/20 border-l-4 border-l-red-500' : ''
                        }`}
                      >
                        {/* Round & Match Ordering Info */}
                        <div className="w-full md:w-56 text-center md:text-left">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase bg-emerald-950/80 border border-emerald-600/70 text-emerald-300 mb-1">
                            ⚽ {matchOrderLabel}
                          </span>
                          <div className="text-xs font-bold text-stone-200 truncate">{match.roundName}</div>
                          <div className="text-[10px] text-stone-400 flex items-center justify-center md:justify-start gap-1 mt-0.5">
                            <span>📅 {match.date}</span>
                          </div>
                        </div>

                        {/* Teams vs Scores */}
                        <div className="flex items-center justify-center gap-4 w-full md:w-auto">
                          {/* Home Team */}
                          <div 
                            onClick={(e) => { e.stopPropagation(); inspectClub(match.homeTeam); }}
                            className="flex items-center gap-2.5 justify-end w-36 sm:w-48 text-right cursor-pointer group/home"
                            title={`Ver menú de ${match.homeTeam.name}`}
                          >
                            <span className={`text-xs font-bold truncate group-hover/home:underline group-hover/home:text-amber-300 transition-colors ${match.homeTeam.id === viewingClub.id ? 'text-red-400 font-black' : 'text-stone-200'}`}>
                              {match.homeTeam.name}
                            </span>
                            <div 
                              className="h-7 w-7 rounded-lg flex items-center justify-center font-black text-xs text-white shrink-0 shadow-sm group-hover/home:scale-105 transition-transform"
                              style={{ backgroundColor: match.homeTeam.primaryColor || '#1e3a8a' }}
                            >
                              {match.homeTeam.shortName || match.homeTeam.name.substring(0, 3)}
                            </div>
                          </div>

                          {/* Score / Status */}
                          <div className="min-w-[90px] text-center">
                            {match.status === 'FINISHED' ? (
                              <div className="text-sm font-black font-mono px-2.5 py-1 rounded bg-stone-900 border border-stone-700 text-amber-400">
                                {match.homeScore} - {match.awayScore}
                              </div>
                            ) : match.status === 'LIVE' ? (
                              <div className="text-xs font-black uppercase px-2 py-1 rounded bg-red-900/90 text-white animate-pulse border border-red-500">
                                {match.homeScore !== undefined ? `${match.homeScore} - ${match.awayScore}` : 'HOY'}
                              </div>
                            ) : match.status === 'BLOCKED' ? (
                              <div className="flex flex-col items-center">
                                <span className="text-[10px] font-black px-2 py-0.5 rounded bg-red-950 border border-red-600 text-red-300 uppercase tracking-tight">
                                  🔒 BLOQUEADO
                                </span>
                                {match.blockedReason && (
                                  <span className="text-[9px] text-stone-400 mt-0.5 max-w-[110px] truncate" title={translateBlockedReason(match.blockedReason)}>
                                    {translateBlockedReason(match.blockedReason)}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <div className="text-xs font-mono font-bold text-stone-400 px-2 py-1 rounded bg-stone-900 border border-stone-800">
                                VS
                              </div>
                            )}
                          </div>

                          {/* Away Team */}
                          <div 
                            onClick={(e) => { e.stopPropagation(); inspectClub(match.awayTeam); }}
                            className="flex items-center gap-2.5 justify-start w-36 sm:w-48 text-left cursor-pointer group/away"
                            title={`Ver menú de ${match.awayTeam.name}`}
                          >
                            <div 
                              className="h-7 w-7 rounded-lg flex items-center justify-center font-black text-xs text-white shrink-0 shadow-sm group-hover/away:scale-105 transition-transform"
                              style={{ backgroundColor: match.awayTeam.primaryColor || '#dc2626' }}
                            >
                              {match.awayTeam.shortName || match.awayTeam.name.substring(0, 3)}
                            </div>
                            <span className={`text-xs font-bold truncate group-hover/away:underline group-hover/away:text-amber-300 transition-colors ${match.awayTeam.id === viewingClub.id ? 'text-red-400 font-black' : 'text-stone-200'}`}>
                              {match.awayTeam.name}
                            </span>
                          </div>
                        </div>

                        {/* Stadium & Action */}
                        <div className="w-full md:w-44 text-center md:text-right flex items-center justify-between md:justify-end gap-2">
                          <span className="text-[11px] text-stone-400 truncate max-w-[120px] hidden sm:inline-block">
                            🏟️ {match.stadium}
                          </span>
                          <button className="rounded-lg bg-stone-800 hover:bg-emerald-600 hover:text-white px-2.5 py-1 text-[11px] font-bold text-stone-300 transition-colors cursor-pointer">
                            Detalles
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          ) : (
            filteredMatches.map(match => {
              const isMyClub = match.homeTeam.id === viewingClub.id || match.awayTeam.id === viewingClub.id;

              return (
                <div
                  key={match.id}
                  onClick={() => setSelectedMatch(match)}
                  className={`p-4 hover:bg-[#1b1b28] transition-colors cursor-pointer flex flex-col md:flex-row items-center justify-between gap-3 ${
                    isMyClub ? 'bg-red-950/20 border-l-4 border-l-red-500' : ''
                  }`}
                >
                  {/* Round & Competition Info */}
                  <div className="w-full md:w-56 text-center md:text-left">
                    {match.status === 'POSTPONED' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase bg-amber-950 border border-amber-600 text-amber-300 mb-1">
                        ⚠️ APLAZADO
                      </span>
                    ) : match.wasPostponed && match.status !== 'FINISHED' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase bg-blue-950 border border-blue-600 text-blue-300 mb-1">
                        📅 REPROGRAMADO
                      </span>
                    ) : match.competitionType === 'COPA_NACIONAL' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase bg-amber-950/80 border border-amber-600/70 text-amber-300 mb-1">
                        🏆 {match.roundName}
                      </span>
                    ) : match.competitionType === 'INTERNACIONAL' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase bg-emerald-950/80 border border-emerald-600/70 text-emerald-300 mb-1">
                        🌐 {match.roundName}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase bg-stone-800 border border-stone-700 text-stone-300 mb-1">
                        ⚽ {match.roundName}
                      </span>
                    )}
                    <div className="text-xs font-bold text-stone-200 truncate">{match.competitionName}</div>
                    <div className="text-[10px] text-stone-400 flex flex-col justify-center md:justify-start gap-0.5 mt-0.5">
                      <span>📅 {match.date}</span>
                      {match.originalDate && match.originalDate !== match.date && (
                        <span className="text-amber-400/90 text-[9px]">Original: {match.originalDate}</span>
                      )}
                    </div>
                  </div>

                  {/* Teams vs Scores */}
                  <div className="flex items-center justify-center gap-4 w-full md:w-auto">
                    {/* Home Team */}
                    <div 
                      onClick={(e) => { e.stopPropagation(); inspectClub(match.homeTeam); }}
                      className="flex items-center gap-2.5 justify-end w-36 sm:w-48 text-right cursor-pointer group/home"
                      title={`Ver menú de ${match.homeTeam.name}`}
                    >
                      <span className={`text-xs font-bold truncate group-hover/home:underline group-hover/home:text-amber-300 transition-colors ${match.homeTeam.id === viewingClub.id ? 'text-red-400 font-black' : 'text-stone-200'}`}>
                        {match.homeTeam.name}
                      </span>
                      <div 
                        className="h-7 w-7 rounded-lg flex items-center justify-center font-black text-xs text-white shrink-0 shadow-sm group-hover/home:scale-105 transition-transform"
                        style={{ backgroundColor: match.homeTeam.primaryColor || '#1e3a8a' }}
                      >
                        {match.homeTeam.shortName || match.homeTeam.name.substring(0, 3)}
                      </div>
                    </div>

                    {/* Score / Status */}
                    <div className="min-w-[70px] text-center">
                      {match.status === 'POSTPONED' ? (
                        <div className="text-[10px] font-black uppercase px-2 py-1 rounded bg-amber-950 border border-amber-700 text-amber-300">
                          APLAZADO
                        </div>
                      ) : match.status === 'FINISHED' ? (
                        <div className="text-sm font-black font-mono px-2.5 py-1 rounded bg-stone-900 border border-stone-700 text-amber-400">
                          {match.homeScore} - {match.awayScore}
                        </div>
                      ) : match.status === 'LIVE' ? (
                        <div className="text-xs font-black uppercase px-2 py-1 rounded bg-red-900/90 text-white animate-pulse border border-red-500">
                          {match.homeScore !== undefined ? `${match.homeScore} - ${match.awayScore}` : 'HOY'}
                        </div>
                      ) : (
                        <div className="text-xs font-mono font-bold text-stone-400 px-2 py-1 rounded bg-stone-900 border border-stone-800">
                          VS
                        </div>
                      )}
                    </div>

                    {/* Away Team */}
                    <div 
                      onClick={(e) => { e.stopPropagation(); inspectClub(match.awayTeam); }}
                      className="flex items-center gap-2.5 justify-start w-36 sm:w-48 text-left cursor-pointer group/away"
                      title={`Ver menú de ${match.awayTeam.name}`}
                    >
                      <div 
                        className="h-7 w-7 rounded-lg flex items-center justify-center font-black text-xs text-white shrink-0 shadow-sm group-hover/away:scale-105 transition-transform"
                        style={{ backgroundColor: match.awayTeam.primaryColor || '#dc2626' }}
                      >
                        {match.awayTeam.shortName || match.awayTeam.name.substring(0, 3)}
                      </div>
                      <span className={`text-xs font-bold truncate group-hover/away:underline group-hover/away:text-amber-300 transition-colors ${match.awayTeam.id === viewingClub.id ? 'text-red-400 font-black' : 'text-stone-200'}`}>
                        {match.awayTeam.name}
                      </span>
                    </div>
                  </div>

                  {/* Stadium & Action */}
                  <div className="w-full md:w-44 text-center md:text-right flex items-center justify-between md:justify-end gap-2">
                    <span className="text-[11px] text-stone-400 truncate max-w-[120px] hidden sm:inline-block">
                      🏟️ {match.stadium}
                    </span>
                    <button className="rounded-lg bg-stone-800 hover:bg-red-600 hover:text-white px-2.5 py-1 text-[11px] font-bold text-stone-300 transition-colors cursor-pointer">
                      Detalles
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Official Rules Modal */}
      {showRulesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-2xl rounded-2xl border border-stone-800 bg-[#14141d] p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setShowRulesModal(false)}
              className="absolute right-4 top-4 rounded-xl bg-stone-800/80 p-1.5 text-stone-400 hover:text-white hover:bg-stone-700 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-2.5">
              <Shield className="h-6 w-6 text-amber-400" />
              <div>
                <h3 className="text-base font-black text-white">Reglamento Oficial & Información de la Federación</h3>
                <p className="text-xs text-stone-400">{activeLeagueInfo.countryFlag} {activeLeagueInfo.name}</p>
              </div>
            </div>

            {/* Federation Card */}
            {NATIONAL_FEDERATIONS[activeLeagueId] && (
              <div className="rounded-xl bg-[#181824] p-4 border border-stone-800 space-y-2">
                <div className="flex items-center justify-between border-b border-stone-800/80 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{NATIONAL_FEDERATIONS[activeLeagueId].countryFlag}</span>
                    <div>
                      <div className="text-xs font-black text-white">{NATIONAL_FEDERATIONS[activeLeagueId].name} ({NATIONAL_FEDERATIONS[activeLeagueId].acronym})</div>
                      <div className="text-[10px] text-stone-400">Fundada en {NATIONAL_FEDERATIONS[activeLeagueId].foundedYear} • Sede: {NATIONAL_FEDERATIONS[activeLeagueId].headquarters}</div>
                    </div>
                  </div>
                  <span className="text-[10px] uppercase font-mono font-bold px-2 py-0.5 rounded bg-stone-800 text-amber-400 border border-stone-700">
                    {NATIONAL_FEDERATIONS[activeLeagueId].confederationId.toUpperCase()}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-stone-300">
                  <div><strong>Presidente:</strong> {NATIONAL_FEDERATIONS[activeLeagueId].presidentName}</div>
                  <div><strong>Liga Oficial:</strong> {NATIONAL_FEDERATIONS[activeLeagueId].nationalLeagueName}</div>
                  <div><strong>Copa Oficial:</strong> {NATIONAL_FEDERATIONS[activeLeagueId].nationalCupName}</div>
                  <div><strong>Sitio Web:</strong> {NATIONAL_FEDERATIONS[activeLeagueId].officialWebsite}</div>
                </div>
              </div>
            )}

            <div className="rounded-xl bg-[#1a1a26] p-4 border border-stone-800 space-y-2">
              <div className="text-xs font-black uppercase text-amber-400 tracking-wider">
                {activeLeagueRules.formatName}
              </div>
              <p className="text-xs text-stone-300 leading-relaxed">
                {activeLeagueRules.formatDescription}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-[#171722] p-3.5 border border-stone-800 space-y-1">
                <span className="font-bold text-white block">🏆 Formato de Liguilla / Playoffs</span>
                <p className="text-stone-400">{activeLeagueRules.playoffFormat}</p>
              </div>

              <div className="rounded-xl bg-[#171722] p-3.5 border border-stone-800 space-y-1">
                <span className="font-bold text-rose-400 block">🔻 Sistema de Descenso</span>
                <p className="text-stone-400">{activeLeagueRules.relegationSystem} ({activeLeagueRules.relegationSpots} plazas).</p>
              </div>

              <div className="rounded-xl bg-[#171722] p-3.5 border border-stone-800 space-y-1">
                <span className="font-bold text-emerald-400 block">🌐 Clasificación Continental</span>
                <p className="text-stone-400">{activeLeagueRules.internationalQualification}</p>
              </div>

              <div className="rounded-xl bg-[#171722] p-3.5 border border-stone-800 space-y-1">
                <span className="font-bold text-blue-400 block">👤 Límite de Extranjeros</span>
                <p className="text-stone-400">{activeLeagueRules.foreignPlayerDetails}</p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-stone-300 uppercase tracking-wider">Reglas Adicionales y Criterios de Desempate</div>
              <div className="rounded-xl bg-[#171722] p-3 border border-stone-800 space-y-1.5 text-xs">
                <div className="flex items-center gap-2 text-stone-300">
                  <Sparkles className="h-4 w-4 text-amber-400 shrink-0" />
                  <span><strong>Regla de Menores:</strong> {activeLeagueRules.youthRule}</span>
                </div>
                <div className="flex items-center gap-2 text-stone-300">
                  <Tv className="h-4 w-4 text-blue-400 shrink-0" />
                  <span><strong>Arbitraje Asistido por Video (VAR):</strong> {activeLeagueRules.varEnabled ? 'Disponible e implementado en todos los partidos oficiales.' : 'No disponible en esta competición.'}</span>
                </div>
                <div className="text-stone-400 text-[11px] pt-1 border-t border-stone-800">
                  <strong>Criterios de Desempate en Tabla:</strong> {activeLeagueRules.tiebreakers.join(' ➔ ')}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-stone-800 flex justify-end">
              <button
                onClick={() => setShowRulesModal(false)}
                className="w-full rounded-xl bg-stone-800 py-2.5 text-xs font-bold text-white hover:bg-stone-700 transition-colors cursor-pointer"
              >
                Cerrar Reglamento
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Match Details Preview Modal */}
      {selectedMatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 px-3 sm:px-4 modal-backdrop-safe animate-fade-in">
          <div className="relative w-full max-w-md rounded-2xl border border-stone-800 bg-[#14141d] p-5 sm:p-6 shadow-2xl modal-panel-safe">
            <button
              onClick={() => setSelectedMatch(null)}
              className="absolute right-4 top-4 rounded-xl bg-stone-800/80 p-1.5 text-stone-400 hover:text-white hover:bg-stone-700 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="modal-body-scroll space-y-4">
            <div className="text-center space-y-1">
              <div className="flex items-center justify-center gap-1.5">
                <span className="inline-block px-2.5 py-0.5 rounded-md bg-stone-800 text-stone-300 text-[10px] font-black uppercase">
                  Semana {selectedMatch.week ?? selectedMatch.round}
                </span>
                <span className="inline-block px-2.5 py-0.5 rounded-md bg-red-950 text-red-400 text-[10px] font-black uppercase">
                  {selectedMatch.roundName}
                </span>
                {selectedMatch.wasPostponed && (
                  <span className="inline-block px-2 py-0.5 rounded-md bg-amber-950 border border-amber-600 text-amber-300 text-[10px] font-black uppercase">
                    Reprogramado
                  </span>
                )}
              </div>
              <h3 className="text-base font-black text-white">{selectedMatch.competitionName}</h3>
              <p className="text-xs text-stone-400">📅 {selectedMatch.date}</p>
              {selectedMatch.originalDate && selectedMatch.originalDate !== selectedMatch.date && (
                <p className="text-[10px] text-amber-400/90">Fecha Original: {selectedMatch.originalDate}</p>
              )}
            </div>

            {/* Score Card */}
            <div className="p-4 rounded-2xl bg-[#181824] border border-stone-800 flex items-center justify-around">
              <div className="text-center w-28">
                <div 
                  className="h-12 w-12 mx-auto rounded-2xl flex items-center justify-center font-black text-base text-white shadow-md border border-white/20 mb-1"
                  style={{ backgroundColor: selectedMatch.homeTeam.primaryColor || '#1e3a8a' }}
                >
                  {selectedMatch.homeTeam.shortName || selectedMatch.homeTeam.name.substring(0, 3)}
                </div>
                <div className="text-xs font-black text-white truncate">{selectedMatch.homeTeam.name}</div>
                <div className="text-[10px] text-stone-400">Rating: {selectedMatch.homeTeam.rating} OVR</div>
              </div>

              <div className="text-center">
                {selectedMatch.status === 'FINISHED' || selectedMatch.homeScore !== undefined ? (
                  <div className="text-2xl font-black font-mono text-amber-400">
                    {selectedMatch.homeScore} - {selectedMatch.awayScore}
                  </div>
                ) : selectedMatch.status === 'BLOCKED' ? (
                  <div className="text-xs font-black px-2.5 py-1 rounded-lg bg-red-950 border border-red-600 text-red-300 uppercase">
                    🔒 BLOQUEADO
                  </div>
                ) : (
                  <div className="text-lg font-black text-red-500 uppercase">VS</div>
                )}
                <div className="text-[10px] text-stone-400 mt-1">
                  {selectedMatch.status === 'FINISHED' ? 'Finalizado' : selectedMatch.status === 'BLOCKED' ? (selectedMatch.blockedReason ? translateBlockedReason(selectedMatch.blockedReason) : 'Bloqueado') : 'Programado'}
                </div>
              </div>

              <div className="text-center w-28">
                <div 
                  className="h-12 w-12 mx-auto rounded-2xl flex items-center justify-center font-black text-base text-white shadow-md border border-white/20 mb-1"
                  style={{ backgroundColor: selectedMatch.awayTeam.primaryColor || '#dc2626' }}
                >
                  {selectedMatch.awayTeam.shortName || selectedMatch.awayTeam.name.substring(0, 3)}
                </div>
                <div className="text-xs font-black text-white truncate">{selectedMatch.awayTeam.name}</div>
                <div className="text-[10px] text-stone-400">Rating: {selectedMatch.awayTeam.rating} OVR</div>
              </div>
            </div>

            {/* Goal Scorers Section */}
            {(selectedMatch.status === 'FINISHED' || recordedResults[selectedMatch.id]) && (
              <div className="p-3 rounded-xl bg-[#171722] border border-stone-800 space-y-2">
                <div className="text-[10px] font-black text-amber-400 uppercase tracking-wider text-center border-b border-stone-800/80 pb-1 flex items-center justify-center gap-1">
                  <span>⚽ GOLEADORES</span>
                </div>
                {(() => {
                  const matchRec = recordedResults[selectedMatch.id];
                  const goalEvents = matchRec?.goalEvents || [];
                  const homeGoalEvents = goalEvents.filter(ev => ev.team === 'home');
                  const awayGoalEvents = goalEvents.filter(ev => ev.team === 'away');

                  return (
                    <div className="grid grid-cols-2 gap-4 text-xs">
                      {/* Local Goals */}
                      <div className="text-left space-y-1">
                        <div className="text-[10px] font-bold text-stone-400 uppercase border-b border-stone-800 pb-0.5">
                          {selectedMatch.homeTeam.shortName || selectedMatch.homeTeam.name}
                        </div>
                        {homeGoalEvents.length > 0 ? (
                          homeGoalEvents.map((ev, idx) => (
                            <div key={`cal-h-${idx}`} className="text-stone-200 font-medium flex items-center gap-1 text-[11px]">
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
                          {selectedMatch.awayTeam.shortName || selectedMatch.awayTeam.name}
                        </div>
                        {awayGoalEvents.length > 0 ? (
                          awayGoalEvents.map((ev, idx) => (
                            <div key={`cal-a-${idx}`} className="text-stone-200 font-medium flex items-center justify-end gap-1 text-[11px]">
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
                <span className="font-bold text-white">{selectedMatch.stadium}</span>
              </div>

              <div className="p-3 rounded-xl bg-[#171722] border border-stone-800 flex justify-between items-center">
                <span className="text-stone-400">Aforo / Asistencia:</span>
                <span className="font-bold text-white">
                  {selectedMatch.attendance ? `${selectedMatch.attendance.toLocaleString()} espectadores` : selectedMatch.homeTeam.stadiumCapacity}
                </span>
              </div>
            </div>
            </div>

            <div className="modal-footer-safe pt-2 border-t border-stone-800 space-y-2">
              {selectedMatch.status === 'BLOCKED' && (
                <>
                  {unblockFeedback && unblockFeedback.matchId === selectedMatch.id && (
                    <div className={`p-2 rounded-xl text-xs font-bold text-center ${
                      unblockFeedback.success ? 'bg-emerald-950/70 border border-emerald-600 text-emerald-300' : 'bg-red-950/70 border border-red-600 text-red-300'
                    }`}>
                      {unblockFeedback.message}
                    </div>
                  )}
                  <button
                    id="btn-calendario-retry-unblock"
                    onClick={() => handleRetryUnblockMatch(selectedMatch)}
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-500 py-2.5 text-xs font-black uppercase tracking-wider text-white shadow-md transition-all cursor-pointer"
                  >
                    <RefreshCw className="h-4 w-4" />
                    <span>Reintentar Validación de Alineación</span>
                  </button>
                </>
              )}
              <button
                onClick={() => {
                  setSelectedMatch(null);
                  setUnblockFeedback(null);
                }}
                className="w-full rounded-xl bg-stone-800 py-2.5 text-xs font-bold text-stone-300 hover:bg-stone-700 transition-colors cursor-pointer"
              >
                Cerrar Detalle
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
