import { LeagueInfo, TournamentRules } from '../../../../types';

export const ARGENTINA_LEAGUE_INFO: LeagueInfo = {
  id: 'argentina',
  confederationId: 'conmebol',
  name: 'Liga Profesional de Fútbol (AFA)',
  country: 'Argentina',
  countryFlag: '🇦🇷',
  shortCode: 'ARG-LPF',
  season: '2026',
  tier: 1,
  totalTeams: 28,
  cupName: 'Copa Argentina'
};

export const ARGENTINA_RULES: TournamentRules = {
  leagueId: 'argentina',
  format: 'annual_league',
  formatName: 'Liga Profesional + Copa de la Liga de AFA',
  formatDescription: 'Torneo de 27 fechas todos contra todos en liga regular + Copa de la Liga con playoff eliminación directa.',
  totalRounds: 27,
  playoffSpots: 8,
  playoffFormat: 'Cuartos, Semis y Final a partido único en sede neutral.',
  relegationSpots: 2,
  relegationSystem: '1 por Tabla del Promedio de Cocientes + 1 por Tabla Anual General Acumulada.',
  internationalSpots: 12,
  internationalQualification: 'Puestos 1-6 a CONMEBOL Copa Libertadores, 7-12 a CONMEBOL Copa Sudamericana.',
  foreignPlayerLimit: 6,
  foreignPlayerDetails: 'Máximo 6 extranjeros en nómina, hasta 5 simultáneos firmando planilla.',
  youthRule: 'Promoción libre de divisiones inferiores.',
  varEnabled: true,
  tiebreakers: ['Diferencia de Goles', 'Goles a Favor', 'Historial Directo']
};
