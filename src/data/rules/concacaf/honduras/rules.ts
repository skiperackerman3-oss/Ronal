import { LeagueInfo, TournamentRules } from '../../../../types';

export const HONDURAS_LEAGUE_INFO: LeagueInfo = {
  id: 'honduras',
  confederationId: 'concacaf',
  name: 'Liga Nacional de Honduras',
  country: 'Honduras',
  countryFlag: '🇭🇳',
  shortCode: 'HON-LNP',
  season: '2026',
  tier: 1,
  totalTeams: 10,
  cupName: 'Copa Presidente'
};

export const HONDURAS_RULES: TournamentRules = {
  leagueId: 'honduras',
  format: 'apertura_clausura',
  formatName: 'Apertura y Clausura con Repechaje y Liguilla',
  formatDescription: '18 jornadas regulares (dos vueltas todos contra todos). 1º y 2º avanzan directo a Semifinales. Del 3º al 6º disputan la liguilla de Repechaje.',
  totalRounds: 18,
  playoffSpots: 6,
  playoffFormat: 'Repechaje + Semifinales y Final en partidos de ida y vuelta.',
  relegationSpots: 1,
  relegationSystem: 'Último lugar de la Tabla Acumulada desciende a la Liga de Ascenso.',
  internationalSpots: 3,
  internationalQualification: 'Cupos a Copa Centroamericana de Concacaf.',
  foreignPlayerLimit: 4,
  foreignPlayerDetails: 'Hasta 4 jugadores extranjeros inscritos por plantilla.',
  youthRule: 'Mínimo 540 minutos por jugadores juveniles menores de 20 años.',
  varEnabled: false,
  tiebreakers: ['Diferencia de Goles', 'Goles Anotados', 'Resultado Directo']
};
