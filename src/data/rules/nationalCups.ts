import { NationalCupInfo } from '../../types';

export const ALL_NATIONAL_CUPS: NationalCupInfo[] = [
  // 1. ESPAÑA (UEFA) - COPA DEL REY
  {
    id: 'copa_del_rey',
    leagueId: 'spain',
    country: 'España',
    countryFlag: '🇪🇸',
    confederationId: 'uefa',
    name: 'Copa de Su Majestad el Rey',
    shortName: 'Copa del Rey',
    alias: 'El Torneo del KO • Campeonato de España',
    trophyIcon: '👑',
    organizer: 'Real Federación Española de Fútbol (RFEF)',
    foundedYear: 1903,
    teamsCount: 116,
    format: 'Eliminación directa a partido único en campo del club de menor categoría hasta Semifinales (ida y vuelta) y Gran Final en sede neutral fija (Estadio La Cartuja, Sevilla).',
    formatDescription: 'Participan 20 equipos de LaLiga EA Sports, 22 de LaLiga Hypermotion, 10 de Primera Federación, 25 de Segunda Federación y los campeones de categoría regional previa ronda preliminar interterritorial.',
    currentPhase: 'Cuartos de Final',
    defendingChampion: 'Athletic Club Leones (España)',
    internationalSpotPrize: 'Boleto directo a la Fase de Grupos de la UEFA Europa League + Clasificación a la Supercopa de España (Final Four en Arabia Saudí).',
    cashPrizeFormatted: '€1,200,000 EUR al Campeón (+ €1,000,000 por derechos televisivos acumulados)',
    regulations: {
      matchDuration: '90 minutos reglamentarios.',
      extraTimeRule: 'Prórroga de 2 tiempos de 15 minutos en caso de empate.',
      penaltiesRule: 'Tanda de penales (5 lanzamientos iniciales) si persiste el empate tras la prórroga.',
      substitutionRule: '5 sustituciones en 3 ventanas reglamentarias + 1 cambio adicional (6º) durante la prórroga.',
      varRule: 'VAR implementado a partir de Octavos de Final.',
      foreignLimitRule: 'Normativa UEFA / RFEF: Máximo 3 jugadores extracomunitarios simultáneos.',
      youthRule: 'Mínimo 7 futbolistas con ficha del primer equipo sobre el terreno de juego en todo momento (para evitar alineación indebida).',
      awayGoalsRule: 'Valor doble de los goles de visitante abolido totalmente en las Semifinales.'
    },
    sampleBracket: [
      {
        name: 'Cuartos de Final (Partido Único)',
        matches: [
          { id: 'esp_qf1', homeTeamName: 'Real Galácticos', awayTeamName: 'Sevilla Nervión', homeTeamFlag: '🇪🇸', awayTeamFlag: '🇪🇸', homeScore: 3, awayScore: 1, status: 'FINISHED', winnerTeamName: 'Real Galácticos', legInfo: 'Partido Único' },
          { id: 'esp_qf2', homeTeamName: 'Atlético Colchoneros', awayTeamName: 'Villarreal Submarino', homeTeamFlag: '🇪🇸', awayTeamFlag: '🇪🇸', homeScore: 2, awayScore: 0, status: 'FINISHED', winnerTeamName: 'Atlético Colchoneros', legInfo: 'Partido Único' },
          { id: 'esp_qf3', homeTeamName: 'Barça Blaugrana', awayTeamName: 'Athletic Leones', homeTeamFlag: '🇪🇸', awayTeamFlag: '🇪🇸', homeScore: 2, awayScore: 1, status: 'FINISHED', winnerTeamName: 'Barça Blaugrana', legInfo: 'Partido Único' },
          { id: 'esp_qf4', homeTeamName: 'Real Donostia', awayTeamName: 'Valencia Murciélagos', homeTeamFlag: '🇪🇸', awayTeamFlag: '🇪🇸', status: 'SCHEDULED', legInfo: 'Partido Único' }
        ]
      },
      {
        name: 'Semifinales (Ida y Vuelta)',
        matches: [
          { id: 'esp_sf1', homeTeamName: 'Real Galácticos', awayTeamName: 'Atlético Colchoneros', homeTeamFlag: '🇪🇸', awayTeamFlag: '🇪🇸', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'esp_sf2', homeTeamName: 'Barça Blaugrana', awayTeamName: 'Por Definir (Ganador QF4)', homeTeamFlag: '🇪🇸', awayTeamFlag: '🇪🇸', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' }
        ]
      },
      {
        name: 'Gran Final (Estadio La Cartuja, Sevilla)',
        matches: [
          { id: 'esp_f', homeTeamName: 'Ganador Semifinal 1', awayTeamName: 'Ganador Semifinal 2', homeTeamFlag: '🇪🇸', awayTeamFlag: '🇪🇸', status: 'SCHEDULED', legInfo: 'Gran Final Única' }
        ]
      }
    ]
  },

  // 2. ARGENTINA (CONMEBOL) - COPA ARGENTINA
  {
    id: 'copa_argentina',
    leagueId: 'argentina',
    country: 'Argentina',
    countryFlag: '🇦🇷',
    confederationId: 'conmebol',
    name: 'Copa Argentina Betano',
    shortName: 'Copa Argentina',
    alias: 'La Copa más Federal del Fútbol Argentino',
    trophyIcon: '🏆',
    organizer: 'Asociación del Fútbol Argentino (AFA)',
    foundedYear: 1969,
    teamsCount: 64,
    format: 'Eliminación directa a partido único en cancha neutral (estadios federales en Córdoba, Mendoza, Santiago del Estero, San Luis, Rosario o Salta) desde los 32avos de Final hasta la Gran Final.',
    formatDescription: 'Cuadro principal de 64 clubes: 28 equipos de la Liga Profesional de Fútbol (Primera División) + 15 de la Primera Nacional (B Nacional) + 5 de Primera B Metropolitana + 4 de Primera C + 10 clasificados del Torneo Federal A.',
    currentPhase: 'Octavos de Final',
    defendingChampion: 'Estudiantes Pincharratas (Argentina)',
    internationalSpotPrize: 'Cupo directo a la Fase de Grupos de la Copa Conmebol Libertadores + Disputa de la Supercopa Argentina.',
    cashPrizeFormatted: '$500,000 USD al Campeón + Cheque oficial de premios acumulados por ronda',
    regulations: {
      matchDuration: '90 minutos reglamentarios.',
      extraTimeRule: 'Sin tiempo extra reglamentario en rondas previas (penales directos tras los 90 min) salvo en la Gran Final.',
      penaltiesRule: 'Definición directa por penales si finalizan igualados en los 90 minutos.',
      substitutionRule: '5 sustituciones reglamentarias permitidas en 3 intervalos de detención.',
      varRule: 'VAR implementado en Semifinales y Gran Final según disposición de AFA.',
      foreignLimitRule: 'Máximo 6 futbolistas extranjeros en la planilla de juego (hasta 5 simultáneos en cancha).',
      youthRule: 'Libertad táctica de edad de acuerdo al estatuto de AFA.',
      awayGoalsRule: 'No aplica por jugarse todos los cotejos en estadio neutral con presencia de ambas hinchadas.'
    },
    sampleBracket: [
      {
        name: 'Octavos de Final (Sede Neutral)',
        matches: [
          { id: 'arg_r16_1', homeTeamName: 'Boca Xeneize', awayTeamName: 'Talleres Matadores', homeTeamFlag: '🇦🇷', awayTeamFlag: '🇦🇷', homeScore: 1, awayScore: 1, penaltyScore: '8-7 pen.', status: 'FINISHED', winnerTeamName: 'Boca Xeneize', legInfo: 'Mendoza' },
          { id: 'arg_r16_2', homeTeamName: 'River Millonario', awayTeamName: 'Temperley Celeste', homeTeamFlag: '🇦🇷', awayTeamFlag: '🇦🇷', homeScore: 1, awayScore: 1, penaltyScore: '4-5 pen.', status: 'FINISHED', winnerTeamName: 'Temperley Celeste', legInfo: 'La Plata' },
          { id: 'arg_r16_3', homeTeamName: 'Racing Academia', awayTeamName: 'Huracán Globo', homeTeamFlag: '🇦🇷', awayTeamFlag: '🇦🇷', homeScore: 3, awayScore: 5, status: 'FINISHED', winnerTeamName: 'Huracán Globo', legInfo: 'Córdoba' },
          { id: 'arg_r16_4', homeTeamName: 'Vélez Fortín', awayTeamName: 'San Lorenzo Cuervos', homeTeamFlag: '🇦🇷', awayTeamFlag: '🇦🇷', homeScore: 3, awayScore: 1, status: 'FINISHED', winnerTeamName: 'Vélez Fortín', legInfo: 'Avellaneda' }
        ]
      },
      {
        name: 'Cuartos de Final',
        matches: [
          { id: 'arg_qf1', homeTeamName: 'Boca Xeneize', awayTeamName: 'Gimnasia Triperos', homeTeamFlag: '🇦🇷', awayTeamFlag: '🇦🇷', status: 'SCHEDULED', legInfo: 'Rosario' },
          { id: 'arg_qf2', homeTeamName: 'Vélez Fortín', awayTeamName: 'Independiente Diablos', homeTeamFlag: '🇦🇷', awayTeamFlag: '🇦🇷', status: 'SCHEDULED', legInfo: 'Lanús' },
          { id: 'arg_qf3', homeTeamName: 'Huracán Globo', awayTeamName: 'Talleres Remedios', homeTeamFlag: '🇦🇷', awayTeamFlag: '🇦🇷', status: 'SCHEDULED', legInfo: 'Quilmes' },
          { id: 'arg_qf4', homeTeamName: 'Central Córdoba', awayTeamName: 'Temperley Celeste', homeTeamFlag: '🇦🇷', awayTeamFlag: '🇦🇷', status: 'SCHEDULED', legInfo: 'San Nicolás' }
        ]
      },
      {
        name: 'Gran Final (Estadio Madre de Ciudades, Santiago del Estero)',
        matches: [
          { id: 'arg_f', homeTeamName: 'Ganador Semifinal 1', awayTeamName: 'Ganador Semifinal 2', homeTeamFlag: '🇦🇷', awayTeamFlag: '🇦🇷', status: 'SCHEDULED', legInfo: 'Final Única' }
        ]
      }
    ]
  },

  // 3. MÉXICO (CONCACAF) - COPA MX / CAMPEÓN DE CAMPEONES
  {
    id: 'copa_mx',
    leagueId: 'mexico',
    country: 'México',
    countryFlag: '🇲🇽',
    confederationId: 'concacaf',
    name: 'Copa MX',
    shortName: 'Copa MX',
    alias: 'Torneo de Copa del Fútbol Mexicano',
    trophyIcon: '🏆',
    organizer: 'Federación Mexicana de Fútbol (FMF / Liga BBVA MX)',
    foundedYear: 1907,
    teamsCount: 24,
    format: 'Fase de Grupos (8 grupos de 3 equipos a visita recíproca) con avance de líderes y mejores segundos a Octavos, Cuartos, Semifinales y Gran Final.',
    formatDescription: 'Reúne a los clubes más destacados de la Liga BBVA MX y la Liga BBVA Expansión MX.',
    currentPhase: 'Fase de Grupos',
    defendingChampion: 'Rayados de Monterrey (México)',
    internationalSpotPrize: 'Boleto para disputar la Supercopa MX y derecho de clasificación a certámenes binacionales con la MLS.',
    cashPrizeFormatted: '$350,000 USD al Campeón + Trofeo de Plata FMF',
    regulations: {
      matchDuration: '90 minutos reglamentarios.',
      extraTimeRule: 'No hay tiempo extra en fases eliminatorias previas (penales directos tras el tiempo regular).',
      penaltiesRule: 'Tanda de penaltis directa tras los 90 minutos de juego reglamentario.',
      substitutionRule: '5 sustituciones en 3 ventanas oficiales.',
      varRule: 'VAR presente a partir de Cuartos de Final en estadios certificados.',
      foreignLimitRule: 'Máximo 7 jugadores No Formados en México (NFM) en campo.',
      youthRule: 'Obligatoriedad de alinear al menos 2 menores Sub-21 durante 180 minutos acumulados por torneo.',
      awayGoalsRule: 'Criterio de desempate en fase de grupos: diferencia de goles y goles anotados.'
    },
    sampleBracket: [
      {
        name: 'Cuartos de Final (Ida y Vuelta)',
        matches: [
          { id: 'mex_qf1', homeTeamName: 'América Águilas', awayTeamName: 'Toluca Diablos', homeTeamFlag: '🇲🇽', awayTeamFlag: '🇲🇽', homeScore: 2, awayScore: 0, aggregateScore: '3-1', status: 'FINISHED', winnerTeamName: 'América Águilas', legInfo: 'Ida y Vuelta' },
          { id: 'mex_qf2', homeTeamName: 'Cruz Azul Cementeros', awayTeamName: 'Tigres Universitarios', homeTeamFlag: '🇲🇽', awayTeamFlag: '🇲🇽', homeScore: 1, awayScore: 1, aggregateScore: '2-3', status: 'FINISHED', winnerTeamName: 'Tigres Universitarios', legInfo: 'Ida y Vuelta' },
          { id: 'mex_qf3', homeTeamName: 'Guadalajara Chivas', awayTeamName: 'Pachuca Tuzos', homeTeamFlag: '🇲🇽', awayTeamFlag: '🇲🇽', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'mex_qf4', homeTeamName: 'Monterrey Rayados', awayTeamName: 'Pumas Universitarios', homeTeamFlag: '🇲🇽', awayTeamFlag: '🇲🇽', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' }
        ]
      },
      {
        name: 'Gran Final',
        matches: [
          { id: 'mex_f', homeTeamName: 'Por Definir', awayTeamName: 'Por Definir', homeTeamFlag: '🇲🇽', awayTeamFlag: '🇲🇽', status: 'SCHEDULED', legInfo: 'Final a Doble Partido' }
        ]
      }
    ]
  },

  // 4. ESTADOS UNIDOS (CONCACAF) - LAMAR HUNT U.S. OPEN CUP
  {
    id: 'us_open_cup',
    leagueId: 'usa',
    country: 'Estados Unidos',
    countryFlag: '🇺🇸',
    confederationId: 'concacaf',
    name: 'Lamar Hunt U.S. Open Cup',
    shortName: 'U.S. Open Cup',
    alias: 'National Challenge Cup • Fundada en 1914',
    trophyIcon: '🏆',
    organizer: 'United States Soccer Federation (U.S. Soccer)',
    foundedYear: 1914,
    teamsCount: 96,
    format: 'Eliminación directa a partido único con localía sorteada o designada por licitación de estadios desde Primera Ronda hasta la Gran Final.',
    formatDescription: 'El torneo de copa continuo más longevo de Norteamérica. Compiten franquicias de MLS, USL Championship, USL League One, NISA y clubes semiprofesionales de la US Open Cup Open Division.',
    currentPhase: 'Cuartos de Final',
    defendingChampion: 'Houston Dynamo Naranjas (Estados Unidos)',
    internationalSpotPrize: 'Boleto directo a la Primera Ronda de la Concacaf Champions Cup + $300,000 USD de premio directo de U.S. Soccer.',
    cashPrizeFormatted: '$300,000 USD al Campeón ($100,000 USD al Subcampeón)',
    regulations: {
      matchDuration: '90 minutos reglamentarios.',
      extraTimeRule: 'Tiempo extra de 30 minutos (dos tiempos de 15 min) obligatorio en caso de empate.',
      penaltiesRule: 'Tanda de penales tradicional de 5 tiros en caso de igualdad tras el tiempo extra.',
      substitutionRule: '5 sustituciones en 3 ventanas + 1 sustitución por conmoción cerebral + 1 cambio en tiempo extra.',
      varRule: 'VAR disponible a partir de Cuartos de Final en estadios con infraestructura de broadcast de MLS.',
      foreignLimitRule: 'Máximo 5 jugadores extranjeros en la hoja de alineación de 18 jugadores para clubes profesionales.',
      youthRule: 'Elegibilidad para jugadores de academias Sub-19 con contrato amateur no remunerado.',
      awayGoalsRule: 'No aplica (todos los empates se resuelven en el mismo cotejo).'
    },
    sampleBracket: [
      {
        name: 'Cuartos de Final (Partido Único)',
        matches: [
          { id: 'usa_qf1', homeTeamName: 'LAFC Oro y Negro', awayTeamName: 'Seattle Sounders Verdes', homeTeamFlag: '🇺🇸', awayTeamFlag: '🇺🇸', homeScore: 3, awayScore: 0, status: 'FINISHED', winnerTeamName: 'LAFC Oro y Negro', legInfo: 'BMO Stadium' },
          { id: 'usa_qf2', homeTeamName: 'Sporting Kansas Azules', awayTeamName: 'Dallas Toros', homeTeamFlag: '🇺🇸', awayTeamFlag: '🇺🇸', homeScore: 2, awayScore: 1, status: 'FINISHED', winnerTeamName: 'Sporting Kansas Azules', legInfo: 'Childrens Mercy' },
          { id: 'usa_qf3', homeTeamName: 'Atlanta United Rayados', awayTeamName: 'Indy Eleven Once', homeTeamFlag: '🇺🇸', awayTeamFlag: '🇺🇸', status: 'SCHEDULED', legInfo: 'Mercedes-Benz' },
          { id: 'usa_qf4', homeTeamName: 'Sacramento Republic', awayTeamName: 'New Mexico United', homeTeamFlag: '🇺🇸', awayTeamFlag: '🇺🇸', status: 'SCHEDULED', legInfo: 'Heart Health Park' }
        ]
      },
      {
        name: 'Gran Final',
        matches: [
          { id: 'usa_f', homeTeamName: 'Por Definir', awayTeamName: 'Por Definir', homeTeamFlag: '🇺🇸', awayTeamFlag: '🇺🇸', status: 'SCHEDULED', legInfo: 'Final Única' }
        ]
      }
    ]
  },

  // 5. CANADÁ (CONCACAF) - CANADIAN CHAMPIONSHIP (VOYAGEURS CUP)
  {
    id: 'canadian_championship',
    leagueId: 'canada',
    country: 'Canadá',
    countryFlag: '🇨🇦',
    confederationId: 'concacaf',
    name: 'Canadian Championship (Voyageurs Cup)',
    shortName: 'Voyageurs Cup',
    alias: 'Campeonato Canadiense de Fútbol',
    trophyIcon: '🍁',
    organizer: 'Canada Soccer Association',
    foundedYear: 2008,
    teamsCount: 14,
    format: 'Ronda Preliminar a partido único + Cuartos y Semifinales a ida y vuelta + Gran Final a partido único.',
    formatDescription: 'Participan las 3 franquicias canadienses de la MLS (Toronto FC, Vancouver Whitecaps, CF Montréal), los 8 clubes de la Canadian Premier League (CPL) y los campeones semiprofesionales de League1 Ontario, League1 BC y Ligue1 Québec.',
    currentPhase: 'Semifinales',
    defendingChampion: 'Vancouver Whitecaps Azules (Canadá)',
    internationalSpotPrize: 'Boleto exclusivo a la Primera Ronda de la Concacaf Champions Cup + Voyageurs Cup.',
    cashPrizeFormatted: '$150,000 CAD al Campeón de Canadá Soccer',
    regulations: {
      matchDuration: '90 minutos.',
      extraTimeRule: 'Sin tiempo extra en rondas previas de eliminación directa; penales directos si hay empate global.',
      penaltiesRule: 'Tanda de penales directa.',
      substitutionRule: '5 cambios en 3 interrupciones.',
      varRule: 'No implementado en rondas iniciales; disponible en la Final.',
      foreignLimitRule: 'Mínimo 3 jugadores de nacionalidad canadiense como titulares obligatorios en cancha.',
      youthRule: 'Incentivo a minutos para jugadores Sub-21 canadienses.',
      awayGoalsRule: 'Gol de visitante como primer criterio de desempate en series de ida y vuelta.'
    },
    sampleBracket: [
      {
        name: 'Semifinales (Ida y Vuelta)',
        matches: [
          { id: 'can_sf1', homeTeamName: 'Forge Martillos (CPL)', awayTeamName: 'Toronto Rojos (MLS)', homeTeamFlag: '🇨🇦', awayTeamFlag: '🇨🇦', homeScore: 2, awayScore: 1, aggregateScore: '2-2*', status: 'FINISHED', winnerTeamName: 'Toronto Rojos (MLS)', legInfo: 'Serie Ida y Vuelta' },
          { id: 'can_sf2', homeTeamName: 'Pacific Isleños (CPL)', awayTeamName: 'Vancouver Whitecaps (MLS)', homeTeamFlag: '🇨🇦', awayTeamFlag: '🇨🇦', homeScore: 0, awayScore: 1, aggregateScore: '0-2', status: 'FINISHED', winnerTeamName: 'Vancouver Whitecaps (MLS)', legInfo: 'Serie Ida y Vuelta' }
        ]
      },
      {
        name: 'Gran Final Canadiense (BC Place, Vancouver)',
        matches: [
          { id: 'can_f', homeTeamName: 'Vancouver Whitecaps', awayTeamName: 'Toronto FC', homeTeamFlag: '🇨🇦', awayTeamFlag: '🇨🇦', status: 'SCHEDULED', legInfo: 'Gran Final Única' }
        ]
      }
    ]
  },

  // 6. GUATEMALA (CONCACAF) - TORNEO DE COPA CENTENARIO
  {
    id: 'copa_guatemala',
    leagueId: 'guatemala',
    country: 'Guatemala',
    countryFlag: '🇬🇹',
    confederationId: 'concacaf',
    name: 'Torneo de Copa de Guatemala (Copa Centenario)',
    shortName: 'Copa Centenario',
    alias: 'Copa Interligas FEDEFUT de Guatemala',
    trophyIcon: '🏆',
    organizer: 'Federación Nacional de Fútbol de Guatemala (FEDEFUT)',
    foundedYear: 1904,
    teamsCount: 32,
    format: 'Fases de Dieciseisavos, Octavos, Cuartos, Semifinales a visita recíproca (ida y vuelta) y Gran Final única en el Estadio Nacional Doroteo Guamuch Flores.',
    formatDescription: 'Reúne a los 12 clubes de la Liga Nacional de Guatemala (Liga Mayor) y a los 20 mejores equipos de la Primera División No Aficionada.',
    currentPhase: 'Octavos de Final',
    defendingChampion: 'C.D. Cremas Capital (Guatemala)',
    internationalSpotPrize: 'Boleto prioritario de clasificación al repechaje para Copa Centroamericana de Concacaf + Trofeo Centenario FEDEFUT.',
    cashPrizeFormatted: 'Q250,000 Quetzales al Campeón (~$32,000 USD) + Medallas conmemorativas',
    regulations: {
      matchDuration: '90 minutos en cada encuentro.',
      extraTimeRule: 'Prórroga de 30 minutos si hay empate global tras la vuelta.',
      penaltiesRule: 'Lanzamientos desde el punto penal en caso de persistir la igualdad.',
      substitutionRule: '5 sustituciones reglamentarias en 3 ventanas.',
      varRule: 'Sin VAR (sistema de terna arbitral y cuarto oficial certificado).',
      foreignLimitRule: 'Máximo 4 jugadores extranjeros inscritos y presentes en cancha.',
      youthRule: 'Obligatoriedad de incluir al menos 2 jugadores Sub-20 guatemaltecos durante el 100% de los minutos de cada eliminatoria.',
      awayGoalsRule: 'Gol de visitante válido como desempate en tiempo reglamentario de la serie de vuelta.'
    },
    sampleBracket: [
      {
        name: 'Cuartos de Final (Ida y Vuelta)',
        matches: [
          { id: 'gua_qf1', homeTeamName: 'Cremas Capital', awayTeamName: 'Cobán Príncipes', homeTeamFlag: '🇬🇹', awayTeamFlag: '🇬🇹', homeScore: 2, awayScore: 1, aggregateScore: '3-2', status: 'FINISHED', winnerTeamName: 'Cremas Capital', legInfo: 'Ida y Vuelta' },
          { id: 'gua_qf2', homeTeamName: 'Rojos del Centro', awayTeamName: 'Guastatoya Pecho Amarillo', homeTeamFlag: '🇬🇹', awayTeamFlag: '🇬🇹', homeScore: 1, awayScore: 0, aggregateScore: '2-1', status: 'FINISHED', winnerTeamName: 'Rojos del Centro', legInfo: 'Ida y Vuelta' },
          { id: 'gua_qf3', homeTeamName: 'Xelajú Chivos', awayTeamName: 'Antigua Coloniales', homeTeamFlag: '🇬🇹', awayTeamFlag: '🇬🇹', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'gua_qf4', homeTeamName: 'Malacateco Toros', awayTeamName: 'Zacapa Gallos', homeTeamFlag: '🇬🇹', awayTeamFlag: '🇬🇹', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' }
        ]
      },
      {
        name: 'Gran Final (Estadio Doroteo Guamuch Flores, Ciudad de Guatemala)',
        matches: [
          { id: 'gua_f', homeTeamName: 'Por Definir', awayTeamName: 'Por Definir', homeTeamFlag: '🇬🇹', awayTeamFlag: '🇬🇹', status: 'SCHEDULED', legInfo: 'Final Única' }
        ]
      }
    ]
  },

  // 7. COSTA RICA (CONCACAF) - TORNEO DE COPA DE COSTA RICA
  {
    id: 'copa_costarica',
    leagueId: 'costarica',
    country: 'Costa Rica',
    countryFlag: '🇨🇷',
    confederationId: 'concacaf',
    name: 'Torneo de Copa de Costa Rica',
    shortName: 'Copa Costa Rica',
    alias: 'Copa DoradoBet • FCRF / UNAFUT',
    trophyIcon: '🏆',
    organizer: 'UNAFUT & Federación Costarricense de Fútbol (FCRF)',
    foundedYear: 1924,
    teamsCount: 20,
    format: 'Eliminación directa a partido único o ida y vuelta entre los 12 clubes de la Liga Promérica y 8 de la Liga de Ascenso (LIASCE), con Gran Final en el Estadio Nacional de Costa Rica.',
    formatDescription: 'Torneo integrador de clubes costarricenses con sede de juego en provincias y estadios emblemáticos del país.',
    currentPhase: 'Semifinales',
    defendingChampion: 'LD Alajuela Manudos (Costa Rica)',
    internationalSpotPrize: 'Disputa de la Supercopa de Costa Rica y Recopa FCRF + Prioridad en cupo continental.',
    cashPrizeFormatted: '₡25,000,000 Colones al Campeón (~$48,500 USD)',
    regulations: {
      matchDuration: '90 minutos.',
      extraTimeRule: 'Tiempos extras de 15 minutos en la Gran Final.',
      penaltiesRule: 'Penales directos en fases previas si hay empate al minuto 90.',
      substitutionRule: '5 cambios permitidos.',
      varRule: 'Implementación gradual de VAR en fases definitorias.',
      foreignLimitRule: 'Máximo 5 futbolistas extranjeros por plantel (4 en campo).',
      youthRule: 'Norma Sub-21: Mínimo 180 minutos acumulados por jóvenes ticos por partido.',
      awayGoalsRule: 'No rige el gol de visitante como valor doble.'
    },
    sampleBracket: [
      {
        name: 'Semifinales (Ida y Vuelta)',
        matches: [
          { id: 'crc_sf1', homeTeamName: 'Saprissa Morados', awayTeamName: 'Heredia Florenses', homeTeamFlag: '🇨🇷', awayTeamFlag: '🇨🇷', homeScore: 1, awayScore: 0, status: 'FINISHED', winnerTeamName: 'Saprissa Morados', legInfo: 'Ida y Vuelta' },
          { id: 'crc_sf2', homeTeamName: 'Alajuela Manudos', awayTeamName: 'Santos Guápiles', homeTeamFlag: '🇨🇷', awayTeamFlag: '🇨🇷', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' }
        ]
      },
      {
        name: 'Gran Final (Estadio Nacional de Costa Rica, La Sabana)',
        matches: [
          { id: 'crc_f', homeTeamName: 'Saprissa Morados', awayTeamName: 'Por Definir', homeTeamFlag: '🇨🇷', awayTeamFlag: '🇨🇷', status: 'SCHEDULED', legInfo: 'Final Única' }
        ]
      }
    ]
  },

  // 8. HONDURAS (CONCACAF) - COPA PRESIDENTE DE HONDURAS
  {
    id: 'copa_honduras',
    leagueId: 'honduras',
    country: 'Honduras',
    countryFlag: '🇭🇳',
    confederationId: 'concacaf',
    name: 'Copa Presidente de Honduras',
    shortName: 'Copa Presidente',
    alias: 'Torneo de Copa Nacional FENAFUTH',
    trophyIcon: '🏆',
    organizer: 'Federación Nacional Autónoma de Fútbol de Honduras (FENAFUTH)',
    foundedYear: 1968,
    teamsCount: 32,
    format: 'Eliminación directa a partido único en campo de equipos de menor categoría (Dieciseisavos a Cuartos) y Semifinales/Final en estadios principales.',
    formatDescription: 'Confronta a los 10 clubes de la Liga Betcris Nacional de Honduras con los 22 equipos más representativos de la Liga de Ascenso de Honduras.',
    currentPhase: 'Cuartos de Final',
    defendingChampion: 'Olimpia Leones (Honduras)',
    internationalSpotPrize: 'Disputa de la Supercopa de Honduras + Bono financiero de FENAFUTH.',
    cashPrizeFormatted: 'L800,000 Lempiras al Campeón (~$32,500 USD)',
    regulations: {
      matchDuration: '90 minutos.',
      extraTimeRule: 'Solo en la Gran Final.',
      penaltiesRule: 'Penales directos si termina empatado a los 90 minutos en fases previas.',
      substitutionRule: '5 sustituciones en 3 intervalos reglamentarios.',
      varRule: 'No disponible.',
      foreignLimitRule: 'Máximo 4 extranjeros por equipo en planilla.',
      youthRule: 'Obligatoriedad de alinear al menos a un jugador Sub-20 hondureño de titular.',
      awayGoalsRule: 'No aplica en partidos de eliminación directa en sede única.'
    },
    sampleBracket: [
      {
        name: 'Cuartos de Final',
        matches: [
          { id: 'hon_qf1', homeTeamName: 'Olimpia Leones', awayTeamName: 'Victoria Jaibos', homeTeamFlag: '🇭🇳', awayTeamFlag: '🇭🇳', homeScore: 3, awayScore: 1, status: 'FINISHED', winnerTeamName: 'Olimpia Leones', legInfo: 'Partido Único' },
          { id: 'hon_qf2', homeTeamName: 'Motagua Águilas', awayTeamName: 'Marathón Verdolagas', homeTeamFlag: '🇭🇳', awayTeamFlag: '🇭🇳', status: 'SCHEDULED', legInfo: 'Partido Único' },
          { id: 'hon_qf3', homeTeamName: 'Real España Aurinegros', awayTeamName: 'Génesis Comayagua', homeTeamFlag: '🇭🇳', awayTeamFlag: '🇭🇳', status: 'SCHEDULED', legInfo: 'Partido Único' },
          { id: 'hon_qf4', homeTeamName: 'Olancho Potros', awayTeamName: 'Vida Cocoteros', homeTeamFlag: '🇭🇳', awayTeamFlag: '🇭🇳', status: 'SCHEDULED', legInfo: 'Partido Único' }
        ]
      },
      {
        name: 'Gran Final (Estadio Nacional Chelato Uclés, Tegucigalpa)',
        matches: [
          { id: 'hon_f', homeTeamName: 'Por Definir', awayTeamName: 'Por Definir', homeTeamFlag: '🇭🇳', awayTeamFlag: '🇭🇳', status: 'SCHEDULED', legInfo: 'Final Única' }
        ]
      }
    ]
  },

  // 9. PANAMÁ (CONCACAF) - COPA PANAMÁ
  {
    id: 'copa_panama',
    leagueId: 'panama',
    country: 'Panamá',
    countryFlag: '🇵🇦',
    confederationId: 'concacaf',
    name: 'Copa Panamá (Copa Satelital LPF)',
    shortName: 'Copa Panamá',
    alias: 'Torneo Integración Nacional FEPAFUT',
    trophyIcon: '🏆',
    organizer: 'Federación Panameña de Fútbol (FEPAFUT)',
    foundedYear: 2015,
    teamsCount: 24,
    format: 'Fase de grupos de Conferencia Este y Oeste + Eliminación directa hasta la Gran Final en el Estadio Rommel Fernández Gutiérrez.',
    formatDescription: 'Une a los 12 clubes de la Liga Panameña de Fútbol (LPF) de Primera División y a los 12 mejores cuadros de la Liga Prom (Segunda División).',
    currentPhase: 'Octavos de Final',
    defendingChampion: 'Tauro Toros (Panamá)',
    internationalSpotPrize: 'Premio monetario oficial FEPAFUT + Disputa de la Supercopa de Campeones.',
    cashPrizeFormatted: '$30,000 USD al Campeón',
    regulations: {
      matchDuration: '90 minutos.',
      extraTimeRule: '30 minutos de prórroga en semifinales y final.',
      penaltiesRule: 'Tanda de penaltis directa en fases preliminares.',
      substitutionRule: '5 cambios.',
      varRule: 'No implementado.',
      foreignLimitRule: 'Máximo 3 jugadores extranjeros en cancha.',
      youthRule: 'Obligatorio sumar minutos con jugadores nacidos a partir de 2004.',
      awayGoalsRule: 'No aplica criterio de gol de visitante.'
    },
    sampleBracket: [
      {
        name: 'Cuartos de Final',
        matches: [
          { id: 'pan_qf1', homeTeamName: 'Tauro Toros', awayTeamName: 'Plaza Amador Leones', homeTeamFlag: '🇵🇦', awayTeamFlag: '🇵🇦', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'pan_qf2', homeTeamName: 'Independiente CAI', awayTeamName: 'San Francisco Monjes', homeTeamFlag: '🇵🇦', awayTeamFlag: '🇵🇦', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' }
        ]
      },
      {
        name: 'Gran Final (Estadio Rommel Fernández, Ciudad de Panamá)',
        matches: [
          { id: 'pan_f', homeTeamName: 'Por Definir', awayTeamName: 'Por Definir', homeTeamFlag: '🇵🇦', awayTeamFlag: '🇵🇦', status: 'SCHEDULED', legInfo: 'Final Única' }
        ]
      }
    ]
  },

  // 10. EL SALVADOR (CONCACAF) - COPA EL SALVADOR
  {
    id: 'copa_elsalvador',
    leagueId: 'elsalvador',
    country: 'El Salvador',
    countryFlag: '🇸🇻',
    confederationId: 'concacaf',
    name: 'Copa El Salvador (Copa Presidente FESFUT)',
    shortName: 'Copa El Salvador',
    alias: 'Torneo Interligas de El Salvador',
    trophyIcon: '🏆',
    organizer: 'Federación Salvadoreña de Fútbol (FESFUT)',
    foundedYear: 2000,
    teamsCount: 24,
    format: 'Fase de Grupos zonales (Occidente, Centro y Oriente) + Cuartos de final a ida y vuelta y Gran Final única en el Estadio Cuscatlán.',
    formatDescription: 'Compiten los 12 equipos de la Primera División Profesional salvadoreña junto a los 12 cuadros punteros de Segunda y Tercera División.',
    currentPhase: 'Fase de Grupos',
    defendingChampion: 'Alianza Capitalinos (El Salvador)',
    internationalSpotPrize: 'Disputa del trofeo Campeón de Campeones de El Salvador.',
    cashPrizeFormatted: '$25,000 USD al Campeón de FESFUT',
    regulations: {
      matchDuration: '90 minutos.',
      extraTimeRule: 'Tiempo extra solo en la final.',
      penaltiesRule: 'Penales directos en empate de fases eliminatorias.',
      substitutionRule: '5 sustituciones reglamentarias.',
      varRule: 'No disponible.',
      foreignLimitRule: 'Máximo 4 futbolistas extranjeros en nómina.',
      youthRule: 'Inclusión de juveniles salvadoreños Sub-20 en planilla titular.',
      awayGoalsRule: 'No aplica gol de visitante.'
    },
    sampleBracket: [
      {
        name: 'Cuartos de Final (Ida y Vuelta)',
        matches: [
          { id: 'slv_qf1', homeTeamName: 'Alianza Capitalinos', awayTeamName: 'Águila Emplumados', homeTeamFlag: '🇸🇻', awayTeamFlag: '🇸🇻', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'slv_qf2', homeTeamName: 'FAS Tigrillos', awayTeamName: 'Firpo Toros', homeTeamFlag: '🇸🇻', awayTeamFlag: '🇸🇻', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' }
        ]
      },
      {
        name: 'Gran Final (Estadio Cuscatlán, San Salvador)',
        matches: [
          { id: 'slv_f', homeTeamName: 'Por Definir', awayTeamName: 'Por Definir', homeTeamFlag: '🇸🇻', awayTeamFlag: '🇸🇻', status: 'SCHEDULED', legInfo: 'Final Única' }
        ]
      }
    ]
  },

  // 11. NICARAGUA (CONCACAF) - COPA PRIMERA DE NICARAGUA
  {
    id: 'copa_nicaragua',
    leagueId: 'nicaragua',
    country: 'Nicaragua',
    countryFlag: '🇳🇮',
    confederationId: 'concacaf',
    name: 'Copa Primera de Nicaragua (Copa Nicaragua FENIFUT)',
    shortName: 'Copa Nicaragua',
    alias: 'Torneo de Copa Nacional FENIFUT',
    trophyIcon: '🏆',
    organizer: 'Federación Nicaragüense de Fútbol (FENIFUT)',
    foundedYear: 2019,
    teamsCount: 32,
    format: 'Eliminación directa a doble partido desde 16avos de final hasta la Gran Final única en el Estadio Nacional de Fútbol de Managua.',
    formatDescription: 'Engloba a los 10 clubes de Liga Primera y a 22 equipos de la Segunda División de Nicaragua.',
    currentPhase: 'Octavos de Final',
    defendingChampion: 'Real Estelí Tren del Norte (Nicaragua)',
    internationalSpotPrize: 'Disputa de la Supercopa de Nicaragua + Derecho prioritario de cupo continental.',
    cashPrizeFormatted: 'C$500,000 Córdobas al Campeón (~$13,500 USD)',
    regulations: {
      matchDuration: '90 minutos.',
      extraTimeRule: 'Prórroga de 30 minutos en caso de empate global en la vuelta.',
      penaltiesRule: 'Penales si continúa la paridad tras la prórroga.',
      substitutionRule: '5 cambios.',
      varRule: 'No disponible.',
      foreignLimitRule: 'Máximo 4 extranjeros en nómina de juego.',
      youthRule: 'Obligación de sumar minutos con jugadores categoría Sub-20 nicaragüenses.',
      awayGoalsRule: 'Gol de visitante aplica en tiempo regular de la serie.'
    },
    sampleBracket: [
      {
        name: 'Cuartos de Final (Ida y Vuelta)',
        matches: [
          { id: 'nca_qf1', homeTeamName: 'Real Estelí Tren', awayTeamName: 'Diriangén Caciques', homeTeamFlag: '🇳🇮', awayTeamFlag: '🇳🇮', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'nca_qf2', homeTeamName: 'Managua Leones Azules', awayTeamName: 'Ferretti Rojinegros', homeTeamFlag: '🇳🇮', awayTeamFlag: '🇳🇮', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' }
        ]
      },
      {
        name: 'Gran Final (Estadio Nacional de Managua)',
        matches: [
          { id: 'nca_f', homeTeamName: 'Por Definir', awayTeamName: 'Por Definir', homeTeamFlag: '🇳🇮', awayTeamFlag: '🇳🇮', status: 'SCHEDULED', legInfo: 'Final Única' }
        ]
      }
    ]
  },

  // 12. BELICE (CONCACAF) - FFB TOP TOURNAMENT CUP
  {
    id: 'copa_belize',
    leagueId: 'belize',
    country: 'Belice',
    countryFlag: '🇧🇿',
    confederationId: 'concacaf',
    name: 'FFB National Cup (Belize PLB Cup)',
    shortName: 'FFB Cup Belice',
    alias: 'Belize National Federation Cup',
    trophyIcon: '🏆',
    organizer: 'Football Federation of Belize (FFB)',
    foundedYear: 2021,
    teamsCount: 16,
    format: 'Fase de Grupos (4 grupos de 4) + Cuartos de Final, Semifinales y Gran Final en el FFB Stadium de Belmopán.',
    formatDescription: 'Reúne a los 8 clubes de la Premier League of Belize (PLB) y a los 8 campeones distritales de las ligas regionales de Belice.',
    currentPhase: 'Fase de Grupos',
    defendingChampion: 'Port Layola Piratas (Belice)',
    internationalSpotPrize: 'Clasificación a la Concacaf Caribbean Shield / Torneo de Campeones del Caribe.',
    cashPrizeFormatted: 'BZ$15,000 Dólares Beliceños al Campeón (~$7,500 USD)',
    regulations: {
      matchDuration: '90 minutos.',
      extraTimeRule: 'Tiempos extras de 15 minutos en semifinales y final.',
      penaltiesRule: 'Penales directos si no hay ganador.',
      substitutionRule: '5 cambios.',
      varRule: 'No disponible.',
      foreignLimitRule: 'Máximo 3 jugadores extranjeros por escuadra.',
      youthRule: 'Mínimo 2 jugadores Sub-21 beliceños en la alineación titular.',
      awayGoalsRule: 'No rige gol de visitante.'
    },
    sampleBracket: [
      {
        name: 'Semifinales (Ida y Vuelta)',
        matches: [
          { id: 'blz_sf1', homeTeamName: 'Port Layola Piratas', awayTeamName: 'Verdes Verdes', homeTeamFlag: '🇧🇿', awayTeamFlag: '🇧🇿', status: 'SCHEDULED', legInfo: 'FFB Stadium' },
          { id: 'blz_sf2', homeTeamName: 'San Pedro Piratas', awayTeamName: 'Altitude Montañeses', homeTeamFlag: '🇧🇿', awayTeamFlag: '🇧🇿', status: 'SCHEDULED', legInfo: 'Ambergris Stadium' }
        ]
      },
      {
        name: 'Gran Final (FFB Stadium, Belmopán)',
        matches: [
          { id: 'blz_f', homeTeamName: 'Por Definir', awayTeamName: 'Por Definir', homeTeamFlag: '🇧🇿', awayTeamFlag: '🇧🇿', status: 'SCHEDULED', legInfo: 'Final Única' }
        ]
      }
    ]
  }
];
