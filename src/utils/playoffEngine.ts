import { ClubProfile, ScheduledMatch, TournamentRules, StandingRow } from '../types';
import { ALL_TOURNAMENT_RULES } from '../data/clubs';
import { generateScore } from './scheduleGenerator';
import { getCompleteClubRoster, calculateStartingXIOvr, resolveStartingXI } from './players';
import { getBlockedMatches } from './blockedMatchesManager';
import { getPostponedMatchesRecords } from './matchRescheduler';

export interface LiguillaSeries {
  id: string;
  stage: 'cuartos' | 'semis' | 'final';
  stageLabel: string;
  highSeed: ClubProfile;
  lowSeed: ClubProfile;
  idaRound: number;
  vueltaRound: number;
  idaMatch: ScheduledMatch;
  vueltaMatch: ScheduledMatch;
  highSeedAggScore: number;
  lowSeedAggScore: number;
  winner: ClubProfile | null;
  isFinished: boolean;
}

export interface PlayoffBracketData {
  leagueId: string;
  totalRegularRounds: number;
  totalLiguillaRounds: number;
  totalSeasonRounds: number;
  currentStageName: string;
  isLiguillaActive: boolean;
  isSeasonCompleted: boolean;
  cuartos: LiguillaSeries[];
  semifinales: LiguillaSeries[];
  finalSeries: LiguillaSeries | null;
  champion: ClubProfile | null;
  runnerUp: ClubProfile | null;
  liguillaMatches: ScheduledMatch[];
}

// Hash string for PRNG seed
function hashString(str: string): number {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 33) ^ str.charCodeAt(i);
  }
  return hash >>> 0;
}

