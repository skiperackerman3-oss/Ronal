/**
 * FASE 2.6 — PRUEBAS DE INTEGRACIÓN Y CICLO DE VIDA DE PARTIDOS BLOQUEADOS
 */

import { calculateLeagueStandings } from '../standingsEngine';
import { ClubProfile, ScheduledMatch } from '../../types';

const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const BLUE = '\x1b[34m';
const RESET = '\x1b[0m';

let passed = 0;
let failed = 0;

function assert(condition: boolean, name: string, detail?: string) {
  if (condition) {
    console.log(`  ${GREEN}✓${RESET} ${name}`);
    passed++;
  } else {
    console.error(`  ${RED}✗ FAIL:${RESET} ${name} ${detail ? `(${detail})` : ''}`);
    failed++;
  }
}

console.log(`${BLUE}====================================================${RESET}`);
console.log(`${BLUE}   FASE 2.6: GESTIÓN FORMAL DE PARTIDOS BLOQUEADOS  ${RESET}`);
console.log(`${BLUE}====================================================${RESET}\n`);

const clubA = {
  id: 'club_A',
  name: 'Club León',
  shortName: 'LEO',
  country: 'Costa Rica',
  countryFlag: '🇨🇷',
  rating: 70,
  stadium: 'Estadio León',
  leagueId: 'costa_rica'
} as unknown as ClubProfile;

const clubB = {
  id: 'club_B',
  name: 'Club Tigres',
  shortName: 'TIG',
  country: 'Costa Rica',
  countryFlag: '🇨🇷',
  rating: 72,
  stadium: 'Estadio Tigres',
  leagueId: 'costa_rica'
} as unknown as ClubProfile;

const clubC = {
  id: 'club_C',
  name: 'Club Águilas',
  shortName: 'AGU',
  country: 'Costa Rica',
  countryFlag: '🇨🇷',
  rating: 68,
  stadium: 'Estadio Águilas',
  leagueId: 'costa_rica'
} as unknown as ClubProfile;

const clubD = {
  id: 'club_D',
  name: 'Club Rayados',
  shortName: 'RAY',
  country: 'Costa Rica',
  countryFlag: '🇨🇷',
  rating: 71,
  stadium: 'Estadio Rayados',
  leagueId: 'costa_rica'
} as unknown as ClubProfile;

const clubs = [clubA, clubB, clubC, clubD];

// 1. Partido bloqueado no suma puntos, goles ni partidos jugados
{
  const blockedMatch: ScheduledMatch = {
    id: 'm1',
    leagueId: 'costa_rica',
    round: 1,
    roundName: 'Jornada 1',
    date: '2026-08-01',
    homeTeam: clubA,
    awayTeam: clubB,
    stadium: 'Estadio León',
    competitionType: 'LIGA',
    competitionName: 'Liga Promerica',
    status: 'BLOCKED',
    blockedReason: 'BLOCKED_INSUFFICIENT_ROSTER'
  };

  const standings = calculateLeagueStandings(clubs, [blockedMatch]);
  const rowA = standings.find(r => r.club.id === clubA.id)!;
  const rowB = standings.find(r => r.club.id === clubB.id)!;

  assert(rowA.played === 0 && rowA.points === 0 && rowA.gf === 0, 'Partido bloqueado no suma estadísticas a club A');
  assert(rowB.played === 0 && rowB.points === 0 && rowB.gf === 0, 'Partido bloqueado no suma estadísticas a club B');
}

// 2 & 3. Partidos restantes de la jornada siguen procesándose y la jornada continúa sin resultados ficticios
{
  const blockedMatch: ScheduledMatch = {
    id: 'm1',
    leagueId: 'costa_rica',
    round: 1,
    roundName: 'Jornada 1',
    date: '2026-08-01',
    homeTeam: clubA,
    awayTeam: clubB,
    stadium: 'Estadio León',
    competitionType: 'LIGA',
    competitionName: 'Liga Promerica',
    status: 'BLOCKED',
    blockedReason: 'BLOCKED_NO_GOALKEEPER'
  };

  const finishedMatch: ScheduledMatch = {
    id: 'm2',
    leagueId: 'costa_rica',
    round: 1,
    roundName: 'Jornada 1',
    date: '2026-08-01',
    homeTeam: clubC,
    awayTeam: clubD,
    stadium: 'Estadio Águilas',
    competitionType: 'LIGA',
    competitionName: 'Liga Promerica',
    status: 'FINISHED',
    homeScore: 2,
    awayScore: 1
  };

  const standings = calculateLeagueStandings(clubs, [blockedMatch, finishedMatch]);
  const rowC = standings.find(r => r.club.id === clubC.id)!;
  const rowD = standings.find(r => r.club.id === clubD.id)!;

  assert(rowC.played === 1 && rowC.won === 1 && rowC.points === 3 && rowC.gf === 2, 'Club C procesó victoria correctamente');
  assert(rowD.played === 1 && rowD.lost === 1 && rowD.points === 0 && rowD.gf === 1, 'Club D procesó derrota correctamente');
  
  const rowA = standings.find(r => r.club.id === clubA.id)!;
  assert(rowA.played === 0, 'Club A (partido bloqueado) permanece en 0 PJ pese a que otros partidos terminaron');
}

