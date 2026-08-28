import React from 'react';
import { NavigationProvider, useNavigation } from './context/NavigationContext';
import { StartScreen } from './pages/StartScreen';
import { GameHub } from './pages/GameHub';
import { AppLayout } from './components/layout/AppLayout';
import { PlantillaPage } from './pages/PlantillaPage';
import { CalendarioPage } from './pages/CalendarioPage';
import { FichajesPage } from './pages/FichajesPage';
import { ClasificacionPage } from './pages/ClasificacionPage';
import { EconomiaPage } from './pages/EconomiaPage';
import { CopasPage } from './pages/CopasPage';
import { MundoPage } from './pages/MundoPage';
import { EstadioPage } from './pages/EstadioPage';
import { CanteraPage } from './pages/CanteraPage';
import { ClubDetailView } from './components/club/ClubDetailView';
import { ALL_DATABASE_CLUBS } from './data/clubs';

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

    return <AppLayout>{renderModuleContent()}</AppLayout>;
  };

  return (
    <>
      {renderContent()}

      {inspectedClub && (
        <div className="fixed inset-0 z-[100] flex flex-col bg-[#0b0b10]/95 backdrop-blur-md overflow-y-auto animate-fadeIn p-2 sm:p-4">
          <div className="w-full max-w-6xl mx-auto min-h-screen">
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
