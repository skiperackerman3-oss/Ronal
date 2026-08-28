import { LeagueInfo, TournamentRules } from '../../../../types';

export const ARGENTINA_LEAGUE_INFO: LeagueInfo = {
  id: 'argentina',
  confederationId: 'conmebol',
  name: 'Liga Profesional de Fútbol (LPF Argentina)',
  country: 'Argentina',
  countryFlag: '🇦🇷',
  shortCode: 'ARG-LPF',
  season: '2026',
  tier: 1,
  totalTeams: 28,
  cupName: 'Copa Argentina & Copa de la Liga'
};

export const ARGENTINA_RULES: TournamentRules = {
  leagueId: 'argentina',
  format: 'apertura_clausura',
  formatName: 'Copa de la Liga (Zonas + Playoffs) y Torneo de Liga LPF',
  formatDescription: '28 equipos divididos en Zonas con Playoffs a eliminación directa en el primer semestre, seguido de una Liga Regular de 27 jornadas en el segundo semestre. La Tabla Anual combina ambos torneos.',
  totalRounds: 27,
  playoffSpots: 8,
  playoffFormat: 'Cuartos de Final, Semifinales y Final en cancha neutral (Copa de la Liga).',
  relegationSpots: 2,
  relegationSystem: '2 Descensos a la Primera Nacional: 1 por Tabla de Promedios y 1 por el último lugar de la Tabla Anual Acumulada.',
  internationalSpots: 12,
  internationalQualification: 'Campeones y mejores 5 de Tabla Anual a Copa CONMEBOL Libertadores. Siguientes 6 puestos a Copa CONMEBOL Sudamericana.',
  foreignPlayerLimit: 6,
  foreignPlayerDetails: 'Hasta 6 futbolistas extranjeros contratados por institución; 5 de ellos pueden firmar la planilla oficial de cada encuentro.',
  youthRule: 'Promoción de Divisiones Inferiores: Obligatoriedad de promover juveniles formados en la institución en cada convocatoria.',
  varEnabled: true,
  tiebreakers: ['Diferencia de Goles', 'Goles a Favor', 'Tabla de Promedios', 'Partido del Desempate en Cancha Neutral']
};
