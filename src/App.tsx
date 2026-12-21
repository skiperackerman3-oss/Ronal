import React, { Suspense, lazy } from 'react';
import { NavigationProvider, useNavigation } from './context/NavigationContext';
import { StartScreen } from './pages/StartScreen';
import { GameHub } from './pages/GameHub';
import { AppLayout } from './components/layout/AppLayout';
import { ALL_DATABASE_CLUBS } from './data/clubs';

const PlantillaPage = lazy(() => import('./pages/PlantillaPage').then(m => ({ default: m.PlantillaPage })));
const CalendarioPage = lazy(() => import('./pages/CalendarioPage').then(m => ({ default: m.CalendarioPage })));
const FichajesPage = lazy(() => import('./pages/FichajesPage').then(m => ({ default: m.FichajesPage })));
const ClasificacionPage = lazy(() => import('./pages/ClasificacionPage').then(m => ({ default: m.ClasificacionPage })));
const EconomiaPage = lazy(() => import('./pages/EconomiaPage').then(m => ({ default: m.EconomiaPage })));
const CopasPage = lazy(() => import('./pages/CopasPage').then(m => ({ default: m.CopasPage })));
const MundoPage = lazy(() => import('./pages/MundoPage').then(m => ({ default: m.MundoPage })));
const EstadioPage = lazy(() => import('./pages/EstadioPage').then(m => ({ default: m.EstadioPage })));
const CanteraPage = lazy(() => import('./pages/CanteraPage').then(m => ({ default: m.CanteraPage })));
const ClubDetailView = lazy(() => import('./components/club/ClubDetailView').then(m => ({ default: m.ClubDetailView })));

const ModuleLoadingFallback: React.FC = () => (
  <div className="flex items-center justify-center min-h-[40vh] text-stone-400 text-xs font-bold uppercase tracking-wider">
    Cargando módulo...
  </div>
);

const MainRouter: React.FC = () => {
  const { 
    currentView, 
    activeScreen, 
    inspectedClub, 
    inspectedClubInitialTab, 
    closeInspectedClub, 
    openModule 
  } = useNavigation();

  const renderContent = () => {
    // Screen 1: Start / Welcome Screen
    if (currentView === 'start-menu') {
      return <StartScreen />;
    }

    // Screen 2: In-Game 3-Column Hub Menu
    if (currentView === 'game-hub') {
      return <GameHub />;
    }

    // Module Screens with "Volver al Menú" and top tabs
    const renderModuleContent = () => {
      switch (activeScreen) {
        case 'plantilla':
          return <PlantillaPage />;
        case 'calendario':
          return <CalendarioPage />;
        case 'fichajes':
          return <FichajesPage />;
        case 'clasificacion':
          return <ClasificacionPage />;
        case 'copas':
          return <CopasPage />;
        case 'economia':
          return <EconomiaPage />;
        case 'estadio':
          return <EstadioPage />;
        case 'cantera':
          return <CanteraPage />;
        case 'mundo':
          return <MundoPage />;
        default:
          return <PlantillaPage />;
      }
    };

    return (
      <AppLayout>
        <Suspense fallback={<ModuleLoadingFallback />}>
          {renderModuleContent()}
        </Suspense>
      </AppLayout>
    );
  };

  return (
    <>
      {renderContent()}

      {inspectedClub && (
        <div className="fixed inset-0 z-[100] flex flex-col bg-[#0b0b10]/98 overflow-y-auto animate-fadeIn p-2 sm:p-4 safe-area-top safe-area-bottom">
          <div className="w-full max-w-6xl mx-auto min-h-screen">
            <Suspense fallback={<ModuleLoadingFallback />}>
              <ClubDetailView
                club={inspectedClub}
                initialTab={inspectedClubInitialTab}
                allLeagueClubs={ALL_DATABASE_CLUBS.filter(c => c.leagueId === inspectedClub.leagueId)}
                onBack={closeInspectedClub}
                onOpenTransfers={() => {
                  closeInspectedClub();
                  openModule('fichajes');
                }}
              />
            </Suspense>
          </div>
        </div>
      )}
    </>
  );
};

export function App() {
  return (
    <NavigationProvider>
      <MainRouter />
    </NavigationProvider>
  );
}

export default App;
