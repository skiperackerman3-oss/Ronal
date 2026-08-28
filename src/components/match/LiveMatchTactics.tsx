import React, { useState, useMemo } from 'react';
import { Shield, Scale, Swords, Flame, ArrowRightLeft, AlertTriangle } from 'lucide-react';
import { ClubProfile, Formation, LiveMatchPlayerState, MatchState, Mentality } from '../../types';

interface LiveMatchTacticsProps {
  userClub: ClubProfile;
  matchState: MatchState;
  userTeamSide: 'home' | 'away';
  onMentalityChange: (m: Mentality) => void;
  onFormationChange: (f: Formation) => void;
  onExecuteSubstitution: (outPlayerId: string, inPlayerId: string) => void;
}

const FORMATION_COORDS: Record<Formation | '3-4-3', Record<string, { x: number, y: number }[]>> = {
  '4-4-2': {
    POR: [{ x: 50, y: 90 }],
    DEF: [{ x: 20, y: 70 }, { x: 40, y: 70 }, { x: 60, y: 70 }, { x: 80, y: 70 }],
    MED: [{ x: 20, y: 40 }, { x: 40, y: 40 }, { x: 60, y: 40 }, { x: 80, y: 40 }],
    DEL: [{ x: 35, y: 15 }, { x: 65, y: 15 }]
  },
  '4-3-3': {
    POR: [{ x: 50, y: 90 }],
    DEF: [{ x: 20, y: 70 }, { x: 40, y: 70 }, { x: 60, y: 70 }, { x: 80, y: 70 }],
    MED: [{ x: 30, y: 45 }, { x: 50, y: 45 }, { x: 70, y: 45 }],
    DEL: [{ x: 20, y: 20 }, { x: 50, y: 15 }, { x: 80, y: 20 }]
  },
  '3-5-2': {
    POR: [{ x: 50, y: 90 }],
    DEF: [{ x: 30, y: 70 }, { x: 50, y: 70 }, { x: 70, y: 70 }],
    MED: [{ x: 15, y: 45 }, { x: 35, y: 45 }, { x: 50, y: 45 }, { x: 65, y: 45 }, { x: 85, y: 45 }],
    DEL: [{ x: 35, y: 15 }, { x: 65, y: 15 }]
  },
  '5-3-2': {
    POR: [{ x: 50, y: 90 }],
    DEF: [{ x: 15, y: 70 }, { x: 32, y: 70 }, { x: 50, y: 70 }, { x: 68, y: 70 }, { x: 85, y: 70 }],
    MED: [{ x: 30, y: 45 }, { x: 50, y: 45 }, { x: 70, y: 45 }],
    DEL: [{ x: 35, y: 15 }, { x: 65, y: 15 }]
  },
  '3-4-3': {
    POR: [{ x: 50, y: 90 }],
    DEF: [{ x: 30, y: 70 }, { x: 50, y: 70 }, { x: 70, y: 70 }],
    MED: [{ x: 20, y: 45 }, { x: 40, y: 45 }, { x: 60, y: 45 }, { x: 80, y: 45 }],
    DEL: [{ x: 25, y: 20 }, { x: 50, y: 15 }, { x: 75, y: 20 }]
  }
};

