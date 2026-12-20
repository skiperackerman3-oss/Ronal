import { ClubProfile, ScheduledMatch, TournamentRules, BlockedMatchRecord, CanonicalBlockedReason, BlockedMatchClubDiagnostic } from '../types';
import { ALL_TOURNAMENT_RULES, ALL_DATABASE_CLUBS, ALL_NATIONAL_CUPS } from '../data/clubs';
import { getCupTournamentData, findClubByNameOrHint, findRecordedMatchResult } from './cupTournamentEngine';
import { getCompleteClubRoster, calculateStartingXIOvr, resolveStartingXI } from './players';
import { detectAndReschedulePostponedMatches, applyPostponedMatchesToSchedule } from './matchRescheduler';
import { determineMatchOutcome } from './matchEngine';
import { getBlockedMatches } from './blockedMatchesManager';

// Hash string to 32-bit integer for deterministic seeded randomness
function hashString(str: string): number {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 33) ^ str.charCodeAt(i);
  }
  return hash >>> 0;
}

// Seeded Pseudo-Random Number Generator (0 <= float < 1)
function createPRNG(seed: number): () => number {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Returns the Starting XI OVR of a club using the canonical calculateStartingXIOvr,
 * falling back to club.rating when roster is unavailable or incomplete.
 */
import { simulateQuickScore } from './matchSimulator';

function getTeamXIOvr(club: ClubProfile | undefined | null): number {
  if (!club) return 62;
  const roster = getCompleteClubRoster(club);
  if (roster && roster.length >= 11) {
    return calculateStartingXIOvr(resolveStartingXI(roster));
  }
  return club.rating || 62;
}

// Canonical score generator delegating directly to the Unified Match Engine (Phase 5.5)
export function generateScore(
  home: ClubProfile | number, 
  away: ClubProfile | number, 
  rng?: () => number,
  _homeRedCards: number = 0,
  _awayRedCards: number = 0
): { homeGoals: number; awayGoals: number } {
  const homeOvr = typeof home === 'number' ? home : getTeamXIOvr(home);
  const awayOvr = typeof away === 'number' ? away : getTeamXIOvr(away);
  const outcome = determineMatchOutcome(homeOvr, awayOvr, false, 0, 0, rng);
  return { homeGoals: outcome.homeScore, awayGoals: outcome.awayScore };
}

// Helper to parse a match's date and time into a comparable timestamp value
const MONTH_MAP: Record<string, number> = {
  ene: 0, feb: 1, mar: 2, abr: 3, may: 4, jun: 5,
  jul: 6, ago: 7, sep: 8, oct: 9, nov: 10, dic: 11
};

export function parseMatchDateTimeValue(match: ScheduledMatch): number {
  if (!match) return 0;
  const weekNumber = match.week ?? match.round ?? 1;
  const compRound = match.competitionRound ?? match.round ?? 1;

  let timestamp = 0;

  if (match.date) {
    const clean = match.date.toLowerCase().replace(/,/g, '');
    const tokens = clean.split(/\s+/);

    let day = 0;
    let month = -1;
    let year = 2026;
    let hours = 12;
    let minutes = 0;

    for (const token of tokens) {
      if (MONTH_MAP[token] !== undefined) {
        month = MONTH_MAP[token];
      } else if (token.includes(':')) {
        const timeParts = token.split(':');
        hours = parseInt(timeParts[0], 10) || 12;
        minutes = parseInt(timeParts[1], 10) || 0;
      } else {
        const num = parseInt(token, 10);
        if (!isNaN(num)) {
          if (num >= 2020 && num <= 2040) {
            year = num;
          } else if (num >= 1 && num <= 31 && day === 0) {
            day = num;
          }
        }
      }
    }

    if (month >= 0 && day > 0) {
      timestamp = Date.UTC(year, month, day, hours, minutes);
    }
  }

  if (timestamp === 0) {
    timestamp = weekNumber * 100000 + compRound * 100;
  }

  return timestamp;
}

// Generate realistic date strings for rounds (strictly respecting official weekdays & seasonal windows)
export function getRoundDate(
  roundNumber: number, 
  fixtureType: 'LIGA' | 'COPA_NACIONAL' | 'INTERNACIONAL' = 'LIGA', 
  seasonYear = 2026, 
  tournamentType = 'Apertura',
  matchIndex = 0
): string {
  // Apertura: Inicio Julio (Mes 6)
  // Clausura: Inicio Enero (Mes 0)
  let startMonth = tournamentType === 'Clausura' ? 0 : 6;
  let yearOffset = tournamentType === 'Clausura' ? 1 : 0;
  
  // Base: Primera jornada el día 10 del mes de inicio
  const startDay = 10;
  // Use UTC to avoid timezone shifts
  const baseDate = new Date(Date.UTC(seasonYear + yearOffset, startMonth, startDay));
  
  // Calcular la fecha absoluta para esta jornada (7 días después por cada jornada)
  const roundDate = new Date(baseDate);
  roundDate.setUTCDate(baseDate.getUTCDate() + (roundNumber - 1) * 7);

  // Aplicar offsets fijos según tipo de partido.
  // IMPORTANTE: NO usamos += sobre roundDate directamente si no es necesario para evitar deriva.
  // Usamos el valor original calculado de roundDate + offset.
  const finalMatchDate = new Date(roundDate);

  if (fixtureType === 'COPA_NACIONAL') {
    finalMatchDate.setUTCDate(roundDate.getUTCDate() + 3); // Miércoles
  } else if (fixtureType === 'INTERNACIONAL') {
    finalMatchDate.setUTCDate(roundDate.getUTCDate() + 4); // Jueves
  } else {
    // LIGA: Distribución fin de semana (Sáb/Dom)
    const isSunday = matchIndex % 2 === 1;
    finalMatchDate.setUTCDate(roundDate.getUTCDate() + (isSunday ? 1 : 0));
  }

  const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const daysOfWeek = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  
  return `${daysOfWeek[finalMatchDate.getUTCDay()]} ${finalMatchDate.getUTCDate().toString().padStart(2, '0')} ${months[finalMatchDate.getUTCMonth()]} ${finalMatchDate.getUTCFullYear()}`;
}

// Helper to find national cup name for a league
function getNationalCupForLeague(leagueId: string) {
  const cup = ALL_NATIONAL_CUPS.find(c => c.leagueId === leagueId);
  if (cup) return cup;

  const fallbackNames: Record<string, string> = {
    guatemala: 'Torneo de Copa Centenario',
    costarica: 'Torneo de Copa de Costa Rica',
    honduras: 'Copa Betcris de Honduras',
    elsalvador: 'Copa El Salvador',
    panama: 'Torneo de Copa Panamá',
    nicaragua: 'Copa Primera de Nicaragua',
    belize: 'Belize FA Cup',
    mexico: 'Copa MX',
    usa: 'Lamar Hunt U.S. Open Cup',
    canada: 'Canadian Championship',
    argentina: 'Copa Argentina',
    spain: 'Copa de Su Majestad el Rey'
  };

  return {
    id: `copa_${leagueId}`,
    name: fallbackNames[leagueId] || 'Copa Nacional Oficial',
    shortName: fallbackNames[leagueId] || 'Copa Nacional',
    trophyIcon: '🏆'
  };
}

// Helper to find international cup for a league/confederation by tournament semester
function getInternationalCupForLeague(leagueId: string, tournamentType: string = 'Apertura') {
  if (['guatemala', 'costarica', 'honduras', 'elsalvador', 'panama', 'nicaragua', 'belize'].includes(leagueId)) {
    if (tournamentType === 'Clausura') {
      return {
        id: 'concacaf_champions_cup',
        name: 'Concacaf Champions Cup',
        shortName: 'Champions Cup',
        trophyIcon: '⭐',
        confed: 'concacaf'
      };
    }
    return {
      id: 'copa_centroamericana',
      name: 'Copa Centroamericana de Concacaf',
      shortName: 'Copa Centroamericana',
      trophyIcon: '🌐',
      confed: 'concacaf'
    };
  }
  if (['mexico', 'usa', 'canada'].includes(leagueId)) {
    if (tournamentType === 'Apertura') {
      return {
        id: 'leagues_cup',
        name: 'Leagues Cup Norteamérica',
        shortName: 'Leagues Cup',
        trophyIcon: '🏆',
        confed: 'concacaf'
      };
    }
    return {
      id: 'concacaf_champions_cup',
      name: 'Concacaf Champions Cup',
      shortName: 'Champions Cup',
      trophyIcon: '⭐',
      confed: 'concacaf'
    };
  }
  if (['argentina', 'brazil', 'colombia', 'chile'].includes(leagueId)) {
    return {
      id: 'copa_libertadores',
      name: 'CONMEBOL Libertadores',
      shortName: 'Copa Libertadores',
      trophyIcon: '🏆',
      confed: 'conmebol'
    };
  }
  return {
    id: 'uefa_champions_league',
    name: 'UEFA Champions League',
    shortName: 'Champions League',
    trophyIcon: '🌟',
    confed: 'uefa'
  };
}

// Intercalated Midweek Cup Schedule Blueprint
// NEVER places both National Cup and International Cup on the same week.
// Provides pure league weekends (Descanso entre semana) for realistic player rest and recovery.
export interface MidweekCupSlot {
  type: 'COPA_NACIONAL' | 'INTERNACIONAL';
  stageName: string;
  shortStage: string;
}

export const MIDWEEK_CUP_CALENDAR: Record<number, MidweekCupSlot> = {
  // Round 1: Solo Liga (Arranque de Temporada - Sin Copa entre semana)
  2: { type: 'COPA_NACIONAL', stageName: 'Dieciseisavos de Final', shortStage: '16vos Final' },
  3: { type: 'INTERNACIONAL', stageName: 'Fase de Grupos • Fecha 1', shortStage: 'Grupos J1' },
  4: { type: 'COPA_NACIONAL', stageName: 'Octavos de Final (Ida)', shortStage: '8vos Ida' },
  5: { type: 'INTERNACIONAL', stageName: 'Fase de Grupos • Fecha 2', shortStage: 'Grupos J2' },
  6: { type: 'COPA_NACIONAL', stageName: 'Octavos de Final (Vuelta)', shortStage: '8vos Vuelta' },
  7: { type: 'INTERNACIONAL', stageName: 'Fase de Grupos • Fecha 3', shortStage: 'Grupos J3' },
  8: { type: 'COPA_NACIONAL', stageName: 'Cuartos de Final (Ida)', shortStage: '4tos Ida' },
  9: { type: 'INTERNACIONAL', stageName: 'Fase de Grupos • Fecha 4', shortStage: 'Grupos J4' },
  10: { type: 'INTERNACIONAL', stageName: 'Fase de Grupos • Fecha 5', shortStage: 'Grupos J5' },
  11: { type: 'COPA_NACIONAL', stageName: 'Cuartos de Final (Vuelta)', shortStage: '4tos Vuelta' },
  12: { type: 'INTERNACIONAL', stageName: 'Cuartos de Final Continental (Ida)', shortStage: '4tos Ida Continental' },
  13: { type: 'INTERNACIONAL', stageName: 'Cuartos de Final Continental (Vuelta)', shortStage: '4tos Vta Continental' },
  14: { type: 'COPA_NACIONAL', stageName: 'Semifinales (Ida)', shortStage: 'Semis Ida' },
  15: { type: 'INTERNACIONAL', stageName: 'Semifinales Continentales (Ida)', shortStage: 'Semis Ida Continental' },
  16: { type: 'COPA_NACIONAL', stageName: 'Semifinales (Vuelta)', shortStage: 'Semis Vuelta' },
  17: { type: 'INTERNACIONAL', stageName: 'Gran Final Continental', shortStage: 'Final Continental' },
};

const scheduleCache = new Map<string, ScheduledMatch[]>();

export function clearScheduleCache(): void {
  scheduleCache.clear();
}

/**
 * Resolves the specific competitive round/stage index for a given competition type
 */
export function getCompetitionRound(
  roundNumber: number,
  competitionType: 'LIGA' | 'COPA_NACIONAL' | 'INTERNACIONAL',
  phaseOrStageName?: string
): number {
  if (competitionType === 'LIGA') {
    return roundNumber;
  }
  if (phaseOrStageName) {
    const matchJ = phaseOrStageName.match(/(?:Fecha|Jornada)\s*(\d+)/i);
    if (matchJ) return parseInt(matchJ[1], 10);
  }
  if (competitionType === 'INTERNACIONAL') {
    const interRoundMap: Record<number, number> = {
      3: 1,
      5: 2,
      7: 3,
      9: 4,
      10: 5,
      12: 6,
      13: 7,
      15: 8,
      17: 9,
      18: 10
    };
    return interRoundMap[roundNumber] || 1;
  }
  if (competitionType === 'COPA_NACIONAL') {
    const natRoundMap: Record<number, number> = {
      2: 1,
      4: 2,
      6: 3,
      8: 4,
      11: 5,
      14: 6,
      16: 7,
      17: 8
    };
    return natRoundMap[roundNumber] || 1;
  }
  return roundNumber;
}

export function getMatchWeek(match: { week?: number; round: number }): number {
  return match.week ?? match.round;
}

export function getMatchCompetitionRound(match: { competitionRound?: number; round: number; competitionType: string; roundName?: string }): number {
  if (match.competitionRound !== undefined) return match.competitionRound;
  return getCompetitionRound(match.round, match.competitionType as any, match.roundName);
}

/**
 * Serializes a BlockedMatchRecord into a deterministic canonical representation
 * containing every relevant property (identifiers, status, reason, teamWithIssue,
 * diagnostic counts, ineligible/invalid player details, and timestamp).
 */
export function canonicalSerializeBlockedRecord(rec: BlockedMatchRecord | undefined): string {
  if (!rec) return '';
  const bd = rec.blockedDetails;
  let detailsStr = '';
  if (bd) {
    const serializeDiag = (diag?: BlockedMatchClubDiagnostic) => {
      if (!diag) return '';
      const dup = (diag.duplicateIds || []).slice().sort().join(',');
      const ir = (diag.invalidRatings || [])
        .map(r => `${r.playerId}:${r.reason}:${r.invalidRating}`)
        .sort()
        .join(';');
      const ip = (diag.invalidPositions || [])
        .map(p => `${p.playerId}:${p.reason}:${p.invalidPosition}`)
        .sort()
        .join(';');
      return `${diag.clubId}|${diag.eligibleCount}|${diag.ineligibleCount}|${diag.rosterDeficit ?? ''}|${diag.goalkeeperCount ?? ''}|dup:[${dup}]|ir:[${ir}]|ip:[${ip}]`;
    };
    detailsStr = `ts:${bd.timestamp || ''}|team:${bd.teamWithIssue || ''}|h:(${serializeDiag(bd.home)})|a:(${serializeDiag(bd.away)})`;
  }
  return `${rec.matchId}#${rec.status}#${rec.blockedReason}#${detailsStr}`;
}

// Deterministic state fingerprints for cache keying using multi-pass dual-hash (DJB2 + FNV-1a)
export function computeBlockedFingerprint(blocked: Record<string, BlockedMatchRecord>): string {
  const keys = Object.keys(blocked || {}).sort();
  if (keys.length === 0) return '0';
  let hash1 = 5381;
  let hash2 = 2166136261;
  let totalLen = 0;
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const rec = blocked[k];
    const str = `${k}=>${canonicalSerializeBlockedRecord(rec)};`;
    totalLen += str.length;
    for (let j = 0; j < str.length; j++) {
      const code = str.charCodeAt(j);
      hash1 = ((hash1 * 33) ^ code) >>> 0;
      hash2 = Math.imul(hash2 ^ code, 16777619) >>> 0;
    }
  }
  return `${keys.length}_${totalLen}_${hash1.toString(36)}_${hash2.toString(36)}`;
}

