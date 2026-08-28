import { LeagueInfo, TournamentRules } from '../../../../types';

export const MEXICO_LEAGUE_INFO: LeagueInfo = {
  id: 'mexico',
  confederationId: 'concacaf',
  name: 'Primera División de México (Liga MX)',
  country: 'México',
  countryFlag: '🇲🇽',
  shortCode: 'MEX-D1',
  season: '2026',
  tier: 1,
  totalTeams: 18,
  cupName: 'Copa MX'
};

export const MEXICO_RULES: TournamentRules = {
  leagueId: 'mexico',
  format: 'apertura_clausura',
  formatName: 'Apertura y Clausura con Liguilla y Play-In',
  formatDescription: 'Fase regular de 17 jornadas. Los primeros 6 avanzan directo a Cuartos de Final de Liguilla. Del 7º al 10º juegan la fase Play-In por los últimos 2 boletos a la Liguilla.',
  totalRounds: 17,
  playoffSpots: 10,
  playoffFormat: 'Play-In (7º vs 8º y 9º vs 10º a partido único) + Liguilla (Cuartos, Semifinales y Gran Final a ida y vuelta).',
  relegationSpots: 0,
  relegationSystem: 'Descenso suspendido temporalmente. Multas económicas para los últimos 3 de la Tabla de Censo/Cocientes.',
  internationalSpots: 6,
  internationalQualification: 'Boletos a la Concacaf Champions Cup y Leagues Cup para campeones, subcampeones y mejores clasificados.',
  foreignPlayerLimit: 7,
  foreignPlayerDetails: 'Límite de NFM (No Formados en México): Máximo 7 jugadores NFM simultáneos en cancha de un total de 9 registrados.',
  youthRule: 'Regla de Menores 22/11: Obligatorio sumar 1,000 minutos con futbolistas mexicanos menores de 23 años por torneo.',
  varEnabled: true,
  tiebreakers: ['Diferencia de Goles', 'Goles Marcados', 'Posición en Tabla General', 'Fair Play']
};
