import { InternationalCompetition } from '../../../../types';

export const UEFA_INTERNATIONAL_COMPETITIONS: InternationalCompetition[] = [
  {
    id: 'uefa_champions_league',
    confederationId: 'uefa',
    name: 'Liga de Campeones de la UEFA',
    shortName: 'Champions League',
    alias: 'La Orejona • La Máxima Élite del Fútbol Mundial de Clubes',
    trophyIcon: '⭐',
    format: 'Fase de Liga Suiza única de 36 equipos (8 jornadas vs 8 rivales distintos según 4 bombos) + Play-offs Knockout (9º al 24º) + Octavos de Final, Cuartos, Semifinales a ida y vuelta y Gran Final a partido único.',
    formatDescription: 'Reúne a los 36 mejores clubes de Europa. Los 8 primeros de la Fase de Liga avanzan directo a Octavos; del 9º al 24º disputan una ronda eliminatoria previa de play-offs.',
    currentPhase: 'Fase de Liga (Jornada 6 de 8)',
    teamsCount: 36,
    defendingChampionHint: 'Real Galácticos (España)',
    prizePool: '€20,000,000 EUR al Campeón (+ €2,100,000 por victoria en Liga y €85M+ acumulables totales)',
    qualificationRule: 'Otorgado por posición en las ligas europeas (Top 4 en España, Inglaterra, Italia, Alemania; Top 3 en Francia, etc.) + 2 plazas por rendimiento de coeficiente europeo.',
    officialRegulations: {
      matchDuration: '90 minutos reglamentarios.',
      awayGoalRule: 'Regla del valor doble de los goles de visitante abolida en todas las competiciones UEFA desde la temporada 2021/22.',
      extraTimeAndPenalties: 'Prórroga de 30 minutos (dos periodos de 15 minutos) si hay empate global tras los 180 minutos reglamentarios; tanda de penales si continúa el empate.',
      varRule: 'VAR con tecnología semiautomatizada de fuera de juego (SAOT) y chip en el balón en todos los partidos.',
      substitutionLimit: '5 cambios en 3 ventanas reglamentarias + 1 sustitución adicional en la prórroga.',
      championPrize: 'Trofeo original de la UEFA Champions League, clasificación a la Supercopa de Europa, Copa Intercontinental de la FIFA y Mundial de Clubes FIFA.'
    },
    sampleBracket: [
      {
        name: 'Play-offs Eliminatorios (Ida y Vuelta)',
        matches: [
          { id: 'ucl_po1', homeTeamName: 'Bayern Bávaros (GER)', awayTeamName: 'Celtic Glasgow (SCO)', homeTeamFlag: '🇩🇪', awayTeamFlag: '🏴󠁧󠁢󠁳󠁣󠁴󠁿', homeScore: 3, awayScore: 0, aggregateScore: '5-1', status: 'FINISHED', winnerTeamName: 'Bayern Bávaros (GER)', legInfo: 'Ida y Vuelta' },
          { id: 'ucl_po2', homeTeamName: 'PSG Parisinos (FRA)', awayTeamName: 'Sporting Lisboa (POR)', homeTeamFlag: '🇫🇷', awayTeamFlag: '🇵🇹', homeScore: 2, awayScore: 1, aggregateScore: '3-2', status: 'FINISHED', winnerTeamName: 'PSG Parisinos (FRA)', legInfo: 'Ida y Vuelta' }
        ]
      },
      {
        name: 'Octavos de Final',
        matches: [
          { id: 'ucl_r16_1', homeTeamName: 'Real Galácticos (ESP)', awayTeamName: 'Bayern Bávaros (GER)', homeTeamFlag: '🇪🇸', awayTeamFlag: '🇩🇪', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ucl_r16_2', homeTeamName: 'Manchester Sky Blues (ENG)', awayTeamName: 'Barça Blaugrana (ESP)', homeTeamFlag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', awayTeamFlag: '🇪🇸', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ucl_r16_3', homeTeamName: 'Arsenal Gunners (ENG)', awayTeamName: 'Inter Milán (ITA)', homeTeamFlag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', awayTeamFlag: '🇮🇹', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ucl_r16_4', homeTeamName: 'Liverpool Reds (ENG)', awayTeamName: 'PSG Parisinos (FRA)', homeTeamFlag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', awayTeamFlag: '🇫🇷', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' }
        ]
      },
      {
        name: 'Gran Final de la UEFA Champions League (Allianz Arena, Múnich)',
        matches: [
          { id: 'ucl_f', homeTeamName: 'Por Definir', awayTeamName: 'Por Definir', homeTeamFlag: '⭐', awayTeamFlag: '⭐', status: 'SCHEDULED', legInfo: 'Gran Final Única' }
        ]
      }
    ]
  },
  {
    id: 'uefa_europa_league',
    confederationId: 'uefa',
    name: 'Liga de Europa de la UEFA',
    shortName: 'Europa League',
    alias: 'La Copa de Plata • Segundo Gran Torneo de Clubes de Europa',
    trophyIcon: '🏆',
    format: 'Fase de Liga Suiza de 36 equipos (8 jornadas) + Play-offs Knockout + Octavos, Cuartos, Semifinales y Gran Final en sede fija (Estadio de San Mamés, Bilbao).',
    formatDescription: '36 clubes participantes. El campeón obtiene boleto directo a la Fase de Liga de la UEFA Champions League de la siguiente temporada y disputa la UEFA Super Cup.',
    currentPhase: 'Fase de Liga (Jornada 6 de 8)',
    teamsCount: 36,
    defendingChampionHint: 'Atalanta Bérgamo (Italia)',
    prizePool: '€13,000,000 EUR al Campeón (+ incentivos por rendimiento en fase de liga)',
    qualificationRule: 'Campeones de copas nacionales europeas (como Copa del Rey, FA Cup) y clubes situados en puestos 5º y 6º de las mejores ligas de UEFA.',
    officialRegulations: {
      matchDuration: '90 minutos.',
      awayGoalRule: 'Gol de visitante abolido.',
      extraTimeAndPenalties: 'Prórroga de 30 minutos y penales en caso de empate global.',
      varRule: 'VAR activo en todos los partidos.',
      substitutionLimit: '5 sustituciones reglamentarias.',
      championPrize: 'Boleto directo a la Fase de Liga de la UEFA Champions League y a la Supercopa de Europa.'
    },
    sampleBracket: [
      {
        name: 'Cuartos de Final (Ida y Vuelta)',
        matches: [
          { id: 'uel_qf1', homeTeamName: 'Athletic Leones (ESP)', awayTeamName: 'Roma Lobos (ITA)', homeTeamFlag: '🇪🇸', awayTeamFlag: '🇮🇹', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'uel_qf2', homeTeamName: 'Tottenham Spurs (ENG)', awayTeamName: 'Porto Dragones (POR)', homeTeamFlag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', awayTeamFlag: '🇵🇹', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'uel_qf3', homeTeamName: 'Real Sociedad Donostia (ESP)', awayTeamName: 'Ajax Ámsterdam (NED)', homeTeamFlag: '🇪🇸', awayTeamFlag: '🇳🇱', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'uel_qf4', homeTeamName: 'Lazio Águilas (ITA)', awayTeamName: 'Galatasaray Leones (TUR)', homeTeamFlag: '🇮🇹', awayTeamFlag: '🇹🇷', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' }
        ]
      },
      {
        name: 'Gran Final de la UEFA Europa League (San Mamés, Bilbao)',
        matches: [
          { id: 'uel_f', homeTeamName: 'Por Definir', awayTeamName: 'Por Definir', homeTeamFlag: '🏆', awayTeamFlag: '🏆', status: 'SCHEDULED', legInfo: 'Final Única' }
        ]
      }
    ]
  },
  {
    id: 'uefa_conference_league',
    confederationId: 'uefa',
    name: 'Liga de Conferencia de la UEFA',
    shortName: 'Conference League',
    alias: 'La Tercera Corona Continental Europea',
    trophyIcon: '🟢',
    format: 'Fase de Liga de 36 equipos (6 jornadas vs 6 rivales) + Play-offs Knockout + Octavos, Cuartos, Semifinales y Gran Final única.',
    formatDescription: 'Ofrece protagonismo a clubes emergentes y tradicionales de toda Europa. El campeón clasifica directamente a la Fase de Liga de la UEFA Europa League.',
    currentPhase: 'Fase de Liga (Jornada 5 de 6)',
    teamsCount: 36,
    defendingChampionHint: 'Olympiacos Pireo (Grecia)',
    prizePool: '€7,000,000 EUR al Campeón',
    qualificationRule: 'Posiciones de clasificación intermedia en ligas de UEFA y ganadores de play-offs continentales.',
    officialRegulations: {
      matchDuration: '90 minutos.',
      awayGoalRule: 'Sin valor doble de goles de visitante.',
      extraTimeAndPenalties: 'Prórroga de 30 min y penales.',
      varRule: 'VAR presente desde la fase de liga.',
      substitutionLimit: '5 cambios.',
      championPrize: 'Clasificación a la Fase de Liga de la UEFA Europa League.'
    }
  },
  {
    id: 'uefa_super_cup',
    confederationId: 'uefa',
    name: 'Supercopa de la UEFA',
    shortName: 'Supercopa de Europa',
    alias: 'El Enfrentamiento Anual de Campeones Europeos',
    trophyIcon: '👑',
    format: 'Partido único en sede neutral designada por la UEFA entre el Campeón de la UEFA Champions League y el Campeón de la UEFA Europa League.',
    formatDescription: 'Abre oficialmente la temporada de clubes de la UEFA con el choque entre los dos monarcas continentales.',
    currentPhase: 'Final Anual Única',
    teamsCount: 2,
    defendingChampionHint: 'Real Galácticos (España)',
    prizePool: '€5,000,000 EUR al Campeón (€3,800,000 EUR al Subcampeón)',
    qualificationRule: 'Campeón vigente de la UEFA Champions League vs Campeón vigente de la UEFA Europa League.',
    officialRegulations: {
      matchDuration: '90 minutos reglamentarios.',
      awayGoalRule: 'No aplica.',
      extraTimeAndPenalties: 'Tanda de penales directa tras los 90 minutos de juego (sin tiempo extra, según reglamento UEFA vigente).',
      varRule: 'VAR y tecnología SAOT de fuera de juego semiautomatizado.',
      substitutionLimit: '5 cambios en 3 ventanas.',
      championPrize: 'Trofeo original de la Supercopa de Europa.'
    }
  }
];
