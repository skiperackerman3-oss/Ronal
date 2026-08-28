import React, { useState, useMemo } from 'react';
import { 
  X, 
  ShieldCheck, 
  Zap, 
  Trash2, 
  Check, 
  Search, 
  Users, 
  ArrowLeftRight, 
  Plus, 
  AlertTriangle,
  Sparkles,
  ChevronDown
} from 'lucide-react';
import { Player, ClubProfile } from '../../types';
import { autoAssignTacticalStarters, calculateDynamicClubRating } from '../../utils/players';

interface LineupTacticsModalProps {
  club: ClubProfile;
  roster: Player[];
  statsMap: Record<string, any>;
  onClose: () => void;
  onSaveLineup: (updatedRoster: Player[]) => void;
}

type FormationType = '4-4-2' | '4-3-3' | '4-2-3-1' | '3-5-2' | '5-3-2' | '5-4-1';

export const LineupTacticsModal: React.FC<LineupTacticsModalProps> = ({
  club,
  roster,
  statsMap,
  onClose,
  onSaveLineup
}) => {
  const [currentRoster, setCurrentRoster] = useState<Player[]>(() => [...roster]);
  const [formation, setFormation] = useState<FormationType>('4-4-2');
  const [activeTab, setActiveTab] = useState<'pitch' | 'list'>('pitch');
  const [selectedSlotPos, setSelectedSlotPos] = useState<'POR' | 'DEF' | 'MED' | 'DEL' | null>(null);
  const [playerToSwap, setPlayerToSwap] = useState<Player | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterPos, setFilterPos] = useState<'TODOS' | 'POR' | 'DEF' | 'MED' | 'DEL'>('TODOS');
  const [notification, setNotification] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 2500);
  };

  const starters = useMemo(() => currentRoster.filter(p => p.isStarter), [currentRoster]);
  const bench = useMemo(() => currentRoster.filter(p => !p.isStarter), [currentRoster]);

  const startersByPos = useMemo(() => {
    return {
      POR: starters.filter(p => p.position === 'POR'),
      DEF: starters.filter(p => p.position === 'DEF'),
      MED: starters.filter(p => p.position === 'MED'),
      DEL: starters.filter(p => p.position === 'DEL')
    };
  }, [starters]);

  const avgStartersRating = useMemo(() => {
    if (starters.length === 0) return 0;
    return Math.round(starters.reduce((sum, p) => sum + p.rating, 0) / starters.length);
  }, [starters]);

  const dynamicClubRating = useMemo(() => {
    return calculateDynamicClubRating(currentRoster);
  }, [currentRoster]);

  // Target requirements by formation
  const formationRequirements = useMemo(() => {
    switch (formation) {
      case '4-3-3':
        return { POR: 1, DEF: 4, MED: 3, DEL: 3 };
      case '4-2-3-1':
        return { POR: 1, DEF: 4, MED: 5, DEL: 1 };
      case '3-5-2':
        return { POR: 1, DEF: 3, MED: 5, DEL: 2 };
      case '5-3-2':
        return { POR: 1, DEF: 5, MED: 3, DEL: 2 };
      case '5-4-1':
        return { POR: 1, DEF: 5, MED: 4, DEL: 1 };
      case '4-4-2':
      default:
        return { POR: 1, DEF: 4, MED: 4, DEL: 2 };
    }
  }, [formation]);

  // Toggle starter state
  const handleTogglePlayer = (player: Player) => {
    const isCurrentlyStarter = !!player.isStarter;

    if (!isCurrentlyStarter && starters.length >= 11) {
      showToast('Ya tienes 11 titulares. Quita a uno para dar entrada a otro.');
      return;
    }

    setCurrentRoster(prev => prev.map(p => {
      if (p.id === player.id) {
        return { ...p, isStarter: !isCurrentlyStarter };
      }
      return p;
    }));

    showToast(isCurrentlyStarter ? `${player.name} pasa al banquillo.` : `${player.name} ingresa al XI Inicial.`);
  };

  // Swap starter with bench player
  const handleDirectSwap = (starterPlayer: Player, benchPlayer: Player) => {
    setCurrentRoster(prev => prev.map(p => {
      if (p.id === starterPlayer.id) return { ...p, isStarter: false };
      if (p.id === benchPlayer.id) return { ...p, isStarter: true };
      return p;
    }));
    setPlayerToSwap(null);
    showToast(`Cambio realizado: ${benchPlayer.name} entra por ${starterPlayer.name}.`);
  };

  // Auto XI Optimization
  const handleAutoXI = () => {
    const optimized = autoAssignTacticalStarters(currentRoster, formation);
    setCurrentRoster(optimized);
    showToast(`Once Inicial optimizado para formación ${formation}.`);
  };

  // Clear Starters
  const handleClearAll = () => {
    setCurrentRoster(prev => prev.map(p => ({ ...p, isStarter: false })));
    showToast('Alineación reiniciada. Selecciona 11 titulares.');
  };

  // Confirm and Save
  const handleSave = () => {
    onSaveLineup(currentRoster);
    onClose();
  };

  const getRatingBadgeColor = (r: number) => {
    if (r >= 85) return 'bg-amber-500 text-stone-950 font-black';
    if (r >= 78) return 'bg-indigo-500 text-white font-black';
    if (r >= 70) return 'bg-emerald-600 text-white font-black';
    if (r >= 60) return 'bg-teal-600 text-white font-black';
    return 'bg-stone-700 text-stone-300 font-bold';
  };

  const getPosClass = (pos: string) => {
    switch (pos) {
      case 'POR': return 'bg-amber-950/80 text-amber-300 border-amber-600/60';
      case 'DEF': return 'bg-blue-950/80 text-blue-300 border-blue-600/60';
      case 'MED': return 'bg-emerald-950/80 text-emerald-300 border-emerald-600/60';
      case 'DEL': return 'bg-rose-950/80 text-rose-300 border-rose-600/60';
      default: return 'bg-stone-800 text-stone-300 border-stone-700';
    }
  };

  // Filtered bench list
  const filteredBench = useMemo(() => {
    return bench.filter(p => {
      const matchSearch = p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          p.nationality.toLowerCase().includes(searchTerm.toLowerCase());
      const matchPos = filterPos === 'TODOS' || p.position === filterPos;
      return matchSearch && matchPos;
    }).sort((a, b) => b.rating - a.rating);
  }, [bench, searchTerm, filterPos]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-md animate-fade-in overflow-y-auto">
      <div className="relative w-full max-w-5xl bg-[#12121c] border border-stone-800 rounded-3xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        
        {/* Toast Alert */}
        {notification && (
          <div className="absolute top-4 left-1/2 transform -translate-x-1/2 z-50 bg-indigo-600 border border-indigo-400 text-white px-4 py-2 rounded-xl text-xs font-black shadow-xl animate-bounce">
            {notification}
          </div>
        )}

        {/* Modal Header */}
        <div className="px-5 py-4 bg-[#181826] border-b border-stone-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black text-white uppercase tracking-wider">Pizarra Táctica & Once Inicial</h3>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                  starters.length === 11 
                    ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
                    : 'bg-amber-950 text-amber-300 border-amber-700 animate-pulse'
                }`}>
                  {starters.length}/11 Titulares
                </span>
              </div>
              <p className="text-xs text-stone-400">
                {club.name} • Media XI: <strong className="text-indigo-300">{avgStartersRating} OVR</strong> • OVR Club: <strong className="text-emerald-400">{dynamicClubRating} OVR</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleAutoXI}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase transition-all shadow-md cursor-pointer"
              title="Alinear automáticamente a los mejores según formación"
            >
              <Zap className="w-3.5 h-3.5 fill-current" />
              <span>Auto XI</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-stone-800/80 text-stone-400 hover:text-white hover:bg-stone-700 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Controls Bar: Formations & Actions */}
        <div className="px-5 py-3 bg-[#151522] border-b border-stone-800/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
          {/* Formation Selector */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-stone-400 uppercase tracking-wider">Esquema:</span>
            {(['4-4-2', '4-3-3', '4-2-3-1', '3-5-2', '5-3-2', '5-4-1'] as FormationType[]).map(fmt => (
              <button
                key={fmt}
                onClick={() => {
                  setFormation(fmt);
                  showToast(`Esquema cambiado a ${fmt}.`);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  formation === fmt
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-950 border border-indigo-400'
                    : 'bg-stone-800/80 text-stone-400 hover:text-white hover:bg-stone-700 border border-stone-700'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>

          {/* Quick Clear & Save Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleClearAll}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-rose-950/80 hover:text-rose-300 border border-stone-700 hover:border-rose-700 text-stone-400 text-xs font-bold transition-colors cursor-pointer"
              title="Quitar todos los titulares"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Limpiar</span>
            </button>
            <button
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase shadow-lg shadow-emerald-950 transition-all cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Guardar Once</span>
            </button>
          </div>
        </div>

        {/* Tab switcher for mobile */}
        <div className="flex sm:hidden border-b border-stone-800 bg-[#141420]">
          <button
            onClick={() => setActiveTab('pitch')}
            className={`flex-1 py-2.5 text-xs font-black uppercase text-center transition-colors ${
              activeTab === 'pitch'
                ? 'bg-indigo-600/20 text-indigo-300 border-b-2 border-indigo-500'
                : 'text-stone-400'
            }`}
          >
            Cancha Táctica
          </button>
          <button
            onClick={() => setActiveTab('list')}
            className={`flex-1 py-2.5 text-xs font-black uppercase text-center transition-colors ${
              activeTab === 'list'
                ? 'bg-indigo-600/20 text-indigo-300 border-b-2 border-indigo-500'
                : 'text-stone-400'
            }`}
          >
            Banquillo ({bench.length})
          </button>
        </div>

        {/* Modal Main Content: Split Pitch + Bench Panel */}
        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
          
          {/* LEFT: Interactive Tactical Pitch (7 cols on LG) */}
          <div className={`lg:col-span-7 flex flex-col ${activeTab === 'list' ? 'hidden lg:flex' : 'flex'}`}>
            <div className="relative w-full rounded-2xl bg-gradient-to-b from-emerald-950/70 via-emerald-900/50 to-emerald-950/80 border-2 border-emerald-700/60 p-4 shadow-inner overflow-hidden flex flex-col justify-between min-h-[460px]">
              
              {/* Field Markings */}
              <div className="absolute inset-0 pointer-events-none opacity-20 flex flex-col justify-between">
                {/* Top Goal Box */}
                <div className="w-48 h-16 border-b-2 border-x-2 border-white mx-auto rounded-b-lg"></div>
                {/* Center Circle & Half-way Line */}
                <div className="w-full border-t-2 border-white relative flex items-center justify-center">
                  <div className="w-24 h-24 border-2 border-white rounded-full absolute -top-12"></div>
                </div>
                {/* Bottom Goal Box */}
                <div className="w-48 h-16 border-t-2 border-x-2 border-white mx-auto rounded-t-lg"></div>
              </div>

              {/* Pitch Slots Structured by Row: DEL, MED, DEF, POR */}
              
              {/* DELANTEROS (Row 1) */}
              <div className="relative z-10 py-1">
                <div className="text-[10px] font-black uppercase text-emerald-300/60 text-center mb-1">
                  DELANTERA ({startersByPos.DEL.length}/{formationRequirements.DEL})
                </div>
                <div className="flex items-center justify-around gap-2 flex-wrap">
                  {Array.from({ length: Math.max(formationRequirements.DEL, startersByPos.DEL.length) }).map((_, idx) => {
                    const player = startersByPos.DEL[idx];
                    return (
                      <PitchPlayerCard
                        key={player ? player.id : `del-slot-${idx}`}
                        player={player}
                        slotPos="DEL"
                        stats={player ? statsMap[player.id] : undefined}
                        onRemove={() => player && handleTogglePlayer(player)}
                        onSelectSwap={() => player && setPlayerToSwap(player)}
                        onSelectSlot={() => {
                          setSelectedSlotPos('DEL');
                          setFilterPos('DEL');
                          setActiveTab('list');
                        }}
                      />
                    );
                  })}
                </div>
              </div>

              {/* MEDIOCAMPO (Row 2) */}
              <div className="relative z-10 py-1">
                <div className="text-[10px] font-black uppercase text-emerald-300/60 text-center mb-1">
                  MEDIOCAMPO ({startersByPos.MED.length}/{formationRequirements.MED})
                </div>
                <div className="flex items-center justify-around gap-2 flex-wrap">
                  {Array.from({ length: Math.max(formationRequirements.MED, startersByPos.MED.length) }).map((_, idx) => {
                    const player = startersByPos.MED[idx];
                    return (
                      <PitchPlayerCard
                        key={player ? player.id : `med-slot-${idx}`}
                        player={player}
                        slotPos="MED"
                        stats={player ? statsMap[player.id] : undefined}
                        onRemove={() => player && handleTogglePlayer(player)}
                        onSelectSwap={() => player && setPlayerToSwap(player)}
                        onSelectSlot={() => {
                          setSelectedSlotPos('MED');
                          setFilterPos('MED');
                          setActiveTab('list');
                        }}
                      />
                    );
                  })}
                </div>
              </div>

              {/* DEFENSA (Row 3) */}
              <div className="relative z-10 py-1">
                <div className="text-[10px] font-black uppercase text-emerald-300/60 text-center mb-1">
                  DEFENSA ({startersByPos.DEF.length}/{formationRequirements.DEF})
                </div>
                <div className="flex items-center justify-around gap-2 flex-wrap">
                  {Array.from({ length: Math.max(formationRequirements.DEF, startersByPos.DEF.length) }).map((_, idx) => {
                    const player = startersByPos.DEF[idx];
                    return (
                      <PitchPlayerCard
                        key={player ? player.id : `def-slot-${idx}`}
                        player={player}
                        slotPos="DEF"
                        stats={player ? statsMap[player.id] : undefined}
                        onRemove={() => player && handleTogglePlayer(player)}
                        onSelectSwap={() => player && setPlayerToSwap(player)}
                        onSelectSlot={() => {
                          setSelectedSlotPos('DEF');
                          setFilterPos('DEF');
                          setActiveTab('list');
                        }}
                      />
                    );
                  })}
                </div>
              </div>

              {/* PORTERO (Row 4) */}
              <div className="relative z-10 py-1">
                <div className="text-[10px] font-black uppercase text-emerald-300/60 text-center mb-1">
                  PORTERÍA ({startersByPos.POR.length}/1)
                </div>
                <div className="flex items-center justify-center gap-2">
                  {Array.from({ length: Math.max(1, startersByPos.POR.length) }).map((_, idx) => {
                    const player = startersByPos.POR[idx];
                    return (
                      <PitchPlayerCard
                        key={player ? player.id : `por-slot-${idx}`}
                        player={player}
                        slotPos="POR"
                        stats={player ? statsMap[player.id] : undefined}
                        onRemove={() => player && handleTogglePlayer(player)}
                        onSelectSwap={() => player && setPlayerToSwap(player)}
                        onSelectSlot={() => {
                          setSelectedSlotPos('POR');
                          setFilterPos('POR');
                          setActiveTab('list');
                        }}
                      />
                    );
                  })}
                </div>
              </div>

            </div>
          </div>

          {/* RIGHT: Bench & Squad Replacement Panel (5 cols on LG) */}
          <div className={`lg:col-span-5 flex flex-col bg-[#161624] border border-stone-800 rounded-2xl p-3.5 space-y-3 ${activeTab === 'pitch' ? 'hidden lg:flex' : 'flex'}`}>
            
            {/* Header / Swap banner if active */}
            {playerToSwap ? (
              <div className="p-3 rounded-xl bg-indigo-950 border border-indigo-500/60 flex items-center justify-between text-xs">
                <div>
                  <span className="font-bold text-indigo-300 block">Sustituyendo a:</span>
                  <span className="font-black text-white text-sm">{playerToSwap.name} ({playerToSwap.position} - {playerToSwap.rating} OVR)</span>
                </div>
                <button
                  onClick={() => setPlayerToSwap(null)}
                  className="px-2.5 py-1 rounded-lg bg-stone-800 text-stone-300 hover:text-white font-bold cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-stone-400" />
                  <h4 className="text-xs font-black uppercase tracking-wider text-stone-300">
                    Banquillo y Reservas ({bench.length})
                  </h4>
                </div>
                <span className="text-[10px] text-stone-500 font-bold">Toca para ascender al XI</span>
              </div>
            )}

            {/* Search & Position Filters */}
            <div className="space-y-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-stone-500" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar futbolista suplente..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#10101a] border border-stone-700/80 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center gap-1 flex-wrap">
                {(['TODOS', 'POR', 'DEF', 'MED', 'DEL'] as const).map(pos => (
                  <button
                    key={pos}
                    onClick={() => setFilterPos(pos)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-colors cursor-pointer ${
                      filterPos === pos
                        ? 'bg-indigo-600 text-white'
                        : 'bg-stone-800/70 text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    {pos}
                  </button>
                ))}
              </div>
            </div>

            {/* Bench Players List */}
            <div className="flex-1 overflow-y-auto max-h-[380px] space-y-1.5 pr-1">
              {filteredBench.length === 0 ? (
                <div className="py-12 text-center text-stone-500 text-xs italic">
                  No hay futbolistas disponibles con estos filtros.
                </div>
              ) : (
                filteredBench.map(benchPlayer => {
                  const pStat = statsMap[benchPlayer.id];
                  const isInjured = pStat?.isInjured;
                  const isSuspended = pStat?.isSuspended;

                  return (
                    <div
                      key={benchPlayer.id}
                      className="p-2.5 rounded-xl bg-[#12121c] border border-stone-800/80 hover:border-indigo-500/60 transition-all flex items-center justify-between gap-2 group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-black border ${getPosClass(benchPlayer.position)}`}>
                          {benchPlayer.position}
                        </span>
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-black ${getRatingBadgeColor(benchPlayer.rating)}`}>
                          {benchPlayer.rating}
                        </span>
                        <div className="min-w-0">
                          <div className="font-bold text-xs text-stone-200 truncate group-hover:text-white flex items-center gap-1">
                            <span>{benchPlayer.name}</span>
                            {isSuspended && <span title="Suspendido">🔴</span>}
                            {isInjured && <span title="Lesionado">🚑</span>}
                          </div>
                          <div className="text-[10px] text-stone-500 flex items-center gap-1">
                            <span>{benchPlayer.flag}</span>
                            <span>{benchPlayer.nationality} • {benchPlayer.age}a</span>
                          </div>
                        </div>
                      </div>

                      {/* Action */}
                      {playerToSwap ? (
                        <button
                          onClick={() => handleDirectSwap(playerToSwap, benchPlayer)}
                          className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-black uppercase shrink-0 transition-colors flex items-center gap-1 cursor-pointer"
                        >
                          <ArrowLeftRight className="w-3 h-3" />
                          <span>Cambiar</span>
                        </button>
                      ) : (
                        <button
                          onClick={() => handleTogglePlayer(benchPlayer)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-950/80 hover:bg-emerald-600 border border-emerald-700/60 text-emerald-300 hover:text-white text-[10px] font-black uppercase shrink-0 transition-colors flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Titular</span>
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>

          </div>

        </div>

        {/* Footer Summary */}
        <div className="px-5 py-3 bg-[#181826] border-t border-stone-800 flex items-center justify-between text-xs text-stone-400 shrink-0">
          <div className="flex items-center gap-2">
            <span className="font-bold">Total Plantel: {currentRoster.length}</span>
            <span>•</span>
            <span className={starters.length === 11 ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
              Titulares: {starters.length}/11
            </span>
          </div>
          <button
            onClick={handleSave}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase shadow-lg transition-all cursor-pointer"
          >
            Confirmar y Aplicar
          </button>
        </div>

      </div>
    </div>
  );
};

interface PitchPlayerCardProps {
  player?: Player;
  slotPos: 'POR' | 'DEF' | 'MED' | 'DEL';
  stats?: any;
  onRemove: () => void;
  onSelectSwap: () => void;
  onSelectSlot: () => void;
}

const PitchPlayerCard: React.FC<PitchPlayerCardProps> = ({
  player,
  slotPos,
  stats,
  onRemove,
  onSelectSwap,
  onSelectSlot
}) => {
  if (!player) {
    return (
      <button
        onClick={onSelectSlot}
        className="w-20 sm:w-24 h-16 rounded-xl border-2 border-dashed border-emerald-500/40 bg-emerald-950/30 hover:bg-emerald-900/50 hover:border-emerald-400 transition-all flex flex-col items-center justify-center text-emerald-300/70 hover:text-emerald-200 cursor-pointer p-1 group"
        title={`Agregar titular en posición ${slotPos}`}
      >
        <Plus className="w-4 h-4 mb-0.5 group-hover:scale-110 transition-transform" />
        <span className="text-[9px] font-black uppercase">{slotPos}</span>
        <span className="text-[8px] text-emerald-400/60 font-bold">+ Elegir</span>
      </button>
    );
  }

  const isInjured = stats?.isInjured;
  const isSuspended = stats?.isSuspended;

  const getRatingBadgeColor = (r: number) => {
    if (r >= 85) return 'bg-amber-500 text-stone-950 font-black';
    if (r >= 78) return 'bg-indigo-500 text-white font-black';
    if (r >= 70) return 'bg-emerald-500 text-white font-black';
    if (r >= 60) return 'bg-teal-600 text-white font-black';
    return 'bg-stone-700 text-stone-300 font-bold';
  };

  return (
    <div className="relative w-20 sm:w-24 h-18 rounded-xl bg-[#12121c]/95 border border-emerald-500/50 p-1.5 flex flex-col justify-between shadow-lg group hover:border-indigo-400 transition-all">
      {/* Top row: Pos & Rating */}
      <div className="flex items-center justify-between">
        <span className="text-[8.5px] font-black uppercase px-1 rounded bg-stone-800 text-emerald-300 border border-stone-700">
          {player.position}
        </span>
        <span className={`text-[9px] font-black px-1 rounded ${getRatingBadgeColor(player.rating)}`}>
          {player.rating}
        </span>
      </div>

      {/* Center: Player Name */}
      <div className="text-center my-0.5">
        <div className="text-[10.5px] font-black text-white truncate max-w-full leading-tight">
          {player.name.split(' ').slice(-1)[0]}
        </div>
        <div className="text-[8px] text-stone-400 truncate flex items-center justify-center gap-0.5">
          <span>{player.flag}</span>
          <span>{player.age}a</span>
          {isSuspended && <span>🔴</span>}
          {isInjured && <span>🚑</span>}
        </div>
      </div>

      {/* Hover Overlay Actions */}
      <div className="absolute inset-0 bg-[#0d0d16]/95 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1 p-1 z-20">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onSelectSwap();
          }}
          className="p-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition-colors cursor-pointer"
          title="Intercambiar por suplente"
        >
          <ArrowLeftRight className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className="p-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white transition-colors cursor-pointer"
          title="Enviar al banquillo"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
