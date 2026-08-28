import React, { useState, useMemo, useEffect } from 'react';
import { ClubProfile, Player } from '../../types';
import { useNavigation } from '../../context/NavigationContext';
import { calculatePlayerMarketValue, evaluateTransferOffer, MarketPlayer, getOrCreateFreeAgentsPool, saveFreeAgentsPool } from '../../services/transferMarketLogic';
import { ALL_CLUBS } from '../../data/clubs';
import { 
  Users, 
  Wallet, 
  Info, 
  Calendar, 
  ArrowLeft, 
  HelpCircle, 
  ShoppingCart, 
  Building, 
  Award, 
  TrendingUp, 
  Search, 
  DollarSign, 
  Sparkles, 
  ChevronRight, 
  CheckCircle2,
  X,
  Share2,
  SlidersHorizontal,
  Shield,
  Lightbulb,
  Heart,
  Briefcase,
  Quote,
  AlertCircle
} from 'lucide-react';
import { getPlayerAgent } from '../../utils/agents';
import { 
  getClubTransactions, 
  getClubTrophies, 
  getClubSeasonHonors, 
  getClubHistoricalPositions, 
  formatMoneyAmount, 
  FinancialTransaction,
  TrophyRecord,
  SeasonHonor,
  HistoricalPosition
} from '../../utils/clubService';
import { calculateClubFinancials, parseFormattedCurrency, LEAGUE_ECONOMIES } from '../../utils/finance';
import { getCompleteClubRoster, saveClubRoster } from '../../utils/players';
import { getStoredPlayerStats } from '../../utils/playerStats';
import { generateLeagueSchedule } from '../../utils/scheduleGenerator';
import { ClubEstadioInstalaciones } from './ClubEstadioInstalaciones';
import { ShareholderModal, DonationModal } from './ShareholderModal';
import { LegendsModal, SponsorModal, YouthAcademyModal, FanSupportModal } from './ClubAuxiliaryModals';

interface ClubDetailViewProps {
  club: ClubProfile;
  allLeagueClubs?: ClubProfile[];
  onBack: () => void;
  initialTab?: 'plantilla' | 'finanzas' | 'informacion' | 'calendario';
  onSelectPlayer?: (player: Player) => void;
  onOpenTransfers?: () => void;
}

