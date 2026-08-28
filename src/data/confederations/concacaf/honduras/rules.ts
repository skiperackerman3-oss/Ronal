import { LeagueInfo, TournamentRules } from '../../../../types';

export const HONDURAS_LEAGUE_INFO: LeagueInfo = {
  id: 'honduras',
  confederationId: 'concacaf',
  name: 'Liga Nacional de Honduras',
  country: 'Honduras',
  countryFlag: '🇭🇳',
  shortCode: 'HON-LNFH',
  season: '2026',
  tier: 1,
  totalTeams: 10,
  cupName: 'Copa Presidente'
};

export const HONDURAS_RULES: TournamentRules = {
  leagueId: 'honduras',
  format: 'apertura_clausura',
  formatName: 'Apertura y Clausura con Liguilla y Repechaje',
  formatDescription: 'Fase regular de 18 jornadas (dos vueltas todos contra todos). El 1º y 2º lugar avanzan directo a Semifinales. Del 3º al 6º lugar disputan Repechaje.',
  totalRounds: 18,
  playoffSpots: 6,
  playoffFormat: 'Repechaje (3º vs 6º, 4º vs 5º), Semifinales y Gran Final (partidos de ida y vuelta).',
  relegationSpots: 1,
  relegationSystem: 'Tabla Acumulada Anual. El último lugar del acumulado (puesto 10º) desciende a la Liga de Ascenso de Honduras.',
  internationalSpots: 3,
  internationalQualification: 'Campeones de Apertura y Clausura y el mejor lugar no campeón de la Tabla General clasifican a la Copa Centroamericana Concacaf.',
  foreignPlayerLimit: 4,
  foreignPlayerDetails: 'Máximo 4 jugadores extranjeros inscritos por plantilla.',
  youthRule: 'Regla de Menores Sub-20: Obligatoriedad de sumar al menos 540 minutos con futbolistas hondureños categoría Sub-20 por torneo.',
  varEnabled: false,
  tiebreakers: ['Diferencia de Goles', 'Goles a Favor', 'Serie Particular entre Equipos', 'Sorteo']
};
