export type AppView = 'start-menu' | 'team-select' | 'game-hub' | 'module-view' | 'settings-modal' | 'credits-modal';

export type ScreenId =
  | 'plantilla'
  | 'calendario'
  | 'clasificacion'
  | 'copas'
  | 'fichajes'
  | 'economia'
  | 'entrenamiento'
  | 'estadio'
  | 'cantera'
  | 'estadisticas'
  | 'historia'
  | 'premios'
  | 'noticias'
  | 'mundo';

export interface GridMenuItem {
  id: ScreenId;
  title: string;
  subtitle: string;
  iconName: string;
  badge?: string;
  isCore?: boolean;
}

export type AgentPersonality = 
  | 'CODICIOSO'
  | 'COMPRENSIVO'
  | 'DESARROLLO'
  | 'EXIGENTE'
  | 'SUPER_AGENTE';

export interface PlayerAgent {
  id: string;
  name: string;
  agencyName: string;
  personality: AgentPersonality;
  personalityLabel: string;
  badgeColor: string;
  description: string;
  quote: string;
  commissionPct: number;
  greedMultiplier: number;
  patienceRating: number;
  demandsMinutes: boolean;
  avatarSeed: string;
}

export interface Player {
  id: string;
  name: string;
  age: number;
  position: 'POR' | 'DEF' | 'MED' | 'DEL';
  rating: number;
  valueFormatted: string;
  wageFormatted: string;
  nationality: string;
  flag: string;
  contractYears?: number; // Contract duration remaining in years
  releaseClauseUSD?: number; // Release / Buyout Clause in USD
  releaseClauseFormatted?: string; // Formatted release clause
  agent?: PlayerAgent;
  isLoanedOut?: boolean;
  loanedTo?: string;
  isStarter?: boolean;
  progressionPercent?: number; // 0-100% progress to next level
  marketInterest?: string; // e.g. "Real Madrid", "Monitoreado en Europa"
  hypeFactor?: number; // multiplier for market value
  potential?: number; // Hidden Potential ceiling (e.g. 40-95)
  potentialRevealed?: boolean; // Whether scouting report has unlocked it
  potentialStatus?: 'DESCONOCIDO' | 'LIMITADO' | 'REGULAR' | 'PROMETEDOR' | 'ESTRELLA_MUNDIAL';
  standoutMatchesCount?: number; // Matches with rating >= 7.6 or goal/assist/MVP
  poorMatchesCount?: number; // Matches with poor rating < 5.8 or negative impact
  scoutingReportSummary?: string; // Scout's qualitative assessment
}

export interface LeagueInfo {
  id: string;
  confederationId: 'concacaf' | 'uefa' | 'conmebol' | 'caf' | 'afc' | 'ofc';
  name: string;
  country: string;
  countryFlag: string;
  shortCode: string;
  season: string;
  tier?: number; // 1 = Primera división, 2 = Segunda, etc.
  totalTeams?: number;
  cupName?: string;
}

export interface TournamentRules {
  leagueId: string;
  format: 'apertura_clausura' | 'annual_league' | 'playoff_bracket' | 'conferencias_playoffs';
  formatName: string;
  formatDescription: string;
  totalRounds: number;
  playoffSpots: number;
  playoffFormat: string;
  relegationSpots: number;
  relegationSystem: string;
  internationalSpots: number;
  internationalQualification: string;
  foreignPlayerLimit: number;
  foreignPlayerDetails: string;
  youthRule: string;
  varEnabled: boolean;
  tiebreakers: string[];
}

import type {
  LineupResolutionStatus,
  CanonicalBlockedReason,
  InvalidPlayerPositionDetail,
  InvalidPlayerRatingDetail,
  IneligiblePlayerDetail,
  BlockedMatchClubDiagnostic,
  BlockedMatchDetails,
  BlockedMatchRecord
} from './match';

