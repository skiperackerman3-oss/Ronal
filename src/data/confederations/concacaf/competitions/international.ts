import { InternationalCompetition } from '../../../../types';

export const CONCACAF_INTERNATIONAL_COMPETITIONS: InternationalCompetition[] = [
  {
    id: 'concacaf_champions_cup',
    confederationId: 'concacaf',
    name: 'Copa de Campeones de la Concacaf',
    shortName: 'Concachampions',
    alias: 'Máxima Gloria de Clubes de Norte, Centroamérica y el Caribe',
    trophyIcon: '⭐',
    format: 'Eliminación directa (Primera Ronda, Octavos, Cuartos, Semifinales a ida y vuelta y Gran Final a partido único).',
    formatDescription: '27 clubes clasificados de Liga MX, MLS, CPL, Copa Centroamericana y Copa del Caribe. El campeón clasifica a la Copa Intercontinental de la FIFA y al Mundial de Clubes FIFA.',
    currentPhase: 'Octavos de Final',
    teamsCount: 27,
    defendingChampionHint: 'Pachuca Tuzos (México)',
    prizePool: '$5,000,000 USD al Campeón + Boleto al Mundial de Clubes FIFA',
    qualificationRule: 'Otorgado a campeones de ligas nacionales (México, USA, Canadá) y torneos de zona (Copa Centroamericana y del Caribe).',
    officialRegulations: {
      matchDuration: '90 minutos reglamentarios por partido.',
      awayGoalRule: 'El criterio del gol de visitante es el primer método de desempate en tiempo reglamentario desde Primera Ronda hasta Semifinales.',
      extraTimeAndPenalties: 'Prórroga de 30 minutos (2 tiempos de 15 min) solo si persiste la igualdad exacta tras el tiempo regular. Si no hay goles en prórroga, tanda de penales.',
      varRule: 'VAR obligatorio en todos los encuentros del torneo.',
      substitutionLimit: '5 cambios en 3 ventanas reglamentarias + 1 cambio adicional en tiempo extra.',
      championPrize: 'Premio monetario oficial de Concacaf, trofeo de oro y cupo a torneos FIFA.'
    },
    sampleBracket: [
      {
        name: 'Octavos de Final',
        matches: [
          { id: 'ccc_r16_1', homeTeamName: 'América Águilas (MEX)', awayTeamName: 'Guadalajara Chivas (MEX)', homeTeamFlag: '🇲🇽', awayTeamFlag: '🇲🇽', homeScore: 3, awayScore: 0, aggregateScore: '5-3', status: 'FINISHED', winnerTeamName: 'América Águilas (MEX)', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_r16_2', homeTeamName: 'Inter Miami Garzas (USA)', awayTeamName: 'Nashville Musicales (USA)', homeTeamFlag: '🇺🇸', awayTeamFlag: '🇺🇸', homeScore: 3, awayScore: 1, aggregateScore: '5-3', status: 'FINISHED', winnerTeamName: 'Inter Miami Garzas (USA)', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_r16_3', homeTeamName: 'Columbus Crew Amarillos (USA)', awayTeamName: 'Tigres Universitarios (MEX)', homeTeamFlag: '🇺🇸', awayTeamFlag: '🇲🇽', homeScore: 1, awayScore: 1, aggregateScore: '2-2 (4-3 p)', status: 'FINISHED', winnerTeamName: 'Columbus Crew Amarillos (USA)', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_r16_4', homeTeamName: 'Pachuca Tuzos (MEX)', awayTeamName: 'Heredia Florenses (CRC)', homeTeamFlag: '🇲🇽', awayTeamFlag: '🇨🇷', homeScore: 2, awayScore: 1, aggregateScore: '7-1', status: 'FINISHED', winnerTeamName: 'Pachuca Tuzos (MEX)', legInfo: 'Ida y Vuelta' }
        ]
      },
      {
        name: 'Cuartos de Final',
        matches: [
          { id: 'ccc_qf1', homeTeamName: 'América Águilas (MEX)', awayTeamName: 'Pachuca Tuzos (MEX)', homeTeamFlag: '🇲🇽', awayTeamFlag: '🇲🇽', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_qf2', homeTeamName: 'Columbus Crew (USA)', awayTeamName: 'Monterrey Rayados (MEX)', homeTeamFlag: '🇺🇸', awayTeamFlag: '🇲🇽', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' }
        ]
      },
      {
        name: 'Gran Final Concacaf (Sede Única)',
        matches: [
          { id: 'ccc_f', homeTeamName: 'Por Definir', awayTeamName: 'Por Definir', homeTeamFlag: '🌐', awayTeamFlag: '🌐', status: 'SCHEDULED', legInfo: 'Final Única' }
        ]
      }
    ]
  },
  {
    id: 'copa_centroamericana',
    confederationId: 'concacaf',
    name: 'Copa Centroamericana de Concacaf',
    shortName: 'Copa CA',
    alias: 'Torneo Continental de Clubes de Centroamérica (UNCAF)',
    trophyIcon: '🏆',
    format: 'Fase de Grupos (4 grupos de 5 clubes a 4 jornadas) + Cuartos de Final, Semifinales, Repechaje (Play-in) y Gran Final.',
    formatDescription: '20 clubes de Costa Rica, Honduras, Guatemala, Panamá, El Salvador y Nicaragua. Otorga 6 plazas a la Concacaf Champions Cup (campeón pasa directo a Octavos).',
    currentPhase: 'Fase de Grupos (Jornada 4)',
    teamsCount: 20,
    defendingChampionHint: 'LDA Manudos (Costa Rica)',
    prizePool: '$350,000 USD al Campeón + $160,000 por Participación + Bonos por Partido y Clasificación',
    qualificationRule: 'Campeones y mejores clasificados de las ligas de Guatemala, Costa Rica, Honduras, Panamá, El Salvador y Nicaragua.',
    officialRegulations: {
      matchDuration: '90 minutos reglamentarios.',
      awayGoalRule: 'Gol de visitante como primer criterio de desempate en series de ida y vuelta.',
      extraTimeAndPenalties: 'Tiempos extras de 15 minutos en la final; penales si persiste el empate.',
      varRule: 'VAR activo a partir de Cuartos de Final.',
      substitutionLimit: '5 sustituciones reglamentarias.',
      championPrize: 'Premio oficial de $350,000 USD, Trofeo de Oro y clasificación directa a la Concacaf Champions Cup.'
    },
    sampleBracket: [
      {
        name: 'Cuartos de Final (Ida y Vuelta)',
        matches: [
          { id: 'cca_qf1', homeTeamName: 'Alajuela Manudos (CRC)', awayTeamName: 'Comunicaciones Cremas (GUA)', homeTeamFlag: '🇨🇷', awayTeamFlag: '🇬🇹', homeScore: 2, awayScore: 1, aggregateScore: '3-2', status: 'FINISHED', winnerTeamName: 'Alajuela Manudos (CRC)', legInfo: 'Ida y Vuelta' },
          { id: 'cca_qf2', homeTeamName: 'Saprissa Morados (CRC)', awayTeamName: 'Antigua Coloniales (GUA)', homeTeamFlag: '🇨🇷', awayTeamFlag: '🇬🇹', homeScore: 0, awayScore: 3, aggregateScore: '0-3', status: 'FINISHED', winnerTeamName: 'Antigua Coloniales (GUA)', legInfo: 'Ida y Vuelta' },
          { id: 'cca_qf3', homeTeamName: 'Olimpia Leones (HON)', awayTeamName: 'Real Estelí Tren (NCA)', homeTeamFlag: '🇭🇳', awayTeamFlag: '🇳🇮', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'cca_qf4', homeTeamName: 'Heredia Florenses (CRC)', awayTeamName: 'Motagua Águilas (HON)', homeTeamFlag: '🇨🇷', awayTeamFlag: '🇭🇳', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' }
        ]
      },
      {
        name: 'Gran Final Centroamericana',
        matches: [
          { id: 'cca_f', homeTeamName: 'Por Definir', awayTeamName: 'Por Definir', homeTeamFlag: '🌎', awayTeamFlag: '🌎', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' }
        ]
      }
    ]
  },
  {
    id: 'leagues_cup',
    confederationId: 'concacaf',
    name: 'Leagues Cup (Liga MX vs MLS)',
    shortName: 'Leagues Cup',
    alias: 'Torneo Binacional Oficial Concacaf Norteamérica',
    trophyIcon: '🏆',
    format: 'Fase de Grupos (15 grupos de 3) con definición por penales en empates (+1 pt extra) + Dieciseisavos, Octavos, Cuartos, Semifinales y Gran Final.',
    formatDescription: '47 clubes (todos los 18 clubes de Liga MX y los 29 clubes de la MLS). Los 3 primeros lugares obtienen cupo directo a la Concacaf Champions Cup.',
    currentPhase: 'Fase de Grupos',
    teamsCount: 47,
    defendingChampionHint: 'Columbus Crew Amarillos (Estados Unidos)',
    prizePool: '$2,000,000 USD al Campeón + $100,000 USD por partido jugado a cada club',
    qualificationRule: 'Participan la totalidad de equipos de la Primera División de México (Liga MX) y de Estados Unidos/Canadá (MLS).',
    officialRegulations: {
      matchDuration: '90 minutos reglamentarios sin empates en grupos (si empatan hay tanda de penales con punto extra para el ganador).',
      awayGoalRule: 'No rige por jugarse todos los partidos en sedes de Estados Unidos y Canadá.',
      extraTimeAndPenalties: 'Tanda de penaltis directa tras los 90 minutos de juego en todas las fases eliminatorias.',
      varRule: 'VAR completo en todos los estadios de MLS.',
      substitutionLimit: '5 sustituciones en 3 ventanas.',
      championPrize: 'Pase directo a los Octavos de Final de la Concacaf Champions Cup.'
    },
    sampleBracket: [
      {
        name: 'Cuartos de Final',
        matches: [
          { id: 'lc_qf1', homeTeamName: 'Columbus Crew (USA)', awayTeamName: 'New York City (USA)', homeTeamFlag: '🇺🇸', awayTeamFlag: '🇺🇸', homeScore: 1, awayScore: 1, penaltyScore: '4-3 pen.', status: 'FINISHED', winnerTeamName: 'Columbus Crew (USA)', legInfo: 'Sede USA' },
          { id: 'lc_qf2', homeTeamName: 'LAFC Oro y Negro (USA)', awayTeamName: 'Seattle Sounders (USA)', homeTeamFlag: '🇺🇸', awayTeamFlag: '🇺🇸', homeScore: 3, awayScore: 0, status: 'FINISHED', winnerTeamName: 'LAFC Oro y Negro (USA)', legInfo: 'Sede USA' },
          { id: 'lc_qf3', homeTeamName: 'América Águilas (MEX)', awayTeamName: 'Colorado Rapids (USA)', homeTeamFlag: '🇲🇽', awayTeamFlag: '🇺🇸', homeScore: 0, awayScore: 0, penaltyScore: '8-9 pen.', status: 'FINISHED', winnerTeamName: 'Colorado Rapids (USA)', legInfo: 'Sede USA' },
          { id: 'lc_qf4', homeTeamName: 'Mazatlán Cañoneros (MEX)', awayTeamName: 'Philadelphia Union (USA)', homeTeamFlag: '🇲🇽', awayTeamFlag: '🇺🇸', status: 'SCHEDULED', legInfo: 'Sede USA' }
        ]
      },
      {
        name: 'Gran Final Leagues Cup',
        matches: [
          { id: 'lc_f', homeTeamName: 'Por Definir', awayTeamName: 'Por Definir', homeTeamFlag: '🌎', awayTeamFlag: '🌎', status: 'SCHEDULED', legInfo: 'Final Única' }
        ]
      }
    ]
  },
  {
    id: 'concacaf_caribbean_cup',
    confederationId: 'concacaf',
    name: 'Copa del Caribe de la Concacaf',
    shortName: 'Copa Caribe',
    alias: 'Torneo Continental de Clubes del Caribe (CFU)',
    trophyIcon: '🏝️',
    format: 'Fase de Grupos (2 grupos de 5) + Semifinales, Partido por el 3er lugar y Gran Final a ida y vuelta.',
    formatDescription: '10 clubes caribeños profesionales de República Dominicana, Jamaica, Trinidad y Tobago, Haití y Surinam. Los 3 mejores clasifican a la Concacaf Champions Cup.',
    currentPhase: 'Fase de Grupos',
    teamsCount: 10,
    defendingChampionHint: 'Robinhood Rojiverdes (Surinam)',
    prizePool: '$100,000 USD al Campeón del Caribe',
    qualificationRule: 'Campeones y subcampeones de ligas caribeñas profesionales + finalistas de la Concacaf Caribbean Shield.',
    officialRegulations: {
      matchDuration: '90 minutos.',
      awayGoalRule: 'Gol de visitante vigente.',
      extraTimeAndPenalties: 'Prórroga de 30 min y penales en la final.',
      varRule: 'Sin VAR en fase preliminar.',
      substitutionLimit: '5 cambios.',
      championPrize: 'Boleto a los Octavos de Final de la Concacaf Champions Cup.'
    }
  }
];
