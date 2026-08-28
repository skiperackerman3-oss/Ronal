import { LeagueInfo, TournamentRules } from '../../../../types';

export const BELIZE_LEAGUE_INFO: LeagueInfo = {
  id: 'belize',
  confederationId: 'concacaf',
  name: 'Premier League of Belize (PLB)',
  country: 'Belice',
  countryFlag: '🇧🇿',
  shortCode: 'BLZ-PLB',
  season: '2026',
  tier: 1,
  totalTeams: 8,
  cupName: 'FFB Top Tournament Cup'
};

export const BELIZE_RULES: TournamentRules = {
  leagueId: 'belize',
  format: 'apertura_clausura',
  formatName: 'Apertura y Clausura con Semifinales',
  formatDescription: '14 jornadas regulares (dos vueltas todos contra todos). Los primeros 4 clasificados juegan la Fase Final de Semifinales.',
  totalRounds: 14,
  playoffSpots: 4,
  playoffFormat: 'Semifinales y Final a doble partido (ida y vuelta).',
  relegationSpots: 0,
  relegationSystem: 'Liga semiprofesional sin sistema activo de descenso directo.',
  internationalSpots: 1,
  internationalQualification: 'El Campeón Acumulado con más puntos clasifica a la Copa Centroamericana Concacaf.',
  foreignPlayerLimit: 3,
  foreignPlayerDetails: 'Máximo 3 jugadores extranjeros por plantilla.',
  youthRule: 'Obligatoriedad de incluir juveniles en plantilla.',
  varEnabled: false,
  tiebreakers: ['Puntos Directos', 'Diferencia de Goles', 'Goles a Favor']
};
