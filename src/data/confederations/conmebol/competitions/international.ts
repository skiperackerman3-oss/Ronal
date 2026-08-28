import { InternationalCompetition } from '../../../../types';

export const CONMEBOL_INTERNATIONAL_COMPETITIONS: InternationalCompetition[] = [
  {
    id: 'copa_libertadores',
    confederationId: 'conmebol',
    name: 'Copa Conmebol Libertadores de América',
    shortName: 'Libertadores',
    alias: 'La Gloria Eterna • El Torneo de Clubes más Prestigioso de América',
    trophyIcon: '🏆',
    format: 'Fases Preliminares (Fases 1, 2 y 3) + Fase de Grupos (8 grupos de 4) + Octavos, Cuartos, Semifinales a ida y vuelta y Gran Final a partido único.',
    formatDescription: 'Participan 47 clubes de las 10 federaciones de Sudamérica (Argentina, Brasil, Uruguay, Colombia, Chile, Perú, Paraguay, Ecuador, Bolivia y Venezuela). El campeón clasifica al Mundial de Clubes FIFA, Copa Intercontinental y Recopa Sudamericana.',
    currentPhase: 'Octavos de Final',
    teamsCount: 32,
    defendingChampionHint: 'Fluminense Tricolor (Brasil)',
    prizePool: '$23,000,000 USD al Campeón ($330,000 USD por mérito deportivo por partido ganado en grupos)',
    qualificationRule: 'Otorgado a campeones de ligas y copas nacionales de las 10 federaciones miembro de Conmebol.',
    officialRegulations: {
      matchDuration: '90 minutos reglamentarios.',
      awayGoalRule: 'Gol de visitante abolido en todas las competencias de Conmebol desde 2022.',
      extraTimeAndPenalties: 'Tanda de penales directa en caso de empate global en series de Octavos, Cuartos y Semis; prórroga de 30 minutos obligatoria exclusivamente en la Gran Final Única.',
      varRule: 'VAR implementado en la totalidad de partidos de la Fase de Grupos y fases eliminatorias.',
      substitutionLimit: '5 cambios en 3 interrupciones del juego + 1 cambio adicional en la prórroga de la Final.',
      championPrize: 'Premio récord de $23M USD, réplica del trofeo con placas históricas y clasificación a torneos FIFA.'
    },
    sampleBracket: [
      {
        name: 'Octavos de Final',
        matches: [
          { id: 'lib_r16_1', homeTeamName: 'River Millonario (ARG)', awayTeamName: 'Talleres Matadores (ARG)', homeTeamFlag: '🇦🇷', awayTeamFlag: '🇦🇷', homeScore: 2, awayScore: 1, aggregateScore: '3-1', status: 'FINISHED', winnerTeamName: 'River Millonario (ARG)', legInfo: 'Ida y Vuelta' },
          { id: 'lib_r16_2', homeTeamName: 'Atlético Mineiro Galo (BRA)', awayTeamName: 'San Lorenzo Cuervos (ARG)', homeTeamFlag: '🇧🇷', awayTeamFlag: '🇦🇷', homeScore: 1, awayScore: 0, aggregateScore: '2-1', status: 'FINISHED', winnerTeamName: 'Atlético Mineiro Galo (BRA)', legInfo: 'Ida y Vuelta' },
          { id: 'lib_r16_3', homeTeamName: 'Flamengo Mengão (BRA)', awayTeamName: 'Bolívar Celestes (BOL)', homeTeamFlag: '🇧🇷', awayTeamFlag: '🇧🇴', homeScore: 2, awayScore: 0, aggregateScore: '2-1', status: 'FINISHED', winnerTeamName: 'Flamengo Mengão (BRA)', legInfo: 'Ida y Vuelta' },
          { id: 'lib_r16_4', homeTeamName: 'Peñarol Carboneros (URU)', awayTeamName: 'The Strongest Tigres (BOL)', homeTeamFlag: '🇺🇾', awayTeamFlag: '🇧🇴', homeScore: 4, awayScore: 0, aggregateScore: '4-1', status: 'FINISHED', winnerTeamName: 'Peñarol Carboneros (URU)', legInfo: 'Ida y Vuelta' }
        ]
      },
      {
        name: 'Cuartos de Final',
        matches: [
          { id: 'lib_qf1', homeTeamName: 'River Millonario (ARG)', awayTeamName: 'Colo-Colo Cacique (CHI)', homeTeamFlag: '🇦🇷', awayTeamFlag: '🇨🇱', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'lib_qf2', homeTeamName: 'Atlético Mineiro (BRA)', awayTeamName: 'Fluminense Tricolor (BRA)', homeTeamFlag: '🇧🇷', awayTeamFlag: '🇧🇷', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'lib_qf3', homeTeamName: 'Botafogo Estrella (BRA)', awayTeamName: 'São Paulo Tricolor (BRA)', homeTeamFlag: '🇧🇷', awayTeamFlag: '🇧🇷', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'lib_qf4', homeTeamName: 'Flamengo Mengão (BRA)', awayTeamName: 'Peñarol Carboneros (URU)', homeTeamFlag: '🇧🇷', awayTeamFlag: '🇺🇾', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' }
        ]
      },
      {
        name: 'Gran Final Eterna (Estadio Monumental, Buenos Aires)',
        matches: [
          { id: 'lib_f', homeTeamName: 'Por Definir', awayTeamName: 'Por Definir', homeTeamFlag: '🏆', awayTeamFlag: '🏆', status: 'SCHEDULED', legInfo: 'Final Única' }
        ]
      }
    ]
  },
  {
    id: 'copa_sudamericana',
    confederationId: 'conmebol',
    name: 'Copa Conmebol Sudamericana',
    shortName: 'Sudamericana',
    alias: 'La Gran Conquista • Segunda Competición de Clubes de Conmebol',
    trophyIcon: '⭐',
    format: 'Fase Preliminar nacional + Fase de Grupos (8 grupos de 4) + Play-off de Octavos (contra los 3º de Libertadores) + Octavos, Cuartos, Semifinales y Gran Final única.',
    formatDescription: '56 clubes participantes en total. El campeón clasifica automáticamente a la fase de grupos de la Copa Libertadores del año siguiente y a la Recopa Sudamericana.',
    currentPhase: 'Octavos de Final',
    teamsCount: 32,
    defendingChampionHint: 'LDU Universitarios (Ecuador)',
    prizePool: '$6,000,000 USD al Campeón ($115,000 USD por victoria en grupos)',
    qualificationRule: 'Mejores clasificados no clasificados a Libertadores de cada una de las 10 ligas sudamericanas.',
    officialRegulations: {
      matchDuration: '90 minutos.',
      awayGoalRule: 'Sin valor doble de goles de visitante.',
      extraTimeAndPenalties: 'Penales directos en fases eliminatorias de ida y vuelta; prórroga de 30 min en la Final.',
      varRule: 'VAR presente en todas las etapas desde la fase de grupos.',
      substitutionLimit: '5 cambios reglamentarios.',
      championPrize: 'Boleto directo a la Copa Libertadores y a la Recopa Sudamericana.'
    },
    sampleBracket: [
      {
        name: 'Cuartos de Final',
        matches: [
          { id: 'sud_qf1', homeTeamName: 'Racing Academia (ARG)', awayTeamName: 'Athletico Paranaense (BRA)', homeTeamFlag: '🇦🇷', awayTeamFlag: '🇧🇷', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'sud_qf2', homeTeamName: 'Cruzeiro Raposa (BRA)', awayTeamName: 'Libertad Repolleros (PAR)', homeTeamFlag: '🇧🇷', awayTeamFlag: '🇵🇾', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'sud_qf3', homeTeamName: 'Corinthians Timão (BRA)', awayTeamName: 'Fortaleza Leones (BRA)', homeTeamFlag: '🇧🇷', awayTeamFlag: '🇧🇷', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'sud_qf4', homeTeamName: 'Lanús Granate (ARG)', awayTeamName: 'Independiente Medellín (COL)', homeTeamFlag: '🇦🇷', awayTeamFlag: '🇨🇴', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' }
        ]
      },
      {
        name: 'Gran Final Conmebol Sudamericana (Asunción, Paraguay)',
        matches: [
          { id: 'sud_f', homeTeamName: 'Por Definir', awayTeamName: 'Por Definir', homeTeamFlag: '⭐', awayTeamFlag: '⭐', status: 'SCHEDULED', legInfo: 'Final Única' }
        ]
      }
    ]
  },
  {
    id: 'recopa_sudamericana',
    confederationId: 'conmebol',
    name: 'Recopa Conmebol Sudamericana',
    shortName: 'Recopa Sudamericana',
    alias: 'Supercopa Continental de Campeones de Conmebol',
    trophyIcon: '👑',
    format: 'Final a ida y vuelta entre el Campeón de la Copa Libertadores y el Campeón de la Copa Sudamericana.',
    formatDescription: 'El duelo definitivo de monarcas del fútbol sudamericano.',
    currentPhase: 'Final Ida y Vuelta',
    teamsCount: 2,
    defendingChampionHint: 'Fluminense Tricolor (Brasil)',
    prizePool: '$1,800,000 USD al Campeón ($900,000 USD al Subcampeón)',
    qualificationRule: 'Clasifican únicamente el Campeón vigente de la Copa Libertadores y el Campeón vigente de la Copa Sudamericana.',
    officialRegulations: {
      matchDuration: 'Dos partidos de 90 minutos (visita recíproca).',
      awayGoalRule: 'Sin gol de visitante.',
      extraTimeAndPenalties: 'Prórroga de 30 minutos en el partido de vuelta si hay empate global, seguida de penales.',
      varRule: 'VAR activo en ambos cotejos.',
      substitutionLimit: '5 sustituciones + 1 en prórroga.',
      championPrize: 'Trofeo oficial Recopa Sudamericana y título continental.'
    }
  }
];