function createPRNG(seed: number): () => number {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getClubXIOvr(clubOrRating: ClubProfile | number | undefined | null): number {
  if (typeof clubOrRating === 'number') return clubOrRating;
  if (!clubOrRating) return 62;
  const roster = getCompleteClubRoster(clubOrRating);
  if (roster && roster.length >= 11) {
    return calculateStartingXIOvr(resolveStartingXI(roster));
  }
  return clubOrRating.rating || 62;
}

// Score generator for liguilla games using Starting XI OVR and 80-10-10-10 rule
function generateLiguillaScore(home: ClubProfile | number, away: ClubProfile | number, rng: () => number) {
  return generateScore(home, away, rng);
}

function getLiguillaDate(regularRounds: number, liguillaStep: number, seasonYear = 2026, tournamentType = 'Apertura'): string {
  let startMonth = 6; // Julio
  let startDay = 10;
  let yearOffset = 0;
  if (tournamentType === 'Clausura') {
    startMonth = 0; // Enero
    startDay = 10;
    yearOffset = 1;
  }
  const baseDate = new Date(seasonYear + yearOffset, startMonth, startDay);
  
  // Mid-week / Weekend compression for Liguilla (Wed, Sun, Wed, Sun, Wed, Sun)
  const liguillaOffsets = [4, 8, 11, 15, 18, 22]; // Days added after the last regular round
  const daysToAdd = (regularRounds - 1) * 7 + (liguillaOffsets[liguillaStep - 1] || liguillaStep * 4);
  baseDate.setDate(baseDate.getDate() + daysToAdd);

  const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const daysOfWeek = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const dayName = daysOfWeek[baseDate.getDay()];
  const day = baseDate.getDate().toString().padStart(2, '0');
  const month = months[baseDate.getMonth()];
  const year = baseDate.getFullYear();

  return `${dayName} ${day} ${month} ${year}`;
}

type RecordedScore = { homeScore: number; awayScore: number } | undefined;

function hasValidRecordedScore(recorded: RecordedScore): recorded is { homeScore: number; awayScore: number } {
  return (
    !!recorded &&
    typeof recorded.homeScore === 'number' &&
    Number.isFinite(recorded.homeScore) &&
    typeof recorded.awayScore === 'number' &&
    Number.isFinite(recorded.awayScore)
  );
}

function getUnresolvedStatus(
  matchId: string,
  recorded: RecordedScore,
  blocked: Record<string, unknown>,
  postponed: Record<string, { status: string }>
): 'BLOCKED' | 'POSTPONED' | null {
  if (blocked[matchId]) return 'BLOCKED';
  const rec = postponed[matchId];
  if (rec && rec.status === 'POSTPONED' && !recorded) return 'POSTPONED';
  return null;
}

export function getLiguillaExtraRounds(leagueId: string): number {
  const rules = ALL_TOURNAMENT_RULES[leagueId];
  if (!rules) return 6;
  if (rules.format === 'annual_league' || rules.playoffSpots === 0) return 0;
  if (rules.playoffSpots <= 4) return 4; // Semis (2) + Final (2)
  return 6; // Cuartos (2) + Semis (2) + Final (2)
}

export function getTotalSeasonRounds(leagueId: string): number {
  const rules = ALL_TOURNAMENT_RULES[leagueId];
  const regularRounds = rules?.totalRounds || 22;
  const liguillaRounds = getLiguillaExtraRounds(leagueId);
  return regularRounds + liguillaRounds;
}

export function computePlayoffBracket(
  leagueId: string,
  standings: StandingRow[] | { club: ClubProfile; points: number; gd: number; gf: number }[],
  currentRound: number,
  seasonYear: number = 2026,
  tournamentType: string = 'Apertura',
  gameSeed: number = 0,
  recordedResults: Record<string, { homeScore: number; awayScore: number }> = {}
): PlayoffBracketData {
  const rules = ALL_TOURNAMENT_RULES[leagueId];
  const totalRegularRounds = rules?.totalRounds || 22;
  const totalLiguillaRounds = getLiguillaExtraRounds(leagueId);
  const totalSeasonRounds = totalRegularRounds + totalLiguillaRounds;

  const isLiguillaActive = currentRound > totalRegularRounds;
  const isSeasonCompleted = currentRound > totalSeasonRounds;

  // If league doesn't use liguilla
  if (totalLiguillaRounds === 0) {
    const champ = standings.length > 0 ? standings[0].club : null;
    const runner = standings.length > 1 ? standings[1].club : null;

    let stageName = `Fase Regular (Jornada ${Math.min(currentRound, totalRegularRounds)})`;
    if (currentRound > totalRegularRounds) {
      stageName = `Campeonato Concluido • ¡Campeón: ${champ?.name || ''}!`;
    }

    return {
      leagueId,
      totalRegularRounds,
      totalLiguillaRounds: 0,
      totalSeasonRounds: totalRegularRounds,
      currentStageName: stageName,
      isLiguillaActive: false,
      isSeasonCompleted: currentRound > totalRegularRounds,
      cuartos: [],
      semifinales: [],
      finalSeries: null,
      champion: currentRound >= totalRegularRounds ? champ : null,
      runnerUp: currentRound >= totalRegularRounds ? runner : null,
      liguillaMatches: []
    };
  }

  // Top qualified teams
  const numSpots = Math.min(rules?.playoffSpots || 8, standings.length);
  const qualifiedClubs = standings.slice(0, numSpots).map(s => s.club);

  const liguillaMatches: ScheduledMatch[] = [];
  const cuartos: LiguillaSeries[] = [];
  const semifinales: LiguillaSeries[] = [];
  let finalSeries: LiguillaSeries | null = null;

  const is8Teams = totalLiguillaRounds === 6;

  let rCuartosIda = totalRegularRounds + 1;
  let rCuartosVuelta = totalRegularRounds + 2;
  let rSemisIda = is8Teams ? totalRegularRounds + 3 : totalRegularRounds + 1;
  let rSemisVuelta = is8Teams ? totalRegularRounds + 4 : totalRegularRounds + 2;
  let rFinalIda = is8Teams ? totalRegularRounds + 5 : totalRegularRounds + 3;
  let rFinalVuelta = is8Teams ? totalRegularRounds + 6 : totalRegularRounds + 4;

  // 1. CUARTOS DE FINAL (If 8 teams)
  if (is8Teams && qualifiedClubs.length >= 8) {
    const pairings = [
      { high: qualifiedClubs[0], low: qualifiedClubs[7], label: 'Cuarto de Final 1 (1º vs 8º)' },
      { high: qualifiedClubs[1], low: qualifiedClubs[6], label: 'Cuarto de Final 2 (2º vs 7º)' },
      { high: qualifiedClubs[2], low: qualifiedClubs[5], label: 'Cuarto de Final 3 (3º vs 6º)' },
      { high: qualifiedClubs[3], low: qualifiedClubs[4], label: 'Cuarto de Final 4 (4º vs 5º)' }
    ];

    pairings.forEach((p, idx) => {
      const seedIda = hashString(`${leagueId}_${seasonYear}_${tournamentType}_qf_ida_${idx}_${p.low.id}_vs_${p.high.id}_seed${gameSeed}`);
      const seedVuelta = hashString(`${leagueId}_${seasonYear}_${tournamentType}_qf_vuelta_${idx}_${p.high.id}_vs_${p.low.id}_seed${gameSeed}`);

      const { homeGoals: hGIda, awayGoals: aGIda } = generateLiguillaScore(p.low, p.high, createPRNG(seedIda));
      const { homeGoals: hGVuelta, awayGoals: aGVuelta } = generateLiguillaScore(p.high, p.low, createPRNG(seedVuelta));

      const idIda = `liguilla_${leagueId}_${seasonYear}_${tournamentType}_qf_ida_${idx}_${p.low.id}_vs_${p.high.id}`;
      const idVuelta = `liguilla_${leagueId}_${seasonYear}_${tournamentType}_qf_vuelta_${idx}_${p.high.id}_vs_${p.low.id}`;
      const recordedIda = recordedResults[idIda];
      const recordedVuelta = recordedResults[idVuelta];

      const isFinishedIda = currentRound > rCuartosIda || !!recordedIda;
      const isFinishedVuelta = currentRound > rCuartosVuelta || !!recordedVuelta;

      const idaMatch: ScheduledMatch = {
        id: idIda,
        leagueId,
        round: rCuartosIda,
        week: rCuartosIda,
        competitionRound: 1,
        roundName: 'Cuartos de Final (Ida)',
        date: getLiguillaDate(totalRegularRounds, 1, seasonYear, tournamentType),
        homeTeam: p.low,
        awayTeam: p.high,
        stadium: p.low.stadium,
        competitionType: 'LIGA',
        competitionName: 'Liguilla • Cuartos Ida',
        status: isFinishedIda ? 'FINISHED' : 'SCHEDULED',
        homeScore: isFinishedIda ? (recordedIda ? recordedIda.homeScore : hGIda) : undefined,
        awayScore: isFinishedIda ? (recordedIda ? recordedIda.awayScore : aGIda) : undefined
      };

      const vueltaMatch: ScheduledMatch = {
        id: idVuelta,
        leagueId,
        round: rCuartosVuelta,
        week: rCuartosVuelta,
        competitionRound: 2,
        roundName: 'Cuartos de Final (Vuelta)',
        date: getLiguillaDate(totalRegularRounds, 2, seasonYear, tournamentType),
        homeTeam: p.high,
        awayTeam: p.low,
        stadium: p.high.stadium,
        competitionType: 'LIGA',
        competitionName: 'Liguilla • Cuartos Vuelta',
        status: isFinishedVuelta ? 'FINISHED' : 'SCHEDULED',
        homeScore: isFinishedVuelta ? (recordedVuelta ? recordedVuelta.homeScore : hGVuelta) : undefined,
        awayScore: isFinishedVuelta ? (recordedVuelta ? recordedVuelta.awayScore : aGVuelta) : undefined
      };

      liguillaMatches.push(idaMatch, vueltaMatch);

      let highAgg = 0;
      let lowAgg = 0;
      let winner: ClubProfile | null = null;

      if (isFinishedVuelta) {
        const actualHGIda = recordedIda ? recordedIda.homeScore : hGIda;
        const actualAGIda = recordedIda ? recordedIda.awayScore : aGIda;
        const actualHGVuelta = recordedVuelta ? recordedVuelta.homeScore : hGVuelta;
        const actualAGVuelta = recordedVuelta ? recordedVuelta.awayScore : aGVuelta;

        highAgg = actualAGIda + actualHGVuelta;
        lowAgg = actualHGIda + actualAGVuelta;

        if (highAgg > lowAgg) winner = p.high;
        else if (lowAgg > highAgg) winner = p.low;
        else winner = p.high; // Higher regular seed advances on tie
      }

      cuartos.push({
        id: `qf_series_${idx}`,
        stage: 'cuartos',
        stageLabel: p.label,
        highSeed: p.high,
        lowSeed: p.low,
        idaRound: rCuartosIda,
        vueltaRound: rCuartosVuelta,
        idaMatch,
        vueltaMatch,
        highSeedAggScore: highAgg,
        lowSeedAggScore: lowAgg,
        winner,
        isFinished: isFinishedVuelta
      });
    });
  }

  // 2. SEMIFINALES
  let semiTeams: ClubProfile[] = [];
  if (is8Teams) {
    const qfWinners = cuartos.map(c => c.winner).filter((w): w is ClubProfile => w !== null);
    if (qfWinners.length === 4) {
      // Re-seed by regular season position
      semiTeams = qfWinners.sort((a, b) => {
        const posA = standings.findIndex(s => s.club.id === a.id);
        const posB = standings.findIndex(s => s.club.id === b.id);
        return posA - posB;
      });
    } else {
      semiTeams = [qualifiedClubs[0], qualifiedClubs[1], qualifiedClubs[2], qualifiedClubs[3]];
    }
  } else {
    semiTeams = qualifiedClubs.slice(0, 4);
  }

  if (semiTeams.length >= 4) {
    const semiPairings = [
      { high: semiTeams[0], low: semiTeams[3], label: 'Semifinal 1' },
      { high: semiTeams[1], low: semiTeams[2], label: 'Semifinal 2' }
    ];

    semiPairings.forEach((p, idx) => {
      const seedIda = hashString(`${leagueId}_${seasonYear}_${tournamentType}_sf_ida_${idx}_${p.low.id}_vs_${p.high.id}_seed${gameSeed}`);
      const seedVuelta = hashString(`${leagueId}_${seasonYear}_${tournamentType}_sf_vuelta_${idx}_${p.high.id}_vs_${p.low.id}_seed${gameSeed}`);

      const { homeGoals: hGIda, awayGoals: aGIda } = generateLiguillaScore(p.low, p.high, createPRNG(seedIda));
      const { homeGoals: hGVuelta, awayGoals: aGVuelta } = generateLiguillaScore(p.high, p.low, createPRNG(seedVuelta));

      const idIda = `liguilla_${leagueId}_${seasonYear}_${tournamentType}_sf_ida_${idx}_${p.low.id}_vs_${p.high.id}`;
      const idVuelta = `liguilla_${leagueId}_${seasonYear}_${tournamentType}_sf_vuelta_${idx}_${p.high.id}_vs_${p.low.id}`;
      const recordedIda = recordedResults[idIda];
      const recordedVuelta = recordedResults[idVuelta];

      const isFinishedIda = currentRound > rSemisIda || !!recordedIda;
      const isFinishedVuelta = currentRound > rSemisVuelta || !!recordedVuelta;

      const idaMatch: ScheduledMatch = {
        id: idIda,
        leagueId,
        round: rSemisIda,
        week: rSemisIda,
        competitionRound: is8Teams ? 3 : 1,
        roundName: 'Semifinal (Ida)',
        date: getLiguillaDate(totalRegularRounds, is8Teams ? 3 : 1, seasonYear, tournamentType),
        homeTeam: p.low,
        awayTeam: p.high,
        stadium: p.low.stadium,
        competitionType: 'LIGA',
        competitionName: 'Liguilla • Semifinal Ida',
        status: isFinishedIda ? 'FINISHED' : 'SCHEDULED',
        homeScore: isFinishedIda ? (recordedIda ? recordedIda.homeScore : hGIda) : undefined,
        awayScore: isFinishedIda ? (recordedIda ? recordedIda.awayScore : aGIda) : undefined
      };

      const vueltaMatch: ScheduledMatch = {
        id: idVuelta,
        leagueId,
        round: rSemisVuelta,
        week: rSemisVuelta,
        competitionRound: is8Teams ? 4 : 2,
        roundName: 'Semifinal (Vuelta)',
        date: getLiguillaDate(totalRegularRounds, is8Teams ? 4 : 2, seasonYear, tournamentType),
        homeTeam: p.high,
        awayTeam: p.low,
        stadium: p.high.stadium,
        competitionType: 'LIGA',
        competitionName: 'Liguilla • Semifinal Vuelta',
        status: isFinishedVuelta ? 'FINISHED' : 'SCHEDULED',
        homeScore: isFinishedVuelta ? (recordedVuelta ? recordedVuelta.homeScore : hGVuelta) : undefined,
        awayScore: isFinishedVuelta ? (recordedVuelta ? recordedVuelta.awayScore : aGVuelta) : undefined
      };

      liguillaMatches.push(idaMatch, vueltaMatch);

      let highAgg = 0;
      let lowAgg = 0;
      let winner: ClubProfile | null = null;

      if (isFinishedVuelta) {
        const actualHGIda = recordedIda ? recordedIda.homeScore : hGIda;
        const actualAGIda = recordedIda ? recordedIda.awayScore : aGIda;
        const actualHGVuelta = recordedVuelta ? recordedVuelta.homeScore : hGVuelta;
        const actualAGVuelta = recordedVuelta ? recordedVuelta.awayScore : aGVuelta;

        highAgg = actualAGIda + actualHGVuelta;
        lowAgg = actualHGIda + actualAGVuelta;

        if (highAgg > lowAgg) winner = p.high;
        else if (lowAgg > highAgg) winner = p.low;
        else winner = p.high;
      }

      semifinales.push({
        id: `sf_series_${idx}`,
        stage: 'semis',
        stageLabel: p.label,
        highSeed: p.high,
        lowSeed: p.low,
        idaRound: rSemisIda,
        vueltaRound: rSemisVuelta,
        idaMatch,
        vueltaMatch,
        highSeedAggScore: highAgg,
        lowSeedAggScore: lowAgg,
        winner,
        isFinished: isFinishedVuelta
      });
    });
  }

  // 3. GRAN FINAL
  let finalHigh: ClubProfile = qualifiedClubs[0];
  let finalLow: ClubProfile = qualifiedClubs[1];

  const sfWinners = semifinales.map(s => s.winner).filter((w): w is ClubProfile => w !== null);
  if (sfWinners.length === 2) {
    const posA = standings.findIndex(s => s.club.id === sfWinners[0].id);
    const posB = standings.findIndex(s => s.club.id === sfWinners[1].id);

    if (posA <= posB) {
      finalHigh = sfWinners[0];
      finalLow = sfWinners[1];
    } else {
      finalHigh = sfWinners[1];
      finalLow = sfWinners[0];
    }
  }

  // (Marcadores sintéticos de la Gran Final eliminados: solo cuentan resultados reales registrados.)

  const idFinalIda = `liguilla_${leagueId}_${seasonYear}_${tournamentType}_final_ida_${finalLow.id}_vs_${finalHigh.id}`;
  const idFinalVuelta = `liguilla_${leagueId}_${seasonYear}_${tournamentType}_final_vuelta_${finalHigh.id}_vs_${finalLow.id}`;
  const recordedFinalIda = recordedResults[idFinalIda];
  const recordedFinalVuelta = recordedResults[idFinalVuelta];

  // CIERRE QA ETAPA 1: la Gran Final solo se considera disputada si existe un resultado
  // REAL registrado en recordedResults y el partido no está BLOCKED ni POSTPONED.
  // Nunca se usa el marcador sintético (generateLiguillaScore) para la final, aunque
  // currentRound > rFinalVuelta.
  const blockedFinalMatches = getBlockedMatches();
  const postponedFinalMatches = getPostponedMatchesRecords();
  const isFinalMatchUnresolved = (matchId: string, recorded: { homeScore: number; awayScore: number } | undefined): boolean => {
    if (blockedFinalMatches[matchId]) return true;
    const postponed = postponedFinalMatches[matchId];
    if (postponed && postponed.status === 'POSTPONED' && !recorded) return true;
    return false;
  };
  const hasRecordedFinalIda = hasValidRecordedScore(recordedFinalIda) && !isFinalMatchUnresolved(idFinalIda, recordedFinalIda);
  const hasRecordedFinalVuelta = hasValidRecordedScore(recordedFinalVuelta) && !isFinalMatchUnresolved(idFinalVuelta, recordedFinalVuelta);

  const isFinishedFinalIda = hasRecordedFinalIda;
  const isFinishedFinalVuelta = hasRecordedFinalVuelta;

  const finalIdaBlockedOrPostponed = getUnresolvedStatus(idFinalIda, recordedFinalIda, blockedFinalMatches, postponedFinalMatches);
  const finalVueltaBlockedOrPostponed = getUnresolvedStatus(idFinalVuelta, recordedFinalVuelta, blockedFinalMatches, postponedFinalMatches);

  const finalIdaMatch: ScheduledMatch = {
    id: idFinalIda,
    leagueId,
    round: rFinalIda,
    week: rFinalIda,
    competitionRound: is8Teams ? 5 : 3,
    roundName: 'Gran Final (Ida)',
    date: getLiguillaDate(totalRegularRounds, is8Teams ? 5 : 3, seasonYear, tournamentType),
    homeTeam: finalLow,
    awayTeam: finalHigh,
    stadium: finalLow.stadium,
    competitionType: 'LIGA',
    competitionName: 'Liguilla • Gran Final Ida',
    status: isFinishedFinalIda ? 'FINISHED' : (finalIdaBlockedOrPostponed ?? 'SCHEDULED'),
    homeScore: isFinishedFinalIda ? recordedFinalIda.homeScore : undefined,
    awayScore: isFinishedFinalIda ? recordedFinalIda.awayScore : undefined
  };

  const finalVueltaMatch: ScheduledMatch = {
    id: idFinalVuelta,
    leagueId,
    round: rFinalVuelta,
    week: rFinalVuelta,
    competitionRound: is8Teams ? 6 : 4,
    roundName: 'Gran Final (Vuelta)',
    date: getLiguillaDate(totalRegularRounds, is8Teams ? 6 : 4, seasonYear, tournamentType),
    homeTeam: finalHigh,
    awayTeam: finalLow,
    stadium: finalHigh.stadium,
    competitionType: 'LIGA',
    competitionName: 'Liguilla • Gran Final Vuelta',
    status: isFinishedFinalVuelta ? 'FINISHED' : (finalVueltaBlockedOrPostponed ?? 'SCHEDULED'),
    homeScore: isFinishedFinalVuelta ? recordedFinalVuelta.homeScore : undefined,
    awayScore: isFinishedFinalVuelta ? recordedFinalVuelta.awayScore : undefined
  };

  liguillaMatches.push(finalIdaMatch, finalVueltaMatch);

  let highFinalAgg = 0;
  let lowFinalAgg = 0;
  let champion: ClubProfile | null = null;
  let runnerUp: ClubProfile | null = null;

  // El campeón solo se declara si AMBAS piernas de la final tienen resultado real registrado.
  if (isFinishedFinalVuelta && hasRecordedFinalIda) {
    const actualHGIda = recordedFinalIda.homeScore;
    const actualAGIda = recordedFinalIda.awayScore;
    const actualHGVuelta = recordedFinalVuelta.homeScore;
    const actualAGVuelta = recordedFinalVuelta.awayScore;

    highFinalAgg = actualAGIda + actualHGVuelta;
    lowFinalAgg = actualHGIda + actualAGVuelta;

    if (highFinalAgg > lowFinalAgg) {
      champion = finalHigh;
      runnerUp = finalLow;
    } else if (lowFinalAgg > highFinalAgg) {
      champion = finalLow;
      runnerUp = finalHigh;
    } else {
      // Regular season tiebreaker for champion
      champion = finalHigh;
      runnerUp = finalLow;
    }
  }

  finalSeries = {
    id: 'final_series_main',
    stage: 'final',
    stageLabel: 'Gran Final por el Título',
    highSeed: finalHigh,
    lowSeed: finalLow,
    idaRound: rFinalIda,
    vueltaRound: rFinalVuelta,
    idaMatch: finalIdaMatch,
    vueltaMatch: finalVueltaMatch,
    highSeedAggScore: highFinalAgg,
    lowSeedAggScore: lowFinalAgg,
    winner: champion,
    isFinished: isFinishedFinalVuelta
  };

  // Determine current stage description
  let currentStageName = `Jornada ${currentRound} de ${totalRegularRounds} (Fase Regular)`;
  if (currentRound > totalRegularRounds) {
    if (currentRound === rCuartosIda) currentStageName = 'Liguilla • Cuartos de Final (Ida)';
    else if (currentRound === rCuartosVuelta) currentStageName = 'Liguilla • Cuartos de Final (Vuelta)';
    else if (currentRound === rSemisIda) currentStageName = 'Liguilla • Semifinales (Ida)';
    else if (currentRound === rSemisVuelta) currentStageName = 'Liguilla • Semifinales (Vuelta)';
    else if (currentRound === rFinalIda) currentStageName = 'Liguilla • Gran Final (Ida)';
    else if (currentRound === rFinalVuelta || currentRound >= totalSeasonRounds) {
      currentStageName = champion ? `¡CAMPEÓN DE LIGA: ${champion.name}!` : 'Liguilla • Gran Final (Vuelta)';
    }
  }

  return {
    leagueId,
    totalRegularRounds,
    totalLiguillaRounds,
    totalSeasonRounds,
    currentStageName,
    isLiguillaActive,
    isSeasonCompleted: isFinishedFinalVuelta && champion !== null,
    cuartos,
    semifinales,
    finalSeries,
    champion,
    runnerUp,
    liguillaMatches
  };
}

