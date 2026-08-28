import { LeagueInfo, TournamentRules } from '../../../../types';

export const SPAIN_LEAGUE_INFO: LeagueInfo = {
  id: 'spain',
  confederationId: 'uefa',
  name: 'LaLiga EA Sports',
  country: 'España',
  countryFlag: '🇪🇸',
  shortCode: 'ESP-LIGA',
  season: '2026',
  tier: 1,
  totalTeams: 20,
  cupName: 'Copa del Rey'
};

export const SPAIN_RULES: TournamentRules = {
  leagueId: 'spain',
  format: 'annual_league',
  formatName: 'Liga Regular Anual (38 Jornadas)',
  formatDescription: '20 equipos en sistema de todos contra todos a doble vuelta (38 fechas). El club con más puntos se proclama Campeón de España.',
  totalRounds: 38,
  playoffSpots: 0,
  playoffFormat: 'Sin Playoffs. Campeón directo por tabla de posiciones.',
  relegationSpots: 3,
  relegationSystem: 'Los últimos 3 lugares (18º, 19º y 20º) descienden a LaLiga Hypermotion (Segunda División).',
  internationalSpots: 7,
  internationalQualification: 'Puestos 1-4 a UEFA Champions League, 5º a Europa League, 6º a Conference League.',
  foreignPlayerLimit: 3,
  foreignPlayerDetails: 'Máximo 3 comunitarios Extra-UE inscritos por acta de partido.',
  youthRule: 'Cantera ilimitada con fichas de filial (Dorsales 26+).',
  varEnabled: true,
  tiebreakers: ['Enfrentamiento Directo', 'Diferencia de Goles Particular', 'Diferencia de Goles General', 'Fair Play']
};
