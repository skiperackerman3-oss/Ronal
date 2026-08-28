import React, { useState } from 'react';
import { StadiumDetails } from '../../utils/stadiumService';

// Import images directly for reliable Vite bundling
import interiorImg from '../../assets/stadium/interior.jpg';
import maquetaImg from '../../assets/stadium/maqueta.jpg';
import pitchImg from '../../assets/stadium/pitch.jpg';

interface StadiumBlueprintSVGProps {
  stadiumDetails: StadiumDetails;
  addedSeatsMap?: Record<'popular' | 'platea' | 'preferencial' | 'vip', number>;
  isRemodelingPreview?: boolean;
  clubName?: string;
  clubLogo?: string;
  selectedStandId?: 'popular' | 'platea' | 'preferencial' | 'vip' | null;
  onSelectStand?: (standId: 'popular' | 'platea' | 'preferencial' | 'vip') => void;
}

export const StadiumBlueprintSVG: React.FC<StadiumBlueprintSVGProps> = ({
  stadiumDetails,
  addedSeatsMap,
  isRemodelingPreview = false,
  clubName = 'Club Deportivo',
  clubLogo,
  selectedStandId,
  onSelectStand
}) => {
  const [viewMode, setViewMode] = useState<'interior' | 'maqueta' | 'pitch'>('interior');
  const [hoveredSector, setHoveredSector] = useState<string | null>(null);

  const stands = stadiumDetails?.stands || {
    popular: { capacity: 4000 },
    platea: { capacity: 3500 },
    preferencial: { capacity: 2000 },
    vip: { capacity: 500 }
  };

  const popAdded = addedSeatsMap?.popular || 0;
  const plaAdded = addedSeatsMap?.platea || 0;
  const preAdded = addedSeatsMap?.preferencial || 0;
  const vipAdded = addedSeatsMap?.vip || 0;

  const curPop = stands.popular?.capacity || 0;
  const curPla = stands.platea?.capacity || 0;
  const curPre = stands.preferencial?.capacity || 0;
  const curVip = stands.vip?.capacity || 0;

  const newPop = curPop + popAdded;
  const newPla = curPla + plaAdded;
  const newPre = curPre + preAdded;
  const newVip = curVip + vipAdded;

  const totalCur = curPop + curPla + curPre + curVip;
  const totalNew = newPop + newPla + newPre + newVip;
  const displayTotal = isRemodelingPreview ? totalNew : totalCur;

  // Real 3D renders matching uploaded reference images
  const cameraViews = {
    interior: {
      src: interiorImg,
      label: 'Vista 3D Interior (Gradas)',
      icon: '🏟️'
    },
    maqueta: {
      src: maquetaImg,
      label: 'Maqueta Arquitectónica',
      icon: '🏗️'
    },
    pitch: {
      src: pitchImg,
      label: 'Perspectiva Campo & Portería',
      icon: '⚽'
    }
  };

  const currentImg = cameraViews[viewMode].src;

  return (
    <div className="relative w-full aspect-[16/10] bg-[#090a10] rounded-2xl border border-stone-800 flex flex-col justify-between overflow-hidden shadow-2xl select-none group">
      {/* Background Stadium Photo Render */}
      <div className="absolute inset-0 z-0">
        <img
          src={currentImg}
          alt={cameraViews[viewMode].label}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center filter brightness-[0.95] contrast-[1.05] transition-all duration-500 group-hover:scale-[1.01]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-stone-950 via-transparent to-stone-950/70 pointer-events-none" />
      </div>

      {/* TOP BAR: View Mode Selector & Stadium Capacity Badge */}
      <div className="relative z-20 p-3 flex flex-wrap items-center justify-between gap-2">
        {/* Camera Views Selector */}
        <div className="flex items-center gap-1 bg-stone-950/90 backdrop-blur-md border border-stone-700/80 p-1 rounded-xl shadow-xl">
          {(Object.keys(cameraViews) as Array<keyof typeof cameraViews>).map((mode) => {
            const isActive = viewMode === mode;
            return (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-red-600 text-white shadow-lg scale-[1.02]'
                    : 'text-stone-300 hover:text-white hover:bg-stone-800/80'
                }`}
              >
                <span>{cameraViews[mode].icon}</span>
                <span>{cameraViews[mode].label}</span>
              </button>
            );
          })}
        </div>

        {/* Stadium Capacity & Title */}
        <div className="bg-stone-950/90 backdrop-blur-md border border-stone-700/80 rounded-xl px-3.5 py-1.5 text-right shadow-xl flex items-center gap-2.5">
          {clubLogo && (
            <img src={clubLogo} alt={clubName} className="h-7 w-7 object-contain" referrerPolicy="no-referrer" />
          )}
          <div>
            <div className="text-[10px] uppercase tracking-wider text-stone-400 font-bold">{stadiumDetails.stadiumName}</div>
            <div className="text-xs font-black text-white flex items-center justify-end gap-1">
              <span className="text-stone-300">Capacidad Total:</span>
              <span className="text-emerald-400 font-black text-sm">{displayTotal.toLocaleString()}</span>
              {isRemodelingPreview && totalNew > totalCur && (
                <span className="text-amber-400 font-bold text-[11px] ml-1">(+{ (totalNew - totalCur).toLocaleString() })</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* INTERACTIVE HOTSPOTS & SECTOR OVERLAYS OVER REAL 3D RENDER */}
      {viewMode === 'interior' && (
        <div className="relative z-10 flex-1 w-full pointer-events-none">
          {/* BANDEJA SUPERIOR (GRADA POPULAR / MOSAICO ROJO-NEGRO-GRIS) */}
          <div
            onClick={() => onSelectStand?.('popular')}
            onMouseEnter={() => setHoveredSector('popular')}
            onMouseLeave={() => setHoveredSector(null)}
            className={`absolute top-[14%] left-[6%] right-[6%] h-[26%] rounded-xl border-2 transition-all cursor-pointer pointer-events-auto flex items-center justify-center ${
              selectedStandId === 'popular' || hoveredSector === 'popular'
                ? 'bg-emerald-500/35 border-emerald-400 shadow-[0_0_25px_rgba(16,185,129,0.6)] scale-[1.005]'
                : popAdded > 0
                ? 'bg-emerald-500/20 border-emerald-500/70'
                : 'bg-black/20 border-white/20 hover:border-emerald-400/80'
            }`}
          >
            <div className="bg-stone-950/95 backdrop-blur-md border border-emerald-500/80 px-3 py-1 rounded-lg text-emerald-300 text-xs font-black flex items-center gap-2 shadow-xl">
              <span>📣 Grada Popular (Bandeja Superior Mosaico)</span>
              <span className="text-white font-black">{newPop.toLocaleString()} asientos</span>
              {popAdded > 0 && <span className="text-amber-400 font-bold">(+{popAdded})</span>}
            </div>
          </div>

          {/* PALCOS & SUITES VIP (FRANJA INTERMEDIA VIDRIADA) */}
          <div
            onClick={() => onSelectStand?.('vip')}
            onMouseEnter={() => setHoveredSector('vip')}
            onMouseLeave={() => setHoveredSector(null)}
            className={`absolute top-[43%] left-[8%] right-[8%] h-[14%] rounded-lg border-2 transition-all cursor-pointer pointer-events-auto flex items-center justify-center ${
              selectedStandId === 'vip' || hoveredSector === 'vip'
                ? 'bg-purple-500/40 border-purple-400 shadow-[0_0_25px_rgba(168,85,247,0.6)] scale-[1.005]'
                : vipAdded > 0
                ? 'bg-purple-500/20 border-purple-500/70'
                : 'bg-black/20 border-white/20 hover:border-purple-400/80'
            }`}
          >
            <div className="bg-stone-950/95 backdrop-blur-md border border-purple-500/80 px-3 py-1 rounded-lg text-purple-300 text-xs font-black flex items-center gap-2 shadow-xl">
              <span>⭐ Palcos & Skyboxes VIP (Franja Vidriada)</span>
              <span className="text-white font-black">{newVip.toLocaleString()} asientos</span>
              {vipAdded > 0 && <span className="text-amber-400 font-bold">(+{vipAdded})</span>}
            </div>
          </div>

          {/* BANDEJA INFERIOR (PLATEA GENERAL & PREFERENCIAL SOMBRA) */}
          <div className="absolute top-[60%] left-[8%] right-[8%] bottom-[16%] grid grid-cols-2 gap-4 pointer-events-none">
            {/* PLATEA GENERAL */}
            <div
              onClick={() => onSelectStand?.('platea')}
              onMouseEnter={() => setHoveredSector('platea')}
              onMouseLeave={() => setHoveredSector(null)}
              className={`rounded-xl border-2 transition-all cursor-pointer pointer-events-auto flex items-center justify-center ${
                selectedStandId === 'platea' || hoveredSector === 'platea'
                  ? 'bg-blue-500/35 border-blue-400 shadow-[0_0_25px_rgba(59,130,246,0.6)] scale-[1.01]'
                  : plaAdded > 0
                  ? 'bg-blue-500/20 border-blue-500/70'
                  : 'bg-black/20 border-white/20 hover:border-blue-400/80'
              }`}
            >
              <div className="bg-stone-950/95 backdrop-blur-md border border-blue-500/80 px-3 py-1 rounded-lg text-blue-300 text-xs font-black flex items-center gap-2 shadow-xl">
                <span>🏟️ Platea General</span>
                <span className="text-white font-black">{newPla.toLocaleString()}</span>
                {plaAdded > 0 && <span className="text-amber-400 font-bold">(+{plaAdded})</span>}
              </div>
            </div>

            {/* PREFERENCIAL SOMBRA */}
            <div
              onClick={() => onSelectStand?.('preferencial')}
              onMouseEnter={() => setHoveredSector('preferencial')}
              onMouseLeave={() => setHoveredSector(null)}
              className={`rounded-xl border-2 transition-all cursor-pointer pointer-events-auto flex items-center justify-center ${
                selectedStandId === 'preferencial' || hoveredSector === 'preferencial'
                  ? 'bg-amber-500/35 border-amber-400 shadow-[0_0_25px_rgba(245,158,11,0.6)] scale-[1.01]'
                  : preAdded > 0
                  ? 'bg-amber-500/20 border-amber-500/70'
                  : 'bg-black/20 border-white/20 hover:border-amber-400/80'
              }`}
            >
              <div className="bg-stone-950/95 backdrop-blur-md border border-amber-500/80 px-3 py-1 rounded-lg text-amber-300 text-xs font-black flex items-center gap-2 shadow-xl">
                <span>☂️ Preferencial Sombra</span>
                <span className="text-white font-black">{newPre.toLocaleString()}</span>
                {preAdded > 0 && <span className="text-amber-400 font-bold">(+{preAdded})</span>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM CONTROL FOOTER & SECTOR QUICK ACCESS */}
      <div className="relative z-20 w-full bg-stone-950/90 backdrop-blur-md border-t border-stone-800 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-stone-300">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-stone-400 font-semibold">Sectores:</span>
          <button
            onClick={() => onSelectStand?.('popular')}
            className={`px-2.5 py-1 rounded-lg border flex items-center gap-1.5 cursor-pointer transition-all ${
              selectedStandId === 'popular' ? 'bg-emerald-950 border-emerald-400 text-emerald-200 font-black scale-105' : 'bg-stone-900 border-stone-700 text-emerald-400 hover:bg-stone-800'
            }`}
          >
            <span>📣</span> Sol ({newPop.toLocaleString()})
          </button>

          <button
            onClick={() => onSelectStand?.('platea')}
            className={`px-2.5 py-1 rounded-lg border flex items-center gap-1.5 cursor-pointer transition-all ${
              selectedStandId === 'platea' ? 'bg-blue-950 border-blue-400 text-blue-200 font-black scale-105' : 'bg-stone-900 border-stone-700 text-blue-400 hover:bg-stone-800'
            }`}
          >
            <span>🏟️</span> Platea ({newPla.toLocaleString()})
          </button>

          <button
            onClick={() => onSelectStand?.('preferencial')}
            className={`px-2.5 py-1 rounded-lg border flex items-center gap-1.5 cursor-pointer transition-all ${
              selectedStandId === 'preferencial' ? 'bg-amber-950 border-amber-400 text-amber-200 font-black scale-105' : 'bg-stone-900 border-stone-700 text-amber-400 hover:bg-stone-800'
            }`}
          >
            <span>☂️</span> Sombra ({newPre.toLocaleString()})
          </button>

          <button
            onClick={() => onSelectStand?.('vip')}
            className={`px-2.5 py-1 rounded-lg border flex items-center gap-1.5 cursor-pointer transition-all ${
              selectedStandId === 'vip' ? 'bg-purple-950 border-purple-400 text-purple-200 font-black scale-105' : 'bg-stone-900 border-stone-700 text-purple-400 hover:bg-stone-800'
            }`}
          >
            <span>⭐</span> VIP ({newVip.toLocaleString()})
          </button>
        </div>

        <div className="text-stone-400 text-[11px] font-medium hidden sm:block">
          Presiona en cualquier sector para modificar su capacidad o precio 🎫
        </div>
      </div>
    </div>
  );
};
