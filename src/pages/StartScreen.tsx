import React, { useState } from 'react';
import { useNavigation } from '../context/NavigationContext';
import { Trophy, Play, Folder, Settings, Info, ChevronRight, X, Shield, Sparkles, Check, MapPin, Globe } from 'lucide-react';
import { ClubProfile } from '../types';
import { LEAGUES, CONFEDERATIONS } from '../data/clubs';

const CONTINENTAL_CONFEDERATIONS = CONFEDERATIONS.filter(c => c.id !== 'fifa');

export const StartScreen: React.FC = () => {
  const {
    startNewGame,
    continueGame,
    hasSavedGame,
    allClubs,
    selectedClub,
    setSelectedClub,
    resetAllToCleanGame
  } = useNavigation();

  const [showClubSelectModal, setShowClubSelectModal] = useState<boolean>(false);
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [showCreditsModal, setShowCreditsModal] = useState<boolean>(false);
  const [resetSuccessMessage, setResetSuccessMessage] = useState<string | null>(null);
  const [tempClub, setTempClub] = useState<ClubProfile>(selectedClub);
  
  // Selection hierarchy: Confederation -> League -> Club (No "all" filter)
  const [selectedConfederation, setSelectedConfederation] = useState<string>(
    selectedClub.confederationId || 'concacaf'
  );
  const [selectedLeagueId, setSelectedLeagueId] = useState<string>(
    selectedClub.leagueId || 'guatemala'
  );

  const handleOpenNewGame = () => {
    setTempClub(selectedClub);
    const clubConfed = selectedClub.confederationId || 'concacaf';
    setSelectedConfederation(clubConfed);
    
    // Check if the current club's league exists in that confederation
    const leaguesInConfed = LEAGUES.filter(l => l.confederationId === clubConfed);
    if (leaguesInConfed.some(l => l.id === selectedClub.leagueId)) {
      setSelectedLeagueId(selectedClub.leagueId);
    } else if (leaguesInConfed.length > 0) {
      setSelectedLeagueId(leaguesInConfed[0].id);
    }
    setShowClubSelectModal(true);
  };

  const handleSelectConfederation = (confedId: string) => {
    setSelectedConfederation(confedId);
    const leaguesInConfed = LEAGUES.filter(l => l.confederationId === confedId);
    if (leaguesInConfed.length > 0) {
      const isCurrentLeagueInConfed = leaguesInConfed.some(l => l.id === selectedLeagueId);
      const targetLeagueId = isCurrentLeagueInConfed ? selectedLeagueId : leaguesInConfed[0].id;
      setSelectedLeagueId(targetLeagueId);

      const clubsInTarget = allClubs.filter(c => c.leagueId === targetLeagueId);
      if (clubsInTarget.length > 0 && (!tempClub || tempClub.leagueId !== targetLeagueId)) {
        setTempClub(clubsInTarget[0]);
      }
    } else {
      setSelectedLeagueId('');
    }
  };

  const handleSelectLeague = (leagueId: string) => {
    setSelectedLeagueId(leagueId);
    const clubsInLeague = allClubs.filter(c => c.leagueId === leagueId);
    if (clubsInLeague.length > 0 && (!tempClub || tempClub.leagueId !== leagueId)) {
      setTempClub(clubsInLeague[0]);
    }
  };

  const handleConfirmClub = () => {
    setShowClubSelectModal(false);
    startNewGame(tempClub);
  };

  // Leagues belonging strictly to the selected confederation
  const confederationLeagues = LEAGUES.filter(l => l.confederationId === selectedConfederation);

  // Clubs belonging strictly to the selected league
  const filteredClubs = allClubs.filter(c => c.leagueId === selectedLeagueId);

  return (
    <div
      id="start-screen-container"
      className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-x-hidden bg-[#0a0a0f] px-4 py-8 text-white select-none"
    >
      {/* Subtle stadium texture / background grid overlay */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-red-950/20 via-[#0d0d14] to-[#08080c]" />
      
      {/* Vertical subtle turf lines for authentic football feel */}
      <div className="pointer-events-none absolute inset-0 opacity-5 bg-[linear-gradient(to_right,#808080_1px,transparent_1px)] bg-[size:48px]" />

      <div className="relative z-10 mx-auto flex w-full max-w-md flex-col items-center text-center">
        
        {/* Temporada 2026 Pill Badge */}
        <div
          id="badge-season"
          className="mb-6 inline-flex items-center gap-2 rounded-full border border-red-900/60 bg-red-950/30 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-red-300 shadow-sm backdrop-blur-xs"
        >
          <Trophy className="h-3.5 w-3.5 text-amber-400" />
          <span>TEMPORADA 2026 • LIGAS CENTROAMERICANAS</span>
        </div>

        {/* Big Impactful Title */}
        <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-white uppercase font-sans drop-shadow-sm">
          CENTROAMÉRICA
        </h1>

        {/* Subtitle with accent lines */}
        <div className="my-2.5 flex items-center justify-center gap-3 w-full max-w-xs">
          <div className="h-0.5 flex-1 bg-red-600/80 rounded-full"></div>
          <span className="text-xl sm:text-2xl font-black tracking-widest text-red-500 uppercase">
            MANAGER
          </span>
          <div className="h-0.5 flex-1 bg-red-600/80 rounded-full"></div>
        </div>

        {/* Tagline */}
        <p className="mt-2 mb-8 max-w-xs text-xs sm:text-sm text-stone-300 font-normal leading-relaxed">
          Dirige tu club a la gloria. Compra, vende y conquista las ligas de Centroamérica, Sudamérica y Europa.
        </p>

        {/* Main Menu Stacked Buttons */}
        <div className="w-full space-y-3.5">
          
          {/* NUEVA PARTIDA (Vibrant Red Hero Button) */}
          <button
            id="btn-nueva-partida"
            onClick={handleOpenNewGame}
            className="group relative flex w-full items-center justify-between overflow-hidden rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 px-5 py-4 text-left font-black tracking-wide text-white shadow-lg shadow-red-950/40 transition-all duration-150 hover:from-red-500 hover:to-rose-500 active:scale-[0.98]"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 text-white backdrop-blur-xs">
                <Play className="h-5 w-5 fill-white ml-0.5" />
              </div>
              <span className="text-base sm:text-lg font-black uppercase tracking-wider">
                NUEVA PARTIDA
              </span>
            </div>
            <ChevronRight className="h-5 w-5 text-white/80 transition-transform group-hover:translate-x-1" />
          </button>

          {/* CONTINUAR (Dark Charcoal Button) */}
          <button
            id="btn-continuar"
            onClick={continueGame}
            disabled={!hasSavedGame}
            className={`group flex w-full items-center justify-between rounded-2xl border border-stone-800/80 bg-[#15151c] px-5 py-4 text-left font-bold text-white shadow-md transition-all duration-150 hover:border-stone-700 hover:bg-[#1c1c26] active:scale-[0.98] ${
              !hasSavedGame ? 'opacity-50 cursor-not-allowed' : ''
            }`}
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-stone-800/70 text-stone-300">
                <Folder className="h-5 w-5" />
              </div>
              <div className="text-left">
                <span className="block text-sm sm:text-base font-black uppercase tracking-wider text-stone-100">
                  CONTINUAR
                </span>
                {hasSavedGame && (
                  <span className="block text-[11px] text-stone-400 font-normal">
                    {selectedClub.name} • {selectedClub.countryFlag} ({selectedClub.leagueName})
                  </span>
                )}
              </div>
            </div>
            <ChevronRight className="h-5 w-5 text-stone-500 transition-transform group-hover:translate-x-1" />
          </button>

          {/* CONFIGURACIÓN */}
          <button
            id="btn-configuracion"
            onClick={() => setShowSettingsModal(true)}
            className="group flex w-full items-center justify-between rounded-2xl border border-stone-800/80 bg-[#15151c] px-5 py-4 text-left font-bold text-white shadow-md transition-all duration-150 hover:border-stone-700 hover:bg-[#1c1c26] active:scale-[0.98]"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-stone-800/70 text-stone-300">
                <Settings className="h-5 w-5" />
              </div>
              <span className="text-sm sm:text-base font-black uppercase tracking-wider text-stone-100">
                CONFIGURACIÓN
              </span>
            </div>
            <ChevronRight className="h-5 w-5 text-stone-500 transition-transform group-hover:translate-x-1" />
          </button>

          {/* CRÉDITOS */}
          <button
            id="btn-creditos"
            onClick={() => setShowCreditsModal(true)}
            className="group flex w-full items-center justify-between rounded-2xl border border-stone-800/80 bg-[#15151c] px-5 py-4 text-left font-bold text-white shadow-md transition-all duration-150 hover:border-stone-700 hover:bg-[#1c1c26] active:scale-[0.98]"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-stone-800/70 text-stone-300">
                <Info className="h-5 w-5" />
              </div>
              <span className="text-sm sm:text-base font-black uppercase tracking-wider text-stone-100">
                CRÉDITOS
              </span>
            </div>
            <ChevronRight className="h-5 w-5 text-stone-500 transition-transform group-hover:translate-x-1" />
          </button>
        </div>

        {/* Club preview info footer */}
        <div className="mt-8 text-center text-xs text-stone-400 font-mono">
          <span>CENTROAMÉRICA & WORLD MANAGER • {allClubs.length} CLUBES • {LEAGUES.length} LIGAS • CONMEBOL & UEFA</span>
        </div>
      </div>

      {/* TEAM SELECTION MODAL */}
      {showClubSelectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4 backdrop-blur-sm">
          <div className="relative flex max-h-[92vh] w-full max-w-xl flex-col rounded-2xl border border-stone-800 bg-[#121218] p-4 sm:p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <div className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-red-500" />
                <h3 className="text-base sm:text-lg font-black text-white uppercase tracking-wide">
                  Seleccionar Club
                </h3>
              </div>
              <button
                onClick={() => setShowClubSelectModal(false)}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* 1. Confederation Selector Tabs (6 Continental Confederations) */}
            <div className="mt-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase tracking-wider text-stone-400">
                  1. Confederación
                </span>
                <span className="text-[10px] font-bold text-amber-400">
                  {CONTINENTAL_CONFEDERATIONS.length} Confederaciones
                </span>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                {CONTINENTAL_CONFEDERATIONS.map((confed) => {
                  const isActive = selectedConfederation === confed.id;
                  const leaguesCount = LEAGUES.filter(l => l.confederationId === confed.id).length;
                  return (
                    <button
                      key={confed.id}
                      onClick={() => handleSelectConfederation(confed.id)}
                      className={`flex flex-col items-center justify-center rounded-xl p-2 text-center transition-all ${
                        isActive
                          ? 'bg-red-600 text-white shadow-md shadow-red-950 font-black ring-1 ring-red-400'
                          : 'border border-stone-800 bg-[#161622] text-stone-400 hover:bg-[#1f1f2e] hover:text-stone-200'
                      }`}
                    >
                      <span className="text-base">{confed.iconFlag}</span>
                      <span className="text-[11px] font-black tracking-wide leading-tight mt-0.5">
                        {confed.shortName}
                      </span>
                      <span className={`text-[9px] font-bold mt-0.5 ${isActive ? 'text-red-100' : 'text-stone-500'}`}>
                        {leaguesCount > 0 ? `${leaguesCount} ${leaguesCount === 1 ? 'Liga' : 'Ligas'}` : 'Pronto'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Country / League Buttons (Displayed clearly in a structured grid, no horizontal scroll) */}
            <div className="mt-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase tracking-wider text-stone-400">
                  2. País / Liga ({CONFEDERATIONS.find(c => c.id === selectedConfederation)?.shortName || 'Confederación'})
                </span>
                {confederationLeagues.length > 0 && (
                  <span className="text-[10px] font-bold text-sky-400">
                    {confederationLeagues.length} Países con Liga
                  </span>
                )}
              </div>

              {confederationLeagues.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-1.5 max-h-36 overflow-y-auto pr-1">
                  {confederationLeagues.map((l) => {
                    const count = allClubs.filter(c => c.leagueId === l.id).length;
                    const isLeagueActive = selectedLeagueId === l.id;
                    return (
                      <button
                        key={l.id}
                        onClick={() => handleSelectLeague(l.id)}
                        className={`flex flex-col items-start justify-between rounded-xl p-2 text-left transition-all border ${
                          isLeagueActive
                            ? 'bg-amber-500/15 border-amber-500 text-amber-200 shadow-sm ring-1 ring-amber-400/50'
                            : 'border-stone-800 bg-[#161622] text-stone-300 hover:border-stone-700 hover:bg-[#1f1f2e]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 w-full">
                          <span className="text-base">{l.countryFlag}</span>
                          <span className="text-xs font-black truncate">{l.country}</span>
                        </div>
                        <div className="mt-1 flex items-center justify-between w-full">
                          <span className="text-[10px] text-stone-400 truncate max-w-[85px]">
                            {l.name.split('(')[0].trim()}
                          </span>
                          <span
                            className={`rounded px-1 text-[9px] font-bold shrink-0 ${
                              isLeagueActive
                                ? 'bg-amber-500 text-stone-950 font-black'
                                : 'bg-stone-800 text-stone-400'
                            }`}
                          >
                            {count}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-stone-800 bg-stone-900/40 p-3 text-center">
                  <p className="text-xs font-bold text-stone-300">
                    Confederación en proceso de integración
                  </p>
                  <p className="text-[10px] text-stone-500 mt-0.5">
                    Las ligas de esta confederación estarán disponibles en próximas expansiones.
                  </p>
                </div>
              )}
            </div>

            {/* 3. Club Selection for Selected Country */}
            <div className="mt-3 flex items-center justify-between">
              <span className="text-[11px] font-black uppercase tracking-wider text-stone-400">
                3. Clubes de {confederationLeagues.find(l => l.id === selectedLeagueId)?.country || 'la Liga'}
              </span>
              <span className="text-[10px] text-stone-400">
                {filteredClubs.length} disponibles
              </span>
            </div>

            <div className="mt-1.5 flex-1 overflow-y-auto space-y-2 pr-1 max-h-60 sm:max-h-64">
              {filteredClubs.length > 0 ? (
                filteredClubs.map((club) => {
                  const isSelected = tempClub.id === club.id;
                  return (
                    <button
                      key={club.id}
                      onClick={() => setTempClub(club)}
                      className={`flex w-full items-center justify-between rounded-xl border p-2.5 sm:p-3 text-left transition-all ${
                        isSelected
                          ? 'border-red-500 bg-red-950/40 text-white ring-1 ring-red-500'
                          : 'border-stone-800 bg-[#181822] text-stone-300 hover:border-stone-700 hover:bg-[#20202d]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-black text-xs border border-white/10"
                          style={{ backgroundColor: club.primaryColor, color: club.secondaryColor || '#ffffff' }}
                        >
                          {club.shortName}
                        </div>
                        <div>
                          <div className="font-black text-white text-sm flex items-center gap-2">
                            <span>{club.name}</span>
                            <span className="text-xs">{club.countryFlag}</span>
                          </div>
                          {/* Clear identifier hint */}
                          <div className="text-[11px] font-bold text-amber-400/90 flex items-center gap-1">
                            <span>★ {club.alias}</span>
                            <span className="text-stone-400 font-normal">({club.department})</span>
                          </div>
                          <div className="text-[10px] text-stone-400">
                            {club.stadium} • Presupuesto: {club.budgetFormatted}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0 ml-2">
                        <span className="text-xs font-bold text-emerald-400">★ {club.rating}</span>
                        <span className="text-[10px] text-stone-400">{club.titles} Títulos</span>
                        {isSelected && <Check className="h-4 w-4 text-red-400 mt-1" />}
                      </div>
                    </button>
                  );
                })
              ) : (
                <div className="rounded-xl border border-stone-800 bg-[#181822] p-6 text-center text-xs text-stone-400">
                  Selecciona un país con clubes disponibles para comenzar tu partida.
                </div>
              )}
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-stone-800 pt-3">
              <div className="text-xs text-stone-400">
                Seleccionado: <strong className="text-white">{tempClub.name}</strong> ({tempClub.countryFlag})
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowClubSelectModal(false)}
                  className="rounded-xl px-3 py-2 text-xs font-bold text-stone-400 hover:bg-stone-800"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleConfirmClub}
                  className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-xs font-black uppercase tracking-wider text-white shadow-md hover:bg-red-500"
                >
                  <Play className="h-3.5 w-3.5 fill-white" />
                  Comenzar con {tempClub.shortName}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS MODAL */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-2xl border border-stone-800 bg-[#121218] p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <h3 className="text-lg font-black text-white uppercase tracking-wide">Configuración</h3>
              <button onClick={() => setShowSettingsModal(false)} className="text-stone-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs text-stone-300">
              <div className="flex items-center justify-between rounded-xl bg-stone-900 p-3 border border-stone-800">
                <span>Ligas Disponibles</span>
                <span className="font-bold text-sky-400">Guatemala 🇬🇹, Costa Rica 🇨🇷, Honduras 🇭🇳</span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-stone-900 p-3 border border-stone-800">
                <span>Velocidad de Simulación</span>
                <span className="font-bold text-red-400">Rápida (Estándar)</span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-stone-900 p-3 border border-stone-800">
                <span>Moneda de Traspasos</span>
                <span className="font-bold text-emerald-400">Dólar USD ($)</span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-stone-900 p-3 border border-stone-800">
                <span>Guardado Automático</span>
                <span className="font-bold text-emerald-400">Activado</span>
              </div>
              <div className="pt-2 space-y-2">
                {resetSuccessMessage && (
                  <div className="rounded-xl bg-emerald-950/60 border border-emerald-800/80 p-2.5 text-center text-xs font-bold text-emerald-300">
                    {resetSuccessMessage}
                  </div>
                )}
                <button
                  onClick={() => {
                    resetAllToCleanGame();
                    setResetSuccessMessage('✓ Partidas anteriores borradas y motores reiniciados al 100% limpio.');
                    setTimeout(() => {
                      setResetSuccessMessage(null);
                      setShowSettingsModal(false);
                    }, 1200);
                  }}
                  className="w-full rounded-xl bg-rose-950/60 border border-rose-800/80 px-3 py-2.5 text-xs font-bold text-rose-300 hover:bg-rose-900/80 transition-colors cursor-pointer"
                >
                  ⚠️ Restablecer y Comenzar con Motores Limpios (Borrón y Cuenta Nueva)
                </button>
              </div>
            </div>
            <div className="mt-5 text-right">
              <button
                onClick={() => setShowSettingsModal(false)}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-black uppercase text-white hover:bg-red-500"
              >
                Aceptar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREDITS MODAL */}
      {showCreditsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-2xl border border-stone-800 bg-[#121218] p-5 shadow-2xl text-center">
            <h3 className="text-lg font-black text-white uppercase tracking-wide">Centroamérica Manager</h3>
            <p className="mt-2 text-xs text-stone-400">
              Simulador táctico y financiero de clubes de Guatemala, Costa Rica y Honduras con identidades y apodos inspirados respetando derechos de autor.
            </p>
            <div className="my-4 rounded-xl bg-stone-900/90 p-3 border border-stone-800 text-xs text-stone-300">
              Preparado para albergar todas las ligas del mundo con identidades únicas.
            </div>
            <button
              onClick={() => setShowCreditsModal(false)}
              className="rounded-xl bg-stone-800 px-5 py-2 text-xs font-bold text-white hover:bg-stone-700"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
