import { PlayerSeasonCareerRecord, PlayerClubPeriod, PlayerClubPeriodStats, TournamentType, ClubProfile, Player } from '../types';
import { getItemForCurrentSave, setItemForCurrentSave } from './saveManager';
import { getCompetitionStatsBucket, PlayerStatsRecord } from './playerStats';
import { getCompleteClubRoster } from './players';
import { calculateTransfermarktPlayer } from './transfermarkt';

export const CAREER_STORAGE_KEY = 'player_career_history';
export const ACTIVE_PERIODS_STORAGE_KEY = 'player_active_club_periods';

/**
 * Returns the entire career history map indexed by playerId.
 */
export function getPlayerCareerHistoryMap(): Record<string, PlayerSeasonCareerRecord[]> {
  try {
    const raw = getItemForCurrentSave(CAREER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed;
      }
    }
  } catch (err) {
    console.error('Error reading player career history map:', err);
  }
  return {};
}

/**
 * Saves the entire career history map to current save storage.
 */
export function savePlayerCareerHistoryMap(historyMap: Record<string, PlayerSeasonCareerRecord[]>): void {
  try {
    setItemForCurrentSave(CAREER_STORAGE_KEY, JSON.stringify(historyMap));
  } catch (err) {
    console.error('Error saving player career history map:', err);
  }
}

/**
 * Gets historical career records for a single player.
 */
export function getPlayerCareerHistory(playerId: string): PlayerSeasonCareerRecord[] {
  const historyMap = getPlayerCareerHistoryMap();
  return historyMap[playerId] || [];
}

/**
 * Returns the active player-club periods map indexed by playerId.
 */
export function getActiveClubPeriodsMap(): Record<string, PlayerClubPeriod[]> {
  try {
    const raw = getItemForCurrentSave(ACTIVE_PERIODS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed;
      }
    }
  } catch (err) {
    console.error('Error reading active player periods map:', err);
  }
  return {};
}

/**
 * Saves the active player-club periods map to current save storage.
 */
export function saveActiveClubPeriodsMap(periodsMap: Record<string, PlayerClubPeriod[]>): void {
  try {
    setItemForCurrentSave(ACTIVE_PERIODS_STORAGE_KEY, JSON.stringify(periodsMap));
  } catch (err) {
    console.error('Error saving active player periods map:', err);
  }
}

/**
 * Helper to get accumulated raw stats for a player and club across all 3 competition buckets.
 */
export function getRawPlayerClubBucketStats(playerId: string, clubId: string): PlayerClubPeriodStats {
  const bucketLIGA = getCompetitionStatsBucket('LIGA').statsMap;
  const bucketCOPA = getCompetitionStatsBucket('COPA_NACIONAL').statsMap;
  const bucketINT = getCompetitionStatsBucket('INTERNACIONAL').statsMap;

  const pKey = `${playerId}_${clubId}`;
  const pL = bucketLIGA[pKey] || (bucketLIGA[playerId]?.clubId === clubId ? bucketLIGA[playerId] : undefined);
  const pC = bucketCOPA[pKey] || (bucketCOPA[playerId]?.clubId === clubId ? bucketCOPA[playerId] : undefined);
  const pI = bucketINT[pKey] || (bucketINT[playerId]?.clubId === clubId ? bucketINT[playerId] : undefined);

  const matchesPlayed = (pL?.competitions?.LIGA?.matchesPlayed || pL?.matchesPlayed || 0) +
                        (pC?.competitions?.COPA_NACIONAL?.matchesPlayed || pC?.matchesPlayed || 0) +
                        (pI?.competitions?.INTERNACIONAL?.matchesPlayed || pI?.matchesPlayed || 0);

  const goals = (pL?.competitions?.LIGA?.goals || pL?.goals || 0) +
                (pC?.competitions?.COPA_NACIONAL?.goals || pC?.goals || 0) +
                (pI?.competitions?.INTERNACIONAL?.goals || pI?.goals || 0);

  const assists = (pL?.competitions?.LIGA?.assists || pL?.assists || 0) +
                  (pC?.competitions?.COPA_NACIONAL?.assists || pC?.assists || 0) +
                  (pI?.competitions?.INTERNACIONAL?.assists || pI?.assists || 0);

  const yellowCards = (pL?.competitions?.LIGA?.yellowCards || pL?.yellowCards || 0) +
                      (pC?.competitions?.COPA_NACIONAL?.yellowCards || pC?.yellowCards || 0) +
                      (pI?.competitions?.INTERNACIONAL?.yellowCards || pI?.yellowCards || 0);

  const redCards = (pL?.competitions?.LIGA?.redCards || pL?.redCards || 0) +
                   (pC?.competitions?.COPA_NACIONAL?.redCards || pC?.redCards || 0) +
                   (pI?.competitions?.INTERNACIONAL?.redCards || pI?.redCards || 0);

  const ratingAvgSum = (pL?.competitions?.LIGA?.ratingAvgSum || pL?.ratingAvgSum || 0) +
                       (pC?.competitions?.COPA_NACIONAL?.ratingAvgSum || pC?.ratingAvgSum || 0) +
                       (pI?.competitions?.INTERNACIONAL?.ratingAvgSum || pI?.ratingAvgSum || 0);

  return {
    matchesPlayed,
    goals,
    assists,
    yellowCards,
    redCards,
    ratingAvgSum,
  };
}

