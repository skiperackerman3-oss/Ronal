import { LeagueInfo, TournamentRules } from '../../../../types';

export const NICARAGUA_LEAGUE_INFO: LeagueInfo = {
  id: 'nicaragua',
  confederationId: 'concacaf',
  name: 'Liga Primera de Nicaragua',
  country: 'Nicaragua',
  countryFlag: '🇳🇮',
  shortCode: 'NCA-D1',
  season: '2026',
  tier: 1,
  totalTeams: 10,
  cupName: 'Copa Nicaragua'
};

export const NICARAGUA_RULES: TournamentRules = {
  leagueId: 'nicaragua',
  format: 'apertura_clausura',
  formatName: 'Apertura y Clausura con Repechaje y Liguilla',
  formatDescription: 'Fase regular de 18 jornadas (dos vueltas todos contra todos). Los puestos 1º y 2º avanzan a Semifinales; del 3º al 6º disputan Repechaje.',
  totalRounds: 18,
  playoffSpots: 6,
  playoffFormat: 'Repechaje (3º vs 6º, 4º vs 5º a partido único), Semifinales (ida y vuelta) y Final (ida y vuelta).',
  relegationSpots: 2,
  relegationSystem: 'Tabla Acumulada Anual. El 10º desciende directo a Segunda División; el 9º juega una Serie de Promoción/Liguilla de Permanencia.',
  internationalSpots: 3,
  internationalQualification: 'Campeones y subcampeones con mejor puntaje en la Tabla Acumulada clasifican a la Copa Centroamericana Concacaf.',
  foreignPlayerLimit: 5,
  foreignPlayerDetails: 'Hasta 5 futbolistas extranjeros registrados en la nómina.',
  youthRule: 'Regla Juvenil Sub-20: Mínimo 500 minutos acumulados con jugadores Sub-20.',
  varEnabled: false,
  tiebreakers: ['Diferencia de Goles', 'Goles Marcados', 'Duelo Directo', 'Sorteo']
};
