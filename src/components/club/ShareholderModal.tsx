import React, { useState } from 'react';
import { ClubProfile } from '../../types';
import { calculateClubFinancials, parseFormattedCurrency } from '../../utils/finance';
import { formatMoneyAmount } from '../../utils/clubService';
import { getItemForCurrentSave, setItemForCurrentSave } from '../../utils/saveManager';
import { DollarSign, PieChart, TrendingUp, ShieldCheck, CheckCircle2, ArrowRight } from 'lucide-react';

interface ShareholderModalProps {
  club: ClubProfile;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export const ShareholderModal: React.FC<ShareholderModalProps> = ({ club, onClose, onSuccess }) => {
  const fin = calculateClubFinancials(club);
  const leagueId = club.leagueId;
  const storageKey = `shares_${club.id}`;
  
  const [userSharesPct, setUserSharesPct] = useState<number>(() => {
    const saved = getItemForCurrentSave(storageKey);
    return saved ? parseInt(saved, 10) : 0;
  });

  const clubMarketValueUSD = Math.max(500000, fin.totalRevenueUSD * 4.5);
  const costPer1PctUSD = Math.round(clubMarketValueUSD * 0.01);
  const annualDividendPer1PctUSD = Math.round(fin.netOperatingIncomeUSD > 0 ? (fin.netOperatingIncomeUSD * 0.008) : (fin.totalRevenueUSD * 0.002));

  const handleBuyShares = (pct: number) => {
    if (userSharesPct + pct > 49) {
      alert('La junta directiva no permite que un inversor externo posea más del 49% de las acciones del club.');
      return;
    }
    const newPct = userSharesPct + pct;
    setUserSharesPct(newPct);
    setItemForCurrentSave(storageKey, newPct.toString());
    onSuccess(`¡Has adquirido el ${pct}% de las acciones de ${club.name}! Ahora posees el ${newPct}% del club.`);
    onClose();
  };

  const handleSellShares = (pct: number) => {
    if (userSharesPct < pct) return;
    const newPct = userSharesPct - pct;
    setUserSharesPct(newPct);
    setItemForCurrentSave(storageKey, newPct.toString());
    onSuccess(`Has vendido el ${pct}% de tus acciones por ${formatMoneyAmount(costPer1PctUSD * pct * 0.95, leagueId)}.`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 px-3 sm:px-4 modal-backdrop-safe animate-fadeIn">
      <div className="w-full max-w-lg rounded-2xl border border-stone-800 bg-[#161624] p-5 sm:p-6 text-white shadow-2xl modal-panel-safe">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-800 pb-3 shrink-0">
          <div className="flex items-center gap-2">
            <PieChart className="h-5 w-5 text-emerald-400" />
            <h2 className="text-lg font-black text-white">Comprar / Vender Acciones</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-stone-400 hover:bg-stone-800 hover:text-white transition-colors"
          >
            ✕
          </button>
        </div>

        <div className="modal-body-scroll space-y-5 pt-4">
        {/* Club Info & Valuation */}
        <div className="rounded-xl bg-[#1d1d2e] p-4 border border-stone-800/80 space-y-3">
          <div className="flex justify-between items-center">
            <span className="text-xs text-stone-400">Club</span>
            <span className="text-sm font-black text-white">{club.name} ({club.countryFlag})</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-xs text-stone-400">Valoración de Mercado</span>
            <span className="text-sm font-black text-emerald-400">{formatMoneyAmount(clubMarketValueUSD, leagueId)}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-xs text-stone-400">Precio por cada 1% de Acciones</span>
            <span className="text-sm font-bold text-amber-400">{formatMoneyAmount(costPer1PctUSD, leagueId)}</span>
          </div>
          <div className="flex justify-between items-center border-t border-stone-800 pt-2">
            <span className="text-xs font-bold text-stone-300">Tu Participación Accionaria</span>
            <span className="text-base font-black text-sky-400">{userSharesPct}%</span>
          </div>
        </div>

        {/* Ownership visual bar */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-[11px] text-stone-400">
            <span>Estructura Societaria</span>
            <span>Junta: {100 - userSharesPct - 20}% • Hinchada: 20% • Tú: {userSharesPct}%</span>
          </div>
          <div className="h-3 w-full bg-stone-800 rounded-full overflow-hidden flex">
            <div className="bg-blue-600 h-full" style={{ width: `${Math.max(0, 100 - userSharesPct - 20)}%` }}></div>
            <div className="bg-amber-500 h-full" style={{ width: '20%' }}></div>
            {userSharesPct > 0 && (
              <div className="bg-emerald-500 h-full" style={{ width: `${userSharesPct}%` }}></div>
            )}
          </div>
        </div>

        {/* Dividend info */}
        <div className="p-3 bg-emerald-950/40 border border-emerald-800/40 rounded-xl text-xs text-emerald-300 flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-400" />
          <span>
            Cada 1% de acciones genera aproximadamente <strong className="text-white">{formatMoneyAmount(annualDividendPer1PctUSD, leagueId)}</strong> anuales en dividendos para tu agencia.
          </span>
        </div>

        </div>

        {/* Action Buttons */}
        <div className="modal-footer-safe space-y-2.5 pt-4 border-t border-stone-800">
          <div className="text-xs font-bold text-stone-400 uppercase tracking-wider">Comprar Paquetes</div>
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => handleBuyShares(1)}
              className="py-2.5 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 font-bold text-xs text-white shadow transition-all active:scale-95 text-center cursor-pointer"
            >
              +1% Acciones<br/>
              <span className="text-[10px] text-emerald-200">{formatMoneyAmount(costPer1PctUSD, leagueId)}</span>
            </button>
            <button
              onClick={() => handleBuyShares(5)}
              className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white shadow transition-all active:scale-95 text-center cursor-pointer"
            >
              +5% Acciones<br/>
              <span className="text-[10px] text-emerald-200">{formatMoneyAmount(costPer1PctUSD * 5, leagueId)}</span>
            </button>
            <button
              onClick={() => handleBuyShares(10)}
              className="py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 font-black text-xs text-stone-900 shadow transition-all active:scale-95 text-center cursor-pointer"
            >
              +10% Acciones<br/>
              <span className="text-[10px] text-stone-800">{formatMoneyAmount(costPer1PctUSD * 10, leagueId)}</span>
            </button>
          </div>

          {userSharesPct > 0 && (
            <div className="pt-2">
              <button
                onClick={() => handleSellShares(Math.min(userSharesPct, 5))}
                className="w-full py-2.5 rounded-xl bg-red-900/60 hover:bg-red-800 border border-red-700 text-rose-200 font-bold text-xs transition-all active:scale-98 cursor-pointer"
              >
                Vender {Math.min(userSharesPct, 5)}% de Acciones ({formatMoneyAmount(costPer1PctUSD * Math.min(userSharesPct, 5) * 0.95, leagueId)})
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface DonationModalProps {
  club: ClubProfile;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export const DonationModal: React.FC<DonationModalProps> = ({ club, onClose, onSuccess }) => {
  const leagueId = club.leagueId;
  const fin = calculateClubFinancials(club);

  const baseDonationUSD = Math.round(fin.totalRevenueUSD * 0.15);
  const [customAmountUSD, setCustomAmountUSD] = useState<number>(baseDonationUSD);

  const handleDonate = (amount: number) => {
    onSuccess(`¡Has realizado una donación de ${formatMoneyAmount(amount, leagueId)} al presupuesto de ${club.name}! La directiva y la afición te lo agradecen.`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-fadeIn">
      <div className="w-full max-w-md rounded-2xl border border-stone-800 bg-[#161624] p-6 text-white shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-stone-800 pb-3">
          <div className="flex items-center gap-2">
            <DollarSign className="h-5 w-5 text-purple-400" />
            <h2 className="text-lg font-black text-white">Inyección / Donación al Club</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-stone-400 hover:bg-stone-800 hover:text-white transition-colors"
          >
            ✕
          </button>
        </div>

        <p className="text-xs text-stone-300 leading-relaxed">
          Como representante o mecenas deportivo, puedes inyectar capital financiero directamente al presupuesto de fichajes e infraestructuras de <strong>{club.name}</strong>.
        </p>

        <div className="grid grid-cols-3 gap-2">
          <button
            onClick={() => handleDonate(Math.round(baseDonationUSD * 0.5))}
            className="py-3 px-2 rounded-xl bg-purple-900/60 hover:bg-purple-800 border border-purple-700 text-purple-200 font-bold text-xs transition-all active:scale-95 cursor-pointer text-center"
          >
            Donar<br/>
            <strong className="text-white text-sm">{formatMoneyAmount(Math.round(baseDonationUSD * 0.5), leagueId)}</strong>
          </button>
          <button
            onClick={() => handleDonate(baseDonationUSD)}
            className="py-3 px-2 rounded-xl bg-purple-700 hover:bg-purple-600 font-bold text-xs text-white shadow transition-all active:scale-95 cursor-pointer text-center"
          >
            Donar<br/>
            <strong className="text-white text-sm">{formatMoneyAmount(baseDonationUSD, leagueId)}</strong>
          </button>
          <button
            onClick={() => handleDonate(baseDonationUSD * 2.5)}
            className="py-3 px-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white shadow transition-all active:scale-95 cursor-pointer text-center"
          >
            Donar<br/>
            <strong className="text-white text-sm">{formatMoneyAmount(baseDonationUSD * 2.5, leagueId)}</strong>
          </button>
        </div>
      </div>
    </div>
  );
};
