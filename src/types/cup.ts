import {
  CompetitionGroup,
  CupBracketRound,
  CompetitionFixtureMatch,
  CompetitionTopScorer,
  CompetitionHistoricalChampion
} from './index';

export interface DynamicCupTournamentState {
  id: string;
  name: string;
  isNational: boolean;
  leagueId?: string;
  confederationId?: string;
  currentPhaseIndex: number;
  currentPhaseName: string;
  isCompleted: boolean;
  championTeamName?: string;
  runnerUpTeamName?: string;
  qualifiedToNextCup?: string[]; // Teams that earned qualification to Concacaf Champions Cup / FIFA CWC
  groups: CompetitionGroup[];
  bracket: CupBracketRound[];
  playInBracket?: CupBracketRound[]; // For Copa Centroamericana 2-berth play-in repechaje
  fixtureMatches: CompetitionFixtureMatch[];
  topScorers: CompetitionTopScorer[];
  historicalChampions: CompetitionHistoricalChampion[];
  awardedUserPrizes: string[]; // Track prize IDs awarded to prevent duplicates
}

export interface CupPrizeEvent {
  tournamentId: string;
  tournamentName: string;
  stageName: string;
  prizeUSD: number;
  description: string;
  isChampion?: boolean;
}
