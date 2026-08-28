import { LeagueInfo, TournamentRules } from '../../../../types';

export const BELIZE_LEAGUE_INFO: LeagueInfo = {
  id: 'belize',
  confederationId: 'concacaf',
  name: 'Premier League of Belize',
  country: 'Belice',
  countryFlag: '🇧🇿',
  shortCode: 'BLZ-PLB',
  season: '2026',
  tier: 1,
  totalTeams: 8,
  cupName: 'Belize National Cup'
};

export const BELIZE_RULES: TournamentRules = {
  leagueId: 'belize',
  format: 'apertura_clausura',
  formatName: 'Torneo Apertura y Clausura con Semifinales',
  formatDescription: 'Fase regular de 14 jornadas (dos vueltas todos contra todos) entre los 8 equipos. Los 4 primeros de la tabla avanzan a la fase final.',
  totalRounds: 14,
  playoffSpots: 4,
  playoffFormat: 'Semifinales (1º vs 4º, 2º vs 3º a ida y vuelta) y Gran Final por el título beliceño.',
  relegationSpots: 0,
  relegationSystem: 'Liga cerrada semiprofesional en expansión; no hay descenso directo en la temporada actual.',
  internationalSpots: 1,
  internationalQualification: 'El Campeón con mejor registro en la Tabla Acumulada obtiene el boleto a la Copa Centroamericana de Concacaf.',
  foreignPlayerLimit: 4,
  foreignPlayerDetails: 'Máximo 4 extranjeros por equipo en planilla de partido.',
  youthRule: 'Promoción de Talentos Locales: Obligatoriedad de convocar al menos 2 juveniles beliceños en cada partido.',
  varEnabled: false,
  tiebreakers: ['Diferencia de Goles', 'Goles Anotados', 'Enfrentamiento Directo', 'Sorteo']
};
