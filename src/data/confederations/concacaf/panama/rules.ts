import { LeagueInfo, TournamentRules } from '../../../../types';

export const PANAMA_LEAGUE_INFO: LeagueInfo = {
  id: 'panama',
  confederationId: 'concacaf',
  name: 'Liga Panameña de Fútbol',
  country: 'Panamá',
  countryFlag: '🇵🇦',
  shortCode: 'PAN-LPF',
  season: '2026',
  tier: 1,
  totalTeams: 12,
  cupName: 'Copa Rommel Fernández'
};

export const PANAMA_RULES: TournamentRules = {
  leagueId: 'panama',
  format: 'conferencias_playoffs',
  formatName: 'Conferencia Este / Oeste con Playoffs Interconferencias',
  formatDescription: '12 clubes divididos en dos Conferencias de 6 equipos (Este y Oeste). Fase regular de 16 jornadas (partidos intraconferencia e interconferencia). El 1º de cada conferencia clasifica directo a Semifinales; los 2º y 3º disputan Play-offs Cruzados.',
  totalRounds: 16,
  playoffSpots: 6,
  playoffFormat: 'Play-offs de Conferencia (2º Este vs 3º Oeste, 2º Oeste vs 3º Este a partido único), Semifinales a ida y vuelta y Gran Final a Partido Único.',
  relegationSpots: 1,
  relegationSystem: 'Tabla Acumulada Anual de ambas conferencias. El último puesto general desciende a la Liga Prom (Segunda División).',
  internationalSpots: 3,
  internationalQualification: 'Campeones de Apertura y Clausura y el club con más puntos acumulados aseguran cupo en la Copa Centroamericana Concacaf.',
  foreignPlayerLimit: 4,
  foreignPlayerDetails: 'Máximo 4 extranjeros contratados por institución.',
  youthRule: 'Regla Sub-21: Los equipos deben otorgar un mínimo de 720 minutos a jugadores panameños Sub-21.',
  varEnabled: false,
  tiebreakers: ['Diferencia de Goles', 'Goles Anotados', 'Resultados Directos', 'Menor número de tarjetas rojas']
};
