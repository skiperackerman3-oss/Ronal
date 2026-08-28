import { LeagueInfo, TournamentRules } from '../../../../types';

export const PANAMA_LEAGUE_INFO: LeagueInfo = {
  id: 'panama',
  confederationId: 'concacaf',
  name: 'Liga Panameña de Fútbol (LPF)',
  country: 'Panamá',
  countryFlag: '🇵🇦',
  shortCode: 'PAN-LPF',
  season: '2026',
  tier: 1,
  totalTeams: 12,
  cupName: 'Copa Panamá'
};

export const PANAMA_RULES: TournamentRules = {
  leagueId: 'panama',
  format: 'apertura_clausura',
  formatName: 'Apertura y Clausura con Play-In y Liguilla',
  formatDescription: '16 jornadas regulares (partidos de ida y vuelta inter-grupo e intra-grupo). Los líderes clasifican directo a Semifinales, 2º y 3º juegan Play-In.',
  totalRounds: 16,
  playoffSpots: 6,
  playoffFormat: 'Play-In + Semifinales (ida y vuelta) y Gran Final a partido único.',
  relegationSpots: 1,
  relegationSystem: 'Tabla Acumulada Anual (desciende a Liga Prom).',
  internationalSpots: 3,
  internationalQualification: 'Cupos directos a la Copa Centroamericana Concacaf.',
  foreignPlayerLimit: 3,
  foreignPlayerDetails: 'Límite estricto de 3 futbolistas extranjeros en campo.',
  youthRule: 'Obligatoriedad de incluir titular Sub-20 en cada jornada.',
  varEnabled: false,
  tiebreakers: ['Diferencia de Goles', 'Goles a Favor', 'Sorteo']
};