export interface RecordTransferPeriodInput {
  player: Player;
  fromClub?: { id: string; name: string; shortName?: string; countryFlag?: string; leagueId?: string };
  toClub: { id: string; name: string; shortName?: string; countryFlag?: string; leagueId?: string };
  seasonYear: number;
  tournamentType: TournamentType;
  transferFeeUSD?: number;
}

/**
 * CANONICAL TRANSFER REGISTRATION FUNCTION
 * Automatically triggers whenever a player moves between clubs (buys, sales, direct clauses, loans).
 * Freezes stats of the previous period at fromClub (even if 0 PJ) and starts a new period at toClub.
 */
export function recordPlayerClubTransfer(input: RecordTransferPeriodInput): void {
  const { player, fromClub, toClub, seasonYear, tournamentType, transferFeeUSD } = input;
  if (!player || !player.id || !toClub || !toClub.id) return;

  const periodsMap = getActiveClubPeriodsMap();
  const playerPeriods: PlayerClubPeriod[] = periodsMap[player.id] ? [...periodsMap[player.id]] : [];

  // Filter existing periods for this exact season/tournament
  const currentSeasonPeriods = playerPeriods.filter(
    p => p.seasonYear === seasonYear && p.tournamentType === tournamentType
  );

  // 1. If fromClub is provided, finalize and freeze its period
  if (fromClub && fromClub.id) {
    let lastFromPeriod = currentSeasonPeriods.find(p => p.clubId === fromClub.id && p.isCurrent);
    if (!lastFromPeriod && currentSeasonPeriods.length > 0) {
      lastFromPeriod = currentSeasonPeriods[currentSeasonPeriods.length - 1];
    }

    const rawStats = getRawPlayerClubBucketStats(player.id, fromClub.id);

    if (lastFromPeriod) {
      const base = lastFromPeriod.baselineStats || { matchesPlayed: 0, goals: 0, assists: 0, yellowCards: 0, redCards: 0, ratingAvgSum: 0 };
      lastFromPeriod.frozenStats = {
        matchesPlayed: Math.max(0, rawStats.matchesPlayed - base.matchesPlayed),
        goals: Math.max(0, rawStats.goals - base.goals),
        assists: Math.max(0, rawStats.assists - base.assists),
        yellowCards: Math.max(0, rawStats.yellowCards - base.yellowCards),
        redCards: Math.max(0, rawStats.redCards - base.redCards),
        ratingAvgSum: Math.max(0, rawStats.ratingAvgSum - base.ratingAvgSum),
      };
      lastFromPeriod.isCurrent = false;
    } else {
      // Create initial period (p0) for fromClub and freeze its stats
      const fromOvr = player.rating || 65;
      const fromLeague = fromClub.leagueId || 'guatemala';
      const fromVal = calculateTransfermarktPlayer(fromOvr, fromLeague, player.age || 25, player.position || 'MED', player.hypeFactor || 1.0).marketValueUSD;

      const p0: PlayerClubPeriod = {
        id: `${player.id}_${seasonYear}_${tournamentType}_${fromClub.id}_p0`,
        playerId: player.id,
        seasonYear,
        tournamentType,
        clubId: fromClub.id,
        clubName: fromClub.name,
        clubShortName: fromClub.shortName || fromClub.name.substring(0, 3).toUpperCase(),
        clubFlag: fromClub.countryFlag || '⚽',
        leagueId: fromLeague,
        periodIndex: 0,
        ovr: fromOvr,
        marketValueUSD: fromVal,
        frozenStats: { ...rawStats },
        isCurrent: false,
      };
      playerPeriods.push(p0);
    }
  }

  // Ensure all prior periods for this player in this season are not marked isCurrent
  playerPeriods.forEach(p => {
    if (p.seasonYear === seasonYear && p.tournamentType === tournamentType) {
      p.isCurrent = false;
    }
  });

  // 2. Create and start new period for toClub
  const nextPeriodIndex = currentSeasonPeriods.length > 0 
    ? Math.max(...currentSeasonPeriods.map(p => p.periodIndex)) + 1 
    : playerPeriods.length > 0 ? playerPeriods.length : 1;

  const rawToStats = getRawPlayerClubBucketStats(player.id, toClub.id);
  const toOvr = player.rating || 65;
  const toLeague = toClub.leagueId || 'guatemala';
  const toVal = calculateTransfermarktPlayer(toOvr, toLeague, player.age || 25, player.position || 'MED', player.hypeFactor || 1.0).marketValueUSD;

  const newPeriod: PlayerClubPeriod = {
    id: `${player.id}_${seasonYear}_${tournamentType}_${toClub.id}_p${nextPeriodIndex}`,
    playerId: player.id,
    seasonYear,
    tournamentType,
    clubId: toClub.id,
    clubName: toClub.name,
    clubShortName: toClub.shortName || toClub.name.substring(0, 3).toUpperCase(),
    clubFlag: toClub.countryFlag || '⚽',
    leagueId: toLeague,
    periodIndex: nextPeriodIndex,
    ovr: toOvr,
    marketValueUSD: toVal,
    baselineStats: { ...rawToStats }, // whatever stats currently exist in toClub become baseline
    isCurrent: true,
    transferFeeUSD,
  };

  playerPeriods.push(newPeriod);
  periodsMap[player.id] = playerPeriods;
  saveActiveClubPeriodsMap(periodsMap);
}

