import { LeagueInfo, TournamentRules } from '../../../../types';

export const COSTARICA_LEAGUE_INFO: LeagueInfo = {
  id: 'costarica',
  confederationId: 'concacaf',
  name: 'Liga Promérica de Costa Rica',
  country: 'Costa Rica',
  countryFlag: '🇨🇷',
  shortCode: 'CRC-FPD',
  season: '2026',
  tier: 1,
  totalTeams: 12,
  cupName: 'Copa de Costa Rica'
};

export const COSTARICA_RULES: TournamentRules = {
  leagueId: 'costarica',
  format: 'apertura_clausura',
  formatName: 'Apertura y Clausura con Semifinales y Gran Final',
  formatDescription: '22 jornadas de fase regular (dos vueltas de todos contra todos). Clasifican los 4 mejores a Semifinales y Final de Segunda Fase. Si el líder de la fase regular no gana la segunda fase, disputan una Gran Final por el título.',
  totalRounds: 22,
  playoffSpots: 4,
  playoffFormat: 'Semifinales y Final de Segunda Fase + Gran Final si aplica (partidos ida y vuelta).',
  relegationSpots: 1,
  relegationSystem: 'Último lugar de la Tabla Acumulada Anual desciende a la Liga de Ascenso (Segunda División).',
  internationalSpots: 4,
  internationalQualification: 'Clasificación directa a Copa Centroamericana Concacaf e Involucramiento en Champions Cup.',
  foreignPlayerLimit: 4,
  foreignPlayerDetails: 'Máximo 4 extranjeros permitidos por equipo en nómina oficial.',
  youthRule: 'Regla de Menores Sub-21: Obligatoriedad de acumular 1,440 minutos por torneo.',
  varEnabled: true,
  tiebreakers: ['Diferencia de Goles', 'Goles Anotados', 'Duelo Directo', 'Sorteo']
};