export const LiveMatchTactics: React.FC<LiveMatchTacticsProps> = ({
  userClub,
  matchState,
  userTeamSide,
  onMentalityChange,
  onFormationChange,
  onExecuteSubstitution
}) => {
  const userMentality = userTeamSide === 'home' ? matchState.homeMentality : matchState.awayMentality;
  const userFormation = userTeamSide === 'home' ? matchState.homeFormation : matchState.awayFormation;
  const userSubsLeft = 5 - (userTeamSide === 'home' ? matchState.homeSubsUsed : matchState.awaySubsUsed);
  const userLineup = userTeamSide === 'home' ? matchState.homeLineup : matchState.awayLineup;
  const userBench = userTeamSide === 'home' ? matchState.homeBench : matchState.awayBench;

  const [selectedStarter, setSelectedStarter] = useState<LiveMatchPlayerState | null>(null);
  const [selectedSub, setSelectedSub] = useState<LiveMatchPlayerState | null>(null);

  // Map 11 starters to formation coordinates dynamically
  const layoutPlayers = useMemo(() => {
    // 1. Group active players by position
    const activeLineup = userLineup.filter(p => !p.isSubbedOut);
    
    // Fallback coords if something goes wrong
    const fallbackCoords = [
      {x: 50, y: 90}, {x: 20, y: 70}, {x: 40, y: 70}, {x: 60, y: 70}, {x: 80, y: 70},
      {x: 20, y: 40}, {x: 40, y: 40}, {x: 60, y: 40}, {x: 80, y: 40}, {x: 35, y: 15}, {x: 65, y: 15}
    ];

    const formationSpec = FORMATION_COORDS[userFormation] || FORMATION_COORDS['4-4-2'];
    
    // Sort players so POR is always first
    const sortedActive = [...activeLineup].sort((a, b) => {
      const posOrder: Record<string, number> = { POR: 1, DEF: 2, MED: 3, DEL: 4 };
      return (posOrder[a.player.position] || 9) - (posOrder[b.player.position] || 9);
    });

    const mapped = sortedActive.map((pState, index) => {
      // Find the proper slot based on the exact counts required by formation
      // To keep it simple visually: Just map the Nth player to the Nth slot in a flattened formation array
      // Flatten formation coords (POR -> DEF -> MED -> DEL)
      const flatCoords = [
        ...(formationSpec.POR || []),
        ...(formationSpec.DEF || []),
        ...(formationSpec.MED || []),
        ...(formationSpec.DEL || [])
      ];

      const coord = flatCoords[index] || fallbackCoords[index] || { x: 50, y: 50 };
      
      return {
        ...pState,
        coord
      };
    });

    return mapped;
  }, [userLineup, userFormation]);

  const handleStarterClick = (pState: LiveMatchPlayerState) => {
    if (pState.redCard) return; // Can't sub off a red card
    if (selectedStarter?.player.id === pState.player.id) {
      setSelectedStarter(null);
    } else {
      setSelectedStarter(pState);
    }
  };

  const handleSubClick = (pState: LiveMatchPlayerState) => {
    if (pState.isSubbedIn) return; // Already played
    if (selectedSub?.player.id === pState.player.id) {
      setSelectedSub(null);
    } else {
      setSelectedSub(pState);
    }
  };

  const executeSwap = () => {
    if (selectedStarter && selectedSub && userSubsLeft > 0) {
      onExecuteSubstitution(selectedStarter.player.id, selectedSub.player.id);
      setSelectedStarter(null);
      setSelectedSub(null);
    }
  };

  // Build the Pitch View
  return (
    <div className="flex flex-col lg:flex-row gap-4 h-full bg-[#0a0a12] p-2 rounded-xl">
      {/* LEFT: PITCH & TACTICS */}
      <div className="flex-1 flex flex-col gap-2">
        {/* Pitch Container */}
        <div className="relative w-full flex-1 min-h-[350px] bg-green-700 rounded-lg overflow-hidden border-2 border-stone-800 shadow-inner">
          {/* Pitch markings */}
          <div className="absolute inset-0 opacity-40 pointer-events-none">
            {/* Center line */}
            <div className="absolute top-1/2 left-0 w-full h-[2px] bg-white/70 -translate-y-1/2"></div>
            {/* Center circle */}
            <div className="absolute top-1/2 left-1/2 w-24 h-24 sm:w-32 sm:h-32 rounded-full border-[2px] border-white/70 -translate-x-1/2 -translate-y-1/2"></div>
            {/* Penalty areas */}
            <div className="absolute top-0 left-1/2 w-48 h-24 border-[2px] border-t-0 border-white/70 -translate-x-1/2"></div>
            <div className="absolute bottom-0 left-1/2 w-48 h-24 border-[2px] border-b-0 border-white/70 -translate-x-1/2"></div>
            {/* Goal boxes */}
            <div className="absolute top-0 left-1/2 w-20 h-8 border-[2px] border-t-0 border-white/70 -translate-x-1/2"></div>
            <div className="absolute bottom-0 left-1/2 w-20 h-8 border-[2px] border-b-0 border-white/70 -translate-x-1/2"></div>
          </div>

          {/* Players on pitch */}
          {layoutPlayers.map((pState) => {
            const isSelected = selectedStarter?.player.id === pState.player.id;
            return (
              <div
                key={pState.player.id}
                onClick={() => handleStarterClick(pState)}
                className={`absolute transform -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer transition-all hover:scale-110 z-10 ${isSelected ? 'scale-110 z-20' : ''}`}
                style={{ left: `${pState.coord.x}%`, top: `${pState.coord.y}%` }}
              >
                <div className={`relative w-8 h-8 sm:w-10 sm:h-10 rounded-full border-[2px] flex flex-col items-center justify-center font-black text-[10px] sm:text-xs shadow-lg ${isSelected ? 'border-yellow-400 bg-blue-900 text-yellow-400 animate-pulse' : 'border-white bg-[#0f172a] text-white'}`}>
                  {/* Position Badge */}
                  <div className="absolute -top-2 -left-2 bg-stone-900 text-[8px] sm:text-[9px] px-1 py-0.5 rounded-full border border-stone-600 font-bold">
                    {pState.player.position}
                  </div>
                  {pState.player.rating}
                  
                  {/* Status icons overlay */}
                  {pState.redCard && <div className="absolute -bottom-1 -right-1 w-3 h-4 bg-red-600 rounded-sm border border-white"></div>}
                  {pState.yellowCard && !pState.redCard && <div className="absolute -bottom-1 -right-1 w-3 h-4 bg-yellow-400 rounded-sm border border-stone-800"></div>}
                  {pState.injured && <div className="absolute -top-1 -right-1 text-[10px]">🚑</div>}
                </div>
                <div className={`mt-1 px-1.5 py-0.5 rounded bg-black/70 text-[9px] sm:text-[10px] font-bold text-white whitespace-nowrap shadow-md ${isSelected ? 'bg-yellow-500 text-black' : ''}`}>
                  {pState.player.name.split(' ').pop()}
                </div>
                {/* Stamina bar */}
                <div className="w-8 h-1 bg-black/80 rounded-full mt-0.5 overflow-hidden">
                  <div className={`h-full ${pState.stamina > 60 ? 'bg-emerald-400' : pState.stamina > 30 ? 'bg-yellow-400' : 'bg-red-500'}`} style={{ width: `${pState.stamina}%` }}></div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Controls (Mentality & Formation) */}
        <div className="flex gap-2">
          {/* Mentality */}
          <div className="flex-1 bg-stone-900 rounded-lg border border-stone-800 p-2 flex flex-col items-center justify-center relative group">
             <div className="text-[10px] font-bold text-stone-400 uppercase mb-1">Mentalidad</div>
             <select 
               value={userMentality}
               onChange={(e) => onMentalityChange(e.target.value as Mentality)}
               className="bg-transparent text-white font-black text-xs sm:text-sm text-center outline-none appearance-none cursor-pointer"
             >
                <option value="defensive">Defensiva</option>
                <option value="balanced">Equilibrada</option>
                <option value="attacking">Ofensiva</option>
                <option value="ultra_attacking">Ultra Ofensiva</option>
             </select>
          </div>

          {/* Formation */}
          <div className="flex-1 bg-stone-900 rounded-lg border border-stone-800 p-2 flex flex-col items-center justify-center">
             <div className="text-[10px] font-bold text-stone-400 uppercase mb-1">Formación</div>
             <div className="flex items-center gap-2">
                <select 
                  value={userFormation}
                  onChange={(e) => onFormationChange(e.target.value as Formation)}
                  className="bg-stone-800 text-white px-2 py-1 rounded font-black text-xs sm:text-sm text-center outline-none cursor-pointer border border-stone-700"
                >
                  {['4-4-2', '4-3-3', '3-5-2', '5-3-2', '3-4-3'].map(f => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
             </div>
          </div>
        </div>
      </div>

      {/* RIGHT: BENCH (SUPLENTES) */}
      <div className="w-full lg:w-1/3 bg-stone-900 rounded-xl border border-stone-800 flex flex-col overflow-hidden max-h-[350px] lg:max-h-full">
        <div className="bg-stone-950 p-2 border-b border-stone-800 flex justify-between items-center">
          <span className="font-black text-white text-xs uppercase tracking-wider">Suplentes</span>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-stone-800 text-stone-300">
            {userSubsLeft} Cambios
          </span>
        </div>
        
        <div className="flex-1 overflow-y-auto p-2 space-y-1.5 custom-scrollbar">
          {userBench.map((pState) => {
            const isSelected = selectedSub?.player.id === pState.player.id;
            const isUsed = pState.isSubbedIn;
            return (
              <button
                key={pState.player.id}
                onClick={() => !isUsed && handleSubClick(pState)}
                disabled={isUsed}
                className={`w-full text-left p-2 rounded-lg flex items-center justify-between transition-all ${
                  isUsed ? 'opacity-50 grayscale cursor-not-allowed' :
                  isSelected ? 'bg-emerald-950 border border-emerald-500' : 
                  'bg-stone-800/50 border border-transparent hover:bg-stone-800 cursor-pointer'
                }`}
              >
                <div className="flex items-center gap-2">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-[10px] border ${isSelected ? 'border-emerald-400 text-emerald-400' : 'border-stone-500 text-stone-300'}`}>
                    {pState.player.rating}
                  </div>
                  <div className="flex flex-col">
                    <span className={`font-bold text-[11px] ${isSelected ? 'text-white' : 'text-stone-200'}`}>
                      {pState.player.name.split(' ').pop()}
                    </span>
                    <span className="text-[9px] text-stone-400">{pState.player.position}</span>
                  </div>
                </div>
                {isUsed && <span className="text-[9px] font-bold text-emerald-500 uppercase">En Juego</span>}
              </button>
            )
          })}
        </div>

        {/* Swap Action Area */}
        <div className="p-2 border-t border-stone-800 bg-stone-950/50">
          {userSubsLeft === 0 ? (
            <div className="text-[10px] text-amber-500 font-bold text-center flex items-center justify-center gap-1">
              <AlertTriangle className="h-3 w-3" /> Sin cambios restantes
            </div>
          ) : selectedStarter && selectedSub ? (
            <button 
              onClick={executeSwap}
              className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black uppercase rounded shadow-md flex justify-center items-center gap-2 cursor-pointer transition-colors"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
              Realizar Cambio
            </button>
          ) : (
            <div className="text-[10px] text-stone-500 text-center uppercase font-bold px-2">
              Selecciona un titular y un suplente para cambiar
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
