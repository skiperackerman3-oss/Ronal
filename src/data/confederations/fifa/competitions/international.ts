import { InternationalCompetition } from '../../../../types';

export const FIFA_INTERNATIONAL_COMPETITIONS: InternationalCompetition[] = [
  {
    id: 'fifa_club_world_cup',
    confederationId: 'fifa',
    name: 'Copa Mundial de Clubes de la FIFA 2025/2026',
    shortName: 'Mundial de Clubes FIFA',
    alias: 'La Cima del Fútbol Mundial de Clubes • Torneo Cuatrienal de 32 Equipos',
    trophyIcon: '🌐',
    format: '32 Equipos Mundiales distribuidos en 8 grupos de 4 (los 2 primeros de cada grupo avanzan) + Octavos, Cuartos, Semifinales y Gran Final a partido único en estadios de clase mundial de Estados Unidos.',
    formatDescription: 'Reúne a los 32 clubes más laureados del planeta: 12 de UEFA (campeones 2021-2024 y ranking), 6 de CONMEBOL (campeones Libertadores y ranking), 4 de CONCACAF (campeones Concachampions), 4 de CAF (África), 4 de AFC (Asia), 1 de OFC (Oceanía) y 1 club anfitrión.',
    currentPhase: 'Fase de Grupos (Sedes USA)',
    teamsCount: 32,
    defendingChampionHint: 'Manchester Sky Blues (Inglaterra)',
    prizePool: '$100,000,000 USD al Campeón Mundial ($50,000,000 USD de tarifa base por participación para cada club clasificado)',
    qualificationRule: 'Campeones continentales de las 6 confederaciones durante el ciclo cuatrienal más los mejores ubicados en el ranking FIFA de clubes por confederación.',
    officialRegulations: {
      matchDuration: '90 minutos reglamentarios.',
      awayGoalRule: 'No aplica.',
      extraTimeAndPenalties: 'Prórroga de 30 minutos (2 tiempos de 15 min) en caso de empate en fase de eliminación directa, seguida de tanda de penales.',
      varRule: 'VAR con tecnología semiautomatizada de detección de fuera de juego, cámaras tridimensionales y comunicación en tiempo real en estadios.',
      substitutionLimit: '5 sustituciones reglamentarias + 1 sustitución adicional en tiempo suplementario + protocolo de sustitución por conmoción cerebral.',
      championPrize: 'Trofeo oficial de Campeón del Mundo de Clubes de la FIFA bañado en oro de 24 quilates y parche dorado oficial de la FIFA.'
    },
    sampleBracket: [
      {
        name: 'Cuartos de Final (Sede Neutral en Estados Unidos)',
        matches: [
          { id: 'cwc_qf1', homeTeamName: 'Real Galácticos (UEFA)', awayTeamName: 'River Millonario (CONMEBOL)', homeTeamFlag: '🇪🇸', awayTeamFlag: '🇦🇷', status: 'SCHEDULED', legInfo: 'MetLife Stadium' },
          { id: 'cwc_qf2', homeTeamName: 'Manchester Sky Blues (UEFA)', awayTeamName: 'Flamengo Mengão (CONMEBOL)', homeTeamFlag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', awayTeamFlag: '🇧🇷', status: 'SCHEDULED', legInfo: 'Hard Rock Stadium' },
          { id: 'cwc_qf3', homeTeamName: 'Bayern Bávaros (UEFA)', awayTeamName: 'Al-Hilal Azules (AFC)', homeTeamFlag: '🇩🇪', awayTeamFlag: '🇸🇦', status: 'SCHEDULED', legInfo: 'Rose Bowl Stadium' },
          { id: 'cwc_qf4', homeTeamName: 'América Águilas / Pachuca (CONCACAF)', awayTeamName: 'Al Ahly Diablos (CAF)', homeTeamFlag: '🇲🇽', awayTeamFlag: '🇪🇬', status: 'SCHEDULED', legInfo: 'Mercedes-Benz Stadium' }
        ]
      },
      {
        name: 'Gran Final de la Copa Mundial de Clubes FIFA (MetLife Stadium, New York/New Jersey)',
        matches: [
          { id: 'cwc_f', homeTeamName: 'Por Definir', awayTeamName: 'Por Definir', homeTeamFlag: '🌐', awayTeamFlag: '🌐', status: 'SCHEDULED', legInfo: 'Gran Final del Mundo' }
        ]
      }
    ]
  },
  {
    id: 'fifa_intercontinental_cup',
    confederationId: 'fifa',
    name: 'Copa Intercontinental de la FIFA',
    shortName: 'Copa Intercontinental',
    alias: 'Torneo Anual de Campeones de las 6 Confederaciones',
    trophyIcon: '👑',
    format: 'Fase 1 (África/Asia vs Oceanía) + Fase 2 (Derbi de las Américas: Campeón Concacaf vs Campeón Conmebol) + Copa Challenger + Gran Final Anual contra el Campeón de la UEFA Champions League.',
    formatDescription: 'Torneo anual de élite que reemplaza el formato anual del antiguo mundial de clubes, coronando al supercampeón intercontinental del año.',
    currentPhase: 'Derbi de las Américas (Concacaf vs Conmebol)',
    teamsCount: 6,
    defendingChampionHint: 'Real Galácticos (Campeón UEFA)',
    prizePool: '$10,000,000 USD al Campeón Intercontinental',
    qualificationRule: 'Campeones reinantes de las 6 competiciones de clubes principales de cada confederación (UEFA Champions League, Conmebol Libertadores, Concacaf Champions Cup, etc.).',
    officialRegulations: {
      matchDuration: '90 minutos reglamentarios.',
      awayGoalRule: 'No aplica.',
      extraTimeAndPenalties: 'Prórroga de 30 minutos y penales en todas las rondas si hay empate.',
      varRule: 'VAR completo en todas las sedes.',
      substitutionLimit: '5 cambios + 1 en prórroga.',
      championPrize: 'Trofeo de la Copa Intercontinental de la FIFA.'
    },
    sampleBracket: [
      {
        name: 'Derbi de las Américas & Copa Challenger',
        matches: [
          { id: 'fic_m1', homeTeamName: 'Pachuca Tuzos (Concacaf)', awayTeamName: 'Fluminense / Botafogo (Conmebol)', homeTeamFlag: '🇲🇽', awayTeamFlag: '🇧🇷', status: 'SCHEDULED', legInfo: 'Derbi de las Américas' },
          { id: 'fic_m2', homeTeamName: 'Al Ain (AFC) / Al Ahly (CAF)', awayTeamName: 'Auckland City (OFC)', homeTeamFlag: '🇦🇪', awayTeamFlag: '🇳🇿', status: 'SCHEDULED', legInfo: 'Copa África-Asia-Pacífico' }
        ]
      },
      {
        name: 'Gran Final Intercontinental FIFA (Lusail Stadium, Catar)',
        matches: [
          { id: 'fic_f', homeTeamName: 'Real Galácticos (Campeón UEFA)', awayTeamName: 'Ganador Copa Challenger', homeTeamFlag: '🇪🇸', awayTeamFlag: '🌐', status: 'SCHEDULED', legInfo: 'Final Intercontinental' }
        ]
      }
    ]
  }
];
