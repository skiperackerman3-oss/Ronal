import React, { useState, useMemo, useEffect } from 'react';
import { PageHeader } from '../components/common/PageHeader';
import {
  ArrowLeftRight,
  Compass,
  FileText,
  Search,
  DollarSign,
  TrendingUp,
  ShieldAlert,
  Sparkles,
  SlidersHorizontal,
  UserCheck,
  CheckCircle2,
  XCircle,
  Clock,
  Coins,
  ChevronRight,
  X,
  AlertCircle,
  Briefcase,
  Quote,
  ShieldCheck,
  Shield,
  UserMinus
} from 'lucide-react';
import { useNavigation } from '../context/NavigationContext';
import { ClubClickable } from '../components/common/ClubClickable';
import { ALL_CLUBS, LEAGUES } from '../data/clubs';
import { getPlayerAgent } from '../utils/agents';
import { formatMoneyAmount } from '../utils/clubService';
import {
  calculatePlayerMarketValue,
  calculateSquadMarketValuation,
  loadGlobalTransferMarketPool,
  evaluateTransferOffer,
  MarketPlayer,
  MarketValuationResult,
  getOrCreateFreeAgentsPool,
  saveFreeAgentsPool,
  getPlayerWageExpectation,
  WageExpectationResult
} from '../services/transferMarketLogic';
import { getCompleteClubRoster, saveClubRoster } from '../utils/players';
import { Player } from '../types';