export interface ArchiveSeasonInput {
  seasonYear: number;
  tournamentType: TournamentType;
  allClubsState: ClubProfile[];
}

/**
 * Main archiver method called at season/tournament transition.
 * Consolidates active periods and match bucket stats into player_career_history.
 * GUARANTEED IDEMPOTENT: If an entry with the record id already exists, it is KEPT INMUTABLE.
 */
export function archiveCurrentSeasonPlayerStats(input: ArchiveSeasonInput): void {
  const { seasonYear, tournamentType, allClubsState } = input;
  const historyMap = getPlayerCareerHistoryMap();
  const periodsMap = getActiveClubPeriodsMap();

  // 1. Archive all explicitly registered periods in periodsMap for this season
  Object.keys(periodsMap).forEach(playerId => {
    const periods = periodsMap[playerId] || [];
    const seasonPeriods = periods.filter(p => p.seasonYear === seasonYear && p.tournamentType === tournamentType);
    
    if (seasonPeriods.length > 0) {
      const playerHistory = historyMap[playerId] || [];
      seasonPeriods.forEach(period => {
        let stats: PlayerClubPeriodStats;
        if (period.frozenStats) {
          stats = period.frozenStats;
        } else {
          const raw = getRawPlayerClubBucketStats(playerId, period.clubId);
          const base = period.baselineStats || { matchesPlayed: 0, goals: 0, assists: 0, yellowCards: 0, redCards: 0, ratingAvgSum: 0 };
          stats = {
            matchesPlayed: Math.max(0, raw.matchesPlayed - base.matchesPlayed),
            goals: Math.max(0, raw.goals - base.goals),
            assists: Math.max(0, raw.assists - base.assists),
            yellowCards: Math.max(0, raw.yellowCards - base.yellowCards),
            redCards: Math.max(0, raw.redCards - base.redCards),
            ratingAvgSum: Math.max(0, raw.ratingAvgSum - base.ratingAvgSum),
          };
        }

        const recordId = period.id;
        const exists = playerHistory.some(r => r.id === recordId);
        if (!exists) {
          playerHistory.push({
            id: recordId,
            playerId,
            seasonYear,
            tournamentType,
            clubId: period.clubId,
            clubName: period.clubName,
            clubShortName: period.clubShortName,
            clubFlag: period.clubFlag,
            leagueId: period.leagueId,
            ovr: period.ovr,
            marketValueUSD: period.marketValueUSD,
            matchesPlayed: stats.matchesPlayed,
            goals: stats.goals,
            assists: stats.assists,
            yellowCards: stats.yellowCards,
            redCards: stats.redCards,
            ratingAvgSum: stats.ratingAvgSum,
            periodIndex: period.periodIndex,
            transferFeeUSD: period.transferFeeUSD,
          });
        }
      });
      historyMap[playerId] = playerHistory;
    }
  });

  // 2. Also archive players on current rosters who didn't have explicit transfer periods
  allClubsState.forEach(club => {
    if (!club) return;
    const roster = getCompleteClubRoster(club);
    roster.forEach(player => {
      if (!player || !player.id) return;
      
      const playerHistory = historyMap[player.id] || [];
      const hasSeasonEntry = playerHistory.some(r => r.seasonYear === seasonYear && r.tournamentType === tournamentType);
      
      if (!hasSeasonEntry) {
        const stats = getRawPlayerClubBucketStats(player.id, club.id);
        const ovr = player.rating || 65;
        const tmVal = calculateTransfermarktPlayer(ovr, club.leagueId, player.age || 25, player.position || 'MED', player.hypeFactor || 1.0);
        const recordId = `${player.id}_${seasonYear}_${tournamentType}_${club.id}_p0`;
        
        playerHistory.push({
          id: recordId,
          playerId: player.id,
          seasonYear,
          tournamentType,
          clubId: club.id,
          clubName: club.name,
          clubShortName: club.shortName || club.name.substring(0, 3).toUpperCase(),
          clubFlag: club.countryFlag || '⚽',
          leagueId: club.leagueId,
          ovr,
          marketValueUSD: tmVal.marketValueUSD,
          matchesPlayed: stats.matchesPlayed,
          goals: stats.goals,
          assists: stats.assists,
          yellowCards: stats.yellowCards,
          redCards: stats.redCards,
          ratingAvgSum: stats.ratingAvgSum,
          periodIndex: 0,
        });
        historyMap[player.id] = playerHistory;
      }
    });
  });

  // Save the updated history map
  savePlayerCareerHistoryMap(historyMap);

  // Remove archived season's periods from active periods map
  const updatedPeriodsMap: Record<string, PlayerClubPeriod[]> = {};
  Object.keys(periodsMap).forEach(pId => {
    const remaining = (periodsMap[pId] || []).filter(
      p => p.seasonYear !== seasonYear || p.tournamentType !== tournamentType
    );
    if (remaining.length > 0) {
      updatedPeriodsMap[pId] = remaining;
    }
  });
  saveActiveClubPeriodsMap(updatedPeriodsMap);
}

