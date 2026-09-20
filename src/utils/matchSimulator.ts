import { ClubProfile, Player, ScheduledMatch, MatchState } from '../types';
import { createInitialMatchState, simulateMatchMinute, substitutePlayer } from './matchEngine';
import { getCompleteClubRoster } from './players';

export interface FullMatchSimulationResult {
  homeGoals: number;
  awayGoals: number;
  matchState: MatchState;
}

/**
 * Creates a synthetic squad of players for quick simulation when full club data is not present
 */
function createSyntheticRoster(clubId: string, baseRating: number): Player[] {
  const positions: ('POR' | 'DEF' | 'MED' | 'DEL')[] = [
    'POR', 'POR',
    'DEF', 'DEF', 'DEF', 'DEF', 'DEF', 'DEF',
    'MED', 'MED', 'MED', 'MED', 'MED', 'MED',
    'DEL', 'DEL', 'DEL', 'DEL'
  ];

  return positions.map((pos, idx) => {
    // Slight realistic rating variance around base rating (-2 to +2)
    const ratingVar = ((idx * 7) % 5) - 2;
    const rating = Math.max(38, Math.min(94, Math.round(baseRating + ratingVar)));
    return {
      id: `synth_${clubId}_${idx}`,
      name: `Jugador ${idx + 1}`,
      position: pos,
      rating,
      potential: rating + 3,
      age: 22 + (idx % 10),
      marketValueUSD: 50000,
      monthlyWageUSD: 1000,
      valueFormatted: '$50,000',
      wageFormatted: '$1,000',
      nationality: 'Nacional',
      flag: '⚽',
      isStarter: idx < 11
    };
  });
}

/**
 * Simulates a complete 90-minute match using the CANONICAL Match Engine (src/utils/matchEngine.ts)
 * Minute by minute, with tactical AI substitutions, real events, player ratings, cards and stats.
 */
export function simulateFullMatch(
  match: ScheduledMatch,
  homeRosterParam?: Player[],
  awayRosterParam?: Player[],
  userClubId: string = '',
  customRng?: () => number
): FullMatchSimulationResult {
  const homeRoster = (homeRosterParam && homeRosterParam.length >= 11)
    ? homeRosterParam
    : (match.homeTeam ? getCompleteClubRoster(match.homeTeam) : createSyntheticRoster(match.homeTeam?.id || 'home', match.homeTeam?.rating || 60));

  const awayRoster = (awayRosterParam && awayRosterParam.length >= 11)
    ? awayRosterParam
    : (match.awayTeam ? getCompleteClubRoster(match.awayTeam) : createSyntheticRoster(match.awayTeam?.id || 'away', match.awayTeam?.rating || 60));

  // Initialize match state using canonical factory
  let state = createInitialMatchState(match, homeRoster, awayRoster, userClubId, customRng);
  state.status = 'PLAYING';

  // Run full 90-minute simulation
  for (let minute = 1; minute <= 90; minute++) {
    state = simulateMatchMinute(state, customRng);

    // AI tactical substitutions around minute 65 and 75
    if (minute === 65 || minute === 75) {
      (['home', 'away'] as const).forEach(teamKey => {
        const isHome = teamKey === 'home';
        const lineup = isHome ? state.homeLineup : state.awayLineup;
        const bench = isHome ? state.homeBench : state.awayBench;
        const subsUsed = isHome ? state.homeSubsUsed : state.awaySubsUsed;

        if (subsUsed < 3 && bench && bench.length > 0) {
          const tired = lineup.find(p => !p.isSubbedOut && (p.stamina < 62 || p.injured));
          const subIn = bench.find(p => !p.isSubbedIn && !p.injured && (!tired || p.player.position === tired.player.position));
          if (tired && subIn) {
            state = substitutePlayer(state, teamKey, tired.player.id, subIn.player.id);
          }
        }
      });
    }
  }

  // Trigger final whistle transition
  state = simulateMatchMinute(state, customRng);

  return {
    homeGoals: state.homeScore,
    awayGoals: state.awayScore,
    matchState: state
  };
}

/**
 * Quick score generator adapter for legacy call sites or numeric rating inputs.
 * Directly executes the canonical match engine under the hood.
 */
export function simulateQuickScore(
  homeClubOrRating: ClubProfile | number,
  awayClubOrRating: ClubProfile | number,
  userClubId: string = '',
  customRng?: () => number
): FullMatchSimulationResult {
  let homeTeam: ClubProfile;
  let awayTeam: ClubProfile;
  let homeRoster: Player[] | undefined;
  let awayRoster: Player[] | undefined;

  if (typeof homeClubOrRating === 'number') {
    homeTeam = {
      id: 'synth_home',
      name: 'Equipo Local',
      rating: homeClubOrRating,
      leagueId: 'generic',
      leagueName: 'Liga',
      alias: 'LOC',
      shortName: 'LOC',
      country: 'Local',
      countryFlag: '⚽',
      department: '',
      city: '',
      stadium: 'Estadio Local',
      stadiumCapacity: '15000',
      budgetFormatted: '$1,000,000',
      wageBudgetFormatted: '$50,000',
      primaryColor: '#1e3a8a',
      secondaryColor: '#ffffff',
      titles: 0,
      realReferenceHint: ''
    };
    homeRoster = createSyntheticRoster('synth_home', homeClubOrRating);
  } else {
    homeTeam = homeClubOrRating;
    homeRoster = getCompleteClubRoster(homeClubOrRating);
  }

  if (typeof awayClubOrRating === 'number') {
    awayTeam = {
      id: 'synth_away',
      name: 'Equipo Visitante',
      rating: awayClubOrRating,
      leagueId: 'generic',
      leagueName: 'Liga',
      alias: 'VIS',
      shortName: 'VIS',
      country: 'Visitante',
      countryFlag: '⚽',
      department: '',
      city: '',
      stadium: 'Estadio Visitante',
      stadiumCapacity: '15000',
      budgetFormatted: '$1,000,000',
      wageBudgetFormatted: '$50,000',
      primaryColor: '#b91c1c',
      secondaryColor: '#ffffff',
      titles: 0,
      realReferenceHint: ''
    };
    awayRoster = createSyntheticRoster('synth_away', awayClubOrRating);
  } else {
    awayTeam = awayClubOrRating;
    awayRoster = getCompleteClubRoster(awayClubOrRating);
  }

  const dummyMatch: ScheduledMatch = {
    id: `quick_sim_${homeTeam.id}_vs_${awayTeam.id}`,
    leagueId: homeTeam.leagueId || 'league',
    round: 1,
    roundName: 'Jornada 1',
    date: new Date().toISOString(),
    homeTeam,
    awayTeam,
    stadium: homeTeam.stadium || 'Estadio',
    competitionType: 'LIGA',
    competitionName: homeTeam.leagueName || 'Liga',
    status: 'SCHEDULED'
  };

  return simulateFullMatch(dummyMatch, homeRoster, awayRoster, userClubId, customRng);
}