export const ClubDetailView: React.FC<ClubDetailViewProps> = ({
  club,
  allLeagueClubs = [],
  onBack,
  initialTab = 'plantilla',
  onSelectPlayer,
  onOpenTransfers
}) => {
  const [activeTab, setActiveTab] = useState<'plantilla' | 'finanzas' | 'informacion' | 'calendario'>(initialTab);
  const [subScreen, setSubScreen] = useState<'none' | 'estadio'>('none');
  
  // Modals state
  const [showShareholderModal, setShowShareholderModal] = useState(false);
  const [showDonationModal, setShowDonationModal] = useState(false);
  const [showSponsorModal, setShowSponsorModal] = useState(false);
  const [showLegendsModal, setShowLegendsModal] = useState(false);
  const [showYouthModal, setShowYouthModal] = useState(false);
  const [showFanModal, setShowFanModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [selectedPlayerModal, setSelectedPlayerModal] = useState<Player | null>(null);
  
  // Toast notifications
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const { selectedClub, deductFromTreasury, financialLogs } = useNavigation();
  const leagueId = club.leagueId;
  const financials = calculateClubFinancials(club);
  const roster = useMemo(() => getCompleteClubRoster(club), [club]);
  const [localRoster, setLocalRoster] = useState<Player[]>([]);

  useEffect(() => {
    setLocalRoster(roster);
  }, [roster]);

  // Negotiation Modal States
  const [negotiationPlayer, setNegotiationPlayer] = useState<MarketPlayer | null>(null);
  const [offerAmount, setOfferAmount] = useState<number>(0);
  const [offerWage, setOfferWage] = useState<number>(0);
  const [negotiationResult, setNegotiationResult] = useState<{
    accepted: boolean;
    clubFeedback: string;
    playerFeedback: string;
    counterOfferUSD?: number;
  } | null>(null);

  const handleOpenNegotiation = (player: Player) => {
    const val = calculatePlayerMarketValue(
      player.rating,
      player.age,
      player.position as 'POR' | 'DEF' | 'MED' | 'DEL',
      club.leagueId
    );

    const formatAsking = (amt: number) => {
      if (amt >= 1000000) return `$${(amt / 1000000).toFixed(2)}M`;
      if (amt >= 1000) return `$${Math.round(amt / 1000)}k`;
      return `$${amt}`;
    };

    const mPlayer: MarketPlayer = {
      ...player,
      clubId: club.id,
      clubName: club.name,
      clubBadge: club.countryFlag,
      leagueId: club.leagueId,
      leagueName: club.leagueName || '',
      country: club.country,
      marketValueEUR: val.marketValueEUR,
      marketValueUSD: val.marketValueUSD,
      valueEURFormatted: val.valueFormattedEUR,
      valueFormatted: val.valueFormattedUSD,
      monthlyWageUSD: val.monthlyWageUSD,
      wageFormatted: val.wageFormatted,
      tier: val.tier,
      ageCategory: val.ageCategory,
      transferStatus: 'key_player',
      askingPriceUSD: val.marketValueUSD,
      askingPriceFormatted: formatAsking(val.marketValueUSD),
      interestLevel: 'medium'
    };

    setNegotiationPlayer(mPlayer);
    setOfferAmount(mPlayer.askingPriceUSD);
    setOfferWage(mPlayer.monthlyWageUSD);
    setNegotiationResult(null);
  };

  const handleSubmitOffer = () => {
    if (!negotiationPlayer) return;

    const evaluation = evaluateTransferOffer(negotiationPlayer, offerAmount, offerWage, selectedClub?.leagueId);

    if (evaluation.accepted) {
      const bidAmt = negotiationPlayer.transferStatus === 'free_agent' ? 0 : offerAmount;
      const desc = negotiationPlayer.transferStatus === 'free_agent'
        ? `Fichaje de ${negotiationPlayer.name} (${negotiationPlayer.position}, Libre)`
        : `Fichaje de ${negotiationPlayer.name} (${negotiationPlayer.position}, ${negotiationPlayer.clubName})`;

      const success = deductFromTreasury(
        bidAmt,
        desc
      );
      if (!success) {
        setNegotiationResult({
          accepted: false,
          clubFeedback: 'Fondo de tesorería insuficiente. No tienes suficiente liquidez para completar el traspaso.',
          playerFeedback: 'El jugador no puede firmar debido a falta de aval financiero del club.'
        });
        return;
      }

      // 1. Get current rosters
      const myRoster = getCompleteClubRoster(selectedClub);
      if (!myRoster.some(p => p.id === negotiationPlayer.id)) {
        const formatPrice = (amt: number) => {
          if (amt >= 1000000) return `$${(amt / 1000000).toFixed(2)}M`;
          if (amt >= 1000) return `$${Math.round(amt / 1000)}k`;
          return `$${amt}`;
        };
        
        const clauseInput = document.getElementById('input-direct-clause') as HTMLInputElement;
        const clauseVal = clauseInput?.value ? Number(clauseInput.value) : undefined;

        const newPlayerObj: Player = {
          id: negotiationPlayer.id,
          name: negotiationPlayer.name,
          position: negotiationPlayer.position,
          rating: negotiationPlayer.rating,
          age: negotiationPlayer.age,
          nationality: negotiationPlayer.nationality,
          flag: negotiationPlayer.flag,
          contractYears: 3,
          valueFormatted: formatPrice(negotiationPlayer.marketValueUSD),
          wageFormatted: `$${Math.round(offerWage / 1000)}k / mes`,
          agent: negotiationPlayer.agent,
          releaseClauseUSD: clauseVal,
          releaseClauseFormatted: clauseVal ? (clauseVal >= 1000000 ? `$${(clauseVal / 1000000).toFixed(2)}M` : `$${Math.round(clauseVal / 1000)}k`) : undefined
        };

        // 2. Add to user club roster and save
        const updatedMyRoster = [...myRoster, newPlayerObj];
        saveClubRoster(selectedClub.id, updatedMyRoster);

        // 3. Remove from former club roster / free agents pool
        if (negotiationPlayer.transferStatus === 'free_agent') {
          const currentFreeAgents = getOrCreateFreeAgentsPool();
          const updatedFreeAgents = currentFreeAgents.filter(p => p.id !== negotiationPlayer.id);
          saveFreeAgentsPool(updatedFreeAgents);
        } else if (negotiationPlayer.clubId) {
          const formerRoster = getCompleteClubRoster(club);
          const updatedFormerRoster = formerRoster.filter(p => p.id !== negotiationPlayer.id);
          saveClubRoster(negotiationPlayer.clubId, updatedFormerRoster);
          
          // Update the locally displayed roster so they leave instantly from view
          setLocalRoster(updatedFormerRoster);
        }

        showToast(`¡Felicidades! ${negotiationPlayer.name} se ha unido a tu plantilla.`);
      }
    }

    setNegotiationResult(evaluation);
  };

  const transactions = useMemo(() => getClubTransactions(club), [club, financialLogs]);
  const trophies = useMemo(() => getClubTrophies(club), [club]);
  const honors = useMemo(() => getClubSeasonHonors(club), [club]);
  const historicalPositions = useMemo(() => getClubHistoricalPositions(club), [club]);

  // Squad filters
  const [squadPosFilter, setSquadPosFilter] = useState<'TODOS' | 'POR' | 'DEF' | 'MED' | 'DEL'>('TODOS');
  const [squadSearch, setSquadSearch] = useState('');

  const filteredSquad = useMemo(() => {
    return localRoster.filter(p => {
      const matchPos = squadPosFilter === 'TODOS' || p.position === squadPosFilter;
      const matchSearch = p.name.toLowerCase().includes(squadSearch.toLowerCase()) ||
                          p.nationality.toLowerCase().includes(squadSearch.toLowerCase());
      return matchPos && matchSearch;
    });
  }, [localRoster, squadPosFilter, squadSearch]);

  // Financial values calculation
  const squadValueUSD = financials.squadValueUSD;
  const marketValueUSD = financials.marketValueUSD;
  const monthlySalaryUSD = Math.round(financials.playerWagesUSD / 12);
  const monthlyIncomeUSD = Math.round(financials.totalRevenueUSD / 12);
  const weeklyBonusUSD = Math.round(monthlySalaryUSD * 0.05);

  // If viewing the Estadio & Instalaciones sub-screen
  if (subScreen === 'estadio') {
    return (
      <ClubEstadioInstalaciones
        club={club}
        onBack={() => setSubScreen('none')}
        onOpenTransfers={onOpenTransfers}
      />
    );
  }

  // Active header title matching screenshots
  const headerTitle = activeTab === 'finanzas' ? `${club.name} - Finanzas` :
                      activeTab === 'informacion' ? `${club.name} - Información` :
                      activeTab === 'calendario' ? `${club.name} - Calendario` :
                      `${club.name} - Plantilla`;

  return (
    <div className="min-h-full space-y-4 pb-20 font-sans text-stone-100 animate-fadeIn">
      {/* 1. TOP HEADER (Exact match with screenshot bar) */}
      <div className="flex items-center justify-between bg-gradient-to-r from-purple-950/80 via-[#151522] to-blue-950/80 px-3 sm:px-4 py-3 rounded-2xl border border-stone-800 shadow-xl">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="p-2 rounded-full bg-stone-800/80 hover:bg-stone-700 text-stone-200 hover:text-white transition-all active:scale-95 cursor-pointer shadow"
            title="Volver"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-2.5">
            {/* Club Shield */}
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center font-black text-xs shadow-md border-2 border-white/20 shrink-0"
              style={{ backgroundColor: club.primaryColor, color: club.secondaryColor || '#ffffff' }}
            >
              {club.shortName?.slice(0, 3) || 'CLB'}
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-black text-white truncate max-w-[200px] sm:max-w-xs">
                {headerTitle}
              </h1>
              <div className="text-[10px] text-stone-400 font-medium">
                {club.city}, {club.country} • {club.stadium}
              </div>
            </div>
          </div>
        </div>

        {/* Dual Center/Right Badges + Help */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-1.5 bg-[#0e0e17] px-2 py-1 rounded-xl border border-stone-800">
            <span className="text-xl drop-shadow">{club.countryFlag}</span>
            <div
              className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold border border-amber-400/80"
              style={{ backgroundColor: club.primaryColor, color: club.secondaryColor || '#ffffff' }}
            >
              {club.shortName?.slice(0, 2)}
            </div>
          </div>

          <button
            onClick={() => setShowHelpModal(true)}
            className="p-2 rounded-full bg-stone-800 text-stone-300 hover:text-white hover:bg-stone-700 transition-colors cursor-pointer"
            title="Ayuda"
          >
            <HelpCircle className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Toast message */}
      {toastMessage && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-950/90 border border-emerald-500 text-emerald-300 text-xs font-bold shadow-lg animate-fadeIn">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 2. TAB CONTENT: FINANZAS (SCREENSHOT 1) */}
      {activeTab === 'finanzas' && (
        <div className="space-y-4 animate-fadeIn">
          {/* Key Metrics Column (Screenshot 1 Layout) */}
          <div className="bg-[#12121c] p-4 rounded-2xl border border-stone-800 shadow-md">
            {/* Left Financial KPIs */}
            <div className="space-y-2 text-xs">
              <div className="flex justify-between items-center py-0.5">
                <span className="text-stone-400 font-medium">Valor de mercado:</span>
                <span className="font-black text-white text-sm">{formatMoneyAmount(marketValueUSD, leagueId)}</span>
              </div>
              <div className="flex justify-between items-center py-0.5">
                <span className="text-stone-400 font-medium">Presupuesto Transf.:</span>
                <span className="font-black text-white text-sm">{formatMoneyAmount(financials.treasuryBalanceUSD, leagueId)}</span>
              </div>
              <div className="flex justify-between items-center py-0.5">
                <span className="text-stone-400 font-medium">Plantilla Valor:</span>
                <span className="font-black text-white text-sm">{formatMoneyAmount(squadValueUSD, leagueId)}</span>
              </div>
              <div className="flex justify-between items-center py-0.5 pt-2 border-t border-stone-800/80">
                <span className="text-stone-400 font-medium">Salario:</span>
                <span className="font-black text-rose-400 text-sm">- {formatMoneyAmount(monthlySalaryUSD, leagueId)}/mes</span>
              </div>
              <div className="flex justify-between items-center py-0.5">
                <span className="text-stone-400 font-medium">Entrada:</span>
                <span className="font-black text-emerald-400 text-sm">+{formatMoneyAmount(monthlyIncomeUSD, leagueId)}/mes</span>
              </div>
              <div className="flex justify-between items-center py-0.5">
                <span className="text-stone-400 font-medium">Semanal Bono equipo:</span>
                <span className="font-bold text-amber-400 text-xs">- {formatMoneyAmount(weeklyBonusUSD, leagueId)}</span>
              </div>
            </div>
          </div>

          {/* Estado de Resultados Operativos (Clean Operating Financial Breakdown) */}
          <div className="rounded-2xl border border-stone-800 bg-[#12121c] p-4 shadow-md">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-xs font-black uppercase text-white tracking-wide">Estado de Resultados Operativos</h3>
                <p className="text-[11px] text-stone-400">Estructura de ingresos y costes ordinarios anuales del club.</p>
              </div>
              <div className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-black ${
                financials.netOperatingIncomeUSD >= 0 ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800/60' : 'bg-red-950/60 text-red-400 border border-red-800/60'
              }`}>
                <span>Neto: {formatMoneyAmount(financials.netOperatingIncomeUSD, leagueId)} / año</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {/* Ingresos Operativos Totales */}
              <div className="rounded-xl bg-[#181824] p-3 border border-emerald-950/40 space-y-3">
                <div className="font-black text-emerald-400 uppercase tracking-wider flex items-center justify-between border-b border-stone-800/80 pb-2">
                  <span>Ingresos Operativos Totales</span>
                  <span className="font-mono text-xs font-black text-white">{formatMoneyAmount(financials.totalRevenueUSD, leagueId)}</span>
                </div>
                
                <div className="space-y-2 text-stone-300">
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span>Derechos Televisivos:</span>
                      <span className="font-mono text-white font-bold">{formatMoneyAmount(financials.tvRightsUSD, leagueId)}</span>
                    </div>
                    <div className="h-1 w-full bg-stone-900 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.round((financials.tvRightsUSD / Math.max(1, financials.totalRevenueUSD)) * 100)}%` }} />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span>Taquilla y Ticketing:</span>
                      <span className="font-mono text-white font-bold">{formatMoneyAmount(financials.matchdayUSD, leagueId)}</span>
                    </div>
                    <div className="h-1 w-full bg-stone-900 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.round((financials.matchdayUSD / Math.max(1, financials.totalRevenueUSD)) * 100)}%` }} />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span>Patrocinios Comerciales:</span>
                      <span className="font-mono text-white font-bold">{formatMoneyAmount(financials.sponsorshipsUSD, leagueId)}</span>
                    </div>
                    <div className="h-1 w-full bg-stone-900 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.round((financials.sponsorshipsUSD / Math.max(1, financials.totalRevenueUSD)) * 100)}%` }} />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span>Tienda y Merchandising:</span>
                      <span className="font-mono text-white font-bold">{formatMoneyAmount(financials.commercialMerchUSD, leagueId)}</span>
                    </div>
                    <div className="h-1 w-full bg-stone-900 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.round((financials.commercialMerchUSD / Math.max(1, financials.totalRevenueUSD)) * 100)}%` }} />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span className="flex items-center gap-1.5">
                        <span>Premios por Competición:</span>
                        <span className="rounded bg-amber-500/20 text-amber-300 px-1 py-0.2 text-[8px] font-bold border border-amber-500/30" title="Premios oficiales por copas y torneos ganados">Reglas</span>
                      </span>
                      <span className="font-mono text-white font-bold">{formatMoneyAmount(financials.competitionPrizesUSD || 0, leagueId)}</span>
                    </div>
                    <div className="h-1 w-full bg-stone-900 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.round(((financials.competitionPrizesUSD || 0) / Math.max(1, financials.totalRevenueUSD)) * 100)}%` }} />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span>Venta de Jugadores (Traspasos):</span>
                      <span className="font-mono text-white font-bold">{formatMoneyAmount(financials.transferRevenueUSD || 0, leagueId)}</span>
                    </div>
                    <div className="h-1 w-full bg-stone-900 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.round(((financials.transferRevenueUSD || 0) / Math.max(1, financials.totalRevenueUSD)) * 100)}%` }} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Gastos Operativos Totales */}
              <div className="rounded-xl bg-[#181824] p-3 border border-red-950/40 space-y-3">
                <div className="font-black text-red-400 uppercase tracking-wider flex items-center justify-between border-b border-stone-800/80 pb-2">
                  <span>Gastos Operativos Totales</span>
                  <span className="font-mono text-xs font-black text-white">-{formatMoneyAmount(financials.totalExpensesUSD, leagueId)}</span>
                </div>
                
                <div className="space-y-2 text-stone-300">
                  <div className="flex justify-between items-center">
                    <span>Sueldos Plantel Profesional:</span>
                    <span className="font-mono text-red-400 font-bold">-{formatMoneyAmount(financials.playerWagesUSD, leagueId)}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Amortización Fichajes:</span>
                    <span className="font-mono text-red-400 font-bold">-{formatMoneyAmount(financials.transferAmortizationUSD, leagueId)}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Impuestos y Cargas Fiscales:</span>
                    <span className="font-mono text-red-400 font-bold">-{formatMoneyAmount(financials.taxAndSocialChargesUSD, leagueId)}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Operaciones Comerciales:</span>
                    <span className="font-mono text-red-400 font-bold">-{formatMoneyAmount(financials.commercialOperationsUSD, leagueId)}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Cuerpo Técnico y Empleados:</span>
                    <span className="font-mono text-red-400 font-bold">-{formatMoneyAmount(financials.staffWagesUSD, leagueId)}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Mantenimiento Estadio:</span>
                    <span className="font-mono text-red-400 font-bold">-{formatMoneyAmount(financials.stadiumMaintenanceUSD, leagueId)}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Logística y Viajes:</span>
                    <span className="font-mono text-red-400 font-bold">-{formatMoneyAmount(financials.travelLogisticsUSD, leagueId)}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Fuerzas Básicas y Cantera:</span>
                    <span className="font-mono text-red-400 font-bold">-{formatMoneyAmount(financials.academyUSD, leagueId)}</span>
                  </div>
                  {(financials.transferExpenseUSD > 0 || !financials.academyUSD) && (
                    <div className="flex justify-between items-center">
                      <span>Compra de Jugadores (Traspasos):</span>
                      <span className="font-mono text-red-400 font-bold">-{formatMoneyAmount(financials.transferExpenseUSD || 0, leagueId)}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Historical Financial Ledger / Transactions Table */}
          <div className="rounded-2xl border border-stone-800 bg-[#12121c] overflow-hidden shadow-md">
            <div className="grid grid-cols-12 bg-stone-900/90 px-4 py-2.5 text-[11px] font-black uppercase text-stone-400 tracking-wider border-b border-stone-800">
              <div className="col-span-2">Tem.</div>
              <div className="col-span-7">Asunto</div>
              <div className="col-span-3 text-right">Valor</div>
            </div>

            <div className="divide-y divide-stone-800/60">
              {transactions.map(tx => (
                <div key={tx.id} className="grid grid-cols-12 px-4 py-2.5 items-center text-xs hover:bg-stone-800/40 transition-colors">
                  <div className="col-span-2 text-stone-400 font-mono text-[11px]">{tx.seasonYear}</div>
                  <div className="col-span-7 flex items-center gap-2 truncate">
                    {tx.playerRating && (
                      <div className="w-5 h-5 rounded-full bg-stone-800 border border-stone-700 text-[9px] font-bold flex items-center justify-center text-amber-300 shrink-0">
                        {tx.playerRating}
                      </div>
                    )}
                    <span className="text-white font-medium truncate">
                      {tx.subject} {tx.destinationClub ? <span className="text-stone-400 text-[11px]">➔ {tx.destinationClub}</span> : ''}
                    </span>
                  </div>
                  <div className="col-span-3 text-right font-black">
                    <span className={tx.amountUSD >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                      {tx.amountUSD >= 0 ? `+ ${tx.amountFormatted}` : tx.amountFormatted}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3. TAB CONTENT: INFORMACIÓN (SCREENSHOT 2) */}
      {activeTab === 'informacion' && (
        <div className="space-y-4 animate-fadeIn">
          {/* Trophy Showcase Banner (Horizontal colored cards) */}
          <div className="flex gap-2.5 overflow-x-auto no-scrollbar py-1">
            {trophies.map(trophy => (
              <div
                key={trophy.id}
                className={`flex-shrink-0 min-w-[130px] rounded-xl p-3 border shadow-md flex items-center gap-2.5 ${trophy.colorBg} ${trophy.colorBorder}`}
              >
                <span className="text-2xl">{trophy.icon}</span>
                <div>
                  <div className="font-black text-base leading-none">x {trophy.count}</div>
                  <div className="text-[10px] font-bold opacity-90 truncate max-w-[100px] mt-1">{trophy.name}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Full-width purple "Gestión" Bar */}
          <button
            onClick={() => setSubScreen('estadio')}
            className="w-full py-2.5 rounded-xl bg-[#4b356b] hover:bg-[#5b4082] text-white font-black text-xs uppercase tracking-wider shadow-md transition-all active:scale-98 cursor-pointer flex items-center justify-center gap-2"
          >
            <Building className="h-4 w-4" />
            Gestión del Club
          </button>

          {/* Sub-menu Pills / Buttons Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <button
              onClick={() => setShowLegendsModal(true)}
              className="py-2.5 px-3 rounded-xl bg-[#1d5059] hover:bg-[#256672] text-white font-bold text-xs shadow transition-all active:scale-98 cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Award className="h-3.5 w-3.5 text-amber-300" />
              Leyendas
            </button>

            <button
              onClick={() => setSubScreen('estadio')}
              className="py-2.5 px-3 rounded-xl bg-[#596328] hover:bg-[#6c7832] text-white font-bold text-xs shadow transition-all active:scale-98 cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Building className="h-3.5 w-3.5 text-emerald-300" />
              Instalaciones 🏟️
            </button>

            <button
              onClick={onOpenTransfers}
              className="py-2.5 px-3 rounded-xl bg-[#2b5936] hover:bg-[#366f44] text-white font-bold text-xs shadow transition-all active:scale-98 cursor-pointer flex items-center justify-center gap-1.5"
            >
              <ShoppingCart className="h-3.5 w-3.5 text-sky-300" />
              Centro de transfer...
            </button>

            <button
              onClick={() => setShowFanModal(true)}
              className="py-2.5 px-3 rounded-xl bg-[#364273] hover:bg-[#43528f] text-white font-bold text-xs shadow transition-all active:scale-98 cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Heart className="h-3.5 w-3.5 text-rose-300" />
              Fans, Apoya, Manager
            </button>

            <button
              onClick={() => setShowYouthModal(true)}
              className="py-2.5 px-3 rounded-xl bg-[#692d4c] hover:bg-[#82375e] text-white font-bold text-xs shadow transition-all active:scale-98 cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Lightbulb className="h-3.5 w-3.5 text-amber-300" />
              El centro de formación
            </button>

            <button
              onClick={() => showToast('Información y palmarés histórico del club sincronizados.')}
              className="py-2.5 px-3 rounded-xl bg-[#545437] hover:bg-[#696945] text-white font-bold text-xs shadow transition-all active:scale-98 cursor-pointer flex items-center justify-center gap-1.5"
            >
              ✏️ Detalles
            </button>
          </div>

          {/* Historical Honors and Tournament Finishes Table */}
          <div className="rounded-2xl border border-stone-800 bg-[#12121c] overflow-hidden shadow-md">
            <div className="grid grid-cols-12 bg-stone-900/90 px-4 py-2.5 text-[11px] font-black uppercase text-stone-400 tracking-wider border-b border-stone-800">
              <div className="col-span-2">Tem.</div>
              <div className="col-span-10">Asunto</div>
            </div>

            <div className="divide-y divide-stone-800/40">
              {honors.map(h => (
                <div
                  key={h.id}
                  className={`grid grid-cols-12 px-4 py-2.5 items-center text-xs font-bold ${
                    h.colorType === 'champion' ? 'bg-red-900/40 text-red-100' :
                    h.colorType === 'supercup' ? 'bg-purple-900/40 text-purple-100' :
                    h.colorType === 'continental' ? 'bg-amber-900/40 text-amber-100' :
                    'bg-[#192436] text-blue-100'
                  }`}
                >
                  <div className="col-span-2 font-mono text-[11px] opacity-80">{h.seasonYear}</div>
                  <div className="col-span-10 flex items-center gap-2">
                    <span className="text-base">{h.icon}</span>
                    <span className="truncate">{h.title}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Historical League Position Chart (Green dots on field grid) */}
          <div className="rounded-2xl border border-stone-800 bg-[#12121c] p-4 shadow-md space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-xs font-black uppercase text-stone-300">Posición Histórica en Liga</span>
              <span className="text-xs text-stone-400 font-mono">1º a 3º Puesto</span>
            </div>

            <div className="h-44 w-full bg-[#1b432a] rounded-xl border border-emerald-700/60 relative overflow-hidden flex flex-col justify-between p-3">
              {/* Pitch grid lines */}
              <div className="absolute inset-0 grid grid-cols-8 grid-rows-4 pointer-events-none opacity-20 divide-x divide-y divide-white">
                <div></div><div></div><div></div><div></div><div></div><div></div><div></div><div></div>
                <div></div><div></div><div></div><div></div><div></div><div></div><div></div><div></div>
                <div></div><div></div><div></div><div></div><div></div><div></div><div></div><div></div>
                <div></div><div></div><div></div><div></div><div></div><div></div><div></div><div></div>
              </div>

              {/* Y-axis markers (1., 3.) */}
              <div className="flex justify-between text-[11px] text-emerald-200 font-bold z-10">
                <span>1.</span>
                <span>3.</span>
              </div>

              {/* Connected points for positions */}
              <div className="relative h-20 w-full z-10 flex items-center justify-between px-2">
                {historicalPositions.slice(-16).map((hp, idx) => (
                  <div key={idx} className="flex flex-col items-center group relative cursor-pointer">
                    <div
                      className={`w-3 h-3 rounded-full border-2 border-emerald-300 shadow-md ${
                        hp.position === 1 ? 'bg-emerald-400' : hp.position === 2 ? 'bg-amber-400' : 'bg-blue-400'
                      }`}
                    ></div>
                    {/* Tooltip on hover */}
                    <div className="absolute -top-7 hidden group-hover:block bg-stone-900 text-white text-[9px] px-1.5 py-0.5 rounded shadow border border-stone-700 whitespace-nowrap z-20">
                      {hp.seasonYear}: {hp.position}º ({hp.points} pts)
                    </div>
                  </div>
                ))}
              </div>

              {/* Bottom timeline & filter chips */}
              <div className="flex justify-between items-center z-10 pt-1 border-t border-emerald-800/60">
                <div className="flex gap-2 text-[9px] text-emerald-300 font-mono">
                  <span>'10</span>
                  <span>'14</span>
                  <span>'18</span>
                  <span>'22</span>
                  <span>'26</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button className="p-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold shadow">
                    🏆
                  </button>
                  <button className="p-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-bold shadow">
                    📈
                  </button>
                  <button className="p-1 rounded bg-stone-800 hover:bg-stone-700 text-stone-300 text-[10px] font-bold">
                    ◀
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. TAB CONTENT: PLANTILLA */}
      {activeTab === 'plantilla' && (
        <div className="space-y-4 animate-fadeIn">
          {/* Filters & Search Bar */}
          <div className="flex flex-col sm:flex-row gap-2 justify-between">
            {/* Position filter buttons */}
            <div className="flex gap-1 bg-[#12121c] p-1 rounded-xl border border-stone-800 overflow-x-auto">
              {(['TODOS', 'POR', 'DEF', 'MED', 'DEL'] as const).map(pos => (
                <button
                  key={pos}
                  onClick={() => setSquadPosFilter(pos)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                    squadPosFilter === pos ? 'bg-red-600 text-white shadow' : 'text-stone-400 hover:text-white'
                  }`}
                >
                  {pos}
                </button>
              ))}
            </div>

            {/* Search */}
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-500" />
              <input
                type="text"
                placeholder="Buscar futbolista..."
                value={squadSearch}
                onChange={e => setSquadSearch(e.target.value)}
                className="w-full bg-[#12121c] border border-stone-800 rounded-xl py-1.5 pl-9 pr-3 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-red-500"
              />
            </div>
          </div>

          {/* Squad Roster Table / Grid */}
          <div className="rounded-2xl border border-stone-800 bg-[#12121c] overflow-hidden shadow-md">
            <div className="grid grid-cols-12 bg-stone-900/90 px-4 py-2.5 text-[11px] font-black uppercase text-stone-400 tracking-wider border-b border-stone-800">
              <div className="col-span-1 text-center">Pos</div>
              <div className="col-span-6">Jugador</div>
              <div className="col-span-2 text-center">Edad / Media</div>
              <div className="col-span-3 text-right">Valor / Sueldo</div>
            </div>

            <div className="divide-y divide-stone-800/60">
              {filteredSquad.map(player => (
                <div
                  key={player.id}
                  onClick={() => {
                    if (onSelectPlayer) {
                      onSelectPlayer(player);
                    } else {
                      setSelectedPlayerModal(player);
                    }
                  }}
                  className="grid grid-cols-12 px-4 py-2.5 items-center text-xs hover:bg-stone-800/40 transition-colors cursor-pointer group"
                >
                  {/* Position Badge */}
                  <div className="col-span-1 flex justify-center">
                    <span
                      className={`px-1.5 py-0.5 rounded font-black text-[10px] ${
                        player.position === 'POR' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' :
                        player.position === 'DEF' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' :
                        player.position === 'MED' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' :
                        'bg-red-500/20 text-red-400 border border-red-500/30'
                      }`}
                    >
                      {player.position}
                    </span>
                  </div>

                  {/* Player Name & Flag */}
                  <div className="col-span-6 flex items-center gap-2 truncate">
                    <span className="text-base">{player.flag}</span>
                    <div className="truncate">
                      <div className="font-bold text-white group-hover:text-red-400 transition-colors truncate">
                        {player.name}
                      </div>
                      <div className="text-[10px] text-stone-500 truncate">{player.nationality}</div>
                    </div>
                  </div>

                  {/* Age & Rating */}
                  <div className="col-span-2 text-center">
                    <div className="font-mono text-stone-300 text-[11px]">{player.age} años</div>
                    <span
                      className={`inline-block px-1.5 py-0.2 rounded text-[11px] font-black ${
                        player.rating >= 85 ? 'bg-amber-400 text-stone-950' :
                        player.rating >= 75 ? 'bg-emerald-500 text-stone-950' :
                        player.rating >= 65 ? 'bg-blue-500 text-white' :
                        'bg-stone-700 text-stone-200'
                      }`}
                    >
                      {player.rating}
                    </span>
                  </div>

                  {/* Value & Wage */}
                  <div className="col-span-3 text-right">
                    <div className="font-black text-emerald-400">{player.valueFormatted}</div>
                    <div className="text-[10px] text-stone-400 font-mono">{player.wageFormatted}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 5. TAB CONTENT: CALENDARIO */}
      {activeTab === 'calendario' && (
        <div className="space-y-4 animate-fadeIn">
          <div className="rounded-2xl border border-stone-800 bg-[#12121c] p-4 shadow-md">
            <div className="flex justify-between items-center pb-3 border-b border-stone-800">
              <h3 className="font-black text-white text-sm flex items-center gap-2">
                <Calendar className="h-4 w-4 text-red-500" />
                Partidos y Calendario Oficial
              </h3>
              <span className="text-xs text-stone-400 font-mono">{club.leagueName}</span>
            </div>

            <div className="divide-y divide-stone-800/60 mt-3">
              {[1, 2, 3, 4, 5, 6, 7, 8].map(rnd => (
                <div key={rnd} className="py-3 flex items-center justify-between text-xs">
                  <div className="text-stone-400 font-bold font-mono text-[11px]">Jor. {rnd}</div>
                  <div className="flex items-center gap-3 text-center flex-1 justify-center">
                    <span className="font-bold text-white">{club.shortName}</span>
                    <span className="px-2 py-0.5 rounded bg-stone-800 text-stone-300 font-mono font-bold">vs</span>
                    <span className="font-bold text-stone-300">Rival de Liga</span>
                  </div>
                  <div className="text-right text-[11px] text-emerald-400 font-bold">
                    {rnd <= 3 ? 'Finalizado' : 'Próximamente'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 6. BOTTOM TAB NAVIGATION BAR (Matching Screenshots) */}
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-[#0e0e16]/98 border-t border-stone-800 backdrop-blur-md px-2 py-2">
        <div className="max-w-md mx-auto grid grid-cols-4 gap-1">
          <button
            onClick={() => setActiveTab('plantilla')}
            className={`flex flex-col items-center justify-center py-1.5 px-2 rounded-xl transition-all cursor-pointer ${
              activeTab === 'plantilla' ? 'text-amber-400 font-black' : 'text-stone-400 hover:text-white'
            }`}
          >
            <Users className="h-5 w-5 mb-0.5" />
            <span className="text-[11px]">Plantilla</span>
          </button>

          <button
            onClick={() => setActiveTab('finanzas')}
            className={`flex flex-col items-center justify-center py-1.5 px-2 rounded-xl transition-all cursor-pointer ${
              activeTab === 'finanzas' ? 'text-amber-400 font-black' : 'text-stone-400 hover:text-white'
            }`}
          >
            <Wallet className="h-5 w-5 mb-0.5" />
            <span className="text-[11px]">Finanzas</span>
          </button>

          <button
            onClick={() => setActiveTab('informacion')}
            className={`flex flex-col items-center justify-center py-1.5 px-2 rounded-xl transition-all cursor-pointer ${
              activeTab === 'informacion' ? 'text-amber-400 font-black' : 'text-stone-400 hover:text-white'
            }`}
          >
            <Info className="h-5 w-5 mb-0.5" />
            <span className="text-[11px]">Información</span>
          </button>

          <button
            onClick={() => setActiveTab('calendario')}
            className={`flex flex-col items-center justify-center py-1.5 px-2 rounded-xl transition-all cursor-pointer ${
              activeTab === 'calendario' ? 'text-amber-400 font-black' : 'text-stone-400 hover:text-white'
            }`}
          >
            <Calendar className="h-5 w-5 mb-0.5" />
            <span className="text-[11px]">Calendario</span>
          </button>
        </div>
      </div>

      {/* Auxiliary Modals */}
      {showShareholderModal && (
        <ShareholderModal
          club={club}
          onClose={() => setShowShareholderModal(false)}
          onSuccess={showToast}
        />
      )}

      {showDonationModal && (
        <DonationModal
          club={club}
          onClose={() => setShowDonationModal(false)}
          onSuccess={showToast}
        />
      )}

      {showSponsorModal && (
        <SponsorModal
          club={club}
          onClose={() => setShowSponsorModal(false)}
          onSuccess={showToast}
        />
      )}

      {showLegendsModal && (
        <LegendsModal
          club={club}
          onClose={() => setShowLegendsModal(false)}
          onSuccess={showToast}
        />
      )}

      {showYouthModal && (
        <YouthAcademyModal
          club={club}
          onClose={() => setShowYouthModal(false)}
          onSuccess={showToast}
        />
      )}

      {showFanModal && (
        <FanSupportModal
          club={club}
          onClose={() => setShowFanModal(false)}
        />
      )}

      {/* Player Modal when clicking player */}
      {selectedPlayerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-sm rounded-2xl border border-stone-800 bg-[#161624] p-6 text-white shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-2xl">{selectedPlayerModal.flag}</span>
                <div>
                  <h3 className="font-black text-white text-base">{selectedPlayerModal.name}</h3>
                  <div className="text-xs text-stone-400">{selectedPlayerModal.position} • {selectedPlayerModal.nationality}</div>
                </div>
              </div>
              <button onClick={() => setSelectedPlayerModal(null)} className="text-stone-400 hover:text-white">✕</button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="bg-[#1c1c2e] p-3 rounded-xl border border-stone-800">
                <div className="text-[10px] text-stone-400 font-bold uppercase">Media Global</div>
                <div className="text-2xl font-black text-amber-400 mt-1">{selectedPlayerModal.rating}</div>
              </div>
              <div className="bg-[#1c1c2e] p-3 rounded-xl border border-stone-800">
                <div className="text-[10px] text-stone-400 font-bold uppercase">Edad</div>
                <div className="text-2xl font-black text-white mt-1">{selectedPlayerModal.age}</div>
              </div>
              <div className="bg-[#1c1c2e] p-3 rounded-xl border border-stone-800">
                <div className="text-[10px] text-stone-400 font-bold uppercase">Valor Mercado</div>
                <div className="text-sm font-black text-emerald-400 mt-1">{selectedPlayerModal.valueFormatted}</div>
              </div>
              <div className="bg-[#1c1c2e] p-3 rounded-xl border border-stone-800">
                <div className="text-[10px] text-stone-400 font-bold uppercase">Salario Actual</div>
                <div className="text-sm font-black text-stone-200 mt-1">{selectedPlayerModal.wageFormatted}</div>
              </div>
            </div>

            {/* Agent info */}
            {(() => {
              const ag = selectedPlayerModal.agent || getPlayerAgent(selectedPlayerModal);
              return (
                <div className="rounded-xl bg-[#131320] p-3 border border-stone-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="text-[10px] font-black uppercase text-indigo-400 flex items-center gap-1">
                      <Briefcase className="h-3 w-3 text-indigo-400" /> Agente
                    </div>
                    <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full border ${ag.badgeColor}`}>
                      {ag.personalityLabel}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded bg-indigo-700 text-white font-bold text-[10px] flex items-center justify-center">
                        {ag.avatarSeed}
                      </div>
                      <div>
                        <div className="text-xs font-bold text-white">{ag.name}</div>
                        <div className="text-[10px] text-stone-400">{ag.agencyName}</div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {club.id !== selectedClub?.id ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    const p = selectedPlayerModal;
                    setSelectedPlayerModal(null);
                    handleOpenNegotiation(p);
                  }}
                  className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shadow transition-all active:scale-95"
                >
                  Fichar Futbolista
                </button>
                <button
                  onClick={() => {
                    setSelectedPlayerModal(null);
                    if (onOpenTransfers) onOpenTransfers();
                  }}
                  className="py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-xs shadow transition-all active:scale-95"
                >
                  Otear en Mercado
                </button>
              </div>
            ) : (
              <div className="text-center text-xs py-2 bg-stone-900 rounded-xl border border-stone-800 text-emerald-400 font-extrabold">
                ✓ Jugador de tu Plantilla
              </div>
            )}
          </div>
        </div>
      )}

      {/* Help Modal */}
      {showHelpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-md rounded-2xl border border-stone-800 bg-[#161622] p-6 text-white shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-800">
              <h3 className="font-black text-lg text-white flex items-center gap-2">
                <HelpCircle className="h-5 w-5 text-amber-400" />
                Guía de Club y Finanzas Públicas
              </h3>
              <button onClick={() => setShowHelpModal(false)} className="text-stone-400 hover:text-white">✕</button>
            </div>
            <div className="space-y-3 text-xs text-stone-300 leading-relaxed">
              <p>• <strong className="text-white">Finanzas Transparentes:</strong> Todas las cuentas del club son públicas. Revisa sus ingresos de taquilla, derechos de TV, masa salarial y balance neto.</p>
              <p>• <strong className="text-white">Acciones & Donaciones:</strong> Compra participaciones para recibir dividendos anuales o realiza donaciones para potenciar el presupuesto de fichajes.</p>
              <p>• <strong className="text-white">Información & Palmarés:</strong> Explora vitrina de copas, leyendas históricas y gráfico de posiciones en las últimas décadas.</p>
              <p>• <strong className="text-white">Instalaciones:</strong> Accede a la ampliación de estadio, cantera, marketing y centro médico.</p>
            </div>
            <button
              onClick={() => setShowHelpModal(false)}
              className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-500 font-black text-xs text-white"
            >
              Entendido
            </button>
          </div>
        </div>
      )}

      {/* MODAL: DIRECT NEGOCIACIÓN DE TRASPASO */}
      {negotiationPlayer && (
        <div
          id="modal-direct-negotiation"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in"
        >
          <div className="w-full max-w-lg rounded-2xl border border-stone-800 bg-[#14141f] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <div className="flex items-center gap-3">
                <span className="text-3xl">{negotiationPlayer.flag}</span>
                <div>
                  <h3 className="text-base font-black text-white">Negociar Fichaje de {negotiationPlayer.name}</h3>
                  <p className="text-xs text-stone-400">
                    Club Propietario: <strong className="text-stone-200">{negotiationPlayer.clubName}</strong>
                  </p>
                </div>
              </div>
              <button
                onClick={() => setNegotiationPlayer(null)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Representante */}
            {(() => {
              const ag = negotiationPlayer.agent || getPlayerAgent(negotiationPlayer);
              return (
                <div className="rounded-xl bg-[#1a1a2b] p-3 border border-stone-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="text-[10px] font-black uppercase tracking-wider text-indigo-400 flex items-center gap-1.5">
                      <Briefcase className="h-3.5 w-3.5 text-indigo-400" /> Representante
                    </div>
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full border border-indigo-700 text-indigo-300 bg-indigo-950/40">
                      {ag?.personalityLabel || 'Profesional'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-600 to-purple-700 flex items-center justify-center text-white font-black text-[11px]">
                        {ag?.avatarSeed || 'A'}
                      </div>
                      <div>
                        <div className="text-xs font-bold text-white leading-tight">{ag?.name || 'Representante'}</div>
                        <div className="text-[10px] text-stone-400">{ag?.agencyName || 'Agencia Libre'}</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-stone-400 block">Comisión</span>
                      <span className="text-xs font-bold text-indigo-300">{ag?.commissionPct || 5}%</span>
                    </div>
                  </div>

                  <p className="text-[11px] italic text-stone-300 bg-[#12121d] p-2 rounded-lg border border-stone-800/80 flex items-start gap-1.5">
                    <Quote className="w-3.5 h-3.5 text-indigo-400 shrink-0 mt-0.5" />
                    <span>"{ag?.quote || 'Hagamos un trato que beneficie a ambas partes.'}"</span>
                  </p>
                </div>
              );
            })()}

            {/* Negotiation Form */}
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2 bg-[#181824] p-3 rounded-xl border border-stone-800">
                <div>
                  <span className="text-[10px] uppercase font-bold text-stone-400 block">Valor Transfermarkt</span>
                  <span className="text-sm font-black text-emerald-400">{negotiationPlayer.valueFormatted}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-stone-400 block">Precio Estimado</span>
                  <span className="text-sm font-black text-white">{negotiationPlayer.askingPriceFormatted}</span>
                </div>
              </div>

              {/* Oferta de Traspaso */}
              <div className="bg-[#181824] p-3 rounded-xl border border-stone-800 space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-stone-300 font-bold">
                    Monto del Traspaso (USD):
                  </label>
                  <input
                    type="number"
                    value={offerAmount}
                    onChange={(e) => setOfferAmount(Number(e.target.value))}
                    className="w-32 bg-[#10101a] border border-stone-700 rounded-lg px-2 py-1 text-right text-white font-black text-xs focus:border-red-500 focus:outline-none"
                  />
                </div>
                <input
                  type="range"
                  min={Math.round(negotiationPlayer.marketValueUSD * 0.3)}
                  max={Math.round(negotiationPlayer.marketValueUSD * 2.5)}
                  step={1000}
                  value={offerAmount}
                  onChange={(e) => setOfferAmount(Number(e.target.value))}
                  className="w-full accent-red-500"
                />
              </div>

              {/* Sueldo Ofrecido */}
              <div className="bg-[#181824] p-3 rounded-xl border border-stone-800 space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-stone-300 font-bold">
                    Sueldo Mensual Ofrecido (USD):
                  </label>
                  <input
                    type="number"
                    value={offerWage}
                    onChange={(e) => setOfferWage(Number(e.target.value))}
                    className="w-32 bg-[#10101a] border border-stone-700 rounded-lg px-2 py-1 text-right text-white font-black text-xs focus:border-red-500 focus:outline-none"
                  />
                </div>
                <input
                  type="range"
                  min={Math.round(negotiationPlayer.monthlyWageUSD * 0.4)}
                  max={Math.round(negotiationPlayer.monthlyWageUSD * 3.0)}
                  step={50}
                  value={offerWage}
                  onChange={(e) => setOfferWage(Number(e.target.value))}
                  className="w-full accent-red-500"
                />
              </div>

              {/* Cláusula de Rescisión (Opcional) */}
              <div className="bg-[#181824] p-3 rounded-xl border border-stone-800 space-y-2">
                <div className="flex justify-between items-center">
                  <div>
                    <label className="text-stone-300 font-bold block">
                      Cláusula de Rescisión (USD):
                    </label>
                    <span className="text-[10px] text-stone-400">Opcional, en blanco para omitir</span>
                  </div>
                  <input
                    type="number"
                    placeholder="Ej. 1500000"
                    id="input-direct-clause"
                    className="w-40 bg-[#10101a] border border-stone-700 rounded-lg px-2 py-1 text-right text-white font-black text-xs focus:border-red-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Feedback de la negociación */}
              {negotiationResult && (
                <div className={`p-3 rounded-xl border ${
                  negotiationResult.accepted
                    ? 'bg-emerald-950/70 border-emerald-600 text-emerald-200'
                    : 'bg-amber-950/70 border-amber-600 text-amber-200'
                } space-y-1`}>
                  <div className="font-bold flex items-center gap-1.5">
                    {negotiationResult.accepted ? <CheckCircle2 className="h-4 w-4 text-emerald-400" /> : <AlertCircle className="h-4 w-4 text-amber-400" />}
                    {negotiationResult.accepted ? '¡Traspaso Completado!' : 'Negociación en Disputa'}
                  </div>
                  <p className="text-[11px]">{negotiationResult.clubFeedback}</p>
                  <p className="text-[11px]">{negotiationResult.playerFeedback}</p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-800">
              <button
                onClick={() => setNegotiationPlayer(null)}
                className="rounded-xl border border-stone-700 px-4 py-2 text-xs font-bold text-stone-300 hover:bg-stone-800"
              >
                Cerrar
              </button>
              {!negotiationResult?.accepted && (
                <button
                  onClick={handleSubmitOffer}
                  className="rounded-xl bg-red-600 px-4 py-2 text-xs font-black uppercase text-white hover:bg-red-500 shadow-md"
                >
                  Enviar Oferta Formal
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
