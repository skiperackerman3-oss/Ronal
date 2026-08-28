import React from 'react';
import { useNavigation } from '../context/NavigationContext';
import { ClubEstadioInstalaciones } from '../components/club/ClubEstadioInstalaciones';

export const EstadioPage: React.FC = () => {
  const { viewingClub, selectedClub, backToHub, setActiveScreen } = useNavigation();
  const club = viewingClub || selectedClub;

  return (
    <ClubEstadioInstalaciones
      club={club}
      onBack={() => backToHub()}
      onOpenTransfers={() => setActiveScreen('fichajes')}
    />
  );
};