export type {
  LineupResolutionStatus,
  CanonicalBlockedReason,
  InvalidPlayerPositionDetail,
  InvalidPlayerRatingDetail,
  IneligiblePlayerDetail,
  BlockedMatchClubDiagnostic,
  BlockedMatchDetails,
  BlockedMatchRecord
};



export interface ScheduledMatch {
  id: string;
  leagueId: string;
  round: number; // LEGACY: Índice de compatibilidad
  week?: number; // Semana temporal global del calendario
  competitionRound?: number; // Jornada o fecha competitiva propia de la competición
  roundName: string;
  date: string;
  homeTeam: ClubProfile;
  awayTeam: ClubProfile;
  stadium: string;
  competitionType: 'LIGA' | 'COPA_NACIONAL' | 'INTERNACIONAL';
  competitionName: string;
  status: 'SCHEDULED' | 'POSTPONED' | 'LIVE' | 'FINISHED' | 'BLOCKED';
  homeScore?: number;
  awayScore?: number;
  attendance?: number;
  originalDate?: string;
  originalRound?: number;
  postponedReason?: string;
  rescheduledDate?: string;
  rescheduledRound?: number;
  wasPostponed?: boolean;
  isNeutral?: boolean;
  blockedReason?: CanonicalBlockedReason;
  blockedDetails?: BlockedMatchDetails;
}

export interface CupBracketMatch {
  id: string;
  homeTeamName: string;
  awayTeamName: string;
  homeTeamFlag?: string;
  awayTeamFlag?: string;
  homeScore?: number;
  awayScore?: number;
  aggregateScore?: string;
  penaltyScore?: string;
  winnerTeamName?: string;
  isUserClub?: boolean;
  date?: string;
  status: 'SCHEDULED' | 'FINISHED' | 'LIVE';
  legInfo?: string; // e.g. "Ida", "Vuelta", "Partido Único"
}

export interface CupBracketRound {
  name: string; // e.g. "Dieciseisavos de Final", "Octavos de Final", "Cuartos de Final", "Semifinales", "Gran Final"
  matches: CupBracketMatch[];
}

export interface CompetitionGroupStanding {
  pos: number;
  teamName: string;
  teamFlag: string;
  teamShortName?: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
  status?: 'QUALIFIED' | 'PLAYIN' | 'ELIMINATED';
  form?: ('W' | 'D' | 'L')[];
}

export interface CompetitionGroup {
  name: string; // e.g. "Grupo A", "Grupo B"
  teams: CompetitionGroupStanding[];
}

export interface CompetitionTopScorer {
  pos: number;
  name: string;
  teamName: string;
  teamFlag: string;
  position: string;
  goals: number;
  matches: number;
  assists?: number;
  penalties?: number;
}

export interface CompetitionFixtureMatch {
  id: string;
  phase: string;
  date: string;
  homeTeamName: string;
  homeTeamFlag: string;
  awayTeamName: string;
  awayTeamFlag: string;
  homeScore?: number;
  awayScore?: number;
  penaltyScore?: string;
  stadium?: string;
  status: 'SCHEDULED' | 'FINISHED' | 'LIVE';
  legInfo?: string;
}

export interface CompetitionHistoricalChampion {
  year: number;
  champion: string;
  championFlag: string;
  runnerUp: string;
  runnerUpFlag: string;
  score: string;
  notes?: string;
}

export interface NationalCupInfo {
  id: string;
  leagueId: string;
  country: string;
  countryFlag: string;
  confederationId: 'concacaf' | 'uefa' | 'conmebol' | 'caf' | 'afc' | 'ofc' | 'fifa';
  name: string;
  shortName: string;
  alias: string;
  trophyIcon: string;
  organizer: string;
  foundedYear: number;
  teamsCount: number;
  format: string;
  formatDescription: string;
  currentPhase: string;
  defendingChampion: string;
  internationalSpotPrize: string;
  cashPrizeFormatted: string;
  regulations: {
    matchDuration: string;
    extraTimeRule: string;
    penaltiesRule: string;
    substitutionRule: string;
    varRule: string;
    foreignLimitRule: string;
    youthRule: string;
    awayGoalsRule: string;
  };
  sampleBracket?: CupBracketRound[];
  groups?: CompetitionGroup[];
  topScorers?: CompetitionTopScorer[];
  fixtureMatches?: CompetitionFixtureMatch[];
  historicalChampions?: CompetitionHistoricalChampion[];
}

