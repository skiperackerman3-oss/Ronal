import { LeagueInfo, TournamentRules } from '../../../../types';

export const MEXICO_LEAGUE_INFO: LeagueInfo = {
  id: 'mexico',
  confederationId: 'concacaf',
  name: 'Liga BBVA MX',
  country: 'México',
  countryFlag: '🇲🇽',
  shortCode: 'MEX-LMX',
  season: '2026',
  tier: 1,
  totalTeams: 18,
  cupName: 'Copa MX'
};

export const MEXICO_RULES: TournamentRules = {
  leagueId: 'mexico',
  format: 'apertura_clausura',
  formatName: 'Torneos Cortos con Play-In y Liguilla',
  formatDescription: 'Fase regular de 17 jornadas. Los primeros 6 clasifican directo a Cuartos de Liguilla. Del 7º al 10º juegan la fase de Play-In por los 2 boletos restantes.',
  totalRounds: 17,
  playoffSpots: 8,
  playoffFormat: 'Play-In + Liguilla de Eliminación Directa (Cuartos, Semis y Final a ida y vuelta).',
  relegationSpots: 0,
  relegationSystem: 'Ascenso y Desenso suspendidos. Multas financieras a los 3 últimos lugares del Cociente (Porcentaje).',
  internationalSpots: 6,
  internationalQualification: 'Clasificación a Concacaf Champions Cup y Leagues Cup.',
  foreignPlayerLimit: 7,
  foreignPlayerDetails: 'Regla NFM: Máximo 7 jugadores No Formados en México simultáneos en cancha.',
  youthRule: 'Regla de Menores Sub-23: Obligatorio sumar 1,000 minutos acumulados por juveniles.',
  varEnabled: true,
  tiebreakers: ['Diferencia de Goles', 'Goles a Favor', 'Tabla General de Cocientes', 'Fair Play']
};
