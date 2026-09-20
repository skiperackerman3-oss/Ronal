const fs = require('fs');
const file = 'src/context/NavigationContext.tsx';
let content = fs.readFileSync(file, 'utf8');

const target = `    // Process cup matches simulation and awards for this round across all active cups`;
const replacement = `    // Simulate background CPU vs CPU league matches for the current round
    try {
      const leagueClubs = ALL_DATABASE_CLUBS.filter(c => c.leagueId === selectedClub.leagueId);
      const schedule = generateLeagueSchedule(selectedClub.leagueId, leagueClubs, gameRound, seasonYear, tournamentType, gameSeed, recordedResults, selectedClub.id);
      
      const cpuMatches = schedule.filter(m => m.round === gameRound && m.competitionType === 'LIGA' && (!actualMatch || m.id !== actualMatch.id));
      
      cpuMatches.forEach(cpuMatch => {
        // Double check against latest storage since recordMatchResult updates it
        const currentStorage = getSavedRecordedResults();
        if (!currentStorage[cpuMatch.id]) {
          const homeRoster = getCompleteClubRoster(cpuMatch.homeTeam);
          const awayRoster = getCompleteClubRoster(cpuMatch.awayTeam);
          const simRes = simulateFullMatch(cpuMatch, homeRoster, awayRoster, selectedClub.id);
          recordMatchResult(cpuMatch.id, simRes.homeGoals, simRes.awayGoals, simRes.matchState);
        }
      });
    } catch (e) {
      console.error("Error simulating background league matches:", e);
    }

    // Process cup matches simulation and awards for this round across all active cups`;

content = content.replace(target, replacement);
fs.writeFileSync(file, content);
console.log("Patched successfully");
