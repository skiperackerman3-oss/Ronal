import React, { useState } from 'react';
import { ClubProfile } from '../../types';
import { useNavigation } from '../../context/NavigationContext';
import { 
  ClubLegend, 
  SponsorDeal, 
  getClubLegends, 
  getClubYouthProspects, 
  getClubSponsorDeals, 
  formatMoneyAmount 
} from '../../utils/clubService';
import { 
  getClubYouthAcademy, 
  promoteYouthProspect, 
  YouthProspect 
} from '../../utils/canteraService';
import { 
  getClubSponsorshipContracts, 
  saveClubSponsorshipContracts, 
  calculateClubPrestige,
  SponsorContract 
} from '../../utils/sponsorships';
import { Award, Users, Lightbulb, Building2, Star, CheckCircle, Shield, Sparkles, Heart, Handshake } from 'lucide-react';
import { calculateClubFinancials, formatUSD } from '../../utils/finance';

interface ModalBaseProps {
  club: ClubProfile;
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

// 1. MODAL DE LEYENDAS HISTÓRICAS
export const LegendsModal: React.FC<ModalBaseProps> = ({ club, onClose }) => {
  const legends = getClubLegends(club);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-fadeIn">
      <div className="w-full max-w-lg rounded-2xl border border-stone-800 bg-[#151522] p-6 text-white shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-stone-800 pb-3">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-amber-400" />
            <h2 className="text-lg font-black text-white">Leyendas y Salón de la Fama</h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-stone-400 hover:text-white">✕</button>
        </div>

        <p className="text-xs text-stone-300">
          Figuras legendarias e ídolos eternos que forjaron la historia dorada de <strong>{club.name}</strong>.
        </p>

        <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
          {legends.map(leg => (
            <div key={leg.id} className="bg-[#1c1c2b] border border-stone-800/80 rounded-xl p-3.5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-amber-600 to-yellow-400 text-stone-950 font-black text-sm flex items-center justify-center shadow">
                  ★
                </div>
                <div>
                  <div className="font-bold text-white text-sm">{leg.name}</div>
                  <div className="text-xs text-amber-400 font-medium">{leg.period} • {leg.position}</div>
                  <div className="text-[11px] text-stone-400 mt-0.5">{leg.goalsOrCleanSheets} ({leg.matchesPlayed} Partidos)</div>
                </div>
              </div>
              <div className="text-right">
                <span className="inline-block px-2 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs font-black">
                  {leg.rating} OVR
                </span>
                <div className="text-[10px] text-stone-400 mt-1 max-w-[120px] truncate">{leg.honors}</div>
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 font-bold text-xs text-stone-200 transition-colors"
        >
          Cerrar
        </button>
      </div>
    </div>
  );
};

// 2. MODAL DE PATROCINIOS
export const SponsorModal: React.FC<ModalBaseProps> = ({ club, onClose, onSuccess }) => {
  const { addToTreasury } = useNavigation();
  const [contracts, setContracts] = useState<SponsorContract[]>(() => getClubSponsorshipContracts(club));
  const prestige = calculateClubPrestige(club);
  const leagueId = club.leagueId;

  const handleSign = (contractId: string) => {
    const target = contracts.find(c => c.id === contractId);
    if (!target) return;

    const cashBonusUSD = target.signingBonusUSD > 0 ? target.signingBonusUSD : Math.round(target.annualPayoutUSD * 0.25);

    const updated = contracts.map(c => c.id === contractId ? { ...c, status: 'active' as const, yearsRemaining: 2 } : c);
    setContracts(updated);
    saveClubSponsorshipContracts(club.id, updated);

    // Sum money directly to treasury!
    addToTreasury(
      cashBonusUSD,
      `✍️ Prima de Firma: Patrocinio con ${target.brandName} (${target.slotName})`
    );

    if (onSuccess) {
      onSuccess(`¡Acuerdo publicitario firmado con éxito con ${target.brandName}! Se sumaron ${formatMoneyAmount(cashBonusUSD, leagueId)} a la tesorería del club.`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-fadeIn">
      <div className="w-full max-w-lg rounded-2xl border border-stone-800 bg-[#151522] p-6 text-white shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-stone-800 pb-3">
          <div className="flex items-center gap-2">
            <Handshake className="h-5 w-5 text-amber-500" />
            <div>
              <h2 className="text-lg font-black text-white">Acuerdos de Patrocinio Comercial</h2>
              <span className="text-[11px] text-stone-400">Prestigio del Club: <strong className="text-amber-400 font-mono">{prestige.score} pts</strong> ({prestige.grade})</span>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-stone-400 hover:text-white">✕</button>
        </div>

        <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
          {contracts.map(contract => {
            const isSigned = contract.status === 'active';
            return (
              <div key={contract.id} className="bg-[#1c1c2b] border border-stone-800/80 rounded-xl p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="text-xl p-1.5 rounded-lg bg-stone-900 border border-stone-800">
                    {contract.logoIcon}
                  </span>
                  <div>
                    <div className="font-bold text-white text-sm">{contract.brandName}</div>
                    <div className="text-xs text-stone-400">{contract.slotName}</div>
                    <div className="text-xs text-emerald-400 font-bold mt-0.5">
                      {formatMoneyAmount(contract.annualPayoutUSD, leagueId)} / año ({formatMoneyAmount(contract.monthlyPayoutUSD, leagueId)}/mes)
                    </div>
                  </div>
                </div>
                <div>
                  {isSigned ? (
                    <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-950/80 text-emerald-300 border border-emerald-500/50 text-xs font-bold shrink-0">
                      <CheckCircle className="h-3.5 w-3.5" />
                      Vigente
                    </span>
                  ) : (
                    <button
                      onClick={() => handleSign(contract.id)}
                      className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-amber-600 to-yellow-500 hover:from-amber-500 hover:to-yellow-400 text-stone-950 font-black text-xs shadow transition-all active:scale-95 cursor-pointer shrink-0"
                    >
                      Firmar
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <button
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 font-bold text-xs text-stone-200 cursor-pointer"
        >
          Cerrar
        </button>
      </div>
    </div>
  );
};

// 3. MODAL DE CANTERA Y FUERZAS BÁSICAS
export const YouthAcademyModal: React.FC<ModalBaseProps> = ({ club, onClose, onSuccess }) => {
  const [prospects, setProspects] = useState<YouthProspect[]>(() => getClubYouthAcademy(club));

  const handlePromote = (p: YouthProspect) => {
    const res = promoteYouthProspect(club, p.id);
    if (res.success) {
      setProspects(prev => prev.filter(item => item.id !== p.id));
      if (onSuccess) {
        onSuccess(res.message);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-fadeIn">
      <div className="w-full max-w-lg rounded-2xl border border-stone-800 bg-[#151522] p-6 text-white shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-stone-800 pb-3">
          <div className="flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-amber-400" />
            <h2 className="text-lg font-black text-white">Centro de Formación (Cantera)</h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-stone-400 hover:text-white">✕</button>
        </div>

        <p className="text-xs text-stone-300">
          Jóvenes promesas en desarrollo en la academia juvenil de <strong>{club.name}</strong>.
        </p>

        <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
          {prospects.map(p => (
            <div key={p.id} className="bg-[#1c1c2b] border border-stone-800/80 rounded-xl p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xl">{p.flag}</span>
                  <div>
                    <div className="font-bold text-white text-sm">{p.name}</div>
                    <div className="text-xs text-stone-400">{p.position} • {p.age} años</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-stone-400">Media / Potencial</div>
                  <div className="text-sm font-black text-emerald-400">
                    {p.currentRating} <span className="text-stone-500 font-normal">➔</span> <span className="text-amber-400">{p.potentialRating}</span>
                  </div>
                </div>
              </div>

              <div className="text-[11px] text-stone-300 bg-stone-900/60 p-2 rounded-lg border border-stone-800/60">
                "{p.scoutReport}"
              </div>

              <button
                onClick={() => handlePromote(p)}
                className="w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow transition-all active:scale-95 cursor-pointer"
              >
                Promover al Primer Equipo
              </button>
            </div>
          ))}
        </div>

        <button
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 font-bold text-xs text-stone-200"
        >
          Cerrar
        </button>
      </div>
    </div>
  );
};

// 4. MODAL DE FANS, APOYO Y MANAGER
export const FanSupportModal: React.FC<ModalBaseProps> = ({ club, onClose }) => {
  const fin = calculateClubFinancials(club);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-fadeIn">
      <div className="w-full max-w-md rounded-2xl border border-stone-800 bg-[#151522] p-6 text-white shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-stone-800 pb-3">
          <div className="flex items-center gap-2">
            <Heart className="h-5 w-5 text-rose-400" />
            <h2 className="text-lg font-black text-white">Afición, Socios y Confianza</h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-stone-400 hover:text-white">✕</button>
        </div>

        <div className="space-y-3 text-xs">
          <div className="bg-[#1c1c2b] p-3 rounded-xl border border-stone-800 flex justify-between items-center">
            <span className="text-stone-400">Socios Registrados</span>
            <span className="font-black text-white text-sm">{Math.round(fin.matchdayUSD / 120).toLocaleString()} Socios</span>
          </div>

          <div className="bg-[#1c1c2b] p-3 rounded-xl border border-stone-800 flex justify-between items-center">
            <span className="text-stone-400">Atmósfera en {club.stadium}</span>
            <span className="font-bold text-emerald-400">Caldera Imponente (88%)</span>
          </div>

          <div className="bg-[#1c1c2b] p-3 rounded-xl border border-stone-800 flex justify-between items-center">
            <span className="text-stone-400">Confianza de la Directiva</span>
            <span className="font-bold text-sky-400">Muy Alta (92%)</span>
          </div>

          <div className="bg-[#1c1c2b] p-3 rounded-xl border border-stone-800 flex justify-between items-center">
            <span className="text-stone-400">Apoyo Popular al Manager</span>
            <span className="font-bold text-amber-400">Respaldo Total (95%)</span>
          </div>
        </div>

        <button
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 font-bold text-xs text-stone-200"
        >
          Cerrar
        </button>
      </div>
    </div>
  );
};