export interface InternationalCompetition {
  id: string;
  confederationId: 'concacaf' | 'uefa' | 'conmebol' | 'caf' | 'afc' | 'ofc' | 'fifa';
  name: string;
  shortName: string;
  alias: string;
  trophyIcon: string;
  format: string;
  formatDescription?: string;
  currentPhase: string;
  teamsCount: number;
  defendingChampionHint: string;
  prizePool?: string;
  qualificationRule?: string;
  officialRegulations?: {
    matchDuration: string;
    awayGoalRule: string;
    extraTimeAndPenalties: string;
    varRule: string;
    substitutionLimit: string;
    championPrize: string;
  };
  sampleBracket?: CupBracketRound[];
  groups?: CompetitionGroup[];
  topScorers?: CompetitionTopScorer[];
  fixtureMatches?: CompetitionFixtureMatch[];
  historicalChampions?: CompetitionHistoricalChampion[];
}

export interface ConfederationInfo {
  id: 'concacaf' | 'uefa' | 'conmebol' | 'caf' | 'afc' | 'ofc' | 'fifa';
  name: string;
  shortName: string;
  region: string;
  iconFlag: string;
  leaguesCount: number;
}

export type TournamentType = 'Apertura' | 'Clausura' | 'Anual';

export interface SeasonHistoryEntry {
  id: string;
  seasonYear: number;
  tournamentType: TournamentType;
  tournamentName: string;
  leagueId: string;
  leagueName: string;
  countryFlag: string;
  championId: string;
  championName: string;
  championShortName: string;
  championPrimaryColor: string;
  runnerUpId?: string;
  runnerUpName?: string;
  userClubId: string;
  userIsChampion: boolean;
  dateCompleted: string;
}

export interface ClubProfile {
  id: string;
  leagueId: string;
  leagueName: string;
  confederationId?: 'concacaf' | 'uefa' | 'conmebol' | 'caf' | 'afc' | 'ofc';
  name: string; // Fictional stylized name (e.g. "C.D. Cremas Capital", "Rojos de la Ciudad")
  realReferenceHint: string; // Clarifying nickname/hint for identification without infringing (e.g. "Albos de la Capital / Ex-Comunicaciones")
  alias: string;
  shortName: string;
  country: string;
  countryFlag: string;
  department: string;
  city: string;
  stadium: string;
  stadiumCapacity: string;
  budgetFormatted: string;
  wageBudgetFormatted: string;
  primaryColor: string;
  secondaryColor: string;
  rating: number;
  dynamicRating?: number;
  titles: number;
  leaguePoints?: number;
  leaguePlayed?: number;
  goalDiff?: number;
  players?: Player[];
}

export interface StandingRow {
  position: number;
  club: ClubProfile;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
}

export interface NationalFederation {
  id: string;
  name: string;
  acronym: string;
  country: string;
  countryFlag: string;
  confederationId: 'concacaf' | 'uefa' | 'conmebol' | 'caf' | 'afc' | 'ofc';
  foundedYear: number;
  presidentName: string;
  headquarters: string;
  officialWebsite: string;
  nationalLeagueName: string;
  nationalCupName: string;
}

export type Mentality = 'defensive' | 'balanced' | 'attacking' | 'ultra_attacking';
export type Formation = '4-4-2' | '4-3-3' | '3-5-2' | '5-3-2' | '3-4-3';

export interface GoalEventRecord {
  minute: number;
  team: 'home' | 'away';
  scorerId?: string;
  scorerName: string;
  assistId?: string;
  assistName?: string;
}

export interface RecordedMatchResult {
  homeScore: number;
  awayScore: number;
  goalEvents?: GoalEventRecord[];
}

