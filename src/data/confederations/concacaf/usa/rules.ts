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
  cupName: 'U.S. Open Cup & Leagues Cup'
};

export const USA_RULES: TournamentRules = {
  leagueId: 'usa',
  format: 'conferencias_playoffs',
  formatName: 'Conferencia Este / Oeste y MLS Cup Playoffs',
  formatDescription: 'Temporada regular de 34 partidos por equipo (Conferencias Este y Oeste). El ganador del Supporters’ Shield es el superlíder general. Los mejores 9 de cada conferencia clasifican a los MLS Cup Playoffs.',
  totalRounds: 34,
  playoffSpots: 18,
  playoffFormat: 'Wild Card (8º vs 9º), Primera Ronda al mejor de 3 partidos, Semifinales de Conferencia, Final de Conferencia y MLS Cup Final.',
  relegationSpots: 0,
  relegationSystem: 'Liga de franquicias cerradas sin sistema de descenso/ascenso.',
  internationalSpots: 5,
  internationalQualification: 'Cupos a la Concacaf Champions Cup para el campeón de la MLS Cup, ganador del Supporters Shield, líderes de Conferencia y U.S. Open Cup.',
  foreignPlayerLimit: 8,
  foreignPlayerDetails: 'Límite de Cupos Internacionales (8 plazas base por franquicia, transferibles mediante presupuesto GAM/TAM). Jugadores Franquicia (Designated Players - DP) sin tope salarial.',
  youthRule: 'Iniciativa U22 (U22 Initiative): Permite firmar hasta 3 futbolistas menores de 22 años con impacto reducido en la masa salarial.',
  varEnabled: true,
  tiebreakers: ['Mayor Número de Victorias', 'Diferencia de Goles', 'Goles Anotados', 'Menor número de Puntos Disciplinarios']
};
