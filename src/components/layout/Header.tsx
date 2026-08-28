import React from 'react';
import { useNavigation } from '../../context/NavigationContext';
import { ChevronLeft, Trophy, Calendar, Users, ArrowLeftRight, Wallet, Shield, FastForward, Globe, Building, Sprout } from 'lucide-react';
import { ScreenId } from '../../types';

export const Header: React.FC = () => {
  const {
    activeScreen,
    setActiveScreen,
    selectedClub,
    viewingClub,
    viewingClubId,
    setViewingClubId,
    backToHub,
    gameRound,
    gameDate,
    advanceRound
  } = useNavigation();

  const isViewingOtherClub = viewingClubId !== null && viewingClubId !== selectedClub.id;

  const handleBack = () => {
    if (isViewingOtherClub) {
      setViewingClubId(null);
      setActiveScreen('clasificacion');
    } else if (activeScreen === 'clasificacion') {
      setActiveScreen('mundo');
    } else {
      backToHub();
    }
  };

  const coreTabs: { id: ScreenId; label: string; icon: any }[] = [
    { id: 'plantilla', label: 'Plantilla', icon: Users },
    { id: 'cantera', label: 'Cantera', icon: Sprout },
    { id: 'estadio', label: 'Instalaciones', icon: Building },
    { id: 'calendario', label: 'Calendario', icon: Calendar },
    { id: 'mundo', label: 'Mundo', icon: Globe },
    { id: 'fichajes', label: 'Mercado', icon: ArrowLeftRight },
    { id: 'economia', label: 'Finanzas', icon: Wallet }
  ];

  return (
    <header
      id="app-header"
      className="sticky top-0 z-30 flex flex-col border-b border-stone-800 bg-[#101018]/95 px-3 py-2.5 backdrop-blur-md sm:px-6"
    >
      {/* Upper Navigation Bar */}
      <div className="flex items-center justify-between">
        {/* Back to Hub Button */}
        <button
          id="btn-back-to-hub"
          onClick={handleBack}
          className="inline-flex items-center gap-1.5 rounded-xl border border-stone-700 bg-[#181824] px-3 py-1.5 text-xs font-bold text-stone-200 hover:border-red-500 hover:bg-red-950/40 hover:text-white transition-all active:scale-95"
        >
          <ChevronLeft className="h-4 w-4 text-red-500" />
          <span>
            {isViewingOtherClub 
              ? 'Volver a Liga' 
              : activeScreen === 'clasificacion' 
                ? 'Volver a Mundo' 
                : 'Volver al Menú'}
          </span>
        </button>

        {/* Club Profile & Currency */}
        <div className="flex items-center gap-2.5">
          <span className="text-xl">{viewingClub.countryFlag}</span>
          <div className="text-right leading-none">
            <span className="block text-xs font-black uppercase text-white tracking-wide">
              {viewingClub.name}
            </span>
            <span className="block text-[10px] text-stone-400 font-mono mt-0.5">
              Jornada {gameRound} • Presupuesto: <span className="text-emerald-400 font-bold">{viewingClub.budgetFormatted}</span>
            </span>
          </div>

          <button
            id="btn-header-advance"
            onClick={advanceRound}
            title="Avanzar a siguiente fecha"
            className="ml-1 inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-xs font-black uppercase text-white hover:bg-red-500 active:scale-95 transition-all"
          >
            <FastForward className="h-3 w-3" />
            <span className="hidden sm:inline">Avanzar</span>
          </button>
        </div>
      </div>

      {/* Core Module Navigation Tabs */}
      <nav className="mt-2 flex items-center justify-start sm:justify-between gap-1 overflow-x-auto no-scrollbar rounded-xl bg-[#151520] p-1 border border-stone-800">
        {coreTabs.map((tab) => {
          const isActive = activeScreen === tab.id || (tab.id === 'mundo' && activeScreen === 'clasificacion');
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              id={`tab-nav-${tab.id}`}
              onClick={() => setActiveScreen(tab.id)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 px-2 text-xs font-bold transition-all ${
                isActive
                  ? 'bg-red-600 text-white shadow-sm shadow-red-950'
                  : 'text-stone-400 hover:text-stone-200 hover:bg-stone-800/60'
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${isActive ? 'text-white' : 'text-stone-400'}`} />
              <span className="whitespace-nowrap">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
};
