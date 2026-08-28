import { LeagueInfo, TournamentRules } from '../../../../types';

export const SPAIN_LEAGUE_INFO: LeagueInfo = {
  id: 'spain',
  confederationId: 'uefa',
  name: 'LaLiga EA Sports',
  country: 'España',
  countryFlag: '🇪🇸',
  shortCode: 'ESP-L1',
  season: '2026/27',
  tier: 1,
  totalTeams: 20,
  cupName: 'Copa del Rey & Supercopa de España'
};

export const SPAIN_RULES: TournamentRules = {
  leagueId: 'spain',
  format: 'annual_league',
  formatName: 'Liga Regular Anual Todos contra Todos (38 Jornadas)',
  formatDescription: '20 clubes compiten en formato de ida y vuelta a 38 jornadas de Liga Regular. El club con más puntos se proclama Campeón de España.',
  totalRounds: 38,
  playoffSpots: 0,
  playoffFormat: 'No aplica (Liga Regular por puntos acumulados).',
  relegationSpots: 3,
  relegationSystem: 'Los 3 últimos clasificados (18º, 19º y 20º) descienden directamente a LaLiga Hypermotion (Segunda División).',
  internationalSpots: 7,
  internationalQualification: 'Puestos 1º al 4º a UEFA Champions League, 5º y campeón de Copa del Rey a UEFA Europa League, y 6º/7º a UEFA Conference League.',
  foreignPlayerLimit: 3,
  foreignPlayerDetails: 'Sin límite para comunitarios de la Unión Europea (UE). Máximo 3 plazas para futbolistas Extracomunitarios (No comunitarios) en plantilla de partido.',
  youthRule: 'Cantera y Canteranos CTH: Obligatorio contar con mínimo 8 futbolistas formados en la federación/club en la lista de 25.',
  varEnabled: true,
  tiebreakers: ['Puntos en Enfrentamientos Directos', 'Diferencia de Goles Particular', 'Diferencia de Goles General', 'Fair Play']
};
