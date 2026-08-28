import { LeagueInfo, TournamentRules } from '../../../../types';

export const CANADA_LEAGUE_INFO: LeagueInfo = {
  id: 'canada',
  confederationId: 'concacaf',
  name: 'Canadian Premier League (CPL)',
  country: 'Canadá',
  countryFlag: '🇨🇦',
  shortCode: 'CAN-CPL',
  season: '2026',
  tier: 1,
  totalTeams: 8,
  cupName: 'Canadian Championship'
};

export const CANADA_RULES: TournamentRules = {
  leagueId: 'canada',
  format: 'annual_league',
  formatName: 'Liga Anual con CPL Playoffs',
  formatDescription: '28 jornadas de fase regular (4 vueltas). Los 5 primeros avanzan al formato de Playoffs escalonados CPL.',
  totalRounds: 28,
  playoffSpots: 5,
  playoffFormat: 'Formato Page Playoff Escalonado culminando en la CPL Final a partido único.',
  relegationSpots: 0,
  relegationSystem: 'Liga cerrada de desarrollo sin descenso.',
  internationalSpots: 2,
  internationalQualification: 'El Campeón de Liga y el Campeón del Canadian Championship entran a Concacaf Champions Cup.',
  foreignPlayerLimit: 7,
  foreignPlayerDetails: 'Máximo 7 extranjeros por plantilla, mínimo 6 titulares canadienses por partido.',
  youthRule: 'Mínimo de 2,000 minutos acumulados por futbolistas canadienses Sub-21.',
  varEnabled: false,
  tiebreakers: ['Puntos Directos', 'Diferencia de Goles', 'Goles a Favor']
};
