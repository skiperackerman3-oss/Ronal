import { LeagueInfo, TournamentRules } from '../../../../types';

export const USA_LEAGUE_INFO: LeagueInfo = {
  id: 'usa',
  confederationId: 'concacaf',
  name: 'Major League Soccer (MLS)',
  country: 'Estados Unidos',
  countryFlag: '🇺🇸',
  shortCode: 'USA-MLS',
  season: '2026',
  tier: 1,
  totalTeams: 29,
  cupName: 'Lamar Hunt U.S. Open Cup'
};

export const USA_RULES: TournamentRules = {
  leagueId: 'usa',
  format: 'conferencias_playoffs',
  formatName: 'Temporada Regular por Conferencias y MLS Cup Playoffs',
  formatDescription: 'Fase regular de 34 partidos por equipo (Conferencias Este y Oeste). Los 7 mejores de cada conferencia avanzan a Primera Ronda de Playoffs.',
  totalRounds: 34,
  playoffSpots: 18,
  playoffFormat: 'Wild Card + Serie al mejor de 3 partidos en Ronda 1 + Eliminación directa hasta la MLS Cup Final.',
  relegationSpots: 0,
  relegationSystem: 'Franquicia cerrada sin sistema de descenso ni ascenso.',
  internationalSpots: 5,
  internationalQualification: 'Cupos a Concacaf Champions Cup e ingreso directo a Leagues Cup.',
  foreignPlayerLimit: 8,
  foreignPlayerDetails: 'Límite de 8 slots internacionales por franquicia (intercambiables entre clubes).',
  youthRule: 'Iniciativa Sub-22: Jugadores franquicia jóvenes inscritos sin impactar Tope Salarial.',
  varEnabled: true,
  tiebreakers: ['Total de Victorias', 'Diferencia de Goles', 'Goles Anotados', 'Puntos Disciplinarios']
};
