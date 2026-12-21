import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
  Play, 
  Pause, 
  Zap, 
  CheckCircle2,
} from 'lucide-react';
import { ScheduledMatch, ClubProfile, MatchState, Mentality, Formation, LiveMatchPlayerState } from '../../types';
import { 
  createInitialMatchState, 
  simulateMatchMinute, 
  substitutePlayer
} from '../../utils/matchEngine';
import { getCompleteClubRoster, calculateStartingXIOvr } from '../../utils/players';
import { LiveMatchTactics } from './LiveMatchTactics';

interface LiveMatchModalProps {
  match: ScheduledMatch;
  userClub: ClubProfile;
  onClose: () => void;
  onMatchComplete: (
    finalHomeScore: number, 
    finalAwayScore: number,
    state: MatchState
  ) => void;
}

export const LiveMatchModal: React.FC<LiveMatchModalProps> = ({
  match,
  userClub,
  onClose,
  onMatchComplete
}) => {
  const isUserHome = match.homeTeam.id === userClub.id;
  const isUserAway = match.awayTeam.id === userClub.id;
  const userTeamSide = isUserHome ? 'home' : isUserAway ? 'away' : 'home';

  // Initialize Match State (load rosters once inside lazy initializer, not every minute tick)
  const [matchState, setMatchState] = useState<MatchState>(() => {
    const homeRoster = getCompleteClubRoster(match.homeTeam);
    const awayRoster = getCompleteClubRoster(match.awayTeam);
    return createInitialMatchState(match, homeRoster, awayRoster, userClub.id);
  });

  const [activeTab, setActiveTab] = useState<'cronica' | 'gestion' | 'estadisticas'>('cronica');

  const eventsEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll events ticker
  useEffect(() => {
    eventsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [matchState.events.length]);

  // Simulation timer loop
  useEffect(() => {
    if (matchState.status !== 'PLAYING') return;

    let delay = 1000; // 1x = 1 sec per min
    if (matchState.speed === 2) delay = 500;
    if (matchState.speed === 5) delay = 200;
    if (matchState.speed === 10) delay = 80;
    if (matchState.speed === 100) delay = 10;

    const timer = setTimeout(() => {
      setMatchState(prev => simulateMatchMinute(prev));
    }, delay);

    return () => clearTimeout(timer);
  }, [matchState.status, matchState.minute, matchState.speed]);

  // Controls
  const handleStartMatch = () => {
    setMatchState(prev => ({ ...prev, status: 'PLAYING' }));
  };

  const handlePauseMatch = () => {
    setMatchState(prev => ({ ...prev, status: 'PAUSED' }));
  };

  const handleSetSpeed = (s: number) => {
    setMatchState(prev => ({ ...prev, speed: s, status: 'PLAYING' }));
  };

  const handleSimulateRest = () => {
    setMatchState(prev => {
      let curr = { ...prev, speed: 100, status: 'PLAYING' as const };
      while (curr.minute < 90 && curr.status !== 'FINISHED') {
        curr = simulateMatchMinute(curr);
      }
      return { ...curr, status: 'FINISHED' };
    });
  };

  const handleMentalityChange = (mentality: Mentality) => {
    setMatchState(prev => {
      if (userTeamSide === 'home') {
        return { ...prev, homeMentality: mentality };
      } else {
        return { ...prev, awayMentality: mentality };
      }
    });
  };

  const handleFormationChange = (formation: Formation) => {
    setMatchState(prev => {
      if (userTeamSide === 'home') {
        return { ...prev, homeFormation: formation };
      } else {
        return { ...prev, awayFormation: formation };
      }
    });
  };

  const handleExecuteSubstitution = (outPlayerId: string, inPlayerId: string) => {
    setMatchState(prev => 
      substitutePlayer(prev, userTeamSide, outPlayerId, inPlayerId)
    );
  };

  const handleFinishAndSave = () => {
    onMatchComplete(matchState.homeScore, matchState.awayScore, matchState);
    onClose();
  };

  const userMentality = userTeamSide === 'home' ? matchState.homeMentality : matchState.awayMentality;
  const userFormation = userTeamSide === 'home' ? matchState.homeFormation : matchState.awayFormation;
  const userSubsLeft = 5 - (userTeamSide === 'home' ? matchState.homeSubsUsed : matchState.awaySubsUsed);
  const userLineup = userTeamSide === 'home' ? matchState.homeLineup : matchState.awayLineup;
  const userBench = userTeamSide === 'home' ? matchState.homeBench : matchState.awayBench;

  const homeXIovr = Math.round(
    calculateStartingXIOvr(matchState.homeLineup.map(p => p.player))
  );
  const awayXIovr = Math.round(
    calculateStartingXIOvr(matchState.awayLineup.map(p => p.player))
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-2 sm:p-4  animate-fade-in overflow-y-auto">
      <div className="relative w-full max-w-4xl rounded-2xl border border-stone-800 bg-[#12121c] shadow-2xl overflow-hidden flex flex-col my-auto max-h-[92vh]">
        
        {/* Top Header & Scoreboard Banner */}
        <div className="bg-gradient-to-r from-red-950 via-[#181828] to-red-950 p-4 border-b border-stone-800 relative">
          <button
            onClick={onClose}
            className="absolute right-4 top-4 rounded-xl bg-stone-900/80 p-2 text-stone-400 hover:text-white hover:bg-stone-800 transition-colors z-10 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>

          {/* Stadium & Competition Metadata */}
          <div className="text-center mb-3">
            <span className="inline-block rounded-full bg-red-900/60 border border-red-700/50 px-3 py-0.5 text-[10px] font-black uppercase text-red-300 tracking-wider">
              {match.competitionType === 'LIGA'
                ? `${match.competitionName} • ${match.roundName || `Jornada ${match.competitionRound ?? match.round}`}`
                : (match.roundName || `${match.competitionName} • Fecha ${match.competitionRound ?? match.round}`)}
            </span>
            <div className="text-[11px] text-stone-400 font-semibold mt-1">
              📍 Estadio: {match.stadium}
            </div>
          </div>

          {/* Live Score Display */}
          <div className="flex items-center justify-between max-w-2xl mx-auto px-2">
            {/* Home Team */}
            <div className="flex flex-col items-center text-center w-1/3">
              <div className="text-[10px] font-bold text-[#38bdf8] mb-1 uppercase tracking-tighter">
                {homeXIovr} OVR (XI)
              </div>
              <div 
                className="h-12 w-12 sm:h-14 sm:w-14 rounded-2xl flex items-center justify-center font-black text-lg text-white shadow-lg border border-white/20 mb-1"
                style={{ backgroundColor: match.homeTeam.primaryColor || '#1e3a8a' }}
              >
                {match.homeTeam.shortName}
              </div>
              <div className="font-black text-sm text-white line-clamp-1">{match.homeTeam.name}</div>
              <div className="text-[10px] text-stone-400">{match.homeTeam.countryFlag} Local</div>
            </div>

            {/* Score & Clock */}
            <div className="flex flex-col items-center justify-center w-1/3">
              <div className="flex items-center gap-3 bg-[#0c0c14] px-4 py-2 rounded-2xl border border-stone-800 shadow-inner">
                <span className="text-3xl sm:text-4xl font-black text-white font-mono">{matchState.homeScore}</span>
                <span className="text-xl text-stone-600 font-bold">:</span>
                <span className="text-3xl sm:text-4xl font-black text-white font-mono">{matchState.awayScore}</span>
              </div>

              {/* Minute Clock Badge */}
              <div className="mt-2 flex items-center gap-1.5 bg-red-600 px-3 py-0.5 rounded-full text-xs font-black text-white shadow-md animate-pulse">
                <span>⏱ {matchState.minute}'</span>
                {matchState.status === 'PLAYING' && <span className="h-2 w-2 rounded-full bg-white"></span>}
              </div>
            </div>

            {/* Away Team */}
            <div className="flex flex-col items-center text-center w-1/3">
              <div className="text-[10px] font-bold text-[#38bdf8] mb-1 uppercase tracking-tighter">
                {awayXIovr} OVR (XI)
              </div>
              <div 
                className="h-12 w-12 sm:h-14 sm:w-14 rounded-2xl flex items-center justify-center font-black text-lg text-white shadow-lg border border-white/20 mb-1"
                style={{ backgroundColor: match.awayTeam.primaryColor || '#dc2626' }}
              >
                {match.awayTeam.shortName}
              </div>
              <div className="font-black text-sm text-white line-clamp-1">{match.awayTeam.name}</div>
              <div className="text-[10px] text-stone-400">{match.awayTeam.countryFlag} Visitante</div>
            </div>
          </div>

          {/* Goal Scorers Breakdown Bar */}
          {(() => {
            const goalEvents = matchState.events.filter(ev => ev.type === 'goal');
            const homeGoalEvents = goalEvents.filter(ev => ev.team === 'home');
            const awayGoalEvents = goalEvents.filter(ev => ev.team === 'away');

            return (
              <div className="mt-3 pt-3 border-t border-stone-800/80 max-w-2xl mx-auto px-2">
                <div className="text-[11px] font-black uppercase text-amber-400 tracking-wider text-center mb-1.5 flex items-center justify-center gap-1.5">
                  <span>⚽ GOLEADORES</span>
                </div>
                <div className="grid grid-cols-2 gap-4 text-xs">
                  {/* Local Goleadores */}
                  <div className="text-left space-y-1">
                    <div className="text-[10px] font-bold text-stone-400 uppercase border-b border-stone-800 pb-0.5 mb-1">
                      {match.homeTeam.shortName || match.homeTeam.name}
                    </div>
                    {homeGoalEvents.length > 0 ? (
                      homeGoalEvents.map((ev, idx) => (
                        <div key={ev.id || `h-${idx}`} className="text-stone-200 font-medium flex items-center gap-1 text-[11px]">
                          <span className="text-amber-400">⚽</span>
                          <span>{ev.scorer?.name || 'Jugador'} {ev.minute}'</span>
                          {ev.assist?.name && <span className="text-[10px] text-stone-500">({ev.assist.name})</span>}
                        </div>
                      ))
                    ) : (
                      <div className="text-stone-500 italic text-[11px]">Sin goles</div>
                    )}
                  </div>

                  {/* Visitante Goleadores */}
                  <div className="text-right space-y-1">
                    <div className="text-[10px] font-bold text-stone-400 uppercase border-b border-stone-800 pb-0.5 mb-1">
                      {match.awayTeam.shortName || match.awayTeam.name}
                    </div>
                    {awayGoalEvents.length > 0 ? (
                      awayGoalEvents.map((ev, idx) => (
                        <div key={ev.id || `a-${idx}`} className="text-stone-200 font-medium flex items-center justify-end gap-1 text-[11px]">
                          {ev.assist?.name && <span className="text-[10px] text-stone-500">({ev.assist.name})</span>}
                          <span>{ev.scorer?.name || 'Jugador'} {ev.minute}'</span>
                          <span className="text-amber-400">⚽</span>
                        </div>
                      ))
                    ) : (
                      <div className="text-stone-500 italic text-[11px]">Sin goles</div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}
        </div>

        {/* Live Controls Bar */}
        <div className="bg-[#181826] px-4 py-2.5 border-b border-stone-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          {/* Status buttons */}
          <div className="flex items-center gap-1.5">
            {matchState.status === 'PRE_MATCH' || matchState.status === 'PAUSED' ? (
              <button
                onClick={handleStartMatch}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 font-black text-white hover:bg-emerald-500 transition-colors shadow-md cursor-pointer"
              >
                <Play className="h-3.5 w-3.5 fill-white" />
                <span>{matchState.minute === 0 ? 'Iniciar Partido' : 'Reanudar'}</span>
              </button>
            ) : (
              <button
                onClick={handlePauseMatch}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3 py-1.5 font-bold text-white hover:bg-amber-500 transition-colors cursor-pointer"
              >
                <Pause className="h-3.5 w-3.5 fill-white" />
                <span>Pausar</span>
              </button>
            )}

            {/* Speeds */}
            <div className="flex items-center bg-[#10101a] p-1 rounded-xl border border-stone-800 ml-1">
              {[1, 2, 5].map(s => (
                <button
                  key={s}
                  onClick={() => handleSetSpeed(s)}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                    matchState.speed === s && matchState.status === 'PLAYING'
                      ? 'bg-red-600 text-white'
                      : 'text-stone-400 hover:text-white'
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={handleSimulateRest}
            disabled={matchState.status === 'FINISHED'}
            className="inline-flex items-center gap-1 rounded-xl bg-stone-800 px-3 py-1.5 font-bold text-stone-200 hover:bg-red-600 hover:text-white transition-colors disabled:opacity-40 cursor-pointer"
          >
            <Zap className="h-3.5 w-3.5 text-amber-400" />
            <span>Simular al Final</span>
          </button>
        </div>

        {/* Tactical Field Visualizer Banner */}
        <div className="bg-[#0f111a] p-4 border-b border-stone-800/80">
          <div className="max-w-2xl mx-auto space-y-2">
            {/* Possession Bar */}
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] font-bold text-stone-300">
                <span>Posesión: {matchState.homePossession}%</span>
                <span>{matchState.awayPossession}%</span>
              </div>
              <div className="h-2 rounded-full bg-stone-800 overflow-hidden flex">
                <div 
                  className="h-full transition-all duration-300"
                  style={{ width: `${matchState.homePossession}%`, backgroundColor: match.homeTeam.primaryColor || '#1e3a8a' }}
                ></div>
                <div 
                  className="h-full transition-all duration-300"
                  style={{ width: `${matchState.awayPossession}%`, backgroundColor: match.awayTeam.primaryColor || '#dc2626' }}
                ></div>
              </div>
            </div>

            {/* Quick Match stats counter */}
            <div className="grid grid-cols-4 gap-2 text-center text-[11px]">
              <div className="bg-[#171724] p-1.5 rounded-xl border border-stone-800">
                <div className="text-stone-400 text-[9px] font-bold uppercase">Tiros (A puerta)</div>
                <div className="font-bold text-white mt-0.5">{matchState.homeShots} ({matchState.homeShotsOnTarget}) - {matchState.awayShots} ({matchState.awayShotsOnTarget})</div>
              </div>
              <div className="bg-[#171724] p-1.5 rounded-xl border border-stone-800">
                <div className="text-stone-400 text-[9px] font-bold uppercase">Faltas</div>
                <div className="font-bold text-white mt-0.5">{matchState.homeFouls} - {matchState.awayFouls}</div>
              </div>
              <div className="bg-[#171724] p-1.5 rounded-xl border border-stone-800">
                <div className="text-stone-400 text-[9px] font-bold uppercase">Tarjetas 🟨</div>
                <div className="font-bold text-amber-400 mt-0.5">{matchState.homeYellowCards} - {matchState.awayYellowCards}</div>
              </div>
              <div className="bg-[#171724] p-1.5 rounded-xl border border-stone-800">
                <div className="text-stone-400 text-[9px] font-bold uppercase">Expulsados 🟥</div>
                <div className="font-bold text-rose-500 mt-0.5">{matchState.homeRedCards} - {matchState.awayRedCards}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-stone-800 bg-[#141420]">
          <button
            onClick={() => setActiveTab('cronica')}
            className={`flex-1 py-2.5 text-center text-xs font-black uppercase tracking-wider transition-colors border-b-2 cursor-pointer ${
              activeTab === 'cronica'
                ? 'border-red-500 text-red-400 bg-red-950/20'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            📻 Minuto a Minuto ({matchState.events.length})
          </button>
          <button
            onClick={() => setActiveTab('gestion')}
            className={`flex-1 py-2.5 text-center text-xs font-black uppercase tracking-wider transition-colors border-b-2 cursor-pointer ${
              activeTab === 'gestion'
                ? 'border-red-500 text-red-400 bg-red-950/20'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            ⚙️ Gestión de Equipo
          </button>
          <button
            onClick={() => setActiveTab('estadisticas')}
            className={`flex-1 py-2.5 text-center text-xs font-black uppercase tracking-wider transition-colors border-b-2 cursor-pointer ${
              activeTab === 'estadisticas'
                ? 'border-red-500 text-red-400 bg-red-950/20'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            📊 Estadísticas
          </button>
        </div>

        {/* Modal Tab Contents */}
        <div className="p-4 overflow-y-auto flex-1 min-h-[260px] max-h-[360px] bg-[#0c0c14]">
          {/* TAB 1: CRÓNICA (LIVE COMMENTARY FEED) */}
          {activeTab === 'cronica' && (
            <div className="space-y-2.5">
              {matchState.events.length === 0 ? (
                <div className="py-12 text-center text-stone-500 text-xs">
                  Esperando el silbatazo inicial para transmitir los acontecimientos...
                </div>
              ) : (
                matchState.events.map((ev) => (
                  <div 
                    key={ev.id}
                    className={`p-3 rounded-xl border text-xs flex gap-3 items-start transition-all ${
                      ev.type === 'goal'
                        ? 'bg-amber-950/30 border-amber-500/80 text-amber-200 shadow-md shadow-amber-950/30'
                        : ev.type === 'red'
                        ? 'bg-rose-950/40 border-rose-600 text-rose-200'
                        : ev.type === 'yellow'
                        ? 'bg-amber-950/20 border-amber-600/50 text-amber-300'
                        : ev.type === 'injury'
                        ? 'bg-red-950/40 border-red-500 text-red-200'
                        : 'bg-[#14141f] border-stone-800 text-stone-300'
                    }`}
                  >
                    <div className="font-mono font-black text-red-400 bg-red-950/60 px-2 py-0.5 rounded border border-red-800/40 shrink-0">
                      {ev.minute}'
                    </div>
                    <div className="flex-1 space-y-0.5">
                      <div className="font-black text-white flex items-center justify-between">
                        <span>{ev.title}</span>
                        <span className="text-[10px] text-stone-500 font-normal uppercase">
                          {ev.team === 'home' ? match.homeTeam.shortName : match.awayTeam.shortName}
                        </span>
                      </div>
                      <p className="text-stone-300 leading-relaxed">{ev.description}</p>
                    </div>
                  </div>
                ))
              )}
              <div ref={eventsEndRef} />
            </div>
          )}

          {/* TAB 2: GESTIÓN DE EQUIPO (TÁCTICAS Y CAMBIOS) */}
          {activeTab === 'gestion' && (
            <LiveMatchTactics 
              userClub={userClub}
              matchState={matchState}
              userTeamSide={userTeamSide}
              onMentalityChange={handleMentalityChange}
              onFormationChange={handleFormationChange}
              onExecuteSubstitution={handleExecuteSubstitution}
            />
          )}

          {/* TAB 3: ESTADÍSTICAS DETALLADAS */}
          {activeTab === 'estadisticas' && (
            <div className="space-y-4 max-w-lg mx-auto text-xs">
              <div className="bg-[#141422] p-4 rounded-2xl border border-stone-800 space-y-3">
                <div className="font-black text-white text-center text-sm border-b border-stone-800 pb-2">
                  Resumen de Rendimiento del Encuentro
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between items-center py-1.5 border-b border-stone-800/50">
                    <span className="font-bold text-stone-300">{matchState.homeShots}</span>
                    <span className="text-stone-400 text-[11px] uppercase font-bold">Tiros Totales</span>
                    <span className="font-bold text-stone-300">{matchState.awayShots}</span>
                  </div>

                  <div className="flex justify-between items-center py-1.5 border-b border-stone-800/50">
                    <span className="font-bold text-stone-300">{matchState.homeShotsOnTarget}</span>
                    <span className="text-stone-400 text-[11px] uppercase font-bold">Tiros a Puerta</span>
                    <span className="font-bold text-stone-300">{matchState.awayShotsOnTarget}</span>
                  </div>

                  <div className="flex justify-between items-center py-1.5 border-b border-stone-800/50">
                    <span className="font-bold text-stone-300">{matchState.homePossession}%</span>
                    <span className="text-stone-400 text-[11px] uppercase font-bold">Posesión de Balón</span>
                    <span className="font-bold text-stone-300">{matchState.awayPossession}%</span>
                  </div>

                  <div className="flex justify-between items-center py-1.5 border-b border-stone-800/50">
                    <span className="font-bold text-stone-300">{matchState.homeFouls}</span>
                    <span className="text-stone-400 text-[11px] uppercase font-bold">Faltas Cometidas</span>
                    <span className="font-bold text-stone-300">{matchState.awayFouls}</span>
                  </div>

                  <div className="flex justify-between items-center py-1.5 border-b border-stone-800/50">
                    <span className="font-bold text-stone-300">{matchState.homeYellowCards}</span>
                    <span className="text-stone-400 text-[11px] uppercase font-bold">Tarjetas Amarillas</span>
                    <span className="font-bold text-stone-300">{matchState.awayYellowCards}</span>
                  </div>

                  <div className="flex justify-between items-center py-1.5">
                    <span className="font-bold text-stone-300">{matchState.homeRedCards}</span>
                    <span className="text-stone-400 text-[11px] uppercase font-bold">Tarjetas Rojas</span>
                    <span className="font-bold text-stone-300">{matchState.awayRedCards}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Finish Actions */}
        <div className="p-4 bg-[#141420] border-t border-stone-800 flex items-center justify-between">
          <div className="text-xs text-stone-400">
            {matchState.status === 'FINISHED' ? (
              <span className="text-emerald-400 font-bold flex items-center gap-1">
                <CheckCircle2 className="h-4 w-4" /> Partido Concluido
              </span>
            ) : (
              <span>Minuto {matchState.minute}' de 90'</span>
            )}
          </div>

          <button
            onClick={handleFinishAndSave}
            className="rounded-xl bg-red-600 px-5 py-2.5 text-xs font-black uppercase tracking-wider text-white hover:bg-red-500 transition-all shadow-lg shadow-red-950 cursor-pointer"
          >
            {matchState.status === 'FINISHED' ? 'Guardar y Continuar' : 'Finalizar y Guardar Resultado'}
          </button>
        </div>

      </div>
    </div>
  );
};