export interface CareerTotals {
  matchesPlayed: number;
  goals: number;
  assists: number;
  yellowCards: number;
  redCards: number;
  ratingAvgSum: number;
  averageRating: number | null;
}

/**
 * Calculates career totals across archived records and optional active stats.
 * Uses exact weighted average rating formula: sum(ratingAvgSum) / sum(matchesPlayed).
 */
export function calculateCareerTotals(
  records: PlayerSeasonCareerRecord[],
  activeStats?: PlayerStatsRecord[]
): CareerTotals {
  let matchesPlayed = 0;
  let goals = 0;
  let assists = 0;
  let yellowCards = 0;
  let redCards = 0;
  let ratingAvgSum = 0;

  records.forEach(r => {
    matchesPlayed += r.matchesPlayed || 0;
    goals += r.goals || 0;
    assists += r.assists || 0;
    yellowCards += r.yellowCards || 0;
    redCards += r.redCards || 0;
    ratingAvgSum += r.ratingAvgSum || 0;
  });

  if (activeStats && activeStats.length > 0) {
    activeStats.forEach(s => {
      matchesPlayed += s.matchesPlayed || 0;
      goals += s.goals || 0;
      assists += s.assists || 0;
      yellowCards += s.yellowCards || 0;
      redCards += s.redCards || 0;
      ratingAvgSum += s.ratingAvgSum || 0;
    });
  }

  const averageRating = matchesPlayed > 0 ? ratingAvgSum / matchesPlayed : null;

  return {
    matchesPlayed,
    goals,
    assists,
    yellowCards,
    redCards,
    ratingAvgSum,
    averageRating,
  };
}

/**
 * Retrieves active season career records for a player.
 * Inspects registered player-club periods first (which preserves all periods including 0 PJ and mid-season transfers).
 * If no periods are registered yet, falls back to match buckets and current club.
 */
