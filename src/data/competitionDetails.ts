import {
  CompetitionGroup,
  CompetitionTopScorer,
  CompetitionFixtureMatch,
  CompetitionHistoricalChampion,
  CupBracketRound
} from '../types';

export interface CompetitionExtendedData {
  groups?: CompetitionGroup[];
  topScorers: CompetitionTopScorer[];
  fixtureMatches: CompetitionFixtureMatch[];
  historicalChampions: CompetitionHistoricalChampion[];
  bracket?: CupBracketRound[];
}

// -----------------------------------------------------------------------------------------
// REPOSITORY OF TOURNAMENT DETAILS (GROUPS, SCORERS, FIXTURES, PALMARES, BRACKETS)
// -----------------------------------------------------------------------------------------

export const COMPETITION_DETAILS_REGISTRY: Record<string, CompetitionExtendedData> = {
  // =========================================================================
  // 1. COPA CENTROAMERICANA CONCACAF
  // =========================================================================
  copa_centroamericana: {
    groups: [
      {
        name: 'Grupo A',
        teams: [
          { pos: 1, teamName: 'Liga Deportiva Manudos', teamFlag: '🇨🇷', played: 4, won: 4, drawn: 0, lost: 0, gf: 11, ga: 2, gd: 9, points: 12, status: 'QUALIFIED', form: ['W', 'W', 'W', 'W'] },
          { pos: 2, teamName: 'C.D. Cremas Capital', teamFlag: '🇬🇹', played: 4, won: 2, drawn: 1, lost: 1, gf: 7, ga: 4, gd: 3, points: 7, status: 'QUALIFIED', form: ['W', 'D', 'W', 'L'] },
          { pos: 3, teamName: 'C.D. Verdolagas del Norte', teamFlag: '🇭🇳', played: 4, won: 2, drawn: 0, lost: 2, gf: 5, ga: 5, gd: 0, points: 6, status: 'ELIMINATED', form: ['L', 'W', 'W', 'L'] },
          { pos: 4, teamName: 'Alianza Albos Cuscatlecos', teamFlag: '🇸🇻', played: 4, won: 1, drawn: 1, lost: 2, gf: 6, ga: 8, gd: -2, points: 4, status: 'ELIMINATED', form: ['L', 'D', 'L', 'W'] },
          { pos: 5, teamName: 'C.D. Pamperos Toros de Usulután', teamFlag: '🇸🇻', played: 4, won: 0, drawn: 0, lost: 4, gf: 2, ga: 12, gd: -10, points: 0, status: 'ELIMINATED', form: ['L', 'L', 'L', 'L'] }
        ]
      },
      {
        name: 'Grupo B',
        teams: [
          { pos: 1, teamName: 'S.D. Morados del Valle', teamFlag: '🇨🇷', played: 4, won: 3, drawn: 1, lost: 0, gf: 9, ga: 2, gd: 7, points: 10, status: 'QUALIFIED', form: ['W', 'W', 'D', 'W'] },
          { pos: 2, teamName: 'Antigua Coloniales F.C.', teamFlag: '🇬🇹', played: 4, won: 2, drawn: 2, lost: 0, gf: 6, ga: 3, gd: 3, points: 8, status: 'QUALIFIED', form: ['W', 'D', 'W', 'D'] },
          { pos: 3, teamName: 'C.D. Albos del Olimpo', teamFlag: '🇭🇳', played: 4, won: 2, drawn: 1, lost: 1, gf: 8, ga: 4, gd: 4, points: 7, status: 'ELIMINATED', form: ['W', 'D', 'L', 'W'] },
          { pos: 4, teamName: 'C.D. Águilas de San Miguel', teamFlag: '🇸🇻', played: 4, won: 1, drawn: 0, lost: 3, gf: 4, ga: 9, gd: -5, points: 3, status: 'ELIMINATED', form: ['L', 'L', 'W', 'L'] },
          { pos: 5, teamName: 'C.A.I. Vikingos del Oeste', teamFlag: '🇵🇦', played: 4, won: 0, drawn: 0, lost: 4, gf: 1, ga: 10, gd: -9, points: 0, status: 'ELIMINATED', form: ['L', 'L', 'L', 'L'] }
        ]
      },
      {
        name: 'Grupo C',
        teams: [
          { pos: 1, teamName: 'C.S. Huracán Herediano', teamFlag: '🇨🇷', played: 4, won: 3, drawn: 1, lost: 0, gf: 8, ga: 3, gd: 5, points: 10, status: 'QUALIFIED', form: ['W', 'W', 'D', 'W'] },
          { pos: 2, teamName: 'C.D. Águilas Azules', teamFlag: '🇭🇳', played: 4, won: 2, drawn: 1, lost: 1, gf: 7, ga: 5, gd: 2, points: 7, status: 'QUALIFIED', form: ['W', 'L', 'W', 'D'] },
          { pos: 3, teamName: 'C.D. Toros de Pedregal', teamFlag: '🇵🇦', played: 4, won: 2, drawn: 0, lost: 2, gf: 5, ga: 4, gd: 1, points: 6, status: 'ELIMINATED', form: ['L', 'W', 'L', 'W'] },
          { pos: 4, teamName: 'Caciques de Diriamba F.C.', teamFlag: '🇳🇮', played: 4, won: 1, drawn: 1, lost: 2, gf: 4, ga: 6, gd: -2, points: 4, status: 'ELIMINATED', form: ['D', 'L', 'W', 'L'] },
          { pos: 5, teamName: 'Monjes de La Chorrera', teamFlag: '🇵🇦', played: 4, won: 0, drawn: 1, lost: 3, gf: 2, ga: 8, gd: -6, points: 1, status: 'ELIMINATED', form: ['D', 'L', 'L', 'L'] }
        ]
      },
      {
        name: 'Grupo D',
        teams: [
          { pos: 1, teamName: 'Real Tren del Norte de Estelí', teamFlag: '🇳🇮', played: 4, won: 2, drawn: 2, lost: 0, gf: 6, ga: 2, gd: 4, points: 8, status: 'QUALIFIED', form: ['W', 'D', 'W', 'D'] },
          { pos: 2, teamName: 'A.D. Marineros Guanacastecos', teamFlag: '🇨🇷', played: 4, won: 2, drawn: 1, lost: 1, gf: 5, ga: 4, gd: 1, points: 7, status: 'QUALIFIED', form: ['W', 'L', 'W', 'D'] },
          { pos: 3, teamName: 'C.S. Rojos de la Ciudad', teamFlag: '🇬🇹', played: 4, won: 1, drawn: 1, lost: 2, gf: 4, ga: 5, gd: -1, points: 4, status: 'ELIMINATED', form: ['L', 'D', 'W', 'L'] },
          { pos: 4, teamName: 'Leones Azules de la Capital', teamFlag: '🇳🇮', played: 4, won: 1, drawn: 1, lost: 2, gf: 4, ga: 6, gd: -2, points: 4, status: 'ELIMINATED', form: ['D', 'W', 'L', 'L'] },
          { pos: 5, teamName: 'Real España Aurinegro', teamFlag: '🇭🇳', played: 4, won: 1, drawn: 1, lost: 2, gf: 3, ga: 5, gd: -2, points: 4, status: 'ELIMINATED', form: ['W', 'L', 'L', 'D'] }
        ]
      }
    ],
    topScorers: [
      { pos: 1, name: 'Diego Campos', teamName: 'Alajuela Manudos', teamFlag: '🇨🇷', position: 'DEL', goals: 6, matches: 6, assists: 2, penalties: 1 },
      { pos: 2, name: 'Santiago Gómez', teamName: 'Antigua Coloniales', teamFlag: '🇬🇹', position: 'DEL', goals: 5, matches: 6, assists: 1, penalties: 0 },
      { pos: 3, name: 'Rubilio Castillo', teamName: 'Motagua Águilas', teamFlag: '🇭🇳', position: 'DEL', goals: 4, matches: 5, assists: 0, penalties: 1 },
      { pos: 4, name: 'Javon East', teamName: 'Saprissa Morados', teamFlag: '🇨🇷', position: 'DEL', goals: 4, matches: 6, assists: 2, penalties: 0 },
      { pos: 5, name: 'Byron Bonilla', teamName: 'Real Estelí Tren', teamFlag: '🇳🇮', position: 'MED', goals: 3, matches: 5, assists: 3, penalties: 1 },
      { pos: 6, name: 'José Contreras', teamName: 'Comunicaciones Cremas', teamFlag: '🇬🇹', position: 'MED', goals: 3, matches: 5, assists: 4, penalties: 0 },
      { pos: 7, name: 'Jerry Bengtson', teamName: 'Olimpia Leones', teamFlag: '🇭🇳', position: 'DEL', goals: 3, matches: 4, assists: 0, penalties: 2 }
    ],
    fixtureMatches: [
      { id: 'cca_fx1', phase: 'Cuartos de Final (Ida)', date: '24 Sep 2026', homeTeamName: 'Comunicaciones Cremas', homeTeamFlag: '🇬🇹', awayTeamName: 'Alajuela Manudos', awayTeamFlag: '🇨🇷', homeScore: 1, awayScore: 2, stadium: 'Estadio Cementos Progreso, Guatemala', status: 'FINISHED', legInfo: 'Ida' },
      { id: 'cca_fx2', phase: 'Cuartos de Final (Vuelta)', date: '01 Oct 2026', homeTeamName: 'Alajuela Manudos', homeTeamFlag: '🇨🇷', awayTeamName: 'Comunicaciones Cremas', awayTeamFlag: '🇬🇹', homeScore: 1, awayScore: 1, stadium: 'Estadio Alejandro Morera Soto, Alajuela', status: 'FINISHED', legInfo: 'Vuelta (Global: 3-2)' },
      { id: 'cca_fx3', phase: 'Cuartos de Final (Ida)', date: '25 Sep 2026', homeTeamName: 'Antigua Coloniales', homeTeamFlag: '🇬🇹', awayTeamName: 'Saprissa Morados', awayTeamFlag: '🇨🇷', homeScore: 0, awayScore: 0, stadium: 'Estadio Pensativo, Antigua Guatemala', status: 'FINISHED', legInfo: 'Ida' },
      { id: 'cca_fx4', phase: 'Cuartos de Final (Vuelta)', date: '02 Oct 2026', homeTeamName: 'Saprissa Morados', homeTeamFlag: '🇨🇷', awayTeamName: 'Antigua Coloniales', awayTeamFlag: '🇬🇹', homeScore: 0, awayScore: 3, stadium: 'Estadio Ricardo Saprissa, San José', status: 'FINISHED', legInfo: 'Vuelta (Global: 0-3)' },
      { id: 'cca_fx5', phase: 'Semifinales (Ida)', date: '22 Oct 2026', homeTeamName: 'Antigua Coloniales', homeTeamFlag: '🇬🇹', awayTeamName: 'Alajuela Manudos', awayTeamFlag: '🇨🇷', stadium: 'Estadio Pensativo, Antigua Guatemala', status: 'SCHEDULED', legInfo: 'Ida' },
      { id: 'cca_fx6', phase: 'Semifinales (Vuelta)', date: '29 Oct 2026', homeTeamName: 'Alajuela Manudos', homeTeamFlag: '🇨🇷', awayTeamName: 'Antigua Coloniales', awayTeamFlag: '🇬🇹', stadium: 'Estadio Alejandro Morera Soto, Alajuela', status: 'SCHEDULED', legInfo: 'Vuelta' },
      { id: 'cca_fx7', phase: 'Gran Final (Ida)', date: '26 Nov 2026', homeTeamName: 'Por Definir', homeTeamFlag: '🌎', awayTeamName: 'Por Definir', awayTeamFlag: '🌎', stadium: 'Sede Finalista 1', status: 'SCHEDULED', legInfo: 'Ida' },
      { id: 'cca_fx8', phase: 'Gran Final (Vuelta)', date: '03 Dic 2026', homeTeamName: 'Por Definir', homeTeamFlag: '🌎', awayTeamName: 'Por Definir', awayTeamFlag: '🌎', stadium: 'Sede Finalista 2', status: 'SCHEDULED', legInfo: 'Vuelta' }
    ],
    historicalChampions: [
      { year: 2024, champion: 'Alajuela Manudos', championFlag: '🇨🇷', runnerUp: 'Real Estelí Tren', runnerUpFlag: '🇳🇮', score: '2-1 global', notes: 'Bicampeón invicto de la Copa Centroamericana' },
      { year: 2023, champion: 'Alajuela Manudos', championFlag: '🇨🇷', runnerUp: 'Real Estelí Tren', runnerUpFlag: '🇳🇮', score: '4-1 global', notes: 'Primera edición de la renovada Copa Centroamericana' },
      { year: 2022, champion: 'Olimpia Leones', championFlag: '🇭🇳', runnerUp: 'Alajuela Manudos', runnerUpFlag: '🇨🇷', score: '5-4 global', notes: 'Última edición formato Liga Concacaf' },
      { year: 2021, champion: 'Comunicaciones Cremas', championFlag: '🇬🇹', runnerUp: 'Motagua Águilas', runnerUpFlag: '🇭🇳', score: '6-3 global', notes: 'Título histórico para el fútbol guatemalteco' }
    ]
  },

  // =========================================================================
  // 2. CONCACAF CHAMPIONS CUP (CONCACHAMPIONS)
  // =========================================================================
  concacaf_champions_cup: {
    groups: [
      {
        name: 'Zona Clasificatoria Liga MX',
        teams: [
          { pos: 1, teamName: 'América Águilas', teamFlag: '🇲🇽', played: 3, won: 3, drawn: 0, lost: 0, gf: 9, ga: 2, gd: 7, points: 9, status: 'QUALIFIED' },
          { pos: 2, teamName: 'Pachuca Tuzos', teamFlag: '🇲🇽', played: 3, won: 2, drawn: 0, lost: 1, gf: 8, ga: 3, gd: 5, points: 6, status: 'QUALIFIED' },
          { pos: 3, teamName: 'Monterrey Rayados', teamFlag: '🇲🇽', played: 3, won: 2, drawn: 0, lost: 1, gf: 6, ga: 4, gd: 2, points: 6, status: 'QUALIFIED' },
          { pos: 4, teamName: 'Tigres Universitarios', teamFlag: '🇲🇽', played: 3, won: 1, drawn: 0, lost: 2, gf: 4, ga: 6, gd: -2, points: 3, status: 'ELIMINATED' }
        ]
      },
      {
        name: 'Zona Clasificatoria MLS & CPL',
        teams: [
          { pos: 1, teamName: 'Columbus Crew Amarillos', teamFlag: '🇺🇸', played: 3, won: 2, drawn: 1, lost: 0, gf: 6, ga: 2, gd: 4, points: 7, status: 'QUALIFIED' },
          { pos: 2, teamName: 'Inter Miami Garzas', teamFlag: '🇺🇸', played: 3, won: 2, drawn: 0, lost: 1, gf: 7, ga: 5, gd: 2, points: 6, status: 'QUALIFIED' },
          { pos: 3, teamName: 'Vancouver Whitecaps', teamFlag: '🇨🇦', played: 3, won: 1, drawn: 1, lost: 1, gf: 4, ga: 4, gd: 0, points: 4, status: 'ELIMINATED' },
          { pos: 4, teamName: 'Forge FC Hamilton', teamFlag: '🇨🇦', played: 3, won: 0, drawn: 0, lost: 3, gf: 1, ga: 7, gd: -6, points: 0, status: 'ELIMINATED' }
        ]
      }
    ],
    topScorers: [
      { pos: 1, name: 'Salomón Rondón', teamName: 'Pachuca Tuzos', teamFlag: '🇲🇽', position: 'DEL', goals: 9, matches: 7, assists: 1, penalties: 2 },
      { pos: 2, name: 'Alejandro Zendejas', teamName: 'América Águilas', teamFlag: '🇲🇽', position: 'DEL', goals: 5, matches: 6, assists: 3, penalties: 0 },
      { pos: 3, name: 'Cucho Hernández', teamName: 'Columbus Crew', teamFlag: '🇺🇸', position: 'DEL', goals: 5, matches: 6, assists: 2, penalties: 1 },
      { pos: 4, name: 'Lionel Garzas', teamName: 'Inter Miami', teamFlag: '🇺🇸', position: 'DEL', goals: 4, matches: 4, assists: 4, penalties: 0 },
      { pos: 5, name: 'Henry Martín', teamName: 'América Águilas', teamFlag: '🇲🇽', position: 'DEL', goals: 4, matches: 6, assists: 2, penalties: 1 }
    ],
    fixtureMatches: [
      { id: 'ccc_fx1', phase: 'Cuartos de Final (Ida)', date: '08 Abr 2026', homeTeamName: 'América Águilas', homeTeamFlag: '🇲🇽', awayTeamName: 'Pachuca Tuzos', awayTeamFlag: '🇲🇽', homeScore: 1, awayScore: 1, stadium: 'Estadio Ciudad de los Deportes, CDMX', status: 'FINISHED', legInfo: 'Ida' },
      { id: 'ccc_fx2', phase: 'Cuartos de Final (Vuelta)', date: '15 Abr 2026', homeTeamName: 'Pachuca Tuzos', homeTeamFlag: '🇲🇽', awayTeamName: 'América Águilas', awayTeamFlag: '🇲🇽', homeScore: 2, awayScore: 1, stadium: 'Estadio Hidalgo, Pachuca', status: 'FINISHED', legInfo: 'Vuelta (Global: 3-2)' },
      { id: 'ccc_fx3', phase: 'Cuartos de Final (Ida)', date: '09 Abr 2026', homeTeamName: 'Columbus Crew', homeTeamFlag: '🇺🇸', awayTeamName: 'Monterrey Rayados', awayTeamFlag: '🇲🇽', homeScore: 2, awayScore: 1, stadium: 'Lower.com Field, Columbus', status: 'FINISHED', legInfo: 'Ida' },
      { id: 'ccc_fx4', phase: 'Gran Final Única Concacaf', date: '01 Jun 2026', homeTeamName: 'Pachuca Tuzos', homeTeamFlag: '🇲🇽', awayTeamName: 'Columbus Crew', awayTeamFlag: '🇺🇸', homeScore: 3, awayScore: 0, stadium: 'Estadio Hidalgo (Final Neutral Concacaf)', status: 'FINISHED', legInfo: 'Final Única' }
    ],
    historicalChampions: [
      { year: 2024, champion: 'Pachuca Tuzos', championFlag: '🇲🇽', runnerUp: 'Columbus Crew', runnerUpFlag: '🇺🇸', score: '3-0', notes: '6º título continental para Pachuca y pase al Mundial de Clubes FIFA' },
      { year: 2023, champion: 'León Fieras', championFlag: '🇲🇽', runnerUp: 'LAFC Oro y Negro', runnerUpFlag: '🇺🇸', score: '3-1 global', notes: 'Primer título internacional de Club León' },
      { year: 2022, champion: 'Seattle Sounders', championFlag: '🇺🇸', runnerUp: 'Pumas Universitarios', runnerUpFlag: '🇲🇽', score: '5-2 global', notes: 'Primer club de MLS en ganar Concachampions en era moderna' },
      { year: 2021, champion: 'Monterrey Rayados', championFlag: '🇲🇽', runnerUp: 'América Águilas', runnerUpFlag: '🇲🇽', score: '1-0', notes: '5º campeonato continental para Rayados' }
    ]
  },

  // =========================================================================
  // 3. LEAGUES CUP (LIGA MX VS MLS)
  // =========================================================================
  leagues_cup: {
    groups: [
      {
        name: 'Grupo Este 1',
        teams: [
          { pos: 1, teamName: 'Inter Miami Garzas', teamFlag: '🇺🇸', played: 2, won: 2, drawn: 0, lost: 0, gf: 5, ga: 1, gd: 4, points: 6, status: 'QUALIFIED' },
          { pos: 2, teamName: 'Tigres Universitarios', teamFlag: '🇲🇽', played: 2, won: 1, drawn: 0, lost: 1, gf: 3, ga: 3, gd: 0, points: 3, status: 'QUALIFIED' },
          { pos: 3, teamName: 'Puebla Franja', teamFlag: '🇲🇽', played: 2, won: 0, drawn: 0, lost: 2, gf: 1, ga: 5, gd: -4, points: 0, status: 'ELIMINATED' }
        ]
      },
      {
        name: 'Grupo Oeste 1',
        teams: [
          { pos: 1, teamName: 'LAFC Oro y Negro', teamFlag: '🇺🇸', played: 2, won: 2, drawn: 0, lost: 0, gf: 6, ga: 2, gd: 4, points: 6, status: 'QUALIFIED' },
          { pos: 2, teamName: 'América Águilas', teamFlag: '🇲🇽', played: 2, won: 1, drawn: 0, lost: 1, gf: 4, ga: 3, gd: 1, points: 3, status: 'QUALIFIED' },
          { pos: 3, teamName: 'San Jose Earthquakes', teamFlag: '🇺🇸', played: 2, won: 0, drawn: 0, lost: 2, gf: 1, ga: 6, gd: -5, points: 0, status: 'ELIMINATED' }
        ]
      }
    ],
    topScorers: [
      { pos: 1, name: 'Denis Bouanga', teamName: 'LAFC Oro y Negro', teamFlag: '🇺🇸', position: 'DEL', goals: 6, matches: 6, assists: 3, penalties: 1 },
      { pos: 2, name: 'Cucho Hernández', teamName: 'Columbus Crew', teamFlag: '🇺🇸', position: 'DEL', goals: 5, matches: 5, assists: 2, penalties: 0 },
      { pos: 3, name: 'Matias Rojas', teamName: 'Inter Miami', teamFlag: '🇺🇸', position: 'MED', goals: 4, matches: 5, assists: 1, penalties: 0 },
      { pos: 4, name: 'Brian Rodríguez', teamName: 'América Águilas', teamFlag: '🇲🇽', position: 'DEL', goals: 4, matches: 5, assists: 2, penalties: 1 }
    ],
    fixtureMatches: [
      { id: 'lc_fx1', phase: 'Cuartos de Final', date: '17 Ago 2026', homeTeamName: 'Columbus Crew', homeTeamFlag: '🇺🇸', awayTeamName: 'New York City FC', awayTeamFlag: '🇺🇸', homeScore: 1, awayScore: 1, penaltyScore: '4-3 pen.', stadium: 'Lower.com Field', status: 'FINISHED' },
      { id: 'lc_fx2', phase: 'Cuartos de Final', date: '17 Ago 2026', homeTeamName: 'LAFC Oro y Negro', homeTeamFlag: '🇺🇸', awayTeamName: 'Seattle Sounders', awayTeamFlag: '🇺🇸', homeScore: 3, awayScore: 0, stadium: 'BMO Stadium, Los Ángeles', status: 'FINISHED' },
      { id: 'lc_fx3', phase: 'Gran Final Leagues Cup', date: '25 Ago 2026', homeTeamName: 'Columbus Crew', homeTeamFlag: '🇺🇸', awayTeamName: 'LAFC Oro y Negro', awayTeamFlag: '🇺🇸', homeScore: 3, awayScore: 1, stadium: 'Lower.com Field, Columbus', status: 'FINISHED' }
    ],
    historicalChampions: [
      { year: 2024, champion: 'Columbus Crew', championFlag: '🇺🇸', runnerUp: 'LAFC Oro y Negro', runnerUpFlag: '🇺🇸', score: '3-1', notes: 'Campeón con gol agónico de Cucho Hernández en el 90+2' },
      { year: 2023, champion: 'Inter Miami Garzas', championFlag: '🇺🇸', runnerUp: 'Nashville SC', runnerUpFlag: '🇺🇸', score: '1-1 (10-9 pen.)', notes: 'Histórico primer título de Inter Miami con Messi de MVP' }
    ]
  },

  // =========================================================================
  // 4. COPA CONMEBOL LIBERTADORES
  // =========================================================================
  copa_libertadores: {
    groups: [
      {
        name: 'Grupo A',
        teams: [
          { pos: 1, teamName: 'Fluminense Tricolor', teamFlag: '🇧🇷', played: 6, won: 4, drawn: 2, lost: 0, gf: 12, ga: 4, gd: 8, points: 14, status: 'QUALIFIED' },
          { pos: 2, teamName: 'Colo-Colo Cacique', teamFlag: '🇨🇱', played: 6, won: 2, drawn: 2, lost: 2, gf: 6, ga: 6, gd: 0, points: 8, status: 'QUALIFIED' },
          { pos: 3, teamName: 'Cerro Porteño Ciclón', teamFlag: '🇵🇾', played: 6, won: 1, drawn: 3, lost: 2, gf: 5, ga: 7, gd: -2, points: 6, status: 'PLAYIN' },
          { pos: 4, teamName: 'Alianza Lima Íntimos', teamFlag: '🇵🇪', played: 6, won: 0, drawn: 3, lost: 3, gf: 3, ga: 9, gd: -6, points: 3, status: 'ELIMINATED' }
        ]
      },
      {
        name: 'Grupo B',
        teams: [
          { pos: 1, teamName: 'River Millonario', teamFlag: '🇦🇷', played: 6, won: 5, drawn: 1, lost: 0, gf: 14, ga: 3, gd: 11, points: 16, status: 'QUALIFIED' },
          { pos: 2, teamName: 'Nacional Bolso', teamFlag: '🇺🇾', played: 6, won: 3, drawn: 1, lost: 2, gf: 8, ga: 7, gd: 1, points: 10, status: 'QUALIFIED' },
          { pos: 3, teamName: 'Libertad Repolleros', teamFlag: '🇵🇾', played: 6, won: 2, drawn: 1, lost: 3, gf: 7, ga: 8, gd: -1, points: 7, status: 'PLAYIN' },
          { pos: 4, teamName: 'Deportivo Táchira Aurinegro', teamFlag: '🇻🇪', played: 6, won: 0, drawn: 1, lost: 5, gf: 2, ga: 13, gd: -11, points: 1, status: 'ELIMINATED' }
        ]
      },
      {
        name: 'Grupo C',
        teams: [
          { pos: 1, teamName: 'Atlético Mineiro Galo', teamFlag: '🇧🇷', played: 6, won: 5, drawn: 0, lost: 1, gf: 14, ga: 6, gd: 8, points: 15, status: 'QUALIFIED' },
          { pos: 2, teamName: 'Peñarol Carboneros', teamFlag: '🇺🇾', played: 6, won: 4, drawn: 0, lost: 2, gf: 12, ga: 5, gd: 7, points: 12, status: 'QUALIFIED' },
          { pos: 3, teamName: 'Rosario Central Canallas', teamFlag: '🇦🇷', played: 6, won: 2, drawn: 1, lost: 3, gf: 8, ga: 7, gd: 1, points: 7, status: 'PLAYIN' },
          { pos: 4, teamName: 'Caracas Rojos del Ávila', teamFlag: '🇻🇪', played: 6, won: 0, drawn: 1, lost: 5, gf: 3, ga: 19, gd: -16, points: 1, status: 'ELIMINATED' }
        ]
      },
      {
        name: 'Grupo D',
        teams: [
          { pos: 1, teamName: 'Botafogo Estrella', teamFlag: '🇧🇷', played: 6, won: 3, drawn: 1, lost: 2, gf: 7, ga: 6, gd: 1, points: 10, status: 'QUALIFIED' },
          { pos: 2, teamName: 'Junior Tiburones', teamFlag: '🇨🇴', played: 6, won: 2, drawn: 4, lost: 0, gf: 7, ga: 4, gd: 3, points: 10, status: 'QUALIFIED' },
          { pos: 3, teamName: 'LDU Universitarios', teamFlag: '🇪🇨', played: 6, won: 2, drawn: 1, lost: 3, gf: 6, ga: 6, gd: 0, points: 7, status: 'PLAYIN' },
          { pos: 4, teamName: 'Universitario Cremas', teamFlag: '🇵🇪', played: 6, won: 1, drawn: 2, lost: 3, gf: 5, ga: 9, gd: -4, points: 5, status: 'ELIMINATED' }
        ]
      }
    ],
    topScorers: [
      { pos: 1, name: 'Junior Santos', teamName: 'Botafogo Estrella', teamFlag: '🇧🇷', position: 'DEL', goals: 9, matches: 10, assists: 2, penalties: 1 },
      { pos: 2, name: 'Miguel Borja', teamName: 'River Millonario', teamFlag: '🇦🇷', position: 'DEL', goals: 6, matches: 9, assists: 1, penalties: 2 },
      { pos: 3, name: 'Paulinho Galo', teamName: 'Atlético Mineiro', teamFlag: '🇧🇷', position: 'DEL', goals: 6, matches: 9, assists: 3, penalties: 0 },
      { pos: 4, name: 'Maximiliano Silvera', teamName: 'Peñarol Carboneros', teamFlag: '🇺🇾', position: 'DEL', goals: 6, matches: 8, assists: 0, penalties: 1 },
      { pos: 5, name: 'Pedro Mengão', teamName: 'Flamengo', teamFlag: '🇧🇷', position: 'DEL', goals: 5, matches: 6, assists: 1, penalties: 1 }
    ],
    fixtureMatches: [
      { id: 'lib_fx1', phase: 'Cuartos de Final (Ida)', date: '17 Sep 2026', homeTeamName: 'Colo-Colo Cacique', homeTeamFlag: '🇨🇱', awayTeamName: 'River Millonario', awayTeamFlag: '🇦🇷', homeScore: 1, awayScore: 1, stadium: 'Estadio Monumental David Arellano, Santiago', status: 'FINISHED', legInfo: 'Ida' },
      { id: 'lib_fx2', phase: 'Cuartos de Final (Vuelta)', date: '24 Sep 2026', homeTeamName: 'River Millonario', homeTeamFlag: '🇦🇷', awayTeamName: 'Colo-Colo Cacique', awayTeamFlag: '🇨🇱', homeScore: 1, awayScore: 0, stadium: 'Estadio Monumental, Buenos Aires', status: 'FINISHED', legInfo: 'Vuelta (Global: 2-1)' },
      { id: 'lib_fx3', phase: 'Gran Final Eterna Única', date: '30 Nov 2026', homeTeamName: 'Atlético Mineiro', homeTeamFlag: '🇧🇷', awayTeamName: 'Botafogo Estrella', awayTeamFlag: '🇧🇷', stadium: 'Estadio Monumental, Buenos Aires', status: 'SCHEDULED', legInfo: 'Gran Final' }
    ],
    historicalChampions: [
      { year: 2024, champion: 'Botafogo Estrella', championFlag: '🇧🇷', runnerUp: 'Atlético Mineiro', runnerUpFlag: '🇧🇷', score: '3-1', notes: 'Primer título de Libertadores para el Fogão' },
      { year: 2023, champion: 'Fluminense Tricolor', championFlag: '🇧🇷', runnerUp: 'Boca Xeneize', runnerUpFlag: '🇦🇷', score: '2-1 (t.e.)', notes: 'Gol consagratorio de John Kennedy en tiempo extra' },
      { year: 2022, champion: 'Flamengo Mengão', championFlag: '🇧🇷', runnerUp: 'Athletico Paranaense', runnerUpFlag: '🇧🇷', score: '1-0', notes: 'Gol de Gabigol en Guayaquil' },
      { year: 2021, champion: 'Palmeiras Verdão', championFlag: '🇧🇷', runnerUp: 'Flamengo Mengão', runnerUpFlag: '🇧🇷', score: '2-1 (t.e.)', notes: 'Bicampeonato de América para el Palmeiras de Abel Ferreira' }
    ]
  },

  // =========================================================================
  // 5. UEFA CHAMPIONS LEAGUE
  // =========================================================================
  uefa_champions_league: {
    groups: [
      {
        name: 'Fase de Liga Suiza (Top 8 Clasifican Directo a Octavos)',
        teams: [
          { pos: 1, teamName: 'Real Galácticos', teamFlag: '🇪🇸', played: 6, won: 5, drawn: 1, lost: 0, gf: 17, ga: 6, gd: 11, points: 16, status: 'QUALIFIED' },
          { pos: 2, teamName: 'Manchester Sky Blues', teamFlag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', played: 6, won: 5, drawn: 0, lost: 1, gf: 16, ga: 5, gd: 11, points: 15, status: 'QUALIFIED' },
          { pos: 3, teamName: 'Liverpool Reds', teamFlag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', played: 6, won: 5, drawn: 0, lost: 1, gf: 13, ga: 4, gd: 9, points: 15, status: 'QUALIFIED' },
          { pos: 4, teamName: 'Barça Blaugrana', teamFlag: '🇪🇸', played: 6, won: 4, drawn: 1, lost: 1, gf: 18, ga: 7, gd: 11, points: 13, status: 'QUALIFIED' },
          { pos: 5, teamName: 'Inter Milán Nerazzurri', teamFlag: '🇮🇹', played: 6, won: 4, drawn: 1, lost: 1, gf: 11, ga: 3, gd: 8, points: 13, status: 'QUALIFIED' },
          { pos: 6, teamName: 'Arsenal Gunners', teamFlag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', played: 6, won: 4, drawn: 1, lost: 1, gf: 12, ga: 5, gd: 7, points: 13, status: 'QUALIFIED' },
          { pos: 7, teamName: 'Bayern Bávaros', teamFlag: '🇩🇪', played: 6, won: 4, drawn: 0, lost: 2, gf: 19, ga: 9, gd: 10, points: 12, status: 'QUALIFIED' },
          { pos: 8, teamName: 'Bayer Neverkusen', teamFlag: '🇩🇪', played: 6, won: 3, drawn: 2, lost: 1, gf: 12, ga: 6, gd: 6, points: 11, status: 'QUALIFIED' },
          { pos: 9, teamName: 'Atlético Colchoneros', teamFlag: '🇪🇸', played: 6, won: 3, drawn: 1, lost: 2, gf: 11, ga: 9, gd: 2, points: 10, status: 'PLAYIN' },
          { pos: 10, teamName: 'Juventus Cebras', teamFlag: '🇮🇹', played: 6, won: 3, drawn: 1, lost: 2, gf: 9, ga: 7, gd: 2, points: 10, status: 'PLAYIN' },
          { pos: 11, teamName: 'PSG Parisinos', teamFlag: '🇫🇷', played: 6, won: 2, drawn: 2, lost: 2, gf: 8, ga: 8, gd: 0, points: 8, status: 'PLAYIN' }
        ]
      }
    ],
    topScorers: [
      { pos: 1, name: 'Robert Lewan', teamName: 'Barça Blaugrana', teamFlag: '🇪🇸', position: 'DEL', goals: 7, matches: 6, assists: 1, penalties: 1 },
      { pos: 2, name: 'Erling Vikingo', teamName: 'Manchester Sky Blues', teamFlag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', position: 'DEL', goals: 7, matches: 6, assists: 0, penalties: 2 },
      { pos: 3, name: 'Harry Huracán', teamName: 'Bayern Bávaros', teamFlag: '🇩🇪', position: 'DEL', goals: 6, matches: 6, assists: 3, penalties: 3 },
      { pos: 4, name: 'Vinicius Mágico', teamName: 'Real Galácticos', teamFlag: '🇪🇸', position: 'DEL', goals: 5, matches: 6, assists: 4, penalties: 0 },
      { pos: 5, name: 'Raphinha Zurdo', teamName: 'Barça Blaugrana', teamFlag: '🇪🇸', position: 'DEL', goals: 5, matches: 6, assists: 3, penalties: 0 }
    ],
    fixtureMatches: [
      { id: 'ucl_fx1', phase: 'Octavos de Final (Ida)', date: '04 Mar 2026', homeTeamName: 'Bayern Bávaros', homeTeamFlag: '🇩🇪', awayTeamName: 'Real Galácticos', awayTeamFlag: '🇪🇸', stadium: 'Allianz Arena, Múnich', status: 'SCHEDULED', legInfo: 'Ida' },
      { id: 'ucl_fx2', phase: 'Octavos de Final (Vuelta)', date: '11 Mar 2026', homeTeamName: 'Real Galácticos', homeTeamFlag: '🇪🇸', awayTeamName: 'Bayern Bávaros', awayTeamFlag: '🇩🇪', stadium: 'Estadio Santiago Bernabéu, Madrid', status: 'SCHEDULED', legInfo: 'Vuelta' },
      { id: 'ucl_fx3', phase: 'Gran Final de la UEFA Champions League', date: '30 May 2026', homeTeamName: 'Por Definir', homeTeamFlag: '⭐', awayTeamName: 'Por Definir', awayTeamFlag: '⭐', stadium: 'Allianz Arena, Múnich', status: 'SCHEDULED', legInfo: 'Gran Final' }
    ],
    historicalChampions: [
      { year: 2024, champion: 'Real Galácticos', championFlag: '🇪🇸', runnerUp: 'Borussia Amarillos', runnerUpFlag: '🇩🇪', score: '2-0', notes: '15ª Orejona para el Real Madrid en Wembley con goles de Carvajal y Vinicius' },
      { year: 2023, champion: 'Manchester Sky Blues', championFlag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', runnerUp: 'Inter Milán', runnerUpFlag: '🇮🇹', score: '1-0', notes: 'Histórico triplete europeo con gol de Rodri en Estambul' },
      { year: 2022, champion: 'Real Galácticos', championFlag: '🇪🇸', runnerUp: 'Liverpool Reds', runnerUpFlag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', score: '1-0', notes: '14ª Copa con actuación legendaria de Courtois en París' }
    ]
  },

  // =========================================================================
  // 6. FIFA CLUB WORLD CUP (MUNDIAL DE CLUBES FIFA)
  // =========================================================================
  fifa_club_world_cup: {
    groups: [
      {
        name: 'Grupo A (Sede: Miami & Orlando)',
        teams: [
          { pos: 1, teamName: 'Real Galácticos', teamFlag: '🇪🇸', played: 3, won: 3, drawn: 0, lost: 0, gf: 8, ga: 1, gd: 7, points: 9, status: 'QUALIFIED' },
          { pos: 2, teamName: 'Al-Hilal Azules', teamFlag: '🇸🇦', played: 3, won: 2, drawn: 0, lost: 1, gf: 5, ga: 4, gd: 1, points: 6, status: 'QUALIFIED' },
          { pos: 3, teamName: 'Pachuca Tuzos', teamFlag: '🇲🇽', played: 3, won: 1, drawn: 0, lost: 2, gf: 4, ga: 5, gd: -1, points: 3, status: 'ELIMINATED' },
          { pos: 4, teamName: 'Auckland City', teamFlag: '🇳🇿', played: 3, won: 0, drawn: 0, lost: 3, gf: 1, ga: 8, gd: -7, points: 0, status: 'ELIMINATED' }
        ]
      },
      {
        name: 'Grupo B (Sede: Los Ángeles & Seattle)',
        teams: [
          { pos: 1, teamName: 'Manchester Sky Blues', teamFlag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', played: 3, won: 3, drawn: 0, lost: 0, gf: 9, ga: 2, gd: 7, points: 9, status: 'QUALIFIED' },
          { pos: 2, teamName: 'River Millonario', teamFlag: '🇦🇷', played: 3, won: 2, drawn: 0, lost: 1, gf: 6, ga: 4, gd: 2, points: 6, status: 'QUALIFIED' },
          { pos: 3, teamName: 'Urawa Red Diamonds', teamFlag: '🇯🇵', played: 3, won: 1, drawn: 0, lost: 2, gf: 3, ga: 6, gd: -3, points: 3, status: 'ELIMINATED' },
          { pos: 4, teamName: 'Wydad Casablanca', teamFlag: '🇲🇦', played: 3, won: 0, drawn: 0, lost: 3, gf: 2, ga: 8, gd: -6, points: 0, status: 'ELIMINATED' }
        ]
      }
    ],
    topScorers: [
      { pos: 1, name: 'Kylian Galáctico', teamName: 'Real Galácticos', teamFlag: '🇪🇸', position: 'DEL', goals: 5, matches: 4, assists: 2, penalties: 1 },
      { pos: 2, name: 'Erling Vikingo', teamName: 'Manchester Sky Blues', teamFlag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', position: 'DEL', goals: 4, matches: 4, assists: 1, penalties: 1 },
      { pos: 3, name: 'Aleksandar Mitrovic', teamName: 'Al-Hilal Azules', teamFlag: '🇸🇦', position: 'DEL', goals: 3, matches: 3, assists: 0, penalties: 1 },
      { pos: 4, name: 'Salomón Rondón', teamName: 'Pachuca Tuzos', teamFlag: '🇲🇽', position: 'DEL', goals: 3, matches: 3, assists: 1, penalties: 0 }
    ],
    fixtureMatches: [
      { id: 'cwc_fx1', phase: 'Cuartos de Final', date: '04 Jul 2026', homeTeamName: 'Real Galácticos', homeTeamFlag: '🇪🇸', awayTeamName: 'River Millonario', awayTeamFlag: '🇦🇷', stadium: 'MetLife Stadium, East Rutherford', status: 'SCHEDULED' },
      { id: 'cwc_fx2', phase: 'Cuartos de Final', date: '05 Jul 2026', homeTeamName: 'Manchester Sky Blues', homeTeamFlag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', awayTeamName: 'Al-Hilal Azules', awayTeamFlag: '🇸🇦', stadium: 'Hard Rock Stadium, Miami', status: 'SCHEDULED' },
      { id: 'cwc_fx3', phase: 'Gran Final de la Copa Mundial de Clubes FIFA', date: '13 Jul 2026', homeTeamName: 'Por Definir', homeTeamFlag: '🌐', awayTeamName: 'Por Definir', awayTeamFlag: '🌐', stadium: 'MetLife Stadium, New York / New Jersey', status: 'SCHEDULED' }
    ],
    historicalChampions: [
      { year: 2023, champion: 'Manchester Sky Blues', championFlag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', runnerUp: 'Fluminense Tricolor', runnerUpFlag: '🇧🇷', score: '4-0', notes: 'Último torneo en formato tradicional anual de 7 equipos' },
      { year: 2022, champion: 'Real Galácticos', championFlag: '🇪🇸', runnerUp: 'Al-Hilal Azules', runnerUpFlag: '🇸🇦', score: '5-3', notes: 'Final con récord de goles en Rabat, Marruecos' }
    ]
  },

  // =========================================================================
  // 7. GUATEMALA - TORNEO DE COPA (COPA CENTENARIO)
  // =========================================================================
  copa_centenario_guatemala: {
    groups: [
      {
        name: 'Zona Metropolitana & Central',
        teams: [
          { pos: 1, teamName: 'C.F. Cremas Capitalinos', teamFlag: '🇬🇹', played: 3, won: 3, drawn: 0, lost: 0, gf: 8, ga: 1, gd: 7, points: 9, status: 'QUALIFIED' },
          { pos: 2, teamName: 'Atlético Rojos del Centro', teamFlag: '🇬🇹', played: 3, won: 2, drawn: 0, lost: 1, gf: 6, ga: 3, gd: 3, points: 6, status: 'QUALIFIED' },
          { pos: 3, teamName: 'Aurora Militares', teamFlag: '🇬🇹', played: 3, won: 1, drawn: 0, lost: 2, gf: 3, ga: 6, gd: -3, points: 3, status: 'ELIMINATED' },
          { pos: 4, teamName: 'Mixco Chicharroneros', teamFlag: '🇬🇹', played: 3, won: 0, drawn: 0, lost: 3, gf: 1, ga: 8, gd: -7, points: 0, status: 'ELIMINATED' }
        ]
      },
      {
        name: 'Zona Occidente & Departamental',
        teams: [
          { pos: 1, teamName: 'C.S. Xelajú Chivos', teamFlag: '🇬🇹', played: 3, won: 2, drawn: 1, lost: 0, gf: 5, ga: 2, gd: 3, points: 7, status: 'QUALIFIED' },
          { pos: 2, teamName: 'Antigua Coloniales', teamFlag: '🇬🇹', played: 3, won: 2, drawn: 0, lost: 1, gf: 5, ga: 3, gd: 2, points: 6, status: 'QUALIFIED' },
          { pos: 3, teamName: 'Cobán Príncipes Azules', teamFlag: '🇬🇹', played: 3, won: 1, drawn: 1, lost: 1, gf: 4, ga: 4, gd: 0, points: 4, status: 'ELIMINATED' },
          { pos: 4, teamName: 'Marquense Leones', teamFlag: '🇬🇹', played: 3, won: 0, drawn: 0, lost: 3, gf: 1, ga: 6, gd: -5, points: 0, status: 'ELIMINATED' }
        ]
      }
    ],
    topScorers: [
      { pos: 1, name: 'Carlos "El Tanque" Morales', teamName: 'C.F. Cremas Capitalinos', teamFlag: '🇬🇹', position: 'DEL', goals: 5, matches: 4, assists: 1, penalties: 1 },
      { pos: 2, name: 'José "El Zurdo" Contreras', teamName: 'C.F. Cremas Capitalinos', teamFlag: '🇬🇹', position: 'MED', goals: 4, matches: 4, assists: 3, penalties: 0 },
      { pos: 3, name: 'Matías Rotondi', teamName: 'Atlético Rojos del Centro', teamFlag: '🇬🇹', position: 'DEL', goals: 4, matches: 4, assists: 1, penalties: 1 },
      { pos: 4, name: 'Romario Da Silva', teamName: 'Antigua Coloniales', teamFlag: '🇬🇹', position: 'DEL', goals: 3, matches: 3, assists: 2, penalties: 0 },
      { pos: 5, name: 'Gerson Tinoco', teamName: 'Cobán Príncipes Azules', teamFlag: '🇬🇹', position: 'DEL', goals: 3, matches: 3, assists: 0, penalties: 1 }
    ],
    fixtureMatches: [
      { id: 'gua_fx1', phase: 'Cuartos de Final (Ida)', date: '14 Oct 2026', homeTeamName: 'Antigua Coloniales', homeTeamFlag: '🇬🇹', awayTeamName: 'C.F. Cremas Capitalinos', awayTeamFlag: '🇬🇹', homeScore: 1, awayScore: 2, stadium: 'Estadio Pensativo, Antigua Guatemala', status: 'FINISHED', legInfo: 'Ida' },
      { id: 'gua_fx2', phase: 'Cuartos de Final (Vuelta)', date: '21 Oct 2026', homeTeamName: 'C.F. Cremas Capitalinos', homeTeamFlag: '🇬🇹', awayTeamName: 'Antigua Coloniales', awayTeamFlag: '🇬🇹', homeScore: 2, awayScore: 0, stadium: 'Estadio Cementos Progreso, Guatemala', status: 'FINISHED', legInfo: 'Vuelta (Global: 4-1)' },
      { id: 'gua_fx3', phase: 'Cuartos de Final (Ida)', date: '15 Oct 2026', homeTeamName: 'C.S. Xelajú Chivos', homeTeamFlag: '🇬🇹', awayTeamName: 'Atlético Rojos del Centro', awayTeamFlag: '🇬🇹', homeScore: 1, awayScore: 1, stadium: 'Estadio Mario Camposeco, Quetzaltenango', status: 'FINISHED', legInfo: 'Ida' },
      { id: 'gua_fx4', phase: 'Cuartos de Final (Vuelta)', date: '22 Oct 2026', homeTeamName: 'Atlético Rojos del Centro', homeTeamFlag: '🇬🇹', awayTeamName: 'C.S. Xelajú Chivos', awayTeamFlag: '🇬🇹', homeScore: 2, awayScore: 1, stadium: 'Estadio Manuel Felipe Carrera "El Trébol"', status: 'FINISHED', legInfo: 'Vuelta (Global: 3-2)' },
      { id: 'gua_fx5', phase: 'Gran Final de Copa (Clásico Nacional)', date: '18 Nov 2026', homeTeamName: 'C.F. Cremas Capitalinos', homeTeamFlag: '🇬🇹', awayTeamName: 'Atlético Rojos del Centro', awayTeamFlag: '🇬🇹', stadium: 'Estadio Nacional Doroteo Guamuch Flores', status: 'SCHEDULED', legInfo: 'Final Única' }
    ],
    historicalChampions: [
      { year: 2024, champion: 'C.F. Cremas Capitalinos', championFlag: '🇬🇹', runnerUp: 'Cobán Príncipes Azules', runnerUpFlag: '🇬🇹', score: '2-1', notes: 'Campeón en el Estadio Doroteo Guamuch Flores' },
      { year: 2023, champion: 'Atlético Rojos del Centro', championFlag: '🇬🇹', runnerUp: 'C.S. Xelajú Chivos', runnerUpFlag: '🇬🇹', score: '1-0', notes: 'Gol de tiro libre en el minuto 88' },
      { year: 2022, champion: 'Antigua Coloniales', championFlag: '🇬🇹', runnerUp: 'C.F. Cremas Capitalinos', runnerUpFlag: '🇬🇹', score: '3-2 (pen.)', notes: 'Definición agónica desde los once pasos' }
    ]
  },

  // =========================================================================
  // 8. COSTA RICA - TORNEO DE COPA PROMERICA
  // =========================================================================
  torneo_copa_costarica: {
    groups: [
      {
        name: 'Grupo A (Gran Área Metropolitana)',
        teams: [
          { pos: 1, teamName: 'LDA Manudos', teamFlag: '🇨🇷', played: 3, won: 3, drawn: 0, lost: 0, gf: 7, ga: 1, gd: 6, points: 9, status: 'QUALIFIED' },
          { pos: 2, teamName: 'Heredia Florenses', teamFlag: '🇨🇷', played: 3, won: 2, drawn: 0, lost: 1, gf: 5, ga: 3, gd: 2, points: 6, status: 'QUALIFIED' },
          { pos: 3, teamName: 'Cartaginés Brumosos', teamFlag: '🇨🇷', played: 3, won: 1, drawn: 0, lost: 2, gf: 3, ga: 5, gd: -2, points: 3, status: 'ELIMINATED' },
          { pos: 4, teamName: 'Sporting San José', teamFlag: '🇨🇷', played: 3, won: 0, drawn: 0, lost: 3, gf: 1, ga: 7, gd: -6, points: 0, status: 'ELIMINATED' }
        ]
      },
      {
        name: 'Grupo B (Pacífico & Caribe)',
        teams: [
          { pos: 1, teamName: 'Saprissa Morados', teamFlag: '🇨🇷', played: 3, won: 3, drawn: 0, lost: 0, gf: 8, ga: 2, gd: 6, points: 9, status: 'QUALIFIED' },
          { pos: 2, teamName: 'Puntarenas Tiburones', teamFlag: '🇨🇷', played: 3, won: 1, drawn: 1, lost: 1, gf: 4, ga: 4, gd: 0, points: 4, status: 'QUALIFIED' },
          { pos: 3, teamName: 'Santos Guápiles', teamFlag: '🇨🇷', played: 3, won: 1, drawn: 0, lost: 2, gf: 3, ga: 5, gd: -2, points: 3, status: 'ELIMINATED' },
          { pos: 4, teamName: 'San Carlos Toros', teamFlag: '🇨🇷', played: 3, won: 0, drawn: 1, lost: 2, gf: 2, ga: 6, gd: -4, points: 1, status: 'ELIMINATED' }
        ]
      }
    ],
    topScorers: [
      { pos: 1, name: 'Diego Campos', teamName: 'LDA Manudos', teamFlag: '🇨🇷', position: 'DEL', goals: 4, matches: 4, assists: 2, penalties: 0 },
      { pos: 2, name: 'Javon East', teamName: 'Saprissa Morados', teamFlag: '🇨🇷', position: 'DEL', goals: 4, matches: 4, assists: 1, penalties: 1 },
      { pos: 3, name: 'Marcel Hernández', teamName: 'Heredia Florenses', teamFlag: '🇨🇷', position: 'DEL', goals: 3, matches: 3, assists: 0, penalties: 1 },
      { pos: 4, name: 'Jonathan Moya', teamName: 'LDA Manudos', teamFlag: '🇨🇷', position: 'DEL', goals: 3, matches: 3, assists: 1, penalties: 0 }
    ],
    fixtureMatches: [
      { id: 'crc_fx1', phase: 'Semifinales (Ida)', date: '11 Oct 2026', homeTeamName: 'Heredia Florenses', homeTeamFlag: '🇨🇷', awayTeamName: 'Saprissa Morados', awayTeamFlag: '🇨🇷', homeScore: 1, awayScore: 0, stadium: 'Estadio Carlos Alvarado, Santa Bárbara', status: 'FINISHED' },
      { id: 'crc_fx2', phase: 'Semifinales (Vuelta)', date: '18 Oct 2026', homeTeamName: 'Saprissa Morados', homeTeamFlag: '🇨🇷', awayTeamName: 'Heredia Florenses', awayTeamFlag: '🇨🇷', homeScore: 2, awayScore: 1, penaltyScore: '4-5 pen.', stadium: 'Estadio Ricardo Saprissa, Tibás', status: 'FINISHED' },
      { id: 'crc_fx3', phase: 'Gran Final de Copa (Estadio Nacional)', date: '15 Nov 2026', homeTeamName: 'LDA Manudos', homeTeamFlag: '🇨🇷', awayTeamName: 'Heredia Florenses', awayTeamFlag: '🇨🇷', stadium: 'Estadio Nacional de Costa Rica, La Sabana', status: 'SCHEDULED' }
    ],
    historicalChampions: [
      { year: 2024, champion: 'LDA Manudos', championFlag: '🇨🇷', runnerUp: 'Saprissa Morados', runnerUpFlag: '🇨🇷', score: '2-0', notes: 'Clásico Nacional en el Estadio Nacional de La Sabana' },
      { year: 2023, champion: 'LDA Manudos', championFlag: '🇨🇷', runnerUp: 'Saprissa Morados', runnerUpFlag: '🇨🇷', score: '2-0', notes: 'Bicampeonato consecutivo de Copa' },
      { year: 2022, champion: 'Cartaginés Brumosos', championFlag: '🇨🇷', runnerUp: 'Heredia Florenses', runnerUpFlag: '🇨🇷', score: '3-2 global', notes: 'Regreso histórico al palmarés de Copa' }
    ]
  },

  // =========================================================================
  // 9. ESPAÑA - COPA DEL REY
  // =========================================================================
  copa_del_rey: {
    groups: [],
    topScorers: [
      { pos: 1, name: 'Asier Villalibre', teamName: 'Athletic Leones', teamFlag: '🇪🇸', position: 'DEL', goals: 6, matches: 6, assists: 1, penalties: 0 },
      { pos: 2, name: 'Vinicius Mágico', teamName: 'Real Galácticos', teamFlag: '🇪🇸', position: 'DEL', goals: 5, matches: 5, assists: 3, penalties: 1 },
      { pos: 3, name: 'Robert Lewan', teamName: 'Barça Blaugrana', teamFlag: '🇪🇸', position: 'DEL', goals: 4, matches: 4, assists: 0, penalties: 0 },
      { pos: 4, name: 'Álvaro Morata', teamName: 'Atlético Colchoneros', teamFlag: '🇪🇸', position: 'DEL', goals: 4, matches: 5, assists: 1, penalties: 0 }
    ],
    fixtureMatches: [
      { id: 'cdr_fx1', phase: 'Cuartos de Final', date: '28 Ene 2026', homeTeamName: 'Real Galácticos', homeTeamFlag: '🇪🇸', awayTeamName: 'Sevilla Nervión', awayTeamFlag: '🇪🇸', homeScore: 3, awayScore: 1, stadium: 'Estadio Santiago Bernabéu, Madrid', status: 'FINISHED' },
      { id: 'cdr_fx2', phase: 'Cuartos de Final', date: '29 Ene 2026', homeTeamName: 'Barça Blaugrana', homeTeamFlag: '🇪🇸', awayTeamName: 'Athletic Leones', awayTeamFlag: '🇪🇸', homeScore: 2, awayScore: 1, stadium: 'Estadio Olímpico Lluís Companys, Barcelona', status: 'FINISHED' },
      { id: 'cdr_fx3', phase: 'Semifinal (Ida)', date: '18 Feb 2026', homeTeamName: 'Real Galácticos', homeTeamFlag: '🇪🇸', awayTeamName: 'Atlético Colchoneros', awayTeamFlag: '🇪🇸', stadium: 'Estadio Santiago Bernabéu, Madrid', status: 'SCHEDULED' },
      { id: 'cdr_fx4', phase: 'Gran Final de la Copa del Rey (Sevilla)', date: '25 Abr 2026', homeTeamName: 'Por Definir', homeTeamFlag: '🇪🇸', awayTeamName: 'Por Definir', awayTeamFlag: '🇪🇸', stadium: 'Estadio La Cartuja, Sevilla', status: 'SCHEDULED' }
    ],
    historicalChampions: [
      { year: 2024, champion: 'Athletic Leones', championFlag: '🇪🇸', runnerUp: 'Mallorca Bermellones', runnerUpFlag: '🇪🇸', score: '1-1 (4-2 pen.)', notes: 'Regreso de la mítica Gabarra 40 años después en Bilbao' },
      { year: 2023, champion: 'Real Galácticos', championFlag: '🇪🇸', runnerUp: 'Osasuna Rojillos', runnerUpFlag: '🇪🇸', score: '2-1', notes: 'Doblete de Rodrygo Goes en La Cartuja' },
      { year: 2022, champion: 'Real Betis Verdiblancos', championFlag: '🇪🇸', runnerUp: 'Valencia Murciélagos', runnerUpFlag: '🇪🇸', score: '1-1 (5-4 pen.)', notes: 'Campeón en penales con Joaquín levantando el trofeo' }
    ]
  },

  // =========================================================================
  // 10. ARGENTINA - COPA ARGENTINA
  // =========================================================================
  copa_argentina: {
    groups: [],
    topScorers: [
      { pos: 1, name: 'Milton Giménez', teamName: 'Boca Xeneize', teamFlag: '🇦🇷', position: 'DEL', goals: 4, matches: 4, assists: 0, penalties: 1 },
      { pos: 2, name: 'Claudio Aquino', teamName: 'Vélez Fortín', teamFlag: '🇦🇷', position: 'MED', goals: 3, matches: 4, assists: 3, penalties: 0 },
      { pos: 3, name: 'Adrián Martínez', teamName: 'Racing Academia', teamFlag: '🇦🇷', position: 'DEL', goals: 3, matches: 3, assists: 1, penalties: 0 }
    ],
    fixtureMatches: [
      { id: 'ca_fx1', phase: 'Octavos de Final', date: '07 Sep 2026', homeTeamName: 'Boca Xeneize', homeTeamFlag: '🇦🇷', awayTeamName: 'Talleres Matadores', awayTeamFlag: '🇦🇷', homeScore: 1, awayScore: 1, penaltyScore: '8-7 pen.', stadium: 'Estadio Malvinas Argentinas, Mendoza', status: 'FINISHED' },
      { id: 'ca_fx2', phase: 'Cuartos de Final', date: '23 Oct 2026', homeTeamName: 'Boca Xeneize', homeTeamFlag: '🇦🇷', awayTeamName: 'Gimnasia Triperos', awayTeamFlag: '🇦🇷', stadium: 'Estadio Coloso Marcelo Bielsa, Rosario', status: 'SCHEDULED' },
      { id: 'ca_fx3', phase: 'Gran Final Copa Argentina', date: '04 Dic 2026', homeTeamName: 'Por Definir', homeTeamFlag: '🇦🇷', awayTeamName: 'Por Definir', awayTeamFlag: '🇦🇷', stadium: 'Estadio Madre de Ciudades, Santiago del Estero', status: 'SCHEDULED' }
    ],
    historicalChampions: [
      { year: 2024, champion: 'Central Córdoba Ferroviarios', championFlag: '🇦🇷', runnerUp: 'Vélez Fortín', runnerUpFlag: '🇦🇷', score: '1-0', notes: 'Histórico primer título nacional en Santiago del Estero' },
      { year: 2023, champion: 'Estudiantes Pincharratas', championFlag: '🇦🇷', runnerUp: 'Defensa y Justicia Halcones', runnerUpFlag: '🇦🇷', score: '1-0', notes: 'Gol de Guido Carrillo en Lanús' },
      { year: 2022, champion: 'Patronato Rojinegros', championFlag: '🇦🇷', runnerUp: 'Talleres Matadores', runnerUpFlag: '🇦🇷', score: '1-0', notes: 'Histórico campeonato de Patronato y clasificación a Libertadores' }
    ]
  }
};

export function getExtendedCompetitionData(id: string, fallbackCountryFlag: string = '🌐'): CompetitionExtendedData {
  if (COMPETITION_DETAILS_REGISTRY[id]) {
    return COMPETITION_DETAILS_REGISTRY[id];
  }

  // Generative fallback for other tournaments
  return {
    groups: [
      {
        name: 'Grupo A',
        teams: [
          { pos: 1, teamName: 'Líder de Grupo', teamFlag: fallbackCountryFlag, played: 3, won: 3, drawn: 0, lost: 0, gf: 6, ga: 1, gd: 5, points: 9, status: 'QUALIFIED' },
          { pos: 2, teamName: 'Segundo Clasificado', teamFlag: fallbackCountryFlag, played: 3, won: 2, drawn: 0, lost: 1, gf: 4, ga: 2, gd: 2, points: 6, status: 'QUALIFIED' },
          { pos: 3, teamName: 'Tercer Lugar', teamFlag: fallbackCountryFlag, played: 3, won: 1, drawn: 0, lost: 2, gf: 2, ga: 4, gd: -2, points: 3, status: 'ELIMINATED' },
          { pos: 4, teamName: 'Cuarto Lugar', teamFlag: fallbackCountryFlag, played: 3, won: 0, drawn: 0, lost: 3, gf: 1, ga: 6, gd: -5, points: 0, status: 'ELIMINATED' }
        ]
      }
    ],
    topScorers: [
      { pos: 1, name: 'Goleador Estrella', teamName: 'Club Principal', teamFlag: fallbackCountryFlag, position: 'DEL', goals: 4, matches: 3, assists: 1, penalties: 1 },
      { pos: 2, name: 'Delantero Revelación', teamName: 'Club Aspirante', teamFlag: fallbackCountryFlag, position: 'DEL', goals: 3, matches: 3, assists: 0, penalties: 0 },
      { pos: 3, name: 'Mediapunta Creativo', teamName: 'Club Tradición', teamFlag: fallbackCountryFlag, position: 'MED', goals: 2, matches: 3, assists: 3, penalties: 0 }
    ],
    fixtureMatches: [
      { id: `${id}_fx1`, phase: 'Cuartos de Final (Ida)', date: '10 Oct 2026', homeTeamName: 'Club Local', homeTeamFlag: fallbackCountryFlag, awayTeamName: 'Club Visitante', awayTeamFlag: fallbackCountryFlag, homeScore: 2, awayScore: 1, stadium: 'Estadio Nacional', status: 'FINISHED' },
      { id: `${id}_fx2`, phase: 'Gran Final', date: '20 Nov 2026', homeTeamName: 'Por Definir', homeTeamFlag: fallbackCountryFlag, awayTeamName: 'Por Definir', awayTeamFlag: fallbackCountryFlag, stadium: 'Sede Oficial', status: 'SCHEDULED' }
    ],
    historicalChampions: [
      { year: 2024, champion: 'Campeón Vigente', championFlag: fallbackCountryFlag, runnerUp: 'Subcampeón 2024', runnerUpFlag: fallbackCountryFlag, score: '2-1', notes: 'Título oficial registrado' },
      { year: 2023, champion: 'Campeón 2023', championFlag: fallbackCountryFlag, runnerUp: 'Finalista 2023', runnerUpFlag: fallbackCountryFlag, score: '1-0', notes: 'Edición anterior de copa' }
    ]
  };
}
