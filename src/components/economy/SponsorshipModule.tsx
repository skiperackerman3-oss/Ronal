import React, { useState, useMemo } from 'react';
import { ClubProfile } from '../../types';
import { useNavigation } from '../../context/NavigationContext';
import {
  SponsorContract,
  SponsorshipCategory,
  ClubPrestigeBreakdown,
  calculateClubPrestige,
  getClubSponsorshipContracts,
  saveClubSponsorshipContracts,
  negotiateSponsorshipDeal,
  SPONSOR_SLOT_DEFINITIONS
} from '../../utils/sponsorships';
import { formatUSD, LEAGUE_ECONOMIES } from '../../utils/finance';
import {
  Building2,
  Award,
  Sparkles,
  ShieldCheck,
  TrendingUp,
  DollarSign,
  CheckCircle,
  AlertCircle,
  HelpCircle,
  Lock,
  ArrowRight,
  Handshake,
  FileSignature,
  Trash2,
  Info,
  X,
  Zap,
  Star,
  CheckCircle2,
  RefreshCw,
  Trophy,
  Users
} from 'lucide-react';

interface SponsorshipModuleProps {
  club: ClubProfile;
  showLocalCurrency: boolean;
  onNavigateToFinanzas?: () => void;
}

export const SponsorshipModule: React.FC<SponsorshipModuleProps> = ({
  club,
  showLocalCurrency,
  onNavigateToFinanzas
}) => {
  const { treasuryBalanceUSD, addToTreasury, refreshClubState } = useNavigation();
  const [contracts, setContracts] = useState<SponsorContract[]>(() => getClubSponsorshipContracts(club));
  const [selectedContractForNegotiation, setSelectedContractForNegotiation] = useState<SponsorContract | null>(null);
  const [negotiationMessage, setNegotiationMessage] = useState<{ text: string; isSuccess: boolean } | null>(null);
  const [selectedSlotCategory, setSelectedSlotCategory] = useState<string>('all');
  const [confirmTerminatingId, setConfirmTerminatingId] = useState<string | null>(null);

  const leagueConfig = LEAGUE_ECONOMIES[club.leagueId] || LEAGUE_ECONOMIES.guatemala;
  const prestige: ClubPrestigeBreakdown = useMemo(() => calculateClubPrestige(club), [club]);

  // Keep contracts in sync if club changes
  React.useEffect(() => {
    setContracts(getClubSponsorshipContracts(club));
  }, [club.id]);

  const displayCurrency = (amountUSD: number) => {
    return `€ ${new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 }).format(amountUSD)}`;
  };

  // Aggregated KPIs
  const activeContracts = useMemo(() => contracts.filter(c => c.status === 'active'), [contracts]);
  const totalAnnualSponsorRevenueUSD = useMemo(() => {
    return activeContracts.reduce((sum, c) => sum + c.annualPayoutUSD, 0);
  }, [activeContracts]);
  const totalMonthlySponsorRevenueUSD = useMemo(() => {
    return Math.round(totalAnnualSponsorRevenueUSD / 12);
  }, [totalAnnualSponsorRevenueUSD]);
  const potentialMaxSponsorRevenueUSD = useMemo(() => {
    return contracts.reduce((sum, c) => sum + c.annualPayoutUSD, 0);
  }, [contracts]);

  const handleOpenNegotiation = (contract: SponsorContract) => {
    setSelectedContractForNegotiation(contract);
    setNegotiationMessage(null);
  };

  const handleCloseNegotiation = () => {
    setSelectedContractForNegotiation(null);
    setNegotiationMessage(null);
  };

  const handleExecuteNegotiation = (action: 'accept_standard' | 'demand_raise' | 'demand_signing_cash') => {
    if (!selectedContractForNegotiation) return;

    const result = negotiateSponsorshipDeal(club, selectedContractForNegotiation, action);

    // Update local state and persistence
    const updatedList = contracts.map(c => (c.id === result.updatedContract.id ? result.updatedContract : c));
    setContracts(updatedList);
    saveClubSponsorshipContracts(club.id, updatedList);
    setSelectedContractForNegotiation(result.updatedContract);

    if (result.immediateCashBonusUSD > 0) {
      addToTreasury(
        result.immediateCashBonusUSD,
        `✍️ Prima de Firma: Patrocinio con ${result.updatedContract.brandName} (${result.updatedContract.slotName})`
      );
    } else {
      refreshClubState();
    }

    setNegotiationMessage({
      text: result.message,
      isSuccess: result.success
    });

    if (result.success) {
      setTimeout(() => {
        handleCloseNegotiation();
      }, 2500);
    }
  };

  const handleTerminateContract = (contractId: string) => {
    const target = contracts.find(c => c.id === contractId);
    if (!target) return;

    const result = negotiateSponsorshipDeal(club, target, 'terminate');
    const updatedList = contracts.map(c => (c.id === target.id ? result.updatedContract : c));
    setContracts(updatedList);
    saveClubSponsorshipContracts(club.id, updatedList);
    refreshClubState();
    setConfirmTerminatingId(null);
  };

  const filteredContracts = useMemo(() => {
    if (selectedSlotCategory === 'all') return contracts;
    return contracts.filter(c => c.slotId === selectedSlotCategory);
  }, [contracts, selectedSlotCategory]);

  return (
    <div id="sponsorship-module-container" className="space-y-5">
      {/* 1. SECCIÓN PRINCIPAL: PRESTIGIO COMERCIAL DEL CLUB */}
      <div className="rounded-2xl border border-stone-800 bg-[#14141d] p-5 shadow-lg relative overflow-hidden">
        <div className="absolute -right-12 -top-12 w-64 h-64 bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 relative z-10">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
                <Handshake className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-base font-black uppercase text-white tracking-wide flex items-center gap-2">
                  Gestión y Negociación de Patrocinios
                </h2>
                <p className="text-xs text-stone-400">
                  Comercializa los activos publicitarios del club negociando con marcas multinacionales y patrocinadores regionales.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-black border ${prestige.gradeColor}`}>
                <Star className="h-3.5 w-3.5 fill-current" />
                <span>{prestige.grade}</span>
              </span>
              <span className="text-xs text-stone-400 font-medium">
                {prestige.commercialReputationText}
              </span>
            </div>
          </div>

          {/* Dial / Puntuación de Prestigio */}
          <div className="flex items-center gap-4 bg-[#181824] p-4 rounded-2xl border border-stone-800 shrink-0">
            <div className="text-center">
              <div className="text-3xl font-black font-mono text-amber-400">{prestige.score}</div>
              <div className="text-[10px] uppercase font-bold text-stone-500">Prestigio Comercial</div>
            </div>

            <div className="w-px h-10 bg-stone-800" />

            <div className="space-y-1 text-[11px] text-stone-300">
              <div className="flex justify-between gap-3">
                <span className="text-stone-500">Nivel Deportivo (OVR):</span>
                <span className="font-mono font-bold text-white">+{prestige.factors.ratingPoints} pts</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-stone-500">Palmarés y Títulos:</span>
                <span className="font-mono font-bold text-amber-400">+{prestige.factors.titlesPoints} pts</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-stone-500">Aforo Estadio & Afición:</span>
                <span className="font-mono font-bold text-sky-400">+{prestige.factors.stadiumPoints} pts</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-stone-500">Depto. Comercial / Mkt:</span>
                <span className="font-mono font-bold text-emerald-400">+{prestige.factors.marketingPoints} pts</span>
              </div>
            </div>
          </div>
        </div>

        {/* Barra de progreso de prestigio */}
        <div className="mt-4 pt-4 border-t border-stone-800/80">
          <div className="flex justify-between text-[11px] text-stone-400 mb-1.5 font-medium">
            <span>Escala de Atracción Comercial</span>
            <span className="text-white font-bold">{prestige.score} / 100 Índice de Reputación</span>
            <span>Élite Global (90+)</span>
          </div>
          <div className="h-2.5 w-full bg-stone-900 rounded-full overflow-hidden border border-stone-800">
            <div
              className="h-full bg-gradient-to-r from-teal-500 via-emerald-400 to-amber-400 transition-all duration-700"
              style={{ width: `${prestige.score}%` }}
            />
          </div>
        </div>
      </div>

      {/* 2. TARJETAS DE MÉTRICAS ECONÓMICAS DE PATROCINIOS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-stone-800 bg-[#14141d] p-4 shadow-sm">
          <div className="flex items-center justify-between text-stone-400 text-xs font-bold uppercase mb-1">
            <span>Ingreso Anual Activo</span>
            <Building2 className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="text-xl font-black font-mono text-emerald-400">
            {displayCurrency(totalAnnualSponsorRevenueUSD)}
          </div>
          <div className="text-[10px] text-stone-500 mt-1">
            Potencial total: {displayCurrency(potentialMaxSponsorRevenueUSD)} / año
          </div>
        </div>

        <div className="rounded-2xl border border-stone-800 bg-[#14141d] p-4 shadow-sm">
          <div className="flex items-center justify-between text-stone-400 text-xs font-bold uppercase mb-1">
            <span>Abono Mensual Recurrente</span>
            <TrendingUp className="h-4 w-4 text-sky-400" />
          </div>
          <div className="text-xl font-black font-mono text-white">
            {displayCurrency(totalMonthlySponsorRevenueUSD)} / mes
          </div>
          <div className="text-[10px] text-stone-500 mt-1">
            Cobrado en la 1ª jornada de cada mes
          </div>
        </div>

        <div className="rounded-2xl border border-stone-800 bg-[#14141d] p-4 shadow-sm">
          <div className="flex items-center justify-between text-stone-400 text-xs font-bold uppercase mb-1">
            <span>Espacios Contratados</span>
            <FileSignature className="h-4 w-4 text-amber-400" />
          </div>
          <div className="text-xl font-black font-mono text-amber-400">
            {activeContracts.length} de {contracts.length}
          </div>
          <div className="text-[10px] text-stone-500 mt-1">
            {contracts.length - activeContracts.length} espacios libres para negociar
          </div>
        </div>

        <div className="rounded-2xl border border-stone-800 bg-[#14141d] p-4 shadow-sm">
          <div className="flex items-center justify-between text-stone-400 text-xs font-bold uppercase mb-1">
            <span>Poder de Negociación</span>
            <Zap className="h-4 w-4 text-purple-400" />
          </div>
          <div className="text-xl font-black font-mono text-purple-400">
            {prestige.score >= 75 ? 'Excelente' : prestige.score >= 50 ? 'Favorable' : 'Moderado'}
          </div>
          <div className="text-[10px] text-stone-500 mt-1">
            Basado en rating deportivo y títulos
          </div>
        </div>
      </div>

      {/* 3. CATÁLOGO DE ESPACIOS PUBLICITARIOS Y CONTRATOS */}
      <div className="rounded-2xl border border-stone-800 bg-[#14141d] p-5 shadow-md space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-800 pb-3">
          <div>
            <h3 className="text-sm font-black uppercase text-white tracking-wide flex items-center gap-2">
              <Building2 className="h-4 w-4 text-amber-400" />
              Inventario de Espacios Comerciales
            </h3>
            <p className="text-xs text-stone-400">
              Revisa los contratos vigentes, rescinde acuerdos o inicia negociaciones con nuevas marcas.
            </p>
          </div>

          {/* Filtro por categoría */}
          <div className="flex items-center gap-1.5 bg-[#181824] p-1 rounded-xl border border-stone-800 text-xs overflow-x-auto">
            <button
              onClick={() => setSelectedSlotCategory('all')}
              className={`px-3 py-1 rounded-lg font-bold transition shrink-0 ${
                selectedSlotCategory === 'all' ? 'bg-red-600 text-white shadow-xs' : 'text-stone-400 hover:text-white'
              }`}
            >
              Todos ({contracts.length})
            </button>
            <button
              onClick={() => setSelectedSlotCategory('main_shirt')}
              className={`px-3 py-1 rounded-lg font-bold transition shrink-0 ${
                selectedSlotCategory === 'main_shirt' ? 'bg-red-600 text-white shadow-xs' : 'text-stone-400 hover:text-white'
              }`}
            >
              Camiseta
            </button>
            <button
              onClick={() => setSelectedSlotCategory('kit_supplier')}
              className={`px-3 py-1 rounded-lg font-bold transition shrink-0 ${
                selectedSlotCategory === 'kit_supplier' ? 'bg-red-600 text-white shadow-xs' : 'text-stone-400 hover:text-white'
              }`}
            >
              Indumentaria
            </button>
            <button
              onClick={() => setSelectedSlotCategory('stadium_naming')}
              className={`px-3 py-1 rounded-lg font-bold transition shrink-0 ${
                selectedSlotCategory === 'stadium_naming' ? 'bg-red-600 text-white shadow-xs' : 'text-stone-400 hover:text-white'
              }`}
            >
              Estadio
            </button>
          </div>
        </div>

        {/* Tarjetas de Espacios Publicitarios */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredContracts.map(contract => {
            const isLocked = contract.status === 'locked';
            const isActive = contract.status === 'active';
            const isAvailable = contract.status === 'available';

            return (
              <div
                key={contract.id}
                id={`sponsor-card-${contract.slotId}`}
                className={`rounded-2xl border transition-all flex flex-col justify-between p-4 ${
                  isActive
                    ? 'border-emerald-800/60 bg-[#161b24] shadow-md'
                    : isAvailable
                    ? 'border-amber-600/50 bg-[#1a171e] hover:border-amber-500'
                    : 'border-stone-800/80 bg-[#13131a] opacity-75'
                }`}
              >
                <div className="space-y-3">
                  {/* Encabezado de la Tarjeta */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="text-2xl p-2 rounded-xl bg-stone-900/90 border border-stone-800 shadow-inner">
                        {contract.logoIcon}
                      </span>
                      <div>
                        <span className="text-[10px] uppercase font-bold text-stone-400 tracking-wider block">
                          {contract.slotName}
                        </span>
                        <h4 className="text-sm font-black text-white">{contract.brandName}</h4>
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-black border ${
                        isActive
                          ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500/50'
                          : isAvailable
                          ? 'bg-amber-950/80 text-amber-300 border-amber-500/50'
                          : 'bg-stone-900 text-stone-400 border-stone-700'
                      }`}
                    >
                      {isActive && <CheckCircle className="h-3 w-3" />}
                      {isAvailable && <Zap className="h-3 w-3" />}
                      {isLocked && <Lock className="h-3 w-3" />}
                      <span>
                        {isActive
                          ? `Vigente (${contract.yearsRemaining} ${contract.yearsRemaining === 1 ? 'año' : 'años'})`
                          : isAvailable
                          ? 'Disponible'
                          : 'Bloqueado'}
                      </span>
                    </span>
                  </div>

                  {/* Sector e Info Comercial */}
                  <div className="text-[11px] text-stone-400 flex items-center justify-between border-y border-stone-800/70 py-1.5">
                    <span>Sector: <strong className="text-stone-300">{contract.industry}</strong></span>
                    <span>Prestigio Mín: <strong className="text-amber-400 font-mono">{contract.requiredPrestige}</strong></span>
                  </div>

                  {/* Valores Financieros */}
                  <div className="space-y-1.5 text-xs bg-[#121219] p-3 rounded-xl border border-stone-800/60">
                    <div className="flex justify-between items-center">
                      <span className="text-stone-400 text-[11px]">Canon Anual:</span>
                      <span className="font-mono font-black text-emerald-400">
                        {displayCurrency(contract.annualPayoutUSD)} / año
                      </span>
                    </div>

                    <div className="flex justify-between items-center text-[11px]">
                      <span className="text-stone-400">Pago Mensual:</span>
                      <span className="font-mono text-stone-300">
                        {displayCurrency(contract.monthlyPayoutUSD)} / mes
                      </span>
                    </div>

                    <div className="flex justify-between items-center text-[11px]">
                      <span className="text-stone-400">Prima de Firma:</span>
                      <span className="font-mono text-amber-400 font-bold">
                        +{displayCurrency(contract.signingBonusUSD)}
                      </span>
                    </div>

                    {contract.specialPerkDescription && (
                      <div className="pt-1.5 mt-1 border-t border-stone-800/80 text-[10px] text-sky-300 flex items-center gap-1.5">
                        <Sparkles className="h-3 w-3 text-sky-400 shrink-0" />
                        <span>{contract.specialPerkDescription}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Acciones */}
                <div className="mt-4 pt-3 border-t border-stone-800/60">
                  {isActive && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleOpenNegotiation(contract)}
                        className="flex-1 py-2 px-3 rounded-xl bg-[#222230] hover:bg-[#2c2c3e] text-xs font-bold text-stone-200 transition text-center"
                      >
                        Revisar Cláusulas
                      </button>

                      {confirmTerminatingId === contract.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleTerminateContract(contract.id)}
                            className="py-2 px-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-bold text-white shadow"
                            title="Confirmar Rescisión"
                          >
                            Confirmar
                          </button>
                          <button
                            onClick={() => setConfirmTerminatingId(null)}
                            className="py-2 px-2 rounded-xl bg-stone-800 text-xs text-stone-400"
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmTerminatingId(contract.id)}
                          className="p-2 rounded-xl bg-red-950/40 hover:bg-red-900/60 text-red-400 border border-red-900/50 transition"
                          title="Rescindir y liberar espacio publicitario"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  )}

                  {isAvailable && (
                    <button
                      id={`btn-negotiate-${contract.slotId}`}
                      onClick={() => handleOpenNegotiation(contract)}
                      className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-600 to-yellow-500 hover:from-amber-500 hover:to-yellow-400 font-black text-xs text-stone-950 shadow-md transition flex items-center justify-center gap-2 cursor-pointer active:scale-98"
                    >
                      <Handshake className="h-4 w-4" />
                      <span>Negociar Contrato</span>
                    </button>
                  )}

                  {isLocked && (
                    <div className="rounded-xl bg-stone-900/80 p-2.5 text-center text-[10px] text-stone-400 border border-stone-800">
                      <span>Requiere <strong>{contract.requiredPrestige} pts</strong> de prestigio (Tienes {prestige.score} pts).</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. MODAL / DRAWER DE NEGOCIACIÓN INTERACTIVA */}
      {selectedContractForNegotiation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 px-3 sm:px-4 modal-backdrop-safe animate-fadeIn">
          <div className="w-full max-w-xl rounded-3xl border border-stone-800 bg-[#151522] p-5 sm:p-6 text-white shadow-2xl modal-panel-safe relative">
            <div className="modal-body-scroll space-y-5 pr-0.5">
            {/* Header del Modal */}
            <div className="flex items-center justify-between border-b border-stone-800 pb-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl p-2 rounded-2xl bg-stone-900 border border-stone-800 shadow-inner">
                  {selectedContractForNegotiation.logoIcon}
                </span>
                <div>
                  <span className="text-[10px] uppercase font-bold text-amber-400 tracking-wider">
                    Mesa de Negociación Comercial
                  </span>
                  <h3 className="text-base font-black text-white">
                    {selectedContractForNegotiation.brandName}
                  </h3>
                  <span className="text-xs text-stone-400">
                    {selectedContractForNegotiation.slotName} • {selectedContractForNegotiation.industry}
                  </span>
                </div>
              </div>

              <button
                onClick={handleCloseNegotiation}
                className="rounded-xl p-1.5 text-stone-400 hover:text-white hover:bg-stone-800 transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Mensaje de Resultado de Negociación */}
            {negotiationMessage && (
              <div
                className={`rounded-2xl p-4 text-xs flex items-start gap-3 border ${
                  negotiationMessage.isSuccess
                    ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-200'
                    : 'bg-amber-950/70 border-amber-500/50 text-amber-200'
                }`}
              >
                {negotiationMessage.isSuccess ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="font-bold">{negotiationMessage.isSuccess ? '¡Trato Aceptado!' : 'Negociación Inflexible'}</div>
                  <p className="mt-0.5">{negotiationMessage.text}</p>
                </div>
              </div>
            )}

            {/* Resumen de la Oferta Financiera sobre la mesa */}
            <div className="rounded-2xl bg-[#1a1a28] p-4 border border-stone-800/90 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-stone-400 uppercase border-b border-stone-800 pb-2">
                <span>Condiciones Económicas del Acuerdo</span>
                <span className="font-mono text-emerald-400">Duración: {selectedContractForNegotiation.durationYears} Temporadas</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="bg-[#12121c] p-3 rounded-xl border border-stone-800">
                  <span className="text-[10px] text-stone-500 uppercase font-bold block">Pago Anual Fijo</span>
                  <span className="text-base font-black font-mono text-emerald-400">
                    {displayCurrency(selectedContractForNegotiation.annualPayoutUSD)}
                  </span>
                  <span className="text-[10px] text-stone-400 block mt-0.5">
                    {displayCurrency(selectedContractForNegotiation.monthlyPayoutUSD)} / mes
                  </span>
                </div>

                <div className="bg-[#12121c] p-3 rounded-xl border border-stone-800">
                  <span className="text-[10px] text-stone-500 uppercase font-bold block">Prima de Firma (Hoy)</span>
                  <span className="text-base font-black font-mono text-amber-400">
                    +{displayCurrency(selectedContractForNegotiation.signingBonusUSD)}
                  </span>
                  <span className="text-[10px] text-stone-400 block mt-0.5">
                    Ingreso directo a caja
                  </span>
                </div>

                <div className="bg-[#12121c] p-3 rounded-xl border border-stone-800 col-span-2 sm:col-span-1">
                  <span className="text-[10px] text-stone-500 uppercase font-bold block">Bono por Título</span>
                  <span className="text-base font-black font-mono text-sky-400">
                    +{displayCurrency(selectedContractForNegotiation.titleBonusUSD)}
                  </span>
                  <span className="text-[10px] text-stone-400 block mt-0.5">
                    Si eres campeón
                  </span>
                </div>
              </div>

              {selectedContractForNegotiation.specialPerkDescription && (
                <div className="bg-sky-950/30 p-2.5 rounded-xl border border-sky-800/40 text-xs text-sky-300 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-sky-400 shrink-0" />
                  <span>Beneficio de Marca: {selectedContractForNegotiation.specialPerkDescription}</span>
                </div>
              )}
            </div>

            {/* Opciones de Negociación */}
            {selectedContractForNegotiation.status !== 'active' && (
              <div className="space-y-2.5">
                <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">
                  Elige tu estrategia de negociación directiva:
                </span>

                <div className="grid grid-cols-1 gap-2.5">
                  {/* Opción 1: Aceptar Estándar */}
                  <button
                    id="btn-action-accept-standard"
                    onClick={() => handleExecuteNegotiation('accept_standard')}
                    className="w-full text-left p-3.5 rounded-2xl bg-[#1b2230] hover:bg-[#232c3f] border border-emerald-800/50 hover:border-emerald-500 transition-all flex items-center justify-between group cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-black text-white group-hover:text-emerald-400 transition flex items-center gap-2">
                        <CheckCircle className="h-4 w-4 text-emerald-400" />
                        1. Aceptar Oferta Estándar
                      </div>
                      <p className="text-[11px] text-stone-400 mt-0.5">
                        Firma segura e inmediata. Se abona la prima de firma de {displayCurrency(selectedContractForNegotiation.signingBonusUSD)} en tesorería.
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-stone-500 group-hover:text-emerald-400 transition shrink-0" />
                  </button>

                  {/* Opción 2: Exigir Aumento por Prestigio */}
                  <button
                    id="btn-action-demand-raise"
                    onClick={() => handleExecuteNegotiation('demand_raise')}
                    className="w-full text-left p-3.5 rounded-2xl bg-[#241f1a] hover:bg-[#2f271f] border border-amber-700/50 hover:border-amber-500 transition-all flex items-center justify-between group cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-black text-white group-hover:text-amber-400 transition flex items-center gap-2">
                        <TrendingUp className="h-4 w-4 text-amber-400" />
                        2. Exigir Cláusula de Prestigio (+18% Anual)
                      </div>
                      <p className="text-[11px] text-stone-400 mt-0.5">
                        Usa la jerarquía y rating del club ({prestige.score} pts) para presionar por un mayor canon anual.
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-stone-500 group-hover:text-amber-400 transition shrink-0" />
                  </button>

                  {/* Opción 3: Anticipo Mayor en Caja */}
                  <button
                    id="btn-action-demand-cash"
                    onClick={() => handleExecuteNegotiation('demand_signing_cash')}
                    className="w-full text-left p-3.5 rounded-2xl bg-[#221c2c] hover:bg-[#2d243b] border border-purple-700/50 hover:border-purple-500 transition-all flex items-center justify-between group cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-black text-white group-hover:text-purple-400 transition flex items-center gap-2">
                        <DollarSign className="h-4 w-4 text-purple-400" />
                        3. Exigir Anticipo Inmediato en Caja (+75% Prima de Firma)
                      </div>
                      <p className="text-[11px] text-stone-400 mt-0.5">
                        Maximiza el dinero en efectivo hoy para contratar futbolistas en el mercado de fichajes.
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-stone-500 group-hover:text-purple-400 transition shrink-0" />
                  </button>
                </div>
              </div>
            )}

            {selectedContractForNegotiation.status === 'active' && (
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  onClick={handleCloseNegotiation}
                  className="w-full py-3 rounded-2xl bg-stone-800 hover:bg-stone-700 font-bold text-xs text-white transition"
                >
                  Cerrar Detalles del Contrato
                </button>
              </div>
            )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
