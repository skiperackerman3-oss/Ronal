import React from 'react';
import { MatchState } from '../../types';
import { Trophy, Clock, Shield, Flag, Award, X, Sparkles, Activity } from 'lucide-react';
import { getCompleteClubRoster, calculateStartingXIOvr, resolveStartingXI } from '../../utils/players';

interface PostMatchSummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  matchState?: MatchState;
  userClubId: string;
}

export const PostMatchSummaryModal: React.FC<PostMatchSummaryModalProps> = ({
  isOpen,
  onClose,
  matchState,
  userClubId
}) => {
  if (!isOpen || !matchState) return null;

  const { match, homeScore, awayScore, events } = matchState;
  const homeClub = match.homeTeam;
  const awayClub = match.awayTeam;

  const isUserHome = homeClub.id === userClubId;
  const isUserAway = awayClub.id === userClubId;
  const isUserMatch = isUserHome || isUserAway;

  // Determine winner or draw
  let outcomeText = 'Empate';
  let outcomeType: 'win' | 'loss' | 'draw' | 'neutral' = 'draw';

  if (homeScore > awayScore) {
    if (isUserHome) {
      outcomeText = `¡Victoria de ${homeClub.name}!`;
      outcomeType = 'win';
    } else if (isUserAway) {
      outcomeText = `Derrota ante ${homeClub.name}`;
      outcomeType = 'loss';
    } else {
      outcomeText = `Ganador: ${homeClub.name}`;
      outcomeType = 'neutral';
    }
  } else if (awayScore > homeScore) {
    if (isUserAway) {
      outcomeText = `¡Victoria de ${awayClub.name}!`;
      outcomeType = 'win';
    } else if (isUserHome) {
      outcomeText = `Derrota ante ${awayClub.name}`;
      outcomeType = 'loss';
    } else {
      outcomeText = `Ganador: ${awayClub.name}`;
      outcomeType = 'neutral';
    }
  } else {
    outcomeText = isUserMatch ? 'Empate final' : 'Empate';
    outcomeType = 'draw';
  }

  // Calculate Starters OVR using the exact match starting XI
  const homeStarters = matchState.homeLineup?.length === 11
    ? matchState.homeLineup.map(p => p.player)
    : resolveStartingXI(getCompleteClubRoster(homeClub));
  const awayStarters = matchState.awayLineup?.length === 11
    ? matchState.awayLineup.map(p => p.player)
    : resolveStartingXI(getCompleteClubRoster(awayClub));

  const homeStartersOvr = Math.round(calculateStartingXIOvr(homeStarters));
  const awayStartersOvr = Math.round(calculateStartingXIOvr(awayStarters));

  // Extract goal events
  const goalEvents = events
    .filter(e => e.type === 'goal')
    .sort((a, b) => a.minute - b.minute);

  const homeGoalsList = goalEvents.filter(e => e.team === 'home');
  const awayGoalsList = goalEvents.filter(e => e.team === 'away');

  const stats = [
    { label: 'Posesión', home: `${matchState.homePossession}%`, away: `${matchState.awayPossession}%`, homeVal: matchState.homePossession, awayVal: matchState.awayPossession },
    { label: 'Tiros Totales', home: matchState.homeShots, away: matchState.awayShots, homeVal: matchState.homeShots, awayVal: matchState.awayShots },
    { label: 'Tiros a Puerta', home: matchState.homeShotsOnTarget, away: matchState.awayShotsOnTarget, homeVal: matchState.homeShotsOnTarget, awayVal: matchState.awayShotsOnTarget },
    { label: 'Faltas', home: matchState.homeFouls, away: matchState.awayFouls, homeVal: matchState.awayFouls, awayVal: matchState.homeFouls }, // lower is better
    { label: 'Tarjetas Amarillas', home: matchState.homeYellowCards, away: matchState.awayYellowCards, homeVal: matchState.awayYellowCards, awayVal: matchState.homeYellowCards },
    { label: 'Tarjetas Rojas', home: matchState.homeRedCards, away: matchState.awayRedCards, homeVal: matchState.awayRedCards, awayVal: matchState.homeRedCards },
  ];

  return (
    <div
      id="post-match-summary-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3.5 sm:p-4 overflow-y-auto animate-fade-in"
    >
      <div
        id="post-match-summary-modal-card"
        className="w-full max-w-lg rounded-2xl border border-stone-800 bg-[#12121a] shadow-2xl overflow-hidden my-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-800 bg-[#181824] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-950/80 border border-emerald-500/30 text-emerald-400">
              <Trophy className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-xs font-black uppercase tracking-wider text-white">
                Resumen Oficial del Partido
              </h3>
              <p className="text-[10px] text-stone-400">
                {match.competitionName} • {match.roundName || `Semana ${match.week ?? match.round}`}
              </p>
            </div>
          </div>
          <button
            id="btn-close-post-match-summary"
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Scoreboard Hero */}
          <div className="rounded-xl border border-stone-800/80 bg-[#151520] p-4 text-center">
            <div className="grid grid-cols-7 items-center gap-2">
              {/* Home Team */}
              <div className="col-span-3 flex flex-col items-center text-center">
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-xl font-black text-sm border border-white/10 shadow-md mb-1.5"
                  style={{ backgroundColor: homeClub.primaryColor, color: homeClub.secondaryColor || '#ffffff' }}
                >
                  {homeClub.shortName}
                </div>
                <span className="text-xs font-black text-white line-clamp-1 leading-tight">{homeClub.name}</span>
                <span className="text-[10px] font-bold text-stone-400 mt-0.5">XI OVR: {homeStartersOvr}</span>
              </div>

              {/* Score */}
              <div className="col-span-1 flex flex-col items-center justify-center">
                <div className="text-2xl font-black text-white tracking-tight flex items-center gap-1.5">
                  <span>{homeScore}</span>
                  <span className="text-stone-500">-</span>
                  <span>{awayScore}</span>
                </div>
                <span className="text-[9px] font-bold uppercase tracking-wider text-stone-400 bg-stone-900 border border-stone-800 px-2 py-0.5 rounded-full mt-1">
                  Final
                </span>
              </div>

              {/* Away Team */}
              <div className="col-span-3 flex flex-col items-center text-center">
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-xl font-black text-sm border border-white/10 shadow-md mb-1.5"
                  style={{ backgroundColor: awayClub.primaryColor, color: awayClub.secondaryColor || '#ffffff' }}
                >
                  {awayClub.shortName}
                </div>
                <span className="text-xs font-black text-white line-clamp-1 leading-tight">{awayClub.name}</span>
                <span className="text-[10px] font-bold text-stone-400 mt-0.5">XI OVR: {awayStartersOvr}</span>
              </div>
            </div>

            {/* Outcome Banner */}
            <div className="mt-3.5 pt-3 border-t border-stone-800/60">
              <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black tracking-wide ${
                outcomeType === 'win'
                  ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-500/30'
                  : outcomeType === 'loss'
                  ? 'bg-rose-950/80 text-rose-400 border border-rose-500/30'
                  : 'bg-amber-950/80 text-amber-400 border border-amber-500/30'
              }`}>
                {outcomeType === 'win' ? <Award className="h-3.5 w-3.5" /> : <Activity className="h-3.5 w-3.5" />}
                <span>{outcomeText}</span>
              </div>
            </div>
          </div>

          {/* Goal Scorers / Events */}
          <div className="rounded-xl border border-stone-800 bg-[#161622] p-3.5">
            <h4 className="text-[11px] font-black uppercase tracking-wider text-stone-400 mb-2.5 flex items-center gap-1.5">
              <span>⚽</span> Goleadores y Anotaciones
            </h4>

            {goalEvents.length === 0 ? (
              <p className="text-center text-xs text-stone-400 py-2">
                Sin goles en el tiempo reglamentario (0 - 0)
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3 text-xs">
                {/* Home Goals */}
                <div className="space-y-1.5 border-r border-stone-800/80 pr-2">
                  <div className="text-[10px] font-bold text-stone-400">{homeClub.shortName}</div>
                  {homeGoalsList.length === 0 ? (
                    <span className="text-[11px] text-stone-400 italic block">-</span>
                  ) : (
                    homeGoalsList.map((g, idx) => (
                      <div key={idx} className="flex items-start gap-1 text-stone-200 text-[11px]">
                        <span className="font-mono text-amber-400 font-bold">{g.minute}&apos;</span>
                        <div className="truncate">
                          <span className="font-bold text-white">{g.scorer?.name || 'Goleador'}</span>
                          {g.assist && (
                            <span className="text-[10px] text-stone-400 block truncate">
                              (Asist: {g.assist.name})
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Away Goals */}
                <div className="space-y-1.5 pl-2">
                  <div className="text-[10px] font-bold text-stone-400">{awayClub.shortName}</div>
                  {awayGoalsList.length === 0 ? (
                    <span className="text-[11px] text-stone-400 italic block">-</span>
                  ) : (
                    awayGoalsList.map((g, idx) => (
                      <div key={idx} className="flex items-start gap-1 text-stone-200 text-[11px]">
                        <span className="font-mono text-amber-400 font-bold">{g.minute}&apos;</span>
                        <div className="truncate">
                          <span className="font-bold text-white">{g.scorer?.name || 'Goleador'}</span>
                          {g.assist && (
                            <span className="text-[10px] text-stone-400 block truncate">
                              (Asist: {g.assist.name})
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Match Stats Comparison */}
          <div className="rounded-xl border border-stone-800 bg-[#161622] p-3.5 space-y-2.5">
            <h4 className="text-[11px] font-black uppercase tracking-wider text-stone-400 mb-2 flex items-center gap-1.5">
              <Activity className="h-3.5 w-3.5 text-indigo-400" />
              Estadísticas del Encuentro
            </h4>

            <div className="space-y-2 text-xs">
              {stats.map((s, idx) => {
                const total = Math.max(1, (s.homeVal || 0) + (s.awayVal || 0));
                const homePct = Math.round(((s.homeVal || 0) / total) * 100);
                return (
                  <div key={idx} className="space-y-1">
                    <div className="flex justify-between items-center text-[11px]">
                      <span className="font-bold text-white font-mono">{s.home}</span>
                      <span className="text-stone-400 font-medium">{s.label}</span>
                      <span className="font-bold text-white font-mono">{s.away}</span>
                    </div>
                    <div className="h-1.5 w-full bg-stone-900 rounded-full flex overflow-hidden">
                      <div
                        className="h-full transition-all duration-300"
                        style={{ width: `${homePct}%`, backgroundColor: homeClub.primaryColor || '#3b82f6' }}
                      />
                      <div
                        className="h-full transition-all duration-300"
                        style={{ width: `${100 - homePct}%`, backgroundColor: awayClub.primaryColor || '#ef4444' }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Stadium info */}
          <div className="flex items-center justify-between text-[10px] text-stone-400 px-1">
            <span>🏟️ {match.stadium}</span>
            <span>📅 {match.date}</span>
          </div>

          {/* Action button */}
          <button
            id="btn-confirm-post-match-summary"
            onClick={onClose}
            className="w-full py-3 rounded-xl font-black text-sm bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-lg transition-all duration-150 cursor-pointer"
          >
            Continuar al Centro de Mando
          </button>
        </div>
      </div>
    </div>
  );
};
