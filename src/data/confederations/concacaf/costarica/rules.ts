import { LeagueInfo, TournamentRules } from '../../../../types';

export const COSTARICA_LEAGUE_INFO: LeagueInfo = {
  id: 'costarica',
  confederationId: 'concacaf',
  name: 'Primera División de Costa Rica',
  country: 'Costa Rica',
  countryFlag: '🇨🇷',
  shortCode: 'CRC-D1',
  season: '2026',
  tier: 1,
  totalTeams: 12,
  cupName: 'Torneo de Copa de Costa Rica'
};

export const COSTARICA_RULES: TournamentRules = {
  leagueId: 'costarica',
  format: 'apertura_clausura',
  formatName: 'Torneo Apertura y Clausura con Fase Final y Gran Final',
  formatDescription: 'Fase regular de 22 jornadas (dos vueltas todos contra todos). Los 4 primeros avanzan a Semifinales. El ganador de la fase regular asegura un cupo en la Gran Final.',
  totalRounds: 22,
  playoffSpots: 4,
  playoffFormat: 'Semifinales y Final de Segunda Fase (ida y vuelta). Si el ganador difiere del líder de las 22 jornadas, se juega una Gran Final a ida y vuelta.',
  relegationSpots: 1,
  relegationSystem: 'Tabla Acumulada de la Temporada (Apertura + Clausura). El club ubicado en el puesto 12º desciende a la Liga de Ascenso (Segunda División).',
  internationalSpots: 4,
  internationalQualification: 'Los campeones de Apertura y Clausura y los mejores posicionados en la Tabla Acumulada clasifican a la Copa Centroamericana Concacaf.',
  foreignPlayerLimit: 5,
  foreignPlayerDetails: 'Hasta 5 futbolistas extranjeros registrados por club. Se permiten 4 extranjeros simultáneos en el terreno de juego.',
  youthRule: 'Regla de Minutos Sub-21: Los equipos deben sumar un mínimo de 1,440 minutos con futbolistas costarricenses nacidos en el año 2003 o posteriores.',
  varEnabled: true,
  tiebreakers: ['Diferencia de Goles', 'Mayor Cantidad de Goles Anotados', 'Enfrentamiento Directo', 'Mayor Número de Victorias']
};
