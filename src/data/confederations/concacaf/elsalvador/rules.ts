import { LeagueInfo, TournamentRules } from '../../../../types';

export const ELSALVADOR_LEAGUE_INFO: LeagueInfo = {
  id: 'elsalvador',
  confederationId: 'concacaf',
  name: 'Primera División de El Salvador',
  country: 'El Salvador',
  countryFlag: '🇸🇻',
  shortCode: 'SLV-D1',
  season: '2026',
  tier: 1,
  totalTeams: 12,
  cupName: 'Copa Presidente El Salvador'
};

export const ELSALVADOR_RULES: TournamentRules = {
  leagueId: 'elsalvador',
  format: 'apertura_clausura',
  formatName: 'Torneos Cortos Apertura y Clausura con Liguilla',
  formatDescription: 'Fase regular de 22 jornadas (dos vueltas todos contra todos). Los 8 primeros clasificados disputan la Liguilla por el campeonato nacional.',
  totalRounds: 22,
  playoffSpots: 8,
  playoffFormat: 'Cuartos de Final (ida y vuelta), Semifinales (ida y vuelta) y Gran Final a Partido Único en el Estadio Cuscatlán.',
  relegationSpots: 1,
  relegationSystem: 'Tabla Acumulada Anual (Apertura + Clausura). El 12º lugar desciende a la Segunda División Profesional.',
  internationalSpots: 3,
  internationalQualification: 'Los campeones de cada torneo corto y el mejor ubicado en la Tabla Acumulada avanzan a la Copa Centroamericana Concacaf.',
  foreignPlayerLimit: 4,
  foreignPlayerDetails: 'Hasta 4 jugadores extranjeros permitidos en el plantel y en el campo de juego.',
  youthRule: 'Regla Juvenil Sub-20: Mínimo 500 minutos acumulados por futbolistas salvadoreños Sub-20.',
  varEnabled: false,
  tiebreakers: ['Diferencia de Goles', 'Goles a Favor', 'Serie Entre Sí', 'Sorteo']
};
