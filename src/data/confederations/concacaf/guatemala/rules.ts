import { LeagueInfo, TournamentRules } from '../../../../types';

export const GUATEMALA_LEAGUE_INFO: LeagueInfo = {
  id: 'guatemala',
  confederationId: 'concacaf',
  name: 'Liga Nacional de Guatemala',
  country: 'Guatemala',
  countryFlag: '🇬🇹',
  shortCode: 'GUA-LNFG',
  season: '2026',
  tier: 1,
  totalTeams: 12,
  cupName: 'Torneo de Copa Centenario'
};

export const GUATEMALA_RULES: TournamentRules = {
  leagueId: 'guatemala',
  format: 'apertura_clausura',
  formatName: 'Torneos Cortos (Apertura y Clausura) con Liguilla',
  formatDescription: 'Se juegan dos torneos independientes al año (Apertura de Agosto a Diciembre y Clausura de Enero a Mayo). Fase regular de 22 jornadas (dos vueltas todos contra todos). Los primeros 8 clasificados avanzan a la Liguilla por el título.',
  totalRounds: 22,
  playoffSpots: 8,
  playoffFormat: 'Liguilla de Eliminación Directa: Cuartos de Final, Semifinales y Gran Final (partidos de ida y vuelta).',
  relegationSpots: 2,
  relegationSystem: 'Tabla Acumulada Anual (suma de puntos de Apertura + Clausura). Los últimos 2 lugares descienden a la Primera División.',
  internationalSpots: 3,
  internationalQualification: 'Los campeones de Apertura y Clausura más el mejor ubicado en la Tabla Acumulada clasifican a la Copa Centroamericana Concacaf.',
  foreignPlayerLimit: 4,
  foreignPlayerDetails: 'Máximo 4 futbolistas extranjeros inscritos por club. Los 4 pueden estar al mismo tiempo en cancha.',
  youthRule: 'Regla de Menores Sub-20: Obligatorio acumular un mínimo de 800 minutos jugados por futbolistas juveniles nacionales de categoría Sub-20 por torneo.',
  varEnabled: false,
  tiebreakers: ['Diferencia de Goles', 'Goles a Favor', 'Resultados Directos entre Sí', 'Sorteo Oficial']
};