export function computeRecordedFingerprint(recorded: Record<string, { homeScore: number; awayScore: number }>): string {
  const keys = Object.keys(recorded || {}).sort();
  if (keys.length === 0) return '0';
  let hash1 = 5381;
  let hash2 = 2166136261;
  let totalLen = 0;
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const r = recorded[k];
    const str = `${k}:${r?.homeScore ?? ''}-${r?.awayScore ?? ''};`;
    totalLen += str.length;
    for (let j = 0; j < str.length; j++) {
      const code = str.charCodeAt(j);
      hash1 = ((hash1 * 33) ^ code) >>> 0;
      hash2 = Math.imul(hash2 ^ code, 16777619) >>> 0;
    }
  }
  return `${keys.length}_${totalLen}_${hash1.toString(36)}_${hash2.toString(36)}`;
}

// Berger Round Robin Schedule Generator with Dynamic Season Shuffling & Intertwined Real-World Alternating Cups
export function generateLeagueSchedule(
  leagueId: string,
  clubs: ClubProfile[],
  currentRound: number = 1,
  seasonYear: number = 2026,
  tournamentType: string = 'Apertura',
  gameSeed: number = 0,
  recordedResults: Record<string, { homeScore: number; awayScore: number }> = {},
  userClubId?: string,
  blockedMatches?: Record<string, BlockedMatchRecord>
): ScheduledMatch[] {
  if (!clubs || clubs.length < 2) return [];

  const resolvedBlocked = blockedMatches ?? getBlockedMatches();

  // Generate deterministic stable cache key
  const recFingerprint = computeRecordedFingerprint(recordedResults);
  const blockedFingerprint = computeBlockedFingerprint(resolvedBlocked);
  const cacheKey = `${leagueId}_${currentRound}_${seasonYear}_${tournamentType}_${gameSeed}_${recFingerprint}_${blockedFingerprint}_${clubs.length}_${userClubId || ''}`;
  if (scheduleCache.has(cacheKey)) {
    return scheduleCache.get(cacheKey)!;
  }

  const rules: TournamentRules = ALL_TOURNAMENT_RULES[leagueId] || {
    leagueId,
    format: 'apertura_clausura',
    formatName: 'Torneo Regular',
    formatDescription: 'Liga Regular',
    totalRounds: 22,
    playoffSpots: 8,
    playoffFormat: 'Liguilla',
    relegationSpots: 2,
    relegationSystem: 'Tabla Acumulada',
    internationalSpots: 3,
    internationalQualification: 'Copa Centroamericana',
    foreignPlayerLimit: 4,
    foreignPlayerDetails: 'Máximo 4 extranjeros',
    youthRule: 'Minutos Sub-20',
    varEnabled: false,
    tiebreakers: ['Diferencia de Goles', 'Goles Anotados']
  };

  const totalRoundsToGenerate = rules.totalRounds || 22;
  const matches: ScheduledMatch[] = [];

  // Seeded shuffle of clubs consistent between Apertura and Clausura for matching round pairings with inverted home/away
  const shuffleSeed = hashString(`${leagueId}_shuffle_${seasonYear}_${gameSeed}`);
  const shuffleRng = createPRNG(shuffleSeed);

  const shuffledClubs = [...clubs];
  for (let i = shuffledClubs.length - 1; i > 0; i--) {
    const j = Math.floor(shuffleRng() * (i + 1));
    [shuffledClubs[i], shuffledClubs[j]] = [shuffledClubs[j], shuffledClubs[i]];
  }

  const n = shuffledClubs.length;
  const isOdd = n % 2 !== 0;
  const teams: (ClubProfile | null)[] = [...shuffledClubs];
  if (isOdd) {
    teams.push(null); // Bye team
  }

  const numTeams = teams.length;
  const numRoundsInHalf = numTeams - 1;

  const natCup = getNationalCupForLeague(leagueId);
  const interCup = getInternationalCupForLeague(leagueId, tournamentType);
  const externalClubs = ALL_DATABASE_CLUBS.filter(c => c.leagueId !== leagueId);
  const topLocalClubs = [...shuffledClubs].sort((a, b) => b.rating - a.rating);

  // Pre-fetch cup tournament states ONCE for this schedule rather than inside the round loop
  const natCupState = natCup ? getCupTournamentData(natCup.id, gameSeed) : null;
  const interCupState = interCup ? getCupTournamentData(interCup.id, gameSeed) : null;

  // 1. GENERATE REGULAR LEAGUE FIXTURES (Jornadas 1..N)
  for (let r = 1; r <= totalRoundsToGenerate; r++) {
    const roundNumber = r;

    const roundInHalf = (r - 1) % numRoundsInHalf;
    const isSecondHalf = Math.floor((r - 1) / numRoundsInHalf) % 2 === 1;

    for (let i = 0; i < numTeams / 2; i++) {
      const homeIndex = (roundInHalf + i) % (numTeams - 1);
      let awayIndex = (numTeams - 1 - i + roundInHalf) % (numTeams - 1);

      if (i === 0) {
        awayIndex = numTeams - 1;
      }

      const homeTeam = teams[homeIndex];
      const awayTeam = teams[awayIndex];

      if (homeTeam && awayTeam) {
        let isFlipped = (roundInHalf % 2 === 1) !== isSecondHalf;
        // In Clausura, invert the home/away assignment of the Apertura tournament
        if (tournamentType === 'Clausura') {
          isFlipped = !isFlipped;
        }
        const actualHome = isFlipped ? awayTeam : homeTeam;
        const actualAway = isFlipped ? homeTeam : awayTeam;

        const matchId = `match_${leagueId}_${seasonYear}_${tournamentType}_r${roundNumber}_${actualHome.id}_vs_${actualAway.id}`;
        const recorded = recordedResults[matchId];
        const blocked = resolvedBlocked[matchId];
        const isBlocked = !!blocked;
        
        // Match status logic: A match is ONLY FINISHED if explicitly recorded in recordedResults.
        // Unrecorded matches (even from past rounds) are never assigned fake scores via generateScore().
        const isUserMatch = !!userClubId && (actualHome.id === userClubId || actualAway.id === userClubId);
        const isFinished = !isBlocked && !!recorded;
        const isLive = !isBlocked && !isFinished && roundNumber === currentRound;

        const stadiumCap = parseInt(actualHome.stadiumCapacity.replace(/\D/g, '')) || 10000;
        const attendance = Math.round(stadiumCap * (0.45 + (actualHome.rating / 100) * 0.4));

        const roundDate = getRoundDate(roundNumber, 'LIGA', seasonYear, tournamentType, i);

        matches.push({
          id: matchId,
          leagueId,
          round: roundNumber,
          week: roundNumber,
          competitionRound: roundNumber,
          roundName: `Jornada ${roundNumber}`,
          date: roundDate,
          homeTeam: actualHome,
          awayTeam: actualAway,
          stadium: actualHome.stadium,
          competitionType: 'LIGA',
          competitionName: actualHome.leagueName || 'Liga Regular',
          status: isBlocked ? 'BLOCKED' : (isFinished ? 'FINISHED' : (isLive ? 'LIVE' : 'SCHEDULED')),
          homeScore: isFinished ? recorded.homeScore : undefined,
          awayScore: isFinished ? recorded.awayScore : undefined,
          attendance: isFinished || isLive ? attendance : undefined,
          blockedReason: isBlocked ? (blocked.blockedReason as CanonicalBlockedReason) : undefined,
          blockedDetails: isBlocked ? blocked.blockedDetails : undefined
        });
      }
    }

    // 2. CHECK IF THIS ROUND HAS AN INTERCALATED MIDWEEK CUP MATCH (At most ONE type per round!)
    const cupSlot = MIDWEEK_CUP_CALENDAR[roundNumber];
    if (cupSlot) {
      if (cupSlot.type === 'COPA_NACIONAL' && natCup && natCupState) {
        // Find matching fixtures for this round in national cup
        const matchingNatFixtures = natCupState.fixtureMatches.filter(f => 
          f.id.includes(`_r${roundNumber}_`) || f.phase.includes(cupSlot.shortStage) || f.phase.includes(cupSlot.stageName)
        );

        const filteredNatFixtures = matchingNatFixtures.filter(fix => {
          const home = findClubByNameOrHint(fix.homeTeamName);
          const away = findClubByNameOrHint(fix.awayTeamName);
          return (home && home.leagueId === leagueId) || (away && away.leagueId === leagueId);
        });

        // Scan real bracket matches for this round if any
        let natBracketRoundIdx = -1;
        let isVuelta = false;
        let legLabel = '';

        if (roundNumber === 8) { natBracketRoundIdx = 0; isVuelta = false; legLabel = 'Cuartos (Ida)'; }
        else if (roundNumber === 11) { natBracketRoundIdx = 0; isVuelta = true; legLabel = 'Cuartos (Vuelta)'; }
        else if (roundNumber === 14) { natBracketRoundIdx = 1; isVuelta = false; legLabel = 'Semifinal (Ida)'; }
        else if (roundNumber === 16) { natBracketRoundIdx = 1; isVuelta = true; legLabel = 'Semifinal (Vuelta)'; }
        else if (roundNumber === 17) { natBracketRoundIdx = 2; isVuelta = false; legLabel = 'Gran Final'; }

        const matchingBracketMatches: any[] = [];
        if (natBracketRoundIdx >= 0 && natCupState.bracket[natBracketRoundIdx]) {
          const bRound = natCupState.bracket[natBracketRoundIdx];
          bRound.matches.forEach(m => {
            const hasRealTeams = m.homeTeamName && m.awayTeamName && 
                                 !m.homeTeamName.includes('Ganador') && !m.awayTeamName.includes('Ganador') &&
                                 !m.homeTeamName.includes('Finalista') && !m.awayTeamName.includes('Finalista') &&
                                 !m.homeTeamName.includes('Grupo') && !m.awayTeamName.includes('Grupo');
            
            if (hasRealTeams) {
              const homeClub = findClubByNameOrHint(m.homeTeamName);
              const awayClub = findClubByNameOrHint(m.awayTeamName);
              const involvesOurLeague = (homeClub && homeClub.leagueId === leagueId) || (awayClub && awayClub.leagueId === leagueId);
              if (involvesOurLeague) {
                matchingBracketMatches.push({ match: m, homeClub, awayClub });
              }
            }
          });
        }

        if (filteredNatFixtures.length > 0) {
          filteredNatFixtures.forEach(fix => {
            const homeClub = findClubByNameOrHint(fix.homeTeamName) || shuffledClubs[0];
            const awayClub = findClubByNameOrHint(fix.awayTeamName) || shuffledClubs[1];
            const recordedCup = findRecordedMatchResult(fix.id, fix.homeTeamName, fix.awayTeamName, recordedResults);
            const isFinished = fix.status === 'FINISHED' || roundNumber < currentRound || !!recordedCup;
            const isLive = fix.status !== 'FINISHED' && roundNumber === currentRound && !recordedCup;

            let hScore: number | undefined = undefined;
            let aScore: number | undefined = undefined;

            if (recordedCup) {
              hScore = recordedCup.homeScore;
              aScore = recordedCup.awayScore;
            } else if (fix.status === 'FINISHED' && fix.homeScore !== undefined && fix.awayScore !== undefined) {
              hScore = fix.homeScore;
              aScore = fix.awayScore;
            } else if (isFinished || isLive) {
              const fixSeed = hashString(`${natCup.id}_${fix.id}_${gameSeed}`);
              const fixRng = createPRNG(fixSeed);
              const gen = generateScore(homeClub, awayClub, fixRng);
              hScore = gen.homeGoals;
              aScore = gen.awayGoals;
            }

            matches.push({
              id: fix.id,
              leagueId,
              round: roundNumber,
              week: roundNumber,
              competitionRound: getCompetitionRound(roundNumber, 'COPA_NACIONAL', fix.phase),
              roundName: `${natCup.shortName} • ${fix.phase}`,
              date: fix.date || getRoundDate(roundNumber, 'COPA_NACIONAL', seasonYear, tournamentType),
              homeTeam: homeClub,
              awayTeam: awayClub,
              stadium: fix.stadium || homeClub.stadium,
              competitionType: 'COPA_NACIONAL',
              competitionName: natCup.name,
              status: isFinished ? 'FINISHED' : (isLive ? 'LIVE' : 'SCHEDULED'),
              homeScore: isFinished ? hScore : undefined,
              awayScore: isFinished ? aScore : undefined,
              attendance: isFinished || isLive ? 12500 : undefined
            });
          });
        } else if (matchingBracketMatches.length > 0) {
          matchingBracketMatches.forEach(({ match, homeClub, awayClub }) => {
            const isTwoLegged = match.legInfo && (match.legInfo.includes('Ida y Vuelta') || match.legInfo.includes('Eliminatoria'));
            if (!isTwoLegged && isVuelta) return; // Skip Vuelta slots for single leg matches

            const legSuffix = isTwoLegged ? (isVuelta ? '_vta' : '_ida') : '';
            const matchId = `${match.id}${legSuffix}`;
            const recordedCup = findRecordedMatchResult(matchId, match.homeTeamName, match.awayTeamName, recordedResults) ||
                                findRecordedMatchResult(match.id, match.homeTeamName, match.awayTeamName, recordedResults);
            
            const isFinished = match.status === 'FINISHED' || roundNumber < currentRound || !!recordedCup;
            const isLive = match.status !== 'FINISHED' && roundNumber === currentRound && !recordedCup;

            let hScore: number | undefined = undefined;
            let aScore: number | undefined = undefined;

            if (recordedCup) {
              hScore = recordedCup.homeScore;
              aScore = recordedCup.awayScore;
            } else if (isFinished && match.status === 'FINISHED') {
              const totalHome = match.homeScore ?? 0;
              const totalAway = match.awayScore ?? 0;
              const hash = hashString(match.id + '_' + gameSeed);
              
              if (isTwoLegged) {
                const idaAway = Math.min(totalHome, hash % 3);
                const idaHome = Math.min(totalAway, (hash >> 2) % 3);
                if (isVuelta) {
                  hScore = totalHome - idaAway;
                  aScore = totalAway - idaHome;
                } else {
                  hScore = idaHome;
                  aScore = idaAway;
                }
              } else {
                hScore = totalHome;
                aScore = totalAway;
              }
            } else if (isFinished || isLive) {
              const bSeed = hashString(`${natCup.id}_${matchId}_${gameSeed}`);
              const bRng = createPRNG(bSeed);
              const gen = generateScore(homeClub, awayClub, bRng);
              hScore = gen.homeGoals;
              aScore = gen.awayGoals;
            }

            const actualHome = isTwoLegged && !isVuelta ? awayClub : homeClub;
            const actualAway = isTwoLegged && !isVuelta ? homeClub : awayClub;

            matches.push({
              id: matchId,
              leagueId,
              round: roundNumber,
              week: roundNumber,
              competitionRound: getCompetitionRound(roundNumber, 'COPA_NACIONAL', legLabel || match.phase || 'Eliminatoria'),
              roundName: `${natCup.shortName} • ${legLabel || match.phase || 'Eliminatoria'}`,
              date: getRoundDate(roundNumber, 'COPA_NACIONAL', seasonYear, tournamentType),
              homeTeam: actualHome || homeClub,
              awayTeam: actualAway || awayClub,
              stadium: actualHome?.stadium || 'Estadio Local',
              competitionType: 'COPA_NACIONAL',
              competitionName: natCup.name,
              status: isFinished ? 'FINISHED' : (isLive ? 'LIVE' : 'SCHEDULED'),
              homeScore: isFinished ? hScore : undefined,
              awayScore: isFinished ? aScore : undefined,
              attendance: isFinished || isLive ? 12000 : undefined
            });
          });
        } else if (shuffledClubs.length >= 4) {
          // Fallback single featured tie
          const homeTeam = shuffledClubs[(roundNumber * 2) % shuffledClubs.length];
          const awayTeam = shuffledClubs[(roundNumber * 2 + 3) % shuffledClubs.length];
          const cupMatchId = `cup_match_${leagueId}_${natCup.id}_${seasonYear}_${tournamentType}_r${roundNumber}_${homeTeam.id}_vs_${awayTeam.id}`;
          const recordedCup = recordedResults[cupMatchId];
          const isFinished = roundNumber < currentRound || !!recordedCup;
          const isLive = roundNumber === currentRound && !recordedCup;

          const cupSeed = hashString(`${leagueId}_natcup_${seasonYear}_${tournamentType}_r${roundNumber}_${homeTeam.id}_vs_${awayTeam.id}_seed${gameSeed}`);
          const cupRng = createPRNG(cupSeed);
          const { homeGoals, awayGoals } = generateScore(homeTeam, awayTeam, cupRng);

          matches.push({
            id: cupMatchId,
            leagueId,
            round: roundNumber,
            week: roundNumber,
            competitionRound: getCompetitionRound(roundNumber, 'COPA_NACIONAL', cupSlot.stageName),
            roundName: `${natCup.shortName} • ${cupSlot.stageName}`,
            date: getRoundDate(roundNumber, 'COPA_NACIONAL', seasonYear, tournamentType),
            homeTeam,
            awayTeam,
            stadium: homeTeam.stadium,
            competitionType: 'COPA_NACIONAL',
            competitionName: natCup.name,
            status: isFinished ? 'FINISHED' : (isLive ? 'LIVE' : 'SCHEDULED'),
            homeScore: isFinished ? (recordedCup ? recordedCup.homeScore : homeGoals) : undefined,
            awayScore: isFinished ? (recordedCup ? recordedCup.awayScore : awayGoals) : undefined,
            attendance: isFinished || isLive ? 10000 : undefined
          });
        }
      } else if (cupSlot.type === 'INTERNACIONAL' && interCup && interCupState) {
        // Find matching fixtures for this round in international cup
        const isCca = interCupState.id === 'copa_centroamericana';
        const allRoundFixtures = interCupState.fixtureMatches.filter(f => {
          if (isCca) {
            return (
              (roundNumber === 3 && f.phase.includes('Jornada 1')) ||
              (roundNumber === 5 && f.phase.includes('Jornada 2')) ||
              (roundNumber === 7 && f.phase.includes('Jornada 3')) ||
              (roundNumber === 9 && f.phase.includes('Jornada 4')) ||
              (roundNumber === 10 && f.phase.includes('Jornada 5'))
            );
          } else {
            return (
              f.id.includes(`_r${roundNumber}_`) ||
              f.phase.includes(cupSlot.shortStage) ||
              f.phase.includes(cupSlot.stageName) ||
              (roundNumber === 3 && f.phase.includes('Jornada 1')) ||
              (roundNumber === 5 && f.phase.includes('Jornada 2')) ||
              (roundNumber === 7 && f.phase.includes('Jornada 3')) ||
              (roundNumber === 9 && f.phase.includes('Jornada 4')) ||
              (roundNumber === 10 && f.phase.includes('Jornada 5'))
            );
          }
        });

        const matchingInterFixtures = allRoundFixtures.filter(fix => {
          return true; // Include all continental matches so the tournament engine can properly advance the group stage
        });

        // Scan real bracket matches for this round if any
        let interBracketRoundIdx = -1;
        let isVuelta = false;
        let legLabel = '';
        let knockoutPhaseDate = '';

        if (interCupState.id === 'concacaf_champions_cup') {
          const year = seasonYear; 
          // Primera Ronda
          if (roundNumber === 3) { interBracketRoundIdx = 0; isVuelta = false; legLabel = 'Primera Ronda (Ida)'; knockoutPhaseDate = `Jue 04 Feb ${year}`; }
          else if (roundNumber === 5) { interBracketRoundIdx = 0; isVuelta = true; legLabel = 'Primera Ronda (Vuelta)'; knockoutPhaseDate = `Jue 18 Feb ${year}`; }
          // Octavos
          else if (roundNumber === 7) { interBracketRoundIdx = 1; isVuelta = false; legLabel = 'Octavos de Final (Ida)'; knockoutPhaseDate = `Jue 04 Mar ${year}`; }
          else if (roundNumber === 9) { interBracketRoundIdx = 1; isVuelta = true; legLabel = 'Octavos de Final (Vuelta)'; knockoutPhaseDate = `Jue 18 Mar ${year}`; }
          // Cuartos
          else if (roundNumber === 12) { interBracketRoundIdx = 2; isVuelta = false; legLabel = 'Cuartos (Ida)'; knockoutPhaseDate = `Jue 08 Abr ${year}`; }
          else if (roundNumber === 13) { interBracketRoundIdx = 2; isVuelta = true; legLabel = 'Cuartos (Vuelta)'; knockoutPhaseDate = `Jue 15 Abr ${year}`; }
          // Semis
          else if (roundNumber === 15) { interBracketRoundIdx = 3; isVuelta = false; legLabel = 'Semifinal (Ida)'; knockoutPhaseDate = `Jue 29 Abr ${year}`; }
          else if (roundNumber === 16) { interBracketRoundIdx = 3; isVuelta = true; legLabel = 'Semifinal (Vuelta)'; knockoutPhaseDate = `Jue 06 May ${year}`; }
          // Final
          else if (roundNumber === 17) { interBracketRoundIdx = 4; isVuelta = false; legLabel = 'Gran Final'; knockoutPhaseDate = `Dom 23 May ${year}`; }
        } else {
          // Standard Mapping for other international cups (Copa Centroamericana, UCL, Libertadores)
          const dynDate = getRoundDate(roundNumber, 'INTERNACIONAL', seasonYear, tournamentType);
          if (roundNumber === 12) { interBracketRoundIdx = 0; isVuelta = false; legLabel = 'Cuartos (Ida)'; knockoutPhaseDate = dynDate; }
          else if (roundNumber === 13) { interBracketRoundIdx = 0; isVuelta = true; legLabel = 'Cuartos (Vuelta)'; knockoutPhaseDate = dynDate; }
          else if (roundNumber === 15) { interBracketRoundIdx = 1; isVuelta = false; legLabel = 'Semifinal (Ida)'; knockoutPhaseDate = dynDate; }
          else if (roundNumber === 16) { interBracketRoundIdx = 1; isVuelta = true; legLabel = 'Semifinal (Vuelta)'; knockoutPhaseDate = dynDate; }
          else if (roundNumber === 17) { interBracketRoundIdx = 2; isVuelta = false; legLabel = 'Gran Final (Ida)'; knockoutPhaseDate = dynDate; }
          else if (roundNumber === 18) { interBracketRoundIdx = 2; isVuelta = true; legLabel = 'Gran Final (Vuelta)'; knockoutPhaseDate = dynDate; }
        }

        const matchingBracketMatches: any[] = [];
        if (interBracketRoundIdx >= 0 && interCupState.bracket[interBracketRoundIdx]) {
          const bRound = interCupState.bracket[interBracketRoundIdx];
          bRound.matches.forEach(m => {
            const hasRealTeams = m.homeTeamName && m.awayTeamName && 
                                 !m.homeTeamName.includes('Ganador') && !m.awayTeamName.includes('Ganador') &&
                                 !m.homeTeamName.includes('Finalista') && !m.awayTeamName.includes('Finalista') &&
                                 !m.homeTeamName.includes('Grupo') && !m.awayTeamName.includes('Grupo');
            
            if (hasRealTeams) {
              const homeClub = findClubByNameOrHint(m.homeTeamName);
              const awayClub = findClubByNameOrHint(m.awayTeamName);
              matchingBracketMatches.push({ 
                match: m, 
                homeClub, 
                awayClub, 
                isPlayIn: false, 
                playInVuelta: false,
                phaseDate: knockoutPhaseDate 
              });
            }
          });
        }

        // Also scan Play-in Bracket for Copa Centroamericana (Repechajes para Concacaf Champions Cup)
        if (interCupState.id === 'copa_centroamericana' && interCupState.playInBracket && interCupState.playInBracket[0]) {
          const isPlayInRound = roundNumber === 15 || roundNumber === 16;
          if (isPlayInRound) {
            const playInVuelta = roundNumber === 16;
            const playInDate = getRoundDate(roundNumber, 'INTERNACIONAL', seasonYear, tournamentType);
            const bRound = interCupState.playInBracket[0];
            bRound.matches.forEach(m => {
              const hasRealTeams = m.homeTeamName && m.awayTeamName && 
                                   !m.homeTeamName.includes('Perdedor') && !m.awayTeamName.includes('Perdedor');
              if (hasRealTeams) {
                const homeClub = findClubByNameOrHint(m.homeTeamName);
                const awayClub = findClubByNameOrHint(m.awayTeamName);
                matchingBracketMatches.push({ 
                  match: m, 
                  homeClub, 
                  awayClub, 
                  isPlayIn: true, 
                  playInVuelta,
                  phaseDate: playInDate 
                });
              }
            });
          }
        }

        if (matchingInterFixtures.length > 0) {
          matchingInterFixtures.forEach(fix => {
            const homeClub = findClubByNameOrHint(fix.homeTeamName)!;
            const awayClub = findClubByNameOrHint(fix.awayTeamName)!;
            const recordedInter = findRecordedMatchResult(fix.id, fix.homeTeamName, fix.awayTeamName, recordedResults);
            const isFinished = fix.status === 'FINISHED' || roundNumber < currentRound || !!recordedInter;
            const isLive = fix.status !== 'FINISHED' && roundNumber === currentRound && !recordedInter;

            let hScore: number | undefined = undefined;
            let aScore: number | undefined = undefined;

            if (recordedInter) {
              hScore = recordedInter.homeScore;
              aScore = recordedInter.awayScore;
            } else if (fix.status === 'FINISHED' && fix.homeScore !== undefined && fix.awayScore !== undefined) {
              hScore = fix.homeScore;
              aScore = fix.awayScore;
            } else if (isFinished || isLive) {
              const fixSeed = hashString(`${interCup.id}_${fix.id}_${gameSeed}`);
              const fixRng = createPRNG(fixSeed);
              const gen = generateScore(homeClub, awayClub, fixRng);
              hScore = gen.homeGoals;
              aScore = gen.awayGoals;
            }

            matches.push({
              id: fix.id,
              leagueId,
              round: roundNumber,
              week: roundNumber,
              competitionRound: getCompetitionRound(roundNumber, 'INTERNACIONAL', fix.phase),
              roundName: `${interCup.shortName} • ${fix.phase}`,
              date: getRoundDate(roundNumber, 'INTERNACIONAL', seasonYear, tournamentType),
              homeTeam: homeClub,
              awayTeam: awayClub,
              stadium: fix.stadium || homeClub.stadium,
              competitionType: 'INTERNACIONAL',
              competitionName: interCup.name,
              status: isFinished ? 'FINISHED' : (isLive ? 'LIVE' : 'SCHEDULED'),
              homeScore: isFinished ? hScore : undefined,
              awayScore: isFinished ? aScore : undefined,
              attendance: isFinished || isLive ? 18000 : undefined
            });
          });
        } else if (matchingBracketMatches.length > 0) {
          matchingBracketMatches.forEach(({ match, homeClub, awayClub, isPlayIn, playInVuelta, phaseDate }) => {
            const actualIsVuelta = isPlayIn ? playInVuelta : isVuelta;
            const isTwoLegged = isPlayIn || (match.legInfo && (match.legInfo.includes('Ida y Vuelta') || match.legInfo.includes('Eliminatoria')));
            if (!isTwoLegged && actualIsVuelta) return; // Skip Vuelta slots for single leg matches

            const legSuffix = isTwoLegged ? (actualIsVuelta ? '_vta' : '_ida') : '';
            const matchId = `${match.id}${legSuffix}`;
            const recordedInter = findRecordedMatchResult(matchId, match.homeTeamName, match.awayTeamName, recordedResults) ||
                                  findRecordedMatchResult(match.id, match.homeTeamName, match.awayTeamName, recordedResults);
            
            const isFinished = match.status === 'FINISHED' || roundNumber < currentRound || !!recordedInter;
            const isLive = match.status !== 'FINISHED' && roundNumber === currentRound && !recordedInter;

            let hScore: number | undefined = undefined;
            let aScore: number | undefined = undefined;

            if (recordedInter) {
              hScore = recordedInter.homeScore;
              aScore = recordedInter.awayScore;
            } else if (isFinished && match.status === 'FINISHED') {
              const totalHome = match.homeScore ?? 0;
              const totalAway = match.awayScore ?? 0;
              const hash = hashString(match.id + '_' + gameSeed);
              
              if (isTwoLegged) {
                const idaAway = Math.min(totalHome, hash % 3);
                const idaHome = Math.min(totalAway, (hash >> 2) % 3);
                if (actualIsVuelta) {
                  hScore = totalHome - idaAway;
                  aScore = totalAway - idaHome;
                } else {
                  hScore = idaHome;
                  aScore = idaAway;
                }
              } else {
                hScore = totalHome;
                aScore = totalAway;
              }
            } else if (isFinished || isLive) {
              const bSeed = hashString(`${interCup.id}_${matchId}_${gameSeed}`);
              const bRng = createPRNG(bSeed);
              const gen = generateScore(homeClub, awayClub, bRng);
              hScore = gen.homeGoals;
              aScore = gen.awayGoals;
            }

            const actualHome = isTwoLegged && !actualIsVuelta ? awayClub : homeClub;
            const actualAway = isTwoLegged && !actualIsVuelta ? homeClub : awayClub;

            const roundLabel = isPlayIn
              ? (actualIsVuelta ? 'Play-in Repechaje (Vuelta)' : 'Play-in Repechaje (Ida)')
              : (legLabel || match.phase || 'Eliminatoria');

            matches.push({
              id: matchId,
              leagueId,
              round: roundNumber,
              week: roundNumber,
              competitionRound: getCompetitionRound(roundNumber, 'INTERNACIONAL', roundLabel),
              roundName: `${interCup.shortName} • ${roundLabel}`,
              date: phaseDate || match.date || getRoundDate(roundNumber, 'INTERNACIONAL', seasonYear, tournamentType),
              homeTeam: actualHome || homeClub,
              awayTeam: actualAway || awayClub,
              stadium: actualHome?.stadium || 'Estadio Continental',
              competitionType: 'INTERNACIONAL',
              competitionName: interCup.name,
              status: isFinished ? 'FINISHED' : (isLive ? 'LIVE' : 'SCHEDULED'),
              homeScore: isFinished ? hScore : undefined,
              awayScore: isFinished ? aScore : undefined,
              attendance: isFinished || isLive ? 22000 : undefined
            });
          });
        }
      }
    }
  }

  // Sort full unified calendar chronologically by week (round as fallback), then by type (MIDWEEK CUPS first, then LIGA on weekend)
  const sorted = matches.sort((a, b) => {
    const aWeek = a.week ?? a.round;
    const bWeek = b.week ?? b.round;
    if (aWeek !== bWeek) return aWeek - bWeek;
    const typeOrder: Record<string, number> = { 'COPA_NACIONAL': 1, 'INTERNACIONAL': 2, 'LIGA': 3 };
    const aOrder = typeOrder[a.competitionType] || 4;
    const bOrder = typeOrder[b.competitionType] || 4;
    return aOrder - bOrder;
  });

  const postponedMap = detectAndReschedulePostponedMatches(
    sorted,
    currentRound,
    seasonYear,
    tournamentType,
    recordedResults || {},
    userClubId,
    totalRoundsToGenerate
  );

  const finalSchedule = applyPostponedMatchesToSchedule(
    sorted,
    postponedMap,
    currentRound,
    recordedResults || {}
  );

  scheduleCache.set(cacheKey, finalSchedule);
  return finalSchedule;
}
