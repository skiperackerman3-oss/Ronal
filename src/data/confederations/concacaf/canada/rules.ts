import { LeagueInfo, TournamentRules } from '../../../../types';

export const CANADA_LEAGUE_INFO: LeagueInfo = {
  id: 'canada',
  confederationId: 'concacaf',
  name: 'Canadian Premier League (CPL)',
  country: 'Canadá',
  countryFlag: '🇨🇦',
  shortCode: 'CAN-CPL',
  season: '2026',
  tier: 1,
  totalTeams: 8,
  cupName: 'TELUS Canadian Championship'
};

export const CANADA_RULES: TournamentRules = {
  leagueId: 'canada',
  format: 'annual_league',
  formatName: 'Liga Regular Anual con Playoffs de 5 Equipos',
  formatDescription: 'Fase regular de 28 jornadas (cuatro vueltas entre los 8 equipos). El líder de la temporada regular gana el CPL Shield. Los 5 primeros avanzan a los Playoffs por el CPL North Star Cup.',
  totalRounds: 28,
  playoffSpots: 5,
  playoffFormat: 'Playoffs de Formato Escalera Page (4º vs 5º, 1º vs 2º, semifinales de eliminación y la Gran Final).',
  relegationSpots: 0,
  relegationSystem: 'Liga profesional única cerrada; sin descenso a ligas provinciales.',
  internationalSpots: 2,
  internationalQualification: 'El Campeón de la CPL y el Ganador de la Temporada Regular (Shield) clasifican a la Concacaf Champions Cup.',
  foreignPlayerLimit: 7,
  foreignPlayerDetails: 'Máximo 7 futbolistas internacionales registrados por nómina; mínimo 5 canadienses en el once inicial.',
  youthRule: 'Regla Juvenil U21 Canadiense: Cada equipo debe otorgar al menos 2,000 minutos acumulados a jugadores canadienses menores de 21 años.',
  varEnabled: false,
  tiebreakers: ['Diferencia de Goles', 'Goles a Favor', 'Enfrentamientos Directos', 'Sorteo']
};
