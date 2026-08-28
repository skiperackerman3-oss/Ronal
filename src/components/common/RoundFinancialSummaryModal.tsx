import React from 'react';
import { RoundFinancialSummary } from '../../services/financialEngine';
import { DollarSign, ArrowUpRight, ArrowDownRight, TrendingUp, Users, Shield, Building2, CheckCircle2, Sparkles, X } from 'lucide-react';
import { ClubProfile } from '../../types';

interface RoundFinancialSummaryModalProps {
  summary: RoundFinancialSummary;
  club: ClubProfile;
  progressionReport?: {
    upgrades: { name: string; oldOvr: number; newOvr: number; pos: string }[];
    downgrades: { name: string; oldOvr: number; newOvr: number; pos: string }[];
  } | null;
  onClose: () => void;
}

export const RoundFinancialSummaryModal: React.FC<RoundFinancialSummaryModalProps> = ({
  summary,
  club,
  progressionReport,
  onClose
}) => {
  const isNetPositive = summary.netBalanceUSD >= 0;

  return (
    <div
      id="modal-financial-summary"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in select-none"
    >
      <div className="w-full max-w-lg rounded-2xl border border-stone-800 bg-[#12121c] p-5 shadow-2xl space-y-4 relative overflow-hidden">
        {/* Glow accent */}
        <div className={`absolute -right-10 -top-10 w-32 h-32 rounded-full blur-2xl pointer-events-none ${isNetPositive ? 'bg-emerald-500/10' : 'bg-red-500/10'}`} />

        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-stone-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-yellow-600 text-stone-950 font-black shadow-md">
              <DollarSign className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-black uppercase text-white tracking-wider flex items-center gap-1.5">
                Balance Financiero • Jornada {summary.round}
              </h3>
              <p className="text-[11px] text-stone-400">
                {summary.date} • {club.name} ({summary.isHomeMatch ? 'Local vs ' + summary.opponentName : 'Visitante vs ' + summary.opponentName})
              </p>
            </div>
          </div>

          <button
            id="btn-close-financial-modal"
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-white transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Match Result Banner (New) */}
        {summary.matchResult && (
          <div className="rounded-xl border border-amber-500/20 bg-amber-950/20 p-3 flex items-center justify-between animate-in slide-in-from-top-1 duration-300">
            <div className="flex items-center gap-3">
              <Shield className="h-4 w-4 text-amber-500" />
              <div className="flex flex-col">
                <span className="text-[10px] font-black text-amber-500/80 uppercase tracking-widest">Resultado del Partido</span>
                <span className="text-[11px] text-stone-300 font-bold">vs {summary.opponentName}</span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex flex-col items-end">
                <span className="text-[10px] font-bold text-stone-500 uppercase tracking-tighter">Marcador Final</span>
                <div className="text-xl font-black font-mono text-amber-400 tracking-tighter">
                  {summary.isHomeMatch 
                    ? `${summary.matchResult.homeScore} - ${summary.matchResult.awayScore}`
                    : `${summary.matchResult.awayScore} - ${summary.matchResult.homeScore}`
                  }
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Stadium Attendance Bar (if Home Game) */}
        {summary.isHomeMatch && (
          <div className="rounded-xl border border-stone-800/80 bg-[#161622] p-3 text-xs space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-stone-300 flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-amber-400" />
                Taquilla e Ingreso de Afición ({club.stadium})
              </span>
              <span className="font-black text-amber-400">{summary.attendancePct}% Aforo</span>
            </div>
            <div className="h-2 w-full bg-stone-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 rounded-full transition-all duration-500"
                style={{ width: `${summary.attendancePct}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-stone-400">
              <span>{summary.attendance.toLocaleString()} Asistentes</span>
              <span>Entrada Promedio: ${summary.ticketPriceUSD} USD</span>
            </div>
          </div>
        )}

        {/* Breakdown Incomes & Expenses Grid */}
        <div className="grid grid-cols-2 gap-3 text-xs">
          {/* Income Column */}
          <div className="rounded-xl border border-emerald-900/40 bg-emerald-950/20 p-3 space-y-2">
            <div className="flex items-center justify-between text-emerald-400 font-black uppercase text-[10px] border-b border-emerald-900/40 pb-1">
              <span className="flex items-center gap-1">
                <ArrowUpRight className="h-3.5 w-3.5" /> Ingresos
              </span>
              <span>+${summary.totalIncomeUSD.toLocaleString()}</span>
            </div>

            <div className="space-y-1.5 text-[11px]">
              {summary.gateReceiptsUSD > 0 && (
                <div className="flex justify-between text-stone-300">
                  <span>🎟️ Taquilla Estadio:</span>
                  <span className="font-bold text-emerald-400">+${summary.gateReceiptsUSD.toLocaleString()}</span>
                </div>
              )}
              {summary.concessionsUSD > 0 && (
                <div className="flex justify-between text-stone-300">
                  <span>🍿 Alimentos/Tienda:</span>
                  <span className="font-bold text-emerald-400">+${summary.concessionsUSD.toLocaleString()}</span>
                </div>
              )}
              {summary.tvSponsorPayoutUSD > 0 && (
                <div className="flex justify-between text-stone-300">
                  <span>📺 TV y Sponsors:</span>
                  <span className="font-bold text-emerald-400">+${summary.tvSponsorPayoutUSD.toLocaleString()}</span>
                </div>
              )}
              {summary.matchBonusUSD > 0 && (
                <div className="flex justify-between text-stone-300">
                  <span>🏆 Bono Partido:</span>
                  <span className="font-bold text-emerald-400">+${summary.matchBonusUSD.toLocaleString()}</span>
                </div>
              )}
            </div>
          </div>

          {/* Expense Column */}
          <div className="rounded-xl border border-red-900/40 bg-red-950/20 p-3 space-y-2">
            <div className="flex items-center justify-between text-red-400 font-black uppercase text-[10px] border-b border-red-900/40 pb-1">
              <span className="flex items-center gap-1">
                <ArrowDownRight className="h-3.5 w-3.5" /> Gastos
              </span>
              <span>-${summary.totalExpensesUSD.toLocaleString()}</span>
            </div>

            <div className="space-y-1.5 text-[11px]">
              {summary.squadWagesUSD > 0 && (
                <div className="flex justify-between text-stone-300">
                  <span>👥 Sueldos Plantilla:</span>
                  <span className="font-bold text-red-400">-${summary.squadWagesUSD.toLocaleString()}</span>
                </div>
              )}
              {summary.staffWagesUSD > 0 && (
                <div className="flex justify-between text-stone-300">
                  <span>📋 Sueldos Staff:</span>
                  <span className="font-bold text-red-400">-${summary.staffWagesUSD.toLocaleString()}</span>
                </div>
              )}
              {summary.isHomeMatch ? (
                <div className="flex justify-between text-stone-300">
                  <span>🏟️ Operación Estadio:</span>
                  <span className="font-bold text-red-400">-${summary.stadiumOperationsUSD.toLocaleString()}</span>
                </div>
              ) : (
                <div className="flex justify-between text-stone-300">
                  <span>✈️ Viaje y Logística:</span>
                  <span className="font-bold text-red-400">-${summary.travelLogisticsUSD.toLocaleString()}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Net Result Card */}
        <div className={`rounded-xl border p-3 flex items-center justify-between text-xs ${
          isNetPositive
            ? 'border-emerald-600/60 bg-emerald-950/50 text-emerald-300'
            : 'border-red-600/60 bg-red-950/50 text-red-300'
        }`}>
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            <div>
              <span className="font-bold uppercase text-[10px] block">Resultado Neto de la Jornada</span>
              <span className="text-base font-black font-mono">
                {summary.netBalanceFormatted} USD
              </span>
            </div>
          </div>

          <div className="text-right">
            <span className="text-[10px] text-stone-400 block uppercase font-bold">Nuevo Saldo en Caja</span>
            <span className="text-sm font-black text-white font-mono">{summary.newTreasuryFormatted}</span>
          </div>
        </div>

        {/* Rendimiento y Desarrollo de Plantilla */}
        {progressionReport && (
          <div className="rounded-xl border border-stone-800 bg-[#161622] p-3 text-xs space-y-2">
            <span className="font-bold text-stone-300 flex items-center gap-1.5 uppercase text-[10px] tracking-wider">
              <Sparkles className="h-3.5 w-3.5 text-emerald-400 animate-pulse" />
              Evolución Deportiva (Transfermarkt)
            </span>
            {progressionReport.upgrades.length > 0 || progressionReport.downgrades.length > 0 ? (
              <div className="max-h-24 overflow-y-auto space-y-1.5 pr-1">
                {progressionReport.upgrades.map((up: any, idx: number) => (
                  <div key={`up-${idx}`} className="flex items-center justify-between text-[11px] bg-emerald-950/20 px-2.5 py-1 rounded-lg border border-emerald-900/30">
                    <div className="flex items-center gap-1.5">
                      <span className="text-emerald-400 font-bold text-[9px] bg-emerald-950 px-1 py-0.5 rounded border border-emerald-800/40 font-mono">📈 UP!</span>
                      <span className="text-stone-200 font-bold">{up.name}</span>
                      <span className="text-stone-500 font-mono text-[9px]">({up.pos})</span>
                    </div>
                    <span className="text-emerald-400 font-black font-mono">
                      {up.oldOvr} ➜ {up.newOvr} OVR
                    </span>
                  </div>
                ))}
                {progressionReport.downgrades.map((down: any, idx: number) => (
                  <div key={`down-${idx}`} className="flex items-center justify-between text-[11px] bg-rose-950/20 px-2.5 py-1 rounded-lg border border-rose-900/30">
                    <div className="flex items-center gap-1.5">
                      <span className="text-rose-400 font-bold text-[9px] bg-rose-950 px-1 py-0.5 rounded border border-rose-800/40 font-mono">📉 DOWN</span>
                      <span className="text-stone-200 font-bold">{down.name}</span>
                      <span className="text-stone-500 font-mono text-[9px]">({down.pos})</span>
                    </div>
                    <span className="text-rose-400 font-black font-mono">
                      {down.oldOvr} ➜ {down.newOvr} OVR
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-stone-400 leading-relaxed italic px-1">
                ⚡ La plantilla sigue entrenando arduamente. Barra de progreso de todos los futbolistas actualizada para el siguiente nivel.
              </p>
            )}
          </div>
        )}

        {/* Button */}
        <button
          id="btn-confirm-financial-summary"
          onClick={onClose}
          className="w-full rounded-xl bg-red-600 py-2.5 text-xs font-black uppercase text-white hover:bg-red-500 shadow-md shadow-red-950 transition active:scale-98"
        >
          Continuar Gestión
        </button>
      </div>
    </div>
  );
};
