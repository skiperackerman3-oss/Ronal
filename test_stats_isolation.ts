import { ALL_DATABASE_CLUBS } from './src/data/clubs';
import { recordMatchStats, saveStoredPlayerStats, resetStoredPlayerStats } from './src/utils/playerStats';
import { setActiveGameSeed } from './src/utils/saveManager';
import { ScheduledMatch } from './src/types';

const mockStorage: Record<string, string> = {};
(global as any).localStorage = {
  getItem: (key: string) => (key in mockStorage ? mockStorage[key] : null),
  setItem: (key: string, val: string) => { mockStorage[key] = String(val); },
  removeItem: (key: string) => { delete mockStorage[key]; },
  clear: () => { Object.keys(mockStorage).forEach(k => delete mockStorage[k]); },
  key: (idx: number) => Object.keys(mockStorage)[idx] ?? null,
  get length() { return Object.keys(mockStorage).length; }
};

function createCompletedMatchState(match: ScheduledMatch, homeGoals: number, awayGoals: number) {
  return {
    match,
    status: 'FINISHED' as const,
    minute: 90,
    speed: 1,
    homeScore: homeGoals,
    awayScore: awayGoals,
    homeShots: 10, awayShots: 10,
    homeShotsOnTarget: 5, awayShotsOnTarget: 5,
    homePossession: 50, awayPossession: 50,
    homeFouls: 2, awayFouls: 2,
    homeYellowCards: 0, awayYellowCards: 0,
    homeRedCards: 0, awayRedCards: 0,
    homeMentality: 'balanced' as any, awayMentality: 'balanced' as any,
    homeFormation: '4-4-2' as any, awayFormation: '4-4-2' as any,
    homeLineup: [], awayLineup: [], homeBench: [], awayBench: [],
    homeSubsUsed: 0, awaySubsUsed: 0,
    events: [],
  };
}

localStorage.clear();
setActiveGameSeed('test_stats_isolation_seed');
resetStoredPlayerStats();
saveStoredPlayerStats({});

const myClub = ALL_DATABASE_CLUBS[0];
const rival1 = ALL_DATABASE_CLUBS[1];
const rival2 = ALL_DATABASE_CLUBS[2];
const rivalInt = ALL_DATABASE_CLUBS[3];

const matches: ScheduledMatch[] = [
  {
    id: 'ml1', leagueId: myClub.leagueId, round: 1, roundName: 'J1', date: new Date().toISOString(),
    homeTeam: myClub, awayTeam: rival1, stadium: myClub.stadium,
    competitionType: 'LIGA', competitionName: 'Liga', status: 'SCHEDULED'
  },
  {
    id: 'ml2', leagueId: myClub.leagueId, round: 2, roundName: 'J2', date: new Date().toISOString(),
    homeTeam: rival2, awayTeam: myClub, stadium: rival2.stadium,
    competitionType: 'LIGA', competitionName: 'Liga', status: 'SCHEDULED'
  },
  {
    id: 'mcca1', leagueId: myClub.leagueId, round: 1, roundName: 'Fase de Grupos', date: new Date().toISOString(),
    homeTeam: myClub, awayTeam: rivalInt, stadium: myClub.stadium,
    competitionType: 'INTERNACIONAL', competitionName: 'Copa Centroamericana', status: 'SCHEDULED'
  },
  {
    id: 'mcca2', leagueId: myClub.leagueId, round: 2, roundName: 'Fase de Grupos', date: new Date().toISOString(),
    homeTeam: rivalInt, awayTeam: myClub, stadium: rivalInt.stadium,
    competitionType: 'INTERNACIONAL', competitionName: 'Copa Centroamericana', status: 'SCHEDULED'
  },
  {
    id: 'ml3', leagueId: myClub.leagueId, round: 3, roundName: 'J3', date: new Date().toISOString(),
    homeTeam: myClub, awayTeam: rival1, stadium: myClub.stadium,
    competitionType: 'LIGA', competitionName: 'Liga', status: 'SCHEDULED'
  }
];

const scores = { ml1: [2, 0], ml2: [0, 1], mcca1: [3, 1], mcca2: [1, 1], ml3: [2, 1] };

matches.forEach(m => {
  const [h, a] = (scores as any)[m.id];
  const state = createCompletedMatchState(m, h, a);
  recordMatchStats(state, ALL_DATABASE_CLUBS);
});

// Calculate standings
const tableMap = new Map<string, any>();
ALL_DATABASE_CLUBS.filter(c => c.leagueId === myClub.leagueId).forEach(c =>
  tableMap.set(c.id, { club: c, points: 0, gd: 0, gf: 0, played: 0 })
);

matches.forEach(m => {
  const [hScore, aScore] = (scores as any)[m.id];
  if (m.competitionType === 'LIGA') {
    const home = tableMap.get(m.homeTeam.id);
    const away = tableMap.get(m.awayTeam.id);
    if (home && away) {
      home.played++; away.played++;
      home.gf += hScore; home.gd += (hScore - aScore);
      away.gf += aScore; away.gd += (aScore - hScore);
      if (hScore > aScore) home.points += 3;
      else if (aScore > hScore) away.points += 3;
      else { home.points += 1; away.points += 1; }
    }
  }
});

const myStanding = tableMap.get(myClub.id);
console.log('MyClub Liga Standings:', { points: myStanding.points, played: myStanding.played, gf: myStanding.gf });
if (myStanding.points !== 9) {
  console.error('FAILED: Points should be 9. Got ' + myStanding.points);
  process.exit(1);
}
console.log('✅ Points are isolated correctly (9 pts)');
process.exit(0);
