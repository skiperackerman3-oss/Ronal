import { LeagueInfo, TournamentRules } from '../../../../types';

export const ELSALVADOR_LEAGUE_INFO: LeagueInfo = {
  id: 'elsalvador',
  confederationId: 'concacaf',
  name: 'Primera División de El Salvador',
  country: 'El Salvador',
  countryFlag: '🇸🇻',
  shortCode: 'SLV-PRIM',
  season: '2026',
  tier: 1,
  totalTeams: 12,
  cupName: 'Copa El Salvador'
};

export const ELSALVADOR_RULES: TournamentRules = {
  leagueId: 'elsalvador',
  format: 'apertura_clausura',
  formatName: 'Apertura y Clausura con Liguilla de 8',
  formatDescription: '22 jornadas regulares (dos vueltas todos contra todos). Avanzan los 8 mejores a Cuartos de Liguilla.',
  totalRounds: 22,
  playoffSpots: 8,
  playoffFormat: 'Cuartos de Final, Semifinales y Final a Partido Único en el Estadio Cuscatlán.',
  relegationSpots: 1,
  relegationSystem: 'Último lugar de la Tabla Acumulada desciende a Segunda División.',
  internationalSpots: 3,
  internationalQualification: 'Boletos a Copa Centroamericana de Concacaf.',
  foreignPlayerLimit: 4,
  foreignPlayerDetails: 'Máximo 4 extranjeros por equipo.',
  youthRule: 'Obligación de sumar minutos con juveniles Sub-20.',
  varEnabled: false,
  tiebreakers: ['Diferencia de Goles', 'Goles Marcados', 'Serie Particular']
};
