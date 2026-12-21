import React, { useState } from 'react';
import { Player, ClubProfile } from '../../types';
import { calculatePlayerFinance } from '../../utils/players';
import { formatMoneyAmount } from '../../utils/clubService';
import { useNavigation } from '../../context/NavigationContext';
import { getPlayerAgent, evaluateAgentRenewalOffer } from '../../utils/agents';
import { 
  FileText, 
  X, 
  CheckCircle, 
  AlertCircle, 
  DollarSign, 
  Calendar, 
  Award, 
  ShieldCheck,
  Briefcase,
  UserCheck,
  Quote,
  Zap
} from 'lucide-react';

interface ContractRenewalModalProps {
  player: Player;
  club: ClubProfile;
  onClose: () => void;
  onRenewSuccess: (updatedPlayer: Player, signingBonusUSD: number) => void;
}

export const ContractRenewalModal: React.FC<ContractRenewalModalProps> = ({
  player,
  club,
  onClose,
  onRenewSuccess
}) => {
  const { treasuryBalanceUSD } = useNavigation();

  // Retrieve player's agent
  const agent = player.agent || getPlayerAgent(player);

  const fairFinance = calculatePlayerFinance(player.rating, club.leagueId, player.age, player.position);
  const currentWageUSD = fairFinance.wageUSD;
  const defaultReleaseClauseUSD = player.releaseClauseUSD || Math.max(10000, Math.round(fairFinance.valueUSD * 3));

  // Initial expectations from agent perspective
  const initialEval = evaluateAgentRenewalOffer(
    player,
    agent,
    currentWageUSD,
    Math.min(5, (player.contractYears || 1) + 2),
    0,
    currentWageUSD,
    club.leagueId,
    defaultReleaseClauseUSD
  );

  const expectedWageUSD = initialEval.requiredMinimumWageUSD;

  // Form State
  const [yearsToOffer, setYearsToOffer] = useState<number>(Math.min(5, (player.contractYears || 1) + 2));
  const [offeredWageUSD, setOfferedWageUSD] = useState<number>(expectedWageUSD);
  const [signingBonusUSD, setSigningBonusUSD] = useState<number>(0);
  const [payAgentCommission, setPayAgentCommission] = useState<boolean>(true);
  const [includeReleaseClause, setIncludeReleaseClause] = useState<boolean>(true);
  const [releaseClauseUSD, setReleaseClauseUSD] = useState<number>(defaultReleaseClauseUSD);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [agentQuoteText, setAgentQuoteText] = useState<string>(agent.quote);
  const [isError, setIsError] = useState<boolean>(false);
  const [isSigned, setIsSigned] = useState<boolean>(false);

  const calculatedCommissionUSD = Math.round((offeredWageUSD * 12) * (agent.commissionPct / 100));

  const handleAdjustWagePercent = (percent: number) => {
    setOfferedWageUSD(prev => Math.max(500, Math.round(prev * (1 + percent / 100))));
  };

  const handleOfferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setIsError(false);

    const totalUpfrontCostUSD = signingBonusUSD + (payAgentCommission ? calculatedCommissionUSD : 0);

    // Check treasury for upfront cost
    if (totalUpfrontCostUSD > treasuryBalanceUSD) {
      setIsError(true);
      setFeedback(`No hay suficiente dinero en la tesorería del club para pagar ${formatMoneyAmount(totalUpfrontCostUSD, club.leagueId)} en primas y comisiones.`);
      return;
    }

    // Evaluate proposal via Agent logic
    const evalResult = evaluateAgentRenewalOffer(
      player,
      agent,
      offeredWageUSD,
      yearsToOffer,
      signingBonusUSD,
      currentWageUSD,
      club.leagueId,
      includeReleaseClause ? releaseClauseUSD : undefined
    );

    setAgentQuoteText(evalResult.agentQuote);

    if (evalResult.isAccepted) {
      // SUCCESSFUL RENEWAL
      const newWageFormatted = `${formatMoneyAmount(offeredWageUSD, club.leagueId)} / mes`;
      const updatedPlayer: Player = {
        ...player,
        agent,
        contractYears: yearsToOffer,
        wageFormatted: newWageFormatted,
        releaseClauseUSD: includeReleaseClause ? releaseClauseUSD : undefined,
        releaseClauseFormatted: includeReleaseClause ? formatMoneyAmount(releaseClauseUSD, club.leagueId) : 'Sin cláusula'
      };

      setIsSigned(true);
      setFeedback(`¡Acuerdo alcanzado! ${evalResult.reasonText}`);
      
      setTimeout(() => {
        onRenewSuccess(updatedPlayer, totalUpfrontCostUSD);
      }, 1800);
    } else {
      // REJECTED
      setIsError(true);
      setFeedback(`${evalResult.reasonText}`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center px-3 sm:px-4 modal-backdrop-safe overflow-y-auto">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl max-w-lg w-full modal-panel-safe shadow-2xl animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-900/40 via-slate-900 to-cyan-900/40 border-b border-slate-800 p-4 flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                Negociación de Renovación
              </h3>
              <p className="text-xs text-slate-400">
                Acuerda términos con el representante del futbolista
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleOfferSubmit} className="flex flex-col flex-1 min-h-0">
        <div className="modal-body-scroll">
        {/* Player & Agent Banner */}
        <div className="p-4 bg-slate-800/40 border-b border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <span className="text-2xl">{player.flag}</span>
              <div>
                <h4 className="font-bold text-white text-base leading-tight">{player.name}</h4>
                <div className="flex items-center gap-2 text-xs text-slate-400 mt-1">
                  <span className="px-1.5 py-0.5 rounded bg-slate-800 font-semibold text-emerald-400 border border-slate-700">
                    {player.position}
                  </span>
                  <span>{player.age} años</span>
                  <span>•</span>
                  <span>OVR {player.rating}</span>
                </div>
              </div>
            </div>

            <div className="text-right">
              <div className="text-xs text-slate-400">Contrato Actual</div>
              <div className={`text-sm font-bold ${player.contractYears <= 1 ? 'text-amber-400' : 'text-emerald-400'}`}>
                {player.contractYears} {player.contractYears === 1 ? 'año restante' : 'años restantes'}
              </div>
            </div>
          </div>

          {/* Agent Card */}
          <div className="p-3 bg-slate-950/80 border border-slate-700/60 rounded-xl space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-600 to-purple-700 flex items-center justify-center text-white font-bold text-xs shadow">
                  {agent.avatarSeed}
                </div>
                <div>
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Briefcase className="w-3.5 h-3.5 text-indigo-400" />
                    {agent.name}
                  </div>
                  <div className="text-[11px] text-slate-400">{agent.agencyName}</div>
                </div>
              </div>

              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${agent.badgeColor}`}>
                {agent.personalityLabel}
              </span>
            </div>

            {/* Agent Quote */}
            <div className="p-2.5 bg-slate-900/90 rounded-lg border border-slate-800 text-xs italic text-slate-300 flex items-start gap-2">
              <Quote className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
              <span>"{agentQuoteText}"</span>
            </div>
          </div>
        </div>

        {/* Form Body */}
        <div className="p-4 space-y-4">
          
          {/* Status Message */}
          {feedback && (
            <div className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
              isSigned 
                ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300' 
                : isError 
                  ? 'bg-rose-950/60 border-rose-500/50 text-rose-300' 
                  : 'bg-slate-800 border-slate-700 text-slate-300'
            }`}>
              {isSigned ? <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" /> : <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />}
              <div>{feedback}</div>
            </div>
          )}

          {/* Comparative Cards */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 bg-slate-800/50 border border-slate-700/60 rounded-xl">
              <div className="text-slate-400 font-medium mb-0.5">Sueldo Actual</div>
              <div className="text-white font-bold text-sm">{player.wageFormatted}</div>
              <div className="text-[11px] text-slate-400 mt-0.5">Valor: {player.valueFormatted}</div>
            </div>

            <div className="p-2.5 bg-slate-800/50 border border-slate-700/60 rounded-xl">
              <div className="text-slate-400 font-medium mb-0.5">Exigencia del Agente</div>
              <div className="text-amber-400 font-bold text-sm">
                ~{formatMoneyAmount(expectedWageUSD, club.leagueId)} / mes
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">Basado en perfil {agent.personalityLabel}</div>
            </div>
          </div>

          {/* Select Duration */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-emerald-400" />
                Duración del Contrato
              </span>
              <span className="text-emerald-400 font-bold">{yearsToOffer} {yearsToOffer === 1 ? 'año' : 'años'}</span>
            </label>
            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map(yr => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setYearsToOffer(yr)}
                  className={`py-1.5 rounded-xl text-xs font-bold border transition ${
                    yearsToOffer === yr
                      ? 'bg-emerald-600 border-emerald-400 text-white shadow-lg shadow-emerald-900/30'
                      : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {yr} {yr === 1 ? 'Año' : 'Años'}
                </button>
              ))}
            </div>
          </div>

          {/* Select Wage */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <DollarSign className="w-4 h-4 text-emerald-400" />
                Oferta de Salario Mensual
              </span>
              <span className="text-xs text-slate-400 font-mono">
                {formatMoneyAmount(offeredWageUSD, club.leagueId)} / mes
              </span>
            </label>

            <div className="flex gap-2 mb-1.5">
              <input
                type="number"
                min="100"
                step="any"
                value={offeredWageUSD}
                onChange={(e) => setOfferedWageUSD(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
              />
            </div>

            {/* Quick adjust chips */}
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setOfferedWageUSD(expectedWageUSD)}
                className="px-2 py-0.5 rounded-lg bg-slate-800 text-[10px] font-medium text-slate-300 hover:bg-slate-700 border border-slate-700"
              >
                Exigencia ({formatMoneyAmount(expectedWageUSD, club.leagueId)})
              </button>
              <button
                type="button"
                onClick={() => handleAdjustWagePercent(10)}
                className="px-2 py-0.5 rounded-lg bg-emerald-950/60 text-[10px] font-medium text-emerald-400 hover:bg-emerald-900/50 border border-emerald-800/50"
              >
                +10%
              </button>
              <button
                type="button"
                onClick={() => handleAdjustWagePercent(20)}
                className="px-2 py-0.5 rounded-lg bg-emerald-950/60 text-[10px] font-medium text-emerald-400 hover:bg-emerald-900/50 border border-emerald-800/50"
              >
                +20%
              </button>
              <button
                type="button"
                onClick={() => handleAdjustWagePercent(-10)}
                className="px-2 py-0.5 rounded-lg bg-rose-950/60 text-[10px] font-medium text-rose-300 hover:bg-rose-900/50 border border-rose-800/50"
              >
                -10%
              </button>
            </div>
          </div>

          {/* Signing Bonus & Agent Fee */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1 flex items-center gap-1">
                <Award className="w-3.5 h-3.5 text-amber-400" />
                Prima de Firma (Bono)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={signingBonusUSD}
                onChange={(e) => setSigningBonusUSD(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-500 font-mono"
                placeholder="0 USD"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1 flex items-center justify-between">
                <span className="flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5 text-indigo-400" />
                  Comisión ({agent.commissionPct}%)
                </span>
                <span className="text-[10px] text-indigo-300 font-mono">
                  {formatMoneyAmount(calculatedCommissionUSD, club.leagueId)}
                </span>
              </label>
              <div className="flex items-center h-[34px] px-3 bg-slate-950 border border-slate-700/80 rounded-xl">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-300 w-full">
                  <input
                    type="checkbox"
                    checked={payAgentCommission}
                    onChange={(e) => setPayAgentCommission(e.target.checked)}
                    className="accent-indigo-500 rounded"
                  />
                  <span>Incluir Comisión Agente</span>
                </label>
              </div>
            </div>
          </div>

          {/* Release Clause (Cláusula de Rescisión) */}
          <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-xl space-y-2">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-200">
                <input
                  type="checkbox"
                  checked={includeReleaseClause}
                  onChange={(e) => setIncludeReleaseClause(e.target.checked)}
                  className="accent-emerald-500 rounded"
                />
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Cláusula de Rescisión (Opcional)</span>
              </label>
              <span className="text-[10px] text-slate-400">
                {includeReleaseClause 
                  ? formatMoneyAmount(releaseClauseUSD, club.leagueId) 
                  : 'Sin cláusula'}
              </span>
            </div>

            {includeReleaseClause && (
              <div className="space-y-2 pt-1">
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={releaseClauseUSD}
                  onChange={(e) => setReleaseClauseUSD(Math.max(0, Number(e.target.value)))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-emerald-300 font-mono focus:outline-none focus:border-emerald-500"
                  placeholder="Monto de la cláusula en USD"
                />

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setReleaseClauseUSD(Math.round(fairFinance.valueUSD * 1.5))}
                    className="px-2 py-0.5 rounded bg-slate-800 text-[10px] text-slate-300 hover:bg-slate-700 border border-slate-700"
                  >
                    Baja (1.5x)
                  </button>
                  <button
                    type="button"
                    onClick={() => setReleaseClauseUSD(Math.round(fairFinance.valueUSD * 3))}
                    className="px-2 py-0.5 rounded bg-slate-800 text-[10px] text-emerald-400 hover:bg-slate-700 border border-slate-700"
                  >
                    Estándar (3x)
                  </button>
                  <button
                    type="button"
                    onClick={() => setReleaseClauseUSD(Math.round(fairFinance.valueUSD * 5))}
                    className="px-2 py-0.5 rounded bg-slate-800 text-[10px] text-amber-400 hover:bg-slate-700 border border-slate-700"
                  >
                    Alta (5x)
                  </button>
                  <button
                    type="button"
                    onClick={() => setReleaseClauseUSD(Math.round(fairFinance.valueUSD * 10))}
                    className="px-2 py-0.5 rounded bg-slate-800 text-[10px] text-rose-300 hover:bg-slate-700 border border-slate-700"
                  >
                    Prohibitiva (10x)
                  </button>
                </div>
              </div>
            )}
          </div>

        </div>
        </div>

          {/* Submit Action */}
          <div className="modal-footer-safe p-4 pt-3 border-t border-slate-800 flex gap-2 bg-slate-900">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 text-xs font-bold transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSigned}
              className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold shadow-lg shadow-emerald-950/50 transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <ShieldCheck className="w-4 h-4" />
              Firmar Con Agente
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};