export const FichajesPage: React.FC = () => {
  const { selectedClub, openModule, deductFromTreasury } = useNavigation();

  // Active Tab
  const [activeTab, setActiveTab] = useState<'market' | 'negotiations' | 'scouting' | 'contracts'>('market');

  // Search & Filter State
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPosition, setSelectedPosition] = useState<string>('ALL');
  const [selectedLeague, setSelectedLeague] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [maxAge, setMaxAge] = useState<number>(38);
  const [minRating, setMinRating] = useState<number>(40);

  // Sorting State for Market List
  const [sortBy, setSortBy] = useState<'value' | 'wage' | null>(null);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Pagination State
  const [currentPage, setCurrentPage] = useState<number>(1);
  const ITEMS_PER_PAGE = 30;

  // Transfer Pool automatically calculated with Transfermarkt logic on data load
  const [marketPlayers, setMarketPlayers] = useState<MarketPlayer[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Selected Player for Details / Negotiation Modal
  const [selectedPlayer, setSelectedPlayer] = useState<MarketPlayer | null>(null);
  const [negotiationPlayer, setNegotiationPlayer] = useState<MarketPlayer | null>(null);

  // Negotiation Form State
  const [offerAmount, setOfferAmount] = useState<number>(0);
  const [offerWage, setOfferWage] = useState<number>(0);
  const [negotiationResult, setNegotiationResult] = useState<{
    accepted: boolean;
    clubFeedback: string;
    playerFeedback: string;
    counterOfferUSD?: number;
  } | null>(null);

  const [isContractSigningPhase, setIsContractSigningPhase] = useState(false);
  const [contractYears, setContractYears] = useState(3);
  const [releaseClause, setReleaseClause] = useState<number>(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Active Ongoing Negotiations in State
  const [activeDeals, setActiveDeals] = useState<{
    id: string;
    player: MarketPlayer;
    bidAmountUSD: number;
    offeredWageUSD: number;
    status: 'pending' | 'accepted' | 'rejected' | 'counter';
    clubFeedback: string;
  }[]>([
    {
      id: 'deal_1',
      player: {
        id: 'mock_deal_1',
        name: 'Carlos ' + 'Morales',
        age: 23,
        position: 'DEL',
        rating: 63,
        valueFormatted: '$220k',
        wageFormatted: '$1.8k / mes',
        nationality: 'Costa Rica',
        flag: '🇨🇷',
        leagueId: 'costarica',
        clubName: 'Santos de Guápiles',
        marketValueEUR: 200000,
        marketValueUSD: 220000,
        valueEURFormatted: '€200k',
        monthlyWageUSD: 1800,
        tier: 'Tier 4 - Élite Centroamérica',
        ageCategory: 'young_talent',
        transferStatus: 'transfer_listed',
        askingPriceUSD: 210000,
        askingPriceFormatted: '$210k',
        interestLevel: 'high'
      },
      bidAmountUSD: 200000,
      offeredWageUSD: 2000,
      status: 'pending',
      clubFeedback: 'Esperando respuesta de la directiva del club costarricense.'
    }
  ]);

  // Load and auto-calculate Transfermarkt prices automatically on mount / club change
  useEffect(() => {
    setIsLoading(true);
    const pool = loadGlobalTransferMarketPool(selectedClub.id);
    setMarketPlayers(pool);
    setIsLoading(false);
  }, [selectedClub.id]);

  // Reset pagination when filters or sort change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedPosition, selectedLeague, selectedStatus, maxAge, minRating, sortBy, sortOrder]);

  // Calculate User Club Squad Market Valuation
  const squadValuation = useMemo(() => {
    return calculateSquadMarketValuation(selectedClub);
  }, [selectedClub]);

  // In-house roster with Transfermarkt calculations
  const clubRosterWithTM = useMemo(() => {
    const rawRoster = getCompleteClubRoster(selectedClub);
    return rawRoster.map(p => {
      const val = calculatePlayerMarketValue(
        p.rating,
        p.age,
        p.position as 'POR' | 'DEF' | 'MED' | 'DEL',
        selectedClub.leagueId
      );
      return {
        ...p,
        valuation: val
      };
    });
  }, [selectedClub]);

  // Filtered Players in Market
  const filteredPlayers = useMemo(() => {
    let result = marketPlayers.filter(p => {
      // Exclude own club
      if (p.clubId === selectedClub.id) return false;

      // Search term
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const matchesName = p.name.toLowerCase().includes(term);
        const matchesClub = (p.clubName || '').toLowerCase().includes(term);
        const matchesNation = (p.nationality || '').toLowerCase().includes(term);
        if (!matchesName && !matchesClub && !matchesNation) return false;
      }

      // Position
      if (selectedPosition !== 'ALL' && p.position !== selectedPosition) return false;

      // League
      if (selectedLeague !== 'ALL' && p.leagueId !== selectedLeague) return false;

      // Status
      if (selectedStatus !== 'ALL' && p.transferStatus !== selectedStatus) return false;

      // Age & Rating
      if (p.age > maxAge) return false;
      if (p.rating < minRating) return false;

      return true;
    });

    if (sortBy === 'value') {
      result.sort((a, b) => {
        const valA = a.marketValueUSD || 0;
        const valB = b.marketValueUSD || 0;
        return sortOrder === 'desc' ? valB - valA : valA - valB;
      });
    } else if (sortBy === 'wage') {
      result.sort((a, b) => {
        const wageA = a.monthlyWageUSD || 0;
        const wageB = b.monthlyWageUSD || 0;
        return sortOrder === 'desc' ? wageB - wageA : wageA - wageB;
      });
    }

    return result;
  }, [marketPlayers, selectedClub.id, searchTerm, selectedPosition, selectedLeague, selectedStatus, maxAge, minRating, sortBy, sortOrder]);

  // Paginated Players
  const totalPages = Math.max(1, Math.ceil(filteredPlayers.length / ITEMS_PER_PAGE));
  const paginatedPlayers = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredPlayers.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredPlayers, currentPage]);

  // Open Negotiation Modal
  const handleOpenNegotiation = (player: MarketPlayer) => {
    setNegotiationPlayer(player);
    setOfferAmount(player.transferStatus === 'free_agent' ? 0 : player.askingPriceUSD);
    setOfferWage(player.monthlyWageUSD);
    setNegotiationResult(null);
  };

  // Handle Sort Toggle
  const handleSort = (field: 'value' | 'wage') => {
    if (sortBy === field) {
      setSortOrder(prev => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
  };

  // Submit Bid
  const handleSubmitOffer = () => {
    if (!negotiationPlayer) return;

    const evaluation = evaluateTransferOffer(negotiationPlayer, offerAmount, offerWage, selectedClub.leagueId);

    setNegotiationResult(evaluation);

    // Record or update deal in active negotiations
    const newDeal = {
      id: `deal_${Date.now()}`,
      player: negotiationPlayer,
      bidAmountUSD: offerAmount,
      offeredWageUSD: offerWage,
      status: (evaluation.accepted ? 'accepted' : evaluation.counterOfferUSD ? 'counter' : 'rejected') as 'accepted' | 'counter' | 'rejected',
      clubFeedback: evaluation.clubFeedback
    };

    setActiveDeals(prev => [newDeal, ...prev.filter(d => d.player.id !== negotiationPlayer.id)]);
  };

  // Confirm Contract Signing
  const handleConfirmSigning = () => {
    if (!negotiationPlayer) return;

    const bidAmt = negotiationPlayer.transferStatus === 'free_agent' ? 0 : offerAmount;
    const desc = negotiationPlayer.transferStatus === 'free_agent'
      ? `Fichaje de ${negotiationPlayer.name} (${negotiationPlayer.position}, Libre)`
      : `Fichaje de ${negotiationPlayer.name} (${negotiationPlayer.position}, ${negotiationPlayer.clubName})`;
    const success = deductFromTreasury(bidAmt, desc);

    if (!success) {
      setNegotiationResult({
        accepted: false,
        clubFeedback: 'Fondo de tesorería insuficiente. No tienes suficiente liquidez para completar el traspaso.',
        playerFeedback: 'El jugador no puede firmar debido a falta de aval financiero del club.'
      });
      setIsContractSigningPhase(false);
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
      const newPlayerObj: Player = {
        id: negotiationPlayer.id,
        name: negotiationPlayer.name,
        position: negotiationPlayer.position,
        rating: negotiationPlayer.rating,
        age: negotiationPlayer.age,
        nationality: negotiationPlayer.nationality,
        flag: negotiationPlayer.flag,
        contractYears: contractYears,
        valueFormatted: formatPrice(negotiationPlayer.marketValueUSD),
        wageFormatted: `${formatPrice(offerWage)} / mes`,
        agent: negotiationPlayer.agent,
        releaseClauseUSD: releaseClause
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
        const formerClub = ALL_CLUBS.find(c => c.id === negotiationPlayer.clubId);
        if (formerClub) {
          const formerRoster = getCompleteClubRoster(formerClub);
          const updatedFormerRoster = formerRoster.filter(p => p.id !== negotiationPlayer.id);
          saveClubRoster(negotiationPlayer.clubId, updatedFormerRoster);
        }
      }

      // 4. Update local market pool state so they disappear
      setMarketPlayers(prev => prev.filter(p => p.id !== negotiationPlayer.id));
    }

    setToastMessage(`¡El contrato de ${negotiationPlayer.name} ha sido firmado y ya es parte de tu plantilla!`);
    setTimeout(() => setToastMessage(null), 5000);

    // Close modal
    setNegotiationPlayer(null);
    setIsContractSigningPhase(false);
  };

  return (
    <div id="screen-fichajes" className="space-y-6 relative">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="absolute top-0 right-0 z-50 mt-4 mr-4 animate-in fade-in slide-in-from-top-2">
          <div className="bg-emerald-950/90 border border-emerald-800/80 text-emerald-200 px-4 py-3 rounded-xl shadow-lg flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            <span className="font-bold text-sm">{toastMessage}</span>
          </div>
        </div>
      )}

      {/* Header */}
      <PageHeader
        id="fichajes-header"
        title="Mercado de Transferencias"
        subtitle={`Dirección deportiva, cotizaciones Transfermarkt, compras y blindajes para ${selectedClub.name}`}
        iconName="ArrowLeftRight"
        badgeText="Ventana de Pases Abierta"
        actions={
          <div className="flex items-center gap-2">
            <button
              id="btn-switch-squad"
              onClick={() => openModule('plantilla')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-700 bg-[#171722] px-3.5 py-2 text-xs font-bold text-stone-200 hover:bg-stone-800 transition"
            >
              <UserCheck className="h-3.5 w-3.5 text-stone-400" />
              Ver Plantel Propio
            </button>
            <button
              id="btn-scout-talents"
              onClick={() => setActiveTab('scouting')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-black uppercase text-white hover:bg-red-500 shadow-md shadow-red-950 transition"
            >
              <Compass className="h-3.5 w-3.5" />
              Ojeo Internacional
            </button>
          </div>
        }
      />

      {/* Financial Barometer & Squad Market Value (Transfermarkt Standard) */}
      <div id="fichajes-financial-barometer" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-stone-800/90 bg-[#14141e] p-4 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">Presupuesto Traspasos</span>
            <DollarSign className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-black text-white">{selectedClub.budgetFormatted}</div>
          <div className="mt-1 text-[11px] font-medium text-emerald-400 flex items-center gap-1">
            <span>Fondos disponibles en caja</span>
          </div>
        </div>

        <div className="rounded-2xl border border-stone-800/90 bg-[#14141e] p-4 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">Masa Salarial Mensual</span>
            <Coins className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-black text-amber-400">{squadValuation.monthlyPayrollFormatted} / mes</div>
          <div className="mt-1 text-[11px] font-medium text-stone-400">
            Límite Fair Play: {selectedClub.wageBudgetFormatted}
          </div>
        </div>

        <div className="rounded-2xl border border-stone-800/90 bg-[#14141e] p-4 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">Valor Plantilla (Transfermarkt)</span>
            <TrendingUp className="h-4 w-4 text-blue-400" />
          </div>
          <div className="mt-2 text-2xl font-black text-blue-400">{squadValuation.totalValueUSDFormatted}</div>
          <div className="mt-1 text-[11px] font-medium text-stone-400">
            {squadValuation.playersCount} futbolistas cotizados
          </div>
        </div>

        <div className="rounded-2xl border border-stone-800/90 bg-[#14141e] p-4 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">Jugador Más Valioso</span>
            <Sparkles className="h-4 w-4 text-purple-400" />
          </div>
          <div className="mt-2 text-base font-black text-white truncate">
            {squadValuation.topValuedPlayer ? squadValuation.topValuedPlayer.name : 'N/A'}
          </div>
          <div className="mt-1 text-[11px] font-bold text-purple-400">
            {squadValuation.topValuedPlayer ? `${squadValuation.topValuedPlayer.position} • OVR ${squadValuation.topValuedPlayer.rating} • ${squadValuation.topValuedPlayer.valueFormatted}` : ''}
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div id="fichajes-tabs" className="flex flex-wrap items-center gap-2 border-b border-stone-800 pb-3">
        <button
          id="tab-market-pool"
          onClick={() => setActiveTab('market')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-black uppercase transition ${
            activeTab === 'market'
              ? 'bg-red-600 text-white shadow-md shadow-red-950'
              : 'bg-[#14141e] text-stone-400 hover:bg-[#1a1a26] hover:text-white'
          }`}
        >
          <Search className="h-3.5 w-3.5" />
          Explorador de Mercado ({filteredPlayers.length})
        </button>

        <button
          id="tab-negotiations"
          onClick={() => setActiveTab('negotiations')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-black uppercase transition ${
            activeTab === 'negotiations'
              ? 'bg-red-600 text-white shadow-md shadow-red-950'
              : 'bg-[#14141e] text-stone-400 hover:bg-[#1a1a26] hover:text-white'
          }`}
        >
          <ArrowLeftRight className="h-3.5 w-3.5" />
          Mesa de Negociaciones ({activeDeals.length})
        </button>

        <button
          id="tab-scouting"
          onClick={() => setActiveTab('scouting')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-black uppercase transition ${
            activeTab === 'scouting'
              ? 'bg-red-600 text-white shadow-md shadow-red-950'
              : 'bg-[#14141e] text-stone-400 hover:bg-[#1a1a26] hover:text-white'
          }`}
        >
          <Compass className="h-3.5 w-3.5" />
          Promesas & Ojeo
        </button>

        <button
          id="tab-contracts"
          onClick={() => setActiveTab('contracts')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-black uppercase transition ${
            activeTab === 'contracts'
              ? 'bg-red-600 text-white shadow-md shadow-red-950'
              : 'bg-[#14141e] text-stone-400 hover:bg-[#1a1a26] hover:text-white'
          }`}
        >
          <FileText className="h-3.5 w-3.5" />
          Blindajes & Contratos ({clubRosterWithTM.length})
        </button>
      </div>

      {/* TAB 1: EXPLORADOR DE MERCADO CON METODOLOGÍA TRANSFERMARKT */}
      {activeTab === 'market' && (
        <div id="market-explorer-section" className="space-y-4">
          {/* Filter Bar */}
          <div id="filter-bar" className="rounded-2xl border border-stone-800 bg-[#12121a] p-4 shadow-sm space-y-3">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              {/* Search input */}
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
                <input
                  id="input-market-search"
                  type="text"
                  placeholder="Buscar jugador, club o nacionalidad..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full rounded-xl border border-stone-700/80 bg-[#171722] pl-10 pr-4 py-2 text-xs font-medium text-white placeholder-stone-500 focus:border-red-500 focus:outline-none"
                />
              </div>

              {/* Position Filter */}
              <div className="flex items-center gap-1 overflow-x-auto pb-1 md:pb-0">
                {['ALL', 'POR', 'DEF', 'MED', 'DEL'].map(pos => (
                  <button
                    key={pos}
                    id={`filter-pos-${pos}`}
                    onClick={() => setSelectedPosition(pos)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      selectedPosition === pos
                        ? 'bg-stone-100 text-stone-900'
                        : 'bg-[#181824] text-stone-400 hover:text-white'
                    }`}
                  >
                    {pos === 'ALL' ? 'Todas Pos.' : pos}
                  </button>
                ))}
              </div>
            </div>

            {/* Sub-Filters: League, Status, Age, Rating */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 pt-2 border-t border-stone-800/80 text-xs">
              <div>
                <label className="text-[10px] font-bold uppercase text-stone-400 block mb-1">Liga de Origen</label>
                <select
                  id="select-league-filter"
                  value={selectedLeague}
                  onChange={(e) => setSelectedLeague(e.target.value)}
                  className="w-full rounded-lg border border-stone-700 bg-[#181824] px-2 py-1.5 text-xs text-white focus:outline-none focus:border-red-500"
                >
                  <option value="ALL">Todas las Ligas</option>
                  <option value="free_agents">🆓 Agentes Libres</option>
                  {LEAGUES.map(l => (
                    <option key={l.id} value={l.id}>{l.name} ({l.country})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-stone-400 block mb-1">Estado de Fichaje</label>
                <select
                  id="select-status-filter"
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="w-full rounded-lg border border-stone-700 bg-[#181824] px-2 py-1.5 text-xs text-white focus:outline-none focus:border-red-500"
                >
                  <option value="ALL">Todos los Estados</option>
                  <option value="transfer_listed">🏷️ Transferible / En Venta</option>
                  <option value="loan_listed">🔄 Cedible / Préstamo</option>
                  <option value="key_player">⭐ Titular Clave</option>
                  <option value="free_agent">🆓 Agentes Libres</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-stone-400 block mb-1">Edad Máxima ({maxAge} años)</label>
                <input
                  id="slider-max-age"
                  type="range"
                  min="16"
                  max="38"
                  value={maxAge}
                  onChange={(e) => setMaxAge(Number(e.target.value))}
                  className="w-full accent-red-500"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-stone-400 block mb-1">Rating Mínimo ({minRating} OVR)</label>
                <input
                  id="slider-min-rating"
                  type="range"
                  min="40"
                  max="85"
                  value={minRating}
                  onChange={(e) => setMinRating(Number(e.target.value))}
                  className="w-full accent-red-500"
                />
              </div>
            </div>
          </div>

          {/* Results Table */}
          <div className="rounded-2xl border border-stone-800 bg-[#12121a] overflow-hidden shadow-md">
            <div className="px-4 py-3 bg-[#151520] border-b border-stone-800 flex items-center justify-between text-xs">
              <span className="font-bold text-stone-300">
                Mostrando <strong className="text-white">{filteredPlayers.length}</strong> futbolistas con algoritmo Transfermarkt
              </span>
              <span className="text-stone-400 text-[11px]">
                Precios automáticos sincronizados por OVR, Edad, Posición y Tier
              </span>
            </div>

            {filteredPlayers.length === 0 ? (
              <div className="p-12 text-center text-stone-500">
                <Search className="mx-auto h-8 w-8 mb-2 opacity-50" />
                <p className="font-bold text-sm text-stone-300">No se encontraron futbolistas con estos filtros</p>
                <p className="text-xs mt-1">Prueba ampliando los rangos de edad, rating o seleccionando otra liga.</p>
              </div>
            ) : (
              <div className="flex flex-col">
                <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-stone-800 bg-[#0f0f17] text-[10px] font-black uppercase text-stone-400">
                    <tr>
                      <th className="py-3 px-4">Jugador</th>
                      <th className="py-3 px-3">Posición</th>
                      <th className="py-3 px-3">Edad</th>
                      <th className="py-3 px-3 text-center">Nivel OVR</th>
                      <th className="py-3 px-4">Club / Liga</th>
                      <th 
                        className="py-3 px-4 cursor-pointer hover:bg-[#161622] transition-colors select-none group/th"
                        onClick={() => handleSort('value')}
                        title="Ordenar por Valor de Mercado"
                      >
                        <div className="flex items-center gap-1">
                          <span>Valor Transfermarkt</span>
                          <span className={`text-[10px] transition-colors duration-150 ${sortBy === 'value' ? 'text-red-400 font-bold' : 'text-stone-600 group-hover/th:text-stone-400'}`}>
                            {sortBy === 'value' ? (sortOrder === 'desc' ? '▼' : '▲') : '⇅'}
                          </span>
                        </div>
                      </th>
                      <th 
                        className="py-3 px-3 cursor-pointer hover:bg-[#161622] transition-colors select-none group/th"
                        onClick={() => handleSort('wage')}
                        title="Ordenar por Sueldo Mensual"
                      >
                        <div className="flex items-center gap-1">
                          <span>Sueldo Estimado</span>
                          <span className={`text-[10px] transition-colors duration-150 ${sortBy === 'wage' ? 'text-red-400 font-bold' : 'text-stone-600 group-hover/th:text-stone-400'}`}>
                            {sortBy === 'wage' ? (sortOrder === 'desc' ? '▼' : '▲') : '⇅'}
                          </span>
                        </div>
                      </th>
                      <th className="py-3 px-4">Estado / Precio</th>
                      <th className="py-3 px-4 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-800/60">
                    {paginatedPlayers.map((player) => {
                      const isWonderkid = player.ageCategory === 'wonderkid';
                      const isPrime = player.ageCategory === 'prime';

                      return (
                        <tr
                          key={player.id}
                          id={`row-player-${player.id}`}
                          className="hover:bg-[#181826] transition group"
                        >
                          {/* Name & Nationality */}
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <span className="text-base">{player.flag}</span>
                              <div>
                                <div className="font-bold text-white group-hover:text-red-400 transition flex items-center gap-1.5">
                                  {player.name}
                                  {isWonderkid && (
                                    <span className="rounded bg-purple-900/60 border border-purple-500/40 px-1 py-0.2 text-[9px] font-bold text-purple-300">
                                      Joya
                                    </span>
                                  )}
                                  {isPrime && (
                                    <span className="rounded bg-blue-900/60 border border-blue-500/40 px-1 py-0.2 text-[9px] font-bold text-blue-300">
                                      Prime
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-stone-400">{player.nationality}</div>
                              </div>
                            </div>
                          </td>

                          {/* Position */}
                          <td className="py-3 px-3">
                            <span className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-black ${
                              player.position === 'DEL' ? 'bg-red-950 text-red-400 border border-red-800/60' :
                              player.position === 'MED' ? 'bg-amber-950 text-amber-400 border border-amber-800/60' :
                              player.position === 'DEF' ? 'bg-blue-950 text-blue-400 border border-blue-800/60' :
                              'bg-emerald-950 text-emerald-400 border border-emerald-800/60'
                            }`}>
                              {player.position}
                            </span>
                          </td>

                          {/* Age */}
                          <td className="py-3 px-3 text-stone-300 font-medium">
                            {player.age} años
                          </td>

                          {/* OVR Rating */}
                          <td className="py-3 px-3 text-center">
                            <span className={`inline-flex items-center justify-center h-6 w-8 rounded-md font-black text-xs ${
                              player.rating >= 75 ? 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/40' :
                              player.rating >= 65 ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' :
                              player.rating >= 55 ? 'bg-blue-500/20 text-blue-300 border border-blue-500/40' :
                              'bg-stone-700/30 text-stone-400 border border-stone-700'
                            }`}>
                              {player.rating}
                            </span>
                          </td>

                          {/* Club & Country */}
                          <td className="py-3 px-4">
                            <div className="font-bold text-stone-200 truncate max-w-[150px]">
                              {player.clubId || player.clubName ? (
                                <ClubClickable club={player.clubId || player.clubName} showBadge={false}>
                                  <span>{player.clubName || 'Agente Libre'}</span>
                                </ClubClickable>
                              ) : (
                                <span>Agente Libre</span>
                              )}
                            </div>
                            <div className="text-[10px] text-stone-500 truncate max-w-[150px]">
                              {player.transferStatus === 'free_agent' ? 'Sin club (Libre)' : `${player.country} • ${player.tier.split('-')[0].trim()}`}
                            </div>
                          </td>

                          {/* Transfermarkt Valuation */}
                          <td className="py-3 px-4">
                            <div className="font-black text-emerald-400 text-sm">
                              {player.valueFormatted}
                            </div>
                            <div className="text-[10px] text-stone-400 font-mono">
                              {player.valueEURFormatted} (TM)
                            </div>
                          </td>

                          {/* Wage */}
                          <td className="py-3 px-3 text-stone-300 font-medium font-mono">
                            {player.wageFormatted}
                          </td>

                          {/* Status / Asking */}
                          <td className="py-3 px-4">
                            {player.transferStatus === 'free_agent' ? (
                              <div>
                                <span className="inline-block rounded bg-emerald-950/80 border border-emerald-700/60 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                                  Agente Libre
                                </span>
                                <div className="text-[11px] font-black text-emerald-400 mt-0.5">¡Gratis!</div>
                              </div>
                            ) : player.transferStatus === 'transfer_listed' ? (
                              <div>
                                <span className="inline-block rounded bg-red-950/80 border border-red-700/60 px-1.5 py-0.5 text-[10px] font-bold text-red-300">
                                  En Venta
                                </span>
                                <div className="text-[11px] font-bold text-white mt-0.5">{player.askingPriceFormatted}</div>
                              </div>
                            ) : player.transferStatus === 'loan_listed' ? (
                              <div>
                                <span className="inline-block rounded bg-amber-950/80 border border-amber-700/60 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                                  Préstamo
                                </span>
                                <div className="text-[11px] font-bold text-stone-300 mt-0.5">{player.askingPriceFormatted} canon</div>
                              </div>
                            ) : (
                              <div>
                                <span className="inline-block rounded bg-stone-800 px-1.5 py-0.5 text-[10px] font-bold text-stone-400">
                                  Titular Clave
                                </span>
                                <div className="text-[11px] font-medium text-stone-400 mt-0.5">Tasado en {player.askingPriceFormatted}</div>
                              </div>
                            )}
                          </td>

                          {/* Action */}
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                id={`btn-details-${player.id}`}
                                onClick={() => setSelectedPlayer(player)}
                                className="rounded-lg border border-stone-700 bg-[#161622] px-2.5 py-1.5 text-[11px] font-bold text-stone-300 hover:bg-stone-700 transition"
                              >
                                Análisis TM
                              </button>
                              <button
                                id={`btn-bid-${player.id}`}
                                onClick={() => handleOpenNegotiation(player)}
                                className="rounded-lg bg-red-600 px-3 py-1.5 text-[11px] font-black uppercase text-white hover:bg-red-500 shadow-sm transition"
                              >
                                Fichar
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              
              {/* Pagination Controls */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-stone-800 bg-[#151520] px-4 py-3 sm:px-6">
                  <div className="flex flex-1 justify-between sm:hidden">
                    <button
                      onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      className="relative inline-flex items-center rounded-md border border-stone-700 bg-[#1a1a24] px-4 py-2 text-sm font-medium text-stone-300 hover:bg-stone-800 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Anterior
                    </button>
                    <button
                      onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                      className="relative ml-3 inline-flex items-center rounded-md border border-stone-700 bg-[#1a1a24] px-4 py-2 text-sm font-medium text-stone-300 hover:bg-stone-800 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Siguiente
                    </button>
                  </div>
                  <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
                    <div>
                      <p className="text-xs text-stone-400">
                        Mostrando del <span className="font-bold text-white">{((currentPage - 1) * ITEMS_PER_PAGE) + 1}</span> al{' '}
                        <span className="font-bold text-white">
                          {Math.min(currentPage * ITEMS_PER_PAGE, filteredPlayers.length)}
                        </span>{' '}
                        de <span className="font-bold text-white">{filteredPlayers.length}</span> jugadores
                      </p>
                    </div>
                    <div>
                      <nav className="isolate inline-flex -space-x-px rounded-md shadow-sm" aria-label="Pagination">
                        <button
                          onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                          disabled={currentPage === 1}
                          className="relative inline-flex items-center rounded-l-md px-2 py-2 text-stone-400 ring-1 ring-inset ring-stone-700 hover:bg-stone-800 focus:z-20 focus:outline-offset-0 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <span className="sr-only">Anterior</span>
                          <span className="text-xs px-2 font-bold">Anterior</span>
                        </button>
                        
                        <div className="relative inline-flex items-center px-4 py-2 text-xs font-bold text-white ring-1 ring-inset ring-stone-700 bg-stone-800/50">
                          Página {currentPage} de {totalPages}
                        </div>
                        
                        <button
                          onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                          disabled={currentPage === totalPages}
                          className="relative inline-flex items-center rounded-r-md px-2 py-2 text-stone-400 ring-1 ring-inset ring-stone-700 hover:bg-stone-800 focus:z-20 focus:outline-offset-0 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <span className="sr-only">Siguiente</span>
                          <span className="text-xs px-2 font-bold">Siguiente</span>
                        </button>
                      </nav>
                    </div>
                  </div>
                </div>
              )}
            </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: MESA DE NEGOCIACIONES */}
      {activeTab === 'negotiations' && (
        <div id="negotiations-section" className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* Deals list */}
            <div className="lg:col-span-2 space-y-3">
              <h3 className="text-sm font-black uppercase text-stone-300">Ofertas y Traspasos en Trámite</h3>
              {activeDeals.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-stone-800 bg-[#12121a] p-8 text-center text-stone-500">
                  <ArrowLeftRight className="mx-auto h-8 w-8 text-stone-600 mb-2" />
                  <p className="font-bold text-white text-sm">Sin negociaciones activas</p>
                  <p className="text-xs text-stone-400 mt-1">Explora el mercado e inicia una oferta por un futbolista.</p>
                </div>
              ) : (
                activeDeals.map(deal => (
                  <div
                    key={deal.id}
                    id={`deal-card-${deal.id}`}
                    className="rounded-2xl border border-stone-800 bg-[#13131c] p-4 shadow-md space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{deal.player.flag}</span>
                        <div>
                          <h4 className="font-black text-white text-base">{deal.player.name}</h4>
                          <p className="text-xs text-stone-400">
                            {deal.player.position} • {deal.player.age} años • OVR {deal.player.rating} • {deal.player.clubName}
                          </p>
                        </div>
                      </div>

                      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
                        deal.status === 'accepted' ? 'bg-emerald-950 text-emerald-400 border border-emerald-700' :
                        deal.status === 'counter' ? 'bg-amber-950 text-amber-400 border border-amber-700' :
                        deal.status === 'rejected' ? 'bg-red-950 text-red-400 border border-red-700' :
                        'bg-blue-950 text-blue-400 border border-blue-700'
                      }`}>
                        {deal.status === 'accepted' ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
                        {deal.status === 'accepted' ? 'Traspaso Aprobado' :
                         deal.status === 'counter' ? 'Contraoferta Recibida' :
                         deal.status === 'rejected' ? 'Oferta Desestimada' : 'Pendiente'}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#181824] p-3 text-xs">
                      <div>
                        <span className="text-stone-400 text-[10px] uppercase font-bold block">Valor Transfermarkt</span>
                        <span className="font-bold text-emerald-400 text-sm">{deal.player.valueFormatted}</span>
                      </div>
                      <div>
                        <span className="text-stone-400 text-[10px] uppercase font-bold block">Oferta Presentada</span>
                        <span className="font-bold text-white text-sm">${Math.round(deal.bidAmountUSD / 1000)}k</span>
                      </div>
                      <div>
                        <span className="text-stone-400 text-[10px] uppercase font-bold block">Sueldo Ofrecido</span>
                        <span className="font-bold text-amber-400 text-sm">${deal.offeredWageUSD}/mes</span>
                      </div>
                    </div>

                    <div className="rounded-xl border border-stone-800/80 bg-[#101017] p-3 text-xs text-stone-300">
                      <strong className="text-stone-200 block mb-0.5">Respuesta de la Dirección Deportiva:</strong>
                      <p>{deal.clubFeedback}</p>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Rules and Fair Play Sidebar */}
            <div className="space-y-3">
              <h3 className="text-sm font-black uppercase text-stone-300">Protocolo de Fichajes</h3>
              <div className="rounded-2xl border border-stone-800 bg-[#13131c] p-4 space-y-3 text-xs">
                <div className="flex items-start gap-2 text-amber-400">
                  <ShieldAlert className="h-4 w-4 mt-0.5 shrink-0" />
                  <div>
                    <h5 className="font-bold">Metodología Transfermarkt</h5>
                    <p className="text-stone-400 text-[11px] mt-0.5">
                      Los precios de mercado se calculan matemáticamente mediante la curva exponencial de OVR, prima de edad, peso de liga y posición.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2 text-emerald-400 pt-2 border-t border-stone-800">
                  <DollarSign className="h-4 w-4 mt-0.5 shrink-0" />
                  <div>
                    <h5 className="font-bold">Límite Salarial Fair Play</h5>
                    <p className="text-stone-400 text-[11px] mt-0.5">
                      La masa salarial no debe comprometer más del 70% de los ingresos ordinarios del club.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PROMESAS & OSEO (SCOUTING) */}
      {activeTab === 'scouting' && (
        <div id="scouting-section" className="space-y-4">
          <div className="rounded-2xl border border-stone-800 bg-[#12121a] p-4">
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <Compass className="h-5 w-5 text-red-500" />
              Talentos de Proyección en CONCACAF (Curva Sub-21 Transfermarkt)
            </h3>
            <p className="text-xs text-stone-400 mt-1">
              Futbolistas con prima de edad (+50% a +85% en valor de reventa futuro).
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {marketPlayers
              .filter(p => p.age <= 21 && p.clubId !== selectedClub.id)
              .slice(0, 9)
              .map(wonderkid => (
                <div
                  key={wonderkid.id}
                  id={`wonderkid-card-${wonderkid.id}`}
                  className="rounded-2xl border border-purple-900/40 bg-[#13131f] p-4 shadow-lg space-y-3 relative overflow-hidden"
                >
                  <div className="absolute -right-8 -top-8 w-24 h-24 bg-purple-600/10 rounded-full blur-xl pointer-events-none" />
                  
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="text-2xl">{wonderkid.flag}</span>
                      <div>
                        <h4 className="font-black text-white text-sm">{wonderkid.name}</h4>
                        <p className="text-[11px] text-stone-400">{wonderkid.clubName} • {wonderkid.position}</p>
                      </div>
                    </div>
                    <span className="rounded-md bg-purple-950 border border-purple-700/60 px-2 py-0.5 text-[10px] font-black text-purple-300">
                      {wonderkid.age} años
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#171726] p-2.5 text-xs">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-stone-400 block">Rating Actual</span>
                      <span className="font-black text-yellow-400 text-sm">OVR {wonderkid.rating}</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-stone-400 block">Cotización TM</span>
                      <span className="font-black text-emerald-400 text-sm">{wonderkid.valueFormatted}</span>
                    </div>
                  </div>

                  <p className="text-[11px] text-purple-300/80 bg-purple-950/40 p-2 rounded-lg border border-purple-900/30">
                    🌟 Wonderkid: Alta capacidad de plusvalía y rendimiento a mediano plazo.
                  </p>

                  <button
                    id={`btn-scout-bid-${wonderkid.id}`}
                    onClick={() => handleOpenNegotiation(wonderkid)}
                    className="w-full rounded-xl bg-red-600 py-2 text-xs font-black uppercase text-white hover:bg-red-500 transition"
                  >
                    Iniciar Oferta de Traspaso
                  </button>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* TAB 4: BLINDAJES Y CONTRATOS DEL PLANTEL */}
      {activeTab === 'contracts' && (
        <div id="contracts-section" className="space-y-4">
          <div className="rounded-2xl border border-stone-800 bg-[#12121a] p-4">
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <FileText className="h-5 w-5 text-amber-400" />
              Gestión de Contratos y Blindajes de {selectedClub.name}
            </h3>
            <p className="text-xs text-stone-400 mt-1">
              Todos los valores de rescisión y sueldos se rigen por la escala oficial Transfermarkt para la liga {selectedClub.leagueName}.
            </p>
          </div>

          <div className="rounded-2xl border border-stone-800 bg-[#12121a] overflow-hidden shadow-md">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-stone-800 bg-[#0f0f17] text-[10px] font-black uppercase text-stone-400">
                  <tr>
                    <th className="py-3 px-4">Futbolista</th>
                    <th className="py-3 px-3">Posición</th>
                    <th className="py-3 px-3">Edad</th>
                    <th className="py-3 px-3 text-center">Nivel OVR</th>
                    <th className="py-3 px-4">Valor Transfermarkt</th>
                    <th className="py-3 px-3">Sueldo Actual</th>
                    <th className="py-3 px-4">Cláusula de Blindaje</th>
                    <th className="py-3 px-4 text-right">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/60">
                  {clubRosterWithTM.map((p) => {
                    const releaseClause = Math.round(p.valuation.marketValueUSD * 2.2);
                    const releaseFormatted = releaseClause >= 1000000 ? `$${(releaseClause / 1000000).toFixed(2)}M` : `$${Math.round(releaseClause / 1000)}k`;

                    return (
                      <tr key={p.id} className="hover:bg-[#181826] transition">
                        <td className="py-3 px-4">
                          <div className="font-bold text-white">{p.name}</div>
                          <div className="text-[10px] text-stone-400">{p.nationality}</div>
                        </td>
                        <td className="py-3 px-3 font-bold text-stone-300">{p.position}</td>
                        <td className="py-3 px-3 text-stone-400">{p.age} años</td>
                        <td className="py-3 px-3 text-center font-bold text-white">{p.rating}</td>
                        <td className="py-3 px-4 font-black text-emerald-400">{p.valuation.valueFormattedUSD}</td>
                        <td className="py-3 px-3 font-medium text-amber-400 font-mono">{p.valuation.wageFormatted}</td>
                        <td className="py-3 px-4 font-bold text-blue-400 font-mono">{releaseFormatted}</td>
                        <td className="py-3 px-4 text-right">
                          <span className="rounded bg-emerald-950/80 border border-emerald-700/60 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                            Contrato Blindado
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ANÁLISIS DETALLADO TRANSFERMARKT */}
      {selectedPlayer && (
        <div
          id="modal-player-details"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in"
        >
          <div className="w-full max-w-lg rounded-2xl border border-stone-800 bg-[#14141f] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <div className="flex items-center gap-3">
                <span className="text-3xl">{selectedPlayer.flag}</span>
                <div>
                  <h3 className="text-lg font-black text-white">{selectedPlayer.name}</h3>
                  <p className="text-xs text-stone-400">
                    {selectedPlayer.position} • {selectedPlayer.age} años • OVR {selectedPlayer.rating} • {selectedPlayer.clubName}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedPlayer(null)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Breakdown calculation cards */}
            <div className="space-y-2 text-xs">
              <div className="font-bold text-stone-300 uppercase tracking-wider text-[10px]">
                Desglose del Algoritmo Transfermarkt
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-[#1a1a28] p-3 border border-stone-800">
                  <span className="text-stone-400 text-[10px] uppercase font-bold block">Cotización Oficial</span>
                  <span className="text-lg font-black text-emerald-400">{selectedPlayer.valueFormatted}</span>
                  <span className="text-[10px] text-stone-400 block font-mono mt-0.5">{selectedPlayer.valueEURFormatted} EUR</span>
                </div>

                <div className="rounded-xl bg-[#1a1a28] p-3 border border-stone-800">
                  <span className="text-stone-400 text-[10px] uppercase font-bold block">Sueldo Acorde a Mercado</span>
                  <span className="text-lg font-black text-amber-400">{selectedPlayer.wageFormatted}</span>
                  <span className="text-[10px] text-stone-400 block font-mono mt-0.5">${selectedPlayer.monthlyWageUSD} USD/mes</span>
                </div>
              </div>

              <div className="rounded-xl bg-[#181824] p-3 border border-stone-800/80 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-stone-400">Liga & Coeficiente:</span>
                  <span className="font-bold text-white">{selectedPlayer.tier}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-400">Curva de Edad:</span>
                  <span className="font-bold text-purple-300 capitalize">{selectedPlayer.ageCategory.replace('_', ' ')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-400">Posición Táctica:</span>
                  <span className="font-bold text-white">{selectedPlayer.position}</span>
                </div>
                <div className="flex justify-between pt-1 border-t border-stone-800">
                  <span className="text-stone-400 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" /> Cláusula de Rescisión:
                  </span>
                  <span className="font-bold text-indigo-300 font-mono">
                    {formatMoneyAmount(Math.round(selectedPlayer.valueUSD * 3), selectedClub?.leagueId || 'liga_mx')} (Estándar)
                  </span>
                </div>
              </div>

              {/* Player Agent info */}
              {(() => {
                const ag = getPlayerAgent({
                  id: selectedPlayer.id,
                  name: selectedPlayer.name,
                  age: selectedPlayer.age,
                  position: selectedPlayer.position,
                  rating: selectedPlayer.rating,
                  valueFormatted: selectedPlayer.valueFormatted,
                  wageFormatted: selectedPlayer.wageFormatted,
                  nationality: selectedPlayer.nationality,
                  flag: selectedPlayer.flag,
                  contractYears: 2
                });
                return (
                  <div className="rounded-xl bg-[#1a1a2b] p-3 border border-stone-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="text-[10px] font-black uppercase tracking-wider text-indigo-400 flex items-center gap-1.5">
                        <Briefcase className="h-3.5 w-3.5 text-indigo-400" /> Representante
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

                    <p className="text-[11px] italic text-stone-300 bg-[#12121d] p-2 rounded-lg border border-stone-800/80 flex items-start gap-1.5">
                      <Quote className="w-3.5 h-3.5 text-indigo-400 shrink-0 mt-0.5" />
                      <span>"{ag.quote}"</span>
                    </p>
                  </div>
                );
              })()}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-800">
              <button
                onClick={() => setSelectedPlayer(null)}
                className="rounded-xl border border-stone-700 px-4 py-2 text-xs font-bold text-stone-300 hover:bg-stone-800"
              >
                Cerrar
              </button>
              <button
                onClick={() => {
                  const p = selectedPlayer;
                  setSelectedPlayer(null);
                  handleOpenNegotiation(p);
                }}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-black uppercase text-white hover:bg-red-500 shadow-md"
              >
                Realizar Oferta de Fichaje
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: NEGOCIACIÓN DE TRASPASO */}
      {negotiationPlayer && (
        <div
          id="modal-negotiation"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in"
        >
          <div className="w-full max-w-lg rounded-2xl border border-stone-800 bg-[#14141f] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <div className="flex items-center gap-3">
                <span className="text-3xl">{negotiationPlayer.flag}</span>
                <div>
                  <h3 className="text-base font-black text-white">Negociar Traspaso de {negotiationPlayer.name}</h3>
                  <p className="text-xs text-stone-400 flex items-center gap-1 mt-0.5">
                    <span>Club Propietario:</span>
                    <ClubClickable club={negotiationPlayer.clubId || negotiationPlayer.clubName} showBadge={false}>
                      <strong className="text-amber-400 underline cursor-pointer">{negotiationPlayer.clubName}</strong>
                    </ClubClickable>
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

            {/* Negotiation Form or Contract Signing Form */}
            {isContractSigningPhase ? (
              <div className="space-y-4 text-xs">
                <div className="bg-emerald-950/20 border border-emerald-800/50 rounded-xl p-4 text-center space-y-2">
                  <div className="mx-auto w-10 h-10 bg-emerald-900/50 text-emerald-400 rounded-full flex items-center justify-center mb-2">
                    <FileText className="w-5 h-5" />
                  </div>
                  <h4 className="text-emerald-400 font-bold text-sm uppercase">Acuerdo Económico Cerrado</h4>
                  <p className="text-stone-300">
                    El club propietario y el representante han aceptado los términos financieros. Ahora debes formalizar el contrato de <strong>{negotiationPlayer.name}</strong> para inscribirlo en tu plantilla.
                  </p>
                </div>
                
                <div className="bg-[#181824] p-4 rounded-xl border border-stone-800 space-y-4">
                  <div className="flex flex-col gap-2">
                    <label className="text-stone-300 font-bold">Duración del Contrato (Años)</label>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      step={1}
                      value={contractYears}
                      onChange={(e) => setContractYears(Number(e.target.value))}
                      className="w-full accent-emerald-500"
                    />
                    <div className="text-center font-black text-emerald-400 text-sm">
                      {contractYears} {contractYears === 1 ? 'Año' : 'Años'}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 pt-2 border-t border-stone-800/60">
                    <div className="flex justify-between items-center">
                      <label className="text-stone-300 font-bold">Cláusula de Rescisión (USD)</label>
                      <div className="flex items-center gap-1 bg-[#101016] border border-stone-800 rounded px-2 py-1">
                        <span className="text-stone-500 font-mono text-xs">$</span>
                        <input
                          type="number"
                          value={releaseClause}
                          onChange={(e) => setReleaseClause(Number(e.target.value))}
                          className="w-24 bg-transparent outline-none text-right text-stone-200 font-mono text-xs"
                        />
                      </div>
                    </div>
                    <p className="text-[10px] text-stone-400 italic leading-tight">
                      Precio mínimo exigible por el cual otro club puede comprar al jugador sin posibilidad de que rechaces la oferta.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                {/* Visualización de Partes Involucradas */}
                {(() => {
                  const agent = getPlayerAgent(negotiationPlayer as any);
                  const isFreeAgent = negotiationPlayer.transferStatus === 'free_agent';
                  
                  return (
                    <div className="bg-[#101016] border border-stone-800/80 rounded-xl p-3 flex items-center justify-between">
                      {/* Comprador */}
                      <div className="flex flex-col items-center gap-1 w-1/3">
                         <Shield className="w-6 h-6 text-white" />
                         <span className="text-[10px] font-bold text-center text-white leading-tight">{selectedClub.name}</span>
                         <span className="text-[9px] text-stone-500 uppercase font-bold tracking-wider">Comprador</span>
                      </div>

                      {/* Representante */}
                      <div className="flex flex-col items-center gap-1 w-1/3 border-x border-stone-800/50 px-2">
                         <div className="w-6 h-6 rounded-full bg-gradient-to-br from-indigo-600 to-purple-700 flex items-center justify-center text-white font-black text-[9px]">
                           {agent.avatarSeed}
                         </div>
                         <span className="text-[10px] font-bold text-center text-indigo-300 leading-tight truncate w-full" title={agent.name}>{agent.name}</span>
                         <span className={`text-[8px] px-1 rounded-sm border ${agent.badgeColor}`}>
                            {agent.personalityLabel}
                         </span>
                      </div>

                      {/* Vendedor */}
                      <div className="flex flex-col items-center gap-1 w-1/3">
                         {isFreeAgent ? (
                           <>
                             <UserMinus className="w-6 h-6 text-emerald-500" />
                             <span className="text-[10px] font-bold text-center text-emerald-400 leading-tight">Agente Libre</span>
                             <span className="text-[9px] text-stone-500 uppercase font-bold tracking-wider">Sin Club</span>
                           </>
                         ) : (
                           <>
                             <ShieldCheck className="w-6 h-6 text-stone-400" />
                             <span className="text-[10px] font-bold text-center text-stone-300 leading-tight">{negotiationPlayer.clubName}</span>
                             <span className="text-[9px] text-stone-500 uppercase font-bold tracking-wider">Propietario</span>
                           </>
                         )}
                      </div>
                    </div>
                  );
                })()}

                <div className="grid grid-cols-2 gap-2 bg-[#181824] p-3 rounded-xl border border-stone-800">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-stone-400 block">Valor Transfermarkt</span>
                    <span className="text-base font-black text-emerald-400">{negotiationPlayer.valueFormatted}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-stone-400 block">Precio Solicitado</span>
                    <span className="text-base font-black text-white">{negotiationPlayer.askingPriceFormatted}</span>
                  </div>
                </div>

                {negotiationPlayer.transferStatus === 'free_agent' ? (
                  <div className="bg-emerald-950/20 border border-emerald-800/45 rounded-xl p-3 text-center">
                    <span className="text-emerald-400 font-bold block mb-1">¡Jugador Libre!</span>
                    <span className="text-[11px] text-stone-300">Este jugador no tiene club actual. Te incorporará a coste cero de transferencia. Solo debes negociar su contrato salarial.</span>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <div className="flex justify-between items-center">
                      <label className="text-stone-300 font-bold">
                        Monto de Traspaso a Ofertar (USD)
                      </label>
                      <div className="flex items-center gap-1 bg-[#101016] border border-stone-800 rounded px-2 py-1">
                        <span className="text-stone-500 font-mono text-xs">$</span>
                        <input
                          type="number"
                          value={offerAmount}
                          onChange={(e) => setOfferAmount(Number(e.target.value))}
                          className="w-24 bg-transparent outline-none text-right text-stone-200 font-mono text-xs"
                        />
                      </div>
                    </div>
                    <input
                      id="input-bid-amount"
                      type="range"
                      min={Math.round(negotiationPlayer.marketValueUSD * 0.4)}
                      max={Math.round(negotiationPlayer.marketValueUSD * 2.0)}
                      step={1000}
                      value={offerAmount}
                      onChange={(e) => setOfferAmount(Number(e.target.value))}
                      className="w-full accent-red-500"
                    />
                  </div>
                )}

                <div className="flex flex-col gap-2">
                  <div className="flex justify-between items-center">
                    <label className="text-stone-300 font-bold">
                      Sueldo Mensual Ofrecido al Futbolista
                    </label>
                    <div className="flex items-center gap-1 bg-[#101016] border border-stone-800 rounded px-2 py-1">
                      <span className="text-stone-500 font-mono text-xs">$</span>
                      <input
                        type="number"
                        value={offerWage}
                        onChange={(e) => setOfferWage(Number(e.target.value))}
                        className="w-24 bg-transparent outline-none text-right text-stone-200 font-mono text-xs"
                      />
                    </div>
                  </div>
                  <input
                    id="input-bid-wage"
                    type="range"
                    min={Math.round(negotiationPlayer.monthlyWageUSD * 0.5)}
                    max={Math.round(negotiationPlayer.monthlyWageUSD * 3.5)}
                    step={50}
                    value={offerWage}
                    onChange={(e) => setOfferWage(Number(e.target.value))}
                    className="w-full accent-red-500"
                  />
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    onClick={() => {
                      const exp = getPlayerWageExpectation(negotiationPlayer, selectedClub.leagueId);
                      setOfferWage(exp.adjustedExpectedWageUSD);
                      if (negotiationPlayer.transferStatus !== 'free_agent') {
                        setOfferAmount(negotiationPlayer.askingPriceUSD);
                      }
                    }}
                    className="bg-indigo-950/40 hover:bg-indigo-900/60 border border-indigo-800/50 text-indigo-300 rounded px-3 py-1.5 text-[10px] font-bold flex items-center gap-1.5 transition-colors"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Aceptar Exigencias Económicas
                  </button>
                </div>

                {/* Real-time wage expectation comparison feedback */}
                {(() => {
                  const exp = getPlayerWageExpectation(negotiationPlayer, selectedClub.leagueId);
                  const percentOfExpectation = Math.round((offerWage / exp.adjustedExpectedWageUSD) * 100);
                  const agent = getPlayerAgent(negotiationPlayer as any);

                  if (exp.unreachable) {
                    return (
                      <div className="bg-red-950/40 border border-red-800/60 rounded-xl p-3 space-y-2 text-red-200">
                        <div className="font-bold text-red-400 flex items-center gap-1.5">
                          <AlertCircle className="h-4 w-4 shrink-0" />
                          Rechazo Deportivo Seguro
                        </div>
                        <div className="flex gap-2 items-start mt-2 bg-black/20 p-2 rounded-lg border border-red-900/30">
                           <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-600 to-purple-700 flex items-center justify-center text-white font-black text-[10px] shrink-0 mt-0.5">
                             {agent.avatarSeed}
                           </div>
                           <div>
                              <span className="text-[10px] font-bold text-indigo-300 block leading-none mb-1">{agent.name}</span>
                              <p className="text-[11px] text-stone-300 italic">
                                "{exp.unreachableReason}"
                              </p>
                           </div>
                        </div>
                      </div>
                    );
                  }

                  const isAccepted = offerWage >= exp.adjustedExpectedWageUSD * 0.95;

                  return (
                    <div className="bg-[#181826] border border-stone-800 rounded-xl p-3 space-y-2.5">
                      <div className="flex items-center justify-between border-b border-stone-800/60 pb-1.5">
                        <span className="font-bold text-stone-300 text-[11px] uppercase tracking-wider">Expectativas del Jugador</span>
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
                          isAccepted 
                            ? 'bg-emerald-950/60 border border-emerald-700/50 text-emerald-300'
                            : 'bg-amber-950/60 border border-amber-700/50 text-amber-300'
                        }`}>
                          {isAccepted ? 'Sueldo Suficiente' : 'Sueldo Insuficiente'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px]">
                        <div className="flex justify-between text-stone-400">
                          <span>Sueldo Base (Liga Origen):</span>
                          <span className="font-mono text-stone-200">${exp.baseWageUSD}/mes</span>
                        </div>
                        <div className="flex justify-between text-stone-400">
                          <span>Brecha de Liga:</span>
                          <span className="font-mono text-stone-200">
                            {exp.tierGap > 0 ? `+${exp.tierGap} Tiers` : 'Ninguna (0)'}
                          </span>
                        </div>
                        <div className="flex justify-between text-stone-400">
                          <span>Recargo salarial:</span>
                          <span className={`font-mono font-bold ${exp.premiumMultiplier > 1 ? 'text-amber-400' : 'text-stone-300'}`}>
                            {exp.premiumMultiplier.toFixed(1)}x
                          </span>
                        </div>
                        <div className="flex justify-between text-stone-400">
                          <span>Sueldo Mínimo Exigido:</span>
                          <span className="font-mono font-bold text-amber-300">${exp.adjustedExpectedWageUSD}/mes</span>
                        </div>
                      </div>

                      {exp.tierGap > 0 && (
                        <div className="text-[10px] text-stone-400 bg-amber-950/10 border border-amber-900/30 rounded p-1.5 italic">
                          * Al bajar a una liga de menor jerarquía (Tier {exp.destTier} vs Tier {exp.sourceTier}), el jugador exige un incremento de {Math.round((exp.premiumMultiplier - 1) * 100)}% sobre su sueldo base para aceptar el traspaso.
                        </div>
                      )}

                      <div className="flex items-center gap-2 pt-1 border-t border-stone-800/40">
                        <div className="w-full bg-stone-800 rounded-full h-1.5 overflow-hidden">
                          <div 
                            className={`h-full transition-all duration-300 ${isAccepted ? 'bg-emerald-500' : 'bg-amber-500'}`}
                            style={{ width: `${Math.min(percentOfExpectation, 100)}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-mono font-extrabold text-stone-400 shrink-0">{percentOfExpectation}%</span>
                      </div>

                      {/* Chat Bubble from Agent for real-time feedback */}
                      <div className={`flex gap-2 items-start mt-2 p-2 rounded-lg border ${isAccepted ? 'bg-emerald-950/20 border-emerald-900/30' : 'bg-amber-950/20 border-amber-900/30'}`}>
                           <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-600 to-purple-700 flex items-center justify-center text-white font-black text-[10px] shrink-0 mt-0.5">
                             {agent.avatarSeed}
                           </div>
                           <div>
                              <span className="text-[10px] font-bold text-indigo-300 block leading-none mb-1">{agent.name}</span>
                              <p className={`text-[10px] italic ${isAccepted ? 'text-emerald-400' : 'text-amber-400'}`}>
                                {isAccepted 
                                  ? '"La propuesta supera nuestro umbral mínimo. Si el club propietario acepta, mi cliente firmará el contrato."' 
                                  : `"${agent.personality === 'CODICIOSO' ? '¡Es una broma!' : 'Debe mejorar la oferta.'} Aún nos faltan $${exp.adjustedExpectedWageUSD - offerWage}/mes para siquiera considerar sentarnos a negociar."`}
                              </p>
                           </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Feedback if already submitted */}
                {negotiationResult && (
                  <div className={`p-3 rounded-xl border ${
                    negotiationResult.accepted
                      ? 'bg-emerald-950/70 border-emerald-600 text-emerald-200'
                      : 'bg-amber-950/70 border-amber-600 text-amber-200'
                  } space-y-1`}>
                    <div className="font-bold flex items-center gap-1.5">
                      {negotiationResult.accepted ? <CheckCircle2 className="h-4 w-4 text-emerald-400" /> : <AlertCircle className="h-4 w-4 text-amber-400" />}
                      {negotiationResult.accepted ? '¡Acuerdo de Traspaso Alcanzado!' : 'Negociación en Disputa'}
                    </div>
                    <p className="text-[11px]">{negotiationResult.clubFeedback}</p>
                    <p className="text-[11px]">{negotiationResult.playerFeedback}</p>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-800">
              <button
                onClick={() => {
                  setNegotiationPlayer(null);
                  setIsContractSigningPhase(false);
                }}
                className="rounded-xl border border-stone-700 px-4 py-2 text-xs font-bold text-stone-300 hover:bg-stone-800"
              >
                Cancelar
              </button>
              {isContractSigningPhase ? (
                <button
                  onClick={handleConfirmSigning}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-black uppercase text-white hover:bg-emerald-500 shadow-md flex items-center gap-1.5"
                >
                  <FileText className="w-4 h-4" />
                  Firmar Contrato y Pagar Transferencia
                </button>
              ) : negotiationResult?.accepted ? (
                <button
                  onClick={() => {
                    setContractYears(3);
                    setReleaseClause(Math.round(negotiationPlayer.marketValueUSD * 2.5));
                    setIsContractSigningPhase(true);
                  }}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-black uppercase text-white hover:bg-emerald-500 shadow-md flex items-center gap-1.5"
                >
                  <FileText className="w-4 h-4" />
                  Proceder a la Firma
                </button>
              ) : (
                <button
                  id="btn-submit-negotiation"
                  onClick={handleSubmitOffer}
                  className="rounded-xl bg-red-600 px-4 py-2 text-xs font-black uppercase text-white hover:bg-red-500 shadow-md"
                >
                  {negotiationResult ? 'Reenviar Oferta Formal' : 'Enviar Oferta Formal'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
