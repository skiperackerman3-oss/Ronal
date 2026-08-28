import fs from 'fs';

let code = fs.readFileSync('src/pages/ClasificacionPage.tsx', 'utf8');

// Add setViewingClubId, setActiveScreen if they are not there
if (!code.includes('setViewingClubId')) {
  code = code.replace(
    /const \{ selectedClub, gameRound, seasonYear, tournamentType, gameSeed, getTournamentTitle, recordedResults, viewingLeagueId \} = useNavigation\(\);/,
    'const { selectedClub, gameRound, seasonYear, tournamentType, gameSeed, getTournamentTitle, recordedResults, viewingLeagueId, setViewingClubId, setActiveScreen } = useNavigation();'
  );
}

// Add handleClubClick
if (!code.includes('handleClubClick')) {
  code = code.replace(
    /const activeTournamentName = getTournamentTitle\(activeLeagueId\);/,
    `const activeTournamentName = getTournamentTitle(activeLeagueId);
  
  const handleClubClick = (clubId: string) => {
    setViewingClubId(clubId);
    setActiveScreen('plantilla');
  };`
  );
}

// Modify tr to include onClick and cursor-pointer class
code = code.replace(/<tr key=\{row\.club\.id\} className=\{rowBg\}>/g, '<tr key={row.club.id} onClick={() => handleClubClick(row.club.id)} className={`cursor-pointer transition-colors ${rowBg}`}>');

fs.writeFileSync('src/pages/ClasificacionPage.tsx', code);