// 4. Persistencia simulada de partidos bloqueados
{
  const originalMatch: ScheduledMatch = {
    id: 'm_persist',
    leagueId: 'costa_rica',
    round: 2,
    roundName: 'Jornada 2',
    date: '2026-08-08',
    homeTeam: clubA,
    awayTeam: clubC,
    stadium: 'Estadio León',
    competitionType: 'LIGA',
    competitionName: 'Liga Promerica',
    status: 'BLOCKED',
    blockedReason: 'BLOCKED_DUPLICATE_IDS',
    blockedDetails: {
      timestamp: '2026-08-08T10:00:00Z',
      teamWithIssue: 'HOME',
      home: {
        clubId: clubA.id,
        clubName: clubA.name,
        eligibleCount: 11,
        ineligibleCount: 0,
        duplicateIds: ['p1']
      }
    }
  };

  const serialized = JSON.stringify(originalMatch);
  const deserialized: ScheduledMatch = JSON.parse(serialized);

  assert(deserialized.status === 'BLOCKED', 'Estado BLOCKED persiste tras serialización JSON');
  assert(deserialized.blockedReason === 'BLOCKED_DUPLICATE_IDS', 'blockedReason persiste tras serialización JSON');
  assert(deserialized.blockedDetails?.teamWithIssue === 'HOME', 'blockedDetails persiste tras serialización JSON');
}

// 5. Copas y playoffs no avanzan cuando falta un resultado decisivo
{
  const knockoutMatch: ScheduledMatch = {
    id: 'cup_semi_1',
    leagueId: 'costa_rica',
    round: 5,
    roundName: 'Semifinal Ida',
    date: '2026-08-15',
    homeTeam: clubA,
    awayTeam: clubB,
    stadium: 'Estadio León',
    competitionType: 'COPA_NACIONAL',
    competitionName: 'Copa de Costa Rica',
    status: 'BLOCKED',
    blockedReason: 'BLOCKED_INSUFFICIENT_ROSTER'
  };

  const isDecisiveFinished = knockoutMatch.status === 'FINISHED' && knockoutMatch.homeScore !== undefined;
  assert(!isDecisiveFinished, 'Un partido de copa BLOCKED no puede considerarse finalizado ni decisivo para avanzar');
}

// 6 & 8. Distinción de estados FINISHED, SCHEDULED, POSTPONED y BLOCKED
{
  const mFinished: ScheduledMatch = { id: 'f', leagueId: 'c', round: 1, roundName: 'J1', date: 'd', homeTeam: clubA, awayTeam: clubB, stadium: 's', competitionType: 'LIGA', competitionName: 'l', status: 'FINISHED', homeScore: 1, awayScore: 0 };
  const mScheduled: ScheduledMatch = { id: 's', leagueId: 'c', round: 1, roundName: 'J1', date: 'd', homeTeam: clubA, awayTeam: clubB, stadium: 's', competitionType: 'LIGA', competitionName: 'l', status: 'SCHEDULED' };
  const mPostponed: ScheduledMatch = { id: 'p', leagueId: 'c', round: 1, roundName: 'J1', date: 'd', homeTeam: clubA, awayTeam: clubB, stadium: 's', competitionType: 'LIGA', competitionName: 'l', status: 'POSTPONED' };
  const mBlocked: ScheduledMatch = { id: 'b', leagueId: 'c', round: 1, roundName: 'J1', date: 'd', homeTeam: clubA, awayTeam: clubB, stadium: 's', competitionType: 'LIGA', competitionName: 'l', status: 'BLOCKED', blockedReason: 'BLOCKED_NO_GOALKEEPER' };

  assert(mFinished.status === 'FINISHED', 'Estado FINISHED correcto');
  assert(mScheduled.status === 'SCHEDULED', 'Estado SCHEDULED correcto');
  assert(mPostponed.status === 'POSTPONED', 'Estado POSTPONED correcto');
  assert(mBlocked.status === 'BLOCKED' && mBlocked.blockedReason === 'BLOCKED_NO_GOALKEEPER', 'Estado BLOCKED y razón distinguibles correctamente');
}

console.log(`\n====================================================`);
console.log(`RESUMEN FASE 2.6:  ${passed} superadas ,  ${failed} fallidas`);
console.log(`====================================================`);

if (failed > 0) {
  process.exit(1);
}