export interface MatchEvent {
  id: string;
  minute: number;
  type: 'goal' | 'shot' | 'yellow' | 'red' | 'injury' | 'sub' | 'whistle' | 'text';
  team: 'home' | 'away';
  title: string;
  description: string;
  scorer?: Player;
  assist?: Player;
  cardPlayer?: Player;
  injuredPlayer?: Player;
  subIn?: Player;
  subOut?: Player;
}

export interface LiveMatchPlayerState {
  player: Player;
  stamina: number; // 0 to 100
  ratingMatch: number; // e.g. 6.8
  goals: number;
  assists: number;
  yellowCard: boolean;
  redCard: boolean;
  injured: boolean;
  isSubbedOut: boolean;
  isSubbedIn: boolean;
}

export interface MatchState {
  match: ScheduledMatch;
  minute: number;
  status: 'PRE_MATCH' | 'PLAYING' | 'PAUSED' | 'FINISHED';
  speed: number; // 1, 2, 5, 10, 100
  homeScore: number;
  awayScore: number;
  homeShots: number;
  awayShots: number;
  homeShotsOnTarget: number;
  awayShotsOnTarget: number;
  homePossession: number; // e.g. 52
  awayPossession: number; // e.g. 48
  homeFouls: number;
  awayFouls: number;
  homeYellowCards: number;
  awayYellowCards: number;
  homeRedCards: number;
  awayRedCards: number;

  homeMentality: Mentality;
  awayMentality: Mentality;
  homeFormation: Formation;
  awayFormation: Formation;

  homeLineup: LiveMatchPlayerState[];
  awayLineup: LiveMatchPlayerState[];
  homeBench: LiveMatchPlayerState[];
  awayBench: LiveMatchPlayerState[];

  homeSubsUsed: number;
  awaySubsUsed: number;

  events: MatchEvent[];
  mvpPlayer?: Player;
  homeEfficiency?: number;
  awayEfficiency?: number;
  targetHomeScore?: number;
  targetAwayScore?: number;
  homeGoalMinutes?: number[];
  awayGoalMinutes?: number[];
  rngSeed?: number;
}

export interface PlayerClubPeriodStats {
  matchesPlayed: number;
  goals: number;
  assists: number;
  yellowCards: number;
  redCards: number;
  ratingAvgSum: number;
}

export interface PlayerClubPeriod {
  id: string; // `${playerId}_${seasonYear}_${tournamentType}_${clubId}_p${periodIndex}`
  playerId: string;
  seasonYear: number;
  tournamentType: TournamentType;
  clubId: string;
  clubName: string;
  clubShortName: string;
  clubFlag: string;
  leagueId: string;
  periodIndex: number;
  ovr: number;
  marketValueUSD: number;
  baselineStats?: PlayerClubPeriodStats;
  frozenStats?: PlayerClubPeriodStats;
  isCurrent?: boolean;
  transferFeeUSD?: number;
}

export interface PlayerSeasonCareerRecord {
  id: string; // `${playerId}_${seasonYear}_${tournamentType}_${clubId}` or `${playerId}_${seasonYear}_${tournamentType}_${clubId}_p${periodIndex}`
  playerId: string;
  seasonYear: number;
  tournamentType: TournamentType;
  clubId: string;
  clubName: string;
  clubShortName: string;
  clubFlag: string;
  leagueId: string;
  ovr: number;
  marketValueUSD: number;
  matchesPlayed: number;
  goals: number;
  assists: number;
  yellowCards: number;
  redCards: number;
  ratingAvgSum: number;
  periodIndex?: number;
  transferFeeUSD?: number;
}

export interface GameState {
  currentView: AppView;
  activeScreen: ScreenId;
  selectedClub: ClubProfile;
  currentDate: string;
  currentSeason: string;
  currentRound: number;
  totalRounds: number;
  morale: string;
  fitness: number;
  savedGameAvailable: boolean;
}
