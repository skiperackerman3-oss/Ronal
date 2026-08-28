import React, { useState, useMemo, useEffect } from 'react';
import { PageHeader } from '../components/common/PageHeader';
import { 
  Users, 
  Search, 
  SlidersHorizontal, 
  User, 
  X, 
  Plus, 
  ChevronRight, 
  Award, 
  DollarSign, 
  Sparkles,
  TrendingUp,
  ShieldAlert,
  AlertOctagon,
  Activity,
  Calendar,
  Clock,
  FileText,
  AlertTriangle,
  Briefcase,
  Quote,
  ShieldCheck,
  Zap
} from 'lucide-react';
import { useNavigation } from '../context/NavigationContext';
import { Player } from '../types';
import { getCompleteClubRoster, saveClubRoster, scoutPlayerPotential, autoAssignTacticalStarters, calculateDynamicClubRating, calculatePlayerTacticalAttributes } from '../utils/players';
import { calculateTransfermarktPlayer, getLeagueTierLevel } from '../utils/transfermarkt';
import { getStoredPlayerStats } from '../utils/playerStats';
import { formatMoneyAmount } from '../utils/clubService';
import { getItemForCurrentSave } from '../utils/saveManager';
import { ContractRenewalModal } from '../components/club/ContractRenewalModal';
import { LineupTacticsModal } from '../components/club/LineupTacticsModal';
import { getPlayerAgent } from '../utils/agents';
import { ALL_CLUBS } from '../data/clubs';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

