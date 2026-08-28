import { LeagueInfo, TournamentRules } from '../../../../types';

export const NICARAGUA_LEAGUE_INFO: LeagueInfo = {
  id: 'nicaragua',
  confederationId: 'concacaf',
  name: 'Liga Primera de Nicaragua',
  country: 'Nicaragua',
  countryFlag: '🇳🇮',
  shortCode: 'NCA-LPN',
  season: '2026',
  tier: 1,
  totalTeams: 10,
  cupName: 'Copa Nicaragua'
};

export const NICARAGUA_RULES: TournamentRules = {
  leagueId: 'nicaragua',
  format: 'apertura_clausura',
  formatName: 'Apertura y Clausura con Repechaje y Semifinales',
  formatDescription: '18 jornadas regulares (dos vueltas todos contra todos). 1º y 2º avanzan a Semis; del 3º al 6º disputan la Liguilla de Repechaje.',
  totalRounds: 18,
  playoffSpots: 6,
  playoffFormat: 'Repechaje + Semifinales e Ida/Vuelta en Final.',
  relegationSpots: 1,
  relegationSystem: 'Último de la Acumulada desciende; penúltimo juega Promoción.',
  internationalSpots: 3,
  internationalQualification: 'Representantes en Copa Centroamericana Concacaf.',
  foreignPlayerLimit: 4,
  foreignPlayerDetails: 'Límite de 4 extranjeros inscritos.',
  youthRule: 'Mínimo de minutos jugados para categoría Juvenil Sub-20.',
  varEnabled: false,
  tiebreakers: ['Diferencia de Goles', 'Goles Anotados', 'Duelo Directo']
};