export function getActiveSeasonCareerRecords(
  player: Player,
  currentSeasonYear: number,
  currentTournamentType: TournamentType,
  allClubs: ClubProfile[],
  currentClubId?: string
): PlayerSeasonCareerRecord[] {
  if (!player || !player.id) return [];

  const periodsMap = getActiveClubPeriodsMap();
  const activePeriods = periodsMap[player.id] || [];

  const currentSeasonPeriods = activePeriods.filter(
    p => p.seasonYear === currentSeasonYear && p.tournamentType === currentTournamentType
  );

  // If periods exist for this season, return them in order
  if (currentSeasonPeriods.length > 0) {
    return currentSeasonPeriods.map(period => {
      let stats: PlayerClubPeriodStats;
      if (period.frozenStats) {
        stats = period.frozenStats;
      } else {
        const raw = getRawPlayerClubBucketStats(player.id, period.clubId);
        const base = period.baselineStats || { matchesPlayed: 0, goals: 0, assists: 0, yellowCards: 0, redCards: 0, ratingAvgSum: 0 };
        stats = {
          matchesPlayed: Math.max(0, raw.matchesPlayed - base.matchesPlayed),
          goals: Math.max(0, raw.goals - base.goals),
          assists: Math.max(0, raw.assists - base.assists),
          yellowCards: Math.max(0, raw.yellowCards - base.yellowCards),
          redCards: Math.max(0, raw.redCards - base.redCards),
          ratingAvgSum: Math.max(0, raw.ratingAvgSum - base.ratingAvgSum),
        };
      }

      return {
        id: period.id,
        playerId: player.id,
        seasonYear: period.seasonYear,
        tournamentType: period.tournamentType,
        clubId: period.clubId,
        clubName: period.clubName,
        clubShortName: period.clubShortName,
        clubFlag: period.clubFlag,
        leagueId: period.leagueId,
        ovr: period.ovr,
        marketValueUSD: period.marketValueUSD,
        matchesPlayed: stats.matchesPlayed,
        goals: stats.goals,
        assists: stats.assists,
        yellowCards: stats.yellowCards,
        redCards: stats.redCards,
        ratingAvgSum: stats.ratingAvgSum,
        periodIndex: period.periodIndex,
        transferFeeUSD: period.transferFeeUSD,
      };
    });
  }

  // Fallback if no transfer periods were recorded (player at original club)
  const bucketLIGA = getCompetitionStatsBucket('LIGA').statsMap;
  const bucketCOPA = getCompetitionStatsBucket('COPA_NACIONAL').statsMap;
  const bucketINT = getCompetitionStatsBucket('INTERNACIONAL').statsMap;

  const clubIds = new Set<string>();

  const checkBucketForPlayer = (bucket: Record<string, PlayerStatsRecord>) => {
    Object.keys(bucket).forEach(key => {
      const rec = bucket[key];
      if (rec && (rec.playerId === player.id || key === player.id || key.startsWith(`${player.id}_`))) {
        if (rec.clubId) {
          clubIds.add(rec.clubId);
        }
      }
    });
  };

  checkBucketForPlayer(bucketLIGA);
  checkBucketForPlayer(bucketCOPA);
  checkBucketForPlayer(bucketINT);

  if (currentClubId) {
    clubIds.add(currentClubId);
  }
  if (clubIds.size === 0 && (player as any).clubId) {
    clubIds.add((player as any).clubId);
  }

  const results: PlayerSeasonCareerRecord[] = [];

  clubIds.forEach(cId => {
    const stats = getRawPlayerClubBucketStats(player.id, cId);
    const clubObj = allClubs.find(c => c.id === cId);
    const clubName = clubObj?.name || 'Club';
    const clubShortName = clubObj?.shortName || clubName.substring(0, 3).toUpperCase();
    const clubFlag = clubObj?.countryFlag || '⚽';
    const leagueId = clubObj?.leagueId || 'guatemala';

    const ovr = player.rating || 65;
    const playerAge = player.age || 25;
    const playerPos = player.position || 'MED';
    const playerHype = player.hypeFactor || 1.0;

    const tmVal = calculateTransfermarktPlayer(ovr, leagueId, playerAge, playerPos, playerHype);
    const marketValueUSD = tmVal.marketValueUSD;

    const recordId = `${player.id}_${currentSeasonYear}_${currentTournamentType}_${cId}_p0`;

    results.push({
      id: recordId,
      playerId: player.id,
      seasonYear: currentSeasonYear,
      tournamentType: currentTournamentType,
      clubId: cId,
      clubName,
      clubShortName,
      clubFlag,
      leagueId,
      ovr,
      marketValueUSD,
      matchesPlayed: stats.matchesPlayed,
      goals: stats.goals,
      assists: stats.assists,
      yellowCards: stats.yellowCards,
      redCards: stats.redCards,
      ratingAvgSum: stats.ratingAvgSum,
      periodIndex: 0,
    });
  });

  return results;
}
