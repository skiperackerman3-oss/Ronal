import React from 'react';
import { PlayoffBracketData, LiguillaSeries } from '../../utils/playoffEngine';
import { Trophy, Shield, ChevronRight, Award, Crown, Sparkles } from 'lucide-react';
import { ClubProfile } from '../../types';
import { useNavigation } from '../../context/NavigationContext';

interface PlayoffBracketViewProps {
  playoffData: PlayoffBracketData;
  userClubId?: string;
}

export const PlayoffBracketView: React.FC<PlayoffBracketViewProps> = ({ playoffData, userClubId }) => {
  const { inspectClub } = useNavigation();
  const { cuartos, semifinales, finalSeries, champion, runnerUp, isLiguillaActive, currentStageName } = playoffData;

  const renderSeriesCard = (series: LiguillaSeries, isFinal: boolean = false) => {
    const isHighWinner = series.winner?.id === series.highSeed.id;
    const isLowWinner = series.winner?.id === series.lowSeed.id;

    const isHighUser = series.highSeed.id === userClubId;
    const isLowUser = series.lowSeed.id === userClubId;

    return (
      <div
        key={series.id}
        className={`rounded-2xl border p-4 transition-all shadow-md ${
          isFinal
            ? 'border-amber-500/80 bg-gradient-to-b from-[#1c182b] to-[#12121a] shadow-amber-950/40'
            : 'border-stone-800 bg-[#14141d] hover:border-stone-700'
        }`}
      >
        <div className="flex items-center justify-between border-b border-stone-800 pb-2 mb-3 text-[11px]">
          <span className="font-black uppercase tracking-wider text-stone-400 flex items-center gap-1">
            {isFinal && <Crown className="h-3.5 w-3.5 text-amber-400" />}
            {series.stageLabel}
          </span>
          <span className="text-stone-500 font-mono">
            {series.isFinished ? 'Serie Finalizada' : 'En Disputa'}
          </span>
        </div>

        {/* High Seed Row */}
        <div
          onClick={(e) => { e.stopPropagation(); inspectClub(series.highSeed); }}
          className={`flex items-center justify-between p-2 rounded-xl mb-2 transition-colors cursor-pointer hover:border-amber-500/50 ${
            isHighWinner ? 'bg-amber-950/40 border border-amber-600/50 font-black' : (isHighUser ? 'bg-red-950/40 border border-red-700/60' : 'bg-[#181824]')
          }`}
        >
          <div className="flex items-center gap-2">
            <div
              className="h-6 w-6 rounded flex items-center justify-center font-black text-[10px] text-white shrink-0 shadow-sm"
              style={{ backgroundColor: series.highSeed.primaryColor || '#1e3a8a' }}
            >
              {series.highSeed.shortName}
            </div>
            <span className={`text-xs truncate ${isHighWinner ? 'text-amber-300 font-black' : 'text-stone-200'}`}>
              {series.highSeed.name}
              {isHighUser && <span className="ml-1 text-[9px] text-red-400 font-bold">(Tú)</span>}
            </span>
          </div>

          <div className="flex items-center gap-2 font-mono text-xs">
            <div className="text-[10px] text-stone-400 flex items-center gap-1">
              <span>(Ida: {series.idaMatch.homeTeam.id === series.highSeed.id ? series.idaMatch.homeScore ?? '-' : series.idaMatch.awayScore ?? '-'})</span>
              <span>(Vuelta: {series.vueltaMatch.homeTeam.id === series.highSeed.id ? series.vueltaMatch.homeScore ?? '-' : series.vueltaMatch.awayScore ?? '-'})</span>
            </div>
            <span className={`px-2 py-0.5 rounded text-xs font-black font-mono ${isHighWinner ? 'bg-amber-500 text-stone-950' : 'bg-stone-800 text-stone-300'}`}>
              {series.highSeedAggScore}
            </span>
            {isHighWinner && <Trophy className="h-3.5 w-3.5 text-amber-400 shrink-0" />}
          </div>
        </div>

        {/* Low Seed Row */}
        <div
          onClick={(e) => { e.stopPropagation(); inspectClub(series.lowSeed); }}
          className={`flex items-center justify-between p-2 rounded-xl transition-colors cursor-pointer hover:border-amber-500/50 ${
            isLowWinner ? 'bg-amber-950/40 border border-amber-600/50 font-black' : (isLowUser ? 'bg-red-950/40 border border-red-700/60' : 'bg-[#181824]')
          }`}
        >
          <div className="flex items-center gap-2">
            <div
              className="h-6 w-6 rounded flex items-center justify-center font-black text-[10px] text-white shrink-0 shadow-sm"
              style={{ backgroundColor: series.lowSeed.primaryColor || '#dc2626' }}
            >
              {series.lowSeed.shortName}
            </div>
            <span className={`text-xs truncate ${isLowWinner ? 'text-amber-300 font-black' : 'text-stone-200'}`}>
              {series.lowSeed.name}
              {isLowUser && <span className="ml-1 text-[9px] text-red-400 font-bold">(Tú)</span>}
            </span>
          </div>

          <div className="flex items-center gap-2 font-mono text-xs">
            <div className="text-[10px] text-stone-400 flex items-center gap-1">
              <span>(Ida: {series.idaMatch.homeTeam.id === series.lowSeed.id ? series.idaMatch.homeScore ?? '-' : series.idaMatch.awayScore ?? '-'})</span>
              <span>(Vuelta: {series.vueltaMatch.homeTeam.id === series.lowSeed.id ? series.vueltaMatch.homeScore ?? '-' : series.vueltaMatch.awayScore ?? '-'})</span>
            </div>
            <span className={`px-2 py-0.5 rounded text-xs font-black font-mono ${isLowWinner ? 'bg-amber-500 text-stone-950' : 'bg-stone-800 text-stone-300'}`}>
              {series.lowSeedAggScore}
            </span>
            {isLowWinner && <Trophy className="h-3.5 w-3.5 text-amber-400 shrink-0" />}
          </div>
        </div>

        {series.winner && (
          <div className="mt-2 text-right text-[10px] text-emerald-400 font-bold flex items-center justify-end gap-1">
            <span>Avanza: {series.winner.name}</span>
            <ChevronRight className="h-3 w-3" />
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Official Champion Banner if crowned */}
      {champion && (
        <div className="rounded-3xl border-2 border-amber-500 bg-gradient-to-r from-amber-950 via-[#1f1728] to-amber-950 p-6 shadow-2xl relative overflow-hidden text-center space-y-3">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-12 h-40 w-80 bg-amber-500/20 rounded-full blur-3xl pointer-events-none" />

          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500 text-stone-950 text-xs font-black uppercase tracking-widest shadow-md">
            <Sparkles className="h-3.5 w-3.5" />
            <span>¡CAMPEÓN OFICIAL DE LIGA 2026!</span>
            <Sparkles className="h-3.5 w-3.5" />
          </div>

          <div className="flex items-center justify-center gap-4 pt-2">
            <div
              className="h-16 w-16 rounded-2xl flex items-center justify-center font-black text-xl text-white shadow-xl border-2 border-amber-400"
              style={{ backgroundColor: champion.primaryColor || '#1e3a8a' }}
            >
              {champion.shortName}
            </div>

            <div className="text-left">
              <h2 className="text-2xl font-black text-white tracking-wide leading-tight">{champion.name}</h2>
              <p className="text-xs text-amber-300 font-bold flex items-center gap-1.5">
                <span>{champion.countryFlag} {champion.alias}</span>
                <span>•</span>
                <span>{champion.stadium}</span>
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-amber-500/30 flex flex-wrap items-center justify-center gap-6 text-xs text-stone-300 font-medium">
            <div className="flex items-center gap-1.5">
              <Trophy className="h-4 w-4 text-amber-400" />
              <span><strong>Subcampeón:</strong> {runnerUp?.name || 'N/A'}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Crown className="h-4 w-4 text-amber-400" />
              <span><strong>Global Gran Final:</strong> {finalSeries?.highSeedAggScore} - {finalSeries?.lowSeedAggScore}</span>
            </div>
            <div className="flex items-center gap-1.5 text-emerald-400 font-bold">
              <Award className="h-4 w-4" />
              <span>Clasificado a Torneos Internacionales</span>
            </div>
          </div>
        </div>
      )}

      {/* Bracket Grid */}
      <div className="space-y-6">
        {/* Cuartos de Final (If exists) */}
        {cuartos.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-stone-800 pb-2">
              <h4 className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-2">
                <Shield className="h-4 w-4" />
                <span>Cuartos de Final (Ida y Vuelta)</span>
              </h4>
              <span className="text-[11px] text-stone-400">4 Series de Liguilla</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {cuartos.map(s => renderSeriesCard(s, false))}
            </div>
          </div>
        )}

        {/* Semifinales */}
        {semifinales.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-stone-800 pb-2">
              <h4 className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-2">
                <Trophy className="h-4 w-4" />
                <span>Semifinales (Ida y Vuelta)</span>
              </h4>
              <span className="text-[11px] text-stone-400">Boleto a la Gran Final</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {semifinales.map(s => renderSeriesCard(s, false))}
            </div>
          </div>
        )}

        {/* Gran Final */}
        {finalSeries && (
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-stone-800 pb-2">
              <h4 className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-2">
                <Crown className="h-4 w-4 text-amber-400" />
                <span>Gran Final por el Título Oficial</span>
              </h4>
              <span className="text-[11px] text-stone-400">Serie Final por el Campeonato</span>
            </div>

            <div className="max-w-2xl mx-auto">
              {renderSeriesCard(finalSeries, true)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