export const PlantillaPage: React.FC = () => {
  const { selectedClub, gameRound, seasonYear, tournamentType, deductFromTreasury } = useNavigation();

  // Get full complete roster for selected club
  const allPlayers = useMemo(() => {
    return getCompleteClubRoster(selectedClub);
  }, [selectedClub]);

  // Load player stats records (goals, assists, cards, suspensions, injuries)
  const statsMap = useMemo(() => {
    return getStoredPlayerStats();
  }, [selectedClub.id, gameRound, seasonYear, tournamentType]);

  // Filters & State
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPos, setSelectedPos] = useState<'TODOS' | 'POR' | 'DEF' | 'MED' | 'DEL'>('TODOS');
  const [contractFilter, setContractFilter] = useState<'ALL' | 'EXPIRING' | 'SECURE'>('ALL');
  const [sortBy, setSortBy] = useState<'rating' | 'age' | 'name' | 'pos' | 'goals' | 'contract'>('rating');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [selectedPlayer, setSelectedPlayer] = useState<Player | null>(null);
  const [playerToRenew, setPlayerToRenew] = useState<Player | null>(null);
  const [rosterOverrides, setRosterOverrides] = useState<Record<string, Player>>({});
  
  const [showLineupModal, setShowLineupModal] = useState(false);
  const [toastAlert, setToastAlert] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showPayrollModal, setShowPayrollModal] = useState(false);
  const [payrollLogs, setPayrollLogs] = useState<any[]>([]);

  // New player form state
  const [newName, setNewName] = useState('');
  const [newPos, setNewPos] = useState<'POR' | 'DEF' | 'MED' | 'DEL'>('MED');
  const [newAge, setNewAge] = useState(22);
  const [newRating, setNewRating] = useState(selectedClub.rating || 65);
  const [customPlayers, setCustomPlayers] = useState<Player[]>([]);

  // Venta y Cesión states
  const [playerToSell, setPlayerToSell] = useState<Player | null>(null);
  const [sellOffer, setSellOffer] = useState<{ amount: number, clubName: string } | null>(null);
  
  const [playerToLoan, setPlayerToLoan] = useState<Player | null>(null);
  const [loanOffer, setLoanOffer] = useState<{ wageCoveragePct: number, clubName: string } | null>(null);

  useEffect(() => {
    if (showPayrollModal && selectedClub?.id) {
      try {
        const stored = getItemForCurrentSave(`payroll_logs_${selectedClub.id}`);
        if (stored) {
          setPayrollLogs(JSON.parse(stored));
        }
      } catch (err) {
        console.error(err);
      }
    }
  }, [showPayrollModal, selectedClub?.id]);

  // Combined players list including any user-added custom players & overrides
  const combinedPlayers = useMemo(() => {
    const base = [...allPlayers, ...customPlayers];
    return base.map(p => rosterOverrides[p.id] ? rosterOverrides[p.id] : p);
  }, [allPlayers, customPlayers, rosterOverrides]);

  // Expiring contracts count
  const expiringCount = useMemo(() => {
    return combinedPlayers.filter(p => (p.contractYears || 1) <= 1).length;
  }, [combinedPlayers]);

  // Filtered and sorted players
  const filteredPlayers = useMemo(() => {
    let result = combinedPlayers.filter(player => {
      const matchesSearch = player.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                            player.nationality.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesPos = selectedPos === 'TODOS' || player.position === selectedPos;
      const matchesContract = contractFilter === 'ALL' 
        ? true 
        : contractFilter === 'EXPIRING' 
          ? (player.contractYears || 1) <= 1 
          : (player.contractYears || 1) >= 2;
      return matchesSearch && matchesPos && matchesContract;
    });

    result.sort((a, b) => {
      let comparison = 0;
      if (sortBy === 'rating') {
        comparison = b.rating - a.rating;
      } else if (sortBy === 'goals') {
        const gA = statsMap[a.id]?.goals || 0;
        const gB = statsMap[b.id]?.goals || 0;
        comparison = gB - gA;
      } else if (sortBy === 'contract') {
        comparison = (a.contractYears || 1) - (b.contractYears || 1);
      } else if (sortBy === 'age') {
        comparison = a.age - b.age;
      } else if (sortBy === 'name') {
        comparison = a.name.localeCompare(b.name);
      } else if (sortBy === 'pos') {
        const order = { POR: 1, DEF: 2, MED: 3, DEL: 4 };
        comparison = order[a.position] - order[b.position];
      }
      return sortOrder === 'desc' ? comparison : -comparison;
    });

    return result;
  }, [combinedPlayers, searchTerm, selectedPos, contractFilter, sortBy, sortOrder, statsMap]);

  const startersInFilter = useMemo(() => filteredPlayers.filter(p => p.isStarter), [filteredPlayers]);
  const benchInFilter = useMemo(() => filteredPlayers.filter(p => !p.isStarter), [filteredPlayers]);

  const handleRenewSuccess = (updatedPlayer: Player, signingBonusUSD: number) => {
    setRosterOverrides(prev => ({
      ...prev,
      [updatedPlayer.id]: updatedPlayer
    }));

    if (selectedPlayer && selectedPlayer.id === updatedPlayer.id) {
      setSelectedPlayer(updatedPlayer);
    }

    const newFullRoster = combinedPlayers.map(p => p.id === updatedPlayer.id ? updatedPlayer : p);
    saveClubRoster(selectedClub.id, newFullRoster);

    if (signingBonusUSD > 0) {
      deductFromTreasury(signingBonusUSD, `Prima de renovación de contrato: ${updatedPlayer.name}`);
    }

    setPlayerToRenew(null);
  };

  const handleScoutPlayer = (player: Player) => {
    const scouted = scoutPlayerPotential(player);
    setRosterOverrides(prev => ({
      ...prev,
      [scouted.id]: scouted
    }));
    setSelectedPlayer(scouted);
    const newFullRoster = combinedPlayers.map(p => p.id === scouted.id ? scouted : p);
    saveClubRoster(selectedClub.id, newFullRoster);
    deductFromTreasury(1500, `Honorarios de informe de ojeo: ${player.name}`);
  };

  const handleToggleStarter = (player: Player) => {
    const isCurrentlyStarter = !!player.isStarter;
    const currentStarters = combinedPlayers.filter(p => p.isStarter).length;

    if (!isCurrentlyStarter && currentStarters >= 11) {
      showToast("Ya tienes 11 titulares. Abre 'Alineación' para intercambiar jugadores.");
      setShowLineupModal(true);
      return;
    }

    const updatedPlayer = { ...player, isStarter: !isCurrentlyStarter };
    
    setRosterOverrides(prev => ({
      ...prev,
      [player.id]: updatedPlayer
    }));

    if (selectedPlayer && selectedPlayer.id === player.id) {
      setSelectedPlayer(updatedPlayer);
    }

    const newFullRoster = combinedPlayers.map(p => p.id === player.id ? updatedPlayer : p);
    saveClubRoster(selectedClub.id, newFullRoster);

    showToast(
      !isCurrentlyStarter 
        ? `🛡️ ${player.name} (${player.position}) añadido al XI Titular.`
        : `🔄 ${player.name} pasó al banquillo de suplentes.`
    );
  };

  // Team Statistics
  const totalPlayers = combinedPlayers.length;
  const startersCount = combinedPlayers.filter(p => p.isStarter).length;

  const showToast = (msg: string) => {
    setToastAlert(msg);
    setTimeout(() => setToastAlert(null), 3000);
  };

  const handleAutoPick = () => {
    // Select top 11 balanced by formation 4-4-2 (1 POR, 4 DEF, 4 MED, 2 DEL)
    const newFullRoster = autoAssignTacticalStarters(combinedPlayers, '4-4-2');

    setRosterOverrides(prev => {
      const next = { ...prev };
      newFullRoster.forEach(p => {
        next[p.id] = p;
      });
      return next;
    });

    saveClubRoster(selectedClub.id, newFullRoster);
    
    if (selectedPlayer) {
      const updated = newFullRoster.find(p => p.id === selectedPlayer.id);
      if (updated) setSelectedPlayer(updated);
    }

    showToast('⚡ Once Inicial (11 titulares) optimizado con formación 4-4-2.');
  };

  const handleSaveLineupFromModal = (updatedRoster: Player[]) => {
    setRosterOverrides(prev => {
      const next = { ...prev };
      updatedRoster.forEach(p => {
        next[p.id] = p;
      });
      return next;
    });

    saveClubRoster(selectedClub.id, updatedRoster);

    if (selectedPlayer) {
      const updated = updatedRoster.find(p => p.id === selectedPlayer.id);
      if (updated) setSelectedPlayer(updated);
    }

    showToast('🛡️ Alineación y Once Inicial guardados exitosamente.');
  };

  const starters = combinedPlayers.filter(p => p.isStarter);
  const bench = combinedPlayers.filter(p => !p.isStarter);
  const dynamicClubRating = calculateDynamicClubRating(combinedPlayers);
  const startersAvgRating = starters.length > 0 
    ? Math.round(starters.reduce((acc, p) => acc + p.rating, 0) / starters.length) 
    : dynamicClubRating;
  const benchAvgRating = bench.length > 0 
    ? Math.round(bench.reduce((acc, p) => acc + p.rating, 0) / bench.length) 
    : Math.max(35, dynamicClubRating - 5);

  const playersPOR = combinedPlayers.filter(p => p.position === 'POR');
  const playersDEF = combinedPlayers.filter(p => p.position === 'DEF');
  const playersMED = combinedPlayers.filter(p => p.position === 'MED');
  const playersDEL = combinedPlayers.filter(p => p.position === 'DEL');

  const countPOR = playersPOR.length;
  const countDEF = playersDEF.length;
  const countMED = playersMED.length;
  const countDEL = playersDEL.length;

  const avgRatingPOR = countPOR > 0 ? Math.round(playersPOR.reduce((acc, p) => acc + p.rating, 0) / countPOR) : 0;
  const avgRatingDEF = countDEF > 0 ? Math.round(playersDEF.reduce((acc, p) => acc + p.rating, 0) / countDEF) : 0;
  const avgRatingMED = countMED > 0 ? Math.round(playersMED.reduce((acc, p) => acc + p.rating, 0) / countMED) : 0;
  const avgRatingDEL = countDEL > 0 ? Math.round(playersDEL.reduce((acc, p) => acc + p.rating, 0) / countDEL) : 0;

  const handleAddPlayerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    const tm = calculateTransfermarktPlayer(newRating, selectedClub.leagueId, newAge, newPos);

    const newP: Player = {
      id: `custom_${Date.now()}`,
      name: newName.trim(),
      age: newAge,
      position: newPos,
      rating: newRating,
      valueFormatted: tm.valueFormattedUSD,
      wageFormatted: tm.wageFormatted,
      nationality: selectedClub.country,
      flag: selectedClub.countryFlag
    };

    setCustomPlayers(prev => [newP, ...prev]);
    setNewName('');
    setShowAddModal(false);
  };

  const getPosBadgeClass = (pos: string) => {
    switch (pos) {
      case 'POR':
        return 'bg-emerald-950/80 text-emerald-400 border-emerald-700/60';
      case 'DEF':
        return 'bg-blue-950/80 text-blue-400 border-blue-700/60';
      case 'MED':
        return 'bg-amber-950/80 text-amber-400 border-amber-700/60';
      case 'DEL':
        return 'bg-rose-950/80 text-rose-400 border-rose-700/60';
      default:
        return 'bg-stone-800 text-stone-300 border-stone-700';
    }
  };

  const getRatingBadgeColor = (rating: number) => {
    if (rating >= 85) return 'bg-gradient-to-r from-amber-500 to-amber-300 text-stone-950 font-black shadow-amber-500/30';
    if (rating >= 75) return 'bg-emerald-500 text-stone-950 font-black';
    if (rating >= 65) return 'bg-blue-600 text-white font-bold';
    if (rating >= 55) return 'bg-stone-700 text-stone-200 font-bold';
    return 'bg-stone-800 text-stone-400 font-medium';
  };

  const handleOpenSell = (player: Player) => {
    setPlayerToSell(player);
    const tm = calculateTransfermarktPlayer(player.rating, selectedClub.leagueId, player.age, player.position);
    const tier = getLeagueTierLevel(selectedClub.leagueId);
    
    let minRatio = 0.8;
    let maxRatio = 1.2;

    if (tier === 'tier1') {
        minRatio = 0.9; maxRatio = 1.6; // Much more money moving
    } else if (tier === 'tier2') {
        minRatio = 0.8; maxRatio = 1.4; 
    } else if (tier === 'tier3') {
        minRatio = 0.7; maxRatio = 1.3; 
    } else {
        // Tiers 4, 5, 6 (Central America, Caribbean) get lower offers from foreign clubs
        minRatio = 0.5; maxRatio = 1.0; 
    }

    // Young players (<=22) get a premium across the board
    if (player.age <= 22) {
        maxRatio += 0.3;
        minRatio += 0.1;
    }

    const ratio = minRatio + (Math.random() * (maxRatio - minRatio));
    const amount = Math.round((tm.marketValueUSD || 100000) * ratio);
    
    // Choose a realistic purchasing club
    const otherClubs = ALL_CLUBS.filter(c => c.id !== selectedClub.id);
    let potentialBuyers = otherClubs;
    
    if (tier === 'tier4' || tier === 'tier5' || tier === 'tier6') {
        // They are mostly bought by MLS, Liga MX, or local rivals in CONCACAF
        potentialBuyers = otherClubs.filter(c => ['liga_mx', 'mls', 'costa_rica', 'honduras', 'guatemala', 'el_salvador'].includes(c.leagueId));
    } else if (tier === 'tier1') {
        // Top players are bought by other top clubs
        potentialBuyers = otherClubs.filter(c => ['premier_league', 'la_liga', 'serie_a', 'bundesliga', 'ligue_1', 'saudi_pro'].includes(c.leagueId));
    }
    
    if (potentialBuyers.length === 0) potentialBuyers = otherClubs;
    
    const randomClub = potentialBuyers[Math.floor(Math.random() * potentialBuyers.length)];
    
    setSellOffer({
      amount,
      clubName: randomClub ? randomClub.name : 'Club Extranjero'
    });
  };

  const handleConfirmSell = () => {
    if (!playerToSell || !sellOffer) return;
    
    const newFullRoster = combinedPlayers.filter(p => p.id !== playerToSell.id);
    saveClubRoster(selectedClub.id, newFullRoster);
    
    deductFromTreasury(-sellOffer.amount, `Venta de ${playerToSell.name} al ${sellOffer.clubName}`);
    
    setRosterOverrides(prev => {
        const next = { ...prev };
        delete next[playerToSell.id];
        return next;
    });

    setPlayerToSell(null);
    setSellOffer(null);
    setSelectedPlayer(null); // Close modal
  };

  const handleOpenLoan = (player: Player) => {
    setPlayerToLoan(player);
    
    const tier = getLeagueTierLevel(selectedClub.leagueId);
    let pctOptions = [30, 50, 70, 100];
    
    if (tier === 'tier4' || tier === 'tier5' || tier === 'tier6') {
        // Lower tier clubs usually don't get 100% wage coverage from others in their region
        pctOptions = [10, 20, 30, 50];
    } else if (tier === 'tier1') {
        pctOptions = [50, 70, 100];
    }
    
    const pct = pctOptions[Math.floor(Math.random() * pctOptions.length)];
    
    const otherClubs = ALL_CLUBS.filter(c => c.id !== selectedClub.id);
    let potentialBuyers = otherClubs;
    
    if (tier === 'tier4' || tier === 'tier5' || tier === 'tier6') {
        potentialBuyers = otherClubs.filter(c => ['costa_rica', 'honduras', 'guatemala', 'el_salvador', 'nicaragua', 'panama'].includes(c.leagueId));
    } else if (tier === 'tier1') {
        potentialBuyers = otherClubs.filter(c => ['championship', 'serie_b', 'eredivisie', 'liga_portugal', 'mls'].includes(c.leagueId));
    }
    
    if (potentialBuyers.length === 0) potentialBuyers = otherClubs;
    
    const randomClub = potentialBuyers[Math.floor(Math.random() * potentialBuyers.length)];
    
    setLoanOffer({
      wageCoveragePct: pct,
      clubName: randomClub ? randomClub.name : 'Club Extranjero'
    });
  };

  const handleConfirmLoan = () => {
    if (!playerToLoan || !loanOffer) return;
    
    const updatedPlayer = { ...playerToLoan, isLoanedOut: true, loanedTo: loanOffer.clubName };
    const newFullRoster = combinedPlayers.map(p => p.id === playerToLoan.id ? updatedPlayer : p);
    saveClubRoster(selectedClub.id, newFullRoster);
    
    setRosterOverrides(prev => ({
        ...prev,
        [playerToLoan.id]: updatedPlayer
    }));

    setPlayerToLoan(null);
    setLoanOffer(null);
    setSelectedPlayer(null); // Close modal
  };

  return (
    <div id="screen-plantilla" className="space-y-5 pb-8">
      {/* Header */}
      <PageHeader
        id="plantilla-header"
        title="Plantilla de Jugadores"
        subtitle={`Nómina completa de futbolistas profesionales registrados en ${selectedClub.name}`}
        iconName="Users"
        badgeText={`${totalPlayers} Futbolistas • XI: ${startersAvgRating} OVR • Club: ${dynamicClubRating} OVR`}
        actions={
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            <button
              id="btn-auto-xi"
              onClick={handleAutoPick}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-black uppercase text-white hover:bg-indigo-500 shadow-md shadow-indigo-950 transition-all cursor-pointer"
              title="Alinear automáticamente a los 11 mejores futbolistas según rating"
            >
              <Zap className="h-3.5 w-3.5 fill-current" />
              <span>Auto XI</span>
            </button>
            <button
              id="btn-abrir-alineacion"
              onClick={() => setShowLineupModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-950/80 hover:bg-indigo-900 border border-indigo-500/70 text-indigo-300 hover:text-white transition-all shadow-md cursor-pointer group"
              title="Abrir pizarra táctica y configurar titulares y suplentes"
            >
              <ShieldCheck className="h-4 w-4 text-indigo-400 group-hover:scale-110 transition-transform" />
              <span className="text-[11px] font-black uppercase tracking-wider">
                Alineación: <span className={startersCount === 11 ? 'text-emerald-400 font-black' : 'text-amber-400 font-black'}>{startersCount}/11</span>
              </span>
            </button>
            <button
              onClick={() => setShowPayrollModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-800 px-3 py-2 text-xs font-black uppercase text-white hover:bg-stone-700 shadow-md transition-all cursor-pointer"
            >
              <DollarSign className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Historial</span> Nómina
            </button>
            <button
              id="btn-inscribir-jugador"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-black uppercase text-white hover:bg-red-500 shadow-md shadow-red-950 transition-all cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Inscribir
            </button>
          </div>
        }
      />

      {/* Floating Toast Notification */}
      {toastAlert && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 bg-indigo-600 border border-indigo-400 text-white px-5 py-2.5 rounded-2xl text-xs font-black shadow-2xl shadow-indigo-950/80 flex items-center gap-2 animate-bounce">
          <Sparkles className="w-4 h-4 text-amber-300" />
          <span>{toastAlert}</span>
        </div>
      )}

      {/* Starters Incomplete Warning Banner */}
      {startersCount < 11 && (
        <div className="rounded-2xl bg-gradient-to-r from-indigo-950/90 via-[#15152a] to-indigo-950/90 border border-indigo-500/70 p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-indigo-200 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center shrink-0 text-indigo-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-sm text-white flex items-center gap-2">
                <span>Tu Once Inicial está incompleto ({startersCount}/11 titulares definidos)</span>
              </div>
              <div className="text-xs text-indigo-300/80 mt-0.5">
                Configura los 11 titulares y el banquillo para que el equipo rinda al máximo en cada encuentro.
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleAutoPick}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs uppercase shadow-md transition-all cursor-pointer flex items-center gap-1.5"
            >
              <Zap className="w-3.5 h-3.5 fill-current" />
              Auto XI (4-4-2)
            </button>
            <button
              onClick={() => setShowLineupModal(true)}
              className="px-3.5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-white font-black text-xs uppercase shadow-md transition-all cursor-pointer flex items-center gap-1.5"
            >
              <Users className="w-3.5 h-3.5" />
              Pizarra Táctica
            </button>
          </div>
        </div>
      )}

      {/* Expiring Contracts Banner */}
      {expiringCount > 0 && (
        <div className="rounded-2xl bg-gradient-to-r from-amber-950/70 via-[#1e1910] to-amber-950/70 border border-amber-500/60 p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-amber-200 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center shrink-0 text-amber-400">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-sm text-white flex items-center gap-2">
                <span>⚠️ {expiringCount} {expiringCount === 1 ? 'futbolista tiene' : 'futbolistas tienen'} contrato por vencer este año</span>
              </div>
              <div className="text-xs text-amber-300/80 mt-0.5">
                Renueva sus contratos a tiempo para asegurar su permanencia y evitar que abandonen el club al finalizar la temporada.
              </div>
            </div>
          </div>
          <button
            onClick={() => setContractFilter('EXPIRING')}
            className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs uppercase shadow-md transition-all shrink-0 cursor-pointer flex items-center gap-1.5"
          >
            <Clock className="w-4 h-4" />
            Ver Por Vencer ({expiringCount})
          </button>
        </div>
      )}

      {/* Summary Cards by Position */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <button
          onClick={() => setSelectedPos('TODOS')}
          className={`rounded-2xl p-3.5 border transition-all text-left cursor-pointer ${
            selectedPos === 'TODOS'
              ? 'bg-red-950/40 border-red-500/80 text-white shadow-lg shadow-red-950/30'
              : 'bg-[#14141d] border-stone-800/90 text-stone-300 hover:border-stone-700'
          }`}
        >
          <div className="text-[11px] uppercase tracking-wider font-bold text-stone-400">Total Plantel</div>
          <div className="text-xl font-black text-white mt-1 flex items-baseline gap-1">
            {totalPlayers} <span className="text-xs font-normal text-stone-400">jugadores</span>
          </div>
          <div className="text-[10px] text-stone-400 mt-1 flex items-center gap-1">
            <Sparkles className="h-3 w-3 text-red-400" /> Media: <strong className="text-stone-200">{dynamicClubRating} OVR</strong>
          </div>
        </button>

        <button
          onClick={() => setSelectedPos('POR')}
          className={`rounded-2xl p-3.5 border transition-all text-left cursor-pointer ${
            selectedPos === 'POR'
              ? 'bg-emerald-950/40 border-emerald-500/80 text-white shadow-lg shadow-emerald-950/30'
              : 'bg-[#14141d] border-stone-800/90 text-stone-300 hover:border-stone-700'
          }`}
        >
          <div className="text-[11px] uppercase tracking-wider font-bold text-emerald-400">Porteros</div>
          <div className="text-xl font-black text-white mt-1">{countPOR}</div>
          <div className="text-[10px] text-emerald-400/90 mt-1 font-semibold">🧤 Media: {avgRatingPOR} OVR</div>
        </button>

        <button
          onClick={() => setSelectedPos('DEF')}
          className={`rounded-2xl p-3.5 border transition-all text-left cursor-pointer ${
            selectedPos === 'DEF'
              ? 'bg-blue-950/40 border-blue-500/80 text-white shadow-lg shadow-blue-950/30'
              : 'bg-[#14141d] border-stone-800/90 text-stone-300 hover:border-stone-700'
          }`}
        >
          <div className="text-[11px] uppercase tracking-wider font-bold text-blue-400">Defensas</div>
          <div className="text-xl font-black text-white mt-1">{countDEF}</div>
          <div className="text-[10px] text-blue-400/90 mt-1 font-semibold">🛡️ Media: {avgRatingDEF} OVR</div>
        </button>

        <button
          onClick={() => setSelectedPos('MED')}
          className={`rounded-2xl p-3.5 border transition-all text-left cursor-pointer ${
            selectedPos === 'MED'
              ? 'bg-amber-950/40 border-amber-500/80 text-white shadow-lg shadow-amber-950/30'
              : 'bg-[#14141d] border-stone-800/90 text-stone-300 hover:border-stone-700'
          }`}
        >
          <div className="text-[11px] uppercase tracking-wider font-bold text-amber-400">Mediocampo</div>
          <div className="text-xl font-black text-white mt-1">{countMED}</div>
          <div className="text-[10px] text-amber-400/90 mt-1 font-semibold">⚙️ Media: {avgRatingMED} OVR</div>
        </button>

        <button
          onClick={() => setSelectedPos('DEL')}
          className={`rounded-2xl p-3.5 border transition-all text-left cursor-pointer col-span-2 sm:col-span-1 ${
            selectedPos === 'DEL'
              ? 'bg-rose-950/40 border-rose-500/80 text-white shadow-lg shadow-rose-950/30'
              : 'bg-[#14141d] border-stone-800/90 text-stone-300 hover:border-stone-700'
          }`}
        >
          <div className="text-[11px] uppercase tracking-wider font-bold text-rose-400">Delanteros</div>
          <div className="text-xl font-black text-white mt-1">{countDEL}</div>
          <div className="text-[10px] text-rose-400/90 mt-1 font-semibold">🎯 Media: {avgRatingDEL} OVR</div>
        </button>
      </div>

      {/* Control Bar: Search, Contract Tabs & Sort */}
      <div className="rounded-2xl border border-stone-800 bg-[#14141d] p-4 flex flex-col lg:flex-row gap-3 items-center justify-between">
        {/* Search */}
        <div className="relative w-full lg:w-72">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
          <input
            type="text"
            placeholder="Buscar jugador o país..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full rounded-xl border border-stone-700 bg-[#171722] pl-10 pr-4 py-2 text-xs text-white placeholder-stone-400 focus:outline-none focus:border-red-500 transition-colors"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Contract Filter Tabs */}
        <div className="flex items-center gap-1.5 p-1 bg-stone-900/80 rounded-xl border border-stone-800 text-xs w-full lg:w-auto justify-center">
          <button
            onClick={() => setContractFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg font-bold transition ${
              contractFilter === 'ALL'
                ? 'bg-stone-800 text-white shadow'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            Todos
          </button>
          <button
            onClick={() => setContractFilter('EXPIRING')}
            className={`px-3 py-1.5 rounded-lg font-bold transition flex items-center gap-1 ${
              contractFilter === 'EXPIRING'
                ? 'bg-amber-500 text-stone-950 shadow'
                : 'text-amber-400 hover:bg-amber-950/40'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            Por Vencer ({expiringCount})
          </button>
          <button
            onClick={() => setContractFilter('SECURE')}
            className={`px-3 py-1.5 rounded-lg font-bold transition ${
              contractFilter === 'SECURE'
                ? 'bg-emerald-900/80 text-emerald-300 border border-emerald-700/60 shadow'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            Contrato Seguro
          </button>
        </div>

        {/* Sorting */}
        <div className="flex items-center gap-2 w-full lg:w-auto justify-end">
          <div className="flex items-center gap-1.5 text-xs text-stone-400 mr-1">
            <SlidersHorizontal className="h-3.5 w-3.5 text-stone-400" />
            <span>Ordenar:</span>
          </div>

          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as any)}
            className="rounded-xl border border-stone-700 bg-[#171722] px-3 py-2 text-xs text-stone-200 focus:outline-none focus:border-red-500 cursor-pointer"
          >
            <option value="rating">Media (OVR)</option>
            <option value="contract">Vencimiento Contrato</option>
            <option value="pos">Posición</option>
            <option value="age">Edad</option>
            <option value="name">Nombre</option>
          </select>

          <button
            onClick={() => setSortOrder(prev => (prev === 'desc' ? 'asc' : 'desc'))}
            className="rounded-xl border border-stone-700 bg-[#171722] px-3 py-2 text-xs font-bold text-stone-300 hover:bg-stone-800 transition-colors"
            title="Cambiar orden ascendente/descendente"
          >
            {sortOrder === 'desc' ? '⬇ Mayor' : '⬆ Menor'}
          </button>
        </div>
      </div>

      {/* Players List Table */}
      <div className="rounded-2xl border border-stone-800 bg-[#14141d] overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-stone-800 bg-[#181824] text-[11px] font-black uppercase tracking-wider text-stone-400">
                <th className="py-3 px-4 w-12 text-center" title="Titular en el XI Inicial">Tit</th>
                <th className="py-3 px-4">Jugador</th>
                <th className="py-3 px-4 text-center">Pos</th>
                <th className="py-3 px-4 text-center">OVR</th>
                <th className="py-3 px-4 text-center">Edad</th>
                <th className="py-3 px-4 text-center">Contrato</th>
                <th className="py-3 px-4">Nacionalidad</th>
                <th className="py-3 px-4 text-right">Valor Est.</th>
                <th className="py-3 px-4 text-right">Sueldo / Mes</th>
                <th className="py-3 px-4 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/60 text-xs">
              {filteredPlayers.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-stone-400">
                    <Users className="mx-auto h-8 w-8 text-stone-600 mb-2" />
                    <p className="font-bold text-stone-300">No se encontraron futbolistas con estos filtros.</p>
                    <p className="text-[11px] text-stone-500 mt-1">Prueba borrando la búsqueda o seleccionando "Todos".</p>
                  </td>
                </tr>
              ) : (
                filteredPlayers.map((player) => {
                  const pStat = statsMap[player.id];
                  const isSuspended = pStat?.isSuspended;
                  const isInjured = pStat?.isInjured;
                  const isStarter = !!player.isStarter;

                  return (
                    <tr
                      key={player.id}
                      onClick={() => setSelectedPlayer(player)}
                      className={`transition-colors cursor-pointer group ${
                        isStarter
                          ? 'bg-indigo-950/25 hover:bg-indigo-900/30'
                          : 'hover:bg-[#1c1c2b]'
                      }`}
                    >
                      {/* Starter Toggle */}
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleStarter(player);
                          }}
                          className={`h-7 w-7 rounded-lg border transition-all flex items-center justify-center cursor-pointer ${
                            isStarter
                              ? 'bg-indigo-600 border-indigo-400 text-white shadow-lg shadow-indigo-900/40'
                              : 'border-stone-700 bg-stone-800 text-stone-500 hover:border-indigo-500 hover:text-indigo-400'
                          }`}
                          title={isStarter ? 'Quitar del XI Inicial' : 'Incluir en el XI Inicial'}
                        >
                          <ShieldCheck className={`h-4 w-4 ${isStarter ? 'fill-current' : ''}`} />
                        </button>
                      </td>

                      {/* Name + Avatar + Status Badges */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="relative shrink-0 select-none">
                            {(() => {
                              const progression = player.progressionPercent || 0;
                              const radius = 12;
                              const stroke = 2.5;
                              const circumference = 2 * Math.PI * radius;
                              const strokeDashoffset = circumference - (progression / 100) * circumference;

                              return (
                                <div
                                  className="relative h-8 w-8 flex items-center justify-center bg-[#171722]/60 rounded-full border border-stone-800/40 shadow-inner"
                                  title={`${progression}% de progreso al siguiente nivel (${player.rating + 1} OVR)`}
                                >
                                  <svg className="w-full h-full transform -rotate-90">
                                    <circle
                                      cx="16"
                                      cy="16"
                                      r={radius}
                                      className="stroke-stone-800/60"
                                      strokeWidth={stroke}
                                      fill="transparent"
                                    />
                                    <circle
                                      cx="16"
                                      cy="16"
                                      r={radius}
                                      className="stroke-emerald-400"
                                      strokeWidth={stroke}
                                      fill="transparent"
                                      strokeDasharray={circumference}
                                      strokeDashoffset={strokeDashoffset}
                                      strokeLinecap="round"
                                    />
                                  </svg>
                                  <span className="absolute text-[8px] font-black text-emerald-400 font-mono tracking-tighter">
                                    {progression}%
                                  </span>
                                </div>
                              );
                            })()}
                            {isSuspended && (
                              <span
                                className="absolute -bottom-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-rose-600 text-[8px] font-black text-white ring-2 ring-[#14141d]"
                                title="Suspendido"
                              >
                                🔴
                              </span>
                            )}
                            {isInjured && (
                              <span
                                className="absolute -bottom-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-amber-600 text-[8px] font-black text-white ring-2 ring-[#14141d]"
                                title="Lesionado"
                              >
                                🚑
                              </span>
                            )}
                          </div>
                          <div>
                            <div className="font-black text-white group-hover:text-red-400 transition-colors flex items-center gap-1.5 flex-wrap">
                              <span>{player.name}</span>
                              {isStarter && (
                                <span className="px-1.5 py-0.25 rounded bg-indigo-950 text-indigo-300 border border-indigo-700/60 text-[9px] font-black uppercase">
                                  XI Titular
                                </span>
                              )}
                              {isSuspended && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-950 text-rose-400 border border-rose-800 text-[9px] font-black uppercase">
                                  🔴 Suspendido ({pStat.suspensionRoundsRemaining}j)
                                </span>
                              )}
                              {isInjured && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-950 text-amber-400 border border-amber-800 text-[9px] font-black uppercase">
                                  🚑 Lesionado ({pStat.injuryWeeksRemaining}j)
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-stone-400 flex items-center gap-1.5 flex-wrap mt-0.5">
                              {pStat && pStat.goals > 0 && (
                                <span className="text-amber-400 font-bold">⚽ {pStat.goals} {pStat.goals === 1 ? 'gol' : 'goles'}</span>
                              )}
                              {player.marketInterest && (
                                <span className="px-1 py-0.25 text-[8.5px] rounded bg-emerald-950 text-emerald-300 border border-emerald-800 font-extrabold whitespace-nowrap">
                                  🔍 {player.marketInterest}
                                </span>
                              )}
                              {player.hypeFactor && player.hypeFactor > 1.0 && (
                                <span className="px-1 py-0.25 text-[8.5px] rounded bg-amber-950 text-amber-300 border border-amber-800 font-extrabold whitespace-nowrap">
                                  🔥 Spotlight
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Position */}
                      <td className="py-3 px-4 text-center">
                        <span className={`inline-block px-2.5 py-0.5 rounded-md border text-[10px] font-black tracking-wider uppercase ${getPosBadgeClass(player.position)}`}>
                          {player.position}
                        </span>
                      </td>

                      {/* OVR Rating */}
                      <td className="py-3 px-4 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded-md text-xs font-black ${getRatingBadgeColor(player.rating)}`}>
                          {player.rating}
                        </span>
                      </td>

                      {/* Age */}
                      <td className="py-3 px-4 text-center font-semibold text-stone-300">
                        {player.age} años
                      </td>

                      {/* Contract Duration */}
                      <td className="py-3 px-4 text-center">
                        {player.isLoanedOut ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold bg-indigo-950/80 text-indigo-300 border-indigo-700/80">
                            Cedido
                          </span>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold ${
                              (player.contractYears || 1) <= 1
                                ? 'bg-amber-950/80 text-amber-300 border-amber-700/80 animate-pulse'
                                : 'bg-stone-800/80 text-stone-300 border-stone-700'
                            }`}
                          >
                            <Clock className="w-3 h-3" />
                            {player.contractYears || 1} {(player.contractYears || 1) === 1 ? 'año' : 'años'}
                          </span>
                        )}
                      </td>

                      {/* Nationality */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 text-stone-300 font-medium">
                          <span className="text-sm">{player.flag}</span>
                          <span className="truncate max-w-[110px]">{player.nationality}</span>
                        </div>
                      </td>

                      {/* Value */}
                      <td className="py-3 px-4 text-right font-mono font-black text-emerald-400">
                        {player.valueFormatted}
                      </td>

                      {/* Wage */}
                      <td className="py-3 px-4 text-right font-mono text-stone-200">
                        {player.wageFormatted}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setPlayerToRenew(player);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-950/80 border border-emerald-700/60 hover:bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-emerald-300 hover:text-white transition-colors cursor-pointer"
                            title="Ofrecer renovación de contrato"
                          >
                            <FileText className="h-3 w-3" />
                            <span>Renovar</span>
                          </button>

                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedPlayer(player);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-stone-800 px-2.5 py-1 text-[11px] font-bold text-stone-300 hover:bg-red-600 hover:text-white transition-colors cursor-pointer"
                          >
                            <span>Ficha</span>
                            <ChevronRight className="h-3 w-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Player Detail Modal */}
      {selectedPlayer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-lg rounded-2xl border border-stone-800 bg-[#14141d] p-6 shadow-2xl space-y-5">
            {/* Close Button */}
            <button
              onClick={() => setSelectedPlayer(null)}
              className="absolute right-4 top-4 rounded-xl bg-stone-800/80 p-1.5 text-stone-400 hover:text-white hover:bg-stone-700 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>

            {/* Header / Avatar */}
            <div className="flex items-center gap-4">
              {(() => {
                const progression = selectedPlayer.progressionPercent || 0;
                const radius = 24;
                const stroke = 4;
                const circumference = 2 * Math.PI * radius;
                const strokeDashoffset = circumference - (progression / 100) * circumference;

                return (
                  <div className="relative h-16 w-16 shrink-0 flex items-center justify-center bg-[#171722]/80 rounded-2xl border border-stone-800 shadow-xl" title={`${progression}% de progreso para subir a OVR ${selectedPlayer.rating + 1}`}>
                    <svg className="w-full h-full transform -rotate-90">
                      <circle
                        cx="32"
                        cy="32"
                        r={radius}
                        className="stroke-stone-800/80"
                        strokeWidth={stroke}
                        fill="transparent"
                      />
                      <circle
                        cx="32"
                        cy="32"
                        r={radius}
                        className="stroke-emerald-400"
                        strokeWidth={stroke}
                        fill="transparent"
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeDashoffset}
                        strokeLinecap="round"
                      />
                    </svg>
                    <div className="absolute flex flex-col items-center justify-center leading-none">
                      <span className="text-[8px] font-bold text-stone-400 uppercase tracking-wider mb-0.5">OVR</span>
                      <span className="text-sm font-black text-stone-100">{selectedPlayer.rating}</span>
                      <span className="text-[9px] font-black text-emerald-400 font-mono mt-0.5">+{progression}%</span>
                    </div>
                  </div>
                );
              })()}
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-black text-white">{selectedPlayer.name}</h3>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase border ${getPosBadgeClass(selectedPlayer.position)}`}>
                    {selectedPlayer.position}
                  </span>
                </div>
                <div className="text-xs text-stone-400 mt-0.5 flex items-center gap-2">
                  <span>{selectedPlayer.flag} {selectedPlayer.nationality}</span>
                  <span>•</span>
                  <span>{selectedPlayer.age} años</span>
                </div>
                <div className="text-xs font-bold text-stone-300 mt-1">
                  Perteneciente a: <span className="text-red-400">{selectedClub.name}</span>
                </div>
              </div>
            </div>

            {/* OVR Rating Card & Tactical Attributes */}
            <div className="rounded-xl bg-[#1a1a26] p-4 border border-stone-800/80 flex flex-col space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Nivel de Rendimiento Global</div>
                  <div className="text-xs text-stone-300 mt-0.5">Evolución de los últimos 5 años</div>
                </div>
                <div className={`px-3 py-1.5 rounded-xl text-xl font-black ${getRatingBadgeColor(selectedPlayer.rating)}`}>
                  {selectedPlayer.rating} OVR
                </div>
              </div>
              
              {/* 6 Core Tactical Attributes (FIFA / FM Matrix) */}
              {(() => {
                const tacData = calculatePlayerTacticalAttributes(
                  selectedPlayer.rating, 
                  selectedPlayer.position, 
                  selectedPlayer.age * 13 + selectedPlayer.rating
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

              <div className="h-28 w-full -ml-4">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={(() => {
                    const data = [];
                    const startAge = Math.max(16, selectedPlayer.age - 5);
                    let currentRating = selectedPlayer.rating;
                    for (let age = selectedPlayer.age; age >= startAge; age--) {
                      data.unshift({
                        name: `${age}a`,
                        OVR: Math.max(40, currentRating),
                      });
                      if (age <= 23) currentRating -= Math.floor(Math.random() * 4) + 2; 
                      else if (age <= 29) currentRating -= Math.floor(Math.random() * 2); 
                      else currentRating += Math.floor(Math.random() * 3); 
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

            {/* Financial Details */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#171722] p-3 border border-stone-800">
                <div className="text-[10px] uppercase font-bold text-stone-400 flex items-center gap-1">
                  <DollarSign className="h-3 w-3 text-emerald-400" /> Valor de Mercado
                </div>
                <div className="text-base font-black text-emerald-400 mt-1 font-mono">
                  {selectedPlayer.valueFormatted}
                </div>
              </div>

              <div className="rounded-xl bg-[#171722] p-3 border border-stone-800">
                <div className="text-[10px] uppercase font-bold text-stone-400 flex items-center gap-1">
                  <Award className="h-3 w-3 text-amber-400" /> Salario Mensual
                </div>
                <div className="text-base font-black text-stone-200 mt-1 font-mono">
                  {selectedPlayer.wageFormatted}
                </div>
              </div>

              {/* Release Clause (Cláusula de Rescisión) */}
              <div className="rounded-xl bg-[#171722] p-3 border border-stone-800 col-span-2">
                <div className="text-[10px] uppercase font-bold text-stone-400 flex items-center justify-between">
                  <span className="flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-indigo-400" /> Cláusula de Rescisión
                  </span>
                  <span className="text-[10px] text-indigo-400 font-semibold bg-indigo-950/60 px-2 py-0.5 rounded border border-indigo-800/40">
                    {selectedPlayer.releaseClauseFormatted ? 'Definida' : 'Opcional / Por defecto'}
                  </span>
                </div>
                <div className="text-sm font-black text-indigo-300 mt-1 font-mono">
                  {selectedPlayer.releaseClauseFormatted 
                    ? selectedPlayer.releaseClauseFormatted 
                    : selectedPlayer.releaseClauseUSD 
                      ? formatMoneyAmount(selectedPlayer.releaseClauseUSD, selectedClub.leagueId)
                      : `${formatMoneyAmount(Math.round((calculateTransfermarktPlayer(selectedPlayer.rating, selectedClub.leagueId, selectedPlayer.age, selectedPlayer.position, selectedPlayer.hypeFactor).marketValueUSD || 200000) * 3), selectedClub.leagueId)} (Estándar 3x)`}
                </div>
              </div>

              {/* Contract Status Card */}
              <div className="rounded-xl bg-[#171722] p-3 border border-stone-800 col-span-2 flex items-center justify-between">
                <div>
                  <div className="text-[10px] uppercase font-bold text-stone-400 flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-amber-400" /> Vigencia de Contrato
                  </div>
                  <div className={`text-sm font-black mt-0.5 ${
                    (selectedPlayer.contractYears || 1) <= 1 ? 'text-amber-400' : 'text-emerald-400'
                  }`}>
                    {selectedPlayer.contractYears || 1} {(selectedPlayer.contractYears || 1) === 1 ? 'Año restante (¡Por vencer!)' : 'Años restantes'}
                  </div>
                </div>
                <button
                  onClick={() => {
                    const target = selectedPlayer;
                    setSelectedPlayer(null);
                    setPlayerToRenew(target);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-emerald-950 transition cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Renovar Contrato
                </button>
              </div>

              {/* Monitoreo y Proyección de Mercado */}
              {(selectedPlayer.marketInterest || (selectedPlayer.hypeFactor && selectedPlayer.hypeFactor > 1.0)) && (
                <div className="rounded-xl bg-gradient-to-br from-[#12121e] to-[#1a1329] p-3.5 border border-purple-900/60 col-span-2 space-y-2">
                  <div className="text-[10px] uppercase font-bold text-purple-400 flex items-center gap-1.5">
                    <TrendingUp className="h-3.5 w-3.5 text-purple-400" /> Monitoreo y Proyección de Mercado
                  </div>
                  <div className="flex flex-col gap-2 pt-1">
                    {selectedPlayer.marketInterest && (
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-stone-400">Interés de Compra:</span>
                        <span className="font-extrabold text-emerald-400 bg-emerald-950/60 px-2.5 py-1 rounded border border-emerald-800 text-[11px]">
                          🔍 {selectedPlayer.marketInterest}
                        </span>
                      </div>
                    )}
                    {selectedPlayer.hypeFactor && selectedPlayer.hypeFactor > 1.0 && (
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-stone-400">Factor de Valorización (Spotlight Hype):</span>
                        <span className="font-extrabold text-amber-400 bg-amber-950/60 px-2.5 py-1 rounded border border-amber-800/80 text-[11px] flex items-center gap-1">
                          🔥 x{selectedPlayer.hypeFactor.toFixed(2)} Premium
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Potencial Oculto & Informe de Ojeo */}
              <div className="rounded-xl bg-gradient-to-br from-[#12121f] to-[#1b172a] p-4 border border-amber-900/50 col-span-2 space-y-3 shadow-md">
                <div className="flex items-center justify-between">
                  <div className="text-[10px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-amber-400" /> Potencial & Scouting Report
                  </div>
                  {selectedPlayer.potentialRevealed ? (
                    <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border border-amber-500/40 bg-amber-950/60 text-amber-300">
                      ⭐ Techo: {selectedPlayer.potential || selectedPlayer.rating} OVR
                    </span>
                  ) : (
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full border border-stone-700 bg-stone-900 text-stone-400">
                      🔒 Potencial Oculto
                    </span>
                  )}
                </div>

                {selectedPlayer.potentialRevealed ? (
                  <div className="space-y-2.5 pt-1">
                    {/* Progress Bar from current Rating to Potential */}
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-stone-400">Margen hacia el Techo Deportivo:</span>
                        <span className="font-mono font-bold text-amber-300">
                          {selectedPlayer.rating} / {selectedPlayer.potential || selectedPlayer.rating} OVR
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-stone-900 overflow-hidden border border-stone-800">
                        <div
                          className="h-full bg-gradient-to-r from-emerald-500 via-amber-400 to-amber-500 rounded-full transition-all"
                          style={{
                            width: `${Math.min(100, Math.max(10, ((selectedPlayer.rating - 35) / Math.max(1, ((selectedPlayer.potential || selectedPlayer.rating) - 35))) * 100))}%`
                          }}
                        />
                      </div>
                    </div>

                    <div className="p-3 bg-[#11111a] rounded-lg border border-amber-900/30 text-xs text-stone-200">
                      <p className="font-semibold text-amber-300 mb-1">📋 Dictamen del Ojeador:</p>
                      <p className="text-[11px] text-stone-300 leading-relaxed italic">
                        "{selectedPlayer.scoutingReportSummary || 'Margen de evolución sujeto a actuaciones destacadas.'}"
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div className="p-2.5 rounded-lg bg-stone-900/80 border border-stone-800 text-[11px]">
                        <span className="text-stone-400 block text-[10px] font-bold uppercase">Partidos Destacados</span>
                        <span className="font-mono font-black text-emerald-400 text-xs mt-0.5 block">
                          ⭐ {selectedPlayer.standoutMatchesCount || 0} partidos estelares
                        </span>
                      </div>
                      <div className="p-2.5 rounded-lg bg-stone-900/80 border border-stone-800 text-[11px]">
                        <span className="text-stone-400 block text-[10px] font-bold uppercase">Estado de Desarrollo</span>
                        <span className="font-bold text-amber-400 text-xs mt-0.5 block">
                          {(selectedPlayer.standoutMatchesCount || 0) >= 2 ? '🟢 Progreso Desbloqueado' : '⚠️ Requiere destacar'}
                        </span>
                      </div>
                    </div>

                    <div className="text-[10px] text-stone-400 italic bg-stone-900/40 p-2 rounded border border-stone-800/60">
                      📌 <strong>Regla de Rendimiento:</strong> Los futbolistas solo alcanzarán su potencial máximo si destacan en el campo con regularidad (notas ≥ 7.6, goles, asistencias o figuras del partido). De lo contrario, estancarán su crecimiento.
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 pt-1">
                    <p className="text-xs text-stone-300 leading-relaxed">
                      El potencial máximo de desarrollo de este futbolista se encuentra oculto. Envía a la red de ojeadores para realizar un seguimiento confidencial y descubrir su techo deportivo.
                    </p>
                    <button
                      onClick={() => handleScoutPlayer(selectedPlayer)}
                      className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-stone-950 font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-950/40 transition cursor-pointer"
                    >
                      <Search className="h-4 w-4" />
                      <span>Solicitar Informe de Ojeo ($1,500 USD)</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Player Agent Card */}
              {(() => {
                const ag = selectedPlayer.agent || getPlayerAgent(selectedPlayer);
                return (
                  <div className="rounded-xl bg-[#171724] p-3.5 border border-stone-800 col-span-2 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="text-[10px] font-black uppercase tracking-wider text-indigo-400 flex items-center gap-1.5">
                        <Briefcase className="h-3.5 w-3.5 text-indigo-400" /> Representante del Jugador
                      </div>
                      <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${ag.badgeColor}`}>
                        {ag.personalityLabel}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-600 to-purple-700 flex items-center justify-center text-white font-black text-xs shadow">
                          {ag.avatarSeed}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-white">{ag.name}</div>
                          <div className="text-[11px] text-stone-400">{ag.agencyName}</div>
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-[10px] text-stone-400">Comisión Agencia</div>
                        <div className="text-xs font-bold text-indigo-300">{ag.commissionPct}%</div>
                      </div>
                    </div>

                    <div className="p-2.5 bg-[#101018] rounded-lg border border-stone-800 text-[11px] italic text-stone-300 flex items-start gap-2">
                      <Quote className="w-3.5 h-3.5 text-indigo-400 shrink-0 mt-0.5" />
                      <span>"{ag.quote}"</span>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Tournament Stats & Disciplinary Status */}
            {(() => {
              const pRec = statsMap[selectedPlayer.id];
              return (
                <div className="rounded-xl bg-[#171724] p-3.5 border border-stone-800 space-y-2">
                  <div className="text-[10px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1">
                    <Activity className="h-3.5 w-3.5" /> Estadísticas del Torneo Actual
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-center text-xs">
                    <div className="bg-[#101018] p-2 rounded-lg border border-stone-800">
                      <div className="text-[10px] text-stone-400">Goles ⚽</div>
                      <div className="font-black text-amber-400 text-sm">{pRec?.goals || 0}</div>
                    </div>
                    <div className="bg-[#101018] p-2 rounded-lg border border-stone-800">
                      <div className="text-[10px] text-stone-400">Asist. 🅰️</div>
                      <div className="font-black text-emerald-400 text-sm">{pRec?.assists || 0}</div>
                    </div>
                    <div className="bg-[#101018] p-2 rounded-lg border border-stone-800">
                      <div className="text-[10px] text-stone-400">Amarillas 🟨</div>
                      <div className="font-black text-amber-300 text-sm">{pRec?.yellowCards || 0}</div>
                    </div>
                    <div className="bg-[#101018] p-2 rounded-lg border border-stone-800">
                      <div className="text-[10px] text-stone-400">Rojas 🟥</div>
                      <div className="font-black text-rose-500 text-sm">{pRec?.redCards || 0}</div>
                    </div>
                  </div>

                  {pRec?.isSuspended && (
                    <div className="p-2 rounded-lg bg-rose-950/60 border border-rose-800/80 text-rose-300 text-xs font-bold flex items-center gap-2 mt-1">
                      <AlertOctagon className="h-4 w-4 shrink-0 text-rose-500" />
                      <span>🔴 Suspendido: {pRec.suspensionReason} ({pRec.suspensionRoundsRemaining} jornada/s restante/s)</span>
                    </div>
                  )}

                  {pRec?.isInjured && (
                    <div className="p-2 rounded-lg bg-amber-950/60 border border-amber-800/80 text-amber-300 text-xs font-bold flex items-center gap-2 mt-1">
                      <ShieldAlert className="h-4 w-4 shrink-0 text-amber-500" />
                      <span>🚑 Lesionado: {pRec.injuryName} ({pRec.injuryWeeksRemaining} jornada/s fuera)</span>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Attributes Bars */}
            <div className="space-y-2.5">
              <div className="text-xs font-black uppercase text-stone-300 tracking-wider">
                Desglose de Atributos Tácticos
              </div>

              <div className="space-y-2 text-xs">
                <div>
                  <div className="flex justify-between text-[11px] font-bold text-stone-300 mb-1">
                    <span>Ritmo / Velocidad</span>
                    <span className="text-stone-400">{Math.min(99, selectedPlayer.rating + 2)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-stone-800 overflow-hidden">
                    <div className="h-full bg-red-500 rounded-full" style={{ width: `${Math.min(99, selectedPlayer.rating + 2)}%` }}></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-bold text-stone-300 mb-1">
                    <span>Tiro / Remate</span>
                    <span className="text-stone-400">{Math.min(99, selectedPlayer.position === 'DEL' ? selectedPlayer.rating + 5 : selectedPlayer.rating - 3)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-stone-800 overflow-hidden">
                    <div className="h-full bg-amber-500 rounded-full" style={{ width: `${Math.min(99, selectedPlayer.position === 'DEL' ? selectedPlayer.rating + 5 : selectedPlayer.rating - 3)}%` }}></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-bold text-stone-300 mb-1">
                    <span>Pase y Visión de Juego</span>
                    <span className="text-stone-400">{Math.min(99, selectedPlayer.position === 'MED' ? selectedPlayer.rating + 4 : selectedPlayer.rating)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-stone-800 overflow-hidden">
                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.min(99, selectedPlayer.position === 'MED' ? selectedPlayer.rating + 4 : selectedPlayer.rating)}%` }}></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-bold text-stone-300 mb-1">
                    <span>Defensa / Marca</span>
                    <span className="text-stone-400">{Math.min(99, selectedPlayer.position === 'DEF' ? selectedPlayer.rating + 6 : selectedPlayer.rating - 8)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-stone-800 overflow-hidden">
                    <div className="h-full bg-blue-500 rounded-full" style={{ width: `${Math.min(99, Math.max(10, selectedPlayer.position === 'DEF' ? selectedPlayer.rating + 6 : selectedPlayer.rating - 8))}%` }}></div>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer Action */}
            <div className="pt-2 border-t border-stone-800 flex flex-col gap-2">
              {!selectedPlayer.isLoanedOut && (
                <div className="grid grid-cols-2 gap-2 w-full">
                  <button
                    onClick={() => handleOpenLoan(selectedPlayer)}
                    className="w-full rounded-xl bg-indigo-950/50 hover:bg-indigo-900/50 border border-indigo-800/50 py-2.5 text-xs font-bold text-indigo-300 transition-colors"
                  >
                    Ceder Jugador
                  </button>
                  <button
                    onClick={() => handleOpenSell(selectedPlayer)}
                    className="w-full rounded-xl bg-rose-950/50 hover:bg-rose-900/50 border border-rose-800/50 py-2.5 text-xs font-bold text-rose-300 transition-colors"
                  >
                    Vender (Traspaso)
                  </button>
                </div>
              )}
              <button
                onClick={() => setSelectedPlayer(null)}
                className="w-full rounded-xl bg-stone-800 py-2.5 text-xs font-bold text-white hover:bg-stone-700 transition-colors"
              >
                Cerrar Ficha
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sell Modal */}
      {playerToSell && sellOffer && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-sm rounded-2xl border border-rose-800 bg-[#14141d] p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-black text-white">Oferta de Traspaso</h3>
            <p className="text-sm text-stone-300">
              El club <strong className="text-rose-400">{sellOffer.clubName}</strong> ha hecho una oferta por <strong>{playerToSell.name}</strong>.
            </p>
            <div className="bg-[#1a1a26] p-4 rounded-xl border border-stone-700 text-center">
              <div className="text-[10px] text-stone-400 uppercase font-bold mb-1">Monto Ofertado</div>
              <div className="text-2xl font-black text-emerald-400 font-mono">{formatMoneyAmount(sellOffer.amount, selectedClub.leagueId)}</div>
            </div>
            <p className="text-xs text-stone-400 text-center">
              Si aceptas, el jugador abandonará tu club inmediatamente.
            </p>
            <div className="grid grid-cols-2 gap-3 mt-2">
              <button
                onClick={() => setPlayerToSell(null)}
                className="rounded-xl border border-stone-700 py-2 text-xs font-bold text-stone-300 hover:bg-stone-800 transition"
              >
                Rechazar
              </button>
              <button
                onClick={handleConfirmSell}
                className="rounded-xl bg-rose-600 py-2 text-xs font-bold text-white hover:bg-rose-500 shadow-md shadow-rose-900/50 transition"
              >
                Aceptar Oferta
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Loan Modal */}
      {playerToLoan && loanOffer && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-sm rounded-2xl border border-indigo-800 bg-[#14141d] p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-black text-white">Oferta de Cesión</h3>
            <p className="text-sm text-stone-300">
              El club <strong className="text-indigo-400">{loanOffer.clubName}</strong> quiere la cesión de <strong>{playerToLoan.name}</strong> por 1 año.
            </p>
            <div className="bg-[#1a1a26] p-4 rounded-xl border border-stone-700 text-center">
              <div className="text-[10px] text-stone-400 uppercase font-bold mb-1">Porcentaje de Sueldo a Pagar</div>
              <div className="text-2xl font-black text-emerald-400 font-mono">{loanOffer.wageCoveragePct}%</div>
            </div>
            <p className="text-xs text-stone-400 text-center">
              Ahorrarás este porcentaje de su sueldo durante la cesión.
            </p>
            <div className="grid grid-cols-2 gap-3 mt-2">
              <button
                onClick={() => setPlayerToLoan(null)}
                className="rounded-xl border border-stone-700 py-2 text-xs font-bold text-stone-300 hover:bg-stone-800 transition"
              >
                Rechazar
              </button>
              <button
                onClick={handleConfirmLoan}
                className="rounded-xl bg-indigo-600 py-2 text-xs font-bold text-white hover:bg-indigo-500 shadow-md shadow-indigo-900/50 transition"
              >
                Aceptar Cesión
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Player Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-md rounded-2xl border border-stone-800 bg-[#14141d] p-6 shadow-2xl space-y-4">
            <button
              onClick={() => setShowAddModal(false)}
              className="absolute right-4 top-4 rounded-xl bg-stone-800/80 p-1.5 text-stone-400 hover:text-white hover:bg-stone-700 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-2">
              <Plus className="h-5 w-5 text-red-500" />
              <h3 className="text-base font-black text-white">Inscribir Nuevo Futbolista</h3>
            </div>
            <p className="text-xs text-stone-400">
              Añade un jugador directamente al plantel oficial de <strong className="text-stone-200">{selectedClub.name}</strong>.
            </p>

            <form onSubmit={handleAddPlayerSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-stone-300 mb-1">Nombre Completo del Jugador</label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Carlos Vega, Mateo Ibáñez..."
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  className="w-full rounded-xl border border-stone-700 bg-[#171722] px-3.5 py-2 text-white placeholder-stone-500 focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-stone-300 mb-1">Posición Táctica</label>
                  <select
                    value={newPos}
                    onChange={e => setNewPos(e.target.value as any)}
                    className="w-full rounded-xl border border-stone-700 bg-[#171722] px-3 py-2 text-white focus:outline-none focus:border-red-500"
                  >
                    <option value="POR">POR - Portero</option>
                    <option value="DEF">DEF - Defensa</option>
                    <option value="MED">MED - Centrocampista</option>
                    <option value="DEL">DEL - Delantero</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-stone-300 mb-1">Edad (16 - 40 años)</label>
                  <input
                    type="number"
                    min={16}
                    max={40}
                    value={newAge}
                    onChange={e => setNewAge(parseInt(e.target.value) || 20)}
                    className="w-full rounded-xl border border-stone-700 bg-[#171722] px-3.5 py-2 text-white focus:outline-none focus:border-red-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-stone-300 mb-1">Nivel Global OVR ({newRating})</label>
                <input
                  type="range"
                  min={40}
                  max={95}
                  value={newRating}
                  onChange={e => setNewRating(parseInt(e.target.value))}
                  className="w-full accent-red-600"
                />
                <div className="flex justify-between text-[10px] text-stone-400 mt-1">
                  <span>40 (Semiprof)</span>
                  <span className="font-bold text-red-400">{newRating} OVR</span>
                  <span>95 (Élite)</span>
                </div>
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="w-1/2 rounded-xl bg-stone-800 py-2.5 font-bold text-stone-300 hover:bg-stone-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="w-1/2 rounded-xl bg-red-600 py-2.5 font-black uppercase text-white hover:bg-red-500 shadow-md shadow-red-950"
                >
                  Inscribir
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payroll Log Modal */}
      {showPayrollModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl border border-stone-800 bg-[#14141d] shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-stone-800 flex items-center justify-between bg-[#1a1a24]">
              <div className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-amber-500" />
                <h3 className="text-base font-black text-white">Historial de Pago de Nómina</h3>
              </div>
              <button
                onClick={() => setShowPayrollModal(false)}
                className="rounded-xl bg-stone-800/80 p-1.5 text-stone-400 hover:text-white hover:bg-stone-700 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-5">
              {payrollLogs.length === 0 ? (
                <div className="text-center py-10 text-stone-500 text-sm">
                  <DollarSign className="h-10 w-10 mx-auto mb-3 opacity-20" />
                  Aún no se han registrado pagos de nómina en este club.
                </div>
              ) : (
                <div className="space-y-6">
                  {payrollLogs.map((log, idx) => (
                    <div key={idx} className="rounded-xl border border-stone-800 bg-[#171722] overflow-hidden">
                      <div className="p-3.5 bg-stone-900/50 border-b border-stone-800 flex justify-between items-center">
                        <div className="flex items-center gap-2">
                          <div className="h-6 w-6 rounded bg-amber-900/40 border border-amber-800 flex items-center justify-center">
                            <span className="text-[10px] font-black text-amber-500">J{log.round}</span>
                          </div>
                          <span className="text-sm font-bold text-stone-200">{log.date}</span>
                        </div>
                        <div className="text-sm font-black text-rose-400">
                          Total Pagado: -{formatMoneyAmount(log.totalPaid, selectedClub.leagueId)}
                        </div>
                      </div>
                      <div className="p-0">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-[#101018] text-stone-400">
                            <tr>
                              <th className="py-2 px-4 font-semibold">Jugador</th>
                              <th className="py-2 px-4 font-semibold text-right">Salario Pagado</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-stone-800/50">
                            {log.details && log.details.map((detail: any) => (
                              <tr key={detail.playerId} className="hover:bg-stone-800/30">
                                <td className="py-2.5 px-4 text-stone-300 font-medium">{detail.playerName}</td>
                                <td className="py-2.5 px-4 text-right text-stone-400 font-mono">
                                  {formatMoneyAmount(detail.wageUSD, selectedClub.leagueId)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            
            <div className="p-4 border-t border-stone-800 bg-[#101018] flex justify-end">
              <button
                onClick={() => setShowPayrollModal(false)}
                className="rounded-xl bg-stone-800 px-6 py-2.5 text-xs font-bold text-white hover:bg-stone-700 transition-colors"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Contract Renewal Modal */}
      {playerToRenew && (
        <ContractRenewalModal
          player={playerToRenew}
          club={selectedClub}
          onClose={() => setPlayerToRenew(null)}
          onRenewSuccess={handleRenewSuccess}
        />
      )}

      {/* Lineup & Tactics Modal */}
      {showLineupModal && (
        <LineupTacticsModal
          club={selectedClub}
          roster={combinedPlayers}
          statsMap={statsMap}
          onClose={() => setShowLineupModal(false)}
          onSaveLineup={handleSaveLineupFromModal}
        />
      )}
    </div>
  );
};
