import React, { useState, useMemo } from 'react';
import { 
  X, 
  DollarSign, 
  Award, 
  ShieldCheck, 
  Clock, 
  TrendingUp, 
  Sparkles, 
  Briefcase, 
  Quote, 
  FileText, 
  History, 
  User, 
  BarChart2,
  Calendar,
  Zap
} from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Player, PlayerSeasonCareerRecord } from '../../types';
import { 
  getPlayerCareerHistory, 
  calculateCareerTotals,
  getActiveSeasonCareerRecords
} from '../../utils/playerCareerEngine';
import { formatMoneyAmount } from '../../utils/clubService';
import { calculatePlayerTacticalAttributes } from '../../utils/players';
import { getPlayerAgent } from '../../utils/agents';
import { calculateTransfermarktPlayer } from '../../utils/transfermarkt';
import { useNavigation } from '../../context/NavigationContext';

export interface PlayerProfileModalProps {
  player: Player | null;
  onClose: () => void;
  currentClubName?: string;
  leagueId?: string;
  onRenewContract?: (player: Player) => void;
  onOfferTransfer?: (player: Player) => void;
  onLoanPlayer?: (player: Player) => void;
  onSellPlayer?: (player: Player) => void;
}

export const PlayerProfileModal: React.FC<PlayerProfileModalProps> = ({
  player,
  onClose,
  currentClubName,
  leagueId = 'guatemala',
  onRenewContract,
  onOfferTransfer,
  onLoanPlayer,
  onSellPlayer,
}) => {
  const [activeTab, setActiveTab] = useState<'info' | 'history'>('info');
  const { seasonYear, tournamentType, allClubsState, selectedClub } = useNavigation();

  if (!player) return null;

  // Retrieve career history and combine with active season records
  const history: PlayerSeasonCareerRecord[] = useMemo(() => {
    return getPlayerCareerHistory(player.id);
  }, [player.id]);

  const targetClubId = (player as any).clubId || (currentClubName ? allClubsState?.find(c => c.name === currentClubName)?.id : selectedClub?.id);

  const activeRecords = useMemo(() => {
    const active = getActiveSeasonCareerRecords(
      player,
      seasonYear || 2026,
      tournamentType || 'Apertura',
      allClubsState || [],
      targetClubId
    );
    return active.filter(act => !history.some(h => h.id === act.id));
  }, [player, seasonYear, tournamentType, allClubsState, targetClubId, history]);

  const combinedRecords: PlayerSeasonCareerRecord[] = useMemo(() => {
    return [...history, ...activeRecords];
  }, [history, activeRecords]);

  const totals = useMemo(() => {
    return calculateCareerTotals(combinedRecords);
  }, [combinedRecords]);

  const getPosBadgeClass = (pos: string) => {
    switch (pos) {
      case 'POR': return 'bg-amber-950/80 text-amber-300 border-amber-800/60';
      case 'DEF': return 'bg-blue-950/80 text-blue-300 border-blue-800/60';
      case 'MED': return 'bg-emerald-950/80 text-emerald-300 border-emerald-800/60';
      case 'DEL': return 'bg-red-950/80 text-red-300 border-red-800/60';
      default: return 'bg-stone-800 text-stone-300 border-stone-700';
    }
  };

  const getRatingBadgeColor = (rating: number) => {
    if (rating >= 85) return 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
    if (rating >= 75) return 'bg-purple-500/20 text-purple-300 border border-purple-500/40';
    if (rating >= 68) return 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
    return 'bg-blue-500/20 text-blue-300 border border-blue-500/40';
  };

  const clubDisplay = player.clubName || currentClubName || 'Libre / Sin Club';

  return (
    <div
      id="player-profile-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in"
    >
      <div className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-2xl border border-stone-800 bg-[#141420] text-white shadow-2xl overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-800 p-4 bg-[#11111a]">
          <div className="flex items-center gap-3">
            <span className="text-3xl">{player.flag || '⚽'}</span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-black text-white">{player.name}</h3>
                <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase border ${getPosBadgeClass(player.position)}`}>
                  {player.position}
                </span>
              </div>
              <div className="text-xs text-stone-400 mt-0.5 flex items-center gap-2">
                <span>{player.nationality || 'Local'}</span>
                <span>•</span>
                <span>{player.age} años</span>
                <span>•</span>
                <span className="text-stone-300 font-semibold">{clubDisplay}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className={`px-3 py-1 rounded-xl text-sm font-black ${getRatingBadgeColor(player.rating)}`}>
              {player.rating} OVR
            </span>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-white transition"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-stone-800 bg-[#0e0e16] px-4 pt-2">
          <button
            onClick={() => setActiveTab('info')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold transition-all border-b-2 cursor-pointer ${
              activeTab === 'info'
                ? 'border-emerald-500 text-emerald-400 bg-emerald-950/20'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <User className="h-4 w-4" />
            <span>Información Actual</span>
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold transition-all border-b-2 cursor-pointer ${
              activeTab === 'history'
                ? 'border-emerald-500 text-emerald-400 bg-emerald-950/20'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <History className="h-4 w-4" />
            <span>Historial de Carrera</span>
            {history.length > 0 && (
              <span className="ml-1 rounded-full bg-emerald-900/80 text-emerald-300 border border-emerald-700/60 px-2 py-0.2 text-[10px] font-mono font-black">
                {history.length}
              </span>
            )}
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-4 space-y-4 overflow-y-auto max-h-[calc(90vh-140px)]">

          {/* TAB 1: INFORMACIÓN ACTUAL */}
          {activeTab === 'info' && (
            <div className="space-y-4">
              
              {/* OVR Rating Card & Tactical Attributes */}
              <div className="rounded-xl bg-[#1a1a26] p-4 border border-stone-800/80 flex flex-col space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Nivel de Rendimiento Global</div>
                    <div className="text-xs text-stone-300 mt-0.5">Evolución de Rendimiento</div>
                  </div>
                  <div className={`px-3 py-1 rounded-xl text-base font-black ${getRatingBadgeColor(player.rating)}`}>
                    {player.rating} OVR
                  </div>
                </div>

                {/* 6 Core Tactical Attributes */}
                {(() => {
                  const seed = player.id.split('').reduce((acc, char, idx) => acc + char.charCodeAt(0) * (idx + 1), player.rating * 13);
                  const tacData = calculatePlayerTacticalAttributes(
                    player.rating, 
                    player.position, 
                    seed
                  );
                  return (
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-1 border-t border-stone-800/60">
                      {tacData.attributes.map(attr => {
                        const attrColor = attr.value >= 80 ? 'text-amber-400 bg-amber-950/40 border-amber-800/50' 
                                        : attr.value >= 70 ? 'text-emerald-400 bg-emerald-950/40 border-emerald-800/50'
                                        : attr.value >= 60 ? 'text-teal-400 bg-teal-950/40 border-teal-800/50'
                                        : 'text-stone-300 bg-stone-900/60 border-stone-800';
                        return (
                          <div key={attr.key} className={`flex flex-col items-center justify-center p-2 rounded-xl border ${attrColor}`}>
                            <span className="text-[9px] font-bold uppercase tracking-wider opacity-80">{attr.key}</span>
                            <span className="text-sm font-black font-mono mt-0.5">{attr.value}</span>
                            <span className="text-[8px] text-stone-400 truncate max-w-full">{attr.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}

                {/* OVR Chart */}
                <div className="h-28 w-full -ml-4 pt-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={(() => {
                      const data = [];
                      const startAge = Math.max(16, player.age - 5);
                      let currentRating = player.rating;
                      for (let age = player.age; age >= startAge; age--) {
                        data.unshift({
                          name: `${age}a`,
                          OVR: Math.max(40, currentRating),
                        });
                        if (age <= 23) currentRating -= Math.floor(Math.random() * 3) + 1; 
                        else if (age <= 29) currentRating -= Math.floor(Math.random() * 2); 
                        else currentRating += Math.floor(Math.random() * 2); 
                      }
                      return data;
                    })()}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#292524" vertical={false} />
                      <XAxis dataKey="name" stroke="#78716c" fontSize={10} tickLine={false} axisLine={false} />
                      <YAxis domain={['auto', 'auto']} stroke="#78716c" fontSize={10} tickLine={false} axisLine={false} width={30} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#1c1917', border: '1px solid #44403c', borderRadius: '0.5rem', fontSize: '12px' }}
                        itemStyle={{ color: '#34d399', fontWeight: 'bold' }}
                      />
                      <Line type="monotone" dataKey="OVR" stroke="#34d399" strokeWidth={3} dot={{ fill: '#059669', r: 4 }} activeDot={{ r: 6 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Financial & Contract Details */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#171722] p-3 border border-stone-800">
                  <div className="text-[10px] uppercase font-bold text-stone-400 flex items-center gap-1">
                    <DollarSign className="h-3 w-3 text-emerald-400" /> Valor de Mercado
                  </div>
                  <div className="text-base font-black text-emerald-400 mt-1 font-mono">
                    {player.valueFormatted || formatMoneyAmount(player.valueUSD || 100000, leagueId)}
                  </div>
                </div>

                <div className="rounded-xl bg-[#171722] p-3 border border-stone-800">
                  <div className="text-[10px] uppercase font-bold text-stone-400 flex items-center gap-1">
                    <Award className="h-3 w-3 text-amber-400" /> Salario Mensual
                  </div>
                  <div className="text-base font-black text-stone-200 mt-1 font-mono">
                    {player.wageFormatted || formatMoneyAmount(player.monthlyWageUSD || 2500, leagueId)}
                  </div>
                </div>

                {/* Cláusula de Rescisión */}
                <div className="rounded-xl bg-[#171722] p-3 border border-stone-800 col-span-2">
                  <div className="text-[10px] uppercase font-bold text-stone-400 flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <ShieldCheck className="h-3.5 w-3.5 text-indigo-400" /> Cláusula de Rescisión
                    </span>
                    <span className="text-[10px] text-indigo-400 font-semibold bg-indigo-950/60 px-2 py-0.5 rounded border border-indigo-800/40">
                      {player.releaseClauseFormatted ? 'Definida' : 'Estándar TM'}
                    </span>
                  </div>
                  <div className="text-sm font-black text-indigo-300 mt-1 font-mono">
                    {player.releaseClauseFormatted 
                      ? player.releaseClauseFormatted 
                      : player.releaseClauseUSD 
                        ? formatMoneyAmount(player.releaseClauseUSD, leagueId)
                        : formatMoneyAmount(Math.round((calculateTransfermarktPlayer(player.rating, leagueId, player.age, player.position, player.hypeFactor).marketValueUSD || 200000) * 3), leagueId)}
                  </div>
                </div>

                {/* Contract Status & Renewal Button */}
                <div className="rounded-xl bg-[#171722] p-3 border border-stone-800 col-span-2 flex items-center justify-between">
                  <div>
                    <div className="text-[10px] uppercase font-bold text-stone-400 flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-amber-400" /> Vigencia de Contrato
                    </div>
                    <div className={`text-sm font-black mt-0.5 ${
                      (player.contractYears || 1) <= 1 ? 'text-amber-400' : 'text-emerald-400'
                    }`}>
                      {player.contractYears || 1} {(player.contractYears || 1) === 1 ? 'Año restante (¡Por vencer!)' : 'Años restantes'}
                    </div>
                  </div>

                  {onRenewContract && (
                    <button
                      onClick={() => {
                        onClose();
                        onRenewContract(player);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-md transition cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Renovar Contrato
                    </button>
                  )}
                </div>

                {/* Monitoreo y Proyección de Mercado */}
                {(player.marketInterest || (player.hypeFactor && player.hypeFactor > 1.0)) && (
                  <div className="rounded-xl bg-gradient-to-br from-[#12121e] to-[#1a1329] p-3.5 border border-purple-900/60 col-span-2 space-y-2">
                    <div className="text-[10px] uppercase font-bold text-purple-400 flex items-center gap-1.5">
                      <TrendingUp className="h-3.5 w-3.5 text-purple-400" /> Monitoreo y Proyección de Mercado
                    </div>
                    <div className="flex flex-col gap-2 pt-1">
                      {player.marketInterest && (
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-stone-400">Interés de Compra:</span>
                          <span className="font-extrabold text-emerald-400 bg-emerald-950/60 px-2.5 py-1 rounded border border-emerald-800 text-[11px]">
                            🔍 {player.marketInterest}
                          </span>
                        </div>
                      )}
                      {player.hypeFactor && player.hypeFactor > 1.0 && (
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-stone-400">Factor de Valorización (Spotlight Hype):</span>
                          <span className="font-extrabold text-amber-400 bg-amber-950/60 px-2.5 py-1 rounded border border-amber-800/80 text-[11px] flex items-center gap-1">
                            🔥 x{player.hypeFactor.toFixed(2)} Premium
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Potencial & Scouting Report */}
                {player.potential && (
                  <div className="rounded-xl bg-gradient-to-br from-[#12121f] to-[#1b172a] p-4 border border-amber-900/50 col-span-2 space-y-3 shadow-md">
                    <div className="flex items-center justify-between">
                      <div className="text-[10px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-amber-400" /> Potencial & Scouting Report
                      </div>
                      <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border border-amber-500/40 bg-amber-950/60 text-amber-300">
                        ⭐ Techo: {player.potential || player.rating} OVR
                      </span>
                    </div>

                    <div className="space-y-2 pt-1">
                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-stone-400">Margen hacia el Techo Deportivo:</span>
                          <span className="font-mono font-bold text-amber-300">
                            {player.rating} / {player.potential || player.rating} OVR
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-stone-900 overflow-hidden border border-stone-800">
                          <div
                            className="h-full bg-gradient-to-r from-emerald-500 via-amber-400 to-amber-500 rounded-full transition-all"
                            style={{
                              width: `${Math.min(100, Math.max(10, ((player.rating - 35) / Math.max(1, ((player.potential || player.rating) - 35))) * 100))}%`
                            }}
                          />
                        </div>
                      </div>

                      {player.scoutingReportSummary && (
                        <div className="p-3 bg-[#11111a] rounded-lg border border-amber-900/30 text-xs text-stone-200 italic">
                          "{player.scoutingReportSummary}"
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Agent Info */}
                {(() => {
                  const ag = player.agent || getPlayerAgent({
                    id: player.id,
                    name: player.name,
                    age: player.age,
                    position: player.position,
                    rating: player.rating,
                    valueFormatted: player.valueFormatted || '',
                    wageFormatted: player.wageFormatted || '',
                    nationality: player.nationality || '',
                    flag: player.flag || '',
                    contractYears: player.contractYears || 2
                  });
                  return (
                    <div className="rounded-xl bg-[#171726] p-3 border border-stone-800 col-span-2 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="text-[10px] font-black uppercase tracking-wider text-indigo-400 flex items-center gap-1.5">
                          <Briefcase className="h-3.5 w-3.5 text-indigo-400" /> Agente / Representante
                        </div>
                        <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${ag.badgeColor}`}>
                          {ag.personalityLabel}
                        </span>
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-600 to-purple-700 flex items-center justify-center text-white font-black text-[11px]">
                            {ag.avatarSeed}
                          </div>
                          <div>
                            <div className="text-xs font-bold text-white leading-tight">{ag.name}</div>
                            <div className="text-[10px] text-stone-400">{ag.agencyName}</div>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] text-stone-400 block">Comisión</span>
                          <span className="text-xs font-bold text-indigo-300">{ag.commissionPct}%</span>
                        </div>
                      </div>

                      <p className="text-[11px] italic text-stone-300 bg-[#11111c] p-2 rounded-lg border border-stone-800/80 flex items-start gap-1.5">
                        <Quote className="w-3.5 h-3.5 text-indigo-400 shrink-0 mt-0.5" />
                        <span>"{ag.quote}"</span>
                      </p>
                    </div>
                  );
                })()}

              </div>
            </div>
          )}

          {/* TAB 2: HISTORIAL DE CARRERA */}
          {activeTab === 'history' && (
            <div className="space-y-4">
              
              {/* Totales Acumulados de Carrera */}
              <div className="rounded-xl bg-[#181828] p-4 border border-stone-800 space-y-2 shadow-md">
                <div className="text-[10px] font-black uppercase tracking-wider text-stone-400 flex items-center gap-1.5">
                  <BarChart2 className="h-3.5 w-3.5 text-emerald-400" /> Resumen Acumulado de Carrera
                </div>

                <div className="grid grid-cols-4 gap-2 pt-2">
                  <div className="rounded-lg bg-[#11111a] p-2.5 border border-stone-800/80 text-center">
                    <span className="text-[10px] font-bold text-stone-400 uppercase block">PJ</span>
                    <span className="text-base font-black text-white font-mono mt-0.5">{totals.matchesPlayed}</span>
                  </div>

                  <div className="rounded-lg bg-[#11111a] p-2.5 border border-stone-800/80 text-center">
                    <span className="text-[10px] font-bold text-stone-400 uppercase block">Goles</span>
                    <span className="text-base font-black text-emerald-400 font-mono mt-0.5">{totals.goals}</span>
                  </div>

                  <div className="rounded-lg bg-[#11111a] p-2.5 border border-stone-800/80 text-center">
                    <span className="text-[10px] font-bold text-stone-400 uppercase block">Asist.</span>
                    <span className="text-base font-black text-teal-400 font-mono mt-0.5">{totals.assists}</span>
                  </div>

                  <div className="rounded-lg bg-[#11111a] p-2.5 border border-stone-800/80 text-center">
                    <span className="text-[10px] font-bold text-stone-400 uppercase block">Prom. Cal</span>
                    <span className="text-base font-black text-amber-400 font-mono mt-0.5">
                      {totals.averageRating !== null ? totals.averageRating.toFixed(2) : '---'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Tabla Histórica por Temporada */}
              {combinedRecords.length > 0 ? (
                <div className="rounded-xl bg-[#12121c] border border-stone-800 overflow-hidden shadow-md">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-stone-800 bg-[#0c0c14] text-[10px] font-black uppercase text-stone-400">
                        <tr>
                          <th className="py-2.5 px-3">Temporada</th>
                          <th className="py-2.5 px-3">Club</th>
                          <th className="py-2.5 px-2 text-center">V</th>
                          <th className="py-2.5 px-3">Valor</th>
                          <th className="py-2.5 px-2 text-center">PJ</th>
                          <th className="py-2.5 px-2 text-center">G</th>
                          <th className="py-2.5 px-2 text-center">A</th>
                          <th className="py-2.5 px-2 text-center">Cal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-800/60">
                        {combinedRecords.map((record) => {
                          const ratingAvg = record.matchesPlayed > 0 
                            ? (record.ratingAvgSum / record.matchesPlayed).toFixed(2)
                            : '---';

                          const formattedValue = record.marketValueUSD 
                            ? formatMoneyAmount(record.marketValueUSD, record.leagueId || leagueId)
                            : '---';

                          return (
                            <tr key={record.id} className="hover:bg-[#181826] transition">
                              <td className="py-2.5 px-3 font-bold text-stone-200 whitespace-nowrap">
                                {record.seasonYear} — <span className="text-emerald-400 font-black">{record.tournamentType}</span>
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <div className="flex items-center gap-1.5 font-semibold text-white">
                                  <span>{record.clubFlag}</span>
                                  <span className="truncate max-w-[120px]">{record.clubName}</span>
                                </div>
                              </td>
                              <td className="py-2.5 px-2 text-center font-black text-amber-400">
                                {record.ovr}
                              </td>
                              <td className="py-2.5 px-3 font-mono font-bold text-emerald-400 whitespace-nowrap">
                                {formattedValue}
                              </td>
                              <td className="py-2.5 px-2 text-center font-mono text-stone-200">
                                {record.matchesPlayed}
                              </td>
                              <td className="py-2.5 px-2 text-center font-mono font-bold text-emerald-300">
                                {record.goals}
                              </td>
                              <td className="py-2.5 px-2 text-center font-mono text-stone-300">
                                {record.assists}
                              </td>
                              <td className="py-2.5 px-2 text-center font-mono font-bold text-amber-300">
                                {ratingAvg}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot className="border-t-2 border-stone-700 bg-[#0e0e18] font-bold text-stone-200">
                        <tr>
                          <td colSpan={4} className="py-2.5 px-3 uppercase tracking-wider text-[11px] font-black text-white">
                            Total
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono font-black text-white">
                            {totals.matchesPlayed}
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono font-black text-emerald-400">
                            {totals.goals}
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono font-black text-teal-400">
                            {totals.assists}
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono font-black text-amber-400">
                            {totals.averageRating !== null ? totals.averageRating.toFixed(2) : '---'}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              ) : (
                /* Estado vacío cuando no existe historial acumulado */
                <div className="rounded-xl bg-[#12121c] p-8 border border-stone-800 text-center space-y-2">
                  <History className="h-8 w-8 text-stone-600 mx-auto mb-2" />
                  <h4 className="text-sm font-black text-stone-300">Sin temporadas anteriores registradas</h4>
                  <p className="text-xs text-stone-500 max-w-sm mx-auto">
                    Este futbolista no cuenta con temporadas pasadas archivadas en su historial de carrera. Los datos se registrarán automáticamente al finalizar la temporada actual.
                  </p>
                </div>
              )}

            </div>
          )}

        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-stone-800 p-3 bg-[#11111a]">
          {onLoanPlayer && !player.isLoanedOut && (
            <button
              onClick={() => {
                onClose();
                onLoanPlayer(player);
              }}
              className="rounded-xl bg-indigo-950/70 hover:bg-indigo-900/70 border border-indigo-800/60 px-3.5 py-2 text-xs font-bold text-indigo-300 transition cursor-pointer"
            >
              Ceder Jugador
            </button>
          )}

          {onSellPlayer && !player.isLoanedOut && (
            <button
              onClick={() => {
                onClose();
                onSellPlayer(player);
              }}
              className="rounded-xl bg-rose-950/70 hover:bg-rose-900/70 border border-rose-800/60 px-3.5 py-2 text-xs font-bold text-rose-300 transition cursor-pointer"
            >
              Vender (Traspaso)
            </button>
          )}

          <button
            onClick={onClose}
            className="rounded-xl border border-stone-700 px-4 py-2 text-xs font-bold text-stone-300 hover:bg-stone-800 transition cursor-pointer"
          >
            Cerrar
          </button>

          {onOfferTransfer && (
            <button
              onClick={() => {
                onClose();
                onOfferTransfer(player);
              }}
              className="rounded-xl bg-red-600 px-4 py-2 text-xs font-black uppercase text-white hover:bg-red-500 shadow-md transition cursor-pointer"
            >
              Realizar Oferta de Fichaje
            </button>
          )}
        </div>

      </div>
    </div>
  );
};
